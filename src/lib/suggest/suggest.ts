/**
 * Phrase-bank autocomplete for the email editor.
 *
 * A hand-written bank of sentences, grouped by what a cold email needs next.
 * The editor looks at what the draft already covers, picks the first missing
 * part, and offers the snippets for it. Slots are filled ONLY from confirmed
 * facts; a snippet whose slots can't all be filled is dropped, so a suggestion
 * can never contain a blank or an invented claim.
 *
 * Pure and dependency-free on purpose: it runs instantly in the browser with no
 * model, no network, and is unit-tested directly.
 */

export type Intent = "opener" | "intro" | "hook" | "why" | "ask" | "close";
export type Reason = { label: string; kind: "school" | "company" | "skill" | "interest" };

export type Context = {
  first: string; // recipient's first name
  me: string; // sender's first name
  company: string;
  sector?: string;
  education?: string; // sender's first confirmed education
  skills: string[]; // sender's confirmed skills
  reasons: Reason[]; // why this person matched
};

export type Suggestion = { id: string; intent: Intent; text: string };

/** The order a good cold email runs in. */
export const ORDER: Intent[] = ["opener", "intro", "hook", "why", "ask", "close"];

type Snippet = { id: string; intent: Intent; text: string; when?: Reason["kind"] };

const BANK: Snippet[] = [
  { id: "open-hi", intent: "opener", text: "Hi {first}," },
  { id: "open-hello", intent: "opener", text: "Hello {first}," },

  { id: "intro-edu", intent: "intro", text: "I'm {me}, from {education}." },
  { id: "intro-skills", intent: "intro", text: "I'm {me}, and I mostly work with {skills}." },
  { id: "intro-studied", intent: "intro", text: "My name is {me}, and I studied at {education}." },
  { id: "intro-plain", intent: "intro", text: "I'm {me}." },

  // Hooks only use matched facts, chosen by what kind of overlap it is.
  { id: "hook-share", intent: "hook", when: "school", text: "Something we share: {hook}." },
  { id: "hook-link", intent: "hook", when: "school", text: "I noticed a connection between us: {hook}." },
  { id: "hook-share-co", intent: "hook", when: "company", text: "Something we share: {hook}." },
  { id: "hook-link-co", intent: "hook", when: "company", text: "I noticed a connection between us: {hook}." },
  { id: "hook-topic", intent: "hook", when: "interest", text: "I'm particularly interested in {topic}, which is why {company} caught my eye." },
  { id: "hook-topic-2", intent: "hook", when: "interest", text: "{topic} is what I most want to work on, and {company} is doing exactly that." },

  { id: "why-admire", intent: "why", text: "I admire what {company} is building in {sector}." },
  { id: "why-drew", intent: "why", text: "What drew me to {company} is the {sector} problem you're tackling." },
  { id: "why-kind", intent: "why", text: "{company}'s work in {sector} is the kind of problem I'd like to work on." },
  { id: "why-learn", intent: "why", text: "I'd love to learn how your team approaches the problems at {company}." },

  { id: "ask-chat", intent: "ask", text: "Would you be open to a 15-minute chat?" },
  { id: "ask-note", intent: "ask", text: "May I send a short note on how I could contribute?" },
  { id: "ask-project", intent: "ask", text: "Is there a small project at {company} where I could help?" },
  { id: "ask-hard", intent: "ask", text: "What is the hardest engineering problem at {company} right now?" },
  { id: "ask-call", intent: "ask", text: "Would a short call next week work for you?" },

  { id: "close-thanks-reading", intent: "close", text: "Thanks for reading,\n{me}" },
  { id: "close-thanks", intent: "close", text: "Thanks,\n{me}" },
  { id: "close-best", intent: "close", text: "Best,\n{me}" },
  { id: "close-many", intent: "close", text: "Many thanks,\n{me}" },
];

/** What each intent looks like once it is already in the draft. */
const COVERED: Record<Intent, RegExp> = {
  opener: /^\s*(hi|hello|hey|dear)\b/i,
  intro: /\bI['’]m\s+\w+|\bmy name is\b/i,
  hook: /something we share|connection between us|in common|particularly interested|what i most want to work on/i,
  why: /\badmire\b|\bdrew me\b|\bdrawn to\b|kind of problem|how your team approaches|\bis building\b|\bwork at /i,
  ask: /15-minute|\bchat\b|short note|short call|small project|hardest engineering|\bmay i\b|\bwould you\b|\bwould a\b|\bcould we\b/i,
  // A sign-off at the start of one of the last two lines, e.g. "Thanks,\nAsha".
  close: /(^|\n)\s*(many thanks|thanks(?: for reading)?|thank you|best|regards|cheers)\b[^\n]*(\n[^\n]*)?$/i,
};

const ORDER_RANK = Object.fromEntries(ORDER.map((i, n) => [i, n])) as Record<Intent, number>;

/** First part of the email the draft doesn't have yet, or null when it is complete. */
export function nextIntent(draft: string): Intent | null {
  const text = draft.trim();
  for (const intent of ORDER) {
    if (!COVERED[intent].test(text)) return intent;
  }
  return null;
}

/**
 * Lowercase ordinary capitalised words for mid-sentence use, but leave acronyms and
 * mixed-case names alone: "Applied AI" -> "applied AI", "SaaS" stays "SaaS".
 */
export function softLower(text: string): string {
  return text.replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase());
}

