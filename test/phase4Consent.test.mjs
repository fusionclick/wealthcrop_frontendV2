import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Roadmap Phase 4 P0 — QA I40 (one master consent checkbox) and I41 (the ELSS lock-in line).
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
const consent = code("src/components/mutual_fund/OrderDisclaimers.jsx");

test("I40: every order window has exactly one checkbox, and it accepts every required notice", () => {
  assert.equal((consent.match(/type="checkbox"/g) || []).length, 1);
  assert.match(consent, /checked=\{allTicked\} onChange=\{tickAll\}/);
  assert.match(consent, /\{masterConsent\(orderType, selected\)\}/, "the sentence is built from the order");
  // The server gate still receives each notice key (wireAcks), so nothing changed on the wire.
  assert.match(consent, /const acked = wireAcks\(checked, rmEuin\)/);
});

test("I40: the consent sentence names the order type, single vs basket, and the risk", () => {
  assert.match(consent, /funds\.length > 1 \? `basket \$\{what\} across \$\{funds\.length\} schemes` : what/);
  assert.match(consent, /riskometer/);
  const checkouts = {
    "src/pages/mutual_fund/MutualFundInvestPage.jsx": "lumpsum",
    "src/pages/mutual_fund/SIPSetupPage.jsx": "sip",
    "src/pages/mutual_fund/SpreadInvest.jsx": "spread",
    "src/pages/basket/Invest.jsx": "basket",
    "src/components/sip/ManageSipPage.jsx": "sip_modify",
  };
  for (const [file, type] of Object.entries(checkouts)) {
    assert.match(read(file), new RegExp(`<OrderDisclaimers[\\s\\S]{0,40}orderType="${type}"`), `${file} does not say it is a ${type}`);
  }
  // A scheduled withdrawal or transfer says SWP / STP, not a one-off redemption or switch.
  assert.match(read("src/pages/mutual_fund/RedeemMF.jsx"), /<OrderDisclaimers \{\.\.\.disc\} orderType=\{sched\.on \? "swp" : "redeem"\}/);
  assert.match(read("src/pages/mutual_fund/SwitchMF.jsx"), /<OrderDisclaimers \{\.\.\.disc\} orderType=\{sched\.on \? "stp" : "switch"\}/);
  // Single-fund pages pass their scheme, so its riskometer (when BSE has one) is named.
  assert.match(read("src/pages/mutual_fund/MutualFundInvestPage.jsx"), /orderType="lumpsum" schemes=\{fundsList \? \[fundsList\] : \[\]\}/);
  const approved = read("src/pages/profile/order/ApprovedOrders.jsx");
  assert.match(approved, /orderType=\{row\.kind\}/);
  assert.match(approved, /orderType=\{new Set\(ready\.map\(\(r\) => r\.kind\)\)\.size === 1 \? ready\[0\]\.kind : undefined\}/);
});

test("I41: the ELSS line appears only when an ELSS scheme is in the order", () => {
  assert.match(read("src/components/mutual_fund/OrderDisclaimers.jsx"), /"ELSS funds carry a statutory lock-in period of 3 years\."/);
  assert.match(consent, /\{selected\.some\(isElss\) \? \(/);
  // Same rule as the backend's catalogue (Backend src/mf/scheme.js).
  const rule = /\\belss\\b\|tax\\s\*saver\|long term equity\|taxgain/;
  assert.match(consent, rule);
  const elss = /\belss\b|tax\s*saver|long term equity|taxgain/i;
  for (const name of ["Axis ELSS Tax Saver Fund - Regular Growth", "SBI Long Term Equity Fund", "Mirae Asset Tax Saver Fund"]) assert.ok(elss.test(name), name);
  for (const name of ["Parag Parikh Flexi Cap Fund", "HDFC Liquid Fund"]) assert.ok(!elss.test(name), name);
});

test("client 2026-12-08: the SIP screen carries the client's own consent sentence", () => {
  assert.ok(consent.includes('"I have read the scheme documents (SID, SAI & KIM) and agree to the regulatory disclosures and order terms above."'));
  assert.match(consent, /if \(orderType === "sip"\) return SIP_CONSENT;/, "every other order keeps the built sentence");
});

test("client 2026-12-08: the basket checkout has its own wording; ELSS / IDCW lines only when a leg is one", () => {
  assert.ok(consent.includes('"I have read the SID, SAI & KIM for all basket schemes and agree to the disclosures and basket order terms above"'));
  assert.match(consent, /if \(orderType === "basket"\) return BASKET_CONSENT;/);
  assert.ok(consent.includes("Basket orders place individual scheme orders via exchange/RTA rails"));
  assert.match(consent, /\{basket \? \(\s*<>/, "the basket shows only the mockup's lines, ahead of the SIP/lumpsum branch");
  assert.ok(consent.includes("(<strong>SID, SAI &amp; KIM</strong>) for every scheme in this basket"));
  assert.match(consent, /\{basket && selected\.some\(isIdcw\) \? \(/, "the IDCW line needs an IDCW leg");
  const idcw = /\bidcw\b|dividend/i;
  assert.ok(idcw.test("SBI ESG FUND REGULAR IDCW PAYOUT") && !idcw.test("HDFC FLEXICAP FUND - GROWTH OPTION"));
});

test("client 2026-12-08: SIP and lumpsum show the client\'s three disclosure paragraphs, plus the declarations the order sends", () => {
  for (const line of [
    "Mutual fund investments are subject to market risks; read all scheme-related documents (SID, SAI, KIM) carefully before investing.",
    "No separate platform fee is charged to investors;",
    "Orders are executed on exchange rails subject to cut-off times, scheme/AMC rules, and active mandate/2FA terms.",
  ]) assert.ok(consent.includes(line), line);
  assert.match(consent, /FOLDED\.has\(orderType\) \? \(/, "only the SIP and lumpsum screens get this wording");
  assert.match(consent, /required\.includes\(EXEC_KEY\) \? <li className=\{liClass\}>\{rm \? fill\(text\[RM_KEY\], rm\) : text\[EXEC_KEY\]\}/, "the execution-only (or RM) declaration the order sends is still shown");
  assert.doesNotMatch(consent, /ARN-297008/, "the ARN comes from the server, never a literal");
});
