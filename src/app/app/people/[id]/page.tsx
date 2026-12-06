import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, PenLine, ShieldCheck } from "lucide-react";
import { Avatar, Chip, DomainBadge, ScoreRing } from "@/components/app/ui";
import EmailFinder from "@/components/app/EmailFinder";
import { hostOf } from "@/lib/facts/verify";
import { getPerson, getProfile, matchFor, requireUser } from "@/lib/data";

export default function ProfilePage(props: PageProps<"/app/people/[id]">) {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params }: PageProps<"/app/people/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  // The founder comes from the in-memory catalog; only the profile needs the database.
  const [row, profile] = await Promise.all([/^[0-9a-f-]{36}$/i.test(id) ? getPerson(id) : null, getProfile(user.id)]);
  if (!row) notFound();
  const { p, s } = row;
  const match = matchFor(profile, row);

  return (
    <>
      <Link href="/app/people" className="mb-8 inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
        <ArrowLeft className="size-4" /> All people
      </Link>

      <header className="mb-10 flex flex-wrap items-center gap-5">
        <Avatar name={p.name} />
        <div className="flex-1">
          <h1 className="text-4xl font-light tracking-tight">{p.name}</h1>
          <p className="text-white/55">{p.role} · {s.name} · {s.city}</p>
        </div>
        {match && <ScoreRing score={match.score} />}
      </header>

      <div className="grid gap-6 md:grid-cols-5">
        <div className="space-y-6 md:col-span-3">
          <section className="glass rounded-3xl p-6">
            <h2 className="eyebrow mb-6 text-glow">Experience & background</h2>
            <ol className="space-y-6 border-l border-line pl-6">
              <Step title={p.role} sub={`${s.name} · ${s.sector}`} />
              {p.pastCompanies.map((c) => <Step key={c} title="Previously" sub={c} />)}
              {p.education.map((e) => <Step key={e} title="Studied" sub={e} />)}
            </ol>
            {!p.pastCompanies.length && !p.education.length && (
              <p className="mt-6 text-xs text-white/40">We only list background we could confirm from public sources.</p>
            )}
            <Sources facts={[...p.education, ...p.pastCompanies]} provenance={p.provenance} />
          </section>

          <section className="glass rounded-3xl p-6">
            <h2 className="eyebrow mb-3 text-glow">About {s.name}</h2>
            <p className="text-white/80">{s.description}</p>
            {s.whyWorkHere && <p className="mt-3 text-sm text-white/55"><span className="serif text-glow">Why it&apos;s interesting: </span>{s.whyWorkHere}</p>}
            <div className="mt-4 flex flex-wrap gap-2">{s.tags.map((t) => <Chip key={t}>{t}</Chip>)}</div>
          </section>
        </div>

        <aside className="glass h-fit space-y-6 rounded-3xl p-6 md:col-span-2">
          <div>
            <h2 className="eyebrow mb-3 text-glow">Why they match</h2>
            <div className="flex flex-wrap gap-2">
              {match?.reasons.length ? match.reasons.map((r) => <Chip key={r.label} kind={r.kind}>{r.label}</Chip>) : <span className="text-sm text-white/40">No direct overlap yet</span>}
            </div>
          </div>

          <div>
            <h2 className="eyebrow mb-2 text-white/50">Email finder</h2>
            <DomainBadge mxOk={s.mxOk} />
            {s.mxHosts[0] && <p className="mt-1 text-xs text-white/35">Mail handled by {s.mxHosts[0]}</p>}
            {s.domain ? <EmailFinder founder={p.name} domain={s.domain} /> : <p className="mt-2 text-xs text-white/35">No domain on record for this company.</p>}
          </div>

          <Link href={`/app/review/${p.id}`} className="flex items-center justify-between rounded-full bg-white py-2 pl-6 pr-2 text-black transition hover:scale-[1.01]">
            <span className="font-medium">Draft an email</span>
            <span className="grid size-10 place-items-center rounded-full bg-ink text-white"><PenLine className="size-4" /></span>
          </Link>
        </aside>
      </div>
    </>
  );
}

function Step({ title, sub }: { title: string; sub: string }) {
  return (
    <li className="relative">
      <span className="absolute -left-[31px] top-1.5 size-2.5 rounded-full bg-ember" />
      <p className="text-lg">{title}</p>
      <p className="text-sm text-white/55">{sub}</p>
    </li>
  );
}

const verified = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

/** Where each background fact comes from, so a user can check it before relying on it in an email. */
function Sources({ facts, provenance }: { facts: string[]; provenance: Record<string, { sources: string[]; verifiedAt: string }> }) {
  if (!facts.length) return null;
  return (
    <div className="mt-8 border-t border-line pt-5">
      <h3 className="eyebrow mb-3 flex items-center gap-2 text-white/50"><ShieldCheck className="size-3.5" /> Where this comes from</h3>
      <ul className="space-y-2 text-sm">
        {facts.map((fact) => {
          const entry = provenance[fact];
          return (
            <li key={fact} className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-white/80">{fact}</span>
              {entry?.sources.length ? (
                <>
                  {entry.sources.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-glow underline underline-offset-4">{hostOf(url)}</a>
                  ))}
                  <span className="text-xs text-white/35">checked {verified.format(new Date(entry.verifiedAt))}</span>
                </>
              ) : (
                <span className="text-xs text-amber-200/80">not independently verified</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
