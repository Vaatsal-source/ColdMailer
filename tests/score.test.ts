import assert from "node:assert/strict";
import { test } from "node:test";
import { finalScore, overlapScore } from "../src/lib/match/score.ts";

const user = { education: ["IIT Roorkee"], companies: ["Acme"], skills: ["Payments"], interests: ["Fintech"] };
const base = { education: [], pastCompanies: [], interests: [], tags: [], sector: null };

test("same school is the strongest signal and is named as the reason", () => {
  const r = overlapScore(user, { ...base, education: ["IIT Roorkee"] });
  assert.equal(r.overlap, 38);
  assert.deepEqual(r.reasons, [{ label: "IIT Roorkee alumnus", kind: "school" }]);
});

test("a different IIT is only a weak 'fellow alumnus' match", () => {
  const r = overlapScore(user, { ...base, education: ["IIT Bombay"] });
  assert.equal(r.overlap, 10);
  assert.equal(r.reasons[0].label, "Fellow IIT alumnus");
});

test("every point of overlap has a matching reason", () => {
  const r = overlapScore(user, { education: ["IIT Roorkee"], pastCompanies: ["Acme"], interests: [], tags: ["payments"], sector: "Fintech" });
  assert.deepEqual(r.reasons.map((x) => x.kind).sort(), ["company", "interest", "school", "skill"]);
});

test("no shared facts means no reasons and zero overlap", () => {
  const r = overlapScore(user, { ...base, tags: ["space"], sector: "Space" });
  assert.deepEqual(r, { overlap: 0, reasons: [] });
});

test("final score falls back to overlap when embeddings are unavailable", () => {
  assert.equal(finalScore(54, null), 54);
});

test("semantic similarity can reorder but is bounded", () => {
  assert.equal(finalScore(0, 1), 5, "semantic can add at most its weight");
  assert.equal(finalScore(100, -1), 95, "and can never take away more than the rest");
  assert.ok(finalScore(40, 0.5) > finalScore(40, 0.1));
});
