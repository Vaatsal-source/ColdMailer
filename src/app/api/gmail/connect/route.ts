import { randomBytes } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { authUrl, googleConfigured, originFrom } from "@/lib/mail/google";
import { limited, RULES } from "@/lib/rate-limit";

/** Start the Gmail consent flow. A random `state` in an httpOnly cookie defends against CSRF. */
export async function GET(req: Request) {
  await connection();
  const origin = originFrom(req);
  const { data } = await auth.getSession();
  if (!data?.user) return NextResponse.redirect(`${origin}/auth/sign-in`);
  const slowDown = await limited(req, RULES.gmailConnect, data.user.id);
  if (slowDown) return slowDown;
  if (!googleConfigured()) return NextResponse.redirect(`${origin}/app/outreach?gmail=error&reason=not_configured`);

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(state, origin));
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), maxAge: 600, path: "/api/gmail" });
  return res;
}
