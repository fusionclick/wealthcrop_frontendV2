import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  apiErrorMessage,
  fundBuyPath,
  fundPath,
  mapXspToSip,
  MF_EXPLORE_PATH,
  xspItems,
} from "../src/utils/nodeApi.js";

test("reads the documented BSE SIP list response", () => {
  const response = { status: "success", data: { lists: [{ reg_no: "SIP-1" }] } };
  assert.deepEqual(xspItems(response), [{ reg_no: "SIP-1" }]);
});

test("maps BSE SIP fields used by the live response", () => {
  const sip = mapXspToSip({
    reg_no: "SIP-1",
    src_scheme: "8130-GR",
    amount: 2500,
    freq: "m",
    status: "reg",
    next_due_date: "2026-09-05",
    total_amt_paid: 5000,
  });

  // Audit #1 — a SIP with no scheme name used to be labelled with its BSE code ("8130-GR").
  // The fallback is the ISIN, and with neither, a plain "Unnamed scheme".
  assert.equal(sip.schemeName, "Unnamed scheme");
  assert.equal(mapXspToSip({ src_scheme: "8130-GR", scheme_isin: "INF109K01U92" }).schemeName, "INF109K01U92");
  assert.equal(mapXspToSip({ src_scheme: "8130-GR", src_scheme_name: "ICICI PRU FUND" }).schemeName, "ICICI PRU FUND");
  assert.equal(sip.status, "REG");
  assert.equal(sip.nextInstallment, "2026-09-05");
  assert.equal(sip.investedSoFar, 5000);
});

test("turns auth proxy reasons into actionable messages", () => {
  assert.match(
    apiErrorMessage({ response: { data: { reason: "token_rejected", message: "Unauthorized" } } }),
    /sign in again/i
  );
  assert.match(
    apiErrorMessage({ response: { data: { reason: "upstream_unreachable", message: "Unauthorized" } } }),
    /try again/i
  );
});

test("logo and root route open the landing page without clearing the session", () => {
  const header = fs.readFileSync(new URL("../src/components/OldHeader.jsx", import.meta.url), "utf8");
  const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");

  assert.match(header, /<Link to="\/"/);
  assert.match(app, /path="\/"\s+element=\{<Home\s*\/>\}/s);
});

// A React Router dynamic segment never matches an empty string, so `/mutual_fund//X/buy`
// fell through to the catch-all 404. Portfolio rows carry only the BSE code (BSE
// order_list sends no ISIN), which is exactly the case that used to break.
test("fund URLs never emit an empty dynamic segment", () => {
  const app = fs.readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  // Turn the declared routes into matchers so the assertion proves the real route table.
  const toRe = (p) => new RegExp(`^${p.replace(/:[^/]+/g, "[^/]+")}$`);
  // Audit #1 — the fund page's URL carries the ISIN alone now; the two-segment routes stay
  // declared so old bookmarks and notification links keep working.
  assert.match(app, /path="\/mutual_fund\/:isin"/);
  assert.match(app, /path="\/mutual_fund\/:isin\/:code\/buy"/);
  assert.match(app, /path="\/mutual_fund\/:isin\/:code"/);
  // The Invest page still takes the code in its URL: it reads the scheme nowhere else, and one
  // ISIN can carry both an IDCW payout and a reinvestment code.
  const buyRoute = toRe("/mutual_fund/:isin/:code/buy");
  const detailRoute = toRe("/mutual_fund/:isin");

  // Code only — the combined-portfolio "Invest more" row.
  assert.equal(fundBuyPath("", "PPCH-GR"), "/mutual_fund/PPCH-GR/PPCH-GR/buy");
  assert.match(fundBuyPath("", "PPCH-GR"), buyRoute);
  assert.match(fundPath("", "PPCH-GR"), detailRoute);

  // ISIN only.
  assert.match(fundBuyPath("INF879O01019", ""), buyRoute);
  assert.match(fundPath("INF879O01019", ""), detailRoute);

  // Both present — the BSE code no longer appears in the fund page's address.
  assert.equal(fundPath("INF879O01019", "PPCH-GR"), "/mutual_fund/INF879O01019");
  assert.match(fundBuyPath("INF879O01019", "PPCH-GR"), buyRoute);

  // Neither — send the investor somewhere real, not to a 404.
  assert.equal(fundPath("", ""), MF_EXPLORE_PATH);
  assert.equal(fundBuyPath("", ""), MF_EXPLORE_PATH);
  assert.match(app, /path="explore" element=\{<ExploreMF \/>\}/);
});

