import { useNavigate } from "react-router-dom";
import { postApiWithToken } from "../../api/api";
import { nodeUrl } from "../../utils/nodeApi";
import { RISK_LEVELS, normaliseRisk } from "../../utils/advisor";

/**
 * Client 2026-12-09 — the order-checkout mockup v2 (wealthcrop-mf-order-checkout-v2.html), the
 * same for SIP, lumpsum and basket:
 *  - no risk profile on file  → a self-selected order: the banner below, and the order goes;
 *    for a High / Very High fund a soft "Risk Assessment Recommended" prompt first (Skip goes on);
 *  - profile matches the fund → straight through;
 *  - fund above the profile   → "Risk-Profile Mismatch Notice" (basket: "Higher Risk Alert");
 *    only "Acknowledge" resends with risk_mismatch_ack, which the server records.
 * Node gateOrder logs `self_selected` for the first and `risk_mismatch` for the last.
 */
export const RISK_MISMATCH = new Set(["risk_level_unsuitable", "risk_category_unsuitable"]);
export const isRiskMismatch = (error) => RISK_MISMATCH.has(error?.response?.data?.code);

// The fields Node's investorProfileOf reads, so the banner and the server agree.
export const hasRiskProfile = (investor) => {
  const rp = investor?.riskProfile || investor?.risk_profile || {};
  return Boolean(rp.profile || rp.category || rp.risk_category);
};

const SOFT_CHECK = new Set(["High", "Very High"]);

/**
 * Asked BEFORE the order: {kind: "mismatch" | "softcheck", risk} or null (go straight on). Node
 * /suitability runs the order gate's own check without an order. Fail-open: if it cannot
 * answer, the order goes and its gate still refuses a mismatch, which isRiskMismatch catches.
 */
export async function riskCheck(schemeCode) {
  const res = await postApiWithToken(nodeUrl("/suitability"), { scheme_code: schemeCode }, { silent: true }).catch(() => null);
  const data = res?.data;
  if (RISK_MISMATCH.has(data?.code)) return { kind: "mismatch", risk: data.risk || "" };
  const risk = normaliseRisk(data?.risk);
  if (data?.code === "risk_profile_missing" && SOFT_CHECK.has(risk)) return { kind: "softcheck", risk };
  return null;
}

/**
 * Several funds in one checkout (basket, spread): any fund above the profile → the mismatch
 * popup; else (no profile) any High / Very High fund → the soft check. Names the highest risk.
 */
export async function riskCheckAll(schemeCodes) {
  const checks = (await Promise.all(schemeCodes.map((c) => riskCheck(c)))).filter(Boolean);
  const kind = checks.some((c) => c.kind === "mismatch") ? "mismatch" : checks.length ? "softcheck" : null;
  if (!kind) return null;
  const rank = (r) => RISK_LEVELS.indexOf(normaliseRisk(r));
  const risk = checks.filter((c) => c.kind === kind).map((c) => c.risk).reduce((top, r) => (rank(r) > rank(top) ? r : top));
  return { kind, risk };
}

/** Mockup v2 — shown only while the investor has no risk profile; the order still goes. */
export function SelfSelectedBanner({ investor }) {
  const navigate = useNavigate();
  if (!investor || hasRiskProfile(investor)) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 dark:border-blue-500/30 dark:bg-blue-500/10">
      <span className="text-xs leading-snug text-slate-700 dark:text-[var(--text-secondary)]">
        <strong className="text-blue-700 dark:text-blue-300">Self-Selected Order:</strong> No risk profile on file. You can place this order directly or take a 30-sec check.
      </span>
      <button
        type="button"
        onClick={() => navigate("/risk")}
        className="shrink-0 whitespace-nowrap rounded-md border border-blue-300 bg-white px-2 py-1 text-xs font-semibold text-blue-700 dark:border-blue-500/40 dark:bg-transparent dark:text-blue-300"
      >
        30s Check
      </button>
    </div>
  );
}

const primary = "w-full py-2.5 rounded-lg bg-blue-600 text-white font-medium dark:bg-blue-500";
const secondary = "w-full py-2.5 rounded-lg border border-slate-300 text-slate-700 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)]";
const body = "text-sm text-slate-600 dark:text-[var(--text-secondary)]";

// `basket` (its scheme count) switches to the basket-checkout wording.
export default function RiskMismatchModal({ kind = "mismatch", risk, profile, basket = 0, distributor = null, onAssess, onConfirm, onChooseAnother, onClose }) {
  const fundRisk = risk ? `${risk} Risk` : "a higher risk level";
  const yours = profile ? `${profile} Risk` : "a lower risk level";
  // Name and ARN from the server (/disclaimers), never a literal.
  const firm = String(distributor?.legal_entity || "The distributor").replace(/Private Limited$/, "Pvt. Ltd.");
  let title;
  let content;
  let actions;
  if (kind === "softcheck") {
    title = "Risk Assessment Recommended";
    content = (
      <p className={body}>
        {basket ? (
          <>This basket includes schemes rated up to <strong>{fundRisk}</strong> ({basket} Regular schemes). Completing a quick 30-second assessment helps verify alignment with your risk comfort.</>
        ) : (
          <>This fund is rated <strong>{fundRisk}</strong>. Completing a quick 30-second assessment helps verify if this fund aligns with your comfort zone.</>
        )}
      </p>
    );
    actions = (
      <>
        <button type="button" onClick={onAssess} className={primary}>Take 30-Sec Assessment</button>
        <button type="button" onClick={onConfirm} className={secondary}>Skip &amp; Continue Investing</button>
      </>
    );
  } else if (basket) {
    title = "Higher Risk Alert";
    content = (
      <>
        <p className={body}>
          Your recorded profile is <strong>{yours}</strong>, while one or more schemes in this basket are rated <strong>{fundRisk}</strong> on the SEBI Risk-o-meter.
        </p>
        <p className={body}>You can still proceed if you are comfortable with higher volatility.</p>
      </>
    );
    actions = (
      <>
        <button type="button" onClick={onConfirm} className={primary}>Confirm &amp; Place Basket Order</button>
        <button type="button" onClick={onChooseAnother} className={secondary}>Review Basket Schemes</button>
      </>
    );
  } else {
    title = "Risk-Profile Mismatch Notice";
    // The mockup says "investment advisory"; §3.B (test/compliance.test.mjs) bars adviser terms.
    content = (
      <>
        <p className={body}>
          This scheme is rated <strong>{fundRisk}</strong>, which differs from your recorded <strong>{yours}</strong> profile and may involve higher volatility.
        </p>
        <p className={body}>
          {firm}{distributor?.arn ? ` (${distributor.arn})` : ""} does not provide investment advice; this order proceeds on your explicit instruction.
        </p>
      </>
    );
    actions = (
      <>
        <button type="button" onClick={onConfirm} className={primary}>Acknowledge &amp; Place Order</button>
        <button type="button" onClick={onChooseAnother} className={secondary}>Choose Another Fund</button>
      </>
    );
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="risk-mismatch-title" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] p-5 text-center space-y-3" onClick={(e) => e.stopPropagation()}>
        <h2 id="risk-mismatch-title" className="text-base font-semibold text-slate-900 dark:text-[var(--text-primary)]">{title}</h2>
        {content}
        {actions}
      </div>
    </div>
  );
}
