import type { ProfileFacts } from "@/lib/db/schema";

/**
 * Rule-based fact extraction from CV / free text. No model involved: every fact returned is
 * something that literally appears in (or maps to) the user's text, and the UI makes the user
 * confirm them before they are ever used. Accuracy is tracked by `npm run eval:extract`.
 */

// ── Institutes: canonical name + the ways people write it ────────────────────
type Institute = { name: string; patterns: RegExp[] };

const IIT_CAMPUSES: { campus: string; codes: string[] }[] = [
  { campus: "Bombay", codes: ["IITB", "IIT-B"] },
  { campus: "Delhi", codes: ["IITD", "IIT-D"] },
  { campus: "Madras", codes: ["IITM", "IIT-M"] },
  { campus: "Kanpur", codes: ["IITK", "IIT-K"] },
  { campus: "Kharagpur", codes: ["IITKGP", "IIT-KGP", "IIT KGP"] },
  { campus: "Roorkee", codes: ["IITR", "IIT-R"] },
  { campus: "Guwahati", codes: ["IITG", "IIT-G"] },
  { campus: "Hyderabad", codes: ["IITH", "IIT-H"] },
  { campus: "BHU", codes: ["IITBHU", "IIT-BHU"] },
  { campus: "Indore", codes: ["IITI"] },
  { campus: "Gandhinagar", codes: ["IITGN"] },
  { campus: "Ropar", codes: ["IITRPR"] },
  { campus: "Patna", codes: ["IITP"] },
  { campus: "Mandi", codes: [] },
  { campus: "Jodhpur", codes: ["IITJ"] },
  { campus: "Tirupati", codes: [] },
  { campus: "Dhanbad", codes: ["IIT-ISM"] },
  { campus: "Bhubaneswar", codes: ["IITBBS", "IIT-BBS"] },
  { campus: "Jammu", codes: [] },
  { campus: "Goa", codes: [] },
  { campus: "Palakkad", codes: [] },
  { campus: "Dharwad", codes: [] },
  { campus: "Bhilai", codes: [] },
];

const NIT_CAMPUSES: { campus: string; alias?: string }[] = [
  { campus: "Trichy", alias: "Tiruchirappalli" },
  { campus: "Surathkal", alias: "Karnataka" },
  { campus: "Warangal" },
  { campus: "Calicut" },
  { campus: "Rourkela" },
  { campus: "Durgapur" },
  { campus: "Kurukshetra" },
  { campus: "Silchar" },
  { campus: "Jaipur" },
  { campus: "Allahabad" },
  { campus: "Nagpur" },
  { campus: "Surat" },
  { campus: "Bhopal" },
  { campus: "Jalandhar" },
  { campus: "Hamirpur" },
  { campus: "Patna" },
  { campus: "Raipur" },
  { campus: "Srinagar" },
  { campus: "Delhi" },
  { campus: "Goa" },
];

