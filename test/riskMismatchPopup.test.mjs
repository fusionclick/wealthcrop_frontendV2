// Client 2026-12-08 — a fund above a completed risk profile opens the risk popup on SIP and
// lumpsum; "Skip & Continue" resends the same order with risk_mismatch_ack (Node records it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("mockup v2: soft check for no profile on a High/Very High fund, mismatch notice above the profile", () => {
  const modal = read("src/components/mutual_fund/RiskMismatchModal.jsx");
  assert.match(modal, /nodeUrl\("\/suitability"\), \{ scheme_code: schemeCode \}/, "the pre-check is the server's own /suitability");
  assert.match(modal, /if \(RISK_MISMATCH\.has\(data\?\.code\)\) return \{ kind: "mismatch"/);
  assert.match(modal, /data\?\.code === "risk_profile_missing" && SOFT_CHECK\.has\(risk\)\) return \{ kind: "softcheck"/);
  assert.match(modal, /const SOFT_CHECK = new Set\(\["High", "Very High"\]\)/);
  for (const t of ["Risk Assessment Recommended", "Take 30-Sec Assessment", "Skip &amp; Continue Investing", "Risk-Profile Mismatch Notice", "Acknowledge &amp; Place Order", "Choose Another Fund", "does not provide investment advice; this order proceeds on your explicit instruction.", "Self-Selected Order:", "30s Check"]) assert.ok(modal.includes(t), t);
  // Soft check: Skip places the order. Mismatch: only Acknowledge does.
  assert.match(modal, /onClick=\{onConfirm\}[^>]*>Skip &amp; Continue Investing/);
  assert.match(modal, /onClick=\{onConfirm\}[^>]*>Acknowledge &amp; Place Order/);
  assert.doesNotMatch(modal, /ARN-297008/, "the ARN comes from the server");

  for (const [file, submit] of [["src/pages/mutual_fund/SIPSetupPage.jsx", "handleRegister"], ["src/pages/mutual_fund/MutualFundInvestPage.jsx", "handleInvest"]]) {
    const src = read(file);
    assert.match(src, /if \(isRiskMismatch\((err|error)\)\)/, `${file} opens the popup on a mismatch`);
    assert.match(src, new RegExp(String.raw`setRiskPopup\(null\);\s*` + submit + String.raw`\(true\);`), `${file} resends on confirm`);
    assert.match(src, /\.\.\.\(riskAck \? \{ risk_mismatch_ack: true \} : \{\}\)/, `${file} sends the ack only after confirm`);
    assert.match(src, /onAssess=\{\(\) => navigate\("\/risk"\)\}/);
    assert.match(src, /<SelfSelectedBanner investor=\{/, `${file} shows the no-profile banner`);
    assert.match(src, /distributor=\{disc\.distributor\}/);
    // Asked before any order: production refuses exchange actions (BSE_LIVE_UNAVAILABLE) ahead of the order gate.
    const pre = src.indexOf("await riskCheck("), order = src.indexOf("setLoading(true)", pre);
    assert.ok(pre > 0 && order > pre && /if \(!riskAck\) \{/.test(src.slice(pre - 60, pre)), `${file} checks suitability before sending the order`);
  }
  // The step-up is its own order through the same gate, so it carries the ack too.
  assert.match(read("src/pages/mutual_fund/SIPSetupPage.jsx"), /freq: stepUpFreq, acknowledged: disc\.acked, \.\.\.\(riskAck \?/);
});

test("mockup v2: no risk profile no longer blocks an order on the client", async () => {
  const { validateInvestorReady } = await import("../src/utils/nodeApi.js");
  assert.equal(validateInvestorReady({ kyc: { ucc_code: "U1", kyc_status: "verified" } }), null);
});

test("mockup v2: the SIP form's step-up, end date and summary", () => {
  const sip = read("src/pages/mutual_fund/SIPSetupPage.jsx");
  for (const t of ["Installment Amount (₹)", "SIP Debit Day", "+ Set End Date", "First Debit:", "Runs Until Cancelled", "Custom End Date", "Reset to Until Cancelled", "Auto Step-Up SIP", "Fixed Amount (₹)", "Percentage (%)", "Step-Up Frequency", "Pause or stop anytime", "Standard (No Step-Up)", "Base Installment"]) assert.ok(sip.includes(t), t);
  // BSE's top-up takes an amount: a % is sent as that share of the installment.
  assert.match(sip, /stepPct \? Math\.round\(\(Number\(amount\) \* Number\(stepUp\)\) \/ 100\) : Number\(stepUp\)/);
  assert.match(sip, /amount: stepAmount, freq: stepUpFreq/);
  const lump = read("src/pages/mutual_fund/MutualFundInvestPage.jsx");
  for (const t of ["One-Time Investment Amount (₹)", "Invest Now"]) assert.ok(lump.includes(t), t);
  const header = read("src/components/mutual_fund/OrderHeader.jsx");
  for (const t of ["ELSS • 3-Yr Lock-In", "IDCW Option"]) assert.ok(header.includes(t), t);
});

test("spread: the same risk popup and banner before any order, ack only after confirm", () => {
  const src = read("src/pages/mutual_fund/SpreadInvest.jsx");
  // New plan and the later "Register the STPs" both ask first, over every fund they will buy.
  const pre = src.indexOf("await askRisk(codes, () => submit(true))");
  assert.ok(pre > 0 && pre < src.indexOf("setSubmitting(true)", pre), "asked before the plan is created");
  assert.match(src, /await askRisk\(s\.legs\.filter\(\(l\) => l\.status !== "placed"\)\.map\(\(l\) => l\.scheme_code\), \(\) => registerPending\(s, true\)\)\)/);
  assert.match(src, /\[\.\.\.legs\.map\(\(l\) => l\.scheme_code\), \.\.\.\(staggered && freshLiquid \? \[liquid\.scheme_bse_code\] : \[\]\)\]/, "the liquid fund bought now is checked too");
  assert.match(src, /return riskAck \? \{ data: \{ \.\.\.payload\.data, risk_mismatch_ack: true \} \} : payload;/);
  assert.equal((src.match(/withAck\(riskAck, (buildSxpIntent|lumpsumPayload)\(/g) || []).length, 3, "STP leg, lumpsum leg and the liquid purchase all carry it");
  assert.match(src, /setRiskPopup\(null\);\s*riskPopup\.run\(\);/);
  assert.match(src, /<SelfSelectedBanner investor=\{investorData\} \/>/);
});
