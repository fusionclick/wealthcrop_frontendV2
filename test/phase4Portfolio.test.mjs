// node --test — Phase 4 QA rows I23 (no MPT figures on investor pages), I47 (per-scheme
// columns) and I48 (composite portfolio benchmark).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { benchmarkXirr, compositeCandles, holdingFigures } from "../src/utils/portfolioAnalytics.js";
import { mptRationale, optimiseAroundGlidePath } from "../src/utils/mpt.js";

const code = (p) =>
  readFileSync(p, "utf8")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

// ── I23 ──────────────────────────────────────────────────────────────────────────────────

test("I23: no Sharpe, Sortino, Beta, Alpha, std deviation, volatility or VaR on investor pages", () => {
  for (const file of [
    "src/components/mutual_fund/PortfolioInsights.jsx",
    "src/pages/Advisor.jsx",
    "src/pages/basket/BasketDetails.jsx",
    "src/pages/basket/Performance.jsx",
    "src/pages/mutual_fund/DashBoardMF.jsx",
  ]) {
    assert.doesNotMatch(code(file), /Sharpe|Sortino|\bBeta\b|\bAlpha\b|Std Deviation|Standard deviation|Volatility|VaR \(|[Ff]rontier/, file);
  }
  // Performance.jsx prints whatever keys the API sends, so it must allow-list them.
  assert.match(code("src/pages/basket/Performance.jsx"), /\["expenseRatio", "maxDrawdown"\]\.includes\(key\)/);
});

test("I23: the optimiser's explanation keeps its expected return but drops volatility and Sharpe", () => {
  const glide = { equity: 60, debt: 30, gold: 5, cash: 5 };
  const text = mptRationale(optimiseAroundGlidePath(glide, "Moderate"), glide).join(" ");
  assert.match(text, /Expected return \d+\.\d% a year/);
  assert.doesNotMatch(text, /sharpe|volatility/i);
});

// ── I47 ──────────────────────────────────────────────────────────────────────────────────

test("I47: cost is units @ average cost, value is units × NAV, return is value − cost", () => {
  const h = holdingFigures({ inv_amo: 26000, units: 380.398, current_nav: 89.857, current_value: 34181.39 });
  assert.equal(h.cost, 26000);
  assert.equal(h.units, 380.398);
  assert.equal(h.avgNav.toFixed(4), (26000 / 380.398).toFixed(4));
  assert.equal(h.nav, 89.857);
  assert.equal(h.value, 34181.39);
  assert.equal(h.gain.toFixed(2), "8181.39");
  assert.equal(h.gainPct.toFixed(2), "31.47");
});

test("I47: an unpriced holding has no value or return — never cost, never zero", () => {
  const h = holdingFigures({ inv_amo: 5000, units: 10, current_nav: null, current_value: null });
  assert.equal(h.value, null);
  assert.equal(h.nav, null);
  assert.equal(h.gain, null);
  assert.equal(h.gainPct, null);
  assert.equal(h.avgNav, 500);
});

test("I47: each scheme row shows the four columns and opens its history", () => {
  const dash = code("src/pages/mutual_fund/DashBoardMF.jsx");
  for (const label of ["Cost of investment", "Current value", "XIRR", "Absolute return"]) assert.ok(dash.includes(`["${label}"`), label);
  assert.match(dash, /units @ \$\{rupee\(h\.avgNav\)\}/);
  assert.match(dash, /\$\{qty\(h\.units\)\} × \$\{rupee\(h\.nav\)\}/);
  assert.match(dash, /onClick=\{\(\) => setOpenHolding\(fund\)\}/);
  assert.match(dash, /history=\{openHolding \? ordersOf\(openHolding\) : null\}/);
});

// ── I48 ──────────────────────────────────────────────────────────────────────────────────

test("I48: the composite series drives the benchmark XIRR, and a different composite gives a different answer", () => {
  const T0 = Date.parse("2025-01-01T00:00:00Z") / 1000;
  const orders = [{ date: "2025-01-01", amount: 1000, type: "P", status: "ALLOTTED" }];
  const series = (growth) => Array.from({ length: 400 }, (_, i) => ({ timestamp: T0 + i * 86400, nav: 100 * (1 + growth) ** i }));
  const fast = benchmarkXirr(orders, compositeCandles({ series: series(0.001) }));
  const slow = benchmarkXirr(orders, compositeCandles({ series: series(0.0001) }));
  assert.ok(fast && slow, "both composites cover the order");
  assert.ok(fast.xirr > slow.xirr);
  assert.deepEqual(compositeCandles(null), []);
});

test("I48: the whole portfolio's composite, with the Nifty 50 only as a stated fallback", () => {
  const insights = code("src/components/mutual_fund/PortfolioInsights.jsx");
  assert.match(insights, /toHoldings\(allFunds \|\| funds\)/);
  assert.match(insights, /category: f\.scheme_category/);
  assert.match(insights, /enabled: !composite && !wholeLoading/);
  assert.match(insights, /so this compares against the Nifty 50/);
  assert.match(code("src/pages/mutual_fund/DashBoardMF.jsx"), /allFunds=\{funds\}/);
});
