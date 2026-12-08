// Phase 4 — the fund details page revamp (QA I57–I61, I63, I64, and I23 on this page).
// Source-level checks, like the other fund-page tests: they fail if a row's rule is undone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Comments out, so a note explaining what was removed cannot satisfy or trip a check.
const fd = readFileSync(new URL("../src/pages/mutual_fund/FundDetails.jsx", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

test("I57: one fixed bottom dock — Basket, Invest Lumpsum, then a green Start SIP on the right", () => {
  // On the tab bar when signed in; on the screen edge before login, which has no tab bar (p.33).
  const start = fd.indexOf('className={`fixed inset-x-0 ${token ? "bottom-[56px]" : "bottom-0"} lg:bottom-0');
  assert.ok(start > 0, "no fixed dock above the mobile tab bar");
  const dock = fd.slice(start, fd.indexOf("Start SIP", start) + 20);
  const order = ["{DIRECT_NOT_OFFERED}", "<AddToBasket", "Invest Lumpsum", "bg-emerald-600", "Start SIP"].map((s) => dock.indexOf(s));
  assert.ok(order.every((i, n) => i > (n ? order[n - 1] : -1)), `dock order is wrong: ${order}`);
  // Content (and the footer) scrolls clear of it.
  assert.match(fd, /document\.body\.style\.paddingBottom = "5rem"/);
  // The inline buy buttons are gone from the overview card: one Start SIP, one Invest action.
  assert.equal(fd.match(/>\s*Start SIP\s*</g)?.length, 1);
  assert.doesNotMatch(fd, /Invest Now|Invest more/);
});

test("I58: no Redeem entry point on the scheme page", () => {
  assert.doesNotMatch(fd, />\s*Redeem\s*<|RedeemForm|sellModal|openSell|\/redeem/);
});

test("I59: header badges are transaction types only", () => {
  assert.doesNotMatch(fd, /<FundBadges/);
  assert.match(fd, /<TxnBadges txn=\{fundsList\?\.txn\}/);
});

test("I60: Investment Limits & Options has SIP / Lumpsum / SWP / STP tabs, and every section is the same accordion", () => {
  assert.match(fd, /<Section title="Investment Limits & Options">/);
  const tabs = fd.slice(fd.indexOf("const LIMIT_TABS = {"), fd.indexOf("};", fd.indexOf("const LIMIT_TABS = {")));
  assert.deepEqual([...tabs.matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]), ["SIP", "Lumpsum", "SWP", "STP"]);
  // Native <details>, and a tab bar that wraps rather than clipping at 375px.
  assert.match(fd, /<details open className="group[^"]*min-w-0"/);
  assert.match(fd, /role="tablist" className="flex flex-wrap/);
  for (const title of ["About this fund", "Monthly Factsheet", "Dividend History", "Tax Implication"]) {
    assert.match(fd, new RegExp(`<Section title="${title}">`), `${title} is not an accordion section`);
  }
});

test("I61: one Performance & Return Calculator card with three tabs", () => {
  assert.match(fd, /<Section title="Performance & Return Calculator">/);
  assert.match(fd, /tabs=\{\["Live Calculator", "Returns & Ranks", \.\.\.\(fundsList\?\.rolling \? \["Rolling Returns"\] : \[\]\)\]\}/);
  // The three old standalone cards are gone.
  assert.doesNotMatch(fd, />Return Calculator</);
  assert.doesNotMatch(fd, />Rolling returns</);
  assert.doesNotMatch(fd, /Returns & Rankings</);
});

test("I63: no 'not uploaded' / 'not published' placeholders", () => {
  assert.doesNotMatch(fd, /has not been uploaded|have not been published|Portfolio &amp; Top Holdings/);
  assert.doesNotMatch(fd, /Not disclosed by the exchange|No IDCW declarations|Source link unavailable|Verification date unavailable/);
  assert.match(fd, /\{dividends\.length > 0 \? \(/);
  assert.match(fd, /\{factsheet \? \(\s*<Section title="Monthly Factsheet">/);
});

test("I64 + I23: Peer Comparison has Trailing Returns and Expense & Ratios, and no MPT ratio anywhere", () => {
  assert.match(fd, /<Section title="Peer Comparison & Benchmarks">/);
  assert.match(fd, /tabs=\{\["Trailing Returns", "Expense & Ratios"\]\}/);
  assert.match(fd, /fundsList\.benchmarkReturns/);
  assert.match(fd, /topPeers/);
  // Client 2026-12-06: Sharpe and Alpha are back in the Peer Comparison table and nowhere else.
  const start = fd.indexOf('<Section title="Peer Comparison & Benchmarks">');
  const peer = fd.slice(start, fd.indexOf("</Section>", start));
  assert.match(peer, /Sharpe \(3Y\)/);
  assert.match(peer, /Alpha \(3Y\)/);
  assert.doesNotMatch(peer, /sortino|\bbeta\b|volatility|standard deviation|std\.? ?dev/i);
  const rest = fd.replace(peer, "").replace(/\.\.\.fundsList\?\.selfRisk|selfRisk: extra\.selfRisk \|\| null/g, "");
  assert.doesNotMatch(rest.replace(/\/\/.*$/gm, ""), /sharpe|sortino|alpha|\bbeta\b|volatility|standard deviation|std\.? ?dev/i);
});

test("B6: the fund page header shows the per-AMC logo, not a letter avatar", () => {
  assert.match(fd, /<AmcMark name=\{fundsList\?\.name\}/);
  assert.doesNotMatch(fd, /logoText \|\| fundsList\?\.name \|\| "F"/);
});
