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
  { id: "why-follow", intent: "why", text: "I've been following {company} and would love to learn how your team thinks about it." },

  { id: "ask-chat", intent: "ask", text: "Would you be open to a 15-minute chat?" },
  { id: "ask-note", intent: "ask", text: "May I send a short note on how I could contribute?" },
  { id: "ask-project", intent: "ask", text: "Is there a small project at {company} where I could help?" },
  { id: "ask-hard", intent: "ask", text: "What is the hardest engineering problem at {company} right now?" },

  { id: "close-thanks-reading", intent: "close", text: "Thanks for reading,\n{me}" },
  { id: "close-thanks", intent: "close", text: "Thanks,\n{me}" },
  { id: "close-best", intent: "close", text: "Best,\n{me}" },
];

/** What each intent looks like once it is already in the draft. */
const COVERED: Record<Intent, RegExp> = {
  opener: /^\s*(hi|hello|hey|dear)\b/i,
  intro: /\bI['’]m\s+\w+|\bmy name is\b/i,
  hook: /something we share|connection between us|in common|particularly interested|what i most want to work on/i,
  why: /\badmire\b|\bdrew me\b|\bdrawn to\b|been following|\bis building\b/i,
  ask: /15-minute|\bchat\b|short note|small project|hardest engineering|\bmay i\b|\bwould you\b|\bcould we\b/i,
  // A sign-off at the start of one of the last two lines, e.g. "Thanks,\nAsha".
  close: /(^|\n)\s*(thanks(?: for reading)?|thank you|best|regards|cheers)\b[^\n]*(\n[^\n]*)?$/i,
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

/** Up to `limit` suggestions for the next part of the email. Empty when the draft is complete. */
export function suggest(draft: string, ctx: Context, limit = 3): Suggestion[] {
  const intent = nextIntent(draft);
  if (!intent) return [];

  const out: Suggestion[] = [];
  for (const snip of BANK.filter((s) => s.intent === intent)) {
    // Hook snippets are tied to a matched fact of that kind; others use no reason.
    const reason = snip.when ? ctx.reasons.find((r) => r.kind === snip.when) : undefined;
    if (snip.when && !reason) continue;

    const text = fill(snip.text, slotsFor(ctx, reason));
    if (text && !draft.includes(text)) out.push({ id: snip.id, intent, text });
    if (out.length === limit) break;
  }
  return out;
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