const INSTITUTES: Institute[] = [
  ...IIT_CAMPUSES.map(({ campus, codes }) => ({
    name: `IIT ${campus}`,
    patterns: [
      new RegExp(`\\bI\\.?I\\.?T\\.?[\\s,.-]*${campus}\\b`, "i"), // IIT Madras, IIT-Madras, I.I.T. Madras
      new RegExp(`Indian Institute of Technology[\\s,(-]*${campus}`, "i"),
      // Codes such as IITD are case-sensitive on purpose, so ordinary lowercase text can't match.
      ...codes.map((c) => new RegExp(`\\b${c.replace(/[-\s]/g, "[-\\s]?")}\\b`)),
    ],
  })),
  ...NIT_CAMPUSES.map(({ campus, alias }) => ({
    name: `NIT ${campus}`,
    patterns: [
      new RegExp(`\\bNIT[\\s,.-]*${campus}\\b`, "i"),
      new RegExp(`National Institute of Technology[\\s,(-]*(?:${campus}${alias ? `|${alias}` : ""})`, "i"),
    ],
  })),
  { name: "NIT Surathkal", patterns: [/\bNIT[\s,.-]*K\b/, /\bNITK\b/] },
  { name: "NIT Warangal", patterns: [/\bNITW\b/] },
  { name: "BITS Pilani", patterns: [/\bBITS[\s,.-]*(?:Pilani|Goa|Hyderabad)\b/i, /Birla Institute of Technology (and|&) Science/i] },
  { name: "IIIT Hyderabad", patterns: [/\bIIIT[\s,.-]*H(yderabad)?\b/i] },
  { name: "IIIT Delhi", patterns: [/\bIIIT[\s,.-]*Delhi\b/i, /Indraprastha Institute of Information Technology/i] },
  { name: "IIIT Bangalore", patterns: [/\bIIIT[\s,.-]*Bangalore\b/i, /\bIIIT-B\b/] },
  { name: "IIM Ahmedabad", patterns: [/\bIIM[\s,.-]*A(hmedabad)?\b/i] },
  { name: "IIM Bangalore", patterns: [/\bIIM[\s,.-]*B(angalore)?\b/i] },
  { name: "IIM Calcutta", patterns: [/\bIIM[\s,.-]*C(alcutta)?\b/i] },
  { name: "IISc Bangalore", patterns: [/\bIISc\b/i, /Indian Institute of Science/i] },
  { name: "Indian School of Business", patterns: [/Indian School of Business/i, /\bISB\b/] },
  { name: "VIT Vellore", patterns: [/\bVIT\b/, /Vellore Institute of Technology/i] },
  { name: "SRM University", patterns: [/\bSRM\b/, /SRM (Institute|University)/i] },
  { name: "Manipal Institute of Technology", patterns: [/Manipal Institute of Technology/i, /\bMIT[\s,-]*Manipal\b/i] },
  { name: "Delhi University", patterns: [/Delhi University/i, /University of Delhi/i, /\bDU\b/] },
  { name: "DTU", patterns: [/\bDTU\b/, /Delhi Technological University/i] },
  { name: "NSUT", patterns: [/\bNSUT\b/, /\bNSIT\b/, /Netaji Subhas (University|Institute) of Technology/i] },
  { name: "Jadavpur University", patterns: [/Jadavpur University/i] },
  { name: "Anna University", patterns: [/Anna University/i] },
  { name: "Thapar Institute", patterns: [/Thapar (Institute|University)/i] },
  { name: "PES University", patterns: [/PES University/i] },
  { name: "RV College of Engineering", patterns: [/RV College of Engineering/i, /\bRVCE\b/] },
  { name: "Ashoka University", patterns: [/Ashoka University/i] },
  { name: "Stanford University", patterns: [/Stanford/i] },
  { name: "MIT", patterns: [/Massachusetts Institute of Technology/i, /\bMIT\b/] },
  { name: "Carnegie Mellon University", patterns: [/Carnegie Mellon/i, /\bCMU\b/] },
  { name: "UC Berkeley", patterns: [/UC Berkeley/i, /University of California,? Berkeley/i] },
  { name: "Cornell University", patterns: [/Cornell/i] },
  { name: "Georgia Tech", patterns: [/Georgia (Institute of Technology|Tech)\b/i] },
  { name: "University of Cambridge", patterns: [/University of Cambridge/i] },
  { name: "University of Oxford", patterns: [/University of Oxford/i] },
  { name: "NUS", patterns: [/National University of Singapore/i, /\bNUS\b/] },
  { name: "ETH Zurich", patterns: [/ETH Z(u|ü)rich/i] },
];

