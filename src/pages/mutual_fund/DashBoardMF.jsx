import React, { useEffect, useState, useMemo } from "react";
import emptyDashboardImg from "../../assets/mutualFund/emptyDashboard.svg";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getApiWithToken, postApiWithToken } from "../../api/api";
import FundDashboardSkeleton from "../../components/ui/skeleton/main/FundDashboardSkeleton";
import { useSelector } from "react-redux";
import { laravelUrl, nodeUrl, mergePortfolio, fundBuyPath } from "../../utils/nodeApi";
import { portfolioXirr, sipXirr } from "../../utils/xirr";
import HoldingSheet from "../../components/mutual_fund/HoldingSheet";
import PortfolioBar from "../../components/mutual_fund/PortfolioBar";
import usePortfolios, { holdingKey } from "../../hooks/usePortfolios";
import { History, Split } from "lucide-react";
import { useActiveSipCount } from "../../hooks/useActiveSipCount";
import { allocationByMarketValue, stockValue, fundValue, fundPortfolioValue, holdingFigures } from "../../utils/portfolioAnalytics";
import PortfolioInsights from "../../components/mutual_fund/PortfolioInsights";
import { titleCase } from "../../utils/schemeName";

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const rupee = (value) => `₹${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
const qty = (units) => Number(units).toLocaleString("en-IN", { maximumFractionDigits: 4 });

const DashBoardMF = () => {
  const [sortBy, setSortBy] = useState("name");
  // FR 4.1 — which portfolio the list is filtered to. "all" is every holding.
  const [portfolioFilter, setPortfolioFilter] = useState("all");
  const [openHolding, setOpenHolding] = useState(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const topup = params.get("topup") === "1";
  const { data: investorData } = useSelector((state) => state.investorData);
  const ucc = investorData?.kyc?.ucc_code;

  const { data: laravelOrders, isLoading: loadingOrders } = useQuery({
    queryKey: ["investedFunds"],
    queryFn: () => getApiWithToken(laravelUrl(import.meta.env.VITE_GET_FUNDLIST)),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });

  const { data: bseHoldings, isLoading: loadingBse } = useQuery({
    queryKey: ["bsePortfolio", ucc],
    queryFn: () =>
      postApiWithToken(nodeUrl("/getClientPortfolio"), { data: { ucc } }, { throwOnError: true }),
    select: (res) => (res?.status === 'success' || res?.status === true) && Array.isArray(res?.data?.holdings) ? res.data.holdings : null,
    enabled: !!ucc,
  });

  const funds = useMemo(
    () => mergePortfolio(laravelOrders || [], bseHoldings || []),
    [laravelOrders, bseHoldings]
  );

  // ponytail: stock holdings came only from the investor's linked broker, which the 2026-11
  // scope update removed. Empty keeps the stock-aware allocation code inert; delete it once
  // the client confirms stocks will never be held through the platform.
  const stockRows = [];

  // Audit #55 / #65 — Laravel never sees BSE units, so the page reports what it just loaded;
  // portfolio alerts and the "your holding" line in a fund alert are valued from this.
  useEffect(() => {
    if (!Array.isArray(bseHoldings)) return;
    postApiWithToken(
      laravelUrl("/portfolios/mf-positions"),
      {
        positions: bseHoldings.map((h) => ({
          scheme_code: h.scheme_bse_code || null,
          isin: h.scheme_isin || null,
          scheme_name: h.scheme_name || null,
          category: h.scheme_category || null,
          units: Number(h.units) || 0,
          folio: h.folio || null,
        })),
      },
      { silent: true }
    );
  }, [bseHoldings]);

  // XIRR needs the dates money moved on, and the holdings list does not carry them — only
  // the order history does. It is the same call the Orders page makes, so react-query
  // serves it from cache when the investor has already been there.
  const { data: orders } = useQuery({
    queryKey: ["mfOrderHistory", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc }),
    select: (res) => (Array.isArray(res?.data?.orders) ? res.data.orders : []),
    enabled: !!ucc,
  });

  const hasInvestments = funds.length > 0;
  const totalInvested = funds.reduce((acc, f) => acc + (Number(f.inv_amo) || 0), 0);

  // A missing valuation makes aggregate value and returns unknown, not equal to cost.
  const currentValue = fundPortfolioValue(funds);
  const unpricedCount = funds.filter((f) => fundValue(f) == null).length;
  const totalReturns = currentValue == null ? null : currentValue - totalInvested;
  // Every settled purchase and redemption on their real dates, capped by what the units are
  // worth today. null when the orders cannot produce a rate — a brand new account, or one
  // whose history BSE did not return — and the tile says so rather than printing a 0.
  const xirr = useMemo(() => currentValue == null ? null : portfolioXirr(orders || [], currentValue), [orders, currentValue]);
  // Client 2026-10-09 — each scheme's own XIRR and order history. sipXirr is the same engine
  // narrowed to one scheme code, valued at that holding's current worth.
  const ordersOf = (fund) => {
    const want = String(fund?.scheme_bse_code || "").trim().toUpperCase();
    return (orders || []).filter((o) => want && String(o?.scheme_bse_code || "").trim().toUpperCase() === want);
  };
  const xirrOf = (fund) => fundValue(fund) == null ? null : sipXirr(orders || [], fund?.scheme_bse_code, fundValue(fund));
  // QA — "SIP active hai phir bhi dashboard par show ni ho rahi". This counted holdings with a
  // `sip_status` of ACTIVE, but a SIP registration is neither a holding nor an order: it lives in
  // BSE's sxp list. Nothing ever set `sip_status` on a holding, so the tile could only read 0.
  // Counted from the same getAllXsp source Manage SIPs uses, so the two cannot disagree.
  const { activeSipCount } = useActiveSipCount(ucc);

  // FR 4.1 — the investor's own groupings over the holdings already loaded above.
  const { portfolios, byHolding, create, remove, assign } = usePortfolios(Boolean(ucc));

  // Counts are over ALL holdings, never the filtered list: a pill that only counted what is
  // currently on screen would read 0 for every portfolio except the one selected.
  // Audit #54 — stocks are counted alongside funds.
  const portfolioCounts = useMemo(() => {
    const counts = { all: funds.length + stockRows.length, unassigned: 0 };
    for (const p of portfolios) counts[p.id] = 0;
    for (const [rows, source] of [[funds, "internal"], [stockRows, "stock"]]) {
      for (const h of rows) {
        const owner = byHolding.get(holdingKey(h, source));
        if (owner) counts[owner.id] = (counts[owner.id] || 0) + 1;
        else counts.unassigned += 1;
      }
    }
    return counts;
  }, [funds, stockRows, portfolios, byHolding]);

  const visibleFunds = useMemo(() => {
    if (portfolioFilter === "all") return funds;
    return funds.filter((f) => {
      const owner = byHolding.get(holdingKey(f));
      return portfolioFilter === "unassigned" ? !owner : owner?.id === portfolioFilter;
    });
  }, [funds, portfolioFilter, byHolding]);

  const visibleStocks = useMemo(() => {
    if (portfolioFilter === "all") return stockRows;
    return stockRows.filter((s) => {
      const owner = byHolding.get(holdingKey(s, "stock"));
      return portfolioFilter === "unassigned" ? !owner : owner?.id === portfolioFilter;
    });
  }, [stockRows, portfolioFilter, byHolding]);

  // Audit #54 — by asset class at MARKET value, stocks included, for whatever is in view. It
  // used to bucket funds by category on the amount invested and leave stocks out.
  const allocation = useMemo(() => allocationByMarketValue(visibleFunds, visibleStocks), [visibleFunds, visibleStocks]);
  const scopeLabel =
    portfolioFilter === "all" ? "" : portfolioFilter === "unassigned" ? "Unassigned" : portfolios.find((p) => p.id === portfolioFilter)?.name || "";

  const sortedFunds = useMemo(() => {
    return [...visibleFunds].sort((a, b) => {
      if (sortBy === "name") return (a.scheme_name || "").localeCompare(b.scheme_name || "");
      if (sortBy === "amount") return (Number(b.inv_amo) || 0) - (Number(a.inv_amo) || 0);
      if (sortBy === "returns") return (Number(b.ret_percentage) || 0) - (Number(a.ret_percentage) || 0);
      return 0;
    });
  }, [visibleFunds, sortBy]);

  const isLoading = loadingOrders || loadingBse;

  if (isLoading) return <FundDashboardSkeleton />;

  /* Portfolio-level actions. Count ab summary card me hai, yahan dohrana
     bekaar tha.

     Manage SIPs / Redeem / Switch all lived here and none of them belonged:
     Manage SIPs repeats the SIPs tab in the nav above, and Redeem and Switch act
     on ONE fund, so sending the investor to a blank picker when they are already
     looking at the list is a step backwards — both now sit on the fund's own row
     and in its detail sheet. The one thing this page had no route to at all was
     the order history, so that is what the button is.

     Held in a variable because the empty account needs the same two buttons —
     see the empty state below. */
  const actions = (
    <div className="flex flex-wrap gap-2 mb-5">
      <button
        onClick={() => navigate("/user/mutual_fund/orders")}
        className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-800 text-white px-4 py-1.5 rounded-md text-xs font-medium"
      >
        <History size={14} /> Order history
      </button>
      {/* SRS §4 — Spread acts on a lump sum across the whole portfolio, not on one
          fund, so unlike Redeem and Switch it does belong at this level. */}
      <button
        onClick={() => navigate("/mutual_fund/spread")}
        className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-700 dark:text-[var(--text-primary)] px-4 py-1.5 rounded-md text-xs font-medium"
      >
        <Split size={14} /> Spread a lump sum
      </button>
    </div>
  );

  /* FR 4.1 — filter the list to one portfolio. Holdings are filed from a
     fund's own detail sheet, which is where the folio is already in hand. */
  const portfolioBar = (
    <PortfolioBar
      portfolios={portfolios}
      counts={portfolioCounts}
      selected={portfolioFilter}
      onSelect={setPortfolioFilter}
      onCreate={create}
      onDelete={async (id) => {
        if (await remove(id)) setPortfolioFilter("all");
      }}
    />
  );

  return (
    <div className="p-4 min-h-screen bg-slate-50 dark:bg-[var(--app-bg)]">
      {!hasInvestments ? (
        <div className="flex flex-col items-center justify-center min-h-[70vh] text-center">
          <img src={emptyDashboardImg} alt="" className="w-64 mb-6" />
          <h2 className="text-xl font-semibold text-blue-950 dark:text-[var(--text-primary)]">No investments yet</h2>
          <p className="text-gray-500 mt-2 text-sm">Start investing to see your portfolio here.</p>
          <button
            onClick={() => navigate("/user/mutual_fund/explore")}
            className="mt-4 px-6 py-2 bg-emerald-600 text-white rounded-lg text-sm"
          >
            Explore Funds
          </button>
          {/* QA 5.5 — this used to be the whole screen, which made Portfolios and Spread
              unreachable for the two accounts that need them most: a brand new one, and an
              account whose holdings are all external (CAS-imported funds never reach
              `funds`, so this page still reads as empty while the External tab is full).
              Neither control needs a BSE holding — Spread's immediate mode is a fresh
              purchase, and a portfolio has to exist before the External tab will offer to
              file anything into it. */}
          <div className="mt-10 flex flex-col items-center gap-1">
            {actions}
            {portfolioBar}
          </div>
        </div>
      ) : (
        <>
          {/* Kotak Neo ka portfolio header: chaar alag boxes nahi — ek card jisme
              current value sabse bari, uske saamne total P&L, aur neeche hairline
              ke paar Invested / Returns / XIRR ki ek qatar. Ek hi baseline par
              padhne se compare karna aasaan hota hai. */}
          <div className="bg-white dark:bg-[var(--card-bg)] rounded-lg border border-slate-200 dark:border-[var(--border-color)] p-5 mb-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">
                  Current value
                </p>
                <p className="text-3xl font-semibold mt-1 text-slate-900 dark:text-[var(--text-primary)]">
                  {currentValue == null ? "—" : money(currentValue)}
                </p>
                {unpricedCount > 0 && <p className="text-xs text-slate-500 mt-1">Valuation unavailable for {unpricedCount} holding{unpricedCount === 1 ? "" : "s"}; totals and XIRR are unavailable.</p>}
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">
                  Total P&amp;L
                </p>
                <p className={`text-lg font-semibold mt-1 ${totalReturns == null ? "" : totalReturns >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                  {totalReturns == null ? "—" : `${totalReturns >= 0 ? "+" : "−"}${money(Math.abs(totalReturns))}`}
                </p>
                {totalInvested > 0 && totalReturns != null && (
                  <p className={`text-xs ${totalReturns >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                    {totalReturns >= 0 ? "+" : "−"}
                    {Math.abs((totalReturns / totalInvested) * 100).toFixed(2)}%
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-slate-200 dark:border-[var(--border-color)]">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">Invested</p>
                <p className="text-sm font-semibold mt-0.5">{money(totalInvested)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">Active SIPs</p>
                <p className="text-sm font-semibold mt-0.5">{activeSipCount ?? "—"}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">XIRR</p>
                <p
                  className={`text-sm font-semibold mt-0.5 ${
                    xirr == null ? "" : xirr >= 0 ? "text-emerald-600" : "text-red-500"
                  }`}
                  title={currentValue == null ? "Current NAV valuation is unavailable" : xirr == null ? "Not enough settled orders yet to work out a rate" : "Money-weighted return p.a., from your order dates"}
                >
                  {xirr == null ? "—" : `${xirr >= 0 ? "+" : "−"}${Math.abs(xirr).toFixed(2)}% p.a.`}
                </p>
              </div>
            </div>
          </div>

          {actions}

          {portfolioBar}

          {/* Audit #54 / #62 — allocation at market value (stocks included), the benchmark,
              portfolio-level risk metrics and sectors, all for the portfolio selected above. */}
          <PortfolioInsights
            allocation={allocation}
            funds={visibleFunds}
            allFunds={funds}
            stocks={visibleStocks}
            orders={orders || []}
            xirr={xirr}
            scopeLabel={scopeLabel}
          />

          {visibleStocks.length > 0 && (
            <div className="mb-5">
              <p className="text-sm font-semibold mb-2">Stocks{scopeLabel ? ` in ${scopeLabel}` : ""}</p>
              <div className="rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] divide-y divide-slate-200 dark:divide-[var(--border-color)]">
                {visibleStocks.map((s) => {
                  const value = stockValue(s);
                  const gain = value - (Number(s.avgPrice) || 0) * (Number(s.qty) || 0);
                  return (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => navigate(`/stocks/${s.symbol}`)}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 dark:bg-transparent dark:hover:bg-[var(--white-5)]"
                    >
                      <span>
                        <span className="block text-sm font-medium text-slate-900 dark:text-[var(--text-primary)]">{s.symbol}</span>
                        <span className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">{s.qty} shares · {s.name}</span>
                      </span>
                      <span className="text-right">
                        <span className="block text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)]">{money(value)}</span>
                        <span className={`text-xs ${gain >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {gain >= 0 ? "+" : "−"}
                          {money(Math.abs(gain))}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1">
                File a stock into a portfolio from Stocks → Holdings.
              </p>
            </div>
          )}

          {/* The menu's "Top-up" lands here: a top-up is Invest more on a fund already held. */}
          {topup && (
            <p className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              Top-up: pick the fund below and press <strong>Invest more</strong>.
            </p>
          )}
          <div className="flex justify-between items-center mb-2">
            <p className="text-sm font-semibold">Your Funds</p>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-xs border border-slate-200 dark:border-[var(--border-color)] rounded-md p-1">
              <option value="name">Sort by Name</option>
              <option value="amount">Sort by Invested</option>
              <option value="returns">Sort by Returns</option>
            </select>
          </div>

          {/* Neo ka holdings list: har holding ek card nahi, ek row. Value dayen
              taraf ek hi axis par, P&L uske neeche — poori list ek nazar me scan
              hoti hai. Invest more / Redeem row ke andar hi rehte hain. */}
          <div className="rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] divide-y divide-slate-200 dark:divide-[var(--border-color)] overflow-hidden">
            {sortedFunds.map((fund, idx) => {
              return (
                <div
                  key={idx}
                  role="button"
                  tabIndex={0}
                  onClick={() => setOpenHolding(fund)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenHolding(fund)}
                  className="px-4 py-3 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:bg-[var(--white-5)] dark:hover:bg-[var(--white-5)] transition"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm leading-snug line-clamp-2 text-slate-900 dark:text-[var(--text-primary)]">
                      {titleCase(fund.scheme_name)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-0.5">
                      {fund.scheme_category || "—"}
                    </p>
                    {/* QA I47 — column-wise, like Kotak Cherry / Neo / Groww. Tap the row for
                        this scheme's order history (HoldingSheet below). */}
                    {(() => {
                      const h = holdingFigures(fund);
                      const r = xirrOf(fund);
                      const tone = (v) => (v == null ? "text-slate-900 dark:text-[var(--text-primary)]" : v >= 0 ? "text-emerald-600" : "text-red-500");
                      return (
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                          {[
                            ["Cost of investment", money(h.cost), h.avgNav == null ? null : `${qty(h.units)} units @ ${rupee(h.avgNav)}`, null],
                            ["Current value", h.value == null ? "—" : money(h.value), h.nav == null ? null : `${qty(h.units)} × ${rupee(h.nav)}`, null],
                            ["XIRR", r == null ? "—" : `${r >= 0 ? "+" : "−"}${Math.abs(r).toFixed(2)}% p.a.`, null, r],
                            ["Absolute return", h.gain == null ? "—" : `${h.gain >= 0 ? "+" : "−"}${money(Math.abs(h.gain))}`, h.gainPct == null ? null : `${h.gainPct >= 0 ? "+" : "−"}${Math.abs(h.gainPct).toFixed(2)}%`, h.gain],
                          ].map(([label, value, sub, sign]) => (
                            <div key={label}>
                              <p className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-[var(--text-secondary)]">{label}</p>
                              <p className={`font-semibold text-sm ${tone(sign)}`}>{value}</p>
                              {sub && <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">{sub}</p>}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                    {/* Invest more, Redeem and Switch — all three act on THIS fund, which
                        is why the portfolio-level Redeem/Switch buttons above were dropped:
                        they opened an empty picker for a fund the investor had already
                        chosen. Each carries the scheme and folio, so the target page opens
                        filled in. */}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="text-[11px] px-3 py-1 rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 font-medium hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(fundBuyPath(fund.scheme_isin, fund.scheme_bse_code));
                        }}
                      >
                        Invest more
                      </button>
                      <button
                        type="button"
                        className="text-[11px] px-3 py-1 rounded-md border border-red-600 text-red-600 dark:text-red-400 font-medium hover:bg-red-50 dark:hover:bg-red-500/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/mutual_fund/redeem", {
                            state: { scheme_bse_code: fund.scheme_bse_code, code: fund.scheme_bse_code },
                          });
                        }}
                      >
                        Redeem
                      </button>
                      <button
                        type="button"
                        className="text-[11px] px-3 py-1 rounded-md border border-indigo-600 text-indigo-600 dark:text-indigo-400 font-medium hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/mutual_fund/switch", {
                            state: {
                              scheme_bse_code: fund.scheme_bse_code,
                              // A second way to find the same fund. A row merged in from
                              // Laravel can spell its scheme code differently to BSE's
                              // holdings, and then the code alone matches nothing there.
                              isin: fund.scheme_isin || fund.isin || "",
                              scheme_name: fund.scheme_name,
                              folio: fund.folio,
                            },
                          });
                        }}
                      >
                        Switch
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <HoldingSheet
            holding={openHolding}
            source="internal"
            onClose={() => setOpenHolding(null)}
            portfolios={portfolios}
            currentPortfolioId={openHolding ? byHolding.get(holdingKey(openHolding))?.id ?? null : null}
            onAssignPortfolio={(id) => assign(id, holdingKey(openHolding))}
            history={openHolding ? ordersOf(openHolding) : null}
            xirr={openHolding ? xirrOf(openHolding) : undefined}
          />
        </>
      )}
    </div>
  );
};

export default DashBoardMF;
