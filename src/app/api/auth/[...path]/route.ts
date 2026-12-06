import { auth } from "@/lib/auth/server";
import { limited, RULES } from "@/lib/rate-limit";

const handler = auth.handler();

// Endpoints worth guessing against: slow them down per IP. Session reads stay unlimited.
const SENSITIVE = /\/(sign-up|sign-in|forget-password|reset-password|send-verification-email|email-otp)(\/|$)/;

export const { GET, PUT, DELETE, PATCH } = handler;

export async function POST(req: Request, ctx: Parameters<typeof handler.POST>[1]) {
  if (SENSITIVE.test(new URL(req.url).pathname)) {
    const slowDown = await limited(req, RULES.authAttempt);
    if (slowDown) return slowDown;
  }
  return handler.POST(req, ctx);
}
