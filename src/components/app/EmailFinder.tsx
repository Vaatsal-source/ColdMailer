"use client";

import { useMemo, useState } from "react";
import { candidates, inferPattern } from "@/lib/email/pattern";

/**
 * Candidate addresses for a founder. If the user happens to know a colleague's address at the
 * same company, they can paste it and the guesses are reordered by that company's pattern.
 * Everything runs in the browser: nothing typed here is sent or stored.
 */
export default function EmailFinder({ founder, domain }: { founder: string; domain: string }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");

  const learned = useMemo(() => (name.trim() && address.trim() ? inferPattern(name, address) : null), [name, address]);
  const sameDomain = learned ? learned.domain === domain.toLowerCase() : false;
  const preferred = learned && sameDomain ? learned.pattern : null;
  const list = useMemo(() => candidates(founder, domain, preferred).slice(0, 4), [founder, domain, preferred]);

  const touched = name.trim() && address.trim();

  return (
    <div>
      <ul className="mt-3 space-y-1 text-sm text-white/60">
        {list.map((g, i) => (
          <li key={g.address} className="flex justify-between gap-3">
            <span className="truncate">{g.address}</span>
            <span className="shrink-0 text-xs text-white/30">{preferred && i === 0 ? `${g.pattern} · from your example` : g.pattern}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-white/35">Inferred patterns, <strong>unverified</strong>. We confirm the domain takes mail, never that this mailbox exists.</p>

      <details className="mt-3 text-xs text-white/50">
        <summary className="cursor-pointer select-none hover:text-white">Know a colleague&apos;s address at this company?</summary>
        <div className="mt-2 space-y-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Their full name" aria-label="Colleague's full name" className="w-full rounded-lg bg-black/30 px-3 py-1.5 outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={`Their address, e.g. name@${domain}`} aria-label="Colleague's email address" className="w-full rounded-lg bg-black/30 px-3 py-1.5 outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember" />
          {touched && (
            <p role="status" className={preferred ? "text-emerald-300" : "text-amber-200/90"}>
              {preferred
                ? `Pattern learned: ${preferred}. The guesses above now try it first.`
                : learned && !sameDomain
                  ? `That address is at ${learned.domain}, not ${domain}, so it can't tell us this company's pattern.`
                  : "That address doesn't match any common pattern for that name, so we left the guesses as they were."}
            </p>
          )}
          <p className="text-white/30">Processed in your browser only. It is never sent or stored.</p>
        </div>
      </details>
    </div>
  );
}
