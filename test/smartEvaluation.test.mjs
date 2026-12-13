// QA I66 — Smart Evaluation on the fund page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("Smart Evaluation: similar-funds drawer with Load Next 5, and the server's suitability check", () => {
  const fd = read("../src/pages/mutual_fund/FundDetails.jsx");
  assert.match(fd, /<Section title="Smart Evaluation">\s*<SmartEvaluation fund=\{fundsList\} \/>/);

  const s = read("../src/components/mutual_fund/SmartEvaluation.jsx");
  assert.match(s, /const PAGE = 5;/);
  assert.match(s, />\s*Load Next 5\s*</);
  assert.match(s, /subCategory: sub/);
  // Suitability is the order gate's own check on the server, not a rule copied into the browser.
  assert.match(s, /postApiWithToken\(nodeUrl\("\/suitability"\)/);
  assert.match(s, /if \(d\.ok\) return toastSuccess/);
  assert.match(s, /View Suitable Funds/);
  assert.match(s, /risk: mismatch\.allowed_risks\.join\(","\)/);
  // Guests are sent to sign in rather than shown an error.
  assert.match(s, /if \(!token\) return navigate\("\/login"\)/);
  // D10 (client p.40) — "Top 5 peer schemes sorted by 3-Year CAGR".
  assert.match(s, /sort: "returns_3y", order: "desc"/);
  // D10 — the declared risk profile with a link to update it, and a peer chart drawn by hand
  // (plain HTML bars since 2026-12-08), never a chart library.
  assert.match(s, /<Link to="\/risk"/);
  assert.match(s, /function ReturnsChart/);
  assert.doesNotMatch(s, /from "(recharts|chart\.js|react-chartjs-2|apexcharts|react-apexcharts)"/);
  // D10 (client p.39) — directly below the scheme overview, before the chart and tabs.
  assert.ok(fd.indexOf('<Section title="Smart Evaluation">') > fd.indexOf("</header>"));
  assert.ok(fd.indexOf('<Section title="Smart Evaluation">') < fd.indexOf("{/* Chart Section */}"));

  const routes = read("../../Backend/src/route/all-routes/AllRoutes.js");
  assert.match(routes, /router\.post\("\/suitability", requireInvestor, StarMFController\.suitability\)/);
});