/** Build the slot values from confirmed facts. A slot is absent when there is no fact for it. */
function slotsFor(ctx: Context, reason?: Reason): Record<string, string> {
  const slots: Record<string, string | undefined> = {
    first: ctx.first,
    me: ctx.me,
    company: ctx.company,
    sector: ctx.sector ? softLower(ctx.sector) : undefined,
    education: ctx.education,
    skills: ctx.skills.slice(0, 3).join(", "),
    hook: reason?.label,
    topic: reason?.kind === "interest" ? reason.label.replace(/ interest$/i, "") : undefined,
  };
  return Object.fromEntries(Object.entries(slots).filter(([, v]) => v && v.trim())) as Record<string, string>;
}

function fill(text: string, slots: Record<string, string>): string | null {
  let missing = false;
  const out = text.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in slots)) missing = true;
    return slots[key] ?? "";
  });
  return missing ? null : out;
}

/** Every eligible suggestion for the next part of the email. Empty when the draft is complete. */
export function suggestAll(draft: string, ctx: Context): Suggestion[] {
  const intent = nextIntent(draft);
  if (!intent) return [];

  const out: Suggestion[] = [];
  for (const snip of BANK.filter((b) => b.intent === intent)) {
    // Hook snippets are tied to a matched fact of that kind; others use no reason.
    const reason = snip.when ? ctx.reasons.find((r) => r.kind === snip.when) : undefined;
    if (snip.when && !reason) continue;

    const text = fill(snip.text, slotsFor(ctx, reason));
    if (text && !draft.includes(text)) out.push({ id: snip.id, intent, text });
  }
  return out;
}

/** Up to `limit` suggestions. `offset` rotates through the alternatives (the "More" button). */
export function suggest(draft: string, ctx: Context, limit = 3, offset = 0): Suggestion[] {
  const all = suggestAll(draft, ctx);
  if (!all.length) return [];
  const start = ((offset % all.length) + all.length) % all.length;
  return [...all.slice(start), ...all.slice(0, start)].slice(0, limit);
}

/** Insert a suggestion where it belongs: openers lead, closers trail, the rest follow the last line. */
export function applySuggestion(draft: string, s: Suggestion): string {
  const body = draft.trim();
  if (!body) return s.text;
  if (ORDER_RANK[s.intent] === 0) return `${s.text}\n\n${body}`;
  if (s.intent === "close") return `${body}\n\n${s.text}`;
  // After "Hi Name," start a fresh paragraph; otherwise continue the paragraph.
  return body.endsWith(",") ? `${body}\n\n${s.text}` : `${body} ${s.text}`;
}

export type TemplateKey = "short" | "story" | "curious";

const pick = <T,>(options: T[], variant: number): T => options[((variant % options.length) + options.length) % options.length];

/**
 * Full-email templates. They use ONLY the context: confirmed facts and match reasons, so a
 * draft cannot claim anything else. `variant` swaps in alternative wording (variant 0 is the
 * default). A skill match is never quoted as a shared trait: only school, company and
 * interest matches become the "something in common" line.
 */
export function draftEmail(key: TemplateKey, ctx: Context, variant = 0): { subject: string; body: string } {
  const { first, me, company } = ctx;
  const hook = ctx.reasons.find((r) => r.kind !== "skill")?.label ?? null;
  const edu = ctx.education;
  const skills = ctx.skills.slice(0, 3);
  const sector = ctx.sector ? softLower(ctx.sector) : null;

  const opener = `${pick(["Hi", "Hello"], variant)} ${first},`;
  const intro = edu ? pick([`I'm ${me}, from ${edu}.`, `I'm ${me}. I studied at ${edu}.`], variant) : `I'm ${me}.`;
  const common = hook ? ` ${pick([`We have something in common: ${hook}.`, `I noticed a connection between us: ${hook}.`], variant)}` : "";
  const build = skills.length ? ` ${pick([`I work mostly with ${skills.join(", ")}.`, `My main tools are ${skills.join(", ")}.`], variant)}` : "";
  const why = sector ? pick([`what ${company} is building in ${sector}`, `the ${sector} work at ${company}`], variant) : `what ${company} is building`;

  if (key === "story") {
    return {
      subject: pick([hook ? `${hook} → ${company}` : `Hello from ${me}`, `A quick note about ${company}`], variant),
      body: `${opener}\n\n${intro}${common}${build}\n\n${pick([`What drew me to ${company} is ${why}.`, `${company} stood out to me because of ${why}.`], variant)} I'd love to learn how your team thinks about it, and where someone like me could be useful.\n\n${pick(["Would you be open to a 15-minute chat?", "Would a short call next week work for you?"], variant)}\n\n${pick([`Thanks,\n${me}`, `Best,\n${me}`, `Many thanks,\n${me}`], variant)}`,
    };
  }
  if (key === "curious") {
    return {
      subject: pick([`A question about ${company}`, `A question about the work at ${company}`], variant),
      body: `${opener}\n\n${intro}${common}\n\n${pick([`Quick question: what is the hardest engineering problem at ${company} right now?`, `One question: what is the hardest problem your team at ${company} is working on right now?`], variant)}${build}\n\n${pick([`Thanks for reading,\n${me}`, `Thanks,\n${me}`, `Best,\n${me}`], variant)}`,
    };
  }
  return {
    subject: pick([hook ? `${company} · ${hook}` : `Interested in ${company}`, `Hello from ${me}`], variant),
    body: `${opener}\n\n${intro}${common} I admire ${why}.${build}\n\n${pick(["May I send a short note on how I could contribute?", "Would you be open to a 15-minute chat?", `Is there a small project at ${company} where I could help?`], variant)}\n\n${pick([me, `Thanks,\n${me}`, `Best,\n${me}`], variant)}`,
  };
}
