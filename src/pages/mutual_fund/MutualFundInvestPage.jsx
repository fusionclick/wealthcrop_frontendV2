import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { postApi, postApiWithToken } from "../../api/api";
import { useSelector } from "react-redux";
import { clearToasts, toastError, toastSuccess } from "../../utils/notifyCustom";
import InvestLoader from "../../components/InvestLoader";
import PaymentPromptModal from "../../components/PaymentPromptModal";
import { apiErrorMessage, nodeUrl, laravelUrl, orderErrorMessage, orderRefId, validateInvestorReady } from "../../utils/nodeApi";
import OrderDisclaimers, { useDisclaimers } from "../../components/mutual_fund/OrderDisclaimers";
import { useEffectiveMinimum } from "../../hooks/usePlatformSettings";
import OrderHeader from "../../components/mutual_fund/OrderHeader";
import RiskMismatchModal, { SelfSelectedBanner, isRiskMismatch, riskCheck } from "../../components/mutual_fund/RiskMismatchModal";

const MutualFundInvestPage = ({ fundsList: fundsProp, setBuyModal }) => {
  const { isin, code } = useParams();
  const navigate = useNavigate();
  const { data: investor } = useSelector((state) => state.investorData);
  const [fundsList, setFundsList] = useState(fundsProp || null);
  const [amount, setAmount] = useState(fundsProp?.minLumpsum || 5000);
  const [loading, setLoading] = useState(false);
  const [linkLoading, setLinkLoading] = useState(false);
  const [showPaymentPopup, setShowPaymentPopup] = useState(false);
  const [paymentLink, setPaymentLink] = useState("");
  const [orderError, setOrderError] = useState("");
  // Ticket 22. The server refuses the order without these, so the button waits for them.
  const disc = useDisclaimers();

  useEffect(() => {
    if (fundsProp?.scheme_bse_code) {
      setFundsList(fundsProp);
      return;
    }
    if (!isin && !code) return;
    postApi(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), {
      isin,
      scheme_code: code,
    }).then((res) => {
      const item = res?.data?.lists?.[0];
      if (item) setFundsList(item);
    });
  }, [fundsProp, isin, code]);

  // Owner 2026-12-09 — an NSE-only NFO has no BSE code: its ISIN is the scheme, and Node
  // places it straight on NSE (see purchaseNewOrder).
  const schemeCode = fundsList?.scheme_bse_code || code || (fundsList?.nseNfo ? fundsList.scheme_isin : "");
  const name = fundsList?.name || "Mutual Fund";
  const nav = Number(fundsList?.nav || 0);
  // QA 13.7 — "changing of lumpsum is not working". Admin -> Settings saved
  // min_lumpsum_amount correctly, but this form only ever read the scheme's own minimum (with an
  // invented 1000 fallback), so the platform floor reached nothing. The effective minimum is the
  // higher of the two: BSE rejects anything under the scheme's, and the platform's is the
  // distributor's own rule. The 1000 fallback stays for a scheme that publishes neither.
  const minLumpsum = useEffectiveMinimum("min_lumpsum_amount", fundsList?.minLumpsum) || 1000;
  const estimatedUnits = useMemo(() => (amount && nav > 0 ? amount / nav : 0), [amount, nav]);
  // BSE batata hai ke scheme demat mein rakhi ja sakti hai ya sirf physical mein. UCC
  // demat par bana hai, to physical-only scheme ka form bharwana bekaar hai — order
  // hamesha reject hoga. holding_modes na ho to raasta khula rehta hai.
  const dematBlocked = fundsList?.holding_modes?.demat === false;

  const generateOrderRefId = () => orderRefId();

  const pollOrderStatus = (orderId) => {
    const pollUrl = nodeUrl(import.meta.env.VITE_GET_ORDER || "/getOrder");
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      try {
        const statusRes = await postApiWithToken(pollUrl, { data: { id: orderId } });
        const status = statusRes?.data?.items?.[0]?.status;
        if (status === "ALLOTTED") {
          clearInterval(interval);
          toastSuccess("Order allotted successfully!");
        } else if (status === "REJECTED" || status === "FAILED") {
          clearInterval(interval);
          toastError(`Order ${String(status).toLowerCase()}. Please try again.`);
        }
      } catch { /* polling */ }
      if (attempts >= 18) clearInterval(interval);
    }, 10000);
  };

  // QA B3 — `exchange` is set only when the primary exchange was down and Node placed the
  // order on the fallback one; it is stored as the order's terminal. Unset = primary.
  const sendOrderDetails = async (bse_order_id, mem_ord_ref_id, orderType = "purchase", exchange = null) => {
    const url = laravelUrl(import.meta.env.VITE_SEND_FUND_ORDER_DETAILS);
    try {
      await postApiWithToken(url, {
        bse_order_id,
        mem_ord_ref_id,
        scheme_name: name,
        scheme_bse_code: fundsList?.nseNfo ? null : schemeCode,
        scheme_isin: fundsList?.scheme_isin || fundsList?.isin || isin,
        inv_amo: amount,
        ret_percentage: fundsList?.returns?.["1Y"] ?? 0,
        order_type: orderType,
        scheme_category: fundsList?.category,
        ...(exchange ? { terminal: exchange } : {}),
      });
    } catch { /* persistence is best-effort */ }
  };

  // Returns the BSE exchange payment link so the caller can send the browser straight
  // there. Order + payment are one step for the investor: an unpaid order allots nothing.
  const startPayment = async (orderId, exchange = null) => {
    setLinkLoading(true);
    const url = nodeUrl(import.meta.env.VITE_GET_PAYMENT_LINK || "/get-payment-link");
    try {
      const res = await postApiWithToken(url, {
        data: {
          investor: { ucc: investor?.kyc?.ucc_code },
          order_ids: [orderId],
          // A fallback-exchange order is paid there; Node answers with the same
          // exch_pg_page_link field. Sent only then: the primary exchange rejects any field it
          // does not know, so its payload stays exactly as it was.
          ...(exchange ? { exchange } : {}),
          requested_method: "exch_pg_page",
          // ponytail: mandate tab tak nahi jab tak NACH/UPI-autopay register na ho —
          // warna BSE page par "Select Mandate → No data available" khali khara rehta hai.
          payment_mode: ["upi", "netbanking"],
          redirection_url: `${window.location.origin}/user/mutual_fund/investments`,
        },
      });
      const link = res?.response?.data?.exch_pg_page_link || res?.data?.exch_pg_page_link;
      if (link) setPaymentLink(link);
      return link || "";
    } catch (error) {
      toastError(error?.message || "Could not create payment link");
      return "";
    } finally {
      setLinkLoading(false);
    }
  };

  // Client 2026-12-09 — {kind, risk} while the soft-check or mismatch popup is open.
  const [riskPopup, setRiskPopup] = useState(null);

  const handleInvest = async (riskAck = false) => {
    clearToasts();
    setOrderError("");
    // No fund-vs-profile check here any more: the server judges it (admin-set ceilings) and a
    // mismatch opens the risk popup below instead of a dead-end toast.
    const err = validateInvestorReady(investor, minLumpsum, amount);
    if (err) {
      toastError(err);
      return;
    }
    if (!schemeCode) {
      toastError("Scheme code missing.");
      return;
    }

    // Client 2026-12-08 — the risk popup opens before any order is sent.
    if (!riskAck) {
      const check = await riskCheck(schemeCode);
      if (check) {
        setRiskPopup(check);
        return;
      }
    }
    setLoading(true);
    const memRef = generateOrderRefId();
    const payload = {
      data: {
        orders: [
          {
            type: "p",
            mem_ord_ref_id: memRef,
            investor: { ucc: investor?.kyc?.ucc_code },
            member: "91010",
            scheme: schemeCode,
            amount: Number(amount),
            cur: "INR",
            is_units: false,
            all_units: false,
            min_redeem_flag: false,
            folio: "",
            is_fresh: true,
            phys_or_demat: "d",
            holder: [{ holder_rank: "1", email: investor?.email || "" }],
            kyc_passed: true,
            dpc: true,
            email: investor?.email || "",
          },
        ],
        acknowledged: disc.acked,
        ...(riskAck ? { risk_mismatch_ack: true } : {}),
      },
    };

    try {
      const res = await postApiWithToken(
        nodeUrl(import.meta.env.VITE_FUND_ORDER_PLACE || "/purchaseNewOrder"),
        payload,
        { silent: true, throwOnError: true }
      );
      if (res?.status === 200 || res?.status === true || res?.status === "success") {
        const orderId = res.data?.items?.[0]?.id;
        const memberRefId = res.data?.items?.[0]?.mem_ord_ref_id || memRef;
        const exchange = res.exchange || null;
        if (orderId) {
          sendOrderDetails(orderId, memberRefId, "purchase", exchange);
          // Seedha payment par — koi "order placed" screen nahi. Link na bane to hi
          // fallback modal, warna investor ek bina paise wale order par phansa reh jata hai.
          const link = await startPayment(orderId, exchange);
          if (link) {
            toastSuccess("Taking you to payment…");
            window.location.assign(link);
            return;
          }
          pollOrderStatus(orderId);
        }
        setShowPaymentPopup(true);
      } else {
        const message = orderErrorMessage(res, "Order placement failed. Please try again.");
        setOrderError(message);
        toastError(message);
      }
    } catch (error) {
      if (isRiskMismatch(error)) {
        setRiskPopup({ kind: "mismatch", risk: error.response.data.risk || fundsList?.risk || "" });
        return;
      }
      const message = apiErrorMessage(error, "Order placement failed. Please try again.");
      setOrderError(message);
      toastError(message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <InvestLoader />;
  if (!fundsList) {
    return <div className="p-8 text-center text-gray-500">Loading fund…</div>;
  }

  return (
    // In the fund page's pop-up (setBuyModal) the pop-up is the card: no full-screen backdrop,
    // no second border, tighter spacing on a phone.
    <div className={setBuyModal ? "" : "min-h-screen rounded-2xl bg-slate-100 dark:bg-[var(--app-bg)] flex justify-center px-4 py-6"}>
      <div className={setBuyModal ? "w-full p-3 sm:p-4 space-y-4" : "w-full max-w-xl bg-white dark:bg-[var(--card-bg)] rounded-2xl border border-slate-200 dark:border-[var(--border-color)] p-6 space-y-5"}>
        {/* Client 2026-12-08 — the same header as the SIP screen (order-window mockup). */}
        <div className={setBuyModal ? "pr-10" : ""}>
          <OrderHeader name={fundsList.name} nav={nav} isin={fundsList.scheme_isin || isin} min={minLumpsum} risk={fundsList.risk} scheme={fundsList} fallbackTitle="Invest in Mutual Fund" />
        </div>
        <SelfSelectedBanner investor={investor} />

        <label className="block text-sm">
          One-Time Investment Amount (₹)
          <input
            type="number"
            min={minLumpsum}
            value={amount}
            onChange={(e) => {
              clearToasts();
              setOrderError("");
              setAmount(Number(e.target.value));
            }}
            className="mt-1 w-full border rounded-lg px-3 py-2 dark:bg-[var(--white-10)] dark:border-[var(--border-color)]"
          />
        </label>
        {nav > 0 && (
          <p className="text-xs text-slate-500">Est. units: {estimatedUnits.toFixed(3)}</p>
        )}
        {dematBlocked && (
          <p className="text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-xl p-3">
            This scheme can only be held physically. Your account is registered for
            demat, so it cannot be purchased here.
          </p>
        )}
        {orderError && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl p-3">
            {orderError}
          </p>
        )}

        <OrderDisclaimers {...disc} orderType="lumpsum" schemes={fundsList ? [fundsList] : []} />

        <div className="flex gap-3">
          <button
            onClick={() => {
              clearToasts();
              setOrderError("");
              if (setBuyModal) setBuyModal(false);
              else navigate(-1);
            }}
            className="flex-1 py-3 rounded-lg border"
          >
            Cancel
          </button>
          <button
            onClick={() => handleInvest()}
            disabled={dematBlocked || !disc.ready}
            className="flex-1 py-3 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-50 dark:bg-blue-500"
          >
            Invest Now
          </button>
        </div>
      </div>

      {riskPopup !== null && (
        <RiskMismatchModal
          {...riskPopup}
          distributor={disc.distributor}
          profile={(investor?.riskProfile || investor?.risk_profile)?.profile || ""}
          onAssess={() => navigate("/risk")}
          onConfirm={() => {
            setRiskPopup(null);
            handleInvest(true);
          }}
          onChooseAnother={() => navigate("/user/mutual_fund/explore")}
          onClose={() => setRiskPopup(null)}
        />
      )}
      <PaymentPromptModal
        open={showPaymentPopup}
        onClose={() => setShowPaymentPopup(false)}
        onSkip={() => {
          setShowPaymentPopup(false);
          navigate("/user/mutual_fund/investments");
        }}
        paymentLink={paymentLink}
        linkLoading={linkLoading}
      />
    </div>
  );
};

export default MutualFundInvestPage;
