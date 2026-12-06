import { Suspense } from "react";
import AppointmentForm from "@/components/app/AppointmentForm";
import CalendarView from "@/components/app/CalendarView";
import { PageHeader } from "@/components/app/ui";
import { buildItems } from "@/lib/calendar/calendar";
import { getAppointments, getOutreach, loadCatalog, requireUser } from "@/lib/data";

export default function CalendarPage() {
  return (
    <Suspense fallback={<p className="text-white/40">Loading…</p>}>
      <Loaded />
    </Suspense>
  );
}

// Read once on the server, so the page and its client part agree on what "now" is.
const clock = () => Date.now();

async function Loaded() {
  const user = await requireUser();
  const [rows, appts, catalog] = await Promise.all([getOutreach(user.id), getAppointments(user.id), loadCatalog()]);
  const items = buildItems(
    rows.map(({ o, name, company }) => ({ id: o.id, personId: o.personId, status: o.status, sentAt: o.sentAt, followUpAt: o.followUpAt, name, company })),
    appts.map(({ a, name }) => ({ id: a.id, personId: a.personId, title: a.title, startsAt: a.startsAt, durationMin: a.durationMin, location: a.location, notes: a.notes, name })),
  );
  const people = catalog.rows.map(({ p, s }) => ({ id: p.id, name: p.name, company: s.name })).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader eyebrow="Calendar" title={<>Don&apos;t lose <span className="serif">a reply.</span></>} />
      <p className="-mt-6 mb-8 max-w-2xl text-sm text-white/55">
        Follow-up reminders come from your sent emails (suggested five days later, and you can change them). Appointments are ones you add. Coldstart never reads your inbox: to pull dates out of a reply, paste it below. Export any item to your own calendar.
      </p>
      <AppointmentForm people={people} />
      <CalendarView items={items} now={clock()} />
    </>
  );
}
