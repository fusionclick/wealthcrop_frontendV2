import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { postApi, postApiWithToken } from "../../api/api";
import { toastError, toastSuccess } from "../../utils/notifyCustom";
import { useSelector } from "react-redux";
import { apiErrorMessage, nodeUrl, validateInvestorReady } from "../../utils/nodeApi";
import { titleCase } from "../../utils/schemeName";
import { allowedDays, FALLBACK_SIP_DAYS, iso, nextOccurrence, ordinal, smartDefaultDay } from "../../utils/sipDates";
import OrderDisclaimers, { useDisclaimers } from "../../components/mutual_fund/OrderDisclaimers";
import EnachAuthorization from "../../components/mutual_fund/EnachAuthorization";
import SipCalendar from "../../components/sip/SipCalendar";
import { useEffectiveMinimum } from "../../hooks/usePlatformSettings";
import Combo from "../../components/ui/Combo";
import OrderHeader from "../../components/mutual_fund/OrderHeader";
import RiskMismatchModal, { isRiskMismatch, mismatchRisk } from "../../components/mutual_fund/RiskMismatchModal";

// The ceiling the server enforces (MANDATE_MAX_LIMIT). Shown, not chosen: the screen must
// display the same number the backend will accept, or the investor authorises one thing and
// the bank is told another.
const MANDATE_MAX_LIMIT = 100000;

