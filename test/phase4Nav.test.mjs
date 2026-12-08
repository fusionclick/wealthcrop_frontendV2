// node --test — Phase 4, QA rows I11 (top nav), I5 (ticker = ten indices) and I7 (ticker only
// on the two home pages).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TICKER_LABELS, tickerItems, showsTicker } from "../src/utils/ticker.js";
import { WEALTH_PROTECT, wealthProtectPath } from "../src/utils/wealthProtect.js";

const readCode = (p) =>
  readFileSync(new URL(p, import.meta.url), "utf8")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

test("I5: the ticker shows only the client's ten indices, in the client's order", () => {
  assert.deepEqual(TICKER_LABELS, [
    "Nifty 50", "Sensex", "Nifty Bank", "Nifty Next 50", "Nifty Midcap 150",
    "Nifty Smallcap 250", "Nifty 500", "Nifty IT", "Nifty Pharma", "Nifty Auto",
  ]);
  // What /market/indices sends today, plus a stock and a fund that must never get through.
  const rows = [
    { name: "NIFTY100", value: "1", pChange: 1 },
    { name: "BANKNIFTY", value: "2", pChange: -0.5 },
    { name: "FINNIFTY", value: "3", pChange: 0 },
    { name: "RELIANCE", value: "4", pChange: 2 },
    { name: "HDFC TOP 100 FUND", value: "5", pChange: 2 },
    { name: "NIFTY AUTO", value: "6", pChange: 1 },
    { name: "NIFTY", value: "7", pChange: 0.25 },
  ];
  const items = tickerItems(rows);
  assert.deepEqual(items.map((i) => i.label), ["Nifty 50", "Nifty Bank", "Nifty Auto"]);
  assert.deepEqual(items[0], { key: "NIFTY", label: "Nifty 50", value: "7", change: 0.25, href: "/indices/NIFTY" });
  assert.deepEqual(tickerItems(undefined), []);

  const code = readCode("../src/carousel/MutualFundCarousel.jsx");
  assert.match(code, /queryFn: fetchMarketIndices/);
  assert.doesNotMatch(code, /fetchStockList|fetchFno|postApi|master-scheme-list/, "stocks or funds are back in the ticker");
});

test("I7: the ticker is on the two home pages only, never in a transaction", () => {
  for (const p of ["/", "/user/mutual_fund", "/user/mutual_fund/explore", "/user/mutual_fund/explore/"]) {
    assert.equal(showsTicker(p), true, p);
  }
  for (const p of [
    "/mutual_fund/INF000000001", "/mutual_fund/INF000000001/123/buy", "/mutual_fund/INF000000001/sip",
    "/mutual_fund/redeem", "/mutual_fund/switch", "/user/order/mutual-funds", "/user/mutual_fund/orders",
    "/profile", "/profile/basic", "/user/stocks/explore", "/baskets", "/invest/1", "/kyc",
  ]) {
    assert.equal(showsTicker(p), false, p);
  }
  // The guard sits in the component, so both mounts (OldHeader, App on mobile) obey it, and
  // nothing is fetched off the home pages.
  const code = readCode("../src/carousel/MutualFundCarousel.jsx");
  assert.match(code, /if \(!visible \|\| !items\.length\) return null;/);
  assert.match(code, /enabled: visible/);
});

test("I11: top nav order is Mutual Funds, Stocks & ETFs, Wealth & Protect, Markets & Insights", () => {
  const header = readCode("../src/components/OldHeader.jsx");
  const desktop = ["<MutualFundsMenu", "<StocksMenu", "<WealthProtectMenu", "<MoreMenu"].map((m) => header.indexOf(m));
  assert.ok(desktop.every((i) => i > 0), "a desktop menu is missing");
  assert.deepEqual([...desktop].sort((a, b) => a - b), desktop, "desktop menus are out of order");
  const mobile = ["<span>Mutual Funds</span>", "<span>Stocks &amp; ETFs</span>", "<span>Wealth &amp; Protect</span>", "<span>Markets &amp; Insights</span>"]
    .map((l) => header.indexOf(l));
  assert.ok(mobile.every((i) => i > 0), "a mobile menu is missing");
  assert.deepEqual([...mobile].sort((a, b) => a - b), mobile, "mobile menus are out of order");
  assert.doesNotMatch(header, /F&O|F&amp;O|fnoOpen/);
});

