import assert from "node:assert/strict";
import { test } from "node:test";
import { decrypt, encrypt } from "../src/lib/crypto.ts";

const SECRET = "a-test-secret-of-sufficient-length-0123456789";
const TOKEN = "1//0gExampleRefreshToken-abc_DEF";

test("round-trips a secret", () => {
  assert.equal(decrypt(encrypt(TOKEN, SECRET), SECRET), TOKEN);
});

test("the stored value never contains the plaintext", () => {
  const blob = encrypt(TOKEN, SECRET);
  assert.ok(!blob.includes(TOKEN) && !blob.includes("ExampleRefresh"));
});

test("the same secret encrypts differently each time (random IV)", () => {
  assert.notEqual(encrypt(TOKEN, SECRET), encrypt(TOKEN, SECRET));
});

test("a wrong key fails to decrypt instead of returning garbage", () => {
  assert.throws(() => decrypt(encrypt(TOKEN, SECRET), "a-different-secret-entirely-0123456789"));
});

test("a tampered value is rejected", () => {
  const [iv, tag, data] = encrypt(TOKEN, SECRET).split(".");
  const flipped = Buffer.from(data, "base64url");
  flipped[0] ^= 1;
  assert.throws(() => decrypt([iv, tag, flipped.toString("base64url")].join("."), SECRET));
});

test("a malformed value is rejected", () => {
  assert.throws(() => decrypt("not-a-valid-blob", SECRET));
});
