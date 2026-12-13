// Client 2026-10-09 (SEBI advertising code / AMFI MFD Code of Conduct): collections are
// objective SEBI categories. "High Return" and "5 Star Funds" read as promises of
// performance and "Kotak Funds" was a single-AMC shortcut, so all three are gone. Each slug
// is filtered server-side (Backend matchesCategory) — no name search rides along any more.
export const MF_COLLECTIONS = [
  { name: "Gold Funds", slug: "gold_funds" },
  { name: "Large Cap", slug: "large_cap" },
  { name: "Mid Cap", slug: "mid_cap" },
  { name: "Small Cap", slug: "small_cap" },
  { name: "Flexi Cap", slug: "flexi_cap" },
  { name: "Tax Saver (ELSS)", slug: "elss" },
];

// The footer's "Top Fund Categories" adds one the collection rail does not carry.
export const TOP_CATEGORIES = [
  { name: "Large Cap Funds", slug: "large_cap" },
  { name: "Flexi Cap Funds", slug: "flexi_cap" },
  { name: "Mid Cap Funds", slug: "mid_cap" },
  { name: "Small Cap Funds", slug: "small_cap" },
  { name: "Tax Saver (ELSS) Funds", slug: "elss" },
  { name: "Balanced Advantage Funds", slug: "balanced_advantage" },
];

// Client 2026-10-09 — the Mutual Funds menu's Categories panel, after the client's JSON. The
// client marked their copy "example only"; the sub-texts here are SEBI's own category
// definitions rather than marketing lines ("High-Growth Emerging Champions" reads as a
// promise, the same reason "High Return" went). The "Instant Redemption" badge is left off:
// BSE StarMF orders here settle T+1, so the platform cannot honour it. Each slug is a
// server-side group (Backend matchesCategory → SEBI_GROUPS).
export const MF_CATEGORY_MENU = [
  {
    id: "equity_schemes",
    name: "Equity Schemes",
    subtext: "Capital Growth",
    items: [
      { name: "Large Cap Funds", slug: "large_cap", subtext: "Top 100 companies by market value" },
      { name: "Flexi Cap & Multi Cap Funds", slug: "flexi_multi_cap", subtext: "Spread across large, mid and small caps" },
      { name: "Mid & Small Cap Funds", slug: "mid_small_cap", subtext: "Companies ranked 101st onwards by market value" },
      { name: "ELSS (Tax Savers)", slug: "elss", subtext: "Equity with a 3-year lock-in", badge: "Sec 80C" },
    ],
  },
  {
    id: "debt_liquid_schemes",
    name: "Debt & Liquid Schemes",
    subtext: "Stability & Cash Management",
    items: [
      { name: "Liquid & Overnight Funds", slug: "liquid_overnight", subtext: "Money-market paper up to 91 days" },
      { name: "Ultra Short & Low Duration", slug: "ultra_short_low", subtext: "Portfolio duration of 3 to 12 months" },
      { name: "Corporate Bond & Gilt Funds", slug: "corporate_bond_gilt", subtext: "Highest-rated corporate bonds or government securities" },
    ],
  },
  {
    id: "hybrid_lifecycle_schemes",
    name: "Hybrid & Life-Cycle Schemes",
    subtext: "Balanced Asset Mix",
    items: [
      { name: "Balanced Advantage (BAFs)", slug: "balanced_advantage", subtext: "Equity–debt mix adjusted dynamically" },
      { name: "Multi-Asset Allocation Funds", slug: "multi_asset", subtext: "At least three asset classes, 10% each" },
      { name: "Aggressive & Conservative Hybrid", slug: "hybrid_aggressive_conservative", subtext: "Equity-heavy or debt-heavy mix" },
      { name: "Target-Date Life Cycle Funds", slug: "target_date", subtext: "Glide path towards a set maturity year", badge: "Target Date" },
    ],
  },
  {
    id: "passive_index_schemes",
    name: "Passive & Index Schemes",
    subtext: "Low Cost & Transparent",
    items: [
      { name: "Benchmark Index Funds", slug: "index_funds", subtext: "Track an index such as Nifty 50 or Sensex" },
      { name: "Target Maturity Debt Index Funds", slug: "target_maturity", subtext: "Passive debt held to a defined maturity" },
    ],
  },
];

