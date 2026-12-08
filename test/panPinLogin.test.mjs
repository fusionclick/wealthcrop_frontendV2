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

test("M4: the start screen shows the splash logo (white Wealth, sky-to-emerald crop, glowing arrow)", () => {
  assert.match(src, /import logo from "\.\.\/assets\/logo-splash\.svg";/);
  const svg = fs.readFileSync(new URL("../src/assets/logo-splash.svg", import.meta.url), "utf8");
  assert.match(svg, /<tspan fill="#ffffff">Wealth<\/tspan><tspan fill="url\(#crop\)">crop<\/tspan>/);
  assert.match(svg, /stop-color="#38bdf8"[\s\S]*stop-color="#34d399"/); // MA4 — client p.34: #38bdf8 to #34d399
  assert.match(svg, /filter="url\(#glow\)"/);
});
