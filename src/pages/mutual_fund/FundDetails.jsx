import React, { useEffect, useMemo, useState } from "react";
import { FiShare2 } from "react-icons/fi";
import { AiOutlineStar } from "react-icons/ai";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import DonutChart, { sliceColor } from "../../components/DonutChart";
import MFChart from "../../components/chart/MFChart";
import MutualFundInvestPage from "./MutualFundInvestPage";
import Riskometer from "../../components/Riskometer";
import { DIRECT_NOT_OFFERED, isDirectPlan, TxnBadges } from "../../components/FundBadges";
import AddToBasket from "../../components/AddToBasket";
import SmartEvaluation from "../../components/mutual_fund/SmartEvaluation";
import FaqList from "../../components/FaqList";
import { getApi, postApi } from "../../api/api";
import { useQuery } from "@tanstack/react-query";
import FundDetailsPageSkeleton from "../../components/ui/skeleton/main/FundDetailsPageSkeleton";
import { fundCodeFor, fundPath, fundSipPath, isMfSaved, nodeUrl, toggleMfWatchlist } from "../../utils/nodeApi";
import { toastSuccess } from "../../utils/notifyCustom";
import { titleCase, fmtAge, fmtDate, fmtRatio, fmtExitLoad } from "../../utils/schemeName";
import AmcMark from "../../components/AmcMark";

const fmtPct = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : `${Number(v).toFixed(2)}%`);
const inr = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : `₹${Number(v).toLocaleString("en-IN")}`);

// Audit #2 — a minimum says where it came from: BSE's own figure as is, the admin's platform
// floor labelled as the platform's rule, and "N/A" — never an invented 500 / 5,000 — when
// neither exists.
const minText = (amount, source) =>
  amount == null ? "N/A" : `${inr(amount)}${source === "platform" ? " (platform minimum)" : ""}`;

// The windows the backend's rollingReturns() measures, in years.
const ROLLING_WINDOWS = { "1Y": 1, "3Y": 3, "5Y": 5 };
// QA I60 — every section on this page is the same collapsible card: a native <details> (no
// state, no library), the pattern MFDashboard's menu already uses. Open by default.
const Section = ({ title, children }) => (
  <details open className="group bg-[var(--white-10)] border border-[var(--border-color)] shadow-lg rounded-2xl p-4 sm:p-6 min-w-0">
    <summary className="flex items-center justify-between gap-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-lg sm:text-2xl font-semibold text-[var(--text-primary)]">
      {title}
      <span className="text-base transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
    </summary>
    <div className="mt-4 min-w-0">{children}</div>
  </details>
);

// The segmented tab bar inside a section — the client asked for tabs, not nested accordions.
// It wraps instead of scrolling, so nothing clips at 375px.
const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="flex flex-wrap gap-1 p-1 mb-4 rounded-xl bg-[var(--white-5)]">
    {tabs.map((t) => (
      <button
        key={t}
        type="button"
        role="tab"
        aria-selected={value === t}
        onClick={() => onChange(t)}
        className={`flex-1 whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium ${
          value === t ? "bg-emerald-600 text-white" : "text-[var(--text-secondary)] hover:bg-[var(--white-10)]"
        }`}
      >
        {t}
      </button>
    ))}
  </div>
);

