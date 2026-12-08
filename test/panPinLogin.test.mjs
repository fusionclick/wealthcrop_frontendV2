import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../src/pages/AppEntry.jsx", import.meta.url), "utf8");

test("M8: the start screen offers PAN & PIN and posts both to /login-pan", () => {
  assert.match(src, /"PAN & PIN"/);
  assert.match(src, /\/login-pan`, \{ pan, pin \}/);
  // the session is stored the same way every other login stores it (the PIN lock reads currentAccount)
  assert.match(src, /saveSession\(res, dispatch\)/);
  // the old ways in stay
  for (const link of ["Login with Password", "Create account", "Continue as Guest", "Login with OTP"]) assert.ok(src.includes(link), link);
});

test("M8: Forgot PIN on the start screen emails an OTP and reuses the ResetPin form", () => {
  assert.match(src, /Forgot PIN\?/);
  assert.match(src, /VITE_FORGET_PIN\}`, \{ email: value \}/);
  assert.match(src, /<ResetPin email=\{forgotEmail\}/);
});

test("M4: the start screen shows the brand logo (client 2026-12-08 logo replaced the M4 splash SVG)", () => {
  assert.match(src, /<BrandLogo className="h-11 w-auto" \/>/);
  const brand = fs.readFileSync(new URL("../src/components/BrandLogo.jsx", import.meta.url), "utf8");
  // Dark theme needs the white-"Wealth" art; the navy one vanishes on it.
  assert.match(brand, /logoDark[\s\S]*hidden dark:block/);
  for (const f of ["logo.png", "logo-dark.png"]) assert.ok(fs.existsSync(new URL(`../src/assets/${f}`, import.meta.url)), f);
});
