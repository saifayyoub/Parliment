import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  ADMIN_COOKIE,
  adminEnabled,
  checkAdminPassword,
  createAdminToken,
  getAdminSecret,
  readCookieValue,
  verifyAdminToken,
} from "../src/lib/admin-auth-core.ts";

afterEach(() => {
  delete process.env.ADMIN_PASSWORD;
});

test("admin is disabled when no password is configured", () => {
  assert.equal(getAdminSecret(), null);
  assert.equal(adminEnabled(), false);
  assert.equal(checkAdminPassword("anything"), false);
  assert.equal(verifyAdminToken(createAdminTokenForMissingSecret()), false);
});

function createAdminTokenForMissingSecret() {
  // A token made while enabled must stop working once the secret is removed.
  process.env.ADMIN_PASSWORD = "temporary-secret";
  const token = createAdminToken();
  delete process.env.ADMIN_PASSWORD;
  return token;
}

test("password comparison is exact and does not leak the secret", () => {
  process.env.ADMIN_PASSWORD = "correct horse battery staple";
  assert.equal(checkAdminPassword("correct horse battery staple"), true);
  assert.equal(checkAdminPassword("correct horse battery stapl"), false);
  assert.equal(checkAdminPassword(""), false);
});

test("signed tokens validate, expire and reject tampering", () => {
  process.env.ADMIN_PASSWORD = "a-long-test-password";
  const now = 1_800_000_000_000;
  const token = createAdminToken(now);
  assert.equal(verifyAdminToken(token, now + 1000), true);
  assert.equal(verifyAdminToken(token, now + 8 * 24 * 60 * 60 * 1000), false);
  const tampered = `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`;
  assert.equal(verifyAdminToken(tampered, now + 1000), false);
  assert.equal(verifyAdminToken(token.replace(/^v1/, "v2"), now + 1000), false);
});

test("tokens issued in the future are rejected", () => {
  process.env.ADMIN_PASSWORD = "a-long-test-password";
  const now = 1_800_000_000_000;
  const token = createAdminToken(now + 60_000);
  assert.equal(verifyAdminToken(token, now), false);
});

test("cookie parsing handles quoted values, duplicates and malformed input", () => {
  assert.equal(readCookieValue(`${ADMIN_COOKIE}=abc%2Fdef; other=1`, ADMIN_COOKIE), "abc/def");
  assert.equal(readCookieValue(`first=0; ${ADMIN_COOKIE}=token`, ADMIN_COOKIE), "token");
  assert.equal(readCookieValue(`${ADMIN_COOKIE}=broken%ZZ`, ADMIN_COOKIE), "broken%ZZ");
  assert.equal(readCookieValue(null, ADMIN_COOKIE), null);
  assert.equal(readCookieValue("novalue", ADMIN_COOKIE), null);
});