// ── Skills: canonical label + patterns (word-boundary safe) ──────────────────
const SKILLS: Record<string, RegExp> = {
  TypeScript: /\btypescript\b/i,
  JavaScript: /\bjavascript\b|(?<![.\w])js\b(?!on)/i, // "Node.js" does not imply JavaScript
  Python: /\bpython\b/i,
  Java: /\bjava\b(?!script)/i,
  Go: /\bgolang\b|\bgo\s+(?:lang|backend|services?)\b/i,
  Rust: /(?<![-\w])Rust(?![-\w])/, // capitalised only: "rust-proof" is not a language
  "C++": /\bc\+\+/i,
  React: /(?<![-\w])(?:React(?:\.?[Jj][Ss])?|react\.?[Jj][Ss])(?![-\w])/, // "react to feedback" is not the library
  "Next.js": /\bnext\.?js\b/i,
  "Node.js": /\bnode\.?js\b/i,
  Django: /\bdjango\b/i,
  Flask: /\bflask\b/i,
  FastAPI: /\bfastapi\b/i,
  "Spring Boot": /\bspring\s*boot\b/i,
  PostgreSQL: /\bpostgres(?:ql)?\b/i,
  MySQL: /\bmysql\b/i,
  MongoDB: /\bmongo(?:db)?\b/i,
  Redis: /\bredis\b/i,
  Kafka: /\bkafka\b/i,
  Docker: /\bdocker\b/i,
  Kubernetes: /\bkubernetes\b|\bk8s\b/i,
  Terraform: /\bterraform\b/i,
  AWS: /\baws\b|amazon web services/i,
  GCP: /\bgcp\b|google cloud/i,
  "Machine learning": /machine learning|\bml\b/i,
  "Deep learning": /deep learning/i,
  NLP: /\bnlp\b|natural language processing/i,
  LLMs: /\bllms?\b|language models?|\bgenai\b|generative ai/i,
  "Computer vision": /computer vision/i,
  PyTorch: /\bpytorch\b/i,
  TensorFlow: /\btensorflow\b/i,
  Embeddings: /\bembeddings?\b/i,
  "System design": /system design|distributed systems?/i,
  APIs: /\b(?:rest(?:ful)?|graphql|grpc)?\s*apis?\b/i,
  Payments: /\bpayments?\b|\bupi\b/i,
  SQL: /\bsql\b/i,
  "Data engineering": /data engineering|\betl\b|data pipelines?/i,
  Android: /\bandroid\b|\bkotlin\b/i,
  iOS: /\bios\b|(?<![-\w])Swift(?:UI)?(?![-\w])|\bswiftui\b/i,
  Flutter: /\bflutter\b/i,
  Figma: /\bfigma\b/i,
  "Product management": /product management|product manager/i,
};

/**
 * Single-letter or common-word languages. Matching them anywhere in prose would be wrong
 * ("go live", "plan C"), so they count only as an item in a skills list.
 */
const BARE_SKILL_TOKENS: Record<string, string> = { c: "C", "c#": "C#", go: "Go", r: "R" };

// ── Interests: sector keyword -> canonical interest ──────────────────────────
const INTERESTS: Record<string, RegExp> = {
  Fintech: /fintech|payments?|lending|\bupi\b|banking|neobank|wealth/i,
  "Developer tools": /developer tools?|dev ?tools?|\bsdks?\b|open[- ]source|developer (?:experience|platform)/i,
  "Applied AI": /\bai\b|machine learning|\bllms?\b|\bnlp\b|computer vision/i,
  Climate: /climate|clean ?tech|clean energy|\bev\b|electric vehicles?|renewable|sustainab|\bsolar\b|batter(?:y|ies)/i,
  Healthtech: /health ?tech|healthcare|wellness|medical/i,
  Edtech: /ed ?tech|e-?learning|online learning|learning platform/i,
  Commerce: /e-?commerce|retail|marketplace|\bd2c\b|quick commerce/i,
  "Space & deep tech": /space ?tech|space (?:startups?|industry|sector|exploration|compan(?:y|ies))|aerospace|satellites?|rockets?|launch vehicles?|deep ?tech|robotics/i,
  SaaS: /\bsaas\b|b2b software|enterprise software/i,
  Consumer: /consumer (?:apps?|products?|tech)|social (?:apps?|networks?|media|platforms?)/i,
  Infra: /infrastructure|\bdevops\b|cloud platform|\bsre\b/i,
};

const ROLE_WORDS = /\b(intern(?:ship)?|engineer|developer|analyst|manager|founder|associate|consultant|researcher|designer|scientist|sde|swe)\b/i;
const ROLE_NOUN = "intern(?:ship)?|engineer|developer|analyst|manager|founder|associate|consultant|researcher|designer|scientist|sde|swe";

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s\-–—•*·|:,]+|[\s\-–—•*·|:,.]+$/g, "").trim();

