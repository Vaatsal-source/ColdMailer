import type { Facts } from "./metrics.ts";

/**
 * Hand-labelled CV snippets. `expected` is what a careful person would extract, NOT what the
 * extractor currently returns, so the gaps stay visible.
 *
 * These are synthetic: they are written to cover the layouts and traps that matter (name
 * variants, role-line formats, look-alike words). They set a baseline and catch regressions;
 * they are not a measure of accuracy on real CVs. Add real, consented examples over time.
 */
/**
 * `round` records when a case was written. Round 1 are the original cases. Round 2 were written
 * before the extractor was improved, then used to improve it, so they are a development set.
 * Round 3 were written AFTER the extractor was frozen and never used to tune it: the honest
 * check on whether the improvements generalise. Round 3 was then used to fix a second wave of
 * failures, so round 4 was written last: scored once, never tuned on.
 */
export type Case = { id: string; note: string; text: string; expected: Facts; round?: 2 | 3 | 4 };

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

  // ── Round 2: written before improving the extractor, so they were not tuned for ──────
  {
    id: "iit-codes",
    round: 2,
    note: "Campus written as a code (IITD)",
    text: `B.Tech CSE, IITD, 2020-2024. Teaching assistant at IITD for Data Structures.`,
    expected: f({ education: ["IIT Delhi"] }),
  },
  {
    id: "iiit-and-nit",
    round: 2,
    note: "IIIT and a long-form NIT",
    text: `B.Tech, IIIT Hyderabad, 2019-2023
M.Sc, National Institute of Technology, Warangal, 2023-2025`,
    expected: f({ education: ["IIIT Hyderabad", "NIT Warangal"] }),
  },
  {
    id: "state-university",
    round: 2,
    note: "A well-known university outside the first list",
    text: `B.E. Electrical Engineering, Jadavpur University, Kolkata (2018-2022)`,
    expected: f({ education: ["Jadavpur University"] }),
  },
  {
    id: "company-own-line",
    round: 2,
    note: "Company on its own line, role and dates on the next",
    text: `EXPERIENCE
Acme Labs
Backend Intern   Jun 2025 - Aug 2025
Built an internal dashboard.
Beta Systems
Data Intern   Dec 2024 - Jan 2025`,
    expected: f({ companies: ["Acme Labs", "Beta Systems"] }),
  },
  {
    id: "pipe-and-dash-mixed",
    round: 2,
    note: "Pipe-separated and dash-separated experience lines",
    text: `Gamma Robotics | Firmware Intern | Jan-Mar 2025
Delta Finance - Analyst (2023)`,
    expected: f({ companies: ["Gamma Robotics", "Delta Finance"] }),
  },
  {
    id: "prose-lowercase",
    round: 2,
    note: "Casual lowercase sentence",
    text: `i worked at razorpay for a summer and then did a research stint.`,
    expected: f({ companies: ["Razorpay"] }),
  },
  {
    id: "legal-suffix-prose",
    round: 2,
    note: "Company with a legal suffix in a sentence",
    text: `Interned at Eka Software Solutions Pvt Ltd, Bengaluru, over the summer.`,
    expected: f({ companies: ["Eka Software Solutions"] }),
  },
  {
    id: "freelance-no-company",
    round: 2,
    note: "A role with no employer: must not invent one",
    text: `Freelance developer for local businesses. Built a small web shop for a bakery.`,
    expected: f(),
  },
  {
    id: "intern-word-trap",
    round: 2,
    note: "The word 'intern' in a project description",
    text: `Project: built an intern management portal for HR teams using React.`,
    expected: f({ skills: ["React"] }),
  },
  {
    id: "bare-language-tokens",
    round: 2,
    note: "Languages that are single letters or common words, listed under Skills",
    text: `Skills: C++, C, Rust, Go`,
    expected: f({ skills: ["C++", "C", "Rust", "Go"] }),
  },
  {
    id: "framework-list",
    round: 2,
    note: "Frameworks separated by semicolons and pipes",
    text: `Technologies: Python; Django; Flask; FastAPI; Docker | Kubernetes | Terraform`,
    expected: f({ skills: ["Python", "Django", "Flask", "FastAPI", "Docker", "Kubernetes", "Terraform"] }),
  },
  {
    id: "space-legitimate",
    round: 2,
    note: "A real interest in space",
    text: `Interested in space tech and satellite startups.`,
    expected: f({ interests: ["Space & deep tech"] }),
  },
  {
    id: "open-source",
    round: 2,
    note: "Open-source work signals developer tools",
    text: `Active open-source contributor and maintainer of a small CLI tool.`,
    expected: f({ interests: ["Developer tools"] }),
  },
  {
    id: "commerce-consumer",
    round: 2,
    note: "Two interests in one sentence",
    text: `I want to work on e-commerce and consumer apps.`,
    expected: f({ interests: ["Commerce", "Consumer"] }),
  },
  {
    id: "health-and-energy",
    round: 2,
    note: "Healthtech and clean energy",
    text: `Passionate about healthtech and clean energy.`,
    expected: f({ interests: ["Healthtech", "Climate"] }),
  },

  // ── Round 3: held out. Written after the extractor was frozen. Do not tune on these. ──
  {
    id: "h-resume-full",
    round: 3,
    note: "A realistic multi-section CV",
    text: `Priya Nair
priya.nair@example.com | linkedin.com/in/priyanair
SUMMARY
Final-year student interested in climate technology and developer tooling.
EDUCATION
B.Tech in Electrical Engineering, NIT Calicut, 2022-2026
EXPERIENCE
Zetwerk - Software Engineering Intern (May 2025 - Jul 2025)
Built internal tools in React and Node.js.
Ather Energy | Embedded Software Intern | Dec 2024
PROJECTS
Battery monitoring dashboard using Python and Docker.
SKILLS
Python, C, React, Node.js, Docker`,
    expected: f({ education: ["NIT Calicut"], companies: ["Zetwerk", "Ather Energy"], skills: ["Python", "C", "React", "Node.js", "Docker"], interests: ["Climate", "Developer tools"] }),
  },
  {
    id: "h-two-colleges-prose",
    round: 3,
    note: "Education described in a sentence",
    text: `I did my B.Tech at IIT Kanpur and then a semester exchange at the National University of Singapore.`,
    expected: f({ education: ["IIT Kanpur", "NUS"] }),
  },
  {
    id: "h-startup-experience",
    round: 3,
    note: "Early-stage company roles",
    text: `Experience
Founding Engineer, Lumen Health (2023 - present)
Backend Developer at Orbit Pay, Mumbai (2021 - 2023)`,
    expected: f({ companies: ["Lumen Health", "Orbit Pay"] }),
  },
  {
    id: "h-college-trap",
    round: 3,
    note: "Campus words that are not the institute",
    text: `Led the IIT Roorkee-style hackathon at my local college and visited Bombay for a conference.`,
    // Mentioning an institute is not attending it. Known limitation: the extractor reports it and
    // the user removes it when confirming. (This label was first written wrongly as IIT Roorkee.)
    expected: f(),
  },
  {
    id: "h-skills-noise",
    round: 3,
    note: "Skill words used in ordinary sentences",
    text: `I like to rust-proof my bike and go for long rides; I also read about react-to-feedback culture.`,
    expected: f(),
  },
  {
    id: "h-ai-startup-interest",
    round: 3,
    note: "Interest stated, no skills",
    text: `I want to work at an AI startup building language models.`,
    expected: f({ skills: ["LLMs"], interests: ["Applied AI"] }),
  },
  {
    id: "h-two-companies-line",
    round: 3,
    note: "Two employers on one line",
    text: `Previously interned at Postman and Hasura.`,
    expected: f({ companies: ["Postman", "Hasura"] }),
  },
  {
    id: "h-degree-abbrev",
    round: 3,
    note: "Institute abbreviations typed inconsistently",
    text: `M.Tech, I.I.T. Madras. Earlier: B.E., BITS-Pilani.`,
    expected: f({ education: ["IIT Madras", "BITS Pilani"] }),
  },
  {
    id: "h-data-skills",
    round: 3,
    note: "Data-oriented skills",
    text: `Skills: SQL, Spark, Airflow, ETL pipelines, Kafka, Python`,
    expected: f({ skills: ["SQL", "Data engineering", "Kafka", "Python"] }),
  },
  {
    id: "h-fintech-intern",
    round: 3,
    note: "Domain inferred from the work described",
    text: `Interned at Jar. Built UPI payment reconciliation for a savings app.`,
    expected: f({ companies: ["Jar"], skills: ["Payments"], interests: ["Fintech"] }),
  },

  // ── Round 4: final held-out set. Scored once; never tuned on. Some cases are meant to fail. ──
  {
    id: "z-stanford-google",
    round: 4,
    note: "US degree and a big-company internship",
    text: `Education: M.S. in Computer Science, Stanford University (2024-2026)
Experience: Software Engineering Intern, Google (Summer 2025)
Skills: Java, Python, Kubernetes`,
    expected: f({ education: ["Stanford University"], companies: ["Google"], skills: ["Java", "Python", "Kubernetes"] }),
  },
  {
    id: "z-designer",
    round: 4,
    note: "A design CV with a school the extractor does not know",
    text: `Education: B.Des, National Institute of Design, Ahmedabad.
Worked at Swiggy as a Product Designer. Tools: Figma.`,
    expected: f({ education: ["National Institute of Design"], companies: ["Swiggy"], skills: ["Figma"] }),
  },
  {
    id: "z-founder-bits",
    round: 4,
    note: "Founder role and BITS with a hyphen",
    text: `B.E., BITS-Goa, 2020-2024. Founder, Nimbus Labs (2024 - present).`,
    expected: f({ education: ["BITS Pilani"], companies: ["Nimbus Labs"] }),
  },
  {
    id: "z-role-first-dash",
    round: 4,
    note: "Role first, then a dash, then the company",
    text: `Experience
Software Developer - Fidelity Investments (2 years)`,
    expected: f({ companies: ["Fidelity Investments"] }),
  },
  {
    id: "z-lowercase-tweet",
    round: 4,
    note: "Very casual lowercase",
    text: `hi! im a cs student at iit bombay, love open source and rust`,
    expected: f({ education: ["IIT Bombay"], skills: ["Rust"], interests: ["Developer tools"] }),
  },
  {
    id: "z-messy-sections",
    round: 4,
    note: "Company and location on one line, role on the next",
    text: `Education
B.Tech (ECE) - VIT Vellore
Projects
Weather app (Flutter, Firebase)
Experience
Acme Corp, Chennai
Trainee Engineer
2023`,
    expected: f({ education: ["VIT Vellore"], companies: ["Acme Corp"], skills: ["Flutter"] }),
  },
  {
    id: "z-two-line-paste",
    round: 4,
    note: "Two sentences, two employers, two interests",
    text: `3rd year at NSIT Delhi. Done internships at Microsoft and Flipkart. Into fintech and consumer apps.`,
    expected: f({ education: ["NSUT"], companies: ["Microsoft", "Flipkart"], interests: ["Fintech", "Consumer"] }),
  },
  {
    id: "z-extracurricular-only",
    round: 4,
    note: "Plenty of words, no facts we extract",
    text: `Captain of the college cricket team; organised a tech fest with 2,000 attendees; ran a 10k for charity.`,
    expected: f(),
  },
];
