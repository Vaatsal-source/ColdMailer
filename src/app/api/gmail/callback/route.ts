import { connection, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { encrypt } from "@/lib/crypto";
import { db, schema } from "@/lib/db";
import { emailFromIdToken, exchangeCode, GMAIL_SEND_SCOPE, originFrom } from "@/lib/mail/google";

const back = (origin: string, reason?: string) => {
  const res = NextResponse.redirect(`${origin}/app/outreach?gmail=${reason ? `error&reason=${reason}` : "connected"}`);
  res.cookies.delete({ name: "gmail_oauth_state", path: "/api/gmail" });
  return res;
};

export async function GET(req: Request) {
  await connection();
  const origin = originFrom(req);
  const { data } = await auth.getSession();
  if (!data?.user) return NextResponse.redirect(`${origin}/auth/sign-in`);

  const url = new URL(req.url);
  if (url.searchParams.get("error")) return back(origin, "denied"); // user clicked Cancel / Deny

  const cookieState = req.headers.get("cookie")?.match(/gmail_oauth_state=([^;]+)/)?.[1];
  const code = url.searchParams.get("code");
  if (!code || !cookieState || cookieState !== url.searchParams.get("state")) return back(origin, "bad_state");

  try {
    const tokens = await exchangeCode(code, origin);
    // Google lets users untick individual permissions; make sure send was actually granted.
    if (!tokens.scope?.split(" ").includes(GMAIL_SEND_SCOPE)) return back(origin, "scope_missing");
    if (!tokens.refresh_token) return back(origin, "no_refresh_token");

    const gmailAddress = (tokens.id_token && emailFromIdToken(tokens.id_token)) || data.user.email;
    const values = {
      userId: data.user.id,
      gmailAddress,
      refreshTokenEnc: encrypt(tokens.refresh_token, process.env.NEON_AUTH_COOKIE_SECRET!),
      scope: tokens.scope,
      connectedAt: new Date(),
    };
    await db.insert(schema.gmailConnections).values(values).onConflictDoUpdate({ target: schema.gmailConnections.userId, set: values });
    return back(origin);
  } catch {
    return back(origin, "exchange_failed");
  }
}
