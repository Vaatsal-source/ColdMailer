import type { Facts } from "./metrics.ts";

/**
 * Hand-labelled CV snippets. `expected` is what a careful person would extract, NOT what the
 * extractor currently returns, so the gaps stay visible.
 *
 * These are synthetic: they are written to cover the layouts and traps that matter (name
 * variants, role-line formats, look-alike words). They set a baseline and catch regressions;
 * they are not a measure of accuracy on real CVs. Add real, consented examples over time.
 */
export type Case = { id: string; note: string; text: string; expected: Facts };

const none: Facts = { education: [], companies: [], skills: [], interests: [] };
const f = (p: Partial<Facts>): Facts => ({ ...none, ...p });

export const CASES: Case[] = [
  {
    id: "clean-standard",
    note: "Typical CV with headed sections",
    text: `Asha Verma
asha@example.com | github.com/asha
EDUCATION
B.Tech, Computer Science and Engineering, Indian Institute of Technology, Roorkee (2022-2026), CGPA 8.9
EXPERIENCE
Backend Engineer Intern at Acme Labs (Jun 2025 - Aug 2025)
- Built payments APIs in TypeScript and PostgreSQL
SKILLS
TypeScript, Python, PostgreSQL, Docker
INTERESTS
Fintech, developer tools`,
    expected: f({ education: ["IIT Roorkee"], companies: ["Acme Labs"], skills: ["TypeScript", "Python", "PostgreSQL", "Docker", "APIs", "Payments"], interests: ["Fintech", "Developer tools"] }),
  },
  {
    id: "iit-short-form",
    note: "Campus written as IIT-B / IITB",
    text: `Rohan Mehta
B.Tech Mechanical Engineering, IIT-B (2021-2025)
Member of the IITB Racing team.`,
    expected: f({ education: ["IIT Bombay"] }),
  },
  {
    id: "iit-bhu",
    note: "Long name with campus in brackets",
    text: `Education: B.Tech, Indian Institute of Technology (BHU) Varanasi, 2020-2024`,
    expected: f({ education: ["IIT BHU"] }),
  },
  {
    id: "two-degrees",
    note: "Two institutes",
    text: `EDUCATION
M.Tech, Indian Institute of Technology Madras, 2024-2026
B.Tech, NIT Trichy, 2020-2024`,
    expected: f({ education: ["IIT Madras", "NIT Trichy"] }),
  },
  {
    id: "unlisted-college",
    note: "A college the extractor has no entry for",
    text: `B.E. Computer Science, Manipal Institute of Technology, 2021-2025`,
    expected: f({ education: ["Manipal Institute of Technology"] }),
  },
  {
    id: "bits-campus",
    note: "BITS with a campus name",
    text: `B.E. (Hons) Electronics, BITS Pilani (Goa Campus), 2021-2025`,
    expected: f({ education: ["BITS Pilani"] }),
  },
  {
    id: "dash-and-pipe-roles",
    note: "Company first, then role, with a dash or pipe",
    text: `EXPERIENCE
Razorpay - Backend Intern (May-Jul 2025)
Zerodha | SDE Intern | 2024`,
    expected: f({ companies: ["Razorpay", "Zerodha"] }),
  },
  {
    id: "at-format",
    note: "Role at Company, including a three-word company",
    text: `Software Engineer at Postman (2024-present)
Research Intern at Microsoft Research India (Summer 2023)`,
    expected: f({ companies: ["Postman", "Microsoft Research India"] }),
  },
  {
    id: "prose-summary",
    note: "Company mentioned in a sentence with a past-tense verb",
    text: `Summary: I interned at Swiggy last summer and worked on data pipelines.`,
    expected: f({ companies: ["Swiggy"], skills: ["Data engineering"] }),
  },
  {
    id: "legal-suffix",
    note: "Company written with a legal suffix",
    text: `Data Analyst Intern at Acme Technologies Pvt. Ltd. (2025)`,
    expected: f({ companies: ["Acme Technologies"] }),
  },
  {
    id: "skill-spellings",
    note: "Informal spellings of common tools",
    text: `Skills: ReactJS, NodeJS, Golang, Postgres, k8s, AWS, GCP, Tensorflow`,
    expected: f({ skills: ["React", "Node.js", "Go", "PostgreSQL", "Kubernetes", "AWS", "GCP", "TensorFlow"] }),
  },
  {
    id: "skill-lookalikes",
    note: "Words that resemble skills but are not",
    text: `Skills: JavaScript, SQL.
Outside work: I go running every morning, enjoy go-to-market strategy, and we ship features that go live weekly.`,
    expected: f({ skills: ["JavaScript", "SQL"] }),
  },
  {
    id: "education-heading",
    note: "The word 'Education' is a heading, not an interest",
    text: `EDUCATION
B.Tech, IIT Delhi
Interests: fintech`,
    expected: f({ education: ["IIT Delhi"], interests: ["Fintech"] }),
  },
  {
    id: "objective-interests",
    note: "Interests stated in an objective line",
    text: `Objective: looking to join a climate tech or space startup as a firmware engineer.`,
    expected: f({ interests: ["Climate", "Space & deep tech"] }),
  },
  {
    id: "incidental-space",
    note: "'space' used in an unrelated sense",
    text: `Cut log noise by removing extra space and trailing whitespace in the build output.`,
    expected: f(),
  },
  {
    id: "ml-profile",
    note: "ML-heavy CV",
    text: `Projects: fine-tuned LLMs for NLP tasks with PyTorch; built an embeddings-based search service in Python.
Interests: applied AI`,
    expected: f({ skills: ["LLMs", "NLP", "PyTorch", "Embeddings", "Python"], interests: ["Applied AI"] }),
  },
  {
    id: "short-paste",
    note: "Two lines pasted into the text box",
    text: `Final-year CS student at IIT Delhi. Interested in fintech.`,
    expected: f({ education: ["IIT Delhi"], interests: ["Fintech"] }),
  },
  {
    id: "lowercase-paste",
    note: "Everything typed in lowercase",
    text: `b.tech from iit roorkee. interned at acme labs. i like typescript and fintech.`,
    expected: f({ education: ["IIT Roorkee"], companies: ["Acme Labs"], skills: ["TypeScript"], interests: ["Fintech"] }),
  },
  {
    id: "no-signal",
    note: "Nothing relevant: must return nothing",
    text: `I like chess, long walks and cooking on weekends.`,
    expected: f(),
  },
];
