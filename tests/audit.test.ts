import assert from "node:assert/strict";
import { test } from "node:test";
import { STARTUPS } from "../src/data/startups.ts";
import { INSTITUTES, INTERESTS, SKILLS } from "../src/lib/profile/extract.ts";
import { auditDraft, type Allowed, type Vocab } from "../src/lib/suggest/audit.ts";
import { overlapScore, sameCompany } from "../src/lib/match/score.ts";
import { applySuggestion, draftEmail, suggest, type Context } from "../src/lib/suggest/suggest.ts";

const founders = STARTUPS.flatMap((s) => s.founders.map((f) => ({ s, f })));
const companyNames = [...new Set([...STARTUPS.map((s) => s.name), ...founders.flatMap(({ f }) => f.pastCompanies ?? [])])];
const vocab: Vocab = { institutes: INSTITUTES, companies: companyNames, skills: SKILLS, interests: INTERESTS };

const audit = (text: string, allowed: Partial<Allowed> & { recipientCompany: string }) =>
  auditDraft(text, { education: [], companies: [], skills: [], interests: [], ...allowed }, vocab, sameCompany);

// ── the audit itself ─────────────────────────────────────────────────────────────
test("a school the user did not confirm is flagged, and one they did is not", () => {
  assert.deepEqual(audit("I studied at IIT Bombay.", { recipientCompany: "Razorpay", education: ["IIT Roorkee"] }), [{ kind: "school", text: "IIT Bombay" }]);
  assert.deepEqual(audit("I studied at IIT Roorkee.", { recipientCompany: "Razorpay", education: ["IIT Roorkee"] }), []);
  assert.equal(audit("I was at IIT-B.", { recipientCompany: "Razorpay" }).length, 1, "a short form is caught too");
});

test("employers: the recipient's company and the user's own are fine, others are flagged", () => {
  assert.deepEqual(audit("I admire what Razorpay is building.", { recipientCompany: "Razorpay" }), []);
  assert.deepEqual(audit("I interned at Postman.", { recipientCompany: "Razorpay" }), [{ kind: "company", text: "Postman" }]);
  assert.deepEqual(audit("I interned at Postman.", { recipientCompany: "Razorpay", companies: ["Postman"] }), []);
  assert.deepEqual(audit("Both worked at Microsoft.", { recipientCompany: "Razorpay", companies: ["Microsoft Research India"] }), [], "division names count");
});

test("an ordinary word is not mistaken for a company", () => {
  assert.deepEqual(audit("Could we take a slice of your time? I'm a jar of ideas.", { recipientCompany: "Razorpay" }), []);
});

test("skills and interests the user did not confirm are flagged", () => {
  const v = audit("I know Kubernetes and I love space tech.", { recipientCompany: "Razorpay", skills: ["Python"], interests: ["Fintech"] });
  assert.deepEqual(v.map((x) => x.text).sort(), ["Kubernetes", "Space & deep tech"]);
  assert.deepEqual(audit("I work with Python.", { recipientCompany: "Razorpay", skills: ["Python"] }), []);
});

test("the recipient's sector may be mentioned without being the user's own interest", () => {
  assert.deepEqual(audit("I admire what Razorpay is building in fintech.", { recipientCompany: "Razorpay", recipientSector: "Fintech" }), []);
  assert.equal(audit("I admire what Razorpay is building in fintech.", { recipientCompany: "Razorpay" }).length, 1);
});

// ── the property: nothing we generate ever fails the audit ───────────────────────
const SENDERS = [
  { name: "none", education: [], companies: [], skills: [], interests: [] },
  { name: "school", education: ["IIT Roorkee"], companies: [], skills: [], interests: [] },
  { name: "full", education: ["IIT Bombay"], companies: ["Microsoft", "Acme Labs"], skills: ["Python", "APIs", "TypeScript", "Docker"], interests: ["Fintech", "Applied AI"] },
  { name: "skills-only", education: [], companies: [], skills: ["Rust", "Go", "SQL"], interests: [] },
  { name: "company-only", education: [], companies: ["Google"], skills: [], interests: ["Climate"] },
  { name: "stanford", education: ["Stanford University"], companies: ["Flipkart"], skills: ["Kubernetes"], interests: ["Space & deep tech", "Healthtech"] },
];

test("PROPERTY: every template, variant and autocomplete walk, for every founder and a range of senders, passes the audit", () => {
  let checked = 0;
  for (const { s, f } of founders) {
    for (const sender of SENDERS) {
      const cand = { education: f.education ?? [], pastCompanies: f.pastCompanies ?? [], interests: [s.sector], tags: s.tags, sector: s.sector };
      const reasons = overlapScore(sender, cand).reasons;
      const ctx: Context = { first: f.name.split(" ")[0], me: "Asha", company: s.name, sector: s.sector, education: sender.education[0], skills: sender.skills, reasons };
      const allowed: Allowed = { ...sender, recipientCompany: s.name, recipientSector: s.sector };

      const drafts: string[] = [];
      for (const key of ["short", "story", "curious"] as const) for (let v = 0; v < 4; v++) {
        const d = draftEmail(key, ctx, v);
        drafts.push(`${d.subject}\n${d.body}`);
      }
      for (let offset = 0; offset < 3; offset++) {
        let draft = "";
        for (let i = 0; i < 8; i++) {
          const [pick] = suggest(draft, ctx, 3, offset);
          if (!pick) break;
          draft = applySuggestion(draft, pick);
        }
        drafts.push(draft);
      }
      for (const text of drafts) {
        const v = auditDraft(text, allowed, vocab, sameCompany);
        assert.deepEqual(v, [], `${f.name} @ ${s.name}, sender "${sender.name}": ${JSON.stringify(v)}\n${text}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 3000, `only ${checked} drafts checked`);
});

test("words inside a company's own name are not read as the user's claims", () => {
  assert.deepEqual(audit("I admire what Cashfree Payments is building.", { recipientCompany: "Cashfree Payments" }), []);
  assert.deepEqual(audit("I worked at Gamma Robotics.", { recipientCompany: "Razorpay", companies: ["Gamma Robotics"] }), []);
});

test("a lowercase brand is flagged only when written as the company", () => {
  assert.deepEqual(audit("Take a slice of your time.", { recipientCompany: "Razorpay" }), []);
  assert.deepEqual(audit("I interned at Slice.", { recipientCompany: "Razorpay" }), [{ kind: "company", text: "slice" }]);
});
