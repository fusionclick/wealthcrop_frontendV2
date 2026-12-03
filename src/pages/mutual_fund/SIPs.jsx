import React from "react";
import { useQuery } from "@tanstack/react-query";
import emptySip from "../../assets/mutualFund/sipEmpty2.svg";
import { useNavigate } from "react-router-dom";
import { postApiWithToken } from "../../api/api";
import { useSelector } from "react-redux";
import { nodeUrl, mapXspToSip, xspItems, holdingMatchesScheme, navLooksPlausible } from "../../utils/nodeApi";
import { useNavMap, liveNav } from "../../utils/navSocket";
import { sipXirr } from "../../utils/xirr";
import { titleCase } from "../../utils/schemeName";

const SIPs = () => {
  const navigate = useNavigate();
  const { data: investorData } = useSelector((state) => state.investorData);
  const ucc = investorData?.kyc?.ucc_code;
  const navs = useNavMap();
  // Refresh settled instalments as well as prices; query cache retains data during a retry.
  const refresh = { enabled: !!ucc, refetchInterval: 60000, refetchOnWindowFocus: "always" };
  const { data: sips = [], isPending, isError } = useQuery({
    ...refresh,
    queryKey: ["sips", ucc],
    queryFn: () => postApiWithToken(nodeUrl(import.meta.env.VITE_GET_ALL_XSP || "/getAllXsp"), {
      data: { fields: ["ALL"], start: 0, length: 50, filter_param: { sxp_type: "SIP", ucc } },
    }),
    select: (res) => xspItems(res).map((item, i) => mapXspToSip(item, i)),
  });
  const { data: orders = [] } = useQuery({
    ...refresh,
    queryKey: ["sipOrderHistory", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc }),
    select: (res) => Array.isArray(res?.data?.orders) ? res.data.orders : [],
  });
  const { data: holdings = [] } = useQuery({
    ...refresh,
    queryKey: ["bsePortfolio", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/getClientPortfolio"), { data: { ucc } }),
    select: (res) => Array.isArray(res?.data?.holdings) ? res.data.holdings : [],
  });

  if (ucc && isPending) {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 py-10 text-center text-gray-400">
        Loading SIPs…
      </div>
    );
  }

  // /mutual_fund/manage-swp and /mutual_fund/manage-stp have existed and worked all along,
  // but nothing anywhere linked to them — so the toast after registering an SWP told the
  // investor to "stop it any time from Manage SWP", a page they had no way to reach.
  // Outside the sips.length check on purpose: an investor with an SWP and no SIP still
  // needs the way in, and that is exactly the case that was stranded.
  const manageLinks = (
    <div className="mb-6 flex flex-wrap gap-2">
      {[
        ["Manage SIPs", "/mutual_fund/manage-sip"],
        ["Manage SWP", "/mutual_fund/manage-swp"],
        ["Manage STP", "/mutual_fund/manage-stp"],
      ].map(([label, to]) => (
        <button
          key={to}
          onClick={() => navigate(to)}
          className="text-sm px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--border-color)] text-blue-600 dark:text-blue-400 font-medium hover:bg-slate-50 dark:bg-[var(--white-5)] dark:hover:bg-[var(--white-5)]"
        >
          {label} →
        </button>
      ))}
    </div>
  );

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-10 bg-transparent text-slate-900 dark:text-[var(--text-primary)]">
      {manageLinks}
      {isError && <p role="alert" className="mb-4 text-sm text-red-500">SIPs could not be refreshed. Retrying automatically.</p>}
      {sips.length === 0 ? (
        <div className="min-h-[400px] flex flex-col justify-center items-center space-y-5">
          <img src={emptySip} className="w-72 opacity-90" alt="" />
          <h1 className="text-2xl font-semibold dark:text-[var(--text-primary)]">No systematic plans yet</h1>
          <p className="text-slate-500 dark:text-[var(--text-secondary)] text-sm">
            When you start an SIP, it will appear here.
          </p>
          <button
            onClick={() => navigate("/user/mutual_fund/explore")}
            className="mt-2 px-6 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
          >
            Explore Funds
          </button>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <h1 className="text-xl font-semibold dark:text-[var(--text-primary)]">Your Systematic Plans</h1>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sips.map((sip) => {
              // Value the units the way the portfolio page values them, so one holding does
              // not carry two different worths on two screens. The registration's own
              // `current_value` is the fallback for a SIP whose folio is not in the
              // portfolio yet — better a stale valuation than none.
              //
              // Only once SOMETHING valued the holding. `sip.currentValue` falls back to
              // what was paid in, and running that through XIRR prints a confident 0%.
              const held = holdings.find((h) =>
                holdingMatchesScheme(h, { isin: sip.schemeIsin, code: sip.schemeCode })
              );
              const nav = liveNav({ scheme_isin: sip.schemeIsin, scheme_bse_code: sip.schemeCode }, navs);
              const units = Number(held?.units);
              const valued = held && navLooksPlausible(held.invested || held.invested_amount || held.inv_amo, units, nav)
                ? units * nav : Number(held?.current_value) || sip.marketValue;
              const rate = valued ? sipXirr(orders, sip.schemeCode, valued) : null;
              return (
                <div
                  key={sip.id}
                  className="rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-5 bg-white dark:bg-[var(--card-bg)]"
                >
                  <h3 className="font-semibold text-sm dark:text-[var(--text-primary)]">{titleCase(sip.schemeName)}</h3>
                  <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)] mt-1">{sip.category}</p>
                  <div className="mt-3 flex justify-between text-sm">
                    <span>₹{sip.sipAmount.toLocaleString()} / {sip.frequency}</span>
                    <span className="text-emerald-600 font-medium">{sip.status}</span>
                  </div>
                  <div className="mt-2 flex justify-between items-baseline">
                    <p className="text-xs text-slate-400">Next: {sip.nextInstallment}</p>
                    {rate != null && (
                      <p
                        className={`text-xs font-semibold ${rate >= 0 ? "text-emerald-600" : "text-red-500"}`}
                        title="XIRR on this SIP's own instalments, valued today"
                      >
                        {rate >= 0 ? "+" : "−"}
                        {Math.abs(rate).toFixed(2)}% p.a.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default SIPs;
