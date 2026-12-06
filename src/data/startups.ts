/**
 * Seed: Indian startups worth working at, with their founders.
 *
 * How this was built (honestly): the list and the company descriptions were curated with AI
 * assistance from public knowledge, not scraped. The founder facts that drive personalised
 * hooks (`education`, `pastCompanies`) were checked against public web sources on 2026-12-06,
 * and each one now has its sources in provenance.ts. Along the way 1 fact was corrected (Naga
 * Bharath Daka, IIT Kharagpur -> IIT Bombay) and 2 were removed as unsupported (Agnikul
 * founders' IIT Madras; the company was incubated there, which is not the same as studying
 * there). `npm run verify:facts` re-reads every source and confirms it still says the same.
 *
 * Rules: a fact is included only when a public source supports it. Unknown means empty,
 * because a wrong "we both went to X" is worse than no hook. Re-verify against a primary
 * source before any real outreach. No email addresses are stored; addresses are inferred
 * at request time from name + domain and labelled unverified.
 */

export type SeedFounder = {
  name: string;
  role: string;
  education?: string[];
  pastCompanies?: string[];
};

export type SeedStartup = {
  slug: string;
  name: string;
  domain: string;
  sector: string;
  city: string;
  stage: "Early" | "Growth" | "Scale-up";
  description: string;
  whyWorkHere: string;
  tags: string[];
  founders: SeedFounder[];
};

export const SOURCE = "AI-assisted curation from public information; every founder education/past-employer fact has recorded sources, re-checked 2026-12-06";

