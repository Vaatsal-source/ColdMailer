import assert from "node:assert/strict";
import { test } from "node:test";
import { finalScore, rankCatalog, scoreRow, type CatalogRow } from "../src/lib/match/score.ts";

const facts = { education: ["IIT Roorkee"], companies: [], skills: ["APIs"], interests: ["Fintech"] };

const row = (id: string, name: string, over: Partial<CatalogRow["p"]> = {}, sOver: Partial<CatalogRow["s"]> = {}): CatalogRow => ({
  p: { id, name, role: "Co-founder", education: [], pastCompanies: [], interests: [], embedding: null, ...over },
  s: { name: `${name} Co`, domain: `${id}.example`, sector: "Space", city: "Bengaluru", tags: [], mxOk: true, ...sOver },
});

const unit = (...xs: number[]) => {
  const n = Math.hypot(...xs);
  return xs.map((x) => x / n);
};

test("best match first, and the reason explains why", () => {
  const ranked = rankCatalog(
    [row("a", "Zed", {}, { sector: "Space" }), row("b", "Mia", { education: ["IIT Roorkee"] }, { sector: "Fintech" })],
    facts,
    null,
  );
  assert.equal(ranked[0].name, "Mia");
  assert.deepEqual(ranked[0].reasons.map((r) => r.kind).sort(), ["interest", "school"]);
  assert.ok(ranked[0].score > ranked[1].score);
});

test("ties break by name, so the order never flickers between views", () => {
  const rows = [row("1", "Charlie"), row("2", "Alice"), row("3", "Bob")];
  const names = rankCatalog(rows, facts, null).map((r) => r.name);
  assert.deepEqual(names, ["Alice", "Bob", "Charlie"]);
  assert.deepEqual(rankCatalog([...rows].reverse(), facts, null).map((r) => r.name), names);
});

test("without embeddings the score is the overlap alone", () => {
  const r = scoreRow(row("a", "Mia", { education: ["IIT Roorkee"] }), facts, null);
  assert.equal(r.score, Math.round(r.overlap));
});

test("semantic similarity reorders equal-overlap people but never invents a reason", () => {
  const userVec = unit(1, 0, 0);
  const near = row("n", "Near", { embedding: unit(1, 0.1, 0) });
  const far = row("f", "Far", { embedding: unit(0, 1, 0) });
  const ranked = rankCatalog([far, near], facts, userVec);
  assert.equal(ranked[0].name, "Near");
  assert.ok(ranked[0].score > ranked[1].score);
  assert.deepEqual(ranked[0].reasons, [], "no shared fact means no reason, whatever the embedding says");
});

test("the dot product matches finalScore's expectation", () => {
  const v = unit(1, 2, 3);
  const r = scoreRow(row("a", "A", { embedding: v }), facts, v); // identical vectors: cosine 1
  assert.equal(r.score, finalScore(r.overlap, 1));
});

test("ranking does not modify the catalog it was given (it is shared and cached)", () => {
  const rows = [row("2", "Bob"), row("1", "Alice", { education: ["IIT Roorkee"] })];
  const before = JSON.stringify(rows);
  rankCatalog(rows, facts, unit(1, 0, 0));
  assert.equal(JSON.stringify(rows), before);
  assert.equal(rows[0].p.name, "Bob", "the input order is untouched");
});

test("an empty catalog ranks to an empty list", () => {
  assert.deepEqual(rankCatalog([], facts, null), []);
});

// ── company matching and the narrowed Payments skill ────────────────────────────
import { overlapScore, sameCompany } from "../src/lib/match/score.ts";

test("employer names match across divisions and legal suffixes, but not across different companies", () => {
  assert.ok(sameCompany("Microsoft", "Microsoft Research India"));
  assert.ok(sameCompany("Google Pay", "Google"));
  assert.ok(sameCompany("Acme Technologies Pvt. Ltd.", "acme technologies"));
  assert.ok(!sameCompany("Delta Finance", "Delta Airlines"), "two multi-word names must be equal");
  assert.ok(!sameCompany("Go", "Google"), "a very short word is not a prefix match");
  assert.ok(!sameCompany("", "Google"));
});

test("a shared past employer is named in the reason", () => {
  const r = overlapScore({ education: [], companies: ["Microsoft"], skills: [], interests: [] }, { education: [], pastCompanies: ["Microsoft Research India"], interests: [], tags: [], sector: null });
  assert.equal(r.overlap, 30);
  assert.equal(r.reasons[0].label, "Both worked at Microsoft");
});

test("a Payments skill fits payments companies, not every fintech company", () => {
  const user = { education: [], companies: [], skills: ["Payments"], interests: [] };
  const payments = overlapScore(user, { education: [], pastCompanies: [], interests: [], tags: ["payments", "fintech"], sector: "Fintech" });
  const broker = overlapScore(user, { education: [], pastCompanies: [], interests: [], tags: ["fintech", "investing"], sector: "Fintech" });
  assert.equal(payments.overlap, 12);
  assert.equal(broker.overlap, 0);
});
