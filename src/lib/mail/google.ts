import "server-only";

/**
 * Google OAuth for the optional "Connect Gmail" step. Sign-in is handled by Neon
 * Auth; this is a separate, incremental consent that asks ONLY for permission to
 * send mail (gmail.send), which cannot read the inbox.
 */

export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const SCOPES = ["openid", "email", GMAIL_SEND_SCOPE];

const need = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

/**
 * The origin the user is actually on, taken from the request. Deriving it (instead of a
 * hard-coded env var) means the OAuth redirect always matches the real host, so a stale or
 * mistyped URL setting can't break Gmail sign-in. Google still validates the redirect URI
 * against the list registered in the console, so a spoofed Host header gains nothing.
 */
export function originFrom(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

export const redirectUri = (origin: string) => `${origin}/api/gmail/callback`;
export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export function authUrl(state: string, origin: string): string {
  const params = new URLSearchParams({
    client_id: need("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: SCOPES.join(" "),
    state,
    access_type: "offline", // gives us a refresh token
    prompt: "consent", // ...and makes Google return it every time
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = { access_token: string; refresh_token?: string; scope?: string; id_token?: string; expires_in: number };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: need("GOOGLE_CLIENT_ID"), client_secret: need("GOOGLE_CLIENT_SECRET"), ...body }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Google token error: ${json.error_description ?? json.error ?? res.status}`);
  return json;
}

export const exchangeCode = (code: string, origin: string) => tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(origin) });

export async function accessTokenFrom(refreshToken: string): Promise<string> {
  return (await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken })).access_token;
}

/** The id_token comes straight from Google's token endpoint over TLS, so reading its payload is safe. */
export function emailFromIdToken(idToken: string): string | null {
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" && payload.email_verified !== false ? payload.email : null;
  } catch {
    return null;
  }
}

export async function revoke(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => undefined);
}
