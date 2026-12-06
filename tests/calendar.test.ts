import assert from "node:assert/strict";
import { test } from "node:test";
import { buildItems, detectDates, fromInputValue, suggestFollowUp, toInputValue } from "../src/lib/calendar/calendar.ts";
import { buildIcs, googleCalendarLink } from "../src/lib/calendar/ics.ts";

// Monday 7 December 2026, 11:00 India time.
const NOW = fromInputValue("2026-12-07T11:00")!;
const show = (text: string) => detectDates(text, NOW).map((d) => `${toInputValue(d.when)}${d.hasTime ? "" : "*"}`);

test("input values round-trip as India time and reject impossible dates", () => {
  assert.equal(toInputValue(fromInputValue("2026-12-15T15:30")!), "2026-12-15T15:30");
  assert.equal(fromInputValue("2026-12-15T15:30")!.toISOString(), "2026-12-15T10:00:00.000Z");
  assert.equal(fromInputValue("2026-02-31T10:00"), null);
  assert.equal(fromInputValue("nonsense"), null);
});

test("a follow-up is suggested five days on, at 10:00", () => {
  assert.equal(toInputValue(suggestFollowUp(fromInputValue("2026-12-07T23:50")!)), "2026-12-12T10:00");
});

test("finds a day and month with a time", () => {
  assert.deepEqual(show("Can we speak on 15th December at 3:30 pm?"), ["2026-12-15T15:30"]);
  assert.deepEqual(show("Dec 15, 4pm works"), ["2026-12-15T16:00"]);
});

test("a date without a time is marked, not guessed", () => {
  assert.deepEqual(show("Let's talk on 15 Dec."), ["2026-12-15T10:00*"]);
});

test("numeric dates are day first", () => {
  assert.deepEqual(show("How about 11/12/2026 at 11:30?"), ["2026-12-11T11:30"]);
  assert.deepEqual(show("2026-12-20 at 6 pm"), ["2026-12-20T18:00"]);
});

test("a date with no year that has passed means next year", () => {
  assert.deepEqual(show("Maybe 3 Jan"), ["2027-01-03T10:00*"]);
});

test("relative days and weekdays", () => {
  assert.deepEqual(show("tomorrow at 2 pm"), ["2026-12-08T14:00"]);
  assert.deepEqual(show("Friday at 5pm"), ["2026-12-11T17:00"]);
  assert.deepEqual(show("Monday"), ["2026-12-14T10:00*"]);
  assert.deepEqual(show("this Monday"), ["2026-12-07T10:00*"]);
  assert.deepEqual(show("in 2 weeks"), ["2026-12-21T10:00*"]);
});

test("one time can apply to two days on the same line", () => {
  assert.deepEqual(show("Tuesday or Thursday at 4pm"), ["2026-12-08T16:00", "2026-12-10T16:00"]);
});

test("ordinary words and ambiguous numbers are not dates", () => {
  assert.deepEqual(show("We may be free at 3 may work too"), []);
  assert.deepEqual(show("It took 2-3 days and a 3.5 rating"), []);
  assert.deepEqual(show("Meet at 31/02/2027"), []);
});

test("past dates are dropped, and a bare 3:30 is left as no time", () => {
  assert.deepEqual(show("We met on 2026-11-30"), []);
  assert.deepEqual(show("Friday 3:30"), ["2026-12-11T10:00*"]);
});

test("follow-ups come only from sent, unanswered emails, and appointments are kept", () => {
  const sent = new Date("2026-12-01T05:00:00Z");
  const items = buildItems(
    [
      { id: "1", personId: "p1", status: "sent", sentAt: sent, followUpAt: null, name: "Asha", company: "Acme" },
      { id: "2", personId: "p2", status: "replied", sentAt: sent, followUpAt: null, name: "Ben", company: "Beta" },
      { id: "3", personId: "p3", status: "opened", sentAt: sent, followUpAt: new Date("2026-12-20T05:00:00Z"), name: "Cy", company: "Cee" },
    ],
    [{ id: "a", personId: null, title: "Intro call", startsAt: new Date("2026-12-09T05:00:00Z"), durationMin: 30, location: null, notes: null, name: null }],
  );
  assert.deepEqual(items.map((i) => [i.kind, i.suggested ?? null]), [["followup", true], ["appointment", null], ["followup", false]]);
});

test("an .ics file is well formed and escapes text", () => {
  const ics = buildIcs([{ uid: "u1", title: "Call, with Asha; intro", start: new Date("2026-12-09T05:00:00Z"), durationMin: 30, description: "Line one\nline two" }], new Date("2026-12-07T00:00:00Z"));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261209T050000Z\r\n/);
  assert.match(ics, /DTEND:20261209T053000Z\r\n/);
  assert.match(ics, /SUMMARY:Call\\, with Asha\; intro\r\n/);
  assert.match(ics, /DESCRIPTION:Line one\\nline two\r\n/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.split("\r\n").every((l) => l.length <= 75));
});

test("the Google Calendar link carries the title and times", () => {
  const url = new URL(googleCalendarLink({ uid: "u", title: "Intro call", start: new Date("2026-12-09T05:00:00Z"), durationMin: 30, location: "Meet" }));
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("text"), "Intro call");
  assert.equal(url.searchParams.get("dates"), "20261209T050000Z/20261209T053000Z");
  assert.equal(url.searchParams.get("location"), "Meet");
});
