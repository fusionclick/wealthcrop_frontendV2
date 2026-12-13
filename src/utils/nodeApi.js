import { fundValue, fundPortfolioValue } from "./portfolioAnalytics.js";
import { SETTLED } from "./xirr.js";

/** Build Node BSE proxy URLs — production: same-origin HTTPS `/api/bse` (nginx → Node). */
export const nodeUrl = (path = "") => {
  // ponytail: never fall back to Laravel /api/internal on wealthcrop.co.in — that is SPA territory
  const base = (import.meta.env.VITE_NODE_URL || "/api/bse").replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
};

export const laravelUrl = (path = "") => {
  const base = (import.meta.env.VITE_URL || "").replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${base}${suffix}`;
};

export const apiErrorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  const data = error?.response?.data || error || {};
  const reason = data.reason || error?.reason;
  if (reason === "no_bearer_token" || reason === "token_rejected") {
    return "Your login session is no longer valid. Please sign in again.";
  }
  if (reason === "upstream_unreachable") {
    return "We could not verify your login right now. Please try again.";
  }
  return hideExchangeName(String(data.message || data.error || error?.message || fallback));
};

// ponytail: I44 safety net — a server message nobody reworded at its source still never names
// the exchange on screen. Word-level swap only ("The BSE …" would read "The the exchange …"),
// so the real fix stays rewording the message where the server writes it.
export const hideExchangeName = (text) =>
  typeof text === "string"
    ? text.replace(/\bBSE StAR MF\b|\bBSE StarMF\b|\b(?:BSE|NSE)\b/g, "the exchange").replace(/^the exchange/, "The exchange")
    : text;

export const MF_EXPLORE_PATH = "/user/mutual_fund/explore";

// ponytail: React Router ka dynamic segment khali string se match nahi karta — ek bhi
// khali segment poora URL catch-all 404 par gira deta hai. Portfolio rows par aksar sirf
// BSE code hota hai (BSE order_list ISIN bhejta hi nahi), is liye jo value mojood hai
// wahi bhej do: backend `/scheme-details` aur `/master-scheme-list` dono ek hi value ko
// ISIN ya BSE code, jo bhi mile, us par match karte hain.
//
// Audit #1 — "Scheme Code kahin nahi, har jagah ISIN": the address bar carries the ISIN
// alone. The fund page and /sip resolve the BSE code from it, and the old /:isin/:code links
// (bookmarks, notifications) still route. A code-only row still opens; the fund page swaps
// that URL to the ISIN as soon as it knows it.
//
// But BSE files a scheme's IDCW payout and reinvestment options under ONE ISIN (1,416 such
// ISINs in the live master), so the ISIN alone cannot always say which one was clicked. Every
// link built here therefore remembers the exact code for that ISIN, for this browser session,
// and the fund page reads it back (fundCodeFor) when neither the URL nor router state has it.
const CODE_KEY = "wc_fund_code:";

export const fundCodeFor = (isin) => {
  try {
    return sessionStorage.getItem(CODE_KEY + isin) || undefined;
  } catch {
    return undefined;
  }
};

export const fundPath = (isin, code) => {
  const key = isin || code;
  if (!key) return MF_EXPLORE_PATH;
  try {
    if (isin && code) sessionStorage.setItem(CODE_KEY + isin, code);
  } catch {
    /* no storage (tests, private mode): the page resolves from the ISIN */
  }
  return `/mutual_fund/${encodeURIComponent(key)}`;
};

export const MF_WATCHLIST_KEY = "wealthcrop_mf_watchlist";

export const loadMfWatchlist = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(MF_WATCHLIST_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
};

export const isMfSaved = (isin, code) =>
  loadMfWatchlist().some((f) => f.isin === isin && String(f.code) === String(code));

export const toggleMfWatchlist = (item) => {
  const list = loadMfWatchlist();
  const idx = list.findIndex((f) => f.isin === item.isin && String(f.code) === String(item.code));
  const next = idx >= 0 ? list.filter((_, i) => i !== idx) : [...list, item];
  localStorage.setItem(MF_WATCHLIST_KEY, JSON.stringify(next));
  // QA I36 — the same change on the server's copy, so it reaches the investor's other devices.
  import("./mfWatchlistSync.js").then((m) => m.syncHeart(item, idx < 0)).catch(() => {});
  return idx < 0;
};

export const holdingMatchesScheme = (h, { isin, code, schemeBse }) => {
  const codes = [code, schemeBse].filter(Boolean).map(String);
  const hCodes = [h.scheme_bse_code, h.scheme_code, h.scheme].filter(Boolean).map(String);
  if (codes.some((c) => hCodes.includes(c))) return true;
  if (isin && [h.isin, h.scheme_isin].some((v) => v && String(v) === String(isin))) return true;
  return false;
};

// Audit #1 — the one fund URL that still carries the BSE code: the Invest page reads its scheme
// only from the URL (no router state), and an ISIN shared by an IDCW payout and reinvestment
// option would let it buy the wrong one. Explore's cards no longer come here — they open the
// fund page's own Invest Now, which has the exact code.
export const fundBuyPath = (isin, code) => {
  const key = isin || code;
  if (!key) return MF_EXPLORE_PATH;
  return `/mutual_fund/${encodeURIComponent(key)}/${encodeURIComponent(code || key)}/buy`;
};

// Same rules as /buy: the scheme lives in the URL so a refresh or a shared link still
// knows which fund the SIP is for. With neither identifier there is no SIP to set up.
export const fundSipPath = (isin, code) =>
  isin || code ? `${fundPath(isin, code)}/sip` : MF_EXPLORE_PATH;

const RISK_RANK = { conservative: 1, moderate: 2, aggressive: 3 };
const FUND_RISK_RANK = (fundRisk) => {
  // An unrated scheme arrives as null, which a default parameter does not catch.
  const r = String(fundRisk || "").toLowerCase();
  if (r.includes("low") || r.includes("conservative")) return 1;
  if (r.includes("moderate") || r.includes("medium")) return 2;
  return 3;
};

/** Map fund category/subType to investor risk profile suitability */
export const isFundSuitable = (investorProfile, fundRisk, fundCategory = "") => {
  const profile = (investorProfile || "Moderate").toLowerCase();
  const cat = (fundCategory || fundRisk || "").toLowerCase();
  const investorRank = RISK_RANK[profile.includes("conserv") ? "conservative" : profile.includes("aggr") ? "aggressive" : "moderate"] || 2;

  if (cat.includes("small cap") || cat.includes("sector") || cat.includes("thematic")) {
    return investorRank >= 3;
  }
  if (cat.includes("mid cap") || cat.includes("elss")) {
    return investorRank >= 2;
  }
  if (cat.includes("debt") || cat.includes("liquid") || cat.includes("overnight")) {
    return true;
  }
  return investorRank >= FUND_RISK_RANK(fundRisk);
};

/** Pre-order checks shared across invest / SIP / redeem / switch flows */
export const validateInvestorReady = (investorData, minAmount = 0, amount = 0, fundMeta = null) => {
  const kyc = investorData?.kyc;
  if (!kyc?.ucc_code) {
    return "KYC not complete. Please finish your KYC before investing.";
  }
  if (kyc.kyc_status && !["verified", "approved", "complete"].includes(String(kyc.kyc_status).toLowerCase())) {
    return "KYC verification pending. Please complete verification first.";
  }
  // Client 2026-12-09 — no risk profile is a self-selected order now, not a block (Node gateOrder).
  const risk = investorData?.riskProfile || investorData?.risk_profile;
  if (fundMeta && !isFundSuitable(risk?.profile, fundMeta.risk, fundMeta.category || fundMeta.subType)) {
    return `This fund may not match your ${risk?.profile || "current"} risk profile. Choose a suitable fund or update your risk profile.`;
  }
  if (minAmount > 0 && Number(amount) < minAmount) {
    return `Minimum investment is ₹${minAmount}`;
  }
  return null;
};

/**
 * Absolute return on the portfolio: total gain over total invested.
 *
 * This used to be exported as `calcXirr` and printed under an "XIRR" label, which it never
 * was — it has no dates in it, so it cannot tell a gain made in six months from the same
 * gain made in six years. The real thing lives in utils/xirr.js and runs off the order
 * history. This kept its arithmetic and lost the wrong name.
 */
export const calcAbsoluteReturn = (funds = []) => {
  const invested = funds.reduce((a, f) => a + (Number(f.inv_amo) || 0), 0);
  const value = fundPortfolioValue(funds);
  if (value == null) return null;
  if (!invested) return "0.00";
  return (((value - invested) / invested) * 100).toFixed(2);
};

/** Read the documented BSE `data.lists` response, with old shapes as fallbacks. */
export const xspItems = (response) => {
  const items =
    response?.data?.lists ||
    response?.data?.items ||
    response?.response?.data?.lists ||
    response?.response?.data?.items ||
    response?.lists ||
    response?.items ||
    [];
  return Array.isArray(items) ? items : [];
};

/** Map getAllXsp BSE response items to frontend SIP card shape */
export const mapXspToSip = (item, idx = 0) => ({
  id: item.reg_no || item.id || idx + 1,
  reg_no: item.reg_no || item.id,
  // Audit #1 — a missing name falls back to the ISIN, never to the BSE code.
  schemeName: item.src_scheme_name || item.scheme_name || item.scheme_isin || item.isin || "Unnamed scheme",
  // BSE's own scheme code for the SIP's source scheme. order_list carries no reg_no, so
  // this is what ties a SIP to its instalments when working out that SIP's XIRR.
  schemeCode: item.src_scheme || item.scheme_code || item.scheme || "",
  // Carried so a SIP can be paired with its holding in the portfolio. BSE spells the same
  // scheme with more than one code across endpoints; the ISIN is the stable half.
  schemeIsin: item.scheme_isin || item.isin || "",
  folio: item.folio_num || item.folio || "",
  // Only when BSE actually valued the holding. currentValue below falls back to what was
  // paid in, which is fine for a progress bar and fatal for a return calculation — it
  // would read as a flat 0% rather than as "not known".
  //
  // This is BSE's figure ON THE REGISTRATION, which is not always the portfolio's figure
  // for the same folio — the SIP card prefers the live-priced holding and keeps this as a
  // fallback. See SIPs.jsx.
  marketValue: Number(item.current_value) || null,
  category: item.scheme_category || "Mutual Fund",
  sipAmount: Number(item.amount || 0),
  frequency: item.freq === "m" ? "Monthly" : item.freq === "q" ? "Quarterly" : item.freq === "w" ? "Weekly" : "Monthly",
  sipDay: item.txn_date || 1,
  nextInstallment: item.next_due_date || item.next_schedule_at || item.next_installment_date || "—",
  startDate: item.start_date || "—",
  investedSoFar: Number(item.total_amt_paid || item.invested_amount || 0),
  currentValue: Number(item.current_value || item.total_amt_paid || item.invested_amount || 0),
  // Audit #22 — BSE's own word or nothing. The "Active" fallback put "Mandate: Active" on
  // every SIP card, mandate or not; the card now falls back to the investor's real mandate.
  mandateStatus: item.mandate_status || null,
  mandateId: item.exch_mandate_id || null,
  status: (item.status || "ACTIVE").toUpperCase(),
  // A registered top-up raises the instalment on a schedule of its own. It was never read
  // off the registration, so a successful top-up left no trace anywhere on the card and
  // the investor had no way to tell whether it had taken.
  topupAmount: Number(item.topup_amount || item.topup_amt || 0) || null,
  topupFrequency:
    item.topup_freq === "y" ? "Yearly" : item.topup_freq === "h" ? "Half-yearly" : item.topup_freq === "q" ? "Quarterly" : null,
});

/** Map BSE allotted orders to portfolio holdings */
export const mapBseOrderToHolding = (item) => ({
  scheme_name: item.scheme_name || item.scheme || "Fund",
  scheme_bse_code: item.scheme || item.scheme_bse_code,
  inv_amo: Number(item.amount || item.inv_amo || 0),
  ret_percentage: Number(item.ret_percentage || 0),
  folio: item.folio || "",
  scheme_category: item.scheme_category || "Other",
  units: Number(item.units || 0),
  nav: Number(item.nav || 0),
  status: item.status || "ALLOTTED",
});

/** Map Laravel bse order row to portfolio fund card */
export const mapOrderToFund = (order) => ({
  scheme_name: order.scheme_name,
  inv_amo: order.inv_amo,
  ret_percentage: order.ret_percentage,
  scheme_category: order.scheme_category || order.category || "Other",
  sip_status: order.order_type === "sip" ? "ACTIVE" : null,
  scheme_bse_code: order.scheme_bse_code,
  folio: order.folio,
  status: order.status || "pending",
  created_at: order.created_at,
});

/**
 * Merge Laravel orders + BSE holdings into one row per scheme.
 *
 * The two arguments describe the SAME money from two places — BSE's own order book, and
 * Laravel's mirror of it. So rows are summed WITHIN a source and chosen BETWEEN sources;
 * adding the two together would double every position.
 *
 * This used to keep whichever single row carried the largest `inv_amo`. With three
 * purchases into one fund (₹10k, ₹12k, ₹4k) it reported ₹12k invested instead of the
 * total, and quietly threw away the other two rows' units and folio.
 */
export const mergePortfolio = (laravelOrders = [], bseHoldings = []) => {
  const sumBySource = (rows) => {
    const acc = new Map();
    for (const f of rows) {
      const key = String(f?.scheme_bse_code || f?.scheme_name || "").trim().toUpperCase();
      if (!key) continue;
      const prev = acc.get(key);
      if (!prev) {
        acc.set(key, { ...f, inv_amo: Number(f.inv_amo) || 0, units: Number(f.units) || 0 });
        continue;
      }
      prev.inv_amo += Number(f.inv_amo) || 0;
      prev.units += Number(f.units) || 0;
      const previousValue = fundValue(prev);
      const nextValue = fundValue(f);
      prev.current_value = previousValue == null || nextValue == null ? null : previousValue + nextValue;
      // Prefer a folio over an empty one — Redeem and Switch both refuse without it.
      if (!prev.folio && f.folio) prev.folio = f.folio;
      if (Number(f.nav) > 0) prev.nav = Number(f.nav);
    }
    return acc;
  };

  // Client 2026-12-09 — /bse/get-order sends every order, pending and rejected too. Only a settled
  // one (xirr.js SETTLED, the same word list XIRR and getClientPortfolio's HELD set use) owns units;
  // the rest showed up as holdings with no valuation and blanked every total on the page.
  const fromLaravel = sumBySource(laravelOrders.filter((o) => SETTLED.test(String(o?.status || ""))));
  const fromBse = sumBySource(bseHoldings);

  // BSE is the book of record; Laravel only fills in a scheme BSE did not return at all.
  const out = new Map(fromLaravel);
  for (const [key, row] of fromBse) out.set(key, { ...out.get(key), ...row });
  return Array.from(out.values());
};

/**
 * External holdings ke totals. `navOf(row)` NAV deta hai (socket map se) — jis row ki
 * Missing NAV leaves valuation unknown. `priced` counts holdings with usable NAV.
 */
export const navLooksPlausible = (invested, units, nav) => {
  const inv = Number(invested);
  const u = Number(units);
  const n = Number(nav);
  if (!(u > 0) || !(n > 0) || !Number.isFinite(n)) return false;
  if (!(inv > 0)) return true; // invested na ho to cost-check skip
  const avg = inv / u;
  // ponytail: avg cost se 5× door NAV = galat scheme/stale NAV (jaise 10 units @ ₹11 vs ₹10k invested)
  return n <= avg * 5 && n >= avg / 5;
};

/**
 * ─── CAS import (ticket 16) ──────────────────────────────────────────────────────────────
 *
 * The backend reads the CAMS/KFintech PDF and hands back holdings; these two turn them into
 * rows this page can save. Deliberately here and not in the component: a wrong key or a
 * wrong default quietly double-counts someone's money, so it has to be testable.
 *
 * ISIN + folio is the identity, not the name. The same fund held in two folios is two
 * holdings; the same fund spelled two ways across a statement and a hand-typed row is one.
 */
export const casRowKey = (h = {}) =>
  `${String(h.scheme_isin || h.scheme_name || "").toUpperCase().trim()}|${String(h.folio || "").replace(/\s+/g, "")}`;

export const markCasDuplicates = (holdings = [], existing = []) => {
  const seen = new Set(existing.map(casRowKey));
  return holdings.map((h) => ({
    ...h,
    key: casRowKey(h),
    // Already in the portfolio — offered unticked, because importing it again is how one
    // fund becomes two lines and the totals stop matching the statement.
    duplicate: seen.has(casRowKey(h)),
    // A statement that opens mid-holding does not say what was paid, so the field is left
    // EMPTY and the investor supplies it.
    //
    // It used to be pre-filled with the market value, reasoned as a neutral stand-in that
    // makes P&L read zero. It is not neutral: it states that ₹77,000 was invested in a
    // holding whose statement says no such thing, and anyone who misses the warning saves
    // that as their cost basis. The visible purchases (₹20,000 here) are no better as a
    // default — they would claim a 285% gain. Neither number is known, so neither is shown
    // as an answer; `visible_cost` is offered separately as something to accept.
    invested_amount: h.invested_amount ?? "",
    cost_from_statement: h.invested_amount != null,
    visible_cost: h.visible_cost ?? null,
    opening_units: Number(h.opening_units) || 0,
    // `nav` is the statement's own figure, so the imported value matches the document.
    // Today's published price rides alongside it — shown, never substituted.
    current_nav: h.current_nav ?? null,
    nav_source: h.nav_source || "statement",
  }));
};

/**
 * Did the catalogue resolve this ISIN to a fund the statement calls something else?
 *
 * Compared on the significant words, not the whole string: an RTA writes
 * "HDFC777-HDFC Flexi Cap Fund - Growth" where the catalogue says "HDFC Flexi Cap Fund",
 * and those are the same fund. "HDFC Liquid Fund" against "HDFC Mid Cap Fund" is not — and
 * that is the case worth showing, because it means either the statement carries the wrong
 * ISIN or the investor is about to track a fund they do not own.
 */
const SCHEME_NOISE = /\b(fund|plan|option|growth|direct|regular|idcw|payout|reinvestment|scheme|the|of|and)\b/gi;

const significantWords = (name) =>
  new Set(
    String(name || "")
      // RTAs prefix their own scheme code: "HDFC777-HDFC Flexi Cap Fund".
      .replace(/^[A-Z0-9]+-/i, "")
      .replace(SCHEME_NOISE, " ")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2)
  );

export const nameDiffers = (row = {}) => {
  if (!row.matched_name || !row.scheme_name) return false;
  const statement = significantWords(row.scheme_name);
  const matched = significantWords(row.matched_name);
  if (!statement.size || !matched.size) return false;
  // Compared against the matched words RUN TOGETHER, not word by word. Whether a fund
  // house writes "Flexi Cap" or "FLEXICAP", "Mid Cap" or "MIDCAP", "Large and Midcap" or
  // "Large & Mid Cap" is a typesetting choice that changes with the source — BSE's master
  // and an RTA's statement disagree on it constantly. Word-by-word made every one of those
  // pairs look like two different funds, so a correctly matched holding arrived carrying a
  // "statement calls this something else" warning AND unticked, which reads as the
  // catalogue not having the fund at all.
  //
  // The case this exists for still fires: "HDFC Liquid" against "HDFC Mid Cap" has no
  // "liquid" anywhere in "hdfcmidcap".
  const blob = [...matched].join("");
  for (const w of statement) if (!blob.includes(w)) return true;
  return false;
};

/** Exactly the body the "Add Fund" form posts, so an imported row and a typed one match. */
export const casHoldingPayload = (row = {}) => ({
  // The catalogue's spelling when it matched — that is the name the NAV socket and the
  // fund page use; the RTA's abbreviation only has to be good enough to find it.
  scheme_name: row.matched_name || row.scheme_name || "",
  scheme_isin: row.scheme_isin || "",
  scheme_bse_code: row.scheme_bse_code || "",
  scheme_category: row.scheme_category || "",
  nav: Number(row.nav) > 0 ? Number(row.nav) : null,
  nav_source: row.nav_source || "statement",
  nav_date: row.nav_date || null,
  units: Number(row.units),
  invested_amount: Number(row.invested_amount) || 0,
  folio: row.folio || "",
  source: row.source || "CAS",
  purchased_at: row.purchased_at || null,
});

export const externalTotals = (rows = [], navOf = () => null) => {
  let invested = 0;
  let current = 0;
  let priced = 0;
  rows.forEach((r) => {
    const inv = Number(r.invested_amount) || 0;
    const units = Number(r.units) || 0;
    const nav = Number(navOf(r));
    const ok = navLooksPlausible(inv, units, nav);
    const value = ok ? units * nav : null;
    invested += inv;
    current += value ?? 0;
    if (value != null) priced += 1;
  });
  if (priced < rows.length) current = null;
  const pnl = current == null ? null : current - invested;
  return { invested, current, pnl, pnlPct: pnl == null ? null : invested ? (pnl / invested) * 100 : 0, priced };
};

/** Amount ko supplied current/purchase NAV se 4-decimal units mein badlo. */
export const unitsFor = (amount, nav) => {
  const a = Number(amount);
  const n = Number(nav);
  return a > 0 && n > 0 ? Number((a / n).toFixed(4)) : null;
};

/** Latest published NAV on or before a YYYY-MM-DD purchase date. */
export const navForDate = (series = [], date = "") => {
  const end = Date.parse(`${date}T23:59:59Z`) / 1000;
  if (!date || !Number.isFinite(end)) return null;

  let match = null;
  series.forEach((point) => {
    const timestamp = Number(point.timestamp);
    const nav = Number(point.nav);
    if (timestamp <= end && nav > 0 && (!match || timestamp > match.timestamp)) {
      match = { timestamp, nav };
    }
  });
  return match?.nav ?? null;
};

/**
 * Internal (BSE/Laravel orders) aur External (khud add ki hui) holdings ko ek
 * portfolio mein jorrta hai. Ek hi scheme dono taraf ho to wo ek line ban jati
 * hai aur dono badge rakhti hai — yahi "combined" ka matlab hai.
 *
 * `navOf(row)` sirf external rows ke liye chalta hai (socket/stored NAV). Internal
 * rows ki current value BSE ke ret_percentage se banti hai, wahi source of truth hai.
 * ponytail: match scheme code par hota hai, name par nahi — do AMC ke same naam
 * wale plans warna galat jurr jate. Jis row par code na ho wo apni line rakhti hai.
 */
export const combinePortfolio = (internal = [], external = [], navOf = () => null) => {
  const map = new Map();
  const sumValues = (a, b) => a == null || b == null ? null : a + b;
  // Merged row dono splits mein poora gin liya jaye to Internal + External kabhi total
  // ke barabar nahi hote. Is liye har side ka hissa yahan alag jama hota hai.
  const tally = {
    internal: { invested: 0, current: 0, count: 0 },
    external: { invested: 0, current: 0, count: 0 },
  };

  // Ek side ke kai holdings (do folio, do orders) us side ki ek hi entry banti hain,
  // taake row khulne par sirf "Internal itna, External itna" dikhe.
  const mergeParts = (list) => {
    const m = new Map();
    list.forEach((p) => {
      const prev = m.get(p.source);
      if (!prev) return m.set(p.source, p);
      m.set(p.source, {
        source: p.source,
        invested: prev.invested + p.invested,
        current: sumValues(prev.current, p.current),
        units: (prev.units || 0) + (p.units || 0) || null,
        nav: prev.nav ?? p.nav,
        folio: prev.folio || p.folio,
        priced: Boolean(prev.priced && p.priced),
      });
    });
    return [...m.values()];
  };

  const add = (row) => {
    const prev = map.get(row.key);
    if (!prev) return map.set(row.key, row);
    map.set(row.key, {
      ...prev,
      invested: prev.invested + row.invested,
      current: sumValues(prev.current, row.current),
      units: (prev.units || 0) + (row.units || 0) || null,
      nav: prev.nav ?? row.nav,
      // Internal side ISIN nahi bhejta, external bhejta hai — merge par jo mile wo rakho.
      scheme_isin: prev.scheme_isin || row.scheme_isin || "",
      parts: mergeParts([...prev.parts, ...row.parts]),
      priced: prev.priced && row.priced,
    });
  };

  const keyOf = (code, name, fallback) => {
    const c = String(code || "").trim().toUpperCase();
    return c ? `c:${c}` : `n:${String(name || fallback).trim().toUpperCase()}`;
  };

  internal.forEach((f, i) => {
    const invested = Number(f.inv_amo) || 0;
    const pct = Number(f.ret_percentage) || 0;
    const current = f.current_value !== undefined || f.current !== undefined
      ? fundValue(f) : f.ret_percentage != null ? invested + (invested * pct) / 100 : null;
    const units = Number(f.units) || null;
    const nav = Number(f.nav) || null;
    const folio = f.folio || "";
    tally.internal.invested += invested;
    tally.internal.current = sumValues(tally.internal.current, current);
    tally.internal.count += 1;
    add({
      key: keyOf(f.scheme_bse_code, f.scheme_name, `i${i}`),
      name: f.scheme_name || "Fund",
      category: f.scheme_category || f.category || "Other",
      invested,
      current,
      units,
      nav,
      folio,
      scheme_bse_code: f.scheme_bse_code || "",
      // Row par dono identifiers rakho — Invest more ka URL inhi se banta hai.
      scheme_isin: f.scheme_isin || "",
      parts: [{ source: "internal", invested, current, units, nav, folio, priced: current != null }],
      priced: current != null,
    });
  });

  external.forEach((r, i) => {
    const invested = Number(r.invested_amount) || 0;
    const units = Number(r.units) || 0;
    const rawNav = Number(navOf(r));
    // Missing or inconsistent prices leave valuation unknown.
    const ok = navLooksPlausible(invested, units, rawNav);
    const value = ok ? units * rawNav : null;
    const current = value;
    // published NAV display ke liye rakho chahe P&L skip ho
    const nav = Number.isFinite(rawNav) && rawNav > 0 ? rawNav : null;
    const folio = r.folio || "";
    tally.external.invested += invested;
    tally.external.current = sumValues(tally.external.current, current);
    tally.external.count += 1;
    add({
      key: keyOf(r.scheme_bse_code || r.scheme_isin, r.scheme_name, `e${i}`),
      name: r.scheme_name || "Fund",
      category: r.scheme_category || "Other",
      invested,
      current,
      units: units || null,
      nav,
      folio,
      scheme_bse_code: r.scheme_bse_code || "",
      scheme_isin: r.scheme_isin || "",
      parts: [{ source: "external", invested, current, units: units || null, nav, folio, priced: value != null }],
      priced: value != null,
    });
  });

  // `sources` parts se hi banti hai — do jagah sach rakhne ka koi faida nahi.
  const rows = [...map.values()].map((r) => ({ ...r, sources: r.parts.map((p) => p.source) }));
  const withPnl = ({ invested, current, count }) => ({
    invested,
    current,
    pnl: current == null ? null : current - invested,
    pnlPct: current == null ? null : invested ? ((current - invested) / invested) * 100 : 0,
    count,
  });

  // ponytail: merged row nahi — har external part ginna jiska NAV missing/galat hai
  const unpriced = rows.reduce(
    (n, r) => n + r.parts.filter((p) => !p.priced).length,
    0
  );

  return {
    rows,
    totals: withPnl({
      invested: rows.reduce((a, r) => a + r.invested, 0),
      current: rows.reduce((a, r) => sumValues(a, r.current), 0),
      count: rows.length,
    }),
    internal: withPnl(tally.internal),
    external: withPnl(tally.external),
    unpriced,
  };
};


/**
 * QA 3.4 — is this order's status one BSE can still change?
 *
 * Allotted, rejected and cancelled are terminal; everything else (pending, awaiting
 * payment, in process) can still move. Used to decide whether an order list is worth
 * re-reading, and to stop a settled list polling BSE forever for news that cannot come.
 *
 * Unknown/blank counts as NOT final: an order whose status we cannot read is exactly the
 * one worth asking about again.
 */
export const orderIsFinal = (status) => /ALLOT|REJECT|CANCEL|FAIL/.test(String(status || "").toUpperCase());

/**
 * QA 3.7 — the reason an order was refused, read off the right level of the response.
 *
 * `postApiWithToken` returns the AXIOS RESPONSE, so the body is `res.data`. Six call sites
 * read `res.message || res.error`, which is a level too high and therefore always
 * undefined — so every failure fell through to its generic fallback. QA placed a second
 * redemption, got "Redemption failed. Please try again.", and neither they nor we ever saw
 * what BSE actually said. The bug being reported was invisible by construction.
 *
 * Same trap that crashed /user/approvals and the investments page on 28 Sep. There it threw;
 * here it silently swallows the only useful part of the response, which is worse.
 */
export const orderErrorMessage = (res, fallback) => {
  const body = res?.data ?? res;
  return hideExchangeName(
    body?.message ||
    body?.error ||
    // BSE answers per-order, so a single rejected order carries its reason in the item.
    body?.items?.[0]?.remarks ||
    body?.data?.items?.[0]?.remarks ||
    fallback
  );
};

/**
 * A member order reference BSE will accept as unique.
 *
 * Was `Math.floor(100000 + Math.random() * 900000)` in four places — six digits, drawn
 * fresh each time with no memory. `mem_ord_ref_id` has to be unique per member FOREVER, and
 * 900,000 values shared across every order every investor ever places is not that; a
 * collision comes back from BSE as a flat rejection with no hint that the id was the
 * problem. Time-ordered and numeric, because BSE rejects non-numeric refs.
 *
 * The counter is not belt-and-braces: Spread places several orders in one go, inside the
 * same millisecond, so a timestamp plus randomness alone does collide there. The counter
 * makes a burst in this tab unique; the random tail keeps two tabs apart.
 */
let orderRefLastTs = 0;
let orderRefSeq = 0;
export const orderRefId = () => {
  const ts = Date.now();
  // Counting WITHIN the millisecond, not across it: a free-running counter that wraps can
  // repeat inside one tick, which is exactly where a burst lives.
  if (ts === orderRefLastTs) orderRefSeq += 1;
  else {
    orderRefLastTs = ts;
    orderRefSeq = 0;
  }
  const seq = String(orderRefSeq % 10000).padStart(4, "0");
  const rand = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return `${ts}${seq}${rand}`;
};

/**
 * QA 3.7 — what KIND of order a row is.
 *
 * The order tables carried no type column at all, and the amount was headed "Invested" on
 * every row, so a redemption read as money going IN. Both order pages read the type through
 * here, because the two of them disagreeing about whether a row is a buy or a sell would be
 * worse than either of them being plain.
 *
 * Laravel stores `purchase | redeem | sip`; BSE answers `P | R | Purchase | Redemption |
 * Switch`. Both spellings now arrive in one list, since orderHistory merges them.
 */
const SELL_TYPE = /^(r|redeem|redemption|swp|switch-out|sell)$/i;
const SIP_TYPE = /^(sip|xsip|systematic)$/i;
const SWITCH_TYPE = /^(sw|switch|switch-in|stp)$/i;

// QA 3.10 — SWP/STP plans are not listed here up front; each instalment arrives in this list
// as BSE executes it. Naming it is the difference between "my plan paid out" and "who redeemed
// my money?" — both used to render as a bare "Redeem"/"Switch". Matched BEFORE the two above
// and deliberately NOT removed from them, so isSell and the money direction are unchanged.
const SWP_TYPE = /^(swp)$/i;
const STP_TYPE = /^(stp|stp[\s_-]*out)$/i;

export const isSell = (type) => SELL_TYPE.test(String(type || "").trim());

export const orderTypeLabel = (type) => {
  const t = String(type || "").trim();
  if (!t) return "—";
  if (SWP_TYPE.test(t)) return "SWP";
  if (STP_TYPE.test(t)) return "STP";
  if (SELL_TYPE.test(t)) return "Redeem";
  if (SIP_TYPE.test(t)) return "SIP";
  if (SWITCH_TYPE.test(t)) return "Switch";
  if (/^(p|purchase|buy)$/i.test(t)) return "Purchase";
  // An unknown code is shown as it arrived rather than guessed into one of the above. A
  // wrong label here is a lie about which way the money moved.
  return t;
};

export const orderTypeTone = (type) => {
  switch (orderTypeLabel(type)) {
    case "Redeem":
    // A SWP instalment is money leaving, same as a redemption, so it reads the same.
    case "SWP":
      return "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400";
    case "SIP":
      return "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300";
    case "Switch":
    // An STP instalment moves money between funds; it stays invested, so it reads as a switch.
    case "STP":
      return "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300";
    case "Purchase":
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-[var(--text-secondary)]";
  }
};

/**
 * The live BSE status for a stored order row, matched on the BSE order id.
 *
 * The Laravel table records `status: 'pending'` when the order is placed and only the
 * payment callback ever writes to it again, so a stored row goes stale the moment BSE
 * allots or rejects. BSE's own order history is the truth; this overlays it rather than
 * keeping a second copy in sync.
 */
export const withLiveOrderStatus = (rows = [], liveOrders = []) => {
  const live = new Map(liveOrders.filter((o) => o?.id != null).map((o) => [String(o.id), o]));
  return rows.map((r) => {
    const hit = live.get(String(r.bse_order_id ?? ""));
    return hit?.status ? { ...r, status: hit.status, remarks: hit.remarks || r.remarks } : r;
  });
};
