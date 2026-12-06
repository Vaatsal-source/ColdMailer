import type { ProfileFacts } from "@/lib/db/schema";

/**
 * Rule-based fact extraction from CV / free text. No model involved: every fact
 * returned is something that literally appears in (or maps to) the user's text,
 * and the UI makes the user confirm them before they are ever used.
 */

// ── Institutes: canonical name + the ways people write it ────────────────────
const IIT_CAMPUSES = [
  "Bombay", "Delhi", "Madras", "Kanpur", "Kharagpur", "Roorkee", "Guwahati", "Hyderabad",
  "BHU", "Indore", "Gandhinagar", "Ropar", "Patna", "Mandi", "Jodhpur", "Tirupati", "Dhanbad",
];

const INSTITUTES: { name: string; patterns: RegExp[] }[] = [
  ...IIT_CAMPUSES.map((c) => ({
    name: `IIT ${c}`,
    patterns: [
      new RegExp(`\\bIIT[\\s,.-]*${c}\\b`, "i"),
      new RegExp(`Indian Institute of Technology[\\s,(-]*${c}`, "i"),
    ],
  })),
  { name: "BITS Pilani", patterns: [/\bBITS[\s,.-]*Pilani\b/i, /Birla Institute of Technology (and|&) Science/i] },
  { name: "NIT Trichy", patterns: [/\bNIT[\s,.-]*Trichy\b/i, /National Institute of Technology[\s,]*Tiruchirappalli/i] },
  { name: "NIT Surathkal", patterns: [/\bNIT[\s,.-]*(K|Surathkal)\b/i] },
  { name: "IIIT Hyderabad", patterns: [/\bIIIT[\s,.-]*H(yderabad)?\b/i] },
  { name: "IIM Ahmedabad", patterns: [/\bIIM[\s,.-]*A(hmedabad)?\b/i] },
  { name: "IIM Bangalore", patterns: [/\bIIM[\s,.-]*B(angalore)?\b/i] },
  { name: "IIM Calcutta", patterns: [/\bIIM[\s,.-]*C(alcutta)?\b/i] },
  { name: "IISc Bangalore", patterns: [/\bIISc\b/i, /Indian Institute of Science/i] },
  { name: "VIT Vellore", patterns: [/\bVIT\b/, /Vellore Institute of Technology/i] },
  { name: "Delhi University", patterns: [/Delhi University/i, /University of Delhi/i, /\bDU\b/] },
  { name: "DTU", patterns: [/\bDTU\b/, /Delhi Technological University/i] },
  { name: "Stanford University", patterns: [/Stanford/i] },
  { name: "MIT", patterns: [/Massachusetts Institute of Technology/i, /\bMIT\b/] },
  { name: "Carnegie Mellon University", patterns: [/Carnegie Mellon/i, /\bCMU\b/] },
];

// ── Skills: canonical label + patterns (word-boundary safe) ──────────────────
const SKILLS: Record<string, RegExp> = {
  TypeScript: /\btypescript\b/i,
  JavaScript: /\bjavascript\b|\bjs\b(?!on)/i,
  Python: /\bpython\b/i,
  Java: /\bjava\b(?!script)/i,
  Go: /\bgolang\b|\bgo\s+(?:lang|backend|services?)\b/i,
  Rust: /\brust\b/i,
  "C++": /\bc\+\+/i,
  React: /\breact(?:\.?js)?\b/i,
  "Next.js": /\bnext\.?js\b/i,
  "Node.js": /\bnode\.?js\b/i,
  PostgreSQL: /\bpostgres(?:ql)?\b/i,
  MySQL: /\bmysql\b/i,
  MongoDB: /\bmongo(?:db)?\b/i,
  Redis: /\bredis\b/i,
  Docker: /\bdocker\b/i,
  Kubernetes: /\bkubernetes\b|\bk8s\b/i,
  AWS: /\baws\b|amazon web services/i,
  GCP: /\bgcp\b|google cloud/i,
  "Machine learning": /machine learning|\bml\b/i,
  "Deep learning": /deep learning/i,
  NLP: /\bnlp\b|natural language processing/i,
  LLMs: /\bllms?\b|large language models?|\bgenai\b|generative ai/i,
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
  iOS: /\bios\b|\bswift(?:ui)?\b/i,
  Figma: /\bfigma\b/i,
  "Product management": /product management|product manager/i,
};

// ── Interests: sector keyword -> canonical interest ──────────────────────────
const INTERESTS: Record<string, RegExp> = {
  Fintech: /fintech|payments?|lending|\bupi\b|banking|neobank|wealth/i,
  "Developer tools": /developer tools?|dev ?tools?|\bsdk\b|open[- ]source|\bapis?\b/i,
  "Applied AI": /\bai\b|machine learning|\bllms?\b|\bnlp\b|computer vision/i,
  Climate: /climate|clean ?tech|\bev\b|electric vehicles?|renewable|sustainab/i,
  Healthtech: /health ?tech|healthcare|wellness|medical/i,
  Edtech: /ed ?tech|e-?learning|online learning|learning platform/i,
  Commerce: /e-?commerce|retail|marketplace|\bd2c\b|quick commerce/i,
  "Space & deep tech": /\bspace\b|aerospace|satellite|robotics|deep ?tech/i,
  SaaS: /\bsaas\b|b2b software|enterprise software/i,
  Consumer: /consumer (?:apps?|products?|tech)|social/i,
  Infra: /infrastructure|\bdevops\b|cloud platform|\bsre\b/i,
};

const ROLE_WORDS = /\b(intern(?:ship)?|engineer|developer|analyst|manager|founder|associate|consultant|researcher|designer|scientist|sde|swe)\b/i;

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s\-–—•*·|:,]+|[\s\-–—•*·|:,.]+$/g, "").trim();

function uniq(items: string[]) {
  return [...new Set(items.map(clean).filter(Boolean))];
}

function extractEducation(text: string): string[] {
  const found: string[] = [];
  for (const inst of INSTITUTES) {
    if (inst.patterns.some((p) => p.test(text))) found.push(inst.name);
  }
  return found;
}

/** Companies appear as "Role at Company", "Company — Role" or "Role, Company". */
function extractCompanies(text: string): string[] {
  const out: string[] = [];
  const stop = /^(?:the|a|an|my|our|university|college|institute|school|present|current)$/i;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.length > 140 || !ROLE_WORDS.test(line)) continue;

    // "Software Engineer Intern at Acme Pvt Ltd (Jun 2025 – Aug 2025)"
    const at = line.match(/\b(?:at|@)\s+([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})/);
    if (at) out.push(at[1]);

    // "Acme Labs — Backend Intern" / "Acme Labs | Backend Intern"
    const lead = line.match(/^([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})\s*[—–|-]\s*.*\b(?:intern|engineer|developer|analyst|manager|founder|associate|consultant)/i);
    if (lead) out.push(lead[1]);

    // "Backend Intern, Acme Labs"
    const trail = line.match(/\b(?:intern|engineer|developer|analyst|manager|founder|associate|consultant)\s*,\s*([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3})/i);
    if (trail) out.push(trail[1]);
  }
  return uniq(out).filter((c) => !stop.test(c) && c.length > 1);
}

export function extractFacts(text: string): ProfileFacts {
  const skills = Object.entries(SKILLS).filter(([, re]) => re.test(text)).map(([label]) => label);
  const interests = Object.entries(INTERESTS).filter(([, re]) => re.test(text)).map(([label]) => label);

  return {
    education: extractEducation(text),
    companies: extractCompanies(text),
    skills,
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

export { INSTITUTES };
