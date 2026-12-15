"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import Logo from "@/components/Logo";

export default function SignInPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function google() {
    setError(null);
    const { error } = await authClient.signIn.social({ provider: "google", callbackURL: "/app" });
    if (error) setError(error.message ?? "Google sign-in failed");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    const { error } =
      mode === "in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: email.split("@")[0] });

    if (error) {
      setBusy(false);
      return setError(error.message ?? "Something went wrong");
    }
    // A full page load, not a client-side navigation: the session cookie has just changed, and
    // this does not depend on Next's background prefetching, which can stall on a flaky network.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional full reload (see above)
    window.location.href = "/app";
  }

  return (
    <main className="hero-gradient grid min-h-screen place-items-center px-6 text-white">
      <div className="glass w-full max-w-sm rounded-3xl p-8">
        <Link href="/" className="mb-8 block">
          <Logo />
        </Link>
        <h1 className="mb-6 text-3xl font-light">
          {mode === "in" ? "Welcome " : "Join "}
          <span className="serif">back.</span>
        </h1>

        <button onClick={google} className="mb-4 w-full rounded-full bg-white py-3 font-medium text-black transition hover:scale-[1.02]">
          Continue with Google
        </button>
        <p className="mb-4 text-center text-xs text-white/60">Google sign-in not loading? Use your email below instead.</p>

        <form onSubmit={submit} className="space-y-3">
          <input name="email" type="email" required placeholder="Email" aria-label="Email" autoComplete="email"
            className="w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/20 placeholder:text-white/40 focus:ring-white" />
          <input name="password" type="password" required minLength={8} placeholder="Password" aria-label="Password"
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            className="w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/20 placeholder:text-white/40 focus:ring-white" />
          <button disabled={busy} className="w-full rounded-full border border-white/40 py-3 transition hover:bg-white/10 disabled:opacity-50">
            {mode === "in" ? "Sign in" : "Create account"}
          </button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-red-100">{error}</p>}

        <p className="mt-4 text-xs text-white/50">By continuing you agree to our <Link href="/privacy" className="underline underline-offset-4">privacy policy</Link>.</p>

        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-6 text-sm text-white/70 underline-offset-4 hover:underline">
          {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}
