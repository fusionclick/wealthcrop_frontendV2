import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { allocate, exitEstimate } from "../src/utils/splashMath.js";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const on = new Date(2026, 10, 16);

test("M6 allocator: debt takes the rest, gold never pushes the total past 100%", () => {
  assert.deepEqual(allocate(5000, 60, 10).map((p) => [p.key, p.pct, p.amount]), [
    ["equity", 60, 3000],
    ["debt", 30, 1500],
    ["gold", 10, 500],
  ]);
  assert.deepEqual(allocate(5000, 90, 40).map((p) => p.pct), [90, 0, 10]);
});

test("M6 exit estimator: load under 12 months, STCG 20% to 12, LTCG 12.5% above the exemption after", () => {
  const short = exitEstimate({ invested: 500000, months: 6, cagr: 12, on });
  assert.ok(short.load > 0 && !short.longTerm && short.rate === 0.2);
  assert.equal(short.tax, Math.round((short.value - short.load - 500000) * 0.2 * 1.04));

  assert.equal(exitEstimate({ invested: 500000, months: 12, cagr: 12, on }).longTerm, false);

  const exempt = exitEstimate({ invested: 500000, months: 13, cagr: 12, on }); // gain under ₹1.25 lakh
  assert.ok(exempt.longTerm && exempt.load === 0 && exempt.tax === 0);

  const long = exitEstimate({ invested: 500000, months: 36, cagr: 12, on });
  assert.equal(long.tax, Math.round((long.gain - 125000) * 0.125 * 1.04));
});

test("M1/M5/M6 splash: fixed screen, both taglines, 4.2s rotation that respects reduced motion and pauses", () => {
  const splash = read("../src/components/AppSplash.jsx");
  const entry = read("../src/pages/AppEntry.jsx");
  // The brand line ships inside the logo art (assets/logo.png, 2026-12-08); a text copy doubled it.
  assert.match(entry, /<BrandLogo /);
  assert.doesNotMatch(splash, /<p[^>]*>INVEST SMART, LIVE WEALTHY</);
  assert.match(splash, /INTERVAL_MS = 4200/);
  assert.match(splash, /prefers-reduced-motion: reduce/);
  assert.match(splash, /pointerIn \|\| focusIn/);
  assert.equal((splash.match(/tagline: "/g) || []).length, 3);
  assert.match(entry, /className="fixed inset-0 overflow-hidden/);
  assert.doesNotMatch(entry, /min-h-\[100dvh\]/);
});

test("report p.33 §1.2: no bottom navigation before login; the action dock mounts only with a token", () => {
  const app = read("../src/App.jsx");
  const dock = read("../src/components/BottomHeader.jsx");
  assert.match(app, /\{token && \(\s*<div className="fixed bottom-0[^"]*">\s*<BottomHeader \/>/);
  assert.doesNotMatch(dock, /guestTabs|Calculators|Learn|Support/);
});

test("report p.34 §1.5: /app opens on +91 mobile OTP once the server can send SMS, email otherwise", () => {
  const entry = read("../src/pages/AppEntry.jsx");
  assert.match(entry, /const mobileMode = settings\?\.sms_otp_enabled === true && !useEmail;/);
  assert.match(entry, /type="tel"\s+inputMode="numeric"\s+maxLength=\{10\}\s+autoComplete="tel"/);
  assert.match(entry, />\+91</);
  assert.match(entry, /"Continue with Email"/);
  // Both modes hand off to the one OTP login.
  assert.equal((entry.match(/navigate\("\/login", \{ state: \{ identity: /g) || []).length, 2);
});
