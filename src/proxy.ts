import { auth } from "@/lib/auth/server";

// Everything except the landing page requires a session. /api/auth and the
// sign-in views are public by default.
export default auth.middleware({
  loginUrl: "/auth/sign-in",
  // The cron route does its own bearer-secret check instead of a session.
  publicRoutes: ["/", "/privacy", "/api/cron"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