export const STARTUPS: SeedStartup[] = [
  // ── Fintech ────────────────────────────────────────────────────────────────
  {
    slug: "razorpay", name: "Razorpay", domain: "razorpay.com", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Payments and banking stack for Indian businesses.",
    whyWorkHere: "Engineers own high-throughput money movement and a large public API surface.",
    tags: ["payments", "fintech", "apis", "scale"],
    founders: [
      { name: "Harshil Mathur", role: "Co-founder & CEO", education: ["IIT Roorkee"], pastCompanies: ["Schlumberger"] },
      { name: "Shashank Kumar", role: "Co-founder & MD", education: ["IIT Roorkee"], pastCompanies: ["Microsoft"] },
    ],
  },
  {
    slug: "zerodha", name: "Zerodha", domain: "zerodha.com", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Bootstrapped, profitable discount stockbroker known for lean engineering.",
    whyWorkHere: "A tiny, senior team ships products used by millions, with famously little process.",
    tags: ["fintech", "trading", "scale", "open source"],
    founders: [
      { name: "Nithin Kamath", role: "Founder & CEO" },
      { name: "Nikhil Kamath", role: "Co-founder" },
    ],
  },
  {
    slug: "cred", name: "CRED", domain: "cred.club", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Credit-card payments and rewards app for creditworthy Indians.",
    whyWorkHere: "Unusually high design and engineering bar for a consumer fintech.",
    tags: ["fintech", "consumer", "payments", "design"],
    founders: [{ name: "Kunal Shah", role: "Founder", pastCompanies: ["FreeCharge"] }],
  },
  {
    slug: "groww", name: "Groww", domain: "groww.in", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Investing platform making stocks and mutual funds simple for first-time investors.",
    whyWorkHere: "Product-led engineering culture with real scale in retail investing.",
    tags: ["fintech", "investing", "consumer", "scale"],
    founders: [
      { name: "Lalit Keshre", role: "Co-founder & CEO", education: ["IIT Bombay"], pastCompanies: ["Flipkart"] },
      { name: "Harsh Jain", role: "Co-founder & COO", pastCompanies: ["Flipkart"] },
    ],
  },
  {
    slug: "cashfree", name: "Cashfree Payments", domain: "cashfree.com", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Payment gateway and payouts APIs for Indian businesses.",
    whyWorkHere: "Developer-facing payments infrastructure with deep API work.",
    tags: ["payments", "fintech", "apis"],
    founders: [
      { name: "Akash Sinha", role: "Co-founder & CEO" },
      { name: "Reeju Datta", role: "Co-founder & President" },
    ],
  },
  {
    slug: "juspay", name: "Juspay", domain: "juspay.in", sector: "Fintech", city: "Bengaluru", stage: "Scale-up",
    description: "Payments orchestration and checkout infrastructure used by large Indian apps.",
    whyWorkHere: "Strong functional-programming culture and hard reliability problems at scale.",
    tags: ["payments", "fintech", "infrastructure", "scale"],
    founders: [{ name: "Vimal Kumar", role: "Co-founder & CEO" }],
  },
  {
    slug: "slice", name: "slice", domain: "sliceit.com", sector: "Fintech", city: "Bengaluru", stage: "Growth",
    description: "Consumer credit and banking app aimed at young Indians.",
    whyWorkHere: "Consumer-fintech product work with fast iteration.",
    tags: ["fintech", "consumer", "lending"],
    founders: [{ name: "Rajan Bajaj", role: "Founder & CEO" }],
  },
  {
    slug: "jupiter", name: "Jupiter", domain: "jupiter.money", sector: "Fintech", city: "Mumbai", stage: "Growth",
    description: "Digital money app built around everyday banking and spending insight.",
    whyWorkHere: "Design-forward consumer banking product.",
    tags: ["fintech", "consumer", "banking"],
    founders: [{ name: "Jitendra Gupta", role: "Founder & CEO", pastCompanies: ["Citrus Pay", "PayU"] }],
  },
  {
    slug: "fi-money", name: "Fi", domain: "fi.money", sector: "Fintech", city: "Bengaluru", stage: "Growth",
    description: "Neobank for salaried millennials, built with partner banks.",
    whyWorkHere: "Founders from Google Pay's India team; strong product craft.",
    tags: ["fintech", "consumer", "banking", "payments"],
    founders: [
      { name: "Sujith Narayanan", role: "Co-founder & CEO", pastCompanies: ["Google Pay", "Google"] },
      { name: "Sumit Gwalani", role: "Co-founder & CTO", pastCompanies: ["Google Pay", "Google"] },
    ],
  },
  {
    slug: "jar", name: "Jar", domain: "myjar.app", sector: "Fintech", city: "Bengaluru", stage: "Growth",
    description: "Micro-savings app that turns everyday spending into digital gold.",
    whyWorkHere: "Bharat-scale consumer product with a clear, simple thesis.",
    tags: ["fintech", "consumer", "savings"],
    founders: [
      { name: "Nishchay AG", role: "Co-founder & CEO" },
      { name: "Misbah Ashraf", role: "Co-founder" },
    ],
  },
  // ── Developer tools & SaaS ─────────────────────────────────────────────────
  {
    slug: "postman", name: "Postman", domain: "postman.com", sector: "Developer tools", city: "Bengaluru", stage: "Scale-up",
    description: "API platform used by developers to build, test and document APIs.",
    whyWorkHere: "A globally used developer product built from India.",
    tags: ["apis", "developer tools", "developer apis", "saas"],
    founders: [
      { name: "Abhinav Asthana", role: "Co-founder & CEO" },
      { name: "Ankit Sobti", role: "Co-founder & CTO" },
    ],
  },
  {
    slug: "browserstack", name: "BrowserStack", domain: "browserstack.com", sector: "Developer tools", city: "Mumbai", stage: "Scale-up",
    description: "Cloud platform for testing web and mobile apps across real browsers and devices.",
    whyWorkHere: "Profitable-minded infrastructure company with a global developer customer base.",
    tags: ["developer tools", "testing", "infrastructure", "saas"],
    founders: [
      { name: "Ritesh Arora", role: "Co-founder & CEO", education: ["IIT Bombay"] },
      { name: "Nakul Aggarwal", role: "Co-founder & CTO", education: ["IIT Bombay"] },
    ],
  },
  {
    slug: "hasura", name: "Hasura", domain: "hasura.io", sector: "Developer tools", city: "Bengaluru", stage: "Growth",
    description: "Instant GraphQL and data-access APIs over databases.",
    whyWorkHere: "Open-source-first developer infrastructure.",
    tags: ["apis", "developer tools", "open source", "data"],
    founders: [
      { name: "Tanmai Gopal", role: "Co-founder & CEO" },
      { name: "Rajoshi Ghosh", role: "Co-founder" },
    ],
  },
  {
    slug: "chargebee", name: "Chargebee", domain: "chargebee.com", sector: "SaaS", city: "Chennai", stage: "Scale-up",
    description: "Subscription billing and revenue-operations software.",
    whyWorkHere: "Mature SaaS with real billing-domain depth.",
    tags: ["saas", "payments", "fintech", "apis"],
    founders: [{ name: "Krish Subramanian", role: "Co-founder & CEO" }],
  },
  // ── AI ─────────────────────────────────────────────────────────────────────
  {
    slug: "sarvam-ai", name: "Sarvam AI", domain: "sarvam.ai", sector: "Applied AI", city: "Bengaluru", stage: "Growth",
    description: "Full-stack generative AI for Indian languages.",
    whyWorkHere: "Frontier model work focused on Indic languages.",
    tags: ["ai", "llms", "indic languages", "voice ai"],
    founders: [
      { name: "Vivek Raghavan", role: "Co-founder" },
      { name: "Pratyush Kumar", role: "Co-founder" },
    ],
  },
  {
    slug: "krutrim", name: "Krutrim", domain: "olakrutrim.com", sector: "Applied AI", city: "Bengaluru", stage: "Growth",
    description: "AI company building models and cloud infrastructure for India.",
    whyWorkHere: "Large-scale model and compute ambitions.",
    tags: ["ai", "llms", "infrastructure", "cloud"],
    founders: [{ name: "Bhavish Aggarwal", role: "Founder", education: ["IIT Bombay"], pastCompanies: ["Ola", "Microsoft"] }],
  },
  {
    slug: "gnani-ai", name: "Gnani.ai", domain: "gnani.ai", sector: "Applied AI", city: "Bengaluru", stage: "Growth",
    description: "Voice AI and conversational automation for enterprises.",
    whyWorkHere: "Speech and language models shipped into production call centres.",
    tags: ["ai", "voice ai", "llms", "indic languages"],
    founders: [
      { name: "Ganesh Gopalan", role: "Co-founder & CEO" },
      { name: "Ananth Nagaraj", role: "Co-founder & CTO" },
    ],
  },
  // ── Climate & mobility ─────────────────────────────────────────────────────
  {
    slug: "ather-energy", name: "Ather Energy", domain: "atherenergy.com", sector: "Climate", city: "Bengaluru", stage: "Scale-up",
    description: "Electric scooters with in-house hardware, software and charging network.",
    whyWorkHere: "Rare India-built full-stack EV with a strong engineering culture.",
    tags: ["ev", "climate", "hardware", "embedded"],
    founders: [
      { name: "Tarun Mehta", role: "Co-founder & CEO", education: ["IIT Madras"] },
      { name: "Swapnil Jain", role: "Co-founder & CTO", education: ["IIT Madras"] },
    ],
  },
  {
    slug: "exponent-energy", name: "Exponent Energy", domain: "exponent-energy.com", sector: "Climate", city: "Bengaluru", stage: "Growth",
    description: "Rapid-charging batteries and charging stations for commercial EVs.",
    whyWorkHere: "Deep hardware-meets-software problems in EV charging.",
    tags: ["ev", "climate", "hardware", "energy"],
    founders: [
      { name: "Arun Vinayak", role: "Co-founder & CEO" },
      { name: "Sanjay Byalal", role: "Co-founder & CTO" },
    ],
  },
  {
    slug: "rapido", name: "Rapido", domain: "rapido.bike", sector: "Consumer", city: "Bengaluru", stage: "Scale-up",
    description: "Bike-taxi and auto ride-hailing platform.",
    whyWorkHere: "High-volume real-time marketplace problems.",
    tags: ["consumer", "mobility", "marketplace", "scale"],
    founders: [
      { name: "Aravind Sanka", role: "Co-founder" },
      { name: "Pavan Guntupalli", role: "Co-founder & CEO" },
    ],
  },
  // ── Space & deep tech ──────────────────────────────────────────────────────
  {
    slug: "pixxel", name: "Pixxel", domain: "pixxel.space", sector: "Space & deep tech", city: "Bengaluru", stage: "Growth",
    description: "Hyperspectral Earth-imaging satellites and analytics.",
    whyWorkHere: "Satellites plus geospatial data and ML in one company.",
    tags: ["space", "geospatial", "ai", "data"],
    founders: [
      { name: "Awais Ahmed", role: "Founder & CEO", education: ["BITS Pilani"] },
      { name: "Kshitij Khandelwal", role: "Co-founder & CTO", education: ["BITS Pilani"] },
    ],
  },
  {
    slug: "agnikul", name: "Agnikul Cosmos", domain: "agnikul.in", sector: "Space & deep tech", city: "Chennai", stage: "Growth",
    description: "Small-satellite launch vehicles with 3D-printed engines.",
    whyWorkHere: "Launch-vehicle engineering with an IIT Madras research lineage.",
    tags: ["space", "hardware", "aerospace"],
    founders: [
      // Incubated at IIT Madras; no public source says either founder studied there.
      { name: "Srinath Ravichandran", role: "Co-founder & CEO" },
      { name: "Moin SPM", role: "Co-founder & COO" },
    ],
  },
  {
    slug: "skyroot", name: "Skyroot Aerospace", domain: "skyroot.in", sector: "Space & deep tech", city: "Hyderabad", stage: "Growth",
    description: "Private launch vehicles for small satellites.",
    whyWorkHere: "Built India's first privately developed orbital-class rocket programme.",
    tags: ["space", "hardware", "aerospace"],
    founders: [
      { name: "Pawan Kumar Chandana", role: "Co-founder & CEO", education: ["IIT Kharagpur"], pastCompanies: ["ISRO"] },
      { name: "Naga Bharath Daka", role: "Co-founder & COO", education: ["IIT Bombay"], pastCompanies: ["ISRO"] },
    ],
  },
  // ── Commerce, health, edtech ───────────────────────────────────────────────
  {
    slug: "meesho", name: "Meesho", domain: "meesho.com", sector: "Commerce", city: "Bengaluru", stage: "Scale-up",
    description: "Low-cost e-commerce marketplace for small sellers and value shoppers.",
    whyWorkHere: "Scale and ML-heavy recommendations across tier-2+ India.",
    tags: ["commerce", "marketplace", "scale", "ai"],
    founders: [
      { name: "Vidit Aatrey", role: "Co-founder & CEO", education: ["IIT Delhi"] },
      { name: "Sanjeev Barnwal", role: "Co-founder & CTO", education: ["IIT Delhi"] },
    ],
  },
  {
    slug: "zepto", name: "Zepto", domain: "zeptonow.com", sector: "Commerce", city: "Mumbai", stage: "Scale-up",
    description: "Ten-minute grocery delivery via dark stores.",
    whyWorkHere: "Fast-moving logistics, routing and demand-forecasting problems.",
    tags: ["commerce", "logistics", "consumer", "scale"],
    founders: [
      { name: "Aadit Palicha", role: "Co-founder & CEO", education: ["Stanford University"] },
      { name: "Kaivalya Vohra", role: "Co-founder", education: ["Stanford University"] },
    ],
  },
  {
    slug: "zetwerk", name: "Zetwerk", domain: "zetwerk.com", sector: "Commerce", city: "Bengaluru", stage: "Scale-up",
    description: "Manufacturing marketplace connecting buyers to factories.",
    whyWorkHere: "Software applied to heavy industry.",
    tags: ["marketplace", "manufacturing", "saas", "commerce"],
    founders: [
      { name: "Amrit Acharya", role: "Co-founder & CEO" },
      { name: "Srinath Ramakkrushnan", role: "Co-founder & CPO" },
    ],
  },
  {
    slug: "spinny", name: "Spinny", domain: "spinny.com", sector: "Commerce", city: "Gurugram", stage: "Scale-up",
    description: "Used-car marketplace with inspection and warranty.",
    whyWorkHere: "Trust-heavy consumer marketplace.",
    tags: ["commerce", "marketplace", "consumer"],
    founders: [{ name: "Niraj Singh", role: "Co-founder & CEO" }],
  },
  {
    slug: "ultrahuman", name: "Ultrahuman", domain: "ultrahuman.com", sector: "Healthtech", city: "Bengaluru", stage: "Growth",
    description: "Wearables and metabolic-health tracking.",
    whyWorkHere: "Hardware, embedded software and health data under one roof.",
    tags: ["health", "wearables", "hardware", "data"],
    founders: [
      { name: "Mohit Kumar", role: "Co-founder & CEO" },
      { name: "Vatsal Singhal", role: "Co-founder" },
    ],
  },
  {
    slug: "physicswallah", name: "PhysicsWallah", domain: "pw.live", sector: "Edtech", city: "Noida", stage: "Scale-up",
    description: "Affordable exam-prep education platform.",
    whyWorkHere: "Large-scale education product with a mass-market focus.",
    tags: ["education", "consumer", "scale"],
    founders: [
      { name: "Alakh Pandey", role: "Co-founder & CEO" },
      { name: "Prateek Maheshwari", role: "Co-founder" },
    ],
  },
];
