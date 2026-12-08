import { useEffect, useId, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import axios from "axios";
import { getApi } from "../../api/api";
import { nodeUrl } from "../../utils/nodeApi";
import { schemeDocsFor, selectedSchemeDocuments, SEBI_SID_REGISTER } from "../../utils/schemeDocs";
import { usePlatformSettings } from "../../hooks/usePlatformSettings";
import { EXEC_KEY, MONEY_OUT, RM_KEY, isAcknowledged, relevantNotices, requiredFor, wireAcks } from "../../utils/disclaimerAcks";

/**
 * Ticket 22 — the statutory notices every buying flow shows before confirmation.
 *
 * The text and the list of which ones must be ticked come from the server (/disclaimers),
 * so legal changes wording in one place and every checkout screen follows. The tick itself
 * travels with the order: the backend refuses a purchase, SIP, switch or modification whose
 * payload does not carry it, so this component is the investor's view of that gate rather
 * than the gate itself.
 *
 * Fail-closed on purpose. If /disclaimers cannot be reached there is nothing to show and
 * nothing to tick, so the button stays disabled — the alternative is submitting an order
 * that the server will refuse anyway, with a worse message.
 */

// The shipped wording, used only until the request lands. Not a fallback to submit on: the
// order is gated on the server's own list, not on this.
const FALLBACK = {
  market_risk: "Mutual fund investments are subject to market risks. Read all scheme related documents carefully.",
  past_performance: "Past performance is not indicative of future returns. Returns shown are not guaranteed.",
};

export function useDisclaimers(orderType = "") {
  const [text, setText] = useState(FALLBACK);
  const [allRequired, setRequired] = useState(null); // null = not loaded yet
  // B8 — what the server demands for THIS order type (a redemption drops the buy-only ones).
  const required = requiredFor(allRequired, orderType);
  // The boxes the investor has ticked. `acked` (below) is what travels with the order.
  const [checked, setChecked] = useState([]);
  const [rmEuin, setRmEuinState] = useState("");
  // AMFI §1.A.1 / §1.B — the distributor identity and the commission-structure link travel
  // with the text so one response defines what a checkout must show. A blank commission URL
  // renders no link at all: a dead link looks like disclosure and is not.
  const [meta, setMeta] = useState({
    distributor: null,
    commissionUrl: "",
    commissionVersion: "",
    commissionPublished: false,
    consentVersion: "",
    rms: [],
  });

  useEffect(() => {
    let live = true;
    getApi(nodeUrl("/disclaimers"))
      .then((res) => {
        if (!live) return;
        const data = res?.data?.data || res?.data;
        if (data?.disclaimers) setText(data.disclaimers);
        setRequired(Array.isArray(data?.required) ? data.required : []);
        setMeta({
          distributor: data?.distributor || null,
          commissionUrl: String(data?.commission_url || ""),
          commissionVersion: String(data?.commission_structure_version || ""),
          commissionPublished: data?.commission_published === true,
          consentVersion: String(data?.consent_text_version || ""),
          rms: Array.isArray(data?.rms) ? data.rms.filter((r) => r?.euin) : [],
        });
      })
      .catch(() => live && setRequired([]));
    return () => {
      live = false;
    };
  }, []);

  const toggle = (key) =>
    setChecked((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  // Who helped (or that nobody did) IS the statement, so changing it clears the tick.
  const setRmEuin = (euin) => {
    setRmEuinState(String(euin || ""));
    setChecked((prev) => prev.filter((k) => k !== RM_KEY && k !== EXEC_KEY));
  };

  // Audit #33 — execution-only OR assisted-by-<EUIN>, never both (utils/disclaimerAcks.js).
  const acked = wireAcks(checked, rmEuin);
  const ready =
    Array.isArray(required) && required.length > 0 && required.every((k) => isAcknowledged(k, checked, rmEuin));

  return { text, required, checked, acked, toggle, ready, rmEuin, setRmEuin, ...meta };
}

/**
 * Audit #32 — which scheme this checkout is for, without every page having to say so: the
 * page's own `schemeName`, else the route (/mutual_fund/:isin/:code/…), else router state
 * (redeem/switch arrive with the holding's code). The name is only used to pick the fund
 * house whose documents to link — a switch stays inside one AMC, so the source's house is
 * the destination's too. Unknown leaves SEBI's register, which is never wrong.
 */
function useSchemeName(given = "") {
  const { isin, code } = useParams();
  const state = useLocation().state || {};
  const known = given || state.fund?.name || state.scheme_name || state.name || "";
  const lookupIsin = isin || state.isin || state.fund?.scheme_isin || "";
  const lookupCode = code || state.scheme_bse_code || state.code || state.fund?.scheme_bse_code || "";
  const [fetched, setFetched] = useState("");

  useEffect(() => {
    if (known || (!lookupIsin && !lookupCode)) return undefined;
    let live = true;
    // axios, not postApi: a background lookup must not toast. Failing, SEBI's register stands.
    axios
      .post(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), { isin: lookupIsin, scheme_code: lookupCode })
      .then((res) => live && setFetched(String(res?.data?.data?.lists?.[0]?.name || "")))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [known, lookupIsin, lookupCode]);

  return known || fetched;
}

/**
 * The extra links AMFI requires NEXT TO the consent they belong to, rather than buried in a
 * footer: a commission structure the investor is agreeing to pay, and the scheme documents
 * they are confirming they have read.
 *
 * Scheme documents come from ONE maintained map (utils/schemeDocs.js) — BSE's master carries
 * no SID/SAI/KIM URLs and no free feed publishes them per scheme. The label says where the
 * link goes (the fund house's site, or SEBI's register), because promising a direct KIM link
 * that lands on a downloads index is worse than saying so. The `schemeDocsUrl` a page may
 * still pass is ignored on purpose: it was the AMC factsheet URL, not a documents page.
 */
const linkClass =
  "underline underline-offset-2 text-[var(--accent,#ED1C24)] hover:opacity-80";

function ConsentExtra({ consentKey, commissionUrl, commissionPublished, schemeName, documents }) {
  if (consentKey === "regular_plan_commission" && commissionUrl) {
    return (
      <>
        {" "}
        <a href={commissionUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
          View our AMC-wise trail commission structure
        </a>
        {/* The page is linked before the AMC-wise rates exist; it says so, and so does this. */}
        {commissionPublished ? null : " (rates not yet published)"}
      </>
    );
  }
  if (consentKey === "scheme_documents") {
    if (documents?.length) return documents.map((doc, i) => (
      <span key={doc.code || doc.isin || i} className="block mt-1">
        {doc.name || "Selected scheme"}: {doc.available ? ["sid", "sai", "kim"].map((kind) => (
          <a key={kind} href={doc[kind]} target="_blank" rel="noopener noreferrer" className={`${linkClass} mr-2`}>{kind.toUpperCase()}</a>
        )) : <span>{/* QA I42 — a missing link goes to SEBI's register, never "not published". */}SID/SAI/KIM: <a href={SEBI_SID_REGISTER} target="_blank" rel="noopener noreferrer" className={linkClass}>SEBI scheme documents</a> · <a href={schemeDocsFor(doc.name).url} target="_blank" rel="noopener noreferrer" className={linkClass}>Fund house documents</a></span>}
      </span>
    ));
    const { amc, url } = schemeDocsFor(schemeName);
    return (
      <>
        {" "}
        <a href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {amc
            ? `Scheme documents (SID/SAI/KIM) on the ${amc} website`
            : "Find the SID on SEBI's register of Scheme Information Documents (the SAI and KIM are on the fund house's website)"}
        </a>
      </>
    );
  }
  return null;
}

// QA I41 — the same ELSS rule as the backend's catalogue (Backend mf/scheme.js).
const ELSS = /\belss\b|tax\s*saver|long term equity|taxgain/i;
export const isElss = (s = {}) =>
  ELSS.test([s.name, s.scheme_name, s.category, s.scheme_category, s.subCategory, s.sub_category].filter(Boolean).join(" "));
export const ELSS_LINE = "ELSS funds carry a statutory lock-in period of 3 years.";
export const isIdcw = (s = {}) => /\bidcw\b|dividend/i.test([s.name, s.scheme_name, s.payout].filter(Boolean).join(" "));

const ORDER_LABEL = {
  lumpsum: "lumpsum investment", sip: "SIP", topup: "SIP top-up", switch: "switch", stp: "STP", swp: "SWP",
  redeem: "redemption", sip_modify: "SIP change", sip_cancel: "SIP cancellation", spread: "spread investment", purchase: "lumpsum investment",
};

export const SIP_CONSENT = "I have read the scheme documents (SID, SAI & KIM) and agree to the regulatory disclosures and order terms above.";
export const BASKET_CONSENT = "I have read the SID, SAI & KIM for all basket schemes and agree to the disclosures and basket order terms above";

/** QA I40 — the one consent sentence, built from the order type, single/basket, and the schemes' risk. */
export function masterConsent(orderType, schemes = []) {
  // Client 2026-12-08 — the SIP screen's own wording (the riskometer is in its header).
  if (orderType === "sip") return SIP_CONSENT;
  if (orderType === "basket") return BASKET_CONSENT;
  const funds = schemes.filter((s) => s && (s.name || s.scheme_name || s.code));
  const what = ORDER_LABEL[orderType] || "order";
  const order = funds.length > 1 ? `basket ${what} across ${funds.length} schemes` : what;
  const risks = [...new Set(funds.map((s) => s.risk || s.riskometer).filter(Boolean))];
  // B8 — the riskometer is about what you buy; a redemption or SWP is not agreeing to it.
  const risk = MONEY_OUT.has(orderType) ? "" : risks.length
    ? `, including the risk shown on the riskometer (${risks.join(", ")})`
    : `, including the risk shown on ${funds.length > 1 ? "each scheme's" : "the scheme's"} riskometer`;
  return `I have read and agree to all of the above for this ${order}${risk}.`;
}

// Client 2026-12-08 — order screens whose disclosures start folded.
export const FOLDED = new Set(["sip", "lumpsum", "basket"]);

const liClass = "text-[13px] leading-snug text-slate-700 dark:text-[var(--text-secondary)]";

const fill = (template, rm) =>
  String(template || "")
    .split("{rm}").join(rm?.name || "your relationship manager")
    .split("{euin}").join(rm?.euin || "");

/** Audit #33 — "assisted by", offered only when the admin has registered RMs. */
function AssistedBy({ rms, rmEuin, setRmEuin }) {
  const group = useId();
  const field =
    "rounded-md border border-slate-300 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] text-slate-800 dark:text-[var(--text-primary)] px-2 py-1 text-[13px]";
  return (
    <fieldset className="space-y-1.5 pb-2 border-b border-slate-100 dark:border-[var(--border-color)]">
      <legend className="text-[13px] font-medium text-slate-800 dark:text-[var(--text-primary)] mb-1">
        How are you placing this order?
      </legend>
      <label className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-[var(--text-secondary)] cursor-pointer">
        <input type="radio" name={group} checked={!rmEuin} onChange={() => setRmEuin("")} />
        On my own, without advice from any of our staff (execution-only)
      </label>
      <label className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700 dark:text-[var(--text-secondary)] cursor-pointer">
        <input type="radio" name={group} checked={Boolean(rmEuin)} onChange={() => setRmEuin(rms[0].euin)} />
        With help from a relationship manager
        {rmEuin ? (
          <select value={rmEuin} onChange={(e) => setRmEuin(e.target.value)} aria-label="Relationship manager" className={field}>
            {rms.map((r) => (
              <option key={r.euin} value={r.euin}>
                {r.name || "Relationship manager"} · EUIN {r.euin}
              </option>
            ))}
          </select>
        ) : null}
      </label>
    </fieldset>
  );
}

export default function OrderDisclaimers({
  text,
  required,
  checked,
  acked,
  toggle,
  commissionUrl = "",
  commissionPublished = false,
  rms = [],
  rmEuin = "",
  setRmEuin,
  schemeName = "",
  schemes = [],
  className = "",
  // Roadmap 3.3 — an order the client's RM started: the RM is fixed, execution-only is not offered.
  lockRm = false,
  // QA I40 — what is being placed (lumpsum, sip, redeem, …), for the one consent sentence.
  orderType = "",
  distributor = null,
}) {
  const scheme = useSchemeName(schemeName);
  const params = useParams();
  const state = useLocation().state || {};
  const { data: settings } = usePlatformSettings();
  const selected = schemes.length ? schemes : [{ name: scheme, code: params.code || state.scheme_bse_code || state.code, isin: params.isin || state.isin }];
  const documents = selectedSchemeDocuments(selected, settings?.scheme_media || []);
  if (!Array.isArray(required)) {
    return <p className={`text-[13px] text-slate-500 dark:text-[var(--text-secondary)] ${className}`}>Loading disclosures…</p>;
  }
  // `checked` from useDisclaimers; a caller passing only `acked` still sees its ticks.
  const ticked = checked || acked || [];
  const offerRm = rms.length > 0 && required.includes(EXEC_KEY) && typeof setRmEuin === "function";
  const rm = offerRm ? rms.find((r) => r.euin === rmEuin) : null;
  // Everything is shown as a statement; QA I40 — ONE checkbox accepts them all. The RM
  // declaration is not a notice of its own — it takes execution_only's place when assisted.
  const keys = relevantNotices([...new Set([...required, ...Object.keys(text)])].filter((k) => k !== RM_KEY), required, orderType);
  const declKeys = required.filter((k) => k !== RM_KEY).map((k) => (k === EXEC_KEY && rm ? RM_KEY : k));
  const allTicked = declKeys.length > 0 && declKeys.every((k) => ticked.includes(k));
  // toggle() flips one key; flip exactly the ones that differ from the target state.
  const tickAll = () => declKeys.filter((k) => ticked.includes(k) === allTicked).forEach(toggle);
  // Client 2026-12-08 — the basket checkout's own wording; ELSS/IDCW lines only when a leg is one.
  const basket = orderType === "basket";
  const firm = distributor?.legal_entity || "the distributor";
  return (
    <div className={`rounded-lg border border-slate-200 dark:border-[var(--border-color)] p-3 space-y-2 ${className}`}>
      {offerRm && !lockRm ? <AssistedBy rms={rms} rmEuin={rmEuin} setRmEuin={setRmEuin} /> : null}
      {/* Client 2026-12-08 — the notices fold under one heading. Open by default, except on the
          SIP and lumpsum screens, which the client asked to start folded (order-window mockup);
          the one consent tick below stays in view either way. */}
      <details open={!FOLDED.has(orderType)} className="group">
        <summary className="flex items-center justify-between gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[13px] font-semibold text-slate-800 dark:text-[var(--text-primary)]">
          {basket ? "Important Regulatory Disclosures" : "Important Regulatory Disclosures & Information"}
          <span className="text-[13px] transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
        </summary>
      <ul className="list-disc pl-5 space-y-1.5 mt-2">
        {basket ? (
          <>
            {/* Client 2026-12-09 — exactly the checkout mockup's lines (wealthcrop-basket-order-checkout.html):
                no per-scheme links, no commission link, no execution-only line. */}
            <li className={liClass}>
              Mutual fund investments are subject to market risks; read all scheme documents (<strong>SID, SAI &amp; KIM</strong>) for every scheme in this basket carefully before investing. Past performance is not indicative of future returns.
            </li>
            <li className={liClass}>
              Offered under Regular Plans via <strong>{firm.replace(/Private Limited$/, "Pvt. Ltd.")}</strong> (AMFI-Reg. MFD{distributor?.arn ? <>, <strong>{distributor.arn}</strong></> : null}). <strong>₹0 platform fee</strong>; {distributor?.legal_entity?.split(" ")[0] || "the distributor"} earns trail commission from the respective AMCs.
            </li>
            <li className={liClass}>
              Basket orders place individual scheme orders via exchange/RTA rails according to your selected weights, subject to scheme minimums, cut-off times, exit loads, and valid mandate/2FA approval. Units are allotted per scheme at applicable NAV upon fund realization.
            </li>
          </>
        ) : FOLDED.has(orderType) ? (
          <>
            {/* Client 2026-12-08 — the SIP and lumpsum wording. The execution-only (or RM) line
                and the SID/SAI/KIM links stay: the order still declares both, so they are shown. */}
            <li className={liClass}>
              Mutual fund investments are subject to market risks; read all scheme-related documents (SID, SAI, KIM) carefully before investing. Past performance is not indicative of future returns, and returns are neither assured nor guaranteed.
              <ConsentExtra consentKey="scheme_documents" schemeName={scheme} documents={documents} />
            </li>
            <li className={liClass}>
              {`Offered under Regular Plans via ${firm} (AMFI-Registered Mutual Fund Distributor${distributor?.arn ? `, ${distributor.arn}` : ""}). No separate platform fee is charged to investors; ${distributor?.legal_entity?.split(" ")[0] || "the distributor"} receives trail commission from the AMC.`}
              <ConsentExtra consentKey="regular_plan_commission" commissionUrl={commissionUrl} commissionPublished={commissionPublished} />
            </li>
            <li className={liClass}>
              Orders are executed on exchange rails subject to cut-off times, scheme/AMC rules, and active mandate/2FA terms. Units are allotted at the applicable NAV once funds are realized, which may differ from any indicative NAV displayed.
            </li>
            {required.includes(EXEC_KEY) ? <li className={liClass}>{rm ? fill(text[RM_KEY], rm) : text[EXEC_KEY]}</li> : null}
          </>
        ) : keys.map((key) => {
          const declKey = key === EXEC_KEY && rm ? RM_KEY : key;
          // Audit #32 — 13px, not 11: these are the statements the investor signs.
          return (
            <li key={key} className="text-[13px] leading-snug text-slate-700 dark:text-[var(--text-secondary)]">
              {declKey === RM_KEY ? fill(text[RM_KEY], rm) : text[key]}
              <ConsentExtra
                consentKey={key}
                commissionUrl={commissionUrl}
                commissionPublished={commissionPublished}
                schemeName={scheme}
                documents={documents}
              />
            </li>
          );
        })}
        {selected.some(isElss) ? (
          <li className="text-[13px] leading-snug font-medium text-slate-800 dark:text-[var(--text-primary)]">
            {basket ? "ELSS schemes in this basket carry a 3-year statutory lock-in from unit allotment." : ELSS_LINE}
          </li>
        ) : null}
        {basket && selected.some(isIdcw) ? (
          <li className={liClass}>IDCW payouts/reinvestments depend on distributable surplus and AMC declaration; not assured.</li>
        ) : null}
      </ul>
      </details>
      <label className="flex items-start gap-2 cursor-pointer pt-2 border-t border-slate-100 dark:border-[var(--border-color)]">
        <input type="checkbox" checked={allTicked} onChange={tickAll} className="mt-0.5 shrink-0" aria-label="Accept all of the above" />
        <span className="text-[13px] leading-snug font-medium text-slate-800 dark:text-[var(--text-primary)]">
          {orderType === "basket" ? (
            <>
              {/* Client 2026-12-08 — the mockup links "SID, SAI & KIM" to SEBI's register. */}
              {BASKET_CONSENT.split("SID, SAI & KIM")[0]}
              <a href={SEBI_SID_REGISTER} target="_blank" rel="noopener noreferrer" className={linkClass}>SID, SAI &amp; KIM</a>
              {BASKET_CONSENT.split("SID, SAI & KIM")[1]}
            </>
          ) : (
            <>{masterConsent(orderType, selected)}</>
          )}
        </span>
      </label>
    </div>
  );
}