// BSE counts installments, not an end date; the server derives the count the same way.
// Showing it here means the investor sees exactly what is being registered.
const PER_YEAR = { m: 12, q: 4, w: 52 };
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const SIPSetupPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isin, code } = useParams();
  const [params] = useSearchParams();
  const requestedAmount = Number(params.get("amount") ?? location.state?.amount);
  const seedAmount = Number.isFinite(requestedAmount) && requestedAmount > 0 ? requestedAmount : 0;
  const { data: investorData } = useSelector((state) => state.investorData);

  // Router state is the fast path (the fund page already has the scheme), but it dies on
  // refresh and cannot be linked or bookmarked. /mutual_fund/:isin/:code/sip survives both,
  // so fall back to fetching the scheme from the URL.
  const [fund, setFund] = useState(location.state?.fund || {});

  // A goal can seed an amount before it has a linked fund; select that fund here.
  const hasScheme = !!(location.state?.fund || isin || code);
  const pickingScheme = !hasScheme && seedAmount > 0;
  useEffect(() => {
    if (!hasScheme && !pickingScheme) navigate("/user/mutual_fund/explore", { replace: true });
  }, [hasScheme, pickingScheme, navigate]);

  const [schemeText, setSchemeText] = useState("");
  const [schemeQuery, setSchemeQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSchemeQuery(schemeText.trim()), 250);
    return () => clearTimeout(timer);
  }, [schemeText]);
  const { data: schemes = [] } = useQuery({
    queryKey: ["sipSchemeSearch", schemeQuery],
    queryFn: () => postApi(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), {
      start: 0, length: 50, search: schemeQuery, plan: "regular",
    }),
    select: (res) => (res?.data?.lists || []).filter((f) => f.sip_allowed === true),
    enabled: pickingScheme,
  });

  useEffect(() => {
    if (fund.scheme_bse_code || (!isin && !code)) return;
    postApi(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), {
      isin,
      scheme_code: code,
    })
      .then((res) => {
        const item = res?.data?.lists?.[0];
        if (item) setFund(item);
      })
      .catch(() => {});
  }, [fund.scheme_bse_code, isin, code]);

  // The list row does not carry the SIP rulebook (11k schemes × 4 frequencies × ~30 dates
  // never goes in the index), so the dates and today's NAV are fetched here. Fail-open:
  // no details means the fallback days, which is what this page always used.
  const [details, setDetails] = useState(null);
  useEffect(() => {
    const wantIsin = isin || fund.scheme_isin;
    const wantCode = code || fund.scheme_bse_code;
    if (!wantIsin && !wantCode) return;
    let live = true;
    postApi(nodeUrl(import.meta.env.VITE_SCHEME_DETAILS || "/scheme-details"), {
      isin: wantIsin,
      scheme_code: wantCode,
    })
      .then((res) => {
        if (live) setDetails(res?.data?.scheme_info || null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [isin, code, fund.scheme_isin, fund.scheme_bse_code]);

  const sipTxn = details?.transactions?.sip || null;
  // BSE's real minimum for this scheme. No 500 floor invented when nobody published one.
  // QA 13.7 — the admin's min_sip_amount saved but reached nothing here. Effective minimum is
  // the higher of the scheme's own (BSE will reject below it) and the platform's own rule.
  const schemeMinSip = Number(sipTxn?.minAmount) || Number(details?.minSip) || Number(fund.minSip) || 0;
  const minSip = useEffectiveMinimum("min_sip_amount", schemeMinSip);
  // /scheme-details resolves today's NAV (BSE, then AMFI, then the master row); the list
  // row's `nav` can be a day behind it.
  const currentNav = details?.current_nav ?? fund.nav ?? null;
  // The fund page's return calculator hands over the amount and duration the investor
  // just modelled, so the form opens on those numbers instead of resetting to defaults.
  const seedYears = Number(location.state?.years) || 10;

  const [amount, setAmount] = useState(seedAmount || minSip || 500);
  const [frequency, setFrequency] = useState("m"); // m=monthly, w=weekly, q=quarterly
  const sipDays = useMemo(() => allowedDays(sipTxn, frequency), [sipTxn, frequency]);
  const [sipDay, setSipDay] = useState(() => smartDefaultDay(FALLBACK_SIP_DAYS));
  const [startDate, setStartDate] = useState(() => nextOccurrence(smartDefaultDay(FALLBACK_SIP_DAYS)));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date(nextOccurrence(smartDefaultDay(FALLBACK_SIP_DAYS)));
    d.setFullYear(d.getFullYear() + seedYears);
    return iso(d);
  });

  // One control drives the other, both ways, so they can never be sent out of step.
  const pickSipDay = (day) => {
    setSipDay(day);
    setStartDate(nextOccurrence(day));
  };
  const pickStartDate = (value) => {
    setStartDate(value);
    const day = Number(String(value).slice(8, 10));
    if (day >= 1 && day <= 28) setSipDay(day);
  };
  // The investor may type any date into the calendar — a native date input cannot be told
  // "only the 5th and the 15th" — so an unsupported day is caught here and blocks submit.
  const startDay = Number(String(startDate).slice(8, 10));
  const startDayInvalid = !sipDays.includes(startDay);
  // 2026-12-08 client: no end date unless the investor asks for one. Without one the SIP runs
  // until stopped — registered for the most installments the exchange publishes for this
  // scheme and frequency (9999 on every scheme checked), the same count a "perpetual" SIP gets.
  const [endOn, setEndOn] = useState(false);
  const sipRow = (sipTxn?.frequencies || []).find((f) => String(f.frequency || "").trim().toLowerCase().startsWith(frequency));
  // ponytail: 9999 when the scheme published nothing; BSE's own error says so if it is too many.
  const maxInstallments = Number(sipRow?.maxInstallments) || 9999;
  // `min` keeps the picker honest, but a date can still be typed straight into the field.
  const endBeforeStart = endOn && Boolean(endDate) && Date.parse(endDate) <= Date.parse(startDate);

  const [loading, setLoading] = useState(false);
  // Step-Up SIP. BSE has no step-up field on sxp_register; it is a top-up on the registered SIP
  // (Node /topupXsp, the same call Manage SIPs makes), sent right after registration. Blank = off.
  const [stepUp, setStepUp] = useState("");
  const [stepUpFreq, setStepUpFreq] = useState("y");
  // Ticket 22: a SIP is a purchase instruction repeated, so it carries the same
  // acknowledgement. The server refuses /xspRegister without it.
  const disc = useDisclaimers();
  // Shown only after the SIP itself is registered, so declining the mandate never costs the
  // investor the SIP.
  const [showEnach, setShowEnach] = useState(false);
  const [enachBusy, setEnachBusy] = useState(false);
  // Audit #22 — the SIP just registered, so its mandate can be linked to it.
  const [registeredRegNo, setRegisteredRegNo] = useState("");

  // Audit #22 — an investor who already has an ACTIVE mandate pays this SIP with it; it goes
  // in the registration itself (the server checks it is theirs) and no second one is needed.
  const [activeMandate, setActiveMandate] = useState(null);
  const [useMandate, setUseMandate] = useState(true);
  useEffect(() => {
    if (!investorData?.kyc?.ucc_code) return;
    postApiWithToken(nodeUrl("/mandateStatus"), {}, { silent: true })
      .then((res) => {
        const rows = Array.isArray(res?.data?.mandates) ? res.data.mandates : [];
        setActiveMandate(rows.find((m) => m.status === "approved" && m.exch_mandate_id) || null);
      })
      .catch(() => {});
  }, [investorData?.kyc?.ucc_code]);

  // The server refuses anything without `authorized: true` — the record that the investor
  // was shown the limit and pressed the button. It builds the BSE payload itself from the
  // channel and UPI ID chosen here, and resolves only when BSE said success.
  const authoriseMandate = async ({ mode, vpa }) => {
    setEnachBusy(true);
    try {
      const res = await postApiWithToken(
        nodeUrl(import.meta.env.VITE_MANDATE_REGISTRATION || "/mandate_register/upi-autopay"),
        { authorized: true, mode, vpa, sip_reg_no: registeredRegNo || undefined, data: { amount: MANDATE_MAX_LIMIT, scheme: fund.scheme_bse_code, acknowledged: disc.acked } },
        { silent: true, throwOnError: true }
      );
      if (res?.status !== "success") throw new Error(res?.message || "The exchange did not register the mandate.");
      return res.data;
    } catch (e) {
      throw new Error(apiErrorMessage(e, "The exchange did not register the mandate."));
    } finally {
      setEnachBusy(false);
    }
  };

  // Once the scheme's real dates arrive, re-pick. Only when the day in hand is not one the
  // scheme accepts — an investor who already chose a valid date keeps it.
  useEffect(() => {
    if (sipDays.includes(sipDay)) return;
    const next = smartDefaultDay(sipDays);
    setSipDay(next);
    setStartDate(nextOccurrence(next));
  }, [sipDays, sipDay]);

  // Once the scheme arrives from the URL we know its real minimum; lift the amount to it
  // rather than posting 500 into a fund that will not accept it.
  useEffect(() => {
    setAmount((a) => (a < minSip ? minSip : a));
  }, [minSip]);

  const installments = useMemo(() => {
    if (!endOn) return maxInstallments;
    const perYear = PER_YEAR[frequency];
    const years = (Date.parse(endDate) - Date.parse(startDate)) / (365.25 * 24 * 3600 * 1000);
    if (!perYear || !Number.isFinite(years) || years <= 0) return 0;
    return Math.max(1, Math.round(years * perYear));
  }, [frequency, startDate, endDate, endOn, maxInstallments]);

  // The BSE reference id is generated server-side with the rest of the payload now.

  // Client 2026-12-08 — the fund's risk while the "above your profile" popup is open.
  const [riskPopup, setRiskPopup] = useState(null);

  const handleRegister = async (riskAck = false) => {
    if (!fund.scheme_bse_code) {
      toastError("Choose a fund before registering the SIP.");
      return;
    }
    if (!installments) {
      toastError("End date must be after the start date");
      return;
    }
    const err = validateInvestorReady(investorData, minSip, amount);
    if (err) {
      toastError(err);
      return;
    }

    // Client 2026-12-08 — the risk popup opens before any order is sent.
    if (!riskAck) {
      const risk = await mismatchRisk(fund.scheme_bse_code);
      if (risk !== null) {
        setRiskPopup(risk);
        return;
      }
    }
    setLoading(true);
    // Intent only. The BSE payload is built server-side now — the UCC, member code and
    // demat details come from the session there, not from whatever this page believes.
    const payload = {
      data: {
        scheme: fund.scheme_bse_code,
        amount: Number(amount),
        freq: frequency,
        txn_date: Number(sipDay),
        start_date: startDate,
        ...(endOn ? { end_date: endDate } : { ninstallments: installments }),
        acknowledged: disc.acked,
        ...(riskAck ? { risk_mismatch_ack: true } : {}),
        ...(activeMandate && useMandate ? { exch_mandate_id: Number(activeMandate.exch_mandate_id) } : {}),
      },
    };

    try {
      const url = nodeUrl(import.meta.env.VITE_XSP_REGISTER || "/xspRegister");
      const res = await postApiWithToken(url, payload, { silent: true, throwOnError: true });
      if (res) {
        toastSuccess("SIP registered successfully!");
        const d = res?.data || {};
        const regNo = String(d.reg_no ?? d.sxp_id ?? d.lists?.[0]?.reg_no ?? d.items?.[0]?.reg_no ?? "");
        if (Number(stepUp) > 0) {
          // The SIP stands either way; a failed step-up is said plainly and can be added later.
          const top = regNo
            ? await postApiWithToken(nodeUrl("/topupXsp"), { data: { reg_no: regNo, amount: Number(stepUp), freq: stepUpFreq, acknowledged: disc.acked, ...(riskAck ? { risk_mismatch_ack: true } : {}) } })
            : null;
          if (top) toastSuccess(`Step-up of ₹${Number(stepUp).toLocaleString("en-IN")} added.`);
          else toastError("The SIP is registered, but the step-up was not added. Add it from Manage SIPs → Top-Up.");
        }
        // Paid by the mandate it named — there is nothing left to authorise.
        if (activeMandate && useMandate) {
          navigate("/mutual_fund/manage-sip");
          return;
        }
        setRegisteredRegNo(regNo);
        // The e-NACH mandate used to be fired here, silently, inside an empty catch: a
        // standing bank authorisation created as a side effect of buying, with the limit
        // never shown. §2 row 5 requires an explicit act, so the investor is asked.
        setShowEnach(true);
      }
    } catch (err) {
      if (isRiskMismatch(err)) setRiskPopup(err.response.data.risk || fund.risk || "");
      else toastError(apiErrorMessage(err, "SIP registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  // The mandate step stands on its own screen rather than as an overlay on a form that is
  // already submitted: an authorisation the investor can half-read behind a dimmed form is
  // the shape §3.A is warning about.
  if (showEnach) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[var(--app-bg)] flex justify-center items-start p-6">
        <div className="w-full max-w-lg bg-white dark:bg-[var(--card-bg)] rounded-2xl shadow-lg p-8 space-y-4 dark:border dark:border-[var(--border-color)]">
          <p className="text-sm text-[var(--text-secondary)]">
            Your SIP in {titleCase(fund.name) || "this fund"} is registered.
          </p>
          <OrderDisclaimers {...disc} orderType="sip" schemeName={titleCase(fund.name) || ""} schemes={[fund]} />
          <EnachAuthorization
            sipAmount={amount}
            maxLimit={MANDATE_MAX_LIMIT}
            busy={enachBusy}
            disclosuresReady={disc.ready}
            onAuthorize={authoriseMandate}
            onSkip={() => navigate("/mutual_fund/manage-sip")}
            onDone={() => navigate("/mutual_fund/manage-sip")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[var(--app-bg)] flex justify-center items-start p-6">
      <div className="w-full max-w-lg bg-white dark:bg-[var(--card-bg)] rounded-2xl shadow-lg p-8 space-y-6 dark:border dark:border-[var(--border-color)]">
        {/* One line: which scheme, at what NAV; ISIN (not the BSE code, our routing detail)
            and the minimum as a caption; the riskometer chip. Shared with lumpsum. */}
        <OrderHeader name={fund.name} nav={currentNav} isin={fund.scheme_isin} min={minSip} risk={fund.risk} fallbackTitle="Set Up SIP" />

        {/* Reached without a fund — say so up front rather than after a failed submit. */}
        {pickingScheme && (
          <Combo
            id="sip-fund"
            label="Choose a fund for this SIP"
            value={schemeText}
            onChange={(text) => {
              setSchemeText(text);
              setFund(schemes.find((f) => titleCase(f.name) === text) || {});
              setDetails(null);
            }}
            placeholder="Search Regular-plan funds"
            options={schemes.map((f) => ({ key: f.scheme_bse_code, label: titleCase(f.name), hint: f.minSip ? `Minimum SIP: ${money(f.minSip)}` : null }))}
          />
        )}
        {!fund.scheme_bse_code && !pickingScheme && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-4">
            <p className="text-sm text-amber-800 dark:text-amber-300">
              No fund selected. Open a fund from Explore and start the SIP from there.
            </p>
            <button
              onClick={() => navigate("/user/mutual_fund/explore")}
              className="mt-3 text-sm font-medium text-blue-700 dark:text-blue-400 underline"
            >
              Browse funds
            </button>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">Monthly Amount (₹)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={minSip}
              className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)]"
            />
            <p className={`text-xs mt-1 ${Number(amount) < minSip ? "text-red-500" : "text-gray-400"}`}>
              Minimum: {money(minSip)}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">Frequency</label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)]"
            >
              <option value="m">Monthly</option>
              <option value="q">Quarterly</option>
              <option value="w">Weekly</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">SIP Date</label>
            <select
              value={sipDay}
              onChange={(e) => pickSipDay(Number(e.target.value))}
              className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)]"
            >
              {sipDays.map((d) => (
                <option key={d} value={d}>
                  {ordinal(d)} of every month
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">
              {sipTxn
                ? `This scheme accepts ${sipDays.length} date${sipDays.length === 1 ? "" : "s"} a month. `
                : ""}
              Changing this moves the start date to the next {ordinal(sipDay)} — the exchange requires them to match.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sip-start-date" className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">Start Date</label>
              {/* Audit #13 — past days and days this scheme does not run a SIP on cannot be
                  picked at all; the red line below stays as the backstop for a date that went
                  stale when the scheme's own dates arrived. */}
              <SipCalendar id="sip-start-date" value={startDate} onChange={pickStartDate} days={sipDays} />
              {startDayInvalid && (
                <p className="text-xs text-red-500 mt-1">
                  {startDay > 28
                    ? "Pick a day from the 1st to the 28th — not every month has a 29th."
                    : `This scheme only starts a SIP on the ${sipDays.map(ordinal).join(", ")}.`}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">End Date</label>
              {!endOn ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEndOn(true)}
                    className="w-full border border-dashed rounded-lg px-3 py-2 text-sm font-medium text-green-600 dark:text-green-400 dark:border-[var(--border-color)] hover:border-green-600"
                  >
                    Until Cancel
                  </button>
                  <p className="text-xs text-gray-400 mt-1">Optional. Runs until you stop it.</p>
                </>
              ) : (
              <>
              <input
                type="date"
                value={endDate}
                // The start date has always been floored at tomorrow; this one was not, so
                // the calendar happily offered 2008 and the only sign of trouble was the
                // installment count silently reading zero. A SIP cannot end before it
                // begins, so that is the floor.
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)]"
              />
              {endBeforeStart && (
                <p className="text-xs text-red-500 mt-1">The end date has to come after the start date.</p>
              )}
              <button type="button" onClick={() => setEndOn(false)} className="text-xs text-slate-500 underline mt-1">
                Remove end date
              </button>
              </>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sip-step-up" className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">Step-Up amount (₹, optional)</label>
              <input
                id="sip-step-up"
                type="number"
                min="0"
                inputMode="numeric"
                value={stepUp}
                placeholder="e.g. 500"
                onChange={(e) => setStepUp(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)]"
              />
            </div>
            <div>
              <label htmlFor="sip-step-up-freq" className="block text-sm font-medium text-gray-700 dark:text-[var(--text-secondary)] mb-1">Step-Up every</label>
              <select
                id="sip-step-up-freq"
                value={stepUpFreq}
                onChange={(e) => setStepUpFreq(e.target.value)}
                disabled={!(Number(stepUp) > 0)}
                className="w-full border rounded-lg px-3 py-2 text-gray-800 dark:bg-[var(--white-10)] dark:text-[var(--text-primary)] dark:border-[var(--border-color)] disabled:opacity-50"
              >
                <option value="y">Year</option>
                <option value="h">Six months</option>
              </select>
            </div>
          </div>
        </div>

        {/* BSE registers a count of installments, not an end date — show the count that
            will actually be sent, so the dates above are not a black box. */}
        {fund.scheme_bse_code && installments > 0 && (
          <div className="rounded-lg bg-slate-50 dark:bg-[var(--white-5)] p-3 text-sm">
            {endOn ? (
              <>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[var(--text-secondary)]">Installments</span>
                <span className="font-medium text-slate-900 dark:text-[var(--text-primary)]">{installments}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-slate-500 dark:text-[var(--text-secondary)]">Total invested if it runs in full</span>
                <span className="font-medium text-slate-900 dark:text-[var(--text-primary)]">
                  {money(Number(amount) * installments)}
                </span>
              </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-[var(--text-secondary)]">Runs</span>
                <span className="font-medium text-slate-900 dark:text-[var(--text-primary)]">Until you stop it</span>
              </div>
            )}
            <p className="text-[11px] text-slate-400 mt-2">
              A projection of what you would pay in, not a return estimate. You can stop a SIP any time.
            </p>
          </div>
        )}

        {/* Audit #22 — an approved mandate pays this SIP; otherwise one is set up after. */}
        {activeMandate && (
          <label className="flex items-start gap-2 cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <input type="checkbox" checked={useMandate} onChange={(e) => setUseMandate(e.target.checked)} className="mt-0.5" />
            <span className="text-sm text-emerald-800 dark:text-emerald-300">
              Pay instalments with my active auto-debit mandate (mandate ID {activeMandate.exch_mandate_id})
            </span>
          </label>
        )}

        <OrderDisclaimers
          {...disc}
          orderType="sip"
          schemeDocsUrl={details?.factsheetUrl || ""}
          schemeName={titleCase(fund.name) || ""}
          schemes={[fund]}
        />

        <div className="flex gap-3">
          <button
            onClick={() => navigate(-1)}
            className="flex-1 py-3 rounded-lg border border-gray-300 text-gray-700 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            onClick={() => handleRegister()}
            disabled={
              loading || !fund.scheme_bse_code || Number(amount) < minSip || !installments || startDayInvalid || !disc.ready
            }
            className="flex-1 py-3 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-50 dark:bg-blue-500"
          >
            {loading ? "Registering…" : "Start SIP"}
          </button>
        </div>
      </div>
      {riskPopup !== null && (
        <RiskMismatchModal
          risk={riskPopup}
          profile={(investorData?.riskProfile || investorData?.risk_profile)?.profile || ""}
          onAssess={() => navigate("/risk")}
          onConfirm={() => {
            setRiskPopup(null);
            handleRegister(true);
          }}
          onChooseAnother={() => navigate("/user/mutual_fund/explore")}
          onClose={() => setRiskPopup(null)}
        />
      )}
    </div>
  );
};

export default SIPSetupPage;
