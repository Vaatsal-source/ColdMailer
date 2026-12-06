"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mail } from "lucide-react";

type Props = { configured: boolean; connected: boolean; address: string | null; notice: string | null };

const NOTICES: Record<string, { tone: "ok" | "err"; text: string }> = {
  connected: { tone: "ok", text: "Gmail connected. Test sends will now go through your Gmail." },
  denied: { tone: "err", text: "You cancelled the Google consent screen. Nothing was connected." },
  bad_state: { tone: "err", text: "That sign-in link expired or didn't match. Please try again." },
  scope_missing: { tone: "err", text: "Google didn't grant permission to send mail. Tick the 'send email' box and try again." },
  no_refresh_token: { tone: "err", text: "Google didn't return a long-lived token. Remove Coldstart at myaccount.google.com/permissions and reconnect." },
  exchange_failed: { tone: "err", text: "Google rejected the connection. Check the client ID, secret and redirect URI." },
  not_configured: { tone: "err", text: "Google OAuth isn't configured on this server." },
};

export default function GmailPanel({ configured, connected, address, notice }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const note = notice ? NOTICES[notice] : null;

  async function disconnect() {
    setBusy(true);
    await fetch("/api/gmail", { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="glass mb-8 flex flex-wrap items-center gap-4 rounded-3xl p-5" aria-label="Sending method">
      <span className="grid size-11 place-items-center rounded-full bg-white/10"><Mail className="size-5 text-glow" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          {connected ? <>Sending through Gmail as <strong>{address}</strong></> : <>Sending to a <strong>preview inbox</strong></>}
        </p>
        <p className="text-xs text-white/45">
          {connected
            ? "Test sends arrive in your own inbox. Nothing can be sent to a founder."
            : "Nothing is delivered; each test send gives you a link to preview the email. Connect Gmail to receive it in your real inbox."}
        </p>
      </div>
      {connected ? (
        <button onClick={disconnect} disabled={busy} className="rounded-full border border-line px-5 py-2 text-sm transition hover:bg-white/10 disabled:opacity-50">
          Disconnect
        </button>
      ) : configured ? (
        // A normal link: the consent flow is a full-page redirect to Google.
        <a href="/api/gmail/connect" className="rounded-full bg-white px-5 py-2 text-sm font-medium text-black transition hover:scale-[1.02]">Connect Gmail</a>
      ) : (
        <span className="text-xs text-white/40">Gmail isn&apos;t configured on this server</span>
      )}
      {note && (
        <p role="status" className={`basis-full text-sm ${note.tone === "ok" ? "text-emerald-300" : "text-red-300"}`}>{note.text}</p>
      )}
    </section>
  );
}
