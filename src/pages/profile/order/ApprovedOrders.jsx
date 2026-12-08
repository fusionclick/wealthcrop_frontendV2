import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { getApiWithToken, postApiWithToken } from "../../../api/api";
import { apiErrorMessage, laravelUrl, nodeUrl } from "../../../utils/nodeApi";
import { approvalRequest, spreadPlanBody } from "../../../utils/approvals";
import { toastError, toastSuccess } from "../../../utils/notifyCustom";
import OrderDisclaimers, { useDisclaimers } from "../../../components/mutual_fund/OrderDisclaimers";
import { titleCase } from "../../../utils/schemeName";

/**
 * Audit #49 — an approved transaction, placed with one click and the details it was held with.
 *
 * Approving never places anything (an order needs the investor, their acknowledgement and every
 * gate). What used to happen next was "go and type it all in again". The approval now keeps the
 * order's details (`intent`), so here the investor ticks the acknowledgement once and presses
 * "Place now": the same order goes through the same server path and gates, and spends exactly
 * this approval (`approval_id`), which then reads "Placed".
 */

const KIND = { purchase: "Lumpsum", sip: "SIP", stp: "STP", switch: "Switch", redeem: "Redemption", swp: "SWP", sip_modify: "SIP modify", sip_cancel: "SIP cancel", spread: "Spread" };
const STATE = {
  pending: "Awaiting approval",
  approved: "Approved — ready to place",
  used: "Placed",
  expired: "Approval lapsed — place it again to ask afresh",
  rejected: "Not approved",
};
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function ApprovedOrders({ onPlaced }) {
  const queryClient = useQueryClient();
  const { data: investor } = useSelector((state) => state.investorData);
  const disc = useDisclaimers();
  const [placing, setPlacing] = useState(null);

  const { data: rows = [] } = useQuery({
    queryKey: ["orderApprovals"],
    queryFn: () => getApiWithToken(`${import.meta.env.VITE_URL}/order-approvals`),
    // getApiWithToken hands back the axios response: rows are TWO levels down.
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });
  // Roadmap 3.3 — orders an RM started: waiting for the client's code, or authorised but not placed.
  const assisted = rows.filter((r) => r.assisted && (r.state === "pending_2fa" || (r.state === "approved" && r.usable && r.intent)));
  const ready = rows.filter((r) => !r.assisted && r.state === "approved" && r.usable && r.intent);
  const recent = rows.filter((r) => !ready.includes(r) && !assisted.includes(r)).slice(0, 4);
  if (!rows.length) return null;

  // Records a placed purchase / switch / redemption in Laravel, as every checkout does.
  const record = (item, body, approval, scheme, amount) =>
    postApiWithToken(laravelUrl(import.meta.env.VITE_SEND_FUND_ORDER_DETAILS), {
      bse_order_id: item.id,
      mem_ord_ref_id: item.mem_ord_ref_id || body.data.orders[0].mem_ord_ref_id,
      scheme_name: approval.scheme_name || scheme,
      scheme_bse_code: scheme,
      inv_amo: amount,
      folio: approval.intent?.folio || null,
      order_type: approval.kind === "switch" ? "switch" : approval.kind === "redeem" ? "redeem" : "purchase",
    }, { silent: true });

  // QA B21 — a spread: the client's own plan, then one purchase per leg; the first leg spends it.
  const placeSpread = async (approval, acknowledged) => {
    const created = await postApiWithToken(laravelUrl("/spreads"), spreadPlanBody(approval), { silent: true, throwOnError: true });
    const plan = created?.data;
    if (!plan?.id) throw new Error(created?.message || "Could not create the spread plan.");
    let placed = 0;
    for (const [i, leg] of plan.legs.entries()) {
      const { path, body } = approvalRequest(
        { id: i === 0 ? approval.id : undefined, kind: "purchase", scheme_name: leg.scheme_name, intent: { scheme: leg.scheme_code, amount: leg.amount } },
        { acknowledged, investor }
      );
      let res = null;
      try {
        res = await postApiWithToken(nodeUrl(path), body, { silent: true, throwOnError: true });
      } catch (e) {
        res = { status: "error", message: apiErrorMessage(e, "Rejected") };
      }
      const item = res?.status === "success" ? res?.data?.items?.[0] : null;
      if (item?.id) {
        placed += 1;
        await record(item, body, { ...approval, kind: "purchase", scheme_name: leg.scheme_name }, leg.scheme_code, Number(leg.amount));
      }
      await postApiWithToken(laravelUrl(`/spreads/${plan.id}/legs/${leg.id}`), {
        status: item?.id ? "placed" : "failed",
        reference: item?.id ? String(item.id) : null,
        error: item?.id ? null : String(res?.message || "Rejected").slice(0, 500),
      }, { silent: true });
      // The first leg spends the RM's approval; if it was refused, the rest must not go.
      if (i === 0 && !item?.id) throw new Error(res?.message || "The spread was not placed.");
    }
    return placed === plan.legs.length ? "Spread placed. Complete the payment for each order from Orders." : `${placed} of ${plan.legs.length} spread legs placed. Open Spread for the rest.`;
  };

  // An RM order passes the acknowledgements from its own notices (assisted by that RM).
  const place = async (approval, acknowledged = disc.acked) => {
    setPlacing(approval.id);
    if (approval.kind === "spread") {
      try {
        toastSuccess(await placeSpread(approval, acknowledged));
        queryClient.invalidateQueries({ queryKey: ["mfOrderHistory"] });
        onPlaced?.();
      } catch (e) {
        toastError(apiErrorMessage(e, "The spread was not placed."));
      } finally {
        queryClient.invalidateQueries({ queryKey: ["orderApprovals"] });
        setPlacing(null);
      }
      return;
    }
    const { path, body } = approvalRequest(approval, { acknowledged, investor });
    try {
      const res = await postApiWithToken(nodeUrl(path), body, { silent: true, throwOnError: true });
      // A SIP modify answers "partial" when the new SIP is live but the old one still runs.
      if (res?.status !== "success" && res?.status !== "partial") throw new Error(res?.message || "The order was not placed.");
      const item = res?.data?.items?.[0];
      if (item?.id && path === "/purchaseNewOrder") {
        await record(item, body, approval, approval.kind === "switch" ? approval.intent.dest_scheme : approval.scheme_code,
          Number(approval.intent.amount) || Number(approval.amount));
      }
      toastSuccess(
        approval.kind === "purchase"
          ? "Order placed. Complete the payment from your orders."
          : approval.kind === "sip_cancel" ? "SIP cancelled."
          : approval.kind === "sip_modify" ? (res.status === "partial" ? res.message : "SIP updated.")
          : `${KIND[approval.kind]} placed.`
      );
      queryClient.invalidateQueries({ queryKey: ["mfOrderHistory"] });
      onPlaced?.();
    } catch (e) {
      toastError(apiErrorMessage(e, "The order was not placed."));
    } finally {
      queryClient.invalidateQueries({ queryKey: ["orderApprovals"] });
      setPlacing(null);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-4 space-y-3">
      {assisted.map((r) => (
        <AssistedOrder key={r.id} row={r} placing={placing} onPlace={place} />
      ))}
      {(ready.length > 0 || recent.length > 0) && (
        <h3 className="text-sm font-semibold text-blue-950 dark:text-[var(--text-primary)]">Transactions held for approval</h3>
      )}
      {ready.length > 0 && (
        <>
          {ready.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-[var(--text-primary)] truncate">{titleCase(r.scheme_name) || r.scheme_code}</p>
                <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">
                  {KIND[r.kind] || r.kind} · {money(r.amount)} · {STATE.approved}
                  {r.expires_at ? ` · until ${new Date(r.expires_at).toLocaleString("en-IN")}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => place(r)}
                disabled={!disc.ready || placing !== null}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {placing === r.id ? "Placing…" : "Place now"}
              </button>
            </div>
          ))}
          {/* One acknowledgement covers the click, the same notices every checkout shows. */}
          <OrderDisclaimers {...disc} orderType={new Set(ready.map((r) => r.kind)).size === 1 ? ready[0].kind : undefined} schemes={ready} />
        </>
      )}
      {recent.map((r) => (
        <p key={r.id} className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)]">
          {titleCase(r.scheme_name) || r.scheme_code} · {KIND[r.kind] || r.kind} · {money(r.amount)} — {r.stage || STATE[r.state] || r.state}
        </p>
      ))}
    </section>
  );
}

/**
 * Roadmap 3.3 / QA A9 — an order the client's RM started. Nothing has reached BSE. The client
 * reads it, ticks the same notices every checkout shows (with "assisted by" naming the RM), and
 * enters the code we emailed. A right code makes it 2FA_VERIFIED and it is placed at once,
 * through the same server path and gates as every other order; a wrong one changes nothing.
 */
function AssistedOrder({ row, placing, onPlace }) {
  const queryClient = useQueryClient();
  const disc = useDisclaimers(row.kind);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const verified = row.state === "approved";
  const rms = disc.rms.filter((r) => r.euin === row.euin);
  const { rmEuin, setRmEuin } = disc;
  // The declaration is "assisted by this RM", never execution-only. Set once: setRmEuin clears
  // the ticks, so it must not run again when the register arrives after the client has ticked.
  useEffect(() => {
    if (row.euin && rmEuin !== row.euin) setRmEuin(row.euin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.euin, rmEuin]);

  const call = async (action, body = {}) => {
    setBusy(true);
    try {
      const res = await postApiWithToken(laravelUrl(`/order-approvals/${row.id}/${action}`), body, { silent: true, throwOnError: true });
      if (res?.status === false) throw new Error(res?.message);
      return res;
    } catch (e) {
      toastError(apiErrorMessage(e, "That did not work. Please try again."));
      return null;
    } finally {
      setBusy(false);
      queryClient.invalidateQueries({ queryKey: ["orderApprovals"] });
    }
  };

  const authorise = async () => {
    const res = verified ? { data: row } : await call("verify", { otp });
    if (res?.data) await onPlace(res.data, disc.acked);
  };

  const what = row.intent?.all_units ? "all units" : row.kind === "sip_cancel" ? `registration ${row.intent?.reg_no}` : money(row.amount);
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-500/10 p-3 space-y-2" data-testid="assisted-order">
      <p className="text-sm font-medium text-slate-800 dark:text-[var(--text-primary)]">
        {KIND[row.kind] || row.kind} · {titleCase(row.scheme_name) || row.scheme_code} · {what}
      </p>
      <p className="text-[12px] text-slate-600 dark:text-[var(--text-secondary)]">
        Started by your relationship manager {row.rm_name || ""} (EUIN {row.euin}). Status: <strong>{row.stage}</strong>.
        Nothing has been sent to the exchange.
        {row.expires_at ? ` It lapses ${new Date(row.expires_at).toLocaleString("en-IN")} if you do not authorise it.` : ""}
      </p>
      <OrderDisclaimers {...disc} rms={rms} lockRm orderType={row.kind} schemes={[{ name: row.scheme_name, code: row.scheme_code }]} />
      <div className="flex flex-wrap items-center gap-2">
        {!verified && (
          <>
            <input
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="6-digit code"
              aria-label="Authorisation code"
              className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:bg-transparent"
            />
            <button type="button" disabled={busy} onClick={() => call("otp").then((r) => r && toastSuccess(r.message || "Code sent."))} className="text-xs underline">
              Send a new code
            </button>
          </>
        )}
        <button
          type="button"
          onClick={authorise}
          disabled={busy || placing !== null || !disc.ready || (!verified && otp.length !== 6)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {placing === row.id ? "Placing…" : verified ? "Place now" : "Authorise & place"}
        </button>
        {!verified && (
          <button type="button" disabled={busy} onClick={() => call("decline").then((r) => r && toastSuccess("Declined. Nothing was placed."))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            Decline
          </button>
        )}
      </div>
    </div>
  );
}
