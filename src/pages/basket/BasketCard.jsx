import { Link } from "react-router-dom";

// Client 2026-12-13 — card layout from the client's mock. Every figure is the server's
// (Admin → Curated Baskets); one it does not have reads "—", never a made-up number.
const RISKS = ["Low", "Low to Moderate", "Moderate", "Moderately High", "High", "Very High"];
const RISK_CLASS = [
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300",
  "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300",
];
const MIX = { Equity: "bg-blue-500", Debt: "bg-emerald-500", Hybrid: "bg-purple-500", "Solution Oriented": "bg-amber-500", Other: "bg-cyan-500" };
const rupees = (v) => (Number(v) > 0 ? `₹${Number(v).toLocaleString("en-IN")}` : "—");

export default function BasketCard({ basket }) {
  const schemes = basket.schemes || [];
  const mix = {};
  schemes.forEach((s) => s.category && (mix[s.category] = (mix[s.category] || 0) + s.weight));
  const riskIdx = RISKS.indexOf(basket.risk);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#e0e7ef] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md dark:border-[var(--border-color)] dark:bg-[var(--card-bg)]">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
            {basket.badge || (basket.is_curated ? "Curated Basket" : "Custom Basket")}
          </span>
          <span className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">{schemes.length} Regular Funds</span>
        </div>

        <h2 className="text-lg font-extrabold leading-snug text-slate-800 dark:text-[var(--text-primary)]">{basket.name}</h2>
        {basket.description && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-[var(--text-secondary)]">{basket.description}</p>
        )}

        <div className="mt-4">
          <div className="mb-1 text-[10px] text-slate-500 dark:text-[var(--text-secondary)]">SEBI Category Mix</div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[var(--white-10)]">
            {Object.entries(mix).map(([cat, pct]) => (
              <div key={cat} className={`${MIX[cat] || "bg-indigo-500"} h-full`} style={{ width: `${pct}%` }} title={`${cat}: ${pct}%`} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {Object.entries(mix).map(([cat, pct]) => (
              <span key={cat} className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600 dark:border-[var(--border-color)] dark:bg-[var(--white-5)] dark:text-[var(--text-secondary)]">
                {cat} {+pct.toFixed(2)}%
              </span>
            ))}
            {riskIdx >= 0 && (
              <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${RISK_CLASS[riskIdx]}`} title={`SEBI riskometer level ${riskIdx + 1} of 6`}>
                Risk: {basket.risk}
              </span>
            )}
          </div>
        </div>

        <div className="my-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center dark:border-[var(--border-color)] dark:bg-[var(--white-5)]">
          <div>
            <div className="text-[10px] text-slate-500 dark:text-[var(--text-secondary)]">Hist. 3Y Return*</div>
            <div className="mt-0.5 text-xs font-extrabold text-green-600 dark:text-emerald-400">
              {basket.returns3Y != null ? `${Number(basket.returns3Y).toFixed(1)}% p.a.` : "—"}
            </div>
          </div>
          <div className="border-x border-slate-200 dark:border-[var(--border-color)]">
            <div className="text-[10px] text-slate-500 dark:text-[var(--text-secondary)]">Min. SIP</div>
            <div className="mt-0.5 text-xs font-extrabold text-slate-800 dark:text-[var(--text-primary)]">{rupees(basket.minSip)}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 dark:text-[var(--text-secondary)]">Horizon</div>
            <div className="mt-0.5 text-xs font-extrabold text-blue-600 dark:text-blue-400">{basket.horizon || "—"}</div>
          </div>
        </div>

        <div className="mb-4">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[var(--text-secondary)]">Included Schemes</div>
          {schemes.slice(0, 3).map((s) => (
            <div key={s.name} className="flex items-center justify-between border-b border-slate-100 py-1 text-[11px] last:border-0 dark:border-[var(--border-color)]">
              <span className="truncate pr-2 text-slate-600 dark:text-[var(--text-secondary)]">{s.name}</span>
              <span className="shrink-0 font-mono font-bold text-blue-600 dark:text-blue-400">{s.weight}%</span>
            </div>
          ))}
          {schemes.length > 3 && (
            <div className="pt-1 text-[10px] text-slate-500 dark:text-[var(--text-secondary)]">+ {schemes.length - 3} more Regular Plan scheme(s)</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-[var(--border-color)]">
        <Link to={`/invest/${basket.id}`} className="flex-1 rounded-xl bg-blue-500 py-2.5 text-center text-xs font-bold text-white transition hover:bg-blue-600">
          Invest In Basket
        </Link>
        <Link to={`/basket/${basket.id}`} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-[var(--border-color)] dark:bg-[var(--white-5)] dark:text-[var(--text-primary)]">
          Details
        </Link>
      </div>
    </div>
  );
}
