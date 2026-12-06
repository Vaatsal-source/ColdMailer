import assert from "node:assert/strict";
import { test } from "node:test";
import { PROVENANCE, VERIFIED_AT } from "../src/data/provenance.ts";
import { STARTUPS } from "../src/data/startups.ts";
import { checkPage, claimTerms, hostOf } from "../src/lib/facts/verify.ts";

const founders = STARTUPS.flatMap((s) => s.founders);

test("every founder fact has at least one source, so unsourced facts cannot be added", () => {
  for (const f of founders) {
    for (const fact of [...(f.education ?? []), ...(f.pastCompanies ?? [])]) {
      const urls = PROVENANCE[f.name]?.[fact] ?? [];
      assert.ok(urls.length > 0, `${f.name}: "${fact}" has no source in src/data/provenance.ts`);
    }
  }
});

test("provenance only describes facts that exist, so it cannot go stale silently", () => {
  for (const [name, facts] of Object.entries(PROVENANCE)) {
    const f = founders.find((x) => x.name === name);
    assert.ok(f, `provenance for unknown founder ${name}`);
    for (const fact of Object.keys(facts)) {
      assert.ok([...(f!.education ?? []), ...(f!.pastCompanies ?? [])].includes(fact), `${name}: source for "${fact}", which is not in the data`);
    }
  }
});

test("sources are well-formed https links and the verification date is a real date", () => {
  assert.ok(!Number.isNaN(Date.parse(VERIFIED_AT)));
  for (const facts of Object.values(PROVENANCE)) for (const urls of Object.values(facts)) for (const u of urls) assert.match(u, /^https:\/\/[^\s]+$/, u);
});

test("claimTerms picks the distinctive word of a claim", () => {
  assert.deepEqual(claimTerms("IIT Roorkee"), ["roorkee"]);
  assert.deepEqual(claimTerms("BITS Pilani"), ["pilani"]);
  assert.deepEqual(claimTerms("Google Pay"), ["google"]);
  assert.deepEqual(claimTerms("Stanford University"), ["stanford"]);
});

test("a page confirms a fact only if it names the founder and the claim", () => {
  const page = "<html><body><script>var x='Roorkee'</script><p>Harshil <b>Mathur</b> studied at IIT Roorkee.</p></body></html>";
  assert.equal(checkPage(page, "Harshil Mathur", "IIT Roorkee"), "confirmed");
  assert.equal(checkPage(page, "Harshil Mathur", "IIT Bombay"), "claim-not-found");
  assert.equal(checkPage(page, "Priya Nair", "IIT Roorkee"), "founder-not-found");
});

test("text inside script and style tags does not count as the page saying something", () => {
  assert.equal(checkPage("<p>Mathur</p><script>roorkee</script>", "Harshil Mathur", "IIT Roorkee"), "claim-not-found");
});

test("hostOf gives a readable label for a link", () => {
  assert.equal(hostOf("https://www.moneycontrol.com/news/x"), "moneycontrol.com");
  assert.equal(hostOf("not a url"), "not a url");
});
