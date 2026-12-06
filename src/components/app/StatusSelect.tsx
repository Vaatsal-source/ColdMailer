"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const OPTIONS = ["sent", "opened", "replied", "bounced"] as const;
const STYLE: Record<(typeof OPTIONS)[number], string> = {
  sent: "bg-sky-400/20 text-sky-200",
  opened: "bg-violet-400/20 text-violet-200",
  replied: "bg-emerald-400/20 text-emerald-200",
  bounced: "bg-red-500/20 text-red-200",
};

/** Lets the user record what happened after a send. */
export default function StatusSelect({ id, status }: { id: string; status: (typeof OPTIONS)[number] }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [busy, setBusy] = useState(false);

  async function change(next: (typeof OPTIONS)[number]) {
    const prev = value;
    setValue(next);
    setBusy(true);
    const res = await fetch("/api/outreach", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: next }) });
    setBusy(false);
    if (!res.ok) return setValue(prev);
    router.refresh();
  }

  return (
    <select
      aria-label="What happened next"
      value={value}
      disabled={busy}
      onChange={(e) => change(e.target.value as (typeof OPTIONS)[number])}
      className={`cursor-pointer rounded-full border-0 px-3 py-1 text-xs outline-none ${STYLE[value]}`}
    >
      {OPTIONS.map((o) => (
        <option key={o} value={o} className="bg-ink text-white">{o}</option>
      ))}
    </select>
  );
}