/** The label a collection slug is shown under, wherever it came from. */
export function collectionLabel(slug = "") {
  const all = [...MF_COLLECTIONS, ...TOP_CATEGORIES, ...MF_CATEGORY_MENU.flatMap((g) => g.items)];
  return all.find((c) => c.slug === slug)?.name || slug.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export const COLLECTIONS_NOTE ="Collections represent standardized SEBI fund categorization for self-directed evaluation.";

// [label, the `amc` term the catalogue matches — word-bounded, against the AMC name or the
// brand every scheme name starts with].
// H17 — the client's footer mockup (footer-reffered), in its order. Every term was checked
// against the live catalogue on 2026-12-08.
// ponytail: the mockup's 3one4 Capital, IDBI (merged into LIC MF) and Zerodha are left out —
// the catalogue has no schemes for them, so their links would open an empty list. Add them
// back when `amc=<term>` returns rows.
export const TOP_AMCS = [
  ["360 ONE Mutual Fund", "360 ONE"],
  ["Aditya Birla Sun Life Mutual Fund", "Aditya Birla Sun Life"],
  ["Axis Mutual Fund", "Axis"],
  ["Bandhan Mutual Fund", "Bandhan"],
  ["Bank of India Mutual Fund", "Bank of India"],
  ["Baroda BNP Paribas Mutual Fund", "Baroda BNP Paribas"],
  ["Canara Robeco Mutual Fund", "Canara Robeco"],
  ["DSP Mutual Fund", "DSP"],
  ["Edelweiss Mutual Fund", "Edelweiss"],
  ["Franklin Templeton Mutual Fund", "Franklin"],
  ["Groww Mutual Fund", "Groww"],
  ["HDFC Mutual Fund", "HDFC"],
  ["Helios Mutual Fund", "Helios"],
  ["HSBC Mutual Fund", "HSBC"],
  ["ICICI Prudential Mutual Fund", "ICICI Prudential"],
  ["Invesco Mutual Fund", "Invesco"],
  ["ITI Mutual Fund", "ITI"],
  ["JM Financial Mutual Fund", "JM"],
  ["Kotak Mahindra Mutual Fund", "Kotak"],
  ["LIC Mutual Fund", "LIC"],
  ["Mahindra Manulife Mutual Fund", "Mahindra Manulife"],
  ["Mirae Asset Mutual Fund", "Mirae Asset"],
  ["Motilal Oswal Mutual Fund", "Motilal Oswal"],
  ["Navi Mutual Fund", "Navi"],
  ["Nippon India Mutual Fund", "Nippon India"],
  ["NJ Mutual Fund", "NJ"],
  ["Old Bridge Mutual Fund", "Old Bridge"],
  ["PGIM India Mutual Fund", "PGIM India"],
  ["Parag Parikh (PPFAS) Mutual Fund", "Parag Parikh"],
  ["Quant Mutual Fund", "Quant"],
  ["Quantum Mutual Fund", "Quantum"],
  ["SAMCO Mutual Fund", "Samco"],
  ["SBI Mutual Fund", "SBI"],
  ["Shriram Mutual Fund", "Shriram"],
  ["Sundaram Mutual Fund", "Sundaram"],
  ["Tata Mutual Fund", "Tata"],
  ["Taurus Mutual Fund", "Taurus"],
  ["TRUST Mutual Fund", "Trust"],
  ["Union Mutual Fund", "Union"],
  ["UTI Mutual Fund", "UTI"],
  ["WhiteOak Capital Mutual Fund", "WhiteOak Capital"],
];

// The client's link shape (?category=equity&sub_category=flexi_cap) → our collection slug.
const SUB_TO_SLUG = { gold: "gold_funds", elss: "elss" };

export function collectionSlug(raw = "") {
  const slug = String(raw).trim().toLowerCase().replace(/-/g, "_");
  return SUB_TO_SLUG[slug] || slug;
}

export const exploreUrl = ({ collection = "", amc = "" } = {}) => {
  const q = new URLSearchParams();
  if (collection) q.set("collection", collection);
  if (amc) q.set("amc", amc);
  const s = q.toString();
  return `/user/mutual_fund/explore${s ? `?${s}` : ""}`;
};

// MH2 — curated-row pickers over a catalogue page (master-scheme-list rows).
const expenseOf = (f) => Number(String(f?.expense ?? "").replace(/[^0-9.]/g, "")) || null;

/** Low-Cost Index Funds: passive (index / ETF) schemes with an expense ratio of 0.20% or less. */
export const lowCostPassive = (rows = [], max = 0.2) =>
  rows.filter((f) => {
    const er = expenseOf(f);
    return er != null && er <= max && /index|etf/i.test(`${f.name || ""} ${f.category || ""} ${f.subType || ""}`);
  });

/** Top Consistent Performers: rows already sorted by 3Y return, the best one per category. */
export const bestPerCategory = (rows = []) => {
  const seen = new Set();
  return rows.filter((f) => {
    const cat = f.subType || f.category || "";
    if (!cat || seen.has(cat) || f.returns?.["3Y"] == null) return false;
    seen.add(cat);
    return true;
  });
};
