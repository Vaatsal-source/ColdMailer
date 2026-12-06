import { Suspense } from "react";
import Link from "next/link";
import { Avatar, PageHeader } from "@/components/app/ui";
import { getProfile, rankPeople, requireUser } from "@/lib/data";

export default function ReviewIndex() {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Picker />
    </Suspense>
  );
}

async function Picker() {
  const user = await requireUser();
  const top = (await rankPeople(await getProfile(user.id))).slice(0, 12);
  return (
    <>
      <PageHeader eyebrow="Step 3" title={<>Who do you want to <span className="serif">write to?</span></>} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {top.map((p) => (
          <li key={p.id}>
            <Link href={`/app/review/${p.id}`} className="glass flex items-center gap-4 rounded-2xl p-4 transition hover:bg-white/[0.08]">
              <Avatar name={p.name} />
              <span className="min-w-0 flex-1">
                {p.name}
                <span className="block truncate text-sm text-white/50">{p.role} · {p.company}</span>
              </span>
              <span className="text-sm text-white/40">{p.score}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
