import assert from "node:assert/strict";
import { test } from "node:test";
import { createTimer } from "../src/lib/timing.ts";

const clock = (...ticks: number[]) => {
  let i = 0;
  return () => ticks[i++];
};

test("records each step's duration in the Server-Timing format", async () => {
  const t = createTimer(clock(0, 12.34, 20, 68));
  assert.equal(await t.time("session", () => "ok"), "ok");
  await t.time("db", async () => 1);
  assert.equal(t.header(), "session;dur=12.3, db;dur=48.0");
});

test("step names are made safe for a header token", async () => {
  const t = createTimer(clock(0, 1));
  await t.time("rate limit/check", () => 1);
  assert.match(t.header(), /^rate_limit_check;dur=1\.0$/);
});

test("a step that throws is still timed, and the error is not swallowed", async () => {
  const t = createTimer(clock(0, 5));
  await assert.rejects(() => t.time("boom", () => Promise.reject(new Error("nope"))), /nope/);
  assert.equal(t.header(), "boom;dur=5.0");
});

test("stamp adds the header and returns the same response", async () => {
  const t = createTimer(clock(0, 3));
  await t.time("work", () => 1);
  const res = new Response("x");
  assert.equal(t.stamp(res), res);
  assert.equal(res.headers.get("Server-Timing"), "work;dur=3.0");
});

test("nothing measured means no header at all", () => {
  const res = createTimer().stamp(new Response("x"));
  assert.equal(res.headers.get("Server-Timing"), null);
});
