import { Suspense } from "react";
import Link from "next/link";
import DeleteDataButton from "@/components/app/DeleteDataButton";
import GmailPanel from "@/components/app/GmailPanel";
import StatusSelect from "@/components/app/StatusSelect";
import { Avatar, PageHeader } from "@/components/app/ui";
import { getOutreach, requireUser } from "@/lib/data";
import { gmailStatus } from "@/lib/mail/send";

type Status = "drafted" | "queued" | "sending" | "sent" | "opened" | "replied" | "bounced" | "failed";

const STATUS: Record<Status, string> = {
  drafted: "bg-white/10 text-white/70",
  queued: "bg-amber/20 text-amber-200",
  sending: "bg-amber/20 text-amber-200",
  sent: "bg-sky-400/20 text-sky-200",
  opened: "bg-violet-400/20 text-violet-200",
  replied: "bg-emerald-400/20 text-emerald-200",
  bounced: "bg-red-500/20 text-red-200",
  failed: "bg-red-500/20 text-red-200",
};

const fmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default function OutreachPage({ searchParams }: PageProps<"/app/outreach">) {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Tracker searchParams={searchParams} />
    </Suspense>
  );
}

async function Tracker({ searchParams }: Pick<PageProps<"/app/outreach">, "searchParams">) {
  const user = await requireUser();
  const [rows, gmail, sp] = await Promise.all([getOutreach(user.id), gmailStatus(user.id), searchParams]);
  const notice = sp.gmail === "connected" ? "connected" : typeof sp.reason === "string" ? sp.reason : null;
  const count = (s: Status) => rows.filter((r) => r.o.status === s).length;

  return (
    <>
      <PageHeader eyebrow="Step 4" title={<>Who you reached, and <span className="serif">what happened.</span></>} />

      <GmailPanel configured={gmail.configured} connected={gmail.connected} address={gmail.address} notice={notice} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(["drafted", "queued", "sent", "replied"] as const).map((s) => (
          <div key={s} className="glass rounded-2xl p-4">
            <p className="text-4xl font-light">{count(s)}</p>
            <p className="eyebrow mt-1 text-white/50">{s}</p>
          </div>
        ))}
      </div>

      {rows.length > 0 && <p className="mb-3 text-xs text-white/40">After a send, set what happened next from the status menu: opened, replied or bounced. Follow-up reminders are on the <Link href="/app/calendar" className="underline underline-offset-4 hover:text-white">Calendar</Link>.</p>}

      {rows.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center">
          <p className="mb-4 text-white/60">Nothing here yet. Draft an email and queue a test send to see it tracked.</p>
          <Link href="/app/people" className="rounded-full bg-white px-6 py-3 font-medium text-black">Find people</Link>
        </div>
      ) : (
        <div className="glass overflow-hidden rounded-3xl">
          <table className="w-full text-left text-sm">
            <thead className="eyebrow border-b border-line text-white/40">
              <tr>
                <th className="px-5 py-4 font-normal">Person</th>
                <th className="px-5 py-4 font-normal">Status</th>
                <th className="hidden px-5 py-4 font-normal md:table-cell">Note</th>
                <th className="px-5 py-4 text-right font-normal">Updated</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ o, name, company }) => (
                <tr key={o.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-4">
                    <Link href={`/app/people/${o.personId}`} className="flex items-center gap-3">
                      <Avatar name={name} />
                      <span>{name}<span className="block text-xs text-white/50">{company}</span></span>
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    {o.status === "sent" || o.status === "opened" || o.status === "replied" || o.status === "bounced" ? (
                      <StatusSelect id={o.id} status={o.status} />
                    ) : (
                      <span className={`rounded-full px-3 py-1 text-xs ${STATUS[o.status]}`}>{o.status}</span>
                    )}
                  </td>
                  <td className="hidden px-5 py-4 text-white/55 md:table-cell">
                    {o.note}
                    {o.previewUrl && <> · <a href={o.previewUrl} target="_blank" rel="noopener noreferrer" className="text-glow underline underline-offset-4">Open preview</a></>}
                  </td>
                  <td className="px-5 py-4 text-right text-white/50">{fmt.format(o.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <DeleteDataButton />
    </>
  );
}