function uniq(items: string[]) {
  const seen = new Set<string>();
  return items.map(clean).filter((x) => {
    const k = x.toLowerCase();
    if (!x || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ── Sections ───────────────────────────────────────────────────────────────────
const HEADERS: Record<string, RegExp> = {
  experience: /^\s*(?:work\s+|professional\s+|relevant\s+)?(?:experience|employment|internships?|work history)\s*:?\s*$/i,
  skills: /^\s*(?:technical\s+|key\s+|core\s+)?(?:skills?|technologies|tech stack|tools|languages)\s*:?\s*$/i,
  other: /^\s*(?:education|projects?|achievements?|awards?|certifications?|interests?|summary|objective|publications?|positions? of responsibility|extra-?curriculars?|activities|references|profile)\s*:?\s*$/i,
};
const SKILLS_INLINE = /^\s*(?:technical\s+|key\s+|core\s+)?(?:skills?|technologies|tech stack|tools|programming languages|languages)\s*[:\-–]\s*(.*)$/i;

function sectionOf(line: string): "experience" | "skills" | "other" | null {
  for (const [name, re] of Object.entries(HEADERS)) if (re.test(line)) return name as "experience" | "skills" | "other";
  return null;
}

// ── Education ──────────────────────────────────────────────────────────────────
function extractEducation(text: string): string[] {
  const found: string[] = [];
  for (const inst of INSTITUTES) {
    if (!inst.patterns.some((p) => p.test(text))) continue;
    // "MIT" is also how people abbreviate Manipal Institute of Technology.
    if (inst.name === "MIT" && /manipal/i.test(text) && !/massachusetts/i.test(text)) continue;
    found.push(inst.name);
  }
  return found;
}

// ── Companies ──────────────────────────────────────────────────────────────────
const LEGAL_SUFFIX = /\s+(?:pvt\.?|private|ltd\.?|limited|inc\.?|llp|corp\.?)(?=\s|$)/gi;
const COMPANY_STOP = new Set(["for", "over", "during", "in", "as", "and", "where", "last", "this", "then", "since", "from", "to", "on", "at", "with", "who", "which", "that", "a", "the", "an", "my", "our", "until", "while", "after", "before", "building", "working", "doing"]);
const NOT_A_COMPANY = /^(?:the|a|an|my|our|university|college|institute|school|present|current|home|remote|india|company|startup|a startup|an internship)$/i;
const CAP = "[A-Za-z][\\w&.'-]*(?:\\s+[A-Za-z][\\w&.'-]*){0,4}";

/** Take the words that look like a company name and stop at the first ordinary word. */
function companyFrom(raw: string): string | null {
  const words: string[] = [];
  for (const w of raw.trim().split(/\s+/)) {
    if (COMPANY_STOP.has(w.toLowerCase().replace(/[.,]$/, ""))) break;
    if (w.endsWith(".") && !/^(?:pvt|ltd|inc|corp)\.$/i.test(w)) {
      words.push(w.slice(0, -1)); // a full stop that is not part of "Pvt." / "Ltd." ends the sentence
      break;
    }
    words.push(w);
    if (words.length === 4) break;
  }
  let name = clean(words.join(" ").replace(LEGAL_SUFFIX, ""));
  name = name.replace(LEGAL_SUFFIX, "");
  if (!name || name.length < 2 || /\d/.test(name) || NOT_A_COMPANY.test(name)) return null;
  // A name typed entirely in lowercase is normalised to Title Case; mixed case is kept as written.
  return name
    .split(" ")
    .map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

const isInstitute = (name: string) => INSTITUTES.some((i) => i.patterns.some((p) => p.test(name)));

function extractCompanies(text: string): string[] {
  const out: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  let section: "experience" | "skills" | "other" | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const header = sectionOf(line);
    if (header) {
      section = header;
      continue;
    }
    if (line.length > 160) continue;

    // 1. "Role at Company", "Company - Role", "Company | Role", "Role, Company"
    if (ROLE_WORDS.test(line)) {
      const at = line.match(new RegExp(`\\b(?:at|@)\\s+(${CAP})`));
      if (at) out.push(at[1]);
      // The separator is a pipe, a dash, or a hyphen with spaces: "Final-year student" is not "Final - student".
      const lead = line.match(new RegExp(`^([A-Z][\\w&.'-]*(?:\\s+[A-Z][\\w&.'-]*){0,3})(?:\\s*[|—–]\\s*|\\s+-\\s+).*\\b(?:${ROLE_NOUN})`, "i"));
      if (lead) out.push(lead[1]);
      // Role first, company second: "Software Developer - Fidelity Investments (2 years)".
      const roleFirst = line.match(new RegExp(`^[^-–—|]*\\b(?:${ROLE_NOUN})\\b[^-–—|]*\\s+[-–—]\\s+([A-Z][^(,|]+)`, "i"));
      // The "i" flag lets [A-Z] match lowercase, so insist on a real capital: "(2023 - present)" is a date.
      if (roleFirst && /^[A-Z]/.test(roleFirst[1]) && !ROLE_WORDS.test(roleFirst[1])) out.push(roleFirst[1]);
      const trail = line.match(new RegExp(`\\b(?:${ROLE_NOUN})\\s*,\\s*(${CAP})`, "i"));
      if (trail) out.push(trail[1]);
    }

    // 2. Plain sentences: "interned at X", "worked at X", "joined X"
    for (const m of line.matchAll(new RegExp(`\\b(?:interned|interning|worked|working|work|employed|interns?|internships?|stints?|roles?|jobs?|positions?)\\s+(?:at|with|for)\\s+([^.;(\\n]+)`, "gi"))) {
      // "Postman and Hasura" lists two employers. Commas are left alone: they separate a city.
      // Only split when the next word starts a name (a capital), so "...and worked on X" is not one.
      for (const part of m[1].split(/\s+(?:and|&)\s+(?=[A-Z0-9])/)) out.push(part);
    }
    for (const m of line.matchAll(new RegExp(`\\bjoined\\s+(${CAP})`, "gi"))) out.push(m[1]);

    // 3. Inside an experience section, a short title-case line followed by a role/date line
    //    is the company ("Acme Labs" / "Backend Intern  Jun 2025 - Aug 2025").
    if (section === "experience") {
      const next = lines.slice(i + 1).find((l) => l);
      const candidate = line.split(",")[0].trim();
      const words = candidate.split(/\s+/);
      const titleCase = words.every((w) => /^[A-Z0-9&][\w&.'-]*$/.test(w));
      if (next && ROLE_WORDS.test(next) && words.length <= 5 && titleCase && !ROLE_WORDS.test(candidate) && !/\d/.test(candidate)) out.push(candidate);
    }
  }

  return uniq(out.map((c) => companyFrom(c) ?? "")).filter((c) => !isInstitute(c));
}

// ── Skills ─────────────────────────────────────────────────────────────────────
function extractSkills(text: string): string[] {
  const found = new Set(Object.entries(SKILLS).filter(([, re]) => re.test(text)).map(([label]) => label));

  // Bare tokens count only as items of a skills list ("Skills: C++, C, Rust, Go").
  const lines = text.split(/\r?\n/);
  let inSkills = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      inSkills = false;
      continue;
    }
    const header = sectionOf(line);
    if (header) {
      inSkills = header === "skills";
      continue;
    }
    const inline = line.match(SKILLS_INLINE);
    const items = inline ? inline[1] : inSkills ? line : null;
    if (items === null) continue;
    for (const token of items.split(/[,;|•·/]/)) {
      const label = BARE_SKILL_TOKENS[token.trim().toLowerCase()];
      if (label) found.add(label);
    }
  }
  return [...found];
}

export function extractFacts(text: string): ProfileFacts {
  const companies = extractCompanies(text);
  // Employer names are not statements of interest ("Gamma Robotics" is not an interest in robotics).
  let interestText = text;
  for (const c of companies) interestText = interestText.split(c).join(" ");
  const interests = Object.entries(INTERESTS).filter(([, re]) => re.test(interestText)).map(([label]) => label);

  return {
    education: extractEducation(text),
    companies,
    skills: extractSkills(text),
    interests,
  };
}

/** Flat text used for the semantic embedding of a profile. */
export function profileToText(facts: ProfileFacts, rawText?: string | null): string {
  const parts = [
    facts.education.length ? `Studied at ${facts.education.join(", ")}.` : "",
    facts.companies.length ? `Worked at ${facts.companies.join(", ")}.` : "",
    facts.skills.length ? `Skills: ${facts.skills.join(", ")}.` : "",
    facts.interests.length ? `Interested in ${facts.interests.join(", ")}.` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : (rawText ?? "").slice(0, 600);
}

export { INSTITUTES, SKILLS, INTERESTS };
