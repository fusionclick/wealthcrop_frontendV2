import { useMemo, useState, useEffect } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getApiWithToken, postApiWithToken } from "../../api/api";
import { fetchStockChart } from "../../api/marketApi";
import { laravelUrl, nodeUrl, mergePortfolio, combinePortfolio, fundBuyPath } from "../../utils/nodeApi";
import { useNavMap, liveNav } from "../../utils/navSocket";
import { ensureExternalNav } from "../../utils/externalNav";
import { SETTLED, classifyFlow, flowsFromOrders, parseFlowDate, xirr } from "../../utils/xirr";
import { benchmarkXirr, compositeCandles, fundBucket } from "../../utils/portfolioAnalytics";
import { metricsQuery } from "../../hooks/portfolioMetricsQuery";
import CasImport from "../../components/mutual_fund/CasImport";
import { useActiveSipCount } from "../../hooks/useActiveSipCount";
import FundDashboardSkeleton from "../../components/ui/skeleton/main/FundDashboardSkeleton";
import { titleCase } from "../../utils/schemeName"; // QA I31

/**
 * Client 2026-12-09 — "My Portfolio" mockup (my-portfolio-with-benchmark): Combined / Internal /
 * External view, hero summary, composite benchmark with alpha and beta, and expandable scheme
 * cards with their cash flows and own benchmark.
 *
 * Every figure is the investor's own: XIRR from settled orders (internal) and each external
 * holding's purchase (its date + amount), the composite from Node /portfolio-metrics (each
 * fund's own benchmark, weighted by what is held). Alpha = your XIRR − the composite's XIRR on
 * the same cash flows; beta = the current holdings' daily moves against the composite.
 */