// Label / value rows. A row with nothing to say is dropped; long values wrap rather than clip.
const KeyValues = ({ rows, empty }) => {
  const shown = rows.filter(([, v]) => v != null && v !== "" && v !== "—");
  if (!shown.length) return <p className="text-sm text-[var(--text-secondary)]">{empty}</p>;
  return (
    <dl className="divide-y divide-[var(--border-color)] text-sm">
      {shown.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2">
          <dt className="text-[var(--text-secondary)]">{k}</dt>
          <dd className="min-w-0 text-right font-medium text-[var(--text-primary)] break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
};

const FundDetails = () => {
  // Audit #1 — the address bar carries the ISIN alone (/mutual_fund/:isin). The exact BSE code
  // arrives from an old two-segment link, in router state from Explore/Search/Compare, or from
  // the link the investor clicked this session (fundCodeFor); otherwise /scheme-details
  // resolves it from the ISIN — and from `?option=`, because BSE files an IDCW payout and a
  // reinvestment option under one ISIN.
  const { isin, code: codeParam } = useParams();
  const location = useLocation();
  const code = codeParam || location.state?.code || fundCodeFor(isin) || undefined;
  const option = new URLSearchParams(location.search).get("option") || undefined;
  const navigate = useNavigate();
  // The mobile tab bar exists only when signed in (report p.33), so the dock sits on it or on the edge.
  const { token } = useSelector((state) => state.auth);
  const [mode, setMode] = useState("sip");
  const [sipAmt, setSipAmt] = useState(5000);
  const [lumpAmt, setLumpAmt] = useState(10000);
  const [duration, setDuration] = useState(1);
  // QA I62 — the holdings section's asset tab and its Show complete portfolio toggle.
  const [holdingTab, setHoldingTab] = useState("All Assets");
  const [showAllHoldings, setShowAllHoldings] = useState(false);
  const [hoverIndex2, setHoverIndex2] = useState(null);
  const [saved, setSaved] = useState(() => isMfSaved(isin, code));
  // Audit #11 — Explore's "Invest Now" lands here with `buy: true` and opens this page's own
  // Invest modal: the same target the button on this page uses, with the exact scheme.
  const [buyModal, setBuyModal] = useState(() => location.state?.buy === true);
  const [limitTab, setLimitTab] = useState("SIP");
  const [perfTab, setPerfTab] = useState("Live Calculator");
  const [peerTab, setPeerTab] = useState("Trailing Returns");

    const detailsUrl = nodeUrl(import.meta.env.VITE_SCHEME_DETAILS || "/scheme-details");

  const { data: details, isLoading } = useQuery({
    // The option only matters while the code is unknown; keying on it once the code is known
    // would refetch the page the moment the address is tidied.
    queryKey: ["FUND_FULL_DETAILS", isin, code || option],
    queryFn: async () => postApi(detailsUrl, { isin, scheme_code: code, option }),
    // The ISIN alone is enough: the backend resolves the BSE code from it.
    enabled: !!isin,
    staleTime: 1000 * 60 * 2,
    refetchInterval: 1000 * 60 * 5,
    refetchOnWindowFocus: true,
  });

  // QA I57 — the buy dock is fixed to the bottom of the screen; this room under the page (and
  // under the footer after it) is what lets every line scroll clear of it.
  useEffect(() => {
    document.body.style.paddingBottom = "5rem";
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, []);

  // SRS §11 — declared IDCW history. Uploaded by an admin from the AMC's declaration:
  // nothing this platform reads publishes it, and inferring it from NAV drops would
  // report a bad market day as a dividend. Empty is the normal answer for a growth plan.
  const { data: factsheet = null } = useQuery({
    queryKey: ["schemeFactsheet", isin, code],
    queryFn: () => getApi(`${import.meta.env.VITE_URL}/scheme-factsheet?isin=${encodeURIComponent(isin || "")}&code=${encodeURIComponent(code || "")}`),
    select: (res) => res?.data || null,
    enabled: Boolean(isin || code),
    staleTime: 1000 * 60 * 30,
  });

  const { data: dividends = [] } = useQuery({
    queryKey: ["schemeDividends", isin, code],
    queryFn: () =>
      getApi(`${import.meta.env.VITE_URL}/scheme-dividends?isin=${encodeURIComponent(isin || "")}&code=${encodeURIComponent(code || "")}`),
    select: (res) => (Array.isArray(res?.data) ? res.data : []),
    enabled: Boolean(isin || code),
    staleTime: 1000 * 60 * 30,
  });

  const schemeInfo = details?.data?.scheme_info;
  const fundsList = useMemo(() => {
    const base = details?.data?.lists?.[0] || {};
    const extra = details?.data || {};
    const returns = extra.returns || schemeInfo?.returns || base.returns || {};
    const nav = schemeInfo?.current_nav ?? schemeInfo?.nav ?? base.nav;
    return {
      ...base,
      ...schemeInfo,
      nav,
      returns,
      name: schemeInfo?.name || base.name,
      category: schemeInfo?.category || extra.scheme_info?.category || base.category,
      // Audit #2 — no invented 500 / 5,000 / 1,000 when BSE published nothing: null, and the
      // page says N/A (or names the platform's own minimum, which the backend marks).
      minSip: schemeInfo?.minSip ?? base.minSip ?? null,
      minLumpsum: schemeInfo?.minLumpsum ?? base.minLumpsum ?? null,
      minRedeem: schemeInfo?.minRedeem ?? base.minRedeem ?? null,
      minAdditional: schemeInfo?.minAdditional ?? null,
      minSource: schemeInfo?.minSource || base.minSource || {},
      expense: schemeInfo?.expense ?? base.expense,
      exitLoad: schemeInfo?.exitLoad ?? base.exitLoad,
      risk: schemeInfo?.risk ?? base.risk,
      holdings: extra.holdings || schemeInfo?.holdings || [],
      assetSplit: extra.assetSplit || [],
      sectors: extra.sectors || [],
      // Ticket 5 — the month the AMC disclosed this portfolio for.
      holdingsAsOf: extra.holdingsAsOf || null,
      categoryAvg: extra.categoryAvg || {},
      rank: extra.rank || {},
      // A rank means nothing without the size of the field it was drawn from — and that is
      // rankedOf, per period, not the size of the category: for the first hour after a
      // backend restart most of the category has no trailing return yet.
      categoryPeers: extra.categoryPeers ?? null,
      rankedOf: extra.rankedOf || {},
      categoryLabel: extra.categoryLabel || null,
      // QA I64 — the category's best 3Y peers and the benchmark's own trailing returns.
      topPeers: extra.topPeers || [],
      selfRisk: extra.selfRisk || null,
      benchmarkReturns: extra.benchmarkReturns || null,
      advancedRatios: schemeInfo?.advancedRatios || extra.advancedRatios,
      // Everything BSE does not publish, filled in by the backend's enrichment layer, plus
      // the per-transaction rulebook BSE DOES publish (lumpsum[] / systematic[]).
      transactions: extra.transactions || schemeInfo?.transactions || null,
      periodReturns: extra.periodReturns || null,
      rolling: extra.rollingReturns || null,
      riskMetrics: extra.riskMetrics || null,
      fundManagers: schemeInfo?.fundManagers || [],
      objective: schemeInfo?.objective || null,
      // Audit #5 — only a SID / KIM / SAI page; the backend drops any other AMC link.
      documentsUrl: schemeInfo?.documentsUrl || null,
      inceptionDate: schemeInfo?.inceptionDate || null,
      ageYears: schemeInfo?.ageYears ?? null,
      // Ticket 3 — fund size, already normalised to ₹ crore by the backend.
      aum: schemeInfo?.aum ?? null,
      lockIn: schemeInfo?.lockIn || base.lockIn || null,
      benchmark: schemeInfo?.benchmark || base.benchmark || null,
      payout: schemeInfo?.payout || base.payout || null,
      txn: schemeInfo?.txn || base.txn || null,
    };
  }, [details, schemeInfo]);

  // Audit #1 — an old /:isin/:code link, or a code-only one, is rewritten in place to the
  // ISIN-only address as soon as the scheme is known. The code moves into router state, so
  // the query key — and the page on screen — stay as they are. An IDCW plan's address also
  // names its option, so the link Share copies opens this exact option and not its sibling
  // under the same ISIN.
  const realIsin = schemeInfo?.scheme_isin;
  const realOption = /^IDCW/.test(schemeInfo?.payout || "") ? schemeInfo.payout.toLowerCase().replace(/\s+/g, "-") : "";
  useEffect(() => {
    if (!realIsin) return;
    const canonical = `${fundPath(realIsin, schemeInfo.scheme_bse_code)}${realOption ? `?option=${realOption}` : ""}`;
    if (`${location.pathname}${location.search}` === canonical) return;
    navigate(canonical, { replace: true, state: { ...location.state, code: schemeInfo.scheme_bse_code } });
  }, [realIsin, schemeInfo?.scheme_bse_code]); // eslint-disable-line react-hooks/exhaustive-deps

  // The watchlist is keyed on ISIN + BSE code, and on an ISIN-only address the code is only
  // known once the scheme has loaded.
  const schemeCode = code || schemeInfo?.scheme_bse_code;
  useEffect(() => setSaved(isMfSaved(isin, schemeCode)), [isin, schemeCode]);

  function futureValueSIP(P, annualR, years) {
    const i = annualR / 12;
    const n = years * 12;
    if (i === 0) return P * n;
    return P * (Math.pow(1 + i, n) - 1) / i;
  }

  function futureValueLumpsum(PV, annualR, years) {
    return PV * Math.pow(1 + annualR, years);
  }

  function percentGain(fv, invested) {
    if (invested === 0) return 0;
    return ((fv - invested) / invested) * 100;
  }

  const fund = {
    ...fundsList,
    annualRates: {
      1: (Number(fundsList?.returns?.["1Y"]) || 0) / 100,
      3: (Number(fundsList?.returns?.["3Y"]) || 0) / 100,
      5: (Number(fundsList?.returns?.["5Y"]) || 0) / 100,
    },
    minSip: fundsList?.minSip || 500,
    minLumpsum: fundsList?.minLumpsum || 1000,
    category: fundsList?.category || "",
    holdings: fundsList?.holdings || [],
  };
  const rateForYears = (y) => {
    if (y <= 1) return fund.annualRates[1];
    if (y <= 3) return fund.annualRates[3] || fund.annualRates[1];
    return fund.annualRates[5] || fund.annualRates[3] || fund.annualRates[1];
  };
  const annualR_for_duration = rateForYears(duration);
  // QA I62 — asset-class tabs only when the portfolio holds more than one class.
  const holdingClasses = [...new Set(fund.holdings.map((h) => h.instrument || "Others"))];
  const holdingTabs = holdingClasses.length > 1 ? ["All Assets", ...holdingClasses] : [];
  const holdingTabNow = holdingTabs.includes(holdingTab) ? holdingTab : "All Assets";
  const holdingRows = holdingTabNow === "All Assets" ? fund.holdings : fund.holdings.filter((h) => (h.instrument || "Others") === holdingTabNow);

  const totalSIPInvested = sipAmt * 12 * duration;
  const sipFV = Math.round(futureValueSIP(sipAmt, annualR_for_duration, duration));
  const sipGainPct = percentGain(sipFV, totalSIPInvested);

  const lumpResults = [1, 3, 5].map((yr) => {
    const r = fund.annualRates?.[yr] ?? fund.annualRates?.[3] ?? 0;
    const invested = lumpAmt;
    const fv = Math.round(futureValueLumpsum(lumpAmt, r, yr));
    const gainPct = percentGain(fv, invested);
    return { yr, invested, fv, gainPct, r };
  });

  const selectedLumpRate = rateForYears(duration);
  const lumpFV_selected = Math.round(futureValueLumpsum(lumpAmt, selectedLumpRate, duration));
  const lumpGainPct_selected = percentGain(lumpFV_selected, lumpAmt);
  

  const shareFund = async () => {
    const title = fundsList?.name || "WealthCrop fund";
    const url = window.location.href;
    const text = `Check ${title} on WealthCrop`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toastSuccess("Link copied");
    } catch (e) {
      if (e?.name === "AbortError") return;
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank");
    }
  };

  const toggleSave = () => {
    const nowSaved = toggleMfWatchlist({
      isin,
      code: schemeCode,
      name: fundsList?.name || "Fund",
      nav: fundsList?.nav,
    });
    setSaved(nowSaved);
    toastSuccess(nowSaved ? "Saved to watchlist" : "Removed from watchlist");
  };

  const closeModal = () => {
    setBuyModal(false);
    // Arrived from a card's Invest Now: drop the flag, or a refresh would reopen the modal.
    if (location.state?.buy) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { ...location.state, buy: false } });
    }
  };