test("I11: Stocks & ETFs has the mock-up's columns and no F&O", () => {
  const src = readCode("../src/components/hovercomp/StocksMenu.jsx");
  assert.match(src, /Stocks &amp; ETFs/);
  assert.doesNotMatch(src, /F&O|F&amp;O|Futures|Options|future/i);
  for (const h of ["Markets &amp; Discovery", "Demat &amp; Investor Tools"]) assert.ok(src.includes(h), h);
});

test("I11: Markets & Insights appears once, with the mock-up's four columns", () => {
  const src = readCode("../src/components/hovercomp/MoreMenu.jsx");
  const headings = [...src.matchAll(/<h3[^>]*>\s*([^<]+?)\s*<\/h3>/g)].map((m) => m[1]);
  assert.deepEqual(headings, ["Analysis Tools", "Market Pulse", "Academy &amp; Blogs", "Investor Support"]);
  // No FD, NPS, loan or insurance product in this menu — they live under Wealth & Protect.
  assert.doesNotMatch(src, /fd-calculator|nps|insurance|loan/i);
});

test("I11: Wealth & Protect has FDs/Bonds/SGB, NPS, Insurance and Credit, all behind real pages", () => {
  assert.deepEqual(WEALTH_PROTECT.map((c) => c.title), ["Fixed Income", "Retirement & NPS", "Insurance", "Credit Solutions"]);
  const titles = WEALTH_PROTECT.flatMap((c) => c.items.map((i) => i.title)).join(" | ");
  for (const word of ["Fixed Deposits", "Bonds", "SGB", "NPS", "Term Life", "Health", "Loan Against Mutual Funds"]) {
    assert.ok(titles.includes(word), word);
  }
  // Every product opens its own row on the landing page (or an existing calculator), and the
  // menu never promises a rate it cannot back.
  const app = readCode("../src/App.jsx");
  const calcs = readCode("../src/utils/CalculatorRoutes.jsx");
  assert.match(app, /path="\/wealth-protect" element=\{<WealthProtect \/>\}/);
  assert.match(readCode("../src/pages/WealthProtect.jsx"), /id=\{item\.id\}/);
  const paths = WEALTH_PROTECT.flatMap((c) => c.items.map(wealthProtectPath));
  assert.equal(new Set(paths).size, paths.length, "two items open the same place");
  for (const p of paths) {
    if (p.startsWith("/calculator/")) assert.ok(calcs.includes(`path: "${p.slice(12)}"`), p);
    else assert.match(p, /^\/wealth-protect#[a-z-]+$/);
  }
  assert.doesNotMatch(JSON.stringify(WEALTH_PROTECT), /\d+(\.\d+)?\s*%/, "a yield claim crept in");
});

test("report p.9/p.14: the menu names the Wealthcrop Asset Navigator, never the old Planner label", () => {
  const src = readCode("../src/components/hovercomp/MoreMenu.jsx");
  assert.match(src, /title="Wealthcrop Asset Navigator"/);
  assert.doesNotMatch(src, /Asset Allocation Planner/);
});

test("N12: the Stocks menu's overlap item opens the existing stock overlap check", () => {
  const src = readCode("../src/components/hovercomp/StocksMenu.jsx");
  assert.match(src, /title="Stock Overlap View"[\s\S]{0,160}navigate\("\/user\/mutual_fund\/external\?overlap=1"\)/);
  assert.match(readCode("../src/pages/mutual_fund/ExternalMF.jsx"), /params\.get\("overlap"\) === "1"/);
});
