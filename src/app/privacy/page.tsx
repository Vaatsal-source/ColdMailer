import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: "Privacy policy · Coldstart" };

const ISSUES = "https://github.com/Vaatsal-source/ColdMailer/issues";

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 leading-relaxed text-white/80">
      <Link href="/" aria-label="Coldstart home"><Logo /></Link>
      <h1 className="mb-2 mt-12 text-4xl font-light text-white">Privacy policy</h1>
      <p className="mb-10 text-sm text-white/45">Last updated 6 December 2026. Coldstart is an assignment project, not a commercial service.</p>

      <Section title="What we store">
        <ul className="list-disc space-y-2 pl-5">
          <li>Your account: name, email address and sign-in session, held by Neon Auth.</li>
          <li>The facts you confirm from your CV (education, companies, skills, interests) and the name you choose to sign emails with. The CV file itself is read once and is not stored.</li>
          <li>Your match scores, saved drafts and outreach log, and any follow-up dates and appointments you add. A reply you paste to find dates is read in your browser and is not sent or stored.</li>
          <li>If you connect Gmail: your Gmail address and a refresh token, stored encrypted.</li>
          <li>Request counters used for rate limiting, keyed by your account or IP address, which are deleted after a day.</li>
        </ul>
      </Section>

      <Section title="What we do not do">
        <ul className="list-disc space-y-2 pl-5">
          <li>We never email a founder. Every send goes to your own address.</li>
          <li>We ask Google only for permission to send mail (<code className="text-glow">gmail.send</code>). That permission cannot read, list or delete your email.</li>
          <li>We do not sell your data or use it for advertising.</li>
        </ul>
      </Section>

      <Section title="Who processes it">
        <ul className="list-disc space-y-2 pl-5">
          <li>Vercel hosts the app and Neon hosts the database and sign-in.</li>
          <li>Google handles Gmail sign-in and sending, if you use them.</li>
          <li>Without Gmail, test sends go to <a className="underline underline-offset-4" href="https://ethereal.email">Ethereal</a>, a fake mailbox that stores the message so you can preview it. Avoid putting sensitive text in test drafts.</li>
          <li>The ranking model is downloaded from Hugging Face. None of your data is sent there.</li>
        </ul>
      </Section>

      <Section title="Deleting your data">
        <p>On the Outreach page, choose <strong className="text-white">Delete my account and data</strong>. It revokes the Gmail connection at Google, then removes your profile, drafts, matches, outreach log, appointments and sign-in account. You can also disconnect Gmail alone from the same page, or remove access at <a className="underline underline-offset-4" href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</p>
      </Section>

      <Section title="Contact">
        <p>Questions or deletion help: <a className="underline underline-offset-4" href={ISSUES}>open an issue on the project repository</a>.</p>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 text-xl text-white">{title}</h2>
      {children}
    </section>
  );
}
