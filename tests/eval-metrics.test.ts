import assert from "node:assert/strict";
import { test } from "node:test";
import { compareSets, normalise, prf, scoreCase, summarise, type Facts } from "../evals/extraction/metrics.ts";

const facts = (p: Partial<Facts>): Facts => ({ education: [], companies: [], skills: [], interests: [], ...p });

test("normalise ignores case, punctuation and legal suffixes", () => {
  assert.equal(normalise("Acme Technologies Pvt. Ltd."), "acme technologies");
  assert.equal(normalise("ACME  Labs"), "acme labs");
  assert.equal(normalise("Acme Labs Inc"), normalise("acme labs"));
});

test("compareSets counts hits, misses and extras, and names them", () => {
  const r = compareSets(["IIT Roorkee", "NIT Trichy"], ["iit roorkee", "IIT Delhi"]);
  assert.deepEqual({ tp: r.tp, fp: r.fp, fn: r.fn }, { tp: 1, fp: 1, fn: 1 });
  assert.deepEqual(r.falseNegatives, ["NIT Trichy"]);
  assert.deepEqual(r.falsePositives, ["IIT Delhi"]);
});

test("duplicates in the output do not inflate the score", () => {
  const r = compareSets(["Python"], ["Python", "python", "PYTHON"]);
  assert.deepEqual({ tp: r.tp, fp: r.fp, fn: r.fn }, { tp: 1, fp: 0, fn: 0 });
});

test("precision, recall and F1", () => {
  const s = prf({ tp: 3, fp: 1, fn: 1 });
  assert.equal(s.precision, 0.75);
  assert.equal(s.recall, 0.75);
  assert.equal(s.f1, 0.75);
});

test("expecting nothing and extracting nothing is a perfect result, not a zero", () => {
  assert.deepEqual(prf({ tp: 0, fp: 0, fn: 0 }), { precision: 1, recall: 1, f1: 1 });
  const r = scoreCase("none", "", facts({}), facts({}));
  assert.equal(summarise([r]).overall.f1, 1);
});

test("extracting something when nothing was expected hurts precision", () => {
  const s = summarise([scoreCase("trap", "", facts({}), facts({ interests: ["Space & deep tech"] }))]);
  assert.equal(s.perField.interests.precision, 0);
  assert.equal(s.overall.fp, 1);
});

test("summaries are pooled over cases, field by field", () => {
  const a = scoreCase("a", "", facts({ skills: ["Go", "Rust"] }), facts({ skills: ["Go"] })); // 1 tp, 1 fn
  const b = scoreCase("b", "", facts({ skills: ["SQL"] }), facts({ skills: ["SQL", "Redis"] })); // 1 tp, 1 fp
  const s = summarise([a, b]).perField.skills;
  assert.deepEqual({ tp: s.tp, fp: s.fp, fn: s.fn }, { tp: 2, fp: 1, fn: 1 });
});
