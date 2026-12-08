// Client 2026-12-08 — a fund above a completed risk profile opens the risk popup on SIP and
// lumpsum; "Skip & Continue" resends the same order with risk_mismatch_ack (Node records it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("SIP and lumpsum open the risk popup on the server's mismatch refusal and resend with the ack", () => {
  const modal = read("src/components/mutual_fund/RiskMismatchModal.jsx");
  assert.match(modal, /nodeUrl\("\/suitability"\), \{ scheme_code: schemeCode \}/, "the pre-check is the server's own /suitability");
  assert.match(modal, /new Set\(\["risk_level_unsuitable", "risk_category_unsuitable"\]\)/, "a missing profile never opens it");
  for (const t of ["Risk Assessment Recommended", "Take 30 Sec Assessment", "Skip &amp; Continue Investing", "Higher Risk Alert", "Confirm &amp; Place Order", "Choose Another Fund", "on the SEBI Risk-o-meter"]) assert.ok(modal.includes(t), t);
  // Skip only moves to the Higher Risk Alert; the order is resent from Confirm alone.
  assert.match(modal, /onClick=\{\(\) => setAlert\(true\)\}[^>]*>Skip/);
  assert.match(modal, /onClick=\{onConfirm\}[^>]*>Confirm &amp; Place Order/);

  for (const [file, submit] of [["src/pages/mutual_fund/SIPSetupPage.jsx", "handleRegister"], ["src/pages/mutual_fund/MutualFundInvestPage.jsx", "handleInvest"]]) {
    const src = read(file);
    assert.match(src, /if \(isRiskMismatch\((err|error)\)\)/, `${file} opens the popup on a mismatch`);
    assert.match(src, new RegExp(String.raw`setRiskPopup\(null\);\s*` + submit + String.raw`\(true\);`), `${file} resends on Skip`);
    assert.match(src, /\.\.\.\(riskAck \? \{ risk_mismatch_ack: true \} : \{\}\)/, `${file} sends the ack only after Skip`);
    assert.match(src, /onAssess=\{\(\) => navigate\("\/risk"\)\}/);
    // Asked before any order: production refuses exchange actions (BSE_LIVE_UNAVAILABLE) ahead of the order gate.
    const pre = src.indexOf("await mismatchRisk("), order = src.indexOf("setLoading(true)", pre);
    assert.ok(pre > 0 && order > pre && /if \(!riskAck\) \{/.test(src.slice(pre - 60, pre)), `${file} checks suitability before sending the order`);
  }
  // The step-up is its own order through the same gate, so it carries the ack too.
  assert.match(read("src/pages/mutual_fund/SIPSetupPage.jsx"), /freq: stepUpFreq, acknowledged: disc\.acked, \.\.\.\(riskAck \?/);
});