const ratios = fundsList?.advancedRatios;

// Audit #2 — a scheme that does not take a SIP never shows a SIP minimum (the platform floor
// used to fill one in for it).
const sipOffered = fundsList?.sip_allowed !== false && fundsList?.txn?.sip !== false;
const minSipText = sipOffered ? minText(fundsList?.minSip, fundsList?.minSource?.sip) : "SIP not offered";

// Compliance #31 — the server refuses a Direct-plan purchase (direct_plan_not_offered), so a
// Direct plan's page offers no way to buy it — no Invest, SIP or basket button — and says why.
const direct = isDirectPlan(fundsList);

// QA I60 — "Investment Limits & Options": BSE's own per-type rulebook (lumpsum[] / systematic[]),
// one tab per type. A type BSE did not mark allowed has no rows and says it is not offered.
const tx = fundsList?.transactions || {};
const ruleRows = (t, pre = "") =>
  t?.allowed
    ? [
        [`${pre}Cut-off time`, t.cutoff],
        ...(t.frequencies || [])
          .filter((f) => f.registrationAllowed)
          .map((f) => [
            `${pre}${f.frequency}`,
            [
              f.minAmount != null && `min ${inr(f.minAmount)}`,
              f.minInstallments != null && `from ${f.minInstallments} instalments`,
              f.dates?.length > 0 && f.dates.length < 28 && `dates ${f.dates.join(", ")}`,
            ]
              .filter(Boolean)
              .join(" · ") || "Allowed",
          ]),
      ]
    : [];
const sxpRows = (t, pre = "") => (t?.allowed ? [[`${pre}Min. amount`, inr(t.minAmount)], ...ruleRows(t, pre)] : []);
const LIMIT_TABS = {
  SIP: [["Min. SIP amount", minSipText], ...ruleRows(tx.sip)],
  // Audit #2 — the 2nd-investment line is BSE's additional-purchase minimum, not redemption's.
  Lumpsum: [
    ["Min. for 1st investment", minText(fundsList?.minLumpsum, fundsList?.minSource?.lumpsum)],
    ["Min. for 2nd investment onwards", minText(fundsList?.minAdditional, fundsList?.minSource?.additional)],
    ...ruleRows(tx.lumpsum),
  ],
  SWP: sxpRows(tx.swp),
  STP: [...sxpRows(tx.stpOut, "Out · "), ...sxpRows(tx.stpIn, "In · ")],
};

// QA I64 — Peer Comparison rows. I23 still keeps Beta, volatility and the rest off this page;
// the client (2026-12-06) brought back Sharpe and Alpha for this table ONLY, every row on the
// same trailing 3 years (backend peerRiskRatios).
const peerLink = (p) => (
  <button
    type="button"
    onClick={() => navigate(fundPath(p.scheme_isin, p.scheme_bse_code), { state: { code: p.scheme_bse_code } })}
    className="text-left hover:underline"
  >
    {titleCase(p.name)}
  </button>
);
const fundRows = [
  { key: "self", label: "This fund", returns: fundsList?.returns, expense: fundsList?.expense, aum: fundsList?.aum, ...fundsList?.selfRisk },
  ...(fundsList?.topPeers || []).map((p) => ({ ...p, key: p.scheme_isin || p.name, label: peerLink(p) })),
];
const trailingRows = [
  fundRows[0],
  ...(fundsList?.benchmarkReturns
    ? [{ key: "benchmark", label: `Benchmark: ${fundsList.benchmarkReturns.name}`, returns: fundsList.benchmarkReturns }]
    : []),
  ...fundRows.slice(1),
  { key: "category", label: "Category average", returns: fundsList?.categoryAvg },
];