test("no mutual-fund chart renders invented data", () => {
  const fd = fs.readFileSync("src/pages/mutual_fund/FundDetails.jsx", "utf8");

  // Holdings, the equity/cash donut and the sector donut all came from a backend helper
  // that returned constants — the same seven sector weights for every equity scheme in
  // the catalogue, and holdings literally named "Financial basket". The backend returns
  // [] now, so each section must be guarded or the page shows a heading over nothing.
  for (const key of ["holdings", "assetSplit", "sectors"]) {
    assert.ok(
      fd.includes(`(fundsList?.${key} || []).length ? (`),
      `${key} section must hide itself when empty`
    );
  }

  // Top 5 / Top 20 summed the fabricated holdings and are still derivable from nothing.
  for (const gone of ["ratios?.top5", "ratios?.top20"]) {
    assert.equal(fd.includes(gone), false, `${gone} is not measurable — it must stay out`);
  }

  // Alpha and Beta are back, but only because they are now MEASURED: the backend resolves
  // BSE's own `scheme_benchmark` to a real index price series and takes beta as the
  // covariance with it. What must never return is the old arithmetic — alpha as
  // (annualised return - 0.12) and beta as volatility / 0.16, two constants with no
  // benchmark anywhere behind them. That guarantee lives in the backend, so assert it there.
  const backend = fs.readFileSync("../Backend/src/mf/scheme.js", "utf8");
  const backendCode = backend.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
  assert.equal(/0\.12/.test(backendCode), false, "the invented 0.12 benchmark return is back");
  assert.equal(/0\.16/.test(backendCode), false, "the invented 0.16 market volatility is back");
  assert.match(backendCode, /function alphaBeta\(/, "alphaBeta must exist for these tiles to be legitimate");
  // Too little overlap with the benchmark => no numbers at all, not a fallback constant.
  assert.match(backendCode, /if \(pairs\.length < 60\) return null;/);
  // QA I23 (2026-11-15, decided over I64's mock-up): the fund page shows no Alpha, Beta,
  // Sharpe, Sortino or volatility at all, measured or not. The backend may still compute them;
  // the investor page must not render them.
  for (const gone of ["ratios?.alpha", "ratios?.beta", "ratios?.volatility", "ratios?.sharpe", "ratios?.sortino", "ratios?.riskFreeRate"]) {
    assert.equal(fd.includes(gone), false, `${gone} is back on the fund page (QA I23)`);
  }

  // The NAV chart is the one chart with a real source; it must stay wired to the series
  // the backend fetches, not to a locally generated one.
  assert.match(fd, /series=\{details\?\.data\?\.chartData \|\| \[\]\}/);
  assert.match(fd, /synthetic=\{!!details\?\.data\?\.synthetic\}/);
});

test("portfolio pies aggregate real holdings, not fixtures", () => {
  // These two charts were always real: they bucket the investor's own rows by category.
  // The assertion pins that they read from the merged portfolio rather than a constant.
  for (const file of ["src/pages/mutual_fund/DashBoardMF.jsx", "src/pages/mutual_fund/CombinedMF.jsx"]) {
    const src = fs.readFileSync(file, "utf8");
    assert.match(src, /const allocation = useMemo\(/, `${file}: allocation must be derived`);
    // Audit #54 — DashBoardMF now derives it at market value, stocks included, through
    // allocationByMarketValue (unit-tested in portfolioAnalytics.test.mjs).
    assert.match(src, /(funds\.forEach|combined\.rows\.forEach|inView\.forEach|allocationByMarketValue\(visibleFunds, visibleStocks\))/, `${file}: from real rows`);
    assert.doesNotMatch(src, /allocation = \[\s*\{/, `${file}: no hardcoded allocation`);
  }
});

test("a SIP can be set up for a specific fund, and survives a refresh", async () => {
  const { fundSipPath, MF_EXPLORE_PATH } = await import("../src/utils/nodeApi.js");
  const app = fs.readFileSync("src/App.jsx", "utf8");
  const fd = fs.readFileSync("src/pages/mutual_fund/FundDetails.jsx", "utf8");
  const sip = fs.readFileSync("src/pages/mutual_fund/SIPSetupPage.jsx", "utf8");

  // The scheme must be in the URL. Router state alone dies on reload, which is why the
  // page previously lost the fund and posted an empty src_scheme to BSE.
  assert.match(app, /path="\/mutual_fund\/:isin\/:code\/sip"/);
  // Audit #1 — fundSipPath builds the ISIN-only form; the page resolves the code from it.
  assert.match(app, /path="\/mutual_fund\/:isin\/sip"/);
  const sipRoute = new RegExp(`^${"/mutual_fund/:isin/sip".replace(/:[^/]+/g, "[^/]+")}$`);
  assert.match(fundSipPath("INF200K01214", "007G"), sipRoute);
  assert.match(fundSipPath("", "007G"), sipRoute, "code only still resolves");
  assert.match(fundSipPath("INF200K01214", ""), sipRoute, "ISIN only still resolves");
  assert.equal(fundSipPath("", ""), MF_EXPLORE_PATH, "no fund, nowhere to set up a SIP");

  // Two entry points on the fund page, both gated on BSE saying the scheme takes a SIP.
  assert.equal((fd.match(/fundSipPath\(/g) || []).length, 2, "Start SIP button + calculator");
  assert.equal((fd.match(/fundsList\?\.sip_allowed === true/g) || []).length, 2);
  assert.match(fd, /Start SIP/);
  assert.match(fd, /Start this SIP/);

  // The page falls back to fetching the scheme when it was not handed one.
  assert.match(sip, /const \{ isin, code \} = useParams\(\)/);
  assert.match(sip, /scheme_code: code/);
  // And it cannot submit an amount below the fund's own minimum.
  assert.match(sip, /Number\(amount\) < minSip/);
  assert.match(sip, /!installments/);
  // Intent only — the BSE payload is the server's job now. Match assignments, not the
  // word: the comment explaining the old bug legitimately mentions src_scheme.
  assert.doesNotMatch(sip, /member:\s*"91010"/);
  assert.doesNotMatch(sip, /src_scheme:/);
  assert.doesNotMatch(sip, /investor:\s*\{\s*ucc/);
  assert.match(sip, /scheme: fund\.scheme_bse_code/);
});

test("SIP date and start date can never be sent out of step", () => {
  // The live 502: SIP date "5th of every month" with a start date of the 10th. BSE ties
  // the two together (invalid_txn_date, msgid 3809) and there is no minimum notice
  // period, so the fix is to keep them in step rather than to push the start date out.
  const sip = fs.readFileSync("src/pages/mutual_fund/SIPSetupPage.jsx", "utf8");
  // nextOccurrence lives in utils/sipDates.js now, where it is unit-tested directly
  // (test/sipDates.test.mjs); the page must still be the thing calling it.
  assert.match(sip, /nextOccurrence[\s\S]*?from "\.\.\/\.\.\/utils\/sipDates"/);
  // Mockup v2 (client 2026-12-09) — the start date is no longer picked: it is the first debit
  // the SIP day gives, so picking the day is the only way it moves.
  assert.match(sip, /const pickSipDay = \(day\) => \{[\s\S]*?setStartDate\(nextOccurrence\(day\)\)/);
  assert.match(sip, /First Debit: <strong[^>]*>\{humanDate\(startDate\)\}/);
  // Neither control may still write its own state directly, or they drift apart again.
  assert.doesNotMatch(sip, /onChange=\{\(e\) => setSipDay\(/);
  assert.doesNotMatch(sip, /onChange=\{\(e\) => setStartDate\(/);
  // A 29th-31st start has no monthly equivalent, and nor does any day this scheme does
  // not accept — one block now covers both.
  assert.match(sip, /startDayInvalid/);
  assert.match(sip, /disabled=\{[\s\S]{0,300}?startDayInvalid/, "an invalid SIP date no longer blocks submit");
});

// QA 3.5 — "couldn't navigate to /mutual_fund/sip-setup". The link was deliberately removed
// because that bare route carries no scheme: router state dies on a reload and there is no
// :isin/:code to recover one from, so the page registered a SIP with an empty src_scheme
// and BSE rejected it. Rather than leave a route that fails at submit, it now sends the
// investor to pick a fund. The per-fund route is unaffected and stays the real entry point.
test("sip-setup with no fund sends you to pick one instead of posting an empty scheme", () => {
  const src = fs.readFileSync("src/pages/mutual_fund/SIPSetupPage.jsx", "utf8");
  assert.match(src, /const hasScheme = !!\(location\.state\?\.fund \|\| isin \|\| code\)/);
  assert.match(src, /if \(!hasScheme && !pickingScheme\) navigate\("\/user\/mutual_fund\/explore", \{ replace: true \}\)/);
  // The per-fund route must still be able to render, so the guard cannot key off state alone.
  assert.doesNotMatch(src, /if \(!location\.state\?\.fund\) navigate\(/);
});

test("Step-Up SIP on setup: an optional top-up sent to /topupXsp right after registering", () => {
  const s = fs.readFileSync(new URL("../src/pages/mutual_fund/SIPSetupPage.jsx", import.meta.url), "utf8");
  assert.match(s, /id="sip-step-up"/);
  assert.match(s, /<option value="y">Yearly<\/option>/);
  const reg = s.slice(s.indexOf("const handleRegister"), s.indexOf("setRegisteredRegNo(regNo)"));
  // Only when asked for, only with a reg_no, after the registration succeeded, under the same acknowledgement.
  assert.match(reg, /if \(stepAmount > 0\)/);
  assert.match(reg, /nodeUrl\("\/topupXsp"\), \{ data: \{ reg_no: regNo, amount: stepAmount, freq: stepUpFreq, acknowledged: disc\.acked, \.\.\.\(riskAck \? \{ risk_mismatch_ack: true \} : \{\}\) \} \}/);
  assert.ok(reg.indexOf("/topupXsp") > reg.indexOf("SIP registered successfully"), "step-up must follow a successful registration");
  // A failed step-up never hides that the SIP itself exists.
  assert.match(reg, /The SIP is registered, but the step-up was not added/);
});
