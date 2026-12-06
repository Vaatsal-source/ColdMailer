import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar, Chip, DomainBadge, PageHeader, ScoreRing } from "@/components/app/ui";
import { getProfile, rankPeople, requireUser } from "@/lib/data";

export default function PeoplePage() {
  return (
    <Suspense fallback={<p className="text-white/40">Ranking founders…</p>}>
      <Ranked />
    </Suspense>
  );
}

async function Ranked() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const hasFacts = profile && Object.values(profile.facts).some((v) => v.length);

  if (!hasFacts) {
    return (
      <>
        <PageHeader eyebrow="Step 2" title={<>Add your background <span className="serif">first.</span></>} />
        <p className="mb-6 max-w-lg text-white/60">We rank founders by what you share with them, so we need a few facts about you.</p>
        <Link href="/app/background" className="rounded-full bg-white px-6 py-3 font-medium text-black">Add my background</Link>
      </>
    );
  }

  const ranked = await rankPeople(user.id);
  const semantic = profile.embedding !== null;

  return (
    <>
      <PageHeader eyebrow="Step 2" title={<>Ranked by what you <span className="serif">share.</span></>}>
        <p className="text-sm text-white/50">
          {ranked.length} founders · {semantic ? "overlap + semantic fit" : "overlap only"}
        </p>
      </PageHeader>

      <ol className="space-y-3">
        {ranked.map((p, i) => (
          <li key={p.id}>
            <Link
              href={`/app/people/${p.id}`}
              className="glass group flex items-center gap-5 rounded-3xl p-5 transition hover:border-white/30 hover:bg-white/[0.08]"
            >
              <span className="serif hidden w-6 text-2xl text-white/30 sm:block">{i + 1}</span>
              <Avatar name={p.name} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h2 className="text-lg">{p.name}</h2>
                  <span className="text-sm text-white/50">{p.role} · {p.company}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.reasons.length ? (
                    p.reasons.map((r) => <Chip key={r.label} kind={r.kind}>{r.label}</Chip>)
                  ) : (
                    <span className="text-xs text-white/35">No direct overlap, ranked on semantic similarity</span>
                  )}
                </div>
              </div>
              <div className="hidden flex-col items-end gap-1 md:flex">
                <DomainBadge mxOk={p.mxOk} />
                <span className="text-xs text-white/40">{p.sector} · {p.city}</span>
              </div>
              <ScoreRing score={p.score} />
              <ChevronRight className="size-5 text-white/30 transition group-hover:translate-x-1 group-hover:text-white" />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
