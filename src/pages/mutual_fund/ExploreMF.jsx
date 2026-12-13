import { FaLandmark, FaCoins, FaChartLine, FaChartPie, FaLayerGroup, FaShieldAlt } from "react-icons/fa";
import { MdChevronRight } from "react-icons/md";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueries } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { getApi, postApi, getApiWithToken, postApiWithToken } from "../../api/api";
import { useEffect, useMemo, useState } from "react";
import FundListSkeleton from "../../components/ui/skeleton/main/FundListSkeleton";
import { nodeUrl, laravelUrl, fundPath, fundSipPath } from "../../utils/nodeApi";
import AmcMark from "../../components/AmcMark";
import { navLabel, navDate, useNavMap } from "../../utils/navSocket";
import FundBadges, { DIRECT_NOT_OFFERED, isDirectPlan } from "../../components/FundBadges";
import AddToBasket from "../../components/AddToBasket";
import { toastInfo } from "../../utils/notifyCustom";
import { titleCase, fmtPct } from "../../utils/schemeName";
import { MF_COLLECTIONS, TOP_AMCS, COLLECTIONS_NOTE, collectionSlug, lowCostPassive, bestPerCategory } from "../../utils/mfCollections";
import { DEFAULT_RISK_POLICY, allowedRiskLevels, canonicalRisk, serverSuitability } from "../../utils/advisor";
import FaqList from "../../components/FaqList";
import { fetchNfos, NfoCard } from "../NFO";
import { groupNfos } from "../../utils/nfo";
import { ArrowDown, ArrowUp, Rocket, SlidersHorizontal, Star } from "lucide-react";

const PAGE_SIZE = 20;
// Collections are quick filters on the list below (the server's `category` slug). The set
// itself, and why it changed, lives in utils/mfCollections.
const ICONS = {
  gold_funds: <FaCoins size={22} className="text-amber-500" />,
  large_cap: <FaChartPie size={22} className="text-indigo-500" />,
  mid_cap: <FaChartLine size={22} className="text-cyan-500" />,
  small_cap: <FaChartPie size={22} className="text-pink-500" />,
  flexi_cap: <FaLayerGroup size={22} className="text-emerald-500" />,
  elss: <FaShieldAlt size={22} className="text-sky-500" />,
};
const collections = MF_COLLECTIONS.map((c) => ({ ...c, icon: ICONS[c.slug] }));

// Server-side filters — BSE ke apne per-scheme flags. Yahan filter karna is liye zaroori
// hai ke page sirf 20 rows ka hai; client par chhaanne se poore catalogue ka "Direct only"
// kabhi 20 se zyada nahi nikalta.
// "Regular (business)" and "Direct (normal)" said nothing true: both are retail plans, and
// the only difference is the distributor commission built into the expense ratio. Name them
// the way SEBI, the AMCs and the scheme names themselves do.
//
// Audit #11 — one labelled group per thing the client ranks on (Category, Risk, Returns, AUM,
// Age, Transaction) instead of one flat row of dropdowns. `facet` options come from the
// catalogue itself (the response's `facets`), not from a list typed in here.
const FILTER_GROUPS = [
  {
    title: "Category",
    filters: [
      { key: "schemeCategory", label: "Category", facet: "category", any: "All categories", chips: true },
      { key: "subCategory", label: "Sub-category", facet: "sub", any: "All sub-categories", list: true },
      { key: "amc", label: "AMC", options: [["", "All AMCs"], ...TOP_AMCS.map(([label, term]) => [term, label])] },
    ],
  },
  // SEBI's six riskometer levels. The backend only ever labels a scheme with one of these
  // or leaves it null, so an unknown-risk fund is never swept into a level it was not given.
  {
    title: "Risk",
    filters: [
      {
        key: "risk",
        label: "Risk",
        chips: true,
        options: [
          ["", "Any risk"],
          ["Low", "Low"],
          ["Low to Moderate", "Low to Moderate"],
          ["Moderate", "Moderate"],
          ["Moderately High", "Moderately High"],
          ["High", "High"],
          ["Very High", "Very High"],
        ],
      },
    ],
  },
  // A fund without a return for the chosen period drops out of the filter rather than
  // counting as 0% (catalogue.query).
  {
    title: "Returns",
    filters: [
      {
        key: "returnPeriod",
        label: "Return period",
        options: [["1Y", "1Y return"], ["3Y", "3Y return"], ["5Y", "5Y return"], ["10Y", "10Y return"], ["INCEPTION", "Since inception"]],
      },
      { key: "minReturn", label: "Minimum return (%)", input: true, suffix: "% or more", placeholder: "e.g. 12" },
    ],
  },
  // A star floor: "4★ & above" keeps 4 and 5. An unrated fund drops out (catalogue.query).
  {
    title: "Rating",
    filters: [
      {
        key: "minRating",
        label: "Fund rating",
        chips: true,
        options: [["", "Any rating"], ["5", "5★"], ["4", "4★ & above"], ["3", "3★ & above"], ["2", "2★ & above"]],
      },
    ],
  },
  // ₹ crore, matching the backend's minAum band. Any figure can be typed; the datalist only
  // suggests the usual cut-offs. A fund with no published size drops out of an explicit
  // band rather than counting as zero.
  {
    title: "AUM",
    filters: [
      { key: "minAum", label: "Minimum fund size (₹ Cr)", input: true, suffix: "₹ Cr or more", placeholder: "e.g. 500", presets: [500, 1000, 5000, 10000] },
    ],
  },
  {
    title: "Age",
    filters: [
      { key: "minAge", label: "Fund age", options: [["", "Any age"], ["1", "1+ years"], ["3", "3+ years"], ["5", "5+ years"], ["10", "10+ years"]] },
    ],
  },
  // Transaction availability, straight off BSE's per-scheme rows. The income option is its
  // own control now (it used to be two entries inside "Supports"); both reach the server as
  // one AND-combined `txn` list.
  {
    title: "Transaction",
    filters: [
      {
        key: "txn",
        label: "Supports",
        options: [["", "Supports: Any"], ["sip", "SIP"], ["swp", "SWP"], ["stp", "STP"], ["lumpsum", "Lumpsum"], ["sip,swp", "SIP + SWP"]],
      },
      {
        key: "idcw",
        label: "Income option",
        options: [["", "Any option"], ["growth", "Growth"], ["idcw_payout", "IDCW Payout"], ["idcw_reinvest", "Dividend Reinvestment"]],
      },
      { key: "sip", label: "SIP", options: [["", "SIP: Any"], ["yes", "SIP: Yes"], ["no", "SIP: No"]] },
    ],
  },
];