// Absolute vs CAGR. The chart owns the visible toggle and calls back here, so the numbers
// in the returns table and the headline always agree with the line being drawn — one
// control, not two that can disagree.
// Opens on what the chart opens on. MFChart reports its mode on mount now, so a mismatched
// default here only bought one painted frame of the wrong label before it corrected itself.
const [returnMode, setReturnMode] = useState("absolute");
const periodReturns = fundsList?.periodReturns;
const shownReturns = periodReturns?.[returnMode] || null;
const annualised = returnMode === "cagr";
const pctOf = (key) => {
  if (!shownReturns) {
    // No periodReturns (an older cached response) — fall back to the legacy mixed set
    // rather than blanking the table.
    return fmtPct(fundsList?.returns?.[key]);
  }
  const v = shownReturns[key];
  return v == null ? "—" : `${Number(v).toFixed(2)}%${annualised ? " p.a." : ""}`;
};

  if (isLoading) return <FundDetailsPageSkeleton />;  

  // QA 10.1 — `text-[#1A1A1A]` on the wrapper below had no dark counterpart. This page's own
  // rows mostly set a colour of their own, so the page itself looked fine; the damage was to
  // everything below that relies on INHERITANCE. The Invest Now modal renders inside this
  // subtree, which is why /mutual_fund/:isin/:code/buy as a route was readable while the
  // identical component inside the modal was not — its heading, NAV, Minimum lumpsum, the
  // Amount label and the Cancel button all inherit, so they came out near-black on a
  // near-black card. The NAV chart's axis dates and the "One-Time" toggle went the same way.
  return (

    <div className="w-full bg-gray-50 dark:bg-[var(--app-bg)] text-[#1A1A1A] dark:text-[var(--text-primary)] py-10 px-5 lg:px-24 space-y-10">
      {/* HEADER */}
 {/* Client 2026-12-08 — the stats sat in a tall side column beside a short card, leaving a
     blank gap under the card; they are now a compact strip under it. */}
 <header className="space-y-4">

  {/* LEFT MAIN SECTION */}
  <div className="
  bg-[var(--white-10)]
  backdrop-blur-sm
  dark:border border-[var(--border-color)]
  rounded-2xl p-6 shadow-md
">

  {/* TOP: Logo + Title + Save/Share */}
  <div className="flex flex-col md:flex-row items-start md:justify-between gap-4">

    {/* LOGO + TITLE */}
    <div className="flex items-start gap-4 flex-1 min-w-0">
      {/* QA B6: the AMC's logo, set once per AMC in admin, as on Explore. */}
      <AmcMark name={fundsList?.name} className="w-16 h-16" />

      <div className="flex-1 min-w-0">

        {/* FUND NAME — BSE shouts it; titleCase() is the one place that fixes the casing,
            and every other surface calls the same helper so they cannot drift.
            `capitalize` was removed with it: the CSS class lower-cases nothing, so it left
            "SBI ESG EXCLUSIONARY" exactly as it was. */}
        <h1 className="text-2xl font-bold text-[var(--text-primary)] break-words whitespace-normal">
          {titleCase(fundsList?.name)}
        </h1>

        {/* CATEGORY + ISIN. The BSE scheme code is our routing detail and stays off screen;
            ISIN is what the investor sees on their own CAS. */}
        <div className="flex flex-wrap items-center gap-3 mt-1">
          <span className="text-sm text-[var(--text-secondary)]">
            {fundsList?.category || fund.category || "Mutual Fund"}
          </span>
          {fundsList?.scheme_isin ? (
            <span className="text-xs font-mono text-[var(--text-secondary)]" title="ISIN">
              {fundsList.scheme_isin}
            </span>
          ) : null}
        </div>

        {/* QA I59 — transaction types only (SIP, Lumpsum, SWP, STP, Switch); plan, payout and
            the other attributes stay off the header. Same BSE flags Explore's cards read. */}
        <TxnBadges txn={fundsList?.txn} className="mt-2" />

        {/* SAVE + SHARE (SMALL) */}
        <div className="flex md:hidden gap-3 mt-3">
          <button
            onClick={toggleSave}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl transition
              ${
                saved
                  ? "bg-emerald-600 text-white"
                  : "bg-[var(--white-5)] border border-[var(--border-color)] text-[var(--text-secondary)]"
              }`}
          >
            <AiOutlineStar />
          </button>

          <button
            onClick={shareFund}
            className="
              flex items-center gap-2 px-3 py-2 rounded-xl
              bg-[var(--white-5)]
              border border-[var(--border-color)]
              text-[var(--text-secondary)]
              hover:bg-[var(--white-10)]
            "
          >
            <FiShare2 />
          </button>
        </div>

      </div>
    </div>

    {/* SAVE + SHARE (MD+) */}
    <div className="hidden md:flex md:items-center gap-3">
      <button
        onClick={toggleSave}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl transition
          ${
            saved
              ? "bg-emerald-600 text-white"
              : "bg-[var(--white-5)] border border-[var(--border-color)] text-[var(--text-secondary)]"
          }`}
      >
        <AiOutlineStar />
        <span>{saved ? "Saved" : "Save"}</span>
      </button>

      <button
        onClick={shareFund}
        className="
          flex items-center gap-2 px-3 py-2 rounded-xl
          bg-[var(--white-5)]
          border border-[var(--border-color)]
          text-[var(--text-secondary)]
          hover:bg-[var(--white-10)]
        "
      >
        <FiShare2 />
        <span>Share</span>
      </button>
    </div>

  </div>

  {/* MIDDLE: Performance + Invest */}
  <div className="mt-5 flex flex-wrap items-center gap-6 justify-between">

    {/* PERFORMANCE */}
    <div>
      <div className="flex items-end gap-3">
        {/* Follows the same Absolute / CAGR toggle as the chart and the table below, and
            says "p.a." only when the figure really is annualised. */}
        <h2 className="text-4xl font-extrabold text-emerald-500">
          {pctOf("3Y")}
          <span className="text-[var(--text-secondary)] text-sm font-medium ml-1">
            3Y {annualised ? "annualised" : "absolute"}
          </span>
        </h2>
    </div>
    </div>

      <div className="text-right text-sm text-[var(--text-secondary)]">
        <div>
          Nav:
          <span className="text-[var(--text-primary)] font-medium ml-1">
            {fundsList?.nav != null ? `₹${Number(fundsList.nav).toFixed(2)}` : "—"}
          </span>
        </div>
        <div>
          Min lumpsum:
          <span className="text-[var(--text-primary)] font-medium ml-1">
            {minText(fundsList?.minLumpsum, fundsList?.minSource?.lumpsum)}
          </span>
        </div>
      </div>

  </div>
</div>


  {/* RIGHT MINI PANEL */}
 <aside
  className="
    border border-[var(--border-color)]
    rounded-2xl shadow-md overflow-hidden
  "
