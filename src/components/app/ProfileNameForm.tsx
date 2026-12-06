"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ProfileNameForm({ initial }: { initial: string }) {
  const router = useRouter();
  const [name, setName] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    const res = await fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    setState(res.ok ? "saved" : "error");
    if (res.ok) router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <div className="min-w-56 flex-1">
        <label htmlFor="profile-name" className="eyebrow mb-2 block text-white/50">Name that signs your emails</label>
        <input
          id="profile-name"
          value={name}
          onChange={(e) => { setName(e.target.value); setState("idle"); }}
          maxLength={60}
          autoComplete="name"
          placeholder="e.g. Asha Verma"
          className="w-full rounded-xl bg-black/30 px-4 py-2.5 text-sm outline-none ring-1 ring-line placeholder:text-white/25 focus:ring-ember"
        />
      </div>
      <button disabled={state === "saving"} className="rounded-full bg-white px-6 py-2.5 text-sm font-medium text-black transition enabled:hover:scale-[1.02] disabled:opacity-50">
        {state === "saving" ? "Saving…" : "Save"}
      </button>
      <p role="status" className={`basis-full text-xs ${state === "error" ? "text-red-300" : "text-emerald-300"}`}>
        {state === "saved" ? "Saved." : state === "error" ? "Could not save. Please try again." : ""}
      </p>
    </form>
  );
}
