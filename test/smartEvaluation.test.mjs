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
  // The list is ordered by fund size, not by past returns.
  assert.match(s, /sort: "aum", order: "desc"/);

  const routes = read("../../Backend/src/route/all-routes/AllRoutes.js");
  assert.match(routes, /router\.post\("\/suitability", requireInvestor, StarMFController\.suitability\)/);
});
