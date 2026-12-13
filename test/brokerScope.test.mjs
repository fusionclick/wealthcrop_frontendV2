// node --test — client scope update 2026-11 (QA rows I1, I2, I3, I17): no stock/F&O order
// execution, and the investor app never asks for broker credentials.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const files = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? files(p) : /\.(jsx?|tsx?)$/.test(p) ? [p] : [];
});
const src = files("src").map((p) => [p, readFileSync(p, "utf8")]);

test("no screen asks for or sends a broker MPIN, TOTP secret, API key or access token", () => {
  for (const [p, code] of src) {
    assert.doesNotMatch(code, /\bmpin\b|\btotp|access_token|api_key|broker-credentials|kotak-credentials/i, `${p} still handles broker credentials`);
  }
});

test("no stock or F&O order path is left", () => {
  for (const [p, code] of src) {
    assert.doesNotMatch(code, /stocks\/order|fno\/order|OrderEntryPage|FnoOrderPanel|"\/user\/future_and_options|"\/user\/f&o"/, `${p} still reaches an order path`);
  }
});
