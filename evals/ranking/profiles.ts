import type { ProfileFacts } from "../../src/lib/db/schema.ts";

/**
 * Synthetic users and the founders a sensible person would want near the top for each.
 *
 * Rubric, written before looking at any scores:
 *   great = the strongest tie the user could have: the same school, a shared past employer,
 *           or squarely the user's stated domain.
 *   good  = a real but weaker tie: same school family or an adjacent domain, when a stronger
 *           tie exists elsewhere.
 * A shared school is deliberately a strong tie, because that is the product's thesis.
 *
 * This is still my judgement, so results are a regression guard and a way to compare changes,
 * not ground truth about what real users prefer.
 *
 * `needsData` marks cases that can only be satisfied once the catalog holds a particular fact
 * (a founder's previous employer). They show whether richer data helps.
 */
export type Profile = {
  id: string;
  note: string;
  facts: ProfileFacts;
  great: string[];
  good?: string[];
  needsData?: boolean;
};

const facts = (p: Partial<ProfileFacts>): ProfileFacts => ({ education: [], companies: [], skills: [], interests: [], ...p });

export const PROFILES: Profile[] = [
  {
    id: "roorkee-payments",
    note: "Same school as Razorpay's founders, plus a payments-API background",
    facts: facts({ education: ["IIT Roorkee"], skills: ["TypeScript", "PostgreSQL", "APIs", "Payments"], interests: ["Fintech"] }),
    great: ["Harshil Mathur", "Shashank Kumar"],
    good: ["Akash Sinha", "Reeju Datta", "Vimal Kumar"], // payments-infrastructure peers
  },
  {
    id: "space-hardware",
    note: "Only a domain interest",
    facts: facts({ interests: ["Space & deep tech"] }),
    great: ["Awais Ahmed", "Kshitij Khandelwal", "Srinath Ravichandran", "Moin SPM", "Pawan Kumar Chandana", "Naga Bharath Daka"],
  },
  {
    id: "nlp-llm",
    note: "NLP and LLM skills",
    facts: facts({ skills: ["NLP", "LLMs", "PyTorch", "Python"], interests: ["Applied AI"] }),
    great: ["Vivek Raghavan", "Pratyush Kumar", "Bhavish Aggarwal", "Ganesh Gopalan", "Ananth Nagaraj"],
  },
  {
    id: "devtools-bombay",
    note: "IIT Bombay and developer tools: BrowserStack's founders match on both",
    facts: facts({ education: ["IIT Bombay"], skills: ["TypeScript", "APIs", "System design"], interests: ["Developer tools"] }),
    great: ["Ritesh Arora", "Nakul Aggarwal"],
    good: ["Abhinav Asthana", "Ankit Sobti", "Tanmai Gopal", "Rajoshi Ghosh", "Lalit Keshre", "Bhavish Aggarwal", "Naga Bharath Daka"], // domain peers, and other IIT Bombay alumni
  },
  {
    id: "ev-climate",
    note: "Climate only",
    facts: facts({ interests: ["Climate"] }),
    great: ["Tarun Mehta", "Swapnil Jain", "Arun Vinayak", "Sanjay Byalal"],
  },
  {
    id: "delhi-school-only",
    note: "Only a school",
    facts: facts({ education: ["IIT Delhi"] }),
    great: ["Vidit Aatrey", "Sanjeev Barnwal"],
  },
  {
    id: "stanford-only",
    note: "Only a school",
    facts: facts({ education: ["Stanford University"] }),
    great: ["Aadit Palicha", "Kaivalya Vohra"],
  },
  {
    id: "commerce-consumer",
    note: "Commerce and consumer interests",
    facts: facts({ interests: ["Commerce", "Consumer"] }),
    great: ["Vidit Aatrey", "Sanjeev Barnwal", "Aadit Palicha", "Kaivalya Vohra", "Niraj Singh", "Aravind Sanka", "Pavan Guntupalli"],
    good: ["Amrit Acharya", "Srinath Ramakkrushnan"], // Zetwerk: a B2B marketplace
  },
  {
    id: "healthtech",
    note: "Healthtech only",
    facts: facts({ interests: ["Healthtech"] }),
    great: ["Mohit Kumar", "Vatsal Singhal"],
  },
  {
    id: "edtech",
    note: "Edtech only",
    facts: facts({ interests: ["Edtech"] }),
    great: ["Alakh Pandey", "Prateek Maheshwari"],
  },
  {
    id: "flipkart-alum",
    note: "Shared past employer already in the catalog",
    facts: facts({ companies: ["Flipkart"], interests: ["Fintech"] }),
    great: ["Lalit Keshre", "Harsh Jain"],
  },
  {
    id: "microsoft-alum",
    note: "Shared past employer the catalog did not originally hold",
    facts: facts({ companies: ["Microsoft"], interests: ["Fintech"] }),
    great: ["Shashank Kumar", "Bhavish Aggarwal"],
    needsData: true,
  },
  {
    id: "google-alum",
    note: "Shared past employer the catalog did not originally hold",
    facts: facts({ companies: ["Google"], interests: ["Fintech"] }),
    great: ["Sujith Narayanan", "Sumit Gwalani"],
    needsData: true,
  },
];
