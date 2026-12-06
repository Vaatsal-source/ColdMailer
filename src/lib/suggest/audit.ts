/**
 * Draft claim audit: does an email mention anything the user did not confirm?
 *
 * It looks for schools, employers, skills and interests in the draft text and flags any that
 * is not among the sender's confirmed facts (the recipient's own company and sector are fine to
 * mention). It is advisory in the editor, and a property test runs it over every template and
 * variant so a future template edit cannot quietly introduce a claim.
 *
 * Pure and standalone: the vocabularies are passed in, so it runs in the browser and in tests.
 */

export type Vocab = {
  institutes: { name: string; patterns: RegExp[] }[];
  /** Employer names to look for, e.g. every startup and past employer in the catalog. */
  companies: string[];
  skills: Record<string, RegExp>;
  interests: Record<string, RegExp>;
};

export type Allowed = {
  education: string[];
  companies: string[];
  skills: string[];
  interests: string[];
  /** Always fine to mention: who the email is addressed to. */
  recipientCompany: string;
  recipientSector?: string;
};

export type Violation = { kind: "school" | "company" | "skill" | "interest"; text: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lower = (xs: string[]) => new Set(xs.map((x) => x.toLowerCase()));

export function auditDraft(
  text: string,
  allowed: Allowed,
  vocab: Vocab,
  sameCompany: (a: string, b: string) => boolean = (a, b) => a.toLowerCase() === b.toLowerCase(),
): Violation[] {
  const out: Violation[] = [];
  // Company names contain ordinary words ("Cashfree Payments"). Mentioning the recipient's or the
  // user's own employer is fine and says nothing about skills, so mask those names before scanning.
  const mine = [allowed.recipientCompany, ...allowed.companies];
  const scan = mine.reduce((t, name) => (name ? t.replace(new RegExp(escape(name), "gi"), " ") : t), text);
  const education = lower(allowed.education);
  const skills = lower(allowed.skills);
  const interests = lower([...allowed.interests, ...(allowed.recipientSector ? [allowed.recipientSector] : [])]);

  for (const inst of vocab.institutes) {
    if (inst.patterns.some((p) => p.test(scan)) && !education.has(inst.name.toLowerCase())) out.push({ kind: "school", text: inst.name });
  }

  for (const name of vocab.companies) {
    // Case-sensitive, whole word. A brand written in lowercase ("slice") is matched only when
    // capitalised: "Slice" mid-sentence is the company, "slice" is the ordinary word.
    const written = name === name.toLowerCase() ? name.charAt(0).toUpperCase() + name.slice(1) : name;
    if (!new RegExp(`(?<![\\w])${escape(written)}(?![\\w])`).test(text)) continue;
    if (!mine.some((m) => sameCompany(m, name))) out.push({ kind: "company", text: name });
  }

  for (const [label, re] of Object.entries(vocab.skills)) {
    if (re.test(scan) && !skills.has(label.toLowerCase())) out.push({ kind: "skill", text: label });
  }
  for (const [label, re] of Object.entries(vocab.interests)) {
    if (re.test(scan) && !interests.has(label.toLowerCase())) out.push({ kind: "interest", text: label });
  }

  // One entry per thing, in a stable order.
  const seen = new Set<string>();
  return out.filter((v) => !seen.has(`${v.kind}:${v.text}`) && seen.add(`${v.kind}:${v.text}`));
}

export const describeViolation = (v: Violation) =>
  ({ school: `the school “${v.text}”`, company: `the employer “${v.text}”`, skill: `the skill “${v.text}”`, interest: `an interest in ${v.text}` })[v.kind];
