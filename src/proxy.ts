import { auth } from "@/lib/auth/server";

// Everything except the landing page requires a session. /api/auth and the
// sign-in views are public by default.
export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/"],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
