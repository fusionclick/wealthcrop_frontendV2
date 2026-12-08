import { useState } from "react";
import { postApiWithToken } from "../../api/api";
import { nodeUrl } from "../../utils/nodeApi";

/**
 * Client 2026-12-08 — shown when the server refuses an order because the fund is above the
 * investor's COMPLETED risk profile (Node gateOrder: risk_level_unsuitable /
 * risk_category_unsuitable). Two steps, as in the order-window mockup: "Risk Assessment
 * Recommended", then on Skip the "Higher Risk Alert" that asks whether they take the risk.
 * Only "Confirm & Place Order" resends with risk_mismatch_ack, which the server records.
 * A missing profile never reaches this popup.
 */
export const RISK_MISMATCH = new Set(["risk_level_unsuitable", "risk_category_unsuitable"]);
export const isRiskMismatch = (error) => RISK_MISMATCH.has(error?.response?.data?.code);

/**
 * Asked BEFORE the order: the fund's risk (string) when it is above the investor's profile, else
 * null. Node /suitability runs the order gate's own check without an order, so the popup opens
 * even while production refuses exchange actions (BSE_LIVE_UNAVAILABLE). Fail-open: if this
 * cannot answer, the order goes and its gate still refuses, which isRiskMismatch catches.
 */
export async function mismatchRisk(schemeCode) {
  const res = await postApiWithToken(nodeUrl("/suitability"), { scheme_code: schemeCode }, { silent: true }).catch(() => null);
  return RISK_MISMATCH.has(res?.data?.code) ? res.data.risk || "" : null;
}

const primary = "w-full py-2.5 rounded-lg bg-blue-600 text-white font-medium dark:bg-blue-500";
const secondary = "w-full py-2.5 rounded-lg border border-slate-300 text-slate-700 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)]";

// Client 2026-12-08 — `basket` (its scheme count) switches to the basket-checkout wording.
export default function RiskMismatchModal({ risk, profile, basket = 0, onAssess, onConfirm, onChooseAnother, onClose }) {
  const [alert, setAlert] = useState(false);
  const fundRisk = risk ? `${risk} Risk` : "a higher risk level";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="risk-mismatch-title" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] p-5 text-center space-y-3" onClick={(e) => e.stopPropagation()}>
        {alert ? (
          <>
            <h2 id="risk-mismatch-title" className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">Higher Risk Alert</h2>
            <p className="text-sm text-slate-600 dark:text-[var(--text-secondary)]">
              {basket ? "Your recorded profile is" : "Your current profile is set to"} <strong>{profile ? `${profile} Risk` : "a lower risk level"}</strong>, while{" "}
              {basket ? "one or more schemes in this basket are" : "this scheme is"} rated <strong>{fundRisk}</strong> on the SEBI Risk-o-meter.
            </p>
            <p className="text-sm text-slate-600 dark:text-[var(--text-secondary)]">
              {basket ? "You can still proceed if you are comfortable with higher volatility." : "You can still invest if you feel confident with higher volatility."}
            </p>
            {basket ? (
              <button type="button" onClick={onConfirm} className={primary}>Confirm &amp; Place Basket Order</button>
            ) : (
              <button type="button" onClick={onConfirm} className={primary}>Confirm &amp; Place Order</button>
            )}
            <button type="button" onClick={onChooseAnother} className={secondary}>{basket ? "Review Basket Schemes" : "Choose Another Fund"}</button>
          </>
        ) : (
          <>
            <h2 id="risk-mismatch-title" className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">Risk Assessment Recommended</h2>
            <p className="text-sm text-slate-600 dark:text-[var(--text-secondary)]">
              {basket ? (
                <>
                  This basket includes schemes rated up to <strong>{fundRisk}</strong> ({basket} Regular schemes). Completing a quick 30-second assessment helps verify alignment with your risk comfort.
                </>
              ) : (
                <>
                  This fund is rated <strong>{fundRisk}</strong>. Completing a lightning-fast 30-second assessment helps verify if this fund matches your comfort zone.
                </>
              )}
            </p>
            <button type="button" onClick={onAssess} className={primary}>{basket ? "Take 30-Sec Assessment" : "Take 30 Sec Assessment"}</button>
            <button type="button" onClick={() => setAlert(true)} className={secondary}>Skip &amp; Continue Investing</button>
          </>
        )}
      </div>
    </div>
  );
}