// Ranking. These run on the SERVER across the whole filtered catalogue — the old select
// sorted the 20 rows already on screen and had to admit it in its label ("sorted on this
// page"), which meant "NAV: high to low" never actually found the highest NAV.
const SORTS = [
  ["", "Sort: Default"],
  ["returns_1y:desc", "1Y return: high to low"],
  ["returns_3y:desc", "3Y return: high to low"],
  ["returns_5y:desc", "5Y return: high to low"],
  ["returns_10y:desc", "10Y return: high to low"],
  ["returns_inception:desc", "Since inception return: high to low"],
  ["rating:desc", "Rating: high to low"],
  ["aum:desc", "Fund size: high to low"],
  ["aum:asc", "Fund size: low to high"],
  ["age:desc", "Oldest first"],
  // Client 2026-10-09 — "Browse newly listed funds" from the NFO page lands here.
  ["age:asc", "Newest first"],
  ["expense:asc", "Expense ratio: low to high"],
  ["min_sip:asc", "Minimum SIP: low to high"],
  ["nav:desc", "NAV: high to low"],
  ["nav:asc", "NAV: low to high"],
  ["name:asc", "Name A-Z"],
];

// QA I65 / MH2 — the client's five curated rows (p.39), in its order, each from real data:
//  - Funds for You: the riskometer levels the investor's saved profile may buy, then the
//    checkout's own suitability rules (serverSuitability). Signed-in with a profile only.
//  - Top Consistent Performers: highest 3Y return, the best one per category.
//  - Trending: Laravel's order counts for the last 30 days (counts are not shown).
//  - Low-Cost Index Funds: passive schemes at an expense ratio of 0.20% or less. There is no
//    server-side expense cap, so the cheapest 60 are fetched and filtered here.
// A row with nothing to show is hidden.
const CURATED = [
  { key: "for_you", title: "Funds for You", forYou: true, sort: "aum:desc", length: 40 },
  { key: "consistent", title: "Top Consistent Performers", subtitle: "Ranked by highest 3-year return within each category", sort: "returns_3y:desc", length: 60, pick: bestPerCategory },
  { key: "trending", title: "Trending on Wealthcrop", subtitle: "Based on platform transaction volume in the last 30 days", trending: true },
  { key: "elss", title: "Tax Saver (ELSS)", collection: "elss", sort: "" },
  { key: "low_cost", title: "Low-Cost Index Funds", subtitle: "Passive index funds with an expense ratio of 0.20% or less", sort: "expense:asc", length: 60, pick: lowCostPassive },
];

// Physical stays the platform's default — units sit with the RTA and no demat account is
// needed, which is what most investors here have — but silently now (Audit #11): no
// Physical/Demat control or wording reaches the investor.
// QA I30 / B5 — no plan control here: the server shows only the plans the admin allows
// (Regular only by default), so pinning one here could only empty the list.
const DEFAULT_FILTERS = {
  plan: "",
  sip: "",
  mode: "physical",
  risk: "",
  txn: "",
  idcw: "",
  minAge: "",
  minAum: "",
  minReturn: "",
  minRating: "",
  returnPeriod: "1Y",
  schemeCategory: "",
  subCategory: "",
  category: "",
  amc: "",
};

