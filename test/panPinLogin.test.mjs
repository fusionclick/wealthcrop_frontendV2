import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../src/pages/AppEntry.jsx", import.meta.url), "utf8");

test("M8: the start screen offers PAN & PIN and posts both to /login-pan", () => {
  assert.match(src, /"PAN & PIN"/);
  assert.match(src, /\/login-pan`, \{ pan, pin \}/);
  // the session is stored the same way every other login stores it
  assert.match(src, /dispatch\(login\(res\.token\)\)/);
  // the old ways in stay
  for (const link of ["Login with Password", "Create account", "Continue as Guest", "Login with OTP"]) assert.ok(src.includes(link), link);
});
