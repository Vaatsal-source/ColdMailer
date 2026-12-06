import type { ReactNode } from "react";
import type { MatchReason as Reason } from "@/lib/db/schema";

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow mb-2 text-glow">{eyebrow}</p>
        <h1 className="text-4xl font-light tracking-tight md:text-5xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

const KIND_STYLE: Record<Reason["kind"], string> = {
  school: "border-ember/50 bg-ember/10 text-orange-200",
  company: "border-amber/50 bg-amber/10 text-amber-200",
  skill: "border-sky-400/40 bg-sky-400/10 text-sky-200",
  interest: "border-emerald-400/40 bg-emerald-400/10 text-emerald-200",
};

export function Chip({ children, kind }: { children: ReactNode; kind?: Reason["kind"] }) {
  const style = kind ? KIND_STYLE[kind] : "border-line bg-white/5 text-white/80";
  return <span className={`inline-block rounded-full border px-3 py-1 text-xs ${style}`}>{children}</span>;
}

export function ScoreRing({ score }: { score: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-14 shrink-0 place-items-center" role="img" aria-label={`Match score ${score} out of 100`}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="4" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--ember)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className="text-sm font-medium">{score}</span>
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ember to-amber text-sm font-medium text-white">
      {initials}
    </span>
  );
}

/** Domain-level mail readiness from the MX lookup; we never claim a mailbox exists. */
export function DomainBadge({ mxOk }: { mxOk: boolean | null }) {
  const [label, color] =
    mxOk === null ? ["Not checked", "text-white/40"] : mxOk ? ["Domain accepts mail", "text-emerald-300"] : ["No mail server found", "text-red-300"];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${color}`}>
      <span className="size-1.5 rounded-full bg-current" /> {label}
    </span>
  );
}
