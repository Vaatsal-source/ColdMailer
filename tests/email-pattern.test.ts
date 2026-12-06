import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, parseCsv } from "../evals/email/evaluate.ts";
import { candidates, inferPattern, localPart, ORDER } from "../src/lib/email/pattern.ts";

test("generates the seven shapes in order, skipping ones the name cannot produce", () => {
  assert.deepEqual(candidates("Ada Lovelace", "acme.test").map((c) => c.address), [
    "ada@acme.test", "ada.lovelace@acme.test", "adalovelace@acme.test", "alovelace@acme.test", "ada_lovelace@acme.test", "adal@acme.test", "lovelace@acme.test",
  ]);
  assert.deepEqual(candidates("Cher", "acme.test").map((c) => c.address), ["cher@acme.test"], "no surname: only first-name addresses");
  assert.deepEqual(candidates("", "acme.test"), []);
});

test("accents and punctuation are normalised", () => {
  assert.equal(localPart("José O'Brien", "first.last"), "jose.obrien");
});

test("a learned pattern moves to the front without losing the others", () => {
  const c = candidates("Ben Sample", "acme.test", "flast");
  assert.equal(c[0].address, "bsample@acme.test");
  assert.equal(c.length, ORDER.length);
});

test("inferPattern learns from a known colleague's address", () => {
  assert.deepEqual(inferPattern("Ada Lovelace", "ada.lovelace@acme.test"), { pattern: "first.last", domain: "acme.test" });
  assert.deepEqual(inferPattern("Ada Lovelace", "ALovelace@Acme.test"), { pattern: "flast", domain: "acme.test" });
  assert.equal(inferPattern("Ada Lovelace", "ada@acme.test")?.pattern, "first");
});

test("an address that fits no pattern teaches nothing, so a nickname cannot mislead", () => {
  assert.equal(inferPattern("Ada Lovelace", "countess@acme.test"), null);
  assert.equal(inferPattern("Ada Lovelace", "not-an-address"), null);
  assert.equal(inferPattern("Ada Lovelace", "ada@localhost"), null);
});

test("evaluation: pattern mix, default ranking and leave-one-out learning (fictional data)", () => {
  const r = evaluate([
    { name: "Ada Example", address: "ada.example@acme.test" },
    { name: "Ben Sample", address: "ben.sample@acme.test" },
    { name: "Dev Mock", address: "dev@beta.test" },
    { name: "Eve Fiction", address: "eve@beta.test" },
    { name: "Gus Odd", address: "gusty@gamma.test" }, // a nickname-style address: unexplained
  ]);
  assert.equal(r.rows, 5);
  assert.equal(r.unmatched, 1);
  assert.deepEqual(r.byPattern, { "first.last": 2, first: 2 });
  assert.equal(r.defaultTop1, 0.5); // "first" is ranked first by default; first.last is second
  assert.equal(r.defaultTop3, 1);
  assert.deepEqual(r.learned, { tested: 4, top1: 1 }); // each domain's pattern is predicted from its other person
});

test("with no colleague at the same domain there is nothing to learn from", () => {
  assert.deepEqual(evaluate([{ name: "Ada Example", address: "ada@acme.test" }]).learned, { tested: 0, top1: 0 });
});

test("CSV parsing handles quotes and requires the right columns", () => {
  assert.deepEqual(parseCsv('name,address\n"Ada Lovelace",ada@acme.test\nBen,ben@acme.test'), [
    { name: "Ada Lovelace", address: "ada@acme.test" },
    { name: "Ben", address: "ben@acme.test" },
  ]);
  assert.throws(() => parseCsv("who,mail\nx,y"), /name.*address/);
});