// Client 2026-10-09 — footer and menu links land here pre-filtered: ?collection=flexi_cap,
// the client's own ?category=equity&sub_category=flexi_cap shape, ?amc=HDFC, or
// ?view=amc_directory for the AMC chooser.
const filtersFromUrl = (params) => ({
  ...DEFAULT_FILTERS,
  category: collectionSlug(params.get("collection") || params.get("sub_category") || ""),
  amc: params.get("amc") || "",
});


/** Section heading + optional "View all" — Kotak har row par yehi rakhta hai. */
const SectionHead = ({ title, accent, subtitle, to }) => (
  <div className="flex items-end justify-between mb-3">
    <div>
      <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[var(--text-primary)]">
        {title} {accent && <span className="text-emerald-600 dark:text-emerald-400">{accent}</span>}
      </h2>
      {subtitle && <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
    </div>
    {to && (
      <Link to={to} className="text-sm font-medium text-emerald-600 hover:text-emerald-700 inline-flex items-center shrink-0">
        View all <MdChevronRight className="text-lg" />
      </Link>
    )}
  </div>
);

// ponytail: native overflow-x-auto + snap — carousel library ya scroll-progress bar nahi.
// Browser ka apna scrollbar/swipe wahi kaam karta hai jo Kotak ka custom bar karta hai.
const Rail = ({ children }) => (
  <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-1 px-1">{children}</div>
);

const ExploreMF = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [params] = useSearchParams();
  const [sort, setSort] = useState(() => (SORTS.some(([v]) => v && v === params.get("sort")) ? params.get("sort") : ""));
  const { data: nfoList = [] } = useQuery({ queryKey: ["nfos"], queryFn: fetchNfos, staleTime: 10 * 60 * 1000 });
  const openNfos = groupNfos(nfoList).open;
  const [filters, setFilters] = useState(() => filtersFromUrl(params));
  const [showAmcs, setShowAmcs] = useState(() => params.get("view") === "amc_directory");
  const navs = useNavMap();

  // A footer link clicked while already on this page changes only the query string — the
  // page does not remount, so the filters have to follow it.
  const urlKey = params.toString();
  useEffect(() => {
    if (!urlKey) return;
    setPage(0);
    setFilters(filtersFromUrl(params));
    if (SORTS.some(([v]) => v && v === params.get("sort"))) setSort(params.get("sort"));
    if (params.get("view") === "amc_directory") setShowAmcs(true);
    document.getElementById("all-funds")?.scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKey]);
  const url = nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list");

  const [sortField, sortOrder] = sort ? sort.split(":") : ["", ""];

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["FUNDS", page, filters, sort],
    queryFn: () =>
      postApi(url, {
        start: page * PAGE_SIZE,
        length: PAGE_SIZE,
        ...filters,
        // The Supports and Income-option controls are one AND-combined list on the server.
        txn: [filters.txn, filters.idcw].filter(Boolean).join(","),
        sort: sortField,
        order: sortOrder,
      }),
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    // 10Y / custom returns: the server is still downloading AMFI's NAV history (~2-3 min).
    refetchInterval: (q) => (q.state.data?.data?.returnsPending ? 10000 : false),
  });

  // MH2 — "Funds for You" reads the saved risk profile and the admin's ceilings (same query
  // key as the Advisor), so it only exists for a signed-in investor who has one.
  const { data: investorData } = useSelector((state) => state.investorData);
  const profile = canonicalRisk(investorData?.riskProfile?.profile || investorData?.risk_profile?.profile);
  const { data: policy = DEFAULT_RISK_POLICY } = useQuery({
    queryKey: ["riskPolicy"],
    queryFn: () => getApi(laravelUrl("/risk-policy")).catch(() => null),
    select: (res) => res?.data || DEFAULT_RISK_POLICY,
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(profile),
  });
  const allowedRisks = allowedRiskLevels(profile, policy);

  // Client 2026-12-08 — "Don't know where to start?" is for newcomers: hidden once the investor
  // has any order (BSE history) or any platform order (Laravel). Same query keys as the MF
  // dashboard, so usually served from cache. Hidden while loading so it does not flash.
  const token = useSelector((state) => state.auth.token);
  const ucc = investorData?.kyc?.ucc_code;
  const on = !!token && !!ucc;
  const { data: bseOrders = [], isPending: bsePending } = useQuery({
    queryKey: ["mfOrderHistory", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc }),
    select: (res) => (Array.isArray(res?.data?.orders) ? res.data.orders : []),
    enabled: on,
  });
  const { data: platformOrders = [], isPending: platformPending } = useQuery({
    queryKey: ["investedFunds"],
    queryFn: () => getApiWithToken(laravelUrl(import.meta.env.VITE_GET_FUNDLIST)),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
    enabled: on,
  });
  const hasTransacted = on && (bsePending || platformPending || bseOrders.length > 0 || platformOrders.length > 0);

  const curated = useQueries({
    queries: CURATED.map((c) => ({
      queryKey: ["FUNDS_CURATED", c.key, c.forYou ? allowedRisks.join(",") : ""],
      queryFn: () =>
        c.trending
          ? getApi(laravelUrl("/trending-schemes"))
          : postApi(url, {
              start: 0,
              length: c.length || 8,
              ...DEFAULT_FILTERS,
              category: c.collection || "",
              risk: c.forYou ? allowedRisks.join(",") : "",
              sort: c.sort.split(":")[0] || "",
              order: c.sort.split(":")[1] || "",
            }),
      enabled: !c.forYou || allowedRisks.length > 0,
      retry: c.trending ? false : undefined,
      staleTime: 10 * 60 * 1000,
    })),
  });
  // Each row's cards: the endpoint's own shape, narrowed by the row's rule, eight at most.
  const curatedRows = (c, i) => {
    const res = curated[i]?.data;
    if (c.trending) {
      // { status, data: [{ scheme_code, scheme_name, orders }] } — opened by its BSE code.
      return (Array.isArray(res?.data) ? res.data : []).slice(0, 8).map((t) => ({ name: t.scheme_name, scheme_bse_code: t.scheme_code, nav_loaded: true }));
    }
    let rows = res?.data?.lists || [];
    if (c.forYou) rows = rows.filter((f) => serverSuitability(profile, f, policy).ok);
    if (c.pick) rows = c.pick(rows);
    return rows.slice(0, 8);
  };

  const funds = data?.data?.lists || [];
  // `total` is the size of the FILTERED set, counted across the whole catalogue before the
  // page is cut — so the count and the page count are both honest.
  const total = Number(data?.data?.total ?? data?.data?.count ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const facets = data?.data?.facets || [];
  const returnsPending = data?.data?.returnsPending === true;

  // Audit #11 — picking a category narrows the sub-categories to the ones under it; with no
  // category picked every sub-category is on offer.
  const subOptions = useMemo(() => {
    const picked = facets.find((f) => f.category === filters.schemeCategory);
    if (picked) return picked.subCategories;
    return [...new Set(facets.flatMap((f) => f.subCategories))].sort((a, b) => a.localeCompare(b));
  }, [facets, filters.schemeCategory]);

  const optionsFor = (f) => {
    if (f.facet === "category") return [["", f.any], ...facets.map((x) => [x.category, x.category])];
    if (f.facet === "sub") return [["", f.any], ...subOptions.map((s) => [s, s])];
    return f.options;
  };

  // Sorting now happens server-side over the whole filtered catalogue and comes back
  // already ordered, so this page renders what it was given.
  const shown = funds;

  // Below xl the sidebar folds away behind a button, so the list starts near the top (QA I65).
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [subSearch, setSubSearch] = useState("");

  const setFilter = (key, value) => {
    setPage(0);
    // Owner 2026-12-08 — picking a return period ranks by it (highest first), % box or not;
    // it lands in the Sort select, so it shows and can be changed.
    if (key === "returnPeriod") setSort(`returns_${String(value).toLowerCase()}:desc`);
    setFilters((f) => {
      const next = { ...f, [key]: value };
      // Sub-categories that do not exist under the new category would match nothing.
      if (key === "schemeCategory" && value) {
        const subs = facets.find((x) => x.category === value)?.subCategories || [];
        next.subCategory = f.subCategory.split(",").filter((x) => subs.includes(x)).join(",");
      }
      return next;
    });
  };

  const pickCollection = (slug) => {
    setFilter("category", filters.category === slug ? "" : slug);
    document.getElementById("all-funds")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeFilters = Object.entries(filters).filter(([k, v]) => v !== DEFAULT_FILTERS[k]).length;
  const narrowed = Boolean(sort) || activeFilters > 0;
  const clearAll = () => {
    setFilters(DEFAULT_FILTERS);
    setSort("");
    setPage(0);
  };

  const openFund = (f) => {
    if (f?.sip_allowed === true) {
      toastInfo(f.minSip ? `SIP available — from ₹${f.minSip}/month` : "SIP available on this fund");
    }
    // Audit #1 — ISIN in the address bar; the exact BSE code rides in router state.
    navigate(fundPath(f.scheme_isin, f.scheme_bse_code), { state: { code: f.scheme_bse_code } });
  };

  // One fund card for every rail on this page.
  const railCard = (f) => (
    <button
      key={`rail-${f.scheme_isin}-${f.scheme_bse_code}`}
      onClick={() => openFund(f)}
      className="snap-start shrink-0 w-52 text-left rounded-lg p-4 bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] hover:border-slate-300 dark:hover:border-slate-600 transition"
    >
      <AmcMark name={f.name} className="h-9 w-9" />
      <p className="text-sm font-semibold mt-3 line-clamp-2 min-h-10 text-slate-900 dark:text-[var(--text-primary)]">
        {titleCase(f.name) || "—"}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1 line-clamp-1">{f.scheme_amc_name || "Mutual Fund"}</p>
      {f.scheme_isin && (
        <p className="text-[10px] font-mono text-slate-400 dark:text-[var(--text-secondary)] mt-0.5">{f.scheme_isin}</p>
      )}
      <FundBadges fund={f} className="mt-2" />
      <p className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] mt-3">
        {navLabel(f, navs)}
      </p>
      <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1">{navDate(f, navs) || ""}</p>
    </button>
  );

  // Audit #11 — the same targets the fund page's own buttons use: its Invest Now modal (opened
  // on arrival, with the exact code in router state and only the ISIN in the address bar), and
  // the SIP setup page handed the fund so it opens filled in.
  const invest = (f) =>
    navigate(fundPath(f.scheme_isin, f.scheme_bse_code), { state: { code: f.scheme_bse_code, buy: true } });

  const startSip = (f) =>
    navigate(fundSipPath(f.scheme_isin, f.scheme_bse_code), {
      state: {
        fund: {
          name: f.name,
          scheme_bse_code: f.scheme_bse_code,
          scheme_isin: f.scheme_isin,
          minSip: f.minSip,
          nav: f.nav,
        },
      },
    });

  const filterClass = (f) =>
    `border rounded-xl px-3 py-2 text-sm shadow-sm dark:bg-[var(--white-10)] dark:border-[var(--border-color)] ${
      // Green means "you narrowed this", so compare against the default rather than against
      // empty — otherwise the return period would be green before anyone touches it.
      filters[f.key] !== DEFAULT_FILTERS[f.key]
        ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:text-emerald-300"
        : "border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)]"
    }`;

  return (
    <div className="w-full py-6 px-5 md:px-10 lg:px-14">
      {/* Client 2026-12-08 — the in-page search box is gone; the global search in the header
          already finds schemes. */}
      {/* Kotak ki tarah: bayen taraf fund rail, dayen taraf SIP promo */}
      <div className={`grid gap-6 mb-8 ${hasTransacted ? "" : "lg:grid-cols-[minmax(0,1fr)_320px]"}`}>
        <div className="min-w-0">
          {/* ponytail: "Top performing" nahi — master-scheme-list har row par
              returns null deta hai (mapScheme), to ranking banti hi nahi. Returns
              list par aane lagen to yahi rail sort kar ke naam badal dena. */}
          <SectionHead title="Funds to explore" to="#all-funds" />
          {isLoading ? (
            <div className="h-44 rounded-2xl bg-slate-100 dark:bg-[var(--white-10)] animate-pulse" />
          ) : (
            <Rail>
              {funds.slice(0, 8).map(railCard)}
            </Rail>
          )}
        </div>

        {/* Neo ke side panels flat hote hain — gradient hata diya, hairline hi separator hai. */}
        {!hasTransacted && <aside className="rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] p-6 flex flex-col items-center justify-center text-center">
          <div className="mb-3 flex justify-center text-blue-600 dark:text-blue-400" aria-hidden="true"><Rocket size={48} /></div>
          <p className="font-semibold text-slate-900 dark:text-[var(--text-primary)]">Don&apos;t know where to start?</p>
          {/* Was a link straight to /mutual_fund/sip-setup, which passes no fund — so the
              setup page sent BSE an empty src_scheme and every SIP registration failed.
              A SIP starts from a fund, so send them to the list. */}
          {/* This card asks exactly the question the robo advisor answers, and /advisor
              had no entry point anywhere a signed-in investor could see. */}
          <Link
            to="/advisor"
            className="mt-4 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
          >
            Try Wealthcrop Asset Navigator
          </Link>
          <a
            href="#all-funds"
            className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Browse funds to SIP
          </a>
        </aside>}
      </div>

      {CURATED.map((c, i) => {
        const rows = curatedRows(c, i);
        // A disabled query (no profile) is "pending" but never loads, so isLoading is the test.
        if (!curated[i]?.isLoading && !rows.length) return null;
        const subtitle = c.forYou ? (
          <>
            Matched to your {profile?.toLowerCase()} risk profile and the SEBI riskometer.{" "}
            <Link to="/risk" className="text-emerald-700 dark:text-emerald-400 hover:underline">Edit profile</Link>
          </>
        ) : c.subtitle;
        const viewAll = c.collection
          ? `?collection=${c.collection}${c.sort ? `&sort=${c.sort}` : ""}`
          : c.trending || c.forYou ? undefined : `?sort=${c.sort}`;
        return (
          <div key={c.key} className="mb-8">
            <SectionHead title={c.title} subtitle={subtitle} to={viewAll} />
            {curated[i].isLoading ? (
              <div className="h-44 rounded-2xl bg-slate-100 dark:bg-[var(--white-10)] animate-pulse" />
            ) : (
              <Rail>{rows.map(railCard)}</Rail>
            )}
          </div>
        );
      })}

      {/* The "Mutual Fund combos" rail was removed on the client's instruction (ticket 9),
          and the /baskets fetch that fed it went with it — it was an authenticated request
          fired on every visit to Explore, including by logged-out visitors. Baskets
          themselves are untouched and still live at /baskets. */}

      <div className="mb-8">
        <SectionHead title="New Fund Offer (NFO)" to="/nfo" />
        {openNfos.length ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {openNfos.slice(0, 2).map((n) => (
              <NfoCard key={n.id} nfo={n} status="open" />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl p-6 bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] text-sm text-slate-500 dark:text-[var(--text-secondary)] text-center">
            No NFOs are open right now.
          </div>
        )}
      </div>

      <div className="mb-10">
        <SectionHead title="Collections to get you started" subtitle={COLLECTIONS_NOTE} />
        <Rail>
          {[...collections, { name: "Top AMCs", slug: "__amcs", icon: <FaLandmark size={22} className="text-sky-500" /> }].map((item) => {
            if (item.slug === "__amcs") {
              return (
                <button
                  key={item.slug}
                  onClick={() => setShowAmcs((v) => !v)}
                  aria-expanded={showAmcs}
                  className="snap-start shrink-0 w-24 flex flex-col items-center gap-2 group"
                >
                  <div
                    className={`w-16 h-16 rounded-full bg-white dark:bg-[var(--card-bg)] border shadow-sm flex items-center justify-center group-hover:shadow-md transition ${
                      showAmcs || filters.amc ? "border-emerald-500 ring-2 ring-emerald-500/40" : "border-slate-200 dark:border-[var(--border-color)]"
                    }`}
                  >
                    {item.icon}
                  </div>
                  <p className="text-xs font-medium text-center leading-tight text-slate-700 dark:text-[var(--text-secondary)]">{item.name}</p>
                </button>
              );
            }
            const on = filters.category === item.slug;
            return (
              <button
                key={item.slug}
                onClick={() => pickCollection(item.slug)}
                aria-pressed={on}
                className="snap-start shrink-0 w-24 flex flex-col items-center gap-2 group"
              >
                <div
                  className={`w-16 h-16 rounded-full bg-white dark:bg-[var(--card-bg)] border shadow-sm flex items-center justify-center group-hover:shadow-md transition ${
                    on ? "border-emerald-500 ring-2 ring-emerald-500/40" : "border-slate-200 dark:border-[var(--border-color)]"
                  }`}
                >
                  {item.icon}
                </div>
                <p className="text-xs font-medium text-center leading-tight text-slate-700 dark:text-[var(--text-secondary)]">{item.name}</p>
              </button>
            );
          })}
        </Rail>
        {showAmcs && (
          <div className="flex flex-wrap gap-2 mt-3">
            {TOP_AMCS.map(([label, term]) => {
              const on = filters.amc === term;
              return (
                <button
                  key={term}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setFilter("amc", on ? "" : term);
                    document.getElementById("all-funds")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium transition ${
                    on
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "border-slate-200 dark:border-[var(--border-color)] text-slate-700 dark:text-[var(--text-secondary)] hover:border-emerald-400"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div id="all-funds" className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-4 scroll-mt-24">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Funds Directory</h2>
          {/* Audit #11 — this used to say "Loading catalogue…" whenever nothing matched. */}
          <p className="text-sm text-slate-500 dark:text-[var(--text-secondary)] mt-1">
            {isLoading ? "Loading catalogue…" : `${total.toLocaleString("en-IN")} ${total === 1 ? "scheme" : "schemes"} found`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => {
              setPage(0);
              setSort(e.target.value);
            }}
            className={`border rounded-xl px-3 py-2 text-sm shadow-sm dark:bg-[var(--white-10)] dark:border-[var(--border-color)] ${
              sort ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:text-emerald-300" : "border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)]"
            }`}
          >
            {SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={clearAll}
            disabled={!narrowed}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[var(--border-color)] text-sm font-medium text-slate-700 dark:text-[var(--text-primary)] disabled:opacity-40"
          >
            Clear filters
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
        className="xl:hidden mb-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-[var(--border-color)] text-sm font-medium text-slate-700 dark:text-[var(--text-primary)]"
      >
        <SlidersHorizontal size={16} /> Filter &amp; Refine Schemes{activeFilters ? ` (${activeFilters} active)` : ""}
      </button>

      {/* Owner 2026-12-08 — Kotak Cherry's layout: filters in a left sidebar (chips, a searchable
          sub-category list), the funds as rows with NAV / return / risk columns beside them. */}
      <div className="xl:grid xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-6 xl:items-start">
      <aside
        className={`${filtersOpen ? "" : "hidden"} xl:block mb-5 xl:mb-0 xl:sticky xl:top-24 rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] p-4 space-y-5`}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)]">
            Filters
            {activeFilters > 0 && (
              <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] text-white">{activeFilters}</span>
            )}
          </p>
          <button type="button" onClick={clearAll} disabled={!narrowed} className="text-xs font-medium text-blue-700 dark:text-blue-400 disabled:opacity-40">
            Clear all
          </button>
        </div>
        {FILTER_GROUPS.map((group) => (
          <section key={group.title}>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">{group.title}</h3>
            <div className="space-y-3">
              {group.filters.map((f) => {
                const opts = f.input ? [] : optionsFor(f);
                const control = f.input ? (
                  <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-[var(--text-secondary)]">
                    <input
                      type="number"
                      min="0"
                      inputMode="decimal"
                      aria-label={f.label}
                      list={f.presets ? `${f.key}-presets` : undefined}
                      placeholder={f.placeholder}
                      value={filters[f.key]}
                      onChange={(e) => setFilter(f.key, e.target.value)}
                      className={`w-24 ${filterClass(f)}`}
                    />
                    {f.suffix}
                    {f.presets && (
                      <datalist id={`${f.key}-presets`}>
                        {f.presets.map((v) => (
                          <option key={v} value={v} />
                        ))}
                      </datalist>
                    )}
                  </label>
                ) : f.chips ? (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={f.label}>
                    {opts
                      .filter(([value]) => value)
                      .map(([value, label]) => {
                        const on = filters[f.key] === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setFilter(f.key, on ? "" : value)}
                            className={`px-2.5 py-1 rounded-full border text-xs transition ${
                              on
                                ? "bg-blue-600 border-blue-600 text-white"
                                : "border-slate-200 dark:border-[var(--border-color)] text-slate-600 dark:text-[var(--text-secondary)] hover:border-blue-400"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                  </div>
                ) : f.list ? (
                  // Multi-select: the ticked sub-categories travel as one comma list (no facet
                  // name has a comma); the server matches any of them.
                  <div>
                    <input
                      type="search"
                      aria-label={`Search ${f.label}`}
                      placeholder="Search by name..."
                      value={subSearch}
                      onChange={(e) => setSubSearch(e.target.value)}
                      className="w-full border rounded-xl px-3 py-1.5 text-sm border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--white-10)]"
                    />
                    <div className="mt-2 max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {opts
                        .filter(([value, label]) => value && label.toLowerCase().includes(subSearch.trim().toLowerCase()))
                        .map(([value, label]) => {
                          const picked = filters[f.key] ? filters[f.key].split(",") : [];
                          const on = picked.includes(value);
                          return (
                            <label key={value} className="flex items-start gap-2 text-sm text-slate-700 dark:text-[var(--text-primary)] cursor-pointer">
                              <input type="checkbox" checked={on} onChange={() => setFilter(f.key, (on ? picked.filter((x) => x !== value) : [...picked, value]).join(","))} className="mt-0.5 accent-blue-600" />
                              {label}
                            </label>
                          );
                        })}
                      {!subOptions.length && <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)]">None to show</p>}
                    </div>
                  </div>
                ) : (
                  <select
                    aria-label={f.label}
                    value={filters[f.key]}
                    onChange={(e) => setFilter(f.key, e.target.value)}
                    className={`w-full ${filterClass(f)}`}
                  >
                    {opts.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                );
                return (
                  <div key={f.key}>
                    {group.filters.length > 1 && !f.input && (
                      <p className="mb-1 text-xs text-slate-500 dark:text-[var(--text-secondary)]">{f.label}</p>
                    )}
                    {control}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </aside>

      <div className="min-w-0">
      {returnsPending && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          Calculating 10Y returns from AMFI's NAV history. The first time takes 2-3 minutes; this list updates on its own.
        </p>
      )}
      {isLoading ? (
        FundListSkeleton()
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] divide-y divide-slate-200 dark:divide-[var(--border-color)] overflow-hidden">
          {/* The row is a flex container: a button that fills it, and the actions beside that. */}
          {shown.map((fund) => {
            const key = `${fund.scheme_isin}|${fund.scheme_bse_code}`;
            return (
              <div
                key={key}
                className="w-full flex flex-wrap sm:flex-nowrap items-center gap-x-3 px-4 transition hover:bg-slate-50 dark:bg-transparent dark:hover:bg-[var(--white-5)]"
              >
                <button
                  onClick={() => openFund(fund)}
                  className="min-w-0 flex-1 text-left flex items-center gap-3 py-3"
                >
                  <AmcMark name={fund.name} className="h-9 w-9 shrink-0" />

                  <div className="min-w-[9rem] flex-1">
                    <p className="text-sm font-medium leading-snug line-clamp-2 text-slate-900 dark:text-[var(--text-primary)]">
                      {titleCase(fund.name) || "—"}
                    </p>
                    {/* Audit #1 — the ISIN, small, under the name: what the investor sees on their CAS. */}
                    <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-0.5 line-clamp-1 flex items-center gap-1.5">
                      {fund.fundRating > 0 && (
                        <span className="inline-flex text-amber-400" aria-label={`Rated ${fund.fundRating} of 5`}>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star key={i} size={10} fill={i <= fund.fundRating ? "currentColor" : "none"} />
                          ))}
                        </span>
                      )}
                      <span className="truncate">
                        {fund.scheme_isin && <span className="font-mono">{fund.scheme_isin} · </span>}
                        {fund.subType || fund.category || "Mutual Fund"}
                      </span>
                    </p>
                    <FundBadges fund={fund} showRisk={false} showPlan={false} className="mt-1.5" />
                  </div>

                  {/* Columns: NAV, the return for the period picked in the filters, fund size, risk. */}
                  <div className="hidden lg:block w-28 shrink-0 text-right">
                    <p className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)]">{navLabel(fund, navs)}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-0.5">{navDate(fund, navs) || ""}</p>
                  </div>
                  {(() => {
                    // A return sort ("5Y return: high to low") shows the period it ranks by.
                    const p = sortField.startsWith("returns_") ? sortField.slice(8).toUpperCase() : filters.returnPeriod;
                    const r = p === "10Y" ? fund.periodReturn : p === "INCEPTION" ? fund.returns?.inception : fund.returns?.[p];
                    return (
                      <div className="w-24 shrink-0 text-right">
                        <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">{p === "INCEPTION" ? "Since inception" : `${p} return`}</p>
                        <p
                          className={`text-sm font-semibold inline-flex items-center gap-0.5 ${
                            r == null ? "text-slate-400" : r >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {r != null && (r >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                          {r == null ? "—" : fmtPct(Math.abs(r))}
                        </p>
                      </div>
                    );
                  })()}
                  <div className="hidden md:block w-24 shrink-0 text-right">
                    <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">Fund size</p>
                    <p className="text-sm text-slate-900 dark:text-[var(--text-primary)]">
                      {fund.aum > 0 ? `₹${Number(fund.aum).toLocaleString("en-IN", { maximumFractionDigits: 0 })} Cr` : "—"}
                    </p>
                  </div>
                  <div className="hidden sm:block w-28 shrink-0">
                    <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">Risk</p>
                    <p className="text-sm text-slate-900 dark:text-[var(--text-primary)]">{fund.risk || "—"}</p>
                  </div>

                  <MdChevronRight className="text-xl shrink-0 text-slate-400 dark:text-[var(--text-secondary)]" />
                </button>

                {/* Audit #11 — Invest Now / Start SIP / Add to basket on the card itself. Start
                    SIP only where BSE says the scheme takes one, as on the fund page.
                    Compliance #31 — a Direct plan gets the reason instead of buy actions. */}
                {isDirectPlan(fund) ? (
                  <p className="w-full sm:w-36 pb-3 sm:py-3 shrink-0 text-[11px] text-amber-700 dark:text-amber-400">
                    {DIRECT_NOT_OFFERED}
                  </p>
                ) : (
                <div className="w-full sm:w-auto flex sm:flex-col gap-1.5 pb-3 sm:py-3 shrink-0">
                  {fund.txn?.lumpsum !== false && (
                    <button
                      type="button"
                      onClick={() => invest(fund)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                    >
                      Invest Now
                    </button>
                  )}
                  {fund.sip_allowed === true && (
                    <button
                      type="button"
                      onClick={() => startSip(fund)}
                      className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 text-xs font-medium hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                    >
                      Start SIP
                    </button>
                  )}
                  <AddToBasket fund={fund} />
                </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!isLoading && !funds.length && (
        <div className="text-center text-gray-500 dark:text-[var(--text-secondary)] py-10">
          <p>{narrowed ? "No funds match these filters." : "No funds to show right now."}</p>
          {narrowed && (
            <button type="button" onClick={clearAll} className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline">
              Clear filters
            </button>
          )}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-3 mt-8">
          <button
            disabled={page === 0 || isFetching}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="px-4 py-2 rounded-xl border text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-gray-500">
            Page {page + 1} of {pageCount}
          </span>
          <button
            disabled={page + 1 >= pageCount || isFetching}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 rounded-xl border text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
      </div>
      </div>

      {/* SP1 — the operational FAQs on the fund list too. */}
      <FaqList className="mt-10" />
    </div>
  );
};

export default ExploreMF;
