import assert from "node:assert/strict";
import { test } from "node:test";
import { applySuggestion, nextIntent, suggest, type Context } from "../src/lib/suggest/suggest.ts";

const ctx: Context = {
  first: "Harshil",
  me: "Asha",
  company: "Razorpay",
  sector: "Fintech",
  education: "IIT Roorkee",
  skills: ["TypeScript", "PostgreSQL", "Python", "Docker"],
  reasons: [
    { label: "IIT Roorkee alumnus", kind: "school" },
    { label: "Fintech interest", kind: "interest" },
  ],
};

test("walks the email in order, one missing part at a time", () => {
  assert.equal(nextIntent(""), "opener");
  assert.equal(nextIntent("Hi Harshil,"), "intro");
  assert.equal(nextIntent("Hi Harshil,\n\nI'm Asha."), "hook");
  assert.equal(nextIntent("Hi Harshil,\n\nI'm Asha. Something we share: IIT Roorkee alumnus."), "why");
  assert.equal(nextIntent("Hi H,\n\nI'm A. Something we share: X. I admire what Z is building."), "ask");
  assert.equal(nextIntent("Hi H,\n\nI'm A. Something we share: X. I admire what Z is building. Would you be open to a 15-minute chat?"), "close");
  assert.equal(nextIntent("Hi H,\n\nI'm A. Something we share: X. I admire what Z is building. Would you be open to a chat?\n\nThanks,\nAsha"), null);
});

test("a mid-sentence 'best' does not count as a sign-off", () => {
  assert.notEqual(nextIntent("Hi H, I'm A. Something we share: X. I admire what Z is building. May I send a short note on my best work?"), null);
});

test("suggestions fill slots from confirmed facts only", () => {
  const s = suggest("Hi Harshil,", ctx);
  assert.deepEqual(s.map((x) => x.id), ["intro-edu", "intro-skills", "intro-studied"]);
  assert.equal(s[0].text, "I'm Asha, from IIT Roorkee.");
  assert.equal(s[1].text, "I'm Asha, and I mostly work with TypeScript, PostgreSQL, Python.");
});

test("snippets whose facts are missing are dropped, never left blank", () => {
  const bare = { ...ctx, education: undefined, skills: [], sector: undefined, reasons: [] };
  assert.deepEqual(suggest("Hi Harshil,", bare).map((x) => x.id), ["intro-plain"]);
  assert.deepEqual(suggest("Hi Harshil,\n\nI'm Asha.", bare), []); // no matched fact, so no hook is offered
  assert.deepEqual(suggest("Hi H,\n\nI'm A. Something we share: X.", bare).map((x) => x.id), ["why-learn"]);
});

test("hook suggestions only use the matched fact of their kind", () => {
  const schoolOnly = suggest("Hi Harshil,\n\nI'm Asha.", { ...ctx, reasons: [{ label: "IIT Roorkee alumnus", kind: "school" }] });
  assert.equal(schoolOnly.length, 2);
  assert.ok(schoolOnly.every((h) => h.text.includes("IIT Roorkee alumnus")), "school hooks quote the school match");
  const interestOnly = suggest("Hi Harshil,\n\nI'm Asha.", { ...ctx, reasons: [{ label: "Fintech interest", kind: "interest" }] });
  assert.equal(interestOnly[0].text, "I'm particularly interested in Fintech, which is why Razorpay caught my eye.");
  const skillOnly = suggest("Hi Harshil,\n\nI'm Asha.", { ...ctx, reasons: [{ label: "APIs fit their domain", kind: "skill" }] });
  assert.deepEqual(skillOnly, [], "a skill match is not turned into a claim");
});

test("never suggests text that is already in the draft", () => {
  const draft = "Hi Harshil,\n\nI'm Asha.";
  assert.ok(!suggest(draft, ctx).some((s) => draft.includes(s.text)));
});

test("no suggestion ever contains an unresolved placeholder", () => {
  let draft = "";
  for (let i = 0; i < 8; i++) {
    const [s] = suggest(draft, ctx);
    if (!s) break;
    assert.ok(!/[{}]/.test(s.text), s.text);
    draft = applySuggestion(draft, s);
  }
  assert.ok(!/[{}]/.test(draft));
});

test("accepting the top suggestion repeatedly builds a complete, well-ordered email", () => {
  let draft = "";
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    const [s] = suggest(draft, ctx);
    if (!s) break;
    seen.push(s.intent);
    draft = applySuggestion(draft, s);
  }
  assert.deepEqual(seen, ["opener", "intro", "hook", "why", "ask", "close"]);
  assert.equal(nextIntent(draft), null);
  assert.ok(draft.startsWith("Hi Harshil,\n\n"));
  assert.ok(draft.endsWith("Thanks for reading,\nAsha"));
});

test("an opener is placed first even if the user wrote the body already", () => {
  const s = suggest("I'm Asha.", ctx)[0];
  assert.equal(s.intent, "opener");
  assert.equal(applySuggestion("I'm Asha.", s), "Hi Harshil,\n\nI'm Asha.");
});

