/**
 * Client 2026-12-08 — shown when the server refuses an order because the fund is above the
 * investor's COMPLETED risk profile (Node gateOrder: risk_level_unsuitable /
 * risk_category_unsuitable). "Skip" resends the order with risk_mismatch_ack, which the server
 * records in the consent trail; a missing profile never reaches this popup.
 */
export const RISK_MISMATCH = new Set(["risk_level_unsuitable", "risk_category_unsuitable"]);
export const isRiskMismatch = (error) => RISK_MISMATCH.has(error?.response?.data?.code);

export default function RiskMismatchModal({ risk, onAssess, onSkip, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="risk-mismatch-title" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] p-5 text-center space-y-3" onClick={(e) => e.stopPropagation()}>
        <h2 id="risk-mismatch-title" className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">Risk Assessment Recommended</h2>
        <p className="text-sm text-slate-600 dark:text-[var(--text-secondary)]">
          This fund is rated <strong>{risk ? `${risk} Risk` : "above your risk profile"}</strong>. Completing a lightning-fast 30-second assessment helps verify if this fund matches your comfort zone.
        </p>
        <button type="button" onClick={onAssess} className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-medium dark:bg-blue-500">
          Take 30 Sec Assessment
        </button>
        <button type="button" onClick={onSkip} className="w-full py-2.5 rounded-lg border border-slate-300 text-slate-700 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)]">
          Skip &amp; Continue Investing
        </button>
      </div>
    </div>
  );
}
