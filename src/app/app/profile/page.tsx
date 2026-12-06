import { Suspense } from "react";
import Link from "next/link";
import DeleteDataButton from "@/components/app/DeleteDataButton";
import GmailPanel from "@/components/app/GmailPanel";
import ProfileNameForm from "@/components/app/ProfileNameForm";
import { Chip, PageHeader } from "@/components/app/ui";
import { EMPTY_FACTS, getProfile, requireUser } from "@/lib/data";
import { gmailStatus } from "@/lib/mail/send";

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Loaded />
    </Suspense>
  );
}

const GROUPS = [
  { key: "education", title: "Education", kind: undefined },
  { key: "companies", title: "Companies", kind: "company" },
  { key: "skills", title: "Skills", kind: "skill" },
  { key: "interests", title: "Interests", kind: "interest" },
] as const;

async function Loaded() {
  const user = await requireUser();
  const [profile, gmail] = await Promise.all([getProfile(user.id), gmailStatus(user.id)]);
  const facts = profile?.facts ?? EMPTY_FACTS;
  const accountName = user.name && !user.name.includes("@") ? user.name : "";
  const empty = Object.values(facts).every((v) => !v.length);

  return (
    <>
      <PageHeader eyebrow="Profile" title={<>Your <span className="serif">account.</span></>} />

      <section className="glass mb-8 rounded-3xl p-6" aria-label="Account">
        <p className="eyebrow mb-1 text-glow">Account</p>
        <p className="mb-5 text-sm text-white/55">Signed in as <strong className="text-white">{user.email}</strong>. Test emails are only ever sent to this address.</p>
        <ProfileNameForm initial={profile?.displayName ?? accountName} />
      </section>

      <section className="glass mb-8 rounded-3xl p-6" aria-label="Your background">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow mb-1 text-glow">Your background</p>
            <p className="text-sm text-white/55">The confirmed facts every email is built from.</p>
          </div>
          <Link href="/app/background" className="rounded-full border border-line px-5 py-2 text-sm transition hover:bg-white/10">{empty ? "Add your background" : "Edit background"}</Link>
        </div>
        {empty ? (
          <p className="text-sm text-white/45">Nothing confirmed yet.</p>
        ) : (
          GROUPS.map((g) => facts[g.key].length > 0 && (
            <div key={g.key} className="mb-3">
              <h2 className="eyebrow mb-2 text-white/50">{g.title}</h2>
              <div className="flex flex-wrap gap-2">{facts[g.key].map((v) => <Chip key={v} kind={g.kind}>{v}</Chip>)}</div>
            </div>
          ))
        )}
      </section>

      <GmailPanel configured={gmail.configured} connected={gmail.connected} address={gmail.address} notice={null} />
      <DeleteDataButton />
    </>
  );
}