const EXTERNAL_URL = () => laravelUrl(import.meta.env.VITE_EXTERNAL_MF || "/portfolio/mf/external");
const money = (n, d = 2) => (n == null ? "—" : `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d })}`);
const signed = (n, unit = "%") => (n == null || !Number.isFinite(n) ? "—" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}${unit}`);
const tone = (n) => (n == null ? "text-slate-900 dark:text-[var(--text-primary)]" : n >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d) => (d ? `${String(d.getDate()).padStart(2, "0")}-${MONTHS[d.getMonth()]}-${d.getFullYear()}` : "—");
const units3 = (u) => Number(u).toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

// Same key combinePortfolio gives a row with a code, so orders and external buys find their row.
const codeKey = (c) => {
  const s = String(c || "").trim().toUpperCase();
  return s ? `c:${s}` : null;
};
// An external holding is one purchase: its amount, on the date it was bought.
const externalBuy = (r) => ({
  status: "ALLOTTED",
  type: "p",
  date: r.purchased_at,
  amount: Number(r.invested_amount) || 0,
  units: Number(r.units) || 0,
  nav: Number(r.units) > 0 ? Number(r.invested_amount) / Number(r.units) : 0,
  external: true,
  key: codeKey(r.scheme_bse_code || r.scheme_isin),
});
// A dated purchase missing would leave its value in the XIRR with no cost against it.
const undated = (list) => list.filter((o) => o.external && o.amount > 0 && !parseFlowDate(o.date)).length;
const rateOf = (list, value) => (value == null || undated(list) ? null : xirr(flowsFromOrders(list, value)));
const toHoldings = (rows) =>
  rows.filter((r) => Number(r.units) > 0).map((r) => ({ isin: r.scheme_isin || "", scheme_code: r.scheme_bse_code || "", name: r.name, category: r.category, units: Number(r.units) }));

const BUCKET_COLOURS = { "Equity funds": "bg-[var(--accent)]", Debt: "bg-teal-500", Gold: "bg-amber-500", Cash: "bg-slate-400", Other: "bg-purple-500" };
const VIEWS = [
  ["all", "Combined"],
  ["internal", "Internal"],
  ["external", "External"],
];

const CombinedMF = () => {
  const navigate = useNavigate();
  const navs = useNavMap();
  const qc = useQueryClient();
  const [sortBy, setSortBy] = useState("amount");
  const [filter, setFilter] = useState("all");
  const [showCas, setShowCas] = useState(false);
  const { data: investorData } = useSelector((state) => state.investorData);
  const ucc = investorData?.kyc?.ucc_code;

  // ponytail: queryKeys wahi hain jo Dashboard, Internal aur External pages use karte hain —
  // React Query cache se aata hai, is page ke liye nayi request nahi.
  const { data: laravelOrders = [], isLoading: l1 } = useQuery({
    queryKey: ["investedFunds"],
    queryFn: () => getApiWithToken(laravelUrl(import.meta.env.VITE_GET_FUNDLIST)),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });
  const { data: bseHoldings = [], isLoading: l2 } = useQuery({
    queryKey: ["bsePortfolio", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/getClientPortfolio"), { data: { ucc } }),
    select: (res) => res?.data?.holdings || [],
    enabled: !!ucc,
  });
  const { data: externalRows = [], isLoading: l3 } = useQuery({
    queryKey: ["externalMf"],
    queryFn: () => getApiWithToken(EXTERNAL_URL()),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });
  const { data: orders = [] } = useQuery({
    queryKey: ["mfOrderHistory", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc }),
    select: (res) => (Array.isArray(res?.data?.orders) ? res.data.orders : []),
    enabled: !!ucc,
  });
  const { activeSipCount, activeSipMonthly } = useActiveSipCount(ucc);

  // published NAV catalogue se backfill — formula AMC ki taraf calculate hoti hai
  useEffect(() => {
    let cancelled = false;
    const need = externalRows.filter((r) => !r.scheme_isin || !(Number(r.nav) > 0));
    if (!need.length) return undefined;
    (async () => {
      let patched = 0;
      for (const row of need) {
        if (cancelled) return;
        const res = await ensureExternalNav(row, navs);
        if (res.patched) patched += 1;
      }
      if (!cancelled && patched > 0) qc.invalidateQueries({ queryKey: ["externalMf"] });
    })();
    return () => {
      cancelled = true;
    };
  }, [externalRows, navs, qc]);

  const internal = useMemo(() => mergePortfolio(laravelOrders, bseHoldings), [laravelOrders, bseHoldings]);
  const combined = useMemo(() => combinePortfolio(internal, externalRows, (row) => liveNav(row, navs)), [internal, externalRows, navs]);

  // Cash flows of the view: internal orders, external purchases, or both.
  const internalFlows = useMemo(() => orders.map((o) => ({ ...o, key: codeKey(o.scheme_bse_code) })), [orders]);
  const externalFlows = useMemo(() => externalRows.map(externalBuy), [externalRows]);
  const viewFlows = useMemo(
    () => (filter === "internal" ? internalFlows : filter === "external" ? externalFlows : [...internalFlows, ...externalFlows]),
    [filter, internalFlows, externalFlows]
  );
  const flowsByKey = useMemo(() => {
    const m = new Map();
    for (const o of [...internalFlows, ...externalFlows]) if (o.key) m.set(o.key, [...(m.get(o.key) || []), o]);
    return m;
  }, [internalFlows, externalFlows]);

  const inView = useMemo(() => (filter === "all" ? combined.rows : combined.rows.filter((r) => r.sources.includes(filter))), [combined, filter]);
  const shown = useMemo(
    () =>
      [...inView].sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "returns") {
          const p = (r) => (r.invested && r.current != null ? (r.current - r.invested) / r.invested : -Infinity);
          return p(b) - p(a);
        }
        return b.invested - a.invested;
      }),
    [inView, sortBy]
  );

  // Asset allocation of the view at market value — what the composite is weighted by.
  const allocation = useMemo(() => {
    const by = {};
    inView.forEach((r) => {
      if (r.current > 0) by[fundBucket(r.category, r.name)] = (by[fundBucket(r.category, r.name)] || 0) + r.current;
    });
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    return Object.entries(by)
      .map(([name, value]) => ({ name: name === "Equity funds" ? "Equity" : name, key: name, value, pct: total ? (value / total) * 100 : 0 }))
      .sort((a, b) => b.pct - a.pct);
  }, [inView]);

  const t = filter === "all" ? combined.totals : combined[filter];
  const viewValue = t.current;
  const yourXirr = useMemo(() => rateOf(viewFlows, viewValue), [viewFlows, viewValue]);
  const missingDates = undated(viewFlows);
  // mergePortfolio leaves unsettled orders out; say so rather than let them vanish.
  const pending = useMemo(
    () => laravelOrders.filter((o) => !SETTLED.test(String(o?.status || "")) && !/reject|fail|cancel/i.test(String(o?.status || ""))),
    [laravelOrders]
  );
  const pendingOrders = filter === "external" ? 0 : pending.length;

  // Composite benchmark of the view (Node /portfolio-metrics), Nifty 50 when no fund has one.
  const holdings = useMemo(() => toHoldings(inView), [inView]);
  const { data: metrics, isFetching: metricsLoading } = useQuery(metricsQuery(holdings));
  const composite = metrics?.composite?.series?.length ? metrics.composite : null;
  const { data: nifty = [] } = useQuery({
    queryKey: ["niftyHistory10y"],
    queryFn: () => fetchStockChart("NIFTY", "10y", "1d"),
    select: (res) => (Array.isArray(res?.data) ? res.data : []),
    staleTime: 60 * 60 * 1000,
    retry: false,
    enabled: !composite && !metricsLoading && holdings.length > 0,
  });
  const bench = useMemo(
    () => (missingDates ? null : benchmarkXirr(viewFlows, composite ? compositeCandles(composite) : nifty)),
    [viewFlows, composite, nifty, missingDates]
  );
  const alpha = yourXirr == null || bench == null ? null : yourXirr - bench.xirr;

  if (l1 || l2 || l3) return <FundDashboardSkeleton />;

  const viewLabel = VIEWS.find(([k]) => k === filter)[1];
  const muted = "text-[11px] text-slate-500 dark:text-[var(--text-secondary)]";

  return (
    <div className="p-4 sm:p-6 min-h-screen bg-slate-50 dark:bg-[var(--app-bg)]">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Breadcrumb + title */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[var(--border-color)]">
          <div>
            <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)]">
              Mutual Funds / <span className="font-medium text-[var(--accent)]">My Portfolio</span>
            </p>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-[var(--text-primary)]">My Portfolio</h1>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)]">
            {viewLabel} View
          </span>
        </div>

        {/* View switch + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-2 rounded-lg bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)]">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[var(--white-10)]" role="tablist">
            {VIEWS.map(([k, name]) => {
              const n = k === "all" ? combined.rows.length : combined.rows.filter((r) => r.sources.includes(k)).length;
              return (
                <button
                  key={k}
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => setFilter(k)}
                  className={`px-4 py-2 rounded-md text-xs font-medium transition-colors ${
                    filter === k ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "text-slate-600 hover:text-slate-900 dark:text-[var(--text-secondary)] dark:hover:text-white"
                  }`}
                >
                  {name} ({n})
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCas(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:border-[var(--accent)] hover:text-[var(--accent)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)]"
            >
              Sync CAS
            </button>
            <button onClick={() => navigate("/user/mutual_fund/explore")} className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-[var(--accent-fg)]">
              + Invest More
            </button>
          </div>
        </div>

        <CasImport
          open={showCas}
          onClose={() => setShowCas(false)}
          existing={externalRows}
          onSave={(payload) => postApiWithToken(EXTERNAL_URL(), payload)}
          onDone={() => qc.invalidateQueries({ queryKey: ["externalMf"] })}
        />

        {!combined.rows.length ? (
          <div className="text-center py-16 border border-dashed rounded-lg dark:border-[var(--border-color)]">
            <p className="text-sm font-medium">Abhi koi holding nahi</p>
            <p className="text-xs text-slate-500 mt-1">Fund khareedo, ya CAS sync karke apni purani holdings lao.</p>
            <div className="flex gap-2 justify-center mt-4">
              <button onClick={() => navigate("/user/mutual_fund/explore")} className="px-4 py-2 rounded-lg text-xs bg-[var(--accent)] hover:bg-[var(--accent-strong)] text-[var(--accent-fg)]">
                Explore Funds
              </button>
              <button onClick={() => setShowCas(true)} className="px-4 py-2 border rounded-lg text-xs dark:border-[var(--border-color)]">
                Sync CAS
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Hero summary */}
              <div className="lg:col-span-2 rounded-lg p-6 bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] flex flex-col gap-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">
                      {filter === "all" ? "Combined" : filter === "internal" ? "Internal (WealthCrop)" : "External"} Portfolio Net Worth
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      {inView.length} scheme{inView.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="text-3xl font-semibold mt-1 text-slate-900 dark:text-[var(--text-primary)]">{money(t.current)}</p>
                  {pendingOrders > 0 && (
                    <a href="#pending-orders" className="block text-[11px] text-[var(--accent)] mt-1 hover:underline">
                      {pendingOrders} order{pendingOrders === 1 ? "" : "s"} awaiting allotment — not counted until units are allotted ↓
                    </a>
                  )}
                  {combined.unpriced > 0 && (
                    <p className="text-[11px] text-amber-600 mt-1">{combined.unpriced} holding(s) ki valuation unavailable hai — total aur P&amp;L unavailable.</p>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-[var(--border-color)]">
                  <Stat label="Invested Cost" value={money(t.invested)} />
                  <Stat
                    label="Total Profit / Loss"
                    value={t.pnl == null ? "—" : `${t.pnl >= 0 ? "+" : "−"}${money(Math.abs(t.pnl))}`}
                    sub={t.pnlPct == null ? null : `${signed(t.pnlPct)} ABS`}
                    good={t.pnl}
                  />
                  <Stat
                    label="Portfolio XIRR"
                    value={yourXirr == null ? "—" : `${yourXirr.toFixed(2)}%`}
                    sub={yourXirr == null ? (missingDates ? `${missingDates} external without purchase date` : "Not enough settled orders") : "p.a., money-weighted"}
                    good={yourXirr}
                  />
                  <Stat
                    label="Active Monthly SIPs"
                    value={filter === "external" ? "—" : activeSipCount == null ? "…" : `${activeSipCount} Scheme${activeSipCount === 1 ? "" : "s"}`}
                    sub={filter === "external" ? "Not tracked outside WealthCrop" : activeSipMonthly ? `${money(activeSipMonthly, 0)} / month` : null}
                  />
                </div>
                {allocation.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 dark:border-[var(--border-color)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">Asset Allocation</span>
                      <span className={muted}>at market value</span>
                    </div>
                    <div className="w-full h-2 mt-2 rounded-full overflow-hidden flex bg-slate-100 dark:bg-[var(--white-10)]">
                      {allocation.map((a) => (
                        <div key={a.key} className={`${BUCKET_COLOURS[a.key] || "bg-purple-500"} h-full`} style={{ width: `${a.pct}%` }} title={`${a.name} ${a.pct.toFixed(0)}%`} />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2">
                      {allocation.map((a) => (
                        <span key={a.key} className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-[var(--text-secondary)]">
                          <span className={`inline-block w-2 h-2 rounded-full ${BUCKET_COLOURS[a.key] || "bg-purple-500"}`} />
                          {a.name} {a.pct.toFixed(1)}% · {money(a.value, 0)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Composite benchmark — alpha and beta */}
              <div className="rounded-lg p-6 bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)]">
                      {composite || metricsLoading ? "Dynamic Composite Benchmark" : "Benchmark: Nifty 50"}
                    </h3>
                    <p className={`${muted} mt-1`}>
                      {allocation.length ? `Weighted by asset allocation (${allocation.map((a) => `${a.name} ${a.pct.toFixed(0)}%`).join(", ")})` : "No priced holdings in this view."}
                    </p>
                  </div>
                  {alpha != null && (
                    <span
                      className={`shrink-0 px-2 py-0.5 text-[10px] font-semibold rounded-full border ${
                        alpha >= 0
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                          : "bg-red-50 text-red-600 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30"
                      }`}
                    >
                      {signed(alpha)} Alpha
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center rounded-lg p-3 bg-slate-50 border border-slate-200 dark:bg-[var(--white-10)] dark:border-[var(--border-color)]">
                  <Metric label="Your XIRR" value={yourXirr == null ? "—" : `${yourXirr.toFixed(2)}%`} cls={tone(yourXirr)} />
                  <Metric label={composite ? "Composite" : "Nifty 50"} value={bench == null ? "—" : `${bench.xirr.toFixed(2)}%`} cls="text-slate-900 dark:text-[var(--text-primary)]" />
                  <Metric label="Alpha" value={signed(alpha)} cls={tone(alpha)} title="Your XIRR − the benchmark's XIRR on the same cash flows and dates" />
                  <Metric
                    label="Beta"
                    value={composite?.beta == null ? "—" : composite.beta.toFixed(2)}
                    cls="text-slate-900 dark:text-[var(--text-primary)]"
                    title="How much your current holdings move per 1% move in the composite (daily, last ~13 months)"
                  />
                </div>

                <p className={muted}>
                  {metricsLoading && !composite
                    ? "Building your benchmark…"
                    : composite
                      ? `${composite.components.map((c) => `${c.weight.toFixed(0)}% ${c.benchmark}`).join(" · ")} — each fund's own benchmark, weighted by what you hold.${
                          composite.uncovered?.length ? ` Covers ${composite.coveragePct.toFixed(0)}% of value (left out: ${composite.uncovered.join(", ")}).` : ""
                        }`
                      : "No fund's own benchmark could be loaded, so this compares against the Nifty 50."}
                </p>
                <p className={muted}>
                  Alpha = your XIRR − benchmark XIRR on the same cash flows. Beta = your move per 1% move in the composite.
                  {bench ? ` ${day(bench.from)} – ${day(bench.to)}, price indices.` : ""}
                </p>
              </div>
            </div>

            {/* Holdings */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">
                    {filter === "all" ? "Portfolio" : viewLabel} Scheme Holdings ({inView.length})
                  </h2>
                  <p className={muted}>Click any row to expand transaction breakdown &amp; primary benchmark.</p>
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort holdings"
                  className="text-xs border rounded-lg px-2 py-1.5 bg-white dark:bg-transparent dark:border-[var(--border-color)]"
                >
                  <option value="amount">Sort by Invested</option>
                  <option value="name">Sort by Name</option>
                  <option value="returns">Sort by Returns</option>
                </select>
              </div>

              {shown.map((r) => (
                <SchemeCard key={r.key} row={r} flows={flowsByKey.get(r.key) || []} />
              ))}
            </div>
          </>
        )}

        {pendingOrders > 0 && <PendingOrders orders={pending} navs={navs} />}
      </div>

    </div>
  );
};

function SchemeCard({ row: r, flows }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const pnl = r.current == null ? null : r.current - r.invested;
  const pct = pnl == null ? null : r.invested ? (pnl / r.invested) * 100 : 0;
  const rate = useMemo(() => rateOf(flows, r.current), [flows, r]);
  const avg = r.units > 0 && r.invested > 0 ? r.invested / r.units : null;

  // Its own benchmark: the same endpoint with this one holding, asked for only once opened.
  const one = useMemo(() => toHoldings([r]), [r]);
  const { data: m, isFetching } = useQuery({ ...metricsQuery(one), enabled: open && one.length > 0 });
  const own = m?.composite?.series?.length ? m.composite : null;
  const bench = useMemo(() => (own && !undated(flows) ? benchmarkXirr(flows, compositeCandles(own)) : null), [own, flows]);

  const history = [...flows].sort((a, b) => (parseFlowDate(b.date)?.getTime() || 0) - (parseFlowDate(a.date)?.getTime() || 0));
  const label = "text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)] block";
  const strong = "text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] block mt-0.5";
  const sub = "text-[10px] text-slate-500 dark:text-[var(--text-secondary)]";

  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group rounded-lg bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] overflow-hidden hover:border-[var(--accent)] dark:hover:border-[var(--accent)] transition-colors"
    >
      {/* ponytail: expand/collapse native <details> se — koi library nahi. */}
      <summary className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <div className="md:col-span-4 min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] truncate">{titleCase(r.name)}</h3>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {r.sources.map((s) => (
              <SourceTag key={s} source={s} />
            ))}
            <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">{r.category}</span>
            {!r.priced && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">{r.nav ? "Units/invested check karo" : "NAV fetch pending"}</span>}
          </div>
        </div>
        <div className="md:col-span-3">
          <span className={label}>Cost Of Investment</span>
          <span className={strong}>{money(r.invested)}</span>
          <span className={sub}>{r.units ? `${units3(r.units)} units${avg ? ` @ ₹${avg.toFixed(2)}` : ""}` : "—"}</span>
        </div>
        <div className="md:col-span-3">
          <span className={label}>Current Value</span>
          <span className={strong}>{money(r.current)}</span>
          <span className={sub}>{r.units ? `${units3(r.units)} units${r.nav ? ` @ ₹${r.nav.toFixed(2)} NAV` : ""}` : "—"}</span>
        </div>
        <div className="md:col-span-2 md:text-right">
          <span className={label}>XIRR / Abs Return</span>
          <span className={`text-sm font-semibold block mt-0.5 ${tone(rate)}`}>{rate == null ? "—" : `${rate.toFixed(2)}% XIRR`}</span>
          <span className={`text-[10px] font-medium ${tone(pnl)}`}>{pnl == null ? "—" : `${pnl >= 0 ? "+" : "−"}${money(Math.abs(pnl))} (${signed(pct)})`}</span>
        </div>
      </summary>

      <div className="p-5 border-t border-slate-200 bg-slate-50 dark:bg-[var(--white-10)] dark:border-[var(--border-color)]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 min-w-0">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-[var(--text-primary)] mb-3">Investment Cash Flow History</h4>
            {history.length === 0 ? (
              <p className={sub}>No orders found for this scheme.</p>
            ) : (
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase text-slate-500 dark:text-[var(--text-secondary)] border-b border-slate-200 dark:border-[var(--border-color)]">
                      <th className="pb-2 font-medium">Date</th>
                      <th className="pb-2 font-medium">Txn Type</th>
                      <th className="pb-2 font-medium">Amount (₹)</th>
                      <th className="pb-2 font-medium">NAV (₹)</th>
                      <th className="pb-2 font-medium">Units</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[var(--border-color)] text-[11px] text-slate-700 dark:text-[var(--text-primary)]">
                    {history.map((o, i) => {
                      const settled = SETTLED.test(String(o.status || ""));
                      return (
                        <tr key={o.order_id || o.id || i} className={settled ? "" : "opacity-60"}>
                          <td className="py-2.5">{day(parseFlowDate(o.date))}</td>
                          <td>
                            {o.external ? "External purchase" : classifyFlow(o) > 0 ? "Redemption" : "Purchase"}
                            {!settled && <span className="ml-1 text-[10px] lowercase">({String(o.status || "pending")})</span>}
                          </td>
                          <td>{money(o.amount)}</td>
                          <td>{Number(o.nav) > 0 ? `₹${Number(o.nav).toFixed(2)}` : "—"}</td>
                          <td>{Number(o.units) > 0 ? units3(o.units) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {undated(flows) > 0 && <p className="text-[11px] text-amber-600 mt-2">Purchase date missing on the external holding — add it in External Portfolio to get XIRR.</p>}

            {r.parts.length > 1 && (
              <div className="mt-4 space-y-1">
                {r.parts.map((p) => (
                  <div key={p.source} className="flex justify-between gap-3 text-[11px]">
                    <span>
                      <SourceTag source={p.source} /> <span className={sub}>{p.folio ? `Folio ${p.folio}` : ""}</span>
                    </span>
                    <span className="text-slate-700 dark:text-[var(--text-primary)]">
                      {money(p.current)} <span className={sub}>· invested {money(p.invested)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {/* Mutual fund par do hi actions — Invest more aur Redeem (Redeem sirf internal). */}
              {(r.scheme_bse_code || r.scheme_isin) && (
                <button onClick={() => navigate(fundBuyPath(r.scheme_isin, r.scheme_bse_code))} className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                  Invest more
                </button>
              )}
              {r.sources.includes("internal") && r.scheme_bse_code && (
                <button
                  onClick={() =>
                    navigate("/mutual_fund/redeem", {
                      state: { scheme_bse_code: r.scheme_bse_code, code: r.scheme_bse_code },
                    })
                  }
                  className="text-xs px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  Redeem
                </button>
              )}
            </div>
          </div>

          <div className="rounded-lg p-4 space-y-3 border border-slate-200 bg-white dark:bg-[var(--card-bg)] dark:border-[var(--border-color)] self-start">
            <h4 className="text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">Primary Benchmark Comparison</h4>
            <p className="text-xs font-semibold text-slate-900 dark:text-[var(--text-primary)]">
              {isFetching ? "Loading benchmark…" : own ? own.components[0]?.benchmark : "No index series for this fund's benchmark"}
            </p>
            <div className="flex justify-between text-xs pt-2 border-t border-slate-200 dark:border-[var(--border-color)]">
              <span className="text-slate-500 dark:text-[var(--text-secondary)]">Scheme XIRR:</span>
              <strong className={tone(rate)}>{rate == null ? "—" : `${rate.toFixed(2)}%`}</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-[var(--text-secondary)]">Benchmark XIRR:</span>
              <strong className="text-slate-900 dark:text-[var(--text-primary)]">{bench == null ? "—" : `${bench.xirr.toFixed(2)}%`}</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-[var(--text-secondary)]">Beta:</span>
              <strong className="text-slate-900 dark:text-[var(--text-primary)]">{own?.beta == null ? "—" : own.beta.toFixed(2)}</strong>
            </div>
          </div>
        </div>
      </div>
    </details>
  );
}

// Client 2026-12-09 — orders still awaiting allotment, with the same scheme details a holding shows.
// The Laravel row carries only code, name, amount and status; the rest comes from the catalogue.
function PendingOrders({ orders, navs }) {
  const navigate = useNavigate();
  const codes = [...new Set(orders.map((o) => o.scheme_bse_code).filter(Boolean))];
  const lookups = useQueries({
    queries: codes.map((code) => ({
      queryKey: ["schemeByCode", code],
      queryFn: () => postApiWithToken(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), { scheme_code: code }, { silent: true }),
      select: (res) => res?.data?.lists?.find((f) => String(f.scheme_bse_code).toUpperCase() === String(code).toUpperCase()) || res?.data?.lists?.[0] || null,
      staleTime: 6 * 60 * 60 * 1000,
      retry: false,
    })),
  });
  const scheme = Object.fromEntries(codes.map((c, i) => [c, lookups[i]?.data]));
  const label = "text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)] block";
  const strong = "text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] block mt-0.5";
  const sub = "text-[10px] text-slate-500 dark:text-[var(--text-secondary)]";

  return (
    <div id="pending-orders" className="space-y-3 scroll-mt-24">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">Pending Orders ({orders.length})</h2>
        <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">Placed, not yet allotted. They join your holdings and totals once the AMC allots units.</p>
      </div>
      {orders.map((o, i) => {
        const f = scheme[o.scheme_bse_code] || {};
        const amount = Number(o.inv_amo) || 0;
        const nav = liveNav({ scheme_isin: f.scheme_isin, scheme_bse_code: o.scheme_bse_code, nav: f.nav }, navs);
        const placed = parseFlowDate(o.created_at);
        return (
          <div
            key={o.id || o.bse_order_id || i}
            className="rounded-lg bg-white dark:bg-[var(--card-bg)] border border-dashed border-slate-300 dark:border-[var(--border-color)] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
          >
            <div className="md:col-span-4 min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] truncate">{titleCase(f.name || o.scheme_name || "Fund")}</h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 capitalize">
                  {String(o.status || "pending").toLowerCase()}
                </span>
                <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">
                  {[o.scheme_category || f.category, f.subType].filter(Boolean).join(" • ") || "—"}
                </span>
              </div>
            </div>
            <div className="md:col-span-3">
              <span className={label}>Order Amount</span>
              <span className={strong}>{money(amount)}</span>
              <span className={sub}>
                {String(o.order_type || "purchase").toLowerCase() === "sip" ? "SIP instalment" : "Lump sum"} · placed {day(placed)}
              </span>
            </div>
            <div className="md:col-span-3">
              <span className={label}>Today&apos;s NAV</span>
              <span className={strong}>{nav ? `₹${nav.toFixed(2)}` : "—"}</span>
              <span className={sub}>{nav && amount ? `≈ ${units3(amount / nav)} units at today's NAV (allotted at the allotment-day NAV)` : "Units known on allotment"}</span>
            </div>
            <div className="md:col-span-2 md:text-right">
              <span className={label}>Payment</span>
              <span className={strong}>{titleCase(String(o.payment_status || "pending"))}</span>
              <button type="button" onClick={() => navigate("/user/mutual_fund/orders")} className="text-[10px] text-[var(--accent)] hover:underline">
                View order →
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const Stat = ({ label, value, sub, good }) => (
  <div>
    <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">{label}</span>
    <div className={`text-lg font-semibold mt-0.5 ${tone(good)}`}>{value}</div>
    {sub && <span className={`text-[10px] ${good == null ? "text-slate-500 dark:text-[var(--text-secondary)]" : tone(good)}`}>{sub}</span>}
  </div>
);

const Metric = ({ label, value, cls, title }) => (
  <div title={title}>
    <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">{label}</span>
    <span className={`block text-sm font-semibold mt-0.5 ${cls}`}>{value}</span>
  </div>
);

const SourceTag = ({ source }) => (
  <span
    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
      source === "internal" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" : "bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300"
    }`}
  >
    {source === "internal" ? "Internal" : "External"}
  </span>
);

export default CombinedMF;
