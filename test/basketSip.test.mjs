// Client 2026-12-08 — the basket-checkout mockup: Basket SIP / Lumpsum, one debit day for all
// funds, ELSS/IDCW tags and badges, the basket risk popup, Cancel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const src = read("src/pages/basket/Invest.jsx");

test("Basket SIP registers through /basketSip on one day every fund accepts; Lumpsum keeps /basketCheckout", () => {
  assert.match(src, /nodeUrl\("\/basketSip"\)/);
  assert.match(src, /nodeUrl\("\/basketCheckout"\)/);
  assert.match(src, /txn_date: sipDay,\s*start_date: startDate/);
  // Only the days all funds accept; no end date = until cancelled (the server sends the max count).
  assert.match(src, /legs\.reduce\(\(acc, l\) => acc\.filter\(\(d\) => l\.days\.includes\(d\)\), FALLBACK_SIP_DAYS\)/);
  assert.match(src, /\.\.\.\(endOn \? \{ end_date: endDate \} : \{\}\)/);
  // The preview's minimums are the per-fund rules the server refuses on.
  assert.match(src, /nodeUrl\("\/basketRules"\)/);
  assert.match(src, /min: sip \? row\?\.min \|\| 0 : r\.minLumpsum \|\| 0/);
});

test("the risk popup opens before anything is sent, and only Confirm carries the ack", () => {
  const pre = src.indexOf("await riskCheckAll(legs.map((l) => l.code))");
  assert.ok(pre > 0 && pre < src.indexOf("setPlacing(true)"));
  assert.match(src, /setRiskPopup\(null\);\s*invest\(true\);/);
  assert.match(src, /const ack = riskAck \? \{ risk_mismatch_ack: true \} : \{\}/);
  const modal = read("src/components/mutual_fund/RiskMismatchModal.jsx");
  for (const t of ["one or more schemes in this basket are", "Confirm &amp; Place Basket Order", "Review Basket Schemes", "Take 30-Sec Assessment", "Regular schemes). Completing a quick 30-second assessment"]) assert.ok(modal.includes(t), t);
  assert.match(modal, /checks\.some\(\(c\) => c\.kind === "mismatch"\) \? "mismatch" : checks\.length \? "softcheck" : null/, "a mismatching leg outranks the soft check");
  assert.match(src, /<SelfSelectedBanner investor=\{investor\} \/>/);
});

test("header badges and per-fund tags follow the funds; the IDCW rule matches names", () => {
  for (const t of ["Curated Regular-Plan Basket", "Self-Curated Custom Basket", "Regular Plans Only", "Includes ELSS (3-Yr Lock-In)", "Includes IDCW", "Basket Allocation Breakdown", "Start Basket SIP", "Invest in Basket", "Runs Until Cancelled", "+ Set End Date"]) assert.ok(src.includes(t), t);
  assert.match(src, /\{hasElss && /);
  assert.match(src, /\{hasIdcw && /);
});