>
  {/* ponytail: 1px gaps over a border-coloured row draw the dividers; flex-1 lets the last
      row's tiles stretch, so no empty grey cell shows however the tiles wrap. */}
  <div className="flex flex-wrap gap-px bg-[var(--border-color)]">

    {fundsList?.expense ? (
    <div className="flex-1 basis-[150px] bg-[var(--card-bg)] px-4 py-3">
      <p className="text-xs text-[var(--text-secondary)]">
        Expense Ratio
      </p>
      <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
        {fmtRatio(fundsList.expense)}
      </p>
    </div>
    ) : null}

    {fundsList?.week52Low != null && fundsList?.week52High != null ? (
    <div className="flex-1 basis-[150px] bg-[var(--card-bg)] px-4 py-3">
      <p className="text-xs text-[var(--text-secondary)]">
        52W Range
      </p>
      <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
        ₹{fundsList.week52Low} - ₹{fundsList.week52High}
      </p>
    </div>
    ) : null}

    {/* CORE SCHEME PARAMETERS — Audit #3: every tile is always drawn, and one with nothing
        published says "N/A" (the client asked for exactly that) instead of disappearing.
        Still never a placeholder number: N/A is the honest form of "not published". */}
    {[
      // D2 — ISIN is in the header already; one place only.
      // Ticket 3 — the backend hands this over already in ₹ crore, unit verified against
      // published figures for two funds. Rendered in the Indian digit grouping people read
      // fund sizes in, so 148429 shows as 1,48,429.
      [
        "Fund size",
        fundsList?.aum > 0 ? `₹${Number(fundsList.aum).toLocaleString("en-IN", { maximumFractionDigits: 0 })} Cr` : null,
        "Total assets this scheme manages, across all its plans",
      ],
      ["Plan inception", fmtDate(fundsList?.inceptionDate), "When this plan started — not necessarily when the scheme launched"],
      ["Fund age", fmtAge(fundsList?.ageYears), null],
      ["Lock-in", fundsList?.lockIn?.label, "Units cannot be redeemed during this period"],
      // BSE's own benchmark; failing that, the index Alpha/Beta below were measured against,
      // saying when it is the category's standard index rather than the AMC's choice.
      [
        "Benchmark",
        fundsList?.benchmark ||
          (ratios?.benchmark ? `${ratios.benchmark}${ratios.benchmarkSource === "category" ? " (category standard)" : ""}` : null),
        "The index this scheme measures itself against",
      ],
      ["Rating", fundsList?.fundRating ? `${fundsList.fundRating} / 5` : null, null],
    ].map(([label, value, hint]) => (
        <div key={label} className="flex-1 basis-[150px] bg-[var(--card-bg)] px-4 py-3" title={hint || undefined}>
          <p className="text-xs text-[var(--text-secondary)]">{label}</p>
          <p className="font-semibold text-sm text-[var(--text-primary)] mt-1">
            {value || "N/A"}
          </p>
        </div>
      ))}

  </div>
</aside>


</header>

      {/* QA I66 / D10 (client p.39) — directly below the scheme overview: the investor's risk
          profile, similar funds, the suitability check and the 3Y peer chart. */}
      <Section title="Smart Evaluation">
        <SmartEvaluation fund={fundsList} />
      </Section>


      {/* Chart Section */}
      <div className="grid grid-cols-1 gap-6">
        <div
  className="
    bg-white dark:bg-[var(--card-bg)]
    dark:border
    border-[var(--border-color)]
    rounded-2xl shadow-lg
    p-6
  "
>
  <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
    <h3 className="text-sm font-semibold text-gray-700 dark:text-[var(--text-primary)]">NAV history</h3>
    <div className="text-sm text-gray-500 dark:text-[var(--text-secondary)]">
      {schemeInfo?.nav_date ? `NAV as on ${schemeInfo.nav_date}` : `Updated: ${new Date().toLocaleTimeString()}`}
    </div>
  </div>

  <MFChart
    series={details?.data?.chartData || []}
    synthetic={!!details?.data?.synthetic}
    height={320}
    onModeChange={setReturnMode}
  />

  {/* D2 (client p.38) — the 1-Year Return and Min. SIP tiles that sat here repeated Returns & Ranks
      and Investment Limits; the client asked for every metric in one place only. */}
