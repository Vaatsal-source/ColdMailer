import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import Logo from "@/components/Logo";
import Reveal from "@/components/landing/Reveal";
import SceneLoader from "@/components/landing/SceneLoader";
import SmoothScroll from "@/components/landing/SmoothScroll";

const NAV = [
  { n: "01", label: "Home", href: "#top" },
  { n: "02", label: "How it works", href: "#how" },
  { n: "03", label: "Principles", href: "#principles" },
];

const STEPS = [
  { n: "01", title: "Add your background", body: "Drop a CV or answer a few questions. We pull out education, past companies, skills and interests." },
  { n: "02", title: "Find the right people", body: "Founders ranked by what you genuinely share, each with the reason spelled out." },
  { n: "03", title: "Read their story", body: "A clean profile of each person's path, so you know who you are writing to." },
  { n: "04", title: "Review and send", body: "A short email built only from real shared facts. Edit it, then send a test to yourself." },
  { n: "05", title: "Track what happens", body: "See who was contacted, who is queued, and what came back." },
];

const PRINCIPLES = [
  { big: "₹0", label: "Monthly running cost", note: "Free tiers and open models only" },
  { big: "0", label: "Paid API keys", note: "Embeddings and drafting run open-source" },
  { big: "1", label: "Inbox it can send to", note: "A hard guard: test sends go to you" },
];

const TICKER = ["Fintech", "Developer tools", "Applied AI", "Climate", "Health", "Commerce", "Consumer", "Infra", "Education"];

export default function Landing() {
  return (
    <SmoothScroll>
      <main id="top">
        {/* ── Hero ───────────────────────────────────────────── */}
        <section className="hero-gradient relative flex min-h-screen flex-col overflow-hidden text-white">
          <header className="relative z-20 flex items-center justify-between px-6 py-6 md:px-10">
            <Link href="/" aria-label="Coldstart home">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
              {NAV.map((item) => (
                <a key={item.n} href={item.href} className="group flex items-baseline gap-1.5 text-xl transition-opacity hover:opacity-70">
                  <span className="serif text-[0.6rem] opacity-70">/{item.n}</span>
                  {item.label}
                </a>
              ))}
            </nav>
            <Link href="/app" className="rounded-full bg-white px-5 py-2 text-sm font-medium text-black md:hidden">
              Open
            </Link>
          </header>

          <div className="pointer-events-none absolute inset-x-0 bottom-[30%] top-[9%] z-10">
            <SceneLoader />
          </div>

          <div className="relative z-20 flex flex-1 items-center justify-between px-6 text-3xl md:px-24 md:text-5xl">
            <span className="font-light">Cold</span>
            <span className="font-light">start</span>
          </div>

          <div className="relative z-20 px-6 pb-4 text-center md:px-10">
            <h1 className="mx-auto max-w-3xl text-2xl font-light leading-snug md:text-4xl">
              Cold email, <span className="serif text-[1.15em]">made warm.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-white/80 md:text-base">
              Find the founders you actually have something in common with, then write to them honestly.
            </p>
          </div>

          <footer className="relative z-20 flex items-end justify-between gap-4 px-6 pb-8 md:px-10">
            <p className="eyebrow hidden leading-relaxed md:block">
              Startups in India
              <br />
              Built for the Proofr assignment
            </p>
            <Link
              href="/app"
              className="group ml-auto flex items-center gap-4 rounded-full border border-white/30 bg-white/10 py-2 pl-6 pr-2 backdrop-blur transition hover:bg-white/20"
            >
              <span className="eyebrow">Open the tool</span>
              <span className="grid size-11 place-items-center rounded-full bg-white text-black transition-transform group-hover:rotate-12">
                <Mail className="size-5" />
              </span>
            </Link>
          </footer>
        </section>

        {/* ── Marquee ────────────────────────────────────────── */}
        <div className="overflow-hidden border-y border-line py-5" aria-hidden>
          <div className="marquee flex w-max gap-12 whitespace-nowrap text-2xl text-white/50">
            {[...TICKER, ...TICKER, ...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="flex items-center gap-12">
                {t} <span className="serif text-ember">✕</span>
              </span>
            ))}
          </div>
        </div>

        {/* ── Statement ──────────────────────────────────────── */}
        <section className="mx-auto max-w-5xl px-6 py-32 md:px-10">
          <Reveal>
            <p className="eyebrow mb-8 text-glow">The idea</p>
            <h2 className="text-3xl font-light leading-tight md:text-6xl">
              Most cold emails fail because they could have been sent to <span className="serif text-glow">anyone</span>.
              Ours are built from what you and the founder truly <span className="serif text-glow">share</span>.
            </h2>
          </Reveal>
        </section>

        {/* ── How it works ───────────────────────────────────── */}
        <section id="how" className="mx-auto max-w-7xl px-6 pb-32 md:px-10">
          <Reveal>
            <p className="eyebrow mb-3 text-glow">How it works</p>
            <h2 className="mb-14 text-4xl font-light md:text-6xl">
              Five screens, <span className="serif">one honest email.</span>
            </h2>
          </Reveal>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-5">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 80} className="bg-ink">
                <article className="group h-full p-7 transition-colors hover:bg-white/[0.04]">
                  <span className="serif text-3xl text-ember">/{s.n}</span>
                  <h3 className="mt-16 text-xl">{s.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/55">{s.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── Principles ─────────────────────────────────────── */}
        <section id="principles" className="border-t border-line">
          <div className="mx-auto grid max-w-7xl gap-px px-6 py-24 md:grid-cols-3 md:px-10">
            {PRINCIPLES.map((p, i) => (
              <Reveal key={p.label} delay={i * 100}>
                <div className="py-6 md:px-8">
                  <div className="text-8xl font-light tracking-tight text-glow md:text-9xl">{p.big}</div>
                  <p className="eyebrow mt-4">{p.label}</p>
                  <p className="mt-1 text-sm text-white/50">{p.note}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ── Closing CTA ────────────────────────────────────── */}
        <section className="hero-gradient relative overflow-hidden px-6 py-32 text-center text-white md:px-10">
          <Reveal>
            <h2 className="mx-auto max-w-3xl text-4xl font-light leading-tight md:text-7xl">
              Ready to write to someone <span className="serif">worth writing to?</span>
            </h2>
            <Link
              href="/app"
              className="mt-12 inline-flex items-center gap-3 rounded-full bg-white px-8 py-4 text-lg font-medium text-black transition hover:scale-[1.03]"
            >
              Open the tool <ArrowUpRight className="size-5" />
            </Link>
          </Reveal>
        </section>

        <footer className="flex flex-col items-center justify-between gap-2 px-6 py-8 text-sm text-white/40 md:flex-row md:px-10">
          <Logo />
          <p>Test sends only. No real founders are emailed. <Link href="/privacy" className="underline underline-offset-4 hover:text-white">Privacy</Link></p>
        </footer>
      </main>
    </SmoothScroll>
  );
}
