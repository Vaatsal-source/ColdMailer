"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function DeleteDataButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm("Delete your account, profile, drafts and outreach history? This cannot be undone.")) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/me/data", { method: "DELETE" });
    if (!res.ok) {
      setBusy(false);
      return setError("Could not delete your data. Please try again.");
    }
    await authClient.signOut().catch(() => undefined);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mt-10 border-t border-line pt-6 text-sm text-white/45">
      <p className="mb-3">Your data stays in this app until you remove it. <a href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy policy</a></p>
      <button onClick={remove} disabled={busy} className="rounded-full border border-red-400/40 px-4 py-2 text-red-200 transition hover:bg-red-500/10 disabled:opacity-50">
        {busy ? "Deleting…" : "Delete my account and data"}
      </button>
      {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
    </div>
  );
}