test("softLower keeps acronyms and mixed-case names intact", async () => {
  const { softLower } = await import("../src/lib/suggest/suggest.ts");
  assert.equal(softLower("Fintech"), "fintech");
  assert.equal(softLower("Applied AI"), "applied AI");
  assert.equal(softLower("Developer tools"), "developer tools");
  assert.equal(softLower("SaaS"), "SaaS");
  assert.equal(softLower("Space & deep tech"), "space & deep tech");
});

test("a sector with an acronym reads correctly in a suggestion", () => {
  const s = suggest("Hi H,\n\nI'm A. Something we share: X.", { ...ctx, sector: "Applied AI" });
  assert.equal(s[0].text, "I admire what Razorpay is building in applied AI.");
});

// ── draftEmail: template drafts and their variants ──────────────────────────────
import { draftEmail, suggestAll } from "../src/lib/suggest/suggest.ts";

test("default draft wording is unchanged (variant 0)", () => {
  const d = draftEmail("short", ctx);
  assert.equal(d.subject, "Razorpay · IIT Roorkee alumnus");
  assert.equal(
    d.body,
    "Hi Harshil,\n\nI'm Asha, from IIT Roorkee. We have something in common: IIT Roorkee alumnus. I admire what Razorpay is building in fintech. I work mostly with TypeScript, PostgreSQL, Python.\n\nMay I send a short note on how I could contribute?\n\nAsha",
  );
});

test("every template and variant is complete, names the right people and has no placeholder", () => {
  for (const key of ["short", "story", "curious"] as const) {
    for (let v = 0; v < 6; v++) {
      const { subject, body } = draftEmail(key, ctx, v);
      const text = `${subject}\n${body}`;
      assert.ok(!/[{}]|undefined|null/.test(text), `${key} v${v}: ${text}`);
      assert.ok(body.includes("Harshil") && body.includes("Razorpay") && body.includes("Asha"), `${key} v${v}`);
      assert.ok(body.length > 120, `${key} v${v} too short`);
    }
  }
});

test("variants really differ, and variant numbers wrap around", () => {
  for (const key of ["short", "story", "curious"] as const) {
    const bodies = new Set([0, 1, 2, 3].map((v) => draftEmail(key, ctx, v).body));
    assert.ok(bodies.size >= 2, `${key} has no alternative wording`);
    assert.equal(draftEmail(key, ctx, 0).body, draftEmail(key, ctx, 12).body, "variant 12 wraps to a defined one");
    assert.doesNotThrow(() => draftEmail(key, ctx, -1));
  }
});

test("a draft never invents facts: nothing about school or skills without them", () => {
  const bare = { ...ctx, education: undefined, skills: [], sector: undefined, reasons: [] };
  for (const key of ["short", "story", "curious"] as const) {
    for (let v = 0; v < 4; v++) {
      const { body } = draftEmail(key, bare, v);
      assert.ok(!/studied|from IIT|work mostly|main tools|in common|connection between/.test(body), `${key} v${v}: ${body}`);
    }
  }
});

test("regression: a skill match is never presented as something the two share", () => {
  const skillOnly = { ...ctx, reasons: [{ label: "APIs fit their domain", kind: "skill" as const }] };
  for (let v = 0; v < 4; v++) assert.ok(!draftEmail("short", skillOnly, v).body.includes("APIs fit"), "skill fit leaked into the draft");
  assert.ok(!draftEmail("short", skillOnly).subject.includes("APIs"));
});

test("autocomplete offers alternatives, and 'more' rotates them without repeating", () => {
  const draft = "Hi Harshil,\n\nI'm Asha.\n\nSomething we share: IIT Roorkee alumnus.";
  const all = suggestAll(draft, ctx);
  assert.ok(all.length > 3, "expected more than three options for the 'why' step");
  const first = suggest(draft, ctx, 3, 0).map((s) => s.id);
  const next = suggest(draft, ctx, 3, 3).map((s) => s.id);
  assert.notDeepEqual(first, next);
  assert.equal(suggest(draft, ctx, 3, all.length).map((s) => s.id).join(), first.join(), "a full rotation returns to the start");
});

test("the autocomplete no longer asserts the user has been following the company", () => {
  for (const s of suggestAll("Hi Harshil,\n\nI'm Asha.\n\nSomething we share: X.", ctx)) assert.ok(!/following/i.test(s.text), s.text);
});

test("every new sentence is recognised as covered once inserted, so the walk still ends", () => {
  let draft = "";
  for (let offset = 0; offset < 4; offset++) {
    draft = "";
    for (let i = 0; i < 8; i++) {
      const [s] = suggest(draft, ctx, 3, offset);
      if (!s) break;
      draft = applySuggestion(draft, s);
    }
    assert.equal(nextIntent(draft), null, `offset ${offset} did not finish: ${draft}`);
  }
});
