import assert from "node:assert/strict";
import { test } from "node:test";
import { STARTUPS } from "../src/data/startups.ts";
import { INSTITUTES } from "../src/lib/profile/extract.ts";

const founders = STARTUPS.flatMap((s) => s.founders.map((f) => ({ ...f, company: s.name })));
const canonical = new Set(INSTITUTES.map((i) => i.name));

test("every founder's school is a canonical institute name, so it can match a user's", () => {
  for (const f of founders) for (const e of f.education ?? []) assert.ok(canonical.has(e), `${f.name}: "${e}" is not a known institute name`);
});

test("slugs and domains are unique and well formed", () => {
  assert.equal(new Set(STARTUPS.map((s) => s.slug)).size, STARTUPS.length);
  assert.equal(new Set(STARTUPS.map((s) => s.domain)).size, STARTUPS.length);
  for (const s of STARTUPS) assert.match(s.domain, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, s.domain);
});

test("no email addresses are stored in the seed", () => {
  assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(JSON.stringify(STARTUPS)));
});

test("corrected facts stay corrected", () => {
  const by = (n: string) => founders.find((f) => f.name === n)!;
  assert.deepEqual(by("Naga Bharath Daka").education, ["IIT Bombay"]);
  assert.equal(by("Srinath Ravichandran").education, undefined, "Agnikul was incubated at IIT Madras; no source says he studied there");
  assert.equal(by("Moin SPM").education, undefined);
});

test("each founder has a name, role and company", () => {
  assert.equal(founders.length, 51);
  for (const f of founders) assert.ok(f.name && f.role && f.company);
});
