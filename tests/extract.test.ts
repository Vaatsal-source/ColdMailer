import assert from "node:assert/strict";
import { test } from "node:test";
import { extractFacts } from "../src/lib/profile/extract.ts";

const CV = `Asha Verma
Education
B.Tech, Computer Science - Indian Institute of Technology, Roorkee
Experience
Backend Engineer Intern at Acme Labs (Jun 2025 - Aug 2025)
Built payments APIs in TypeScript and PostgreSQL; shipped LLM-based search with embeddings.
Interested in fintech and developer tools.`;

test("canonicalises the institute name", () => {
  assert.deepEqual(extractFacts(CV).education, ["IIT Roorkee"]);
  assert.deepEqual(extractFacts("studied at IIT-Roorkee").education, ["IIT Roorkee"]);
});

test("finds the company from 'Role at Company'", () => {
  assert.deepEqual(extractFacts(CV).companies, ["Acme Labs"]);
});

test("finds skills and interests", () => {
  const f = extractFacts(CV);
  for (const s of ["TypeScript", "PostgreSQL", "LLMs", "APIs"]) assert.ok(f.skills.includes(s), s);
  assert.ok(f.interests.includes("Fintech"));
});

test("regression: the word 'Education' as a heading is not an Edtech interest", () => {
  assert.ok(!extractFacts(CV).interests.includes("Edtech"));
});

test("does not invent facts from unrelated text", () => {
  assert.deepEqual(extractFacts("I like long walks and chess."), { education: [], companies: [], skills: [], interests: [] });
});

// ── Regression tests for the extractor improvements (see evals/extraction) ──────
test("campus codes match when written in capitals, not inside ordinary words", () => {
  assert.deepEqual(extractFacts("B.Tech CSE, IITD, 2020-2024").education, ["IIT Delhi"]);
  assert.deepEqual(extractFacts("I.I.T. Madras, then BITS-Pilani").education.sort(), ["BITS Pilani", "IIT Madras"]);
  assert.deepEqual(extractFacts("they said iitd was fun").education, [], "lowercase code is not a campus");
});

test("MIT is not reported for Manipal Institute of Technology", () => {
  assert.deepEqual(extractFacts("B.E. at Manipal Institute of Technology (MIT), 2021").education, ["Manipal Institute of Technology"]);
  assert.deepEqual(extractFacts("M.S. at Massachusetts Institute of Technology").education, ["MIT"]);
});

test("companies: a sentence ends the name, legal suffixes are dropped, lists are split", () => {
  assert.deepEqual(extractFacts("interned at acme labs. i like typescript.").companies, ["Acme Labs"]);
  assert.deepEqual(extractFacts("Interned at Eka Software Solutions Pvt Ltd, Bengaluru, over the summer.").companies, ["Eka Software Solutions"]);
  assert.deepEqual(extractFacts("Previously interned at Postman and Hasura.").companies.sort(), ["Hasura", "Postman"]);
  assert.deepEqual(extractFacts("Done internships at Microsoft and Flipkart.").companies.sort(), ["Flipkart", "Microsoft"]);
});

test("regression: 'and worked on X' is not a second employer", () => {
  assert.deepEqual(extractFacts("I interned at Swiggy last summer and worked on data pipelines.").companies, ["Swiggy"]);
});

test("regression: a hyphenated word is not a 'Company - Role' line", () => {
  assert.deepEqual(extractFacts("Final-year student interested in developer tooling.").companies, []);
});

test("companies: role-first and company-first orders both work", () => {
  assert.deepEqual(extractFacts("Software Developer - Fidelity Investments (2 years)").companies, ["Fidelity Investments"]);
  assert.deepEqual(extractFacts("Razorpay - Backend Intern (May-Jul 2025)").companies, ["Razorpay"]);
});

test("a company on its own line is found from the role line beneath it, and institutes are not companies", () => {
  assert.deepEqual(extractFacts("EXPERIENCE\nAcme Labs\nBackend Intern  Jun 2025 - Aug 2025").companies, ["Acme Labs"]);
  assert.deepEqual(extractFacts("Research Intern at IIT Bombay").companies, []);
});

test("skills: look-alike words are not skills, and bare languages count only in a skills list", () => {
  assert.deepEqual(extractFacts("I rust-proof my bike and react to feedback; Node.js is fun.").skills, ["Node.js"]);
  assert.deepEqual(extractFacts("they go live weekly").skills, []);
  assert.deepEqual(extractFacts("Skills: C++, C, Rust, Go").skills.sort(), ["C", "C++", "Go", "Rust"]);
  assert.deepEqual(extractFacts("ReactJS and React.js are the same").skills, ["React"]);
});

test("interests: an employer's name is not a statement of interest", () => {
  assert.deepEqual(extractFacts("Gamma Robotics | Firmware Intern | Jan-Mar 2025").interests, []);
  assert.deepEqual(extractFacts("Cut log noise by removing extra space in the build output.").interests, []);
  assert.deepEqual(extractFacts("Interested in space tech and clean energy.").interests.sort(), ["Climate", "Space & deep tech"]);
});

test("regression: a date range after a dash is not a company", () => {
  assert.deepEqual(extractFacts("Founding Engineer, Lumen Health (2023 - present)").companies, ["Lumen Health"]);
});
