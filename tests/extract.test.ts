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
