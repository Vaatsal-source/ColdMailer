import { randomBytes } from "node:crypto";
import { connection, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { appUrl, authUrl, googleConfigured } from "@/lib/mail/google";

/** Start the Gmail consent flow. A random `state` in an httpOnly cookie defends against CSRF. */
export async function GET() {
  await connection();
  const { data } = await auth.getSession();
  if (!data?.user) return NextResponse.redirect(`${appUrl()}/auth/sign-in`);
  if (!googleConfigured()) return NextResponse.redirect(`${appUrl()}/app/outreach?gmail=error&reason=not_configured`);

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(authUrl(state));
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: appUrl().startsWith("https"), maxAge: 600, path: "/api/gmail" });
  return res;
}
