import { titleCase } from "../../utils/schemeName";
import { RiskBadge } from "../FundBadges";
import { isElss, isIdcw } from "./OrderDisclaimers";

/**
 * Client 2026-12-08 (order-window mockup) — the one header both order screens (SIP, lumpsum)
 * open with: scheme, NAV, "ISIN • Min" caption and the SEBI riskometer chip.
 * ponytail: no PRC chip — SEBI's Potential Risk Class exists only for debt schemes and no feed
 * here carries it; add it when one does.
 */
export default function OrderHeader({ name, nav, isin, min, risk, scheme = null, fallbackTitle = "" }) {
  // Client 2026-12-09 (mockup v2) — the scheme's option tag next to the riskometer.
  const tag = scheme ? (isElss(scheme) ? "ELSS • 3-Yr Lock-In" : isIdcw(scheme) ? "IDCW Option" : "") : "";
  const caption = [isin ? `ISIN: ${isin}` : null, min > 0 ? `Min ₹${Number(min).toLocaleString("en-IN")}` : null]
    .filter(Boolean)
    .join(" • ");
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-base font-semibold text-gray-800 dark:text-[var(--text-primary)] truncate">
          {titleCase(name) || fallbackTitle}
        </h1>
        {nav != null && Number(nav) > 0 && (
          <span className="text-sm font-semibold text-slate-900 dark:text-[var(--text-primary)] whitespace-nowrap">
            ₹{Number(nav).toFixed(4)}
            <span className="text-[11px] font-normal text-slate-400 ml-1">NAV</span>
          </span>
        )}
      </div>
      {caption && <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1">{caption}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <RiskBadge risk={risk} />
        {tag && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30">
            {tag}
          </span>
        )}
      </div>
    </div>
  );
}
