import { Suspense } from "react";
import { notFound } from "next/navigation";
import EmailEditor from "@/components/app/EmailEditor";
import { EMPTY_FACTS, getDraft, getMatch, getPerson, getProfile, requireUser } from "@/lib/data";

export default function ReviewPage(props: PageProps<"/app/review/[id]">) {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Review {...props} />
    </Suspense>
  );
}

async function Review({ params }: PageProps<"/app/review/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const row = /^[0-9a-f-]{36}$/i.test(id) ? await getPerson(id) : null;
  if (!row) notFound();

  const [match, profile, draft] = await Promise.all([getMatch(user.id, id), getProfile(user.id), getDraft(user.id, id)]);

  return (
    <EmailEditor
      person={{ id, name: row.p.name, role: row.p.role, company: row.s.name, sector: row.s.sector ?? "" }}
      reasons={match?.reasons ?? []}
      sender={{ name: profile?.displayName || (user.name && !user.name.includes("@") ? user.name : "") || user.email.split("@")[0], email: user.email, facts: profile?.facts ?? EMPTY_FACTS }}
      saved={draft ? { template: draft.template, subject: draft.subject, body: draft.body } : null}
    />
  );
}