</div>


      </div>

      {/* QA I60 — the old "Minimum Investment Amounts" and "How you can invest" cards, as one
          card with a tab per transaction type. Same rules as before: BSE's own figures, the
          platform floor labelled as such, N/A when neither exists — never a default. */}
      <Section title="Investment Limits & Options">
        <Tabs tabs={Object.keys(LIMIT_TABS)} value={limitTab} onChange={setLimitTab} />
        <KeyValues rows={LIMIT_TABS[limitTab]} empty="Not offered on this scheme." />
      </Section>

      {/* QA I61 — Return Calculator, Returns & Rankings and Rolling returns used to be three
          cards; one card now, switched by a tab bar. */}
      <Section title="Performance & Return Calculator">
        <Tabs
          tabs={["Live Calculator", "Returns & Ranks", ...(fundsList?.rolling ? ["Rolling Returns"] : [])]}
          value={perfTab}
          onChange={setPerfTab}
        />

        {perfTab === "Live Calculator" && (
          <div>
          <div className="flex gap-4 mb-6">
            <button
              onClick={() => setMode("sip")}
              className={`px-4 py-2 rounded-full border font-medium ${
                mode === "sip"
                  ? "bg-green-600 text-white border-green-600"
                  : "bg-white dark:bg-[var(--card-bg)] border-gray-300 dark:border-[var(--border-color)]"
              }`}
            >
              Monthly SIP
            </button>

            <button
              onClick={() => setMode("lumpsum")}
              className={`px-4 py-2 rounded-full border font-medium ${
                mode === "lumpsum"
                  ? "bg-green-600 text-white border-green-600"
                  : "bg-white dark:bg-[var(--card-bg)] border-gray-300 dark:border-[var(--border-color)]"
              }`}
            >
              One-Time
            </button>
          </div>

          {mode === "sip" && (
            <div>
              <p className="font-semibold text-lg mb-2 dark:text-[var(--text-primary)]">
                ₹{sipAmt.toLocaleString()} per month
              </p>
              <input
                type="range"
                min={fund.minSip}
                max={50000}
                step={500}
                value={sipAmt}
                onChange={(e) => setSipAmt(Number(e.target.value))}
                className="w-full mb-4 "
              />

              <p className="text-gray-600 mb-2 dark:text-[var(--text-primary)]">
                Duration: {duration} year{duration > 1 ? "s" : ""}
              </p>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full mb-4"
              />

              <div className="mt-4 border-t pt-4 text-sm dark:text-[var(--text-secondary)]">
                <p>Total investment of ₹{totalSIPInvested.toLocaleString()}</p>
                <p className="font-semibold mt-2">
                  Would have become{" "}
                  <span className="text-green-600">
                    ₹{sipFV.toLocaleString()} ({sipGainPct.toFixed(2)}%)
                  </span>
                </p>

                {/* The investor has just chosen an amount and a duration here; carrying
                    both into the setup form beats making them type it again. */}
                {fundsList?.sip_allowed === true && !direct && (
                  <button
                    onClick={() =>
                      navigate(fundSipPath(fundsList?.scheme_isin || isin, fundsList?.scheme_bse_code || code), {
                        state: {
                          fund: {
                            name: fundsList?.name,
                            scheme_bse_code: fundsList?.scheme_bse_code || code,
                            scheme_isin: fundsList?.scheme_isin || isin,
                            minSip: fundsList?.minSip,
                            nav: fundsList?.nav,
                          },
                          amount: sipAmt,
                          years: duration,
                        },
                      })
                    }
                    className="mt-4 w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                  >
                    Start this SIP
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === "lumpsum" && (
            <div>
              <p className="font-semibold text-lg mb-2 dark:text-[var(--text-primary)]">
                ₹{lumpAmt.toLocaleString()}
              </p>
              <input
                type="range"
                min={fund.minLumpsum}
                max={200000}
                step={500}
                value={lumpAmt}
                onChange={(e) => setLumpAmt(Number(e.target.value))}
                className="w-full mb-4"
              />

              <p className="text-gray-600 mb-2 dark:text-[var(--text-primary)]">
                Duration: {duration} year{duration > 1 ? "s" : ""}
              </p>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full mb-4"
              />

              <div className="mt-4 border-t pt-4 text-sm dark:text-[var(--text-secondary)]">
                <p>Investment of ₹{lumpAmt.toLocaleString()}</p>
                <p className="font-semibold mt-2">
                  Would have become{" "}
                  <span className="text-green-600">
                    ₹{lumpFV_selected.toLocaleString()} (
                    {lumpGainPct_selected.toFixed(2)}%)
                  </span>
                </p>

                {/* <div className="mt-4">
            <p className="text-gray-600 dark:text-[var(--text-secondary)] mb-2 font-medium">Breakdown</p>
            {lumpResults.map((res) => (
              <div key={res.yr} className="flex justify-between py-2 border-b border-gray-100 dark:border-[var(--border-color)] text-sm">
                <div>
                  <div className="font-medium">{res.yr} year{res.yr > 1 ? "s" : ""}</div>
                  <div className="text-gray-500">Annual rate: {(res.r * 100).toFixed(2)}%</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">₹{res.fv.toLocaleString()}</div>
                  <div className="text-green-600">{res.gainPct.toFixed(2)}%</div>
                </div>
              </div>
            ))}
          </div> */}
              </div>
            </div>
          )}
          </div>
        )}

        {/* One mode (Absolute / CAGR, the chart's toggle) governs the whole fund row, and it
            says which one. */}
        {perfTab === "Returns & Ranks" && (
          <div className="overflow-x-auto">
            <p className="text-xs text-[var(--text-secondary)] mb-2">
              {annualised ? "Annualised (CAGR)" : "Absolute"} returns — switch with the Absolute / CAGR toggle on the
              chart. Category: {fundsList?.category || "Mutual Fund"}
            </p>
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="text-left text-[var(--text-secondary)]">
                  <th className="py-2 pr-2 font-medium" />
                  {["1Y", "3Y", "5Y", "10Y"].map((k) => (
                    <th key={k} className="py-2 px-2 font-medium">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[var(--border-color)]">
                  <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">Fund returns</td>
                  {["1Y", "3Y", "5Y", "10Y"].map((k) => (
                    <td key={k} className="py-2 px-2 font-semibold text-emerald-500">{pctOf(k)}</td>
                  ))}
                </tr>
                <tr className="border-t border-[var(--border-color)]">
                  <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">Category average</td>
                  {["1Y", "3Y", "5Y", "10Y"].map((k) => (
                    <td key={k} className="py-2 px-2 text-[var(--text-primary)]">{fmtPct(fundsList?.categoryAvg?.[k])}</td>
                  ))}
                </tr>
                <tr className="border-t border-[var(--border-color)]">
                  <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">Category rank</td>
                  {["1Y", "3Y", "5Y", "10Y"].map((k) => (
                    <td key={k} className="py-2 px-2 font-semibold text-emerald-500">
                      {fundsList?.rank?.[k] != null
                        ? `${fundsList.rank[k]}${fundsList?.rankedOf?.[k] ? ` of ${fundsList.rankedOf[k]}` : ""}`
                        : "NA"}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            {fundsList?.categoryPeers ? (
              <p className="pt-2 text-xs text-[var(--text-secondary)]">
                Ranked within {fundsList.categoryLabel || "this category"} ({fundsList.categoryPeers}{" "}
                schemes), against every fund in it that reports the period — each rank prints its own
                count. Measured on the same trailing-return feed for all of them. 10Y is not published
                for the category, so it carries no rank.
              </p>
            ) : null}
          </div>
        )}

        {/* What EVERY window in this fund's history returned, not the one that ends today —
            from the same NAV series as the chart. Audit #8 — a window the fund is too young
            for gets a row that says so. */}
        {perfTab === "Rolling Returns" && fundsList?.rolling && (
          <div className="overflow-x-auto">
            <p className="text-xs text-[var(--text-secondary)] mb-2">
              Every historical window of this length, annualised — the spread matters more than any single number.
            </p>
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="text-left text-[var(--text-secondary)]">
                  <th className="py-2 pr-2 font-medium">Period</th>
                  <th className="py-2 px-2 font-medium">Average</th>
                  <th className="py-2 px-2 font-medium">Best</th>
                  <th className="py-2 px-2 font-medium">Worst</th>
                  <th className="py-2 px-2 font-medium">Positive</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(ROLLING_WINDOWS).map(([period, years]) => {
                  const v = fundsList.rolling[period];
                  if (!v) {
                    const started = fmtDate(periodReturns?.inceptionDate || fundsList?.inceptionDate);
                    return (
                      <tr key={period} className="border-t border-[var(--border-color)]">
                        <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">{period}</td>
                        <td colSpan={4} className="py-2 px-2 text-[var(--text-secondary)]">
                          Needs {years} year{years > 1 ? "s" : ""} of history —{" "}
                          {started ? `this fund started on ${started}` : "no NAV history has been published for it yet"}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={period} className="border-t border-[var(--border-color)]">
                      <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">{period}</td>
                      <td className="py-2 px-2 text-[var(--text-primary)]">{fmtPct(v.average)}</td>
                      <td className="py-2 px-2 text-emerald-600">{fmtPct(v.max)}</td>
                      <td className="py-2 px-2 text-red-500">{fmtPct(v.min)}</td>
                      <td className="py-2 px-2 text-[var(--text-primary)]">{fmtPct(v.positivePct)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Peer Comparison & Benchmarks">
        <Tabs tabs={["Trailing Returns", "Expense & Ratios"]} value={peerTab} onChange={setPeerTab} />
        {peerTab === "Trailing Returns" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="text-left text-[var(--text-secondary)]">
                  <th className="py-2 pr-2 font-medium">Annualised</th>
                  {["1Y", "3Y", "5Y"].map((k) => (
                    <th key={k} className="py-2 px-2 font-medium text-right">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trailingRows.map((r) => (
                  <tr key={r.key} className="border-t border-[var(--border-color)]">
                    <td className="py-2 pr-2 text-[var(--text-primary)]">{r.label}</td>
                    {["1Y", "3Y", "5Y"].map((k) => (
                      <td key={k} className="py-2 px-2 text-right text-[var(--text-primary)]">{fmtPct(r.returns?.[k])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="text-left text-[var(--text-secondary)]">
                    <th className="py-2 pr-2 font-medium">Fund</th>
                    <th className="py-2 px-2 font-medium text-right">Expense ratio</th>
                    <th className="py-2 px-2 font-medium text-right">Fund size</th>
                    <th className="py-2 px-2 font-medium text-right">Sharpe (3Y)</th>
                    <th className="py-2 px-2 font-medium text-right">Alpha (3Y)</th>
                  </tr>
                </thead>
                <tbody>
                  {fundRows.map((r) => (
                    <tr key={r.key} className="border-t border-[var(--border-color)]">
                      <td className="py-2 pr-2 text-[var(--text-primary)]">{r.label}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-primary)]">{fmtRatio(r.expense)}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-primary)]">
                        {r.aum > 0 ? `₹${Number(r.aum).toLocaleString("en-IN", { maximumFractionDigits: 0 })} Cr` : "—"}
                      </td>
                      <td className="py-2 px-2 text-right text-[var(--text-primary)]">{r.sharpe == null ? "—" : Number(r.sharpe).toFixed(2)}</td>
                      <td className="py-2 px-2 text-right text-[var(--text-primary)]">{fmtPct(r.alpha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1 mb-3 text-xs text-[var(--text-secondary)]">
              Expense ratio is inclusive of GST. Sharpe and Alpha are measured over the last 3 years of NAV
              {fundsList?.benchmarkReturns ? `; Alpha is against ${fundsList.benchmarkReturns.name}` : ""}. Past performance
              does not guarantee future returns.
            </p>
            <KeyValues
              rows={[
                // QA I63: no "not disclosed" placeholder; the row is simply left out.
                ...(fmtExitLoad(fundsList?.exitLoad) ? [["Exit load", fmtExitLoad(fundsList?.exitLoad)]] : []),
                ["Stamp duty", "0.005% (from July 1st, 2020)"],
              ]}
            />
          </>
        )}
      </Section>

      {/* FUND MANAGER + OBJECTIVE — neither exists in BSE's master; both come from the
          enrichment source, and the section disappears when it has nothing real to show. */}
      {(fundsList?.fundManagers?.length || fundsList?.objective) ? (
        <Section title="About this fund">
          {fundsList.fundManagers?.length ? (
            <div className="mb-4">
              <p className="text-xs text-[var(--text-secondary)] mb-1">
                Fund manager{fundsList.fundManagers.length > 1 ? "s" : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                {fundsList.fundManagers.map((m) => (
                  <span key={m} className="px-3 py-1 rounded-full text-sm bg-[var(--white-5)] text-[var(--text-primary)] dark:border border-[var(--border-color)]">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {fundsList.objective ? (
            <div>
              <p className="text-xs text-[var(--text-secondary)] mb-1">Investment objective</p>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed">{fundsList.objective}</p>
            </div>
          ) : null}
          {/* Audit #5 — no redirect to the AMC's site from here, with one exception SEBI
              requires: the scheme's offer documents. `documentsUrl` is set only when the link
              IS the SID / KIM / SAI page, and the link says that is what it opens. */}
          {fundsList.documentsUrl ? (
            <a
              href={fundsList.documentsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-4 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Scheme documents (SID / KIM / SAI)
            </a>
          ) : null}
        </Section>
      ) : null}

      {/* QA I62 — the portfolio, from indianapi.in with the admin's upload as the fallback (both
          served by Laravel through /scheme-details): the asset allocation bar, asset-class
          tabs, a sector tag on every holding, and the top 10 until "Show complete portfolio".
          QA I63 — no placeholder: the whole section is absent when there is no portfolio. */}
      {(fundsList?.holdings || []).length ? (
        <Section title="Portfolio & Holdings">
          {/* A portfolio is a point-in-time fact — saying which month it is stops a stale upload
              being read as today's positions. */}
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            {fundsList?.holdingsAsOf
              ? `As disclosed by the AMC on ${fmtDate(fundsList.holdingsAsOf)}`
              : "As disclosed by the AMC"}
          </p>
          {(fundsList?.assetSplit || []).length ? (
            <div className="mb-4">
              <div
                className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--white-5)]"
                role="img"
                aria-label={`Asset allocation: ${fundsList.assetSplit.map((a) => `${a.name} ${a.value}%`).join(", ")}`}
              >
                {fundsList.assetSplit.map((a, i) => (
                  <span key={a.name} style={{ width: `${a.value}%`, background: sliceColor(a, i) }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-[var(--text-secondary)]">
                {fundsList.assetSplit.map((a, i) => (
                  <span key={a.name} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: sliceColor(a, i) }} />
                    {a.name} <span className="font-medium text-[var(--text-primary)]">{a.value}%</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {holdingTabs.length ? <Tabs tabs={holdingTabs} value={holdingTabNow} onChange={setHoldingTab} /> : null}
          <ul className="divide-y divide-[var(--border-color)]">
            {(showAllHoldings ? holdingRows : holdingRows.slice(0, 10)).map((h, i) => (
              <li key={`${h.name}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="text-[var(--text-primary)] break-words">{h.name}</p>
                  {h.sector || h.instrument ? (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] bg-[var(--white-5)] text-[var(--text-secondary)]">
                      {h.sector || h.instrument}
                    </span>
                  ) : null}
                </div>
                {/* The field is `pct` — `asset` never existed. */}
                <span className="shrink-0 font-medium text-[var(--text-primary)]">{Number(h.pct).toFixed(2)}%</span>
              </li>
            ))}
          </ul>
          {holdingRows.length > 10 ? (
            <button
              type="button"
              onClick={() => setShowAllHoldings((v) => !v)}
              className="mt-3 text-sm font-medium text-emerald-600 hover:underline"
            >
              {showAllHoldings ? "Show top 10" : `Show complete portfolio (${holdingRows.length})`}
            </button>
          ) : null}
        </Section>
      ) : null}

      {(fundsList?.sectors || []).length ? (
      <div className="lg:flex gap-12 items-start mt-10 hidden">
        <div className="space-y-3 w-1/2">
          <h2 className="text-lg font-semibold mb-3 text-[var(--text-primary)]">Equity Sector Allocation</h2>
          {fundsList.sectors.map((item, index) => (
            <div key={item.name} className={`flex items-center gap-3 cursor-pointer ${hoverIndex2 === null || hoverIndex2 === index ? "opacity-100" : "opacity-30"}`}
              onMouseEnter={() => setHoverIndex2(index)} onMouseLeave={() => setHoverIndex2(null)}>
              <span className="h-3 w-3 rounded-full" style={{ background: sliceColor(item, index) }} />
              <span className="text-[var(--text-primary)]">{item.name}</span>
              <span className="text-[var(--text-secondary)]">{item.value}%</span>
            </div>
          ))}
        </div>
        <div className="w-1/2">
          <DonutChart data={fundsList.sectors} hoverIndex={hoverIndex2} setHoverIndex={setHoverIndex2} />
        </div>
      </div>
      ) : null}

      {/* QA I63 — no "not uploaded" placeholder for investors: the section exists only when an
          admin has uploaded the AMC's factsheet. */}
      {factsheet ? (
        <Section title="Monthly Factsheet">
          <p className="text-sm text-[var(--text-secondary)] mb-3">AMC disclosure as of {fmtDate(factsheet.as_of)}.</p>
          <a href={factsheet.url} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline">Open or download PDF</a>
          <iframe title="Monthly AMC factsheet PDF" src={factsheet.url} className="w-full h-[520px] mt-4 rounded-lg" />
        </Section>
      ) : null}

      {/* SRS §11 — dividend history.
          QA 7.12 said "couldn't find this feature". It was built end to end, but rendered
          only when declarations existed — so an IDCW plan whose declarations an admin has
          not uploaded yet was indistinguishable from an unbuilt feature. It is now shown
          for any IDCW plan, saying plainly that there is nothing recorded. A growth plan has
          no IDCW by definition and still renders nothing, which is right rather than a gap.
          `payout` is the backend's own field: "IDCW Payout" / "IDCW Reinvestment" / "Growth". */}
      {/* QA I63 (client, after 7.12): no empty-state placeholder on the investor page, so the
          section shows only once declarations exist. */}
      {dividends.length > 0 ? (
        <Section title="Dividend History">
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            IDCW declared by the AMC. Past distributions are not a promise of future ones.
            If a new disclosure is unavailable, the last recorded declarations remain visible with their verification dates; NAV drops are never treated as dividends.
          </p>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-4 text-left font-medium">Record date</th>
                  <th className="py-2 pr-4 text-right font-medium">Per unit</th>
                  <th className="py-2 pr-4 text-right font-medium">NAV</th>
                  <th className="py-2 text-right font-medium">Type</th>
                  <th className="py-2 text-left font-medium">Source / verified</th>
                </tr>
              </thead>
              <tbody>
                {dividends.map((d) => (
                  <tr key={d.record_date} className="border-b border-[var(--border-color)] last:border-0">
                    <td className="py-2 pr-4 text-[var(--text-primary)]">{fmtDate(d.record_date)}</td>
                    <td className="py-2 pr-4 text-right font-medium text-[var(--text-primary)]">
                      ₹{Number(d.amount_per_unit).toFixed(4)}
                    </td>
                    <td className="py-2 pr-4 text-right text-[var(--text-secondary)]">
                      {d.nav_on_record_date ? `₹${Number(d.nav_on_record_date).toFixed(4)}` : "—"}
                    </td>
                    <td className="py-2 text-right capitalize text-[var(--text-secondary)]">{d.kind}</td>
                    <td className="py-2 pl-3 text-xs text-[var(--text-secondary)]">
                      {d.source_url ? <a className="underline" href={d.source_url} target="_blank" rel="noopener noreferrer">AMC declaration</a> : null}
                      {d.confirmed_at && <><br />{fmtDate(d.confirmed_at)}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {/* Expense ratio, exit load and stamp duty moved into Peer Comparison → Expense & Ratios. */}
      <Section title="Tax Implication">
        <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
          Tax treatment depends on the fund's tax classification, purchase date,
          holding period and your tax status. Review the scheme's current tax
          disclosures and the{" "}
          <a href="https://www.incometaxindia.gov.in/en/sale-of-shares" target="_blank" rel="noopener noreferrer" className="underline">
            Income Tax Department guidance
          </a>.
        </p>
      </Section>

<Riskometer risk = {fundsList?.risk} />

      {/* SP1 — the operational FAQs on the scheme page too. */}
      <FaqList />

      {/* QA I57 — the buy actions live in one dock fixed to the bottom of the screen (above the
          mobile tab bar), Start SIP in green on the right. Same rules as before: a Direct plan
          gets the reason and no buy action (Compliance #31); SIP only where BSE allows it.
          QA I58 — no Redeem here: redemption starts from the Combined Portfolio. */}
      <div className={`fixed inset-x-0 ${token ? "bottom-[56px]" : "bottom-0"} lg:bottom-0 z-40 border-t border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]`}>
        <div className="max-w-3xl mx-auto flex items-center justify-end gap-2">
          {direct ? (
            <p className="flex-1 px-3 py-2 rounded-xl text-sm font-medium bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              {DIRECT_NOT_OFFERED}
            </p>
          ) : null}
          {fundsList?.name && !direct ? (
            <AddToBasket
              fund={fundsList}
              className="flex-1 px-2 sm:px-4 py-2.5 rounded-xl border border-[var(--border-color)] text-xs sm:text-sm text-[var(--text-primary)] font-semibold hover:bg-[var(--white-5)]"
            />
          ) : null}
          {!direct && (
            <button
              type="button"
              onClick={() => setBuyModal(true)}
              className="flex-1 px-2 sm:px-4 py-2.5 rounded-xl border border-emerald-600 text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
            >
              Invest Lumpsum
            </button>
          )}
          {/* The SIP setup page needs the fund; this hands it over (it used to post an empty
              src_scheme to BSE). */}
          {fundsList?.sip_allowed === true && !direct && (
            <button
              type="button"
              onClick={() => navigate(fundSipPath(fundsList?.scheme_isin || isin, fundsList?.scheme_bse_code || code), {
                state: {
                  fund: {
                    name: fundsList?.name,
                    scheme_bse_code: fundsList?.scheme_bse_code || code,
                    scheme_isin: fundsList?.scheme_isin || isin,
                    minSip: fundsList?.minSip,
                    nav: fundsList?.nav,
                  },
                },
              })}
              className="flex-1 px-2 sm:px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs sm:text-sm text-white font-semibold"
            >
              Start SIP
            </button>
          )}
        </div>
      </div>

          {
            buyModal && !direct && (
             <div
  onClick={closeModal}
  className="
   fixed inset-0 z-50 
flex items-start lg:items-center justify-center
bg-black/50
pt-5 p-4
  "
>
  <div
    onClick={(e) => e.stopPropagation()}
    className="
      w-full max-w-lg max-h-[85vh] lg:max-h-[90vh]
      bg-white
      dark:bg-[var(--card-bg)]
      backdrop-blur-lg
      rounded-2xl
      shadow-2xl
      overflow-y-auto
      p-2 sm:p-4
      relative
      dark:border border-[var(--border-color)]
    "
  >
    {/* Client 2026-12-08 — the close button stays in view while the form scrolls (a zero-height
        sticky row, so it takes no space). */}
    <div className="sticky top-0 z-10 h-0 flex justify-end">
    <button
      onClick={closeModal}
      className="
        mt-1 mr-1 w-9 h-9 rounded-full flex items-center justify-center
        text-2xl leading-none
        bg-slate-100 dark:bg-[var(--white-10)] shadow
        text-[var(--text-secondary)]
        hover:text-[var(--text-primary)]
        transition
        cursor-pointer
      "
      aria-label="Close modal"
    >
      ×
    </button>
    </div>

              <MutualFundInvestPage fundsList={fundsList} setBuyModal={setBuyModal}  />
  </div>
</div>

            )
          }


    </div>
  );
};

export default FundDetails;
