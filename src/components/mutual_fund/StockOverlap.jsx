import { useEffect, useRef } from "react";
import { useQueries } from "@tanstack/react-query";
import { postApi } from "../../api/api";
import { nodeUrl } from "../../utils/nodeApi";
import { stockOverlap } from "../../utils/overlap";
import { titleCase } from "../../utils/schemeName";

// QA I24 — the home page's CAS health-check promises "Check Stock Overlap": which of the
// investor's funds hold the same stocks, from each fund's disclosed holdings (the same
// endpoint and overlap rule the Compare page uses).
// ponytail: first MAX funds only — each is a scheme-details call.
const MAX = 10;

export default function StockOverlap({ rows = [], run, onRun }) {
  const ref = useRef(null);
  const known = rows.filter((r) => r.scheme_isin || r.scheme_bse_code);
  const funds = known.slice(0, MAX);
  const queries = useQueries({
    queries: funds.map((r) => ({
      queryKey: ["FUND_HOLDINGS", r.scheme_isin, r.scheme_bse_code],
      queryFn: () => postApi(nodeUrl(import.meta.env.VITE_SCHEME_DETAILS || "/scheme-details"), { isin: r.scheme_isin, scheme_code: r.scheme_bse_code }),
      enabled: run,
      staleTime: 10 * 60 * 1000,
    })),
  });

  useEffect(() => {
    if (run) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [run]);

  if (funds.length < 2) return null;
  const loading = run && queries.some((q) => q.isLoading);
  const result = run && !loading
    ? stockOverlap(funds.map((r, i) => {
        const d = queries[i]?.data?.data;
        return { name: titleCase(r.scheme_name), holdings: d?.holdings || d?.scheme_info?.holdings || [] };
      }))
    : null;

  return (
    <section id="overlap" ref={ref} className="mt-6 rounded-xl border p-4 dark:border-[var(--border-color)] scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[var(--text-primary)]">Stock overlap</h2>
          <p className="text-xs text-slate-500">Which of your funds hold the same stocks, from their latest disclosed portfolios.</p>
        </div>
        {!run && (
          <button type="button" onClick={onRun} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
            Check Stock Overlap
          </button>
        )}
      </div>

      {loading && <p className="mt-3 text-sm text-slate-500">Reading each fund&apos;s holdings…</p>}

      {result && result.checked < 2 && (
        <p className="mt-3 text-sm text-slate-500">Holdings were not available for enough of these funds to compare.</p>
      )}

      {result && result.checked >= 2 && (
        <div className="mt-4 grid md:grid-cols-2 gap-6 text-sm">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-slate-500 mb-2">Fund pairs, most overlap first</h3>
            <ul className="space-y-1">
              {result.pairs.slice(0, 8).map((p) => (
                <li key={`${p.a}|${p.b}`} className="flex justify-between gap-3">
                  <span className="min-w-0 text-[var(--text-primary)]">{p.a} + {p.b}</span>
                  <span className={`shrink-0 font-semibold ${p.pct >= 50 ? "text-red-600" : p.pct >= 25 ? "text-amber-600" : "text-emerald-600"}`}>{p.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-slate-500 mb-2">Stocks held by more than one fund</h3>
            {result.stocks.length === 0 ? (
              <p className="text-slate-500">None — your funds hold different stocks.</p>
            ) : (
              <ul className="space-y-1">
                {result.stocks.slice(0, 10).map((s) => (
                  <li key={s.name} className="flex justify-between gap-3" title={s.funds.map((f) => `${f.fund}: ${f.pct.toFixed(2)}%`).join("\n")}>
                    <span className="truncate text-[var(--text-primary)]">{s.name}</span>
                    <span className="shrink-0 text-slate-500">in {s.funds.length} funds</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {known.length > MAX && <p className="md:col-span-2 text-[11px] text-slate-400">Checked your first {MAX} funds.</p>}
        </div>
      )}
    </section>
  );
}
