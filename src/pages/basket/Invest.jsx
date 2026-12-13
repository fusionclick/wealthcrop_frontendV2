import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaArrowLeft } from "react-icons/fa";
import { getApiWithToken, postApiWithToken } from "../../api/api";
import { apiErrorMessage, nodeUrl, validateInvestorReady } from "../../utils/nodeApi";
import { splitByPercent } from "../../utils/spread";
import { toastError, toastSuccess } from "../../utils/notifyCustom";
import OrderDisclaimers, { isElss, isIdcw, useDisclaimers } from "../../components/mutual_fund/OrderDisclaimers";
import RiskMismatchModal, { SelfSelectedBanner, riskCheckAll } from "../../components/mutual_fund/RiskMismatchModal";
import { basketMinimum } from "../../utils/basketMath";
import { FALLBACK_SIP_DAYS, nextOccurrence, ordinal } from "../../utils/sipDates";
import { RISK_LEVELS, normaliseRisk } from "../../utils/advisor";

/**
 * Audit #11 — "Invest in this basket"; client 2026-12-08 — Basket SIP or Basket Lumpsum
 * (the basket-checkout mockup).
 *
 * One acknowledgement, one amount split by the basket's own weights, one click: the server
 * (Node /basketCheckout or /basketSip) re-splits by the weights Laravel stores, refuses up
 * front if any fund cannot take its share, and otherwise places one purchase (or registers
 * one SIP) per fund through the same gates as a single fund. The preview here is the same
 * paisa-exact split and the same per-fund rules (/basketRules) — but it is only a preview.
 */
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const RESULT = {
  placed: { label: "Placed", tone: "text-emerald-700 dark:text-emerald-400" },
  held: { label: "Held for approval", tone: "text-amber-700 dark:text-amber-300" },
  refused: { label: "Refused", tone: "text-red-600 dark:text-red-400" },
  not_placed: { label: "Not placed", tone: "text-slate-500 dark:text-[var(--text-secondary)]" },
};
const FREQ_LABEL = { m: "Monthly", q: "Quarterly" };
const humanDate = (isoDay) =>
  new Date(`${isoDay}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const yearsLater = (isoDay, n) => `${Number(isoDay.slice(0, 4)) + n}${isoDay.slice(4)}`;
const field = "w-full border rounded-lg px-3 py-2 dark:bg-[var(--white-5)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)]";
const labelText = "block text-sm font-medium mb-1 text-slate-700 dark:text-[var(--text-secondary)]";
const badge = "text-[11px] font-semibold px-2 py-0.5 rounded border";

export default function Invest({ baskets }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const basket = Array.isArray(baskets) ? baskets.find((b) => String(b.id) === String(id)) : null;
  const { data: investor } = useSelector((state) => state.investorData);
  const disc = useDisclaimers();
  const [plan, setPlan] = useState(null);
  const [failed, setFailed] = useState(false);
  // Each fund's minimums, SIP days and riskometer, from Node /basketRules (by code).
  const [rules, setRules] = useState({});
  const [mode, setMode] = useState("sip");
  const [freq, setFreq] = useState("m");
  const [day, setDay] = useState(null);
  const [endOn, setEndOn] = useState(false);
  const [endDate, setEndDate] = useState("");
  // Client report p.25 — no fixed ₹5000 default: the field starts at this basket's own minimum
  // once the funds' minimums are known (effect below), and is never overwritten after that.
  // QA I21 — a goal's "Invest" opens this page with ?amount= (that goal's monthly need) filled in.
  const [searchParams] = useSearchParams();
  const [amount, setAmount] = useState(() => (Number(searchParams.get("amount")) > 0 ? Number(searchParams.get("amount")) : ""));
  const [placing, setPlacing] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [paying, setPaying] = useState(false);
  const [riskPopup, setRiskPopup] = useState(null);
  // Client 2026-10-09 — the multi-leg order is authorised by an OTP mailed to the investor.
  // The server spends it once, after every fund's share has passed its checks.
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  // Audit #22 — an ACTIVE mandate pays the basket's SIPs, as on the single-fund SIP page.
  const [activeMandate, setActiveMandate] = useState(null);

  const sendOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await postApiWithToken(`${import.meta.env.VITE_URL}/orders/otp/send`, {}, { silent: true, throwOnError: true });
      setOtpSent(true);
      toastSuccess(res?.data?.message || "OTP sent to your registered email.");
    } catch (e) {
      toastError(apiErrorMessage(e, "Could not send the OTP. Please try again."));
    } finally {
      setSendingOtp(false);
    }
  };

  // The basket's own codes and weights — what the server splits by.
  useEffect(() => {
    getApiWithToken(`${import.meta.env.VITE_URL}/baskets/${id}/checkout`)
      .then((res) => {
        const data = res?.data?.data;
        if (data?.legs) setPlan(data);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [id]);

  // Only to preview and warn early; the server checks every rule again.
  useEffect(() => {
    if (!plan?.legs) return undefined;
    let live = true;
    postApiWithToken(nodeUrl("/basketRules"), { data: { basket_id: Number(id) } }, { silent: true })
      .then((res) => live && setRules(Object.fromEntries((res?.data?.legs || []).map((r) => [r.code, r]))))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [plan, id]);

  useEffect(() => {
    if (!investor?.kyc?.ucc_code) return;
    postApiWithToken(nodeUrl("/mandateStatus"), {}, { silent: true })
      .then((res) => {
        const rows = Array.isArray(res?.data?.mandates) ? res.data.mandates : [];
        setActiveMandate(rows.find((m) => m.status === "approved" && m.exch_mandate_id) || null);
      })
      .catch(() => {});
  }, [investor?.kyc?.ucc_code]);

  const sip = mode === "sip";
  const legs = useMemo(() => {
    if (!plan?.legs) return [];
    const weights = plan.legs.map((l) => Number(l.weight));
    // A SIP instalment is whole rupees (the server splits the same way): split hundreds of
    // paise, i.e. rupees, instead of paise.
    const shares = sip
      ? splitByPercent(Math.round(Number(amount) || 0) / 100, weights).map((x) => Math.round(x * 100))
      : splitByPercent(Number(amount) || 0, weights);
    return plan.legs.map((l, i) => {
      const r = rules[l.code] || {};
      const row = r.sip?.[freq];
      // Why this fund cannot take a SIP at this frequency at all (no amount fixes it).
      const sipBlock = !sip || !r.found ? null : !r.sip?.allowed ? "This scheme does not accept SIPs." : !row ? `This scheme has no ${FREQ_LABEL[freq].toLowerCase()} SIP.` : null;
      return {
        ...l,
        amount: shares[i],
        min: sip ? row?.min || 0 : r.minLumpsum || 0,
        days: row?.days?.length ? row.days : FALLBACK_SIP_DAYS,
        sipBlock,
        risk: normaliseRisk(r.risk),
        elss: isElss({ name: l.name, category: r.category }),
        idcw: isIdcw({ name: l.name, payout: r.payout }),
      };
    });
  }, [plan, amount, rules, freq, sip]);
  const notFunds = legs.filter((l) => l.asset_type !== "mutual_fund");
  const short = legs.filter((l) => l.min > 0 && l.amount < l.min);
  const blocked = legs.filter((l) => l.sipBlock);
  // Client 2026-10-09 — the smallest amount every fund can take its share of (min ÷ weight).
  const minimum = basketMinimum(legs);
  useEffect(() => {
    if (minimum > 0) setAmount((a) => (a === "" ? minimum : a));
  }, [minimum]);

  // One debit day for every fund: only the days all of them accept.
  const days = useMemo(() => legs.reduce((acc, l) => acc.filter((d) => l.days.includes(d)), FALLBACK_SIP_DAYS), [legs]);
  const sipDay = days.includes(day) ? day : days.includes(25) ? 25 : days[0];
  const startDate = sipDay ? nextOccurrence(sipDay) : "";
  const endBad = sip && endOn && !(endDate > startDate);

  const highest = legs.reduce((top, l) => (RISK_LEVELS.indexOf(l.risk) > RISK_LEVELS.indexOf(top) ? l.risk : top), null);
  const hasElss = legs.some((l) => l.elss);
  const hasIdcw = legs.some((l) => l.idcw);
  const curated = plan?.is_curated ?? basket?.is_curated;

  const canSubmit =
    !placing && disc.ready && Number(amount) > 0 && !short.length && !notFunds.length && otp.length === 6 && (!sip || (sipDay && !blocked.length && !endBad));

  const invest = async (riskAck = false) => {
    const ready = validateInvestorReady(investor);
    if (ready) return toastError(ready);
    // Client 2026-12-08 — the risk popup opens before anything is sent, as on a single fund.
    if (!riskAck) {
      // Any leg above the profile → the mismatch alert; else (no profile) any High/Very High leg →
      // the soft check. Either way the popup names the highest risk among those legs.
      const check = await riskCheckAll(legs.map((l) => l.code));
      if (check) {
        setRiskPopup({ ...check, risk: check.risk || highest || "" });
        return;
      }
    }
    setPlacing(true);
    setOutcome(null);
    const ack = riskAck ? { risk_mismatch_ack: true } : {};
    try {
      const res = sip
        ? await postApiWithToken(
            nodeUrl("/basketSip"),
            {
              data: {
                basket_id: Number(id),
                amount: Number(amount),
                freq,
                txn_date: sipDay,
                start_date: startDate,
                ...(endOn ? { end_date: endDate } : {}),
                ...(activeMandate ? { exch_mandate_id: Number(activeMandate.exch_mandate_id) } : {}),
                acknowledged: disc.acked,
                otp,
                ...ack,
              },
            },
            { silent: true, throwOnError: true }
          )
        : await postApiWithToken(
            nodeUrl("/basketCheckout"),
            { data: { basket_id: Number(id), amount: Number(amount), acknowledged: disc.acked, otp, ...ack } },
            { silent: true, throwOnError: true }
          );
      setOutcome({ ok: true, sip, ...res?.data });
      setOtp("");
      setOtpSent(false);
    } catch (e) {
      // A refusal up front comes back with the reason on each fund: show those, not a toast.
      const body = e?.response?.data;
      if (body?.data?.legs) setOutcome({ ok: false, sip, message: body.message, legs: body.data.legs });
      else toastError(apiErrorMessage(e, sip ? "The basket SIP could not be registered." : "The basket could not be invested."));
    } finally {
      setPlacing(false);
    }
  };

  // Mockup "Cancel": back to an open-ended SIP and an unticked consent.
  const reset = () => {
    setEndOn(false);
    disc.checked.forEach(disc.toggle);
    setOtp("");
    setOutcome(null);
  };

  const placedIds = (outcome?.legs || []).filter((l) => l.result === "placed" && l.order_id).map((l) => l.order_id);
  // Every order placed here is paid for on BSE's page, all of them in one payment.
  const pay = async () => {
    setPaying(true);
    try {
      const res = await postApiWithToken(nodeUrl(import.meta.env.VITE_GET_PAYMENT_LINK || "/get-payment-link"), {
        data: { investor: { ucc: investor?.kyc?.ucc_code }, order_ids: placedIds, requested_method: "exch_pg_page", payment_mode: ["upi", "netbanking"], redirection_url: `${window.location.origin}/user/order/mutual-funds` },
      });
      const link = res?.response?.data?.exch_pg_page_link || res?.data?.exch_pg_page_link;
      if (link) window.location.assign(link);
      else toastError("The exchange did not return a payment link. Pay for these orders from Orders.");
    } finally {
      setPaying(false);
    }
  };

  if (failed) return <div className="p-10 text-center text-slate-500 dark:text-[var(--text-secondary)]">This basket could not be loaded.</div>;
  if (!plan) return <div className="p-10 text-center text-slate-500 dark:text-[var(--text-secondary)]">Loading basket…</div>;

  const firstShort = short[0];

  return (
    <div className="min-h-screen p-6 bg-[#f3f7fb] dark:bg-[var(--app-bg)]">
      <div className="max-w-3xl mx-auto mb-4">
        <Link to={`/basket/${id}`} className="inline-flex items-center font-medium text-sm text-white bg-blue-500 hover:bg-blue-600 rounded-lg px-4 py-2 transition shadow-lg">
          <FaArrowLeft className="mr-2" /> Back to Basket
        </Link>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
          {curated ? "Curated Regular-Plan Basket" : "Self-Curated Custom Basket"}
        </p>
        <h1 className="text-2xl font-bold text-blue-950 dark:text-[var(--text-primary)]">{basket?.name || plan.name}</h1>
        <div className="mt-1 flex items-center justify-between text-sm text-slate-600 dark:text-[var(--text-secondary)]">
          <span>{legs.length} Regular Schemes • Total Weight: 100%</span>
          {minimum > 0 && <span>Min {money(minimum)}</span>}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {highest && <span className={`${badge} bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30`}>Highest Risk: {highest}</span>}
          <span className={`${badge} bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30`}>Regular Plans Only</span>
          {hasElss && <span className={`${badge} bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30`}>Includes ELSS (3-Yr Lock-In)</span>}
          {hasIdcw && <span className={`${badge} bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30`}>Includes IDCW</span>}
        </div>
      </div>

      <div className="max-w-3xl mx-auto bg-white dark:bg-[var(--card-bg)] rounded-xl p-6 shadow space-y-4">
        <SelfSelectedBanner investor={investor} />
        <div role="tablist" aria-label="Basket order type" className="grid grid-cols-2 gap-1 rounded-lg border p-1 dark:border-[var(--border-color)]">
          {[["sip", "Basket SIP"], ["lumpsum", "Basket Lumpsum"]].map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setOutcome(null);
              }}
              className={`py-2 rounded-md text-sm font-semibold ${mode === m ? "bg-blue-600 text-white" : "text-slate-600 dark:text-[var(--text-secondary)]"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={sip ? "grid grid-cols-2 gap-3" : ""}>
          <label className="block">
            <span className={labelText}>{sip ? `Total ${FREQ_LABEL[freq]} SIP (₹)` : "Total Lumpsum Amount (₹)"}</span>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setOutcome(null);
              }}
              className={field}
            />
          </label>
          {sip && (
            <label className="block">
              <span className={labelText}>Frequency</span>
              <select value={freq} onChange={(e) => setFreq(e.target.value)} className={field}>
                <option value="m">Monthly</option>
                <option value="q">Quarterly</option>
              </select>
            </label>
          )}
        </div>

        {sip && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className={labelText.replace("mb-1", "")}>SIP Debit Day (All Schemes)</span>
              {!endOn && (
                <button
                  type="button"
                  onClick={() => {
                    setEndOn(true);
                    setEndDate((d) => d || (startDate ? yearsLater(startDate, 10) : ""));
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  + Set End Date
                </button>
              )}
            </div>
            {days.length ? (
              <select value={sipDay} onChange={(e) => setDay(Number(e.target.value))} className={field}>
                {days.map((d) => (
                  <option key={d} value={d}>
                    {ordinal(d)} of every {freq === "q" ? "quarter" : "month"}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-red-600 dark:text-red-400">These funds share no SIP date, so one basket SIP cannot debit them together.</p>
            )}
            {startDate && (
              <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-[var(--text-secondary)]">
                <span>
                  First Debit: <strong className="text-slate-800 dark:text-[var(--text-primary)]">{humanDate(startDate)}</strong>
                </span>
                <span className={`font-semibold ${endOn ? "text-blue-600 dark:text-blue-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {endOn ? "Fixed End Date" : "Runs Until Cancelled"}
                </span>
              </div>
            )}
            {endOn && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1">
                  <span className={labelText.replace("mb-1", "")}>Custom End Date</span>
                  <button type="button" onClick={() => setEndOn(false)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                    Reset to Until Cancelled
                  </button>
                </div>
                <input type="date" min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} className={field} />
                {endBad && <p className="mt-1 text-xs text-red-600 dark:text-red-400">The end date must be after the first debit.</p>}
              </div>
            )}
          </div>
        )}

        <div className="rounded-lg border p-3 dark:border-[var(--border-color)]">
          <div className="flex justify-between text-sm font-semibold pb-2 mb-1 border-b text-slate-800 dark:text-[var(--text-primary)] dark:border-[var(--border-color)]">
            <span>Basket Allocation Breakdown</span>
            <span className="font-medium text-slate-500 dark:text-[var(--text-secondary)]">100% Total</span>
          </div>
          <ul>
            {legs.map((l) => (
              <li key={l.code} className="flex justify-between gap-3 py-1.5 border-b border-dashed last:border-0 dark:border-[var(--border-color)]">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-[var(--text-primary)]">
                    {l.name}
                    {l.elss && <span className="ml-1.5 align-middle text-[10px] font-bold px-1.5 py-px rounded border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30">ELSS</span>}
                    {l.idcw && <span className="ml-1.5 align-middle text-[10px] font-bold px-1.5 py-px rounded border bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30">IDCW</span>}
                  </p>
                  {l.min > 0 && (
                    <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)]">
                      Min {sip ? "SIP" : "Lumpsum"}: {money(l.min)}
                    </p>
                  )}
                  {l.sipBlock && <p className="text-xs text-red-600 dark:text-red-400">{l.sipBlock}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-sm font-semibold ${l.min > 0 && l.amount < l.min ? "text-red-600 dark:text-red-400" : "text-slate-800 dark:text-[var(--text-primary)]"}`}>{money(l.amount)}</p>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{l.weight}%</p>
                </div>
              </li>
            ))}
          </ul>
          {firstShort && (
            <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {firstShort.name} requires at least {money(firstShort.min)} ({firstShort.weight}% weight needs minimum {money(minimum)} total basket amount).
            </p>
          )}
          {notFunds.length > 0 && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              This basket also holds stocks/ETFs, which basket checkout cannot buy. Buy those from their own pages.
            </p>
          )}
        </div>

        <OrderDisclaimers {...disc} orderType="basket" schemes={legs} />

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 min-w-[180px]">
            <span className={labelText}>OTP to authorise these orders</span>
            <input
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder={otpSent ? "6-digit code from your email" : "Send the OTP first"}
              disabled={!otpSent}
              className="w-full border rounded-lg px-3 py-2 tracking-widest dark:bg-[var(--white-5)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)] disabled:opacity-60"
            />
          </label>
          <button
            type="button"
            onClick={sendOtp}
            disabled={sendingOtp || !disc.ready}
            className="px-4 py-2 rounded-lg border border-blue-600 text-blue-700 dark:text-blue-400 text-sm font-medium disabled:opacity-50"
          >
            {sendingOtp ? "Sending…" : otpSent ? "Resend OTP" : "Send OTP"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={reset} className="py-3 rounded-xl font-medium border border-slate-300 text-slate-600 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)]">
            Cancel
          </button>
          <button type="button" onClick={() => invest()} disabled={!canSubmit} className="py-3 rounded-xl font-medium bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50">
            {placing ? (sip ? "Registering one SIP per fund…" : "Placing one order per fund…") : sip ? "Start Basket SIP" : "Invest in Basket"}
          </button>
        </div>

        {outcome && (
          <div className="rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-4 space-y-2">
            {!outcome.ok && <p className="text-sm font-medium text-red-600 dark:text-red-400">{outcome.message}</p>}
            {outcome.ok && (
              <p className="text-sm font-medium text-slate-800 dark:text-[var(--text-primary)]">
                {outcome.placed} {outcome.sip ? "registered" : "placed"} · {outcome.held} held for approval · {outcome.refused} refused
              </p>
            )}
            <ul className="space-y-1">
              {(outcome.legs || []).map((l) => (
                <li key={l.code} className="text-sm">
                  <span className="text-slate-700 dark:text-[var(--text-primary)]">{l.name}</span>{" "}
                  <span className="text-slate-500 dark:text-[var(--text-secondary)]">{money(l.amount)}</span>{" "}
                  <span className={`font-medium ${(RESULT[l.result] || RESULT.not_placed).tone}`}>
                    — {outcome.sip && l.result === "placed" ? "Registered" : (RESULT[l.result] || RESULT.not_placed).label}
                  </span>
                  {l.order_id ? <span className="text-slate-500 dark:text-[var(--text-secondary)]"> · order {l.order_id}</span> : null}
                  {l.reg_no ? <span className="text-slate-500 dark:text-[var(--text-secondary)]"> · SIP {l.reg_no}</span> : null}
                  {l.reason ? <span className="block text-xs text-slate-500 dark:text-[var(--text-secondary)]">{l.reason}</span> : null}
                </li>
              ))}
            </ul>
            {outcome.ok && outcome.sip && outcome.placed > 0 && !activeMandate && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                These SIPs need an auto-debit mandate to run. Set it up from{" "}
                <Link to="/mutual_fund/manage-sip" className="underline">Manage SIPs</Link>.
              </p>
            )}
            {placedIds.length > 0 && (
              <button
                type="button"
                onClick={pay}
                disabled={paying}
                className="mt-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {paying ? "Opening payment…" : `Pay for ${placedIds.length} order${placedIds.length === 1 ? "" : "s"}`}
              </button>
            )}
          </div>
        )}
      </div>

      {riskPopup !== null && (
        <RiskMismatchModal
          {...riskPopup}
          distributor={disc.distributor}
          basket={legs.length}
          profile={(investor?.riskProfile || investor?.risk_profile)?.profile || ""}
          onAssess={() => navigate("/risk")}
          onConfirm={() => {
            setRiskPopup(null);
            invest(true);
          }}
          onChooseAnother={() => setRiskPopup(null)}
          onClose={() => setRiskPopup(null)}
        />
      )}
    </div>
  );
}
