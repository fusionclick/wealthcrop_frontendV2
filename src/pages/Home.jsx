import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { getApiWithToken, postApiWithToken } from "../api/api";
import { laravelUrl, mergePortfolio, nodeUrl } from "../utils/nodeApi";
import { categoriesAndNav, ltcgShieldInputs, matchLots, unrealisedFromLots } from "../utils/taxlots";
import HeroSection from "../components/home/HeroSection";
import FAQSection from "../components/home/FAQSection";
import HomeChart from "../components/home/HomeChart";
import {
  TrustStrip,
  GuidedJourney,
  CategoryGrid,
  TaxShield,
  ServiceDesk,
  CasBanner,
  AppBanner,
} from "../components/home/HomeSections";

// Client 2026-10-09 — the homepage hierarchy, in the client's order (the ticker and the top
// navigation sit in the header, the AMFI disclosures in the footer). Gone from here: About
// (its own page, linked from the footer), the SIP calculator page that brought its own SIP
// FAQ and "Related Calculators", the "Join Now" banner and the illustrations.
// H12 — a signed-in investor's shield is filled in from the same three portfolio calls (same
// query keys) the MF dashboard and Reports make, so it is usually served from cache. FIFO, the
// tax department's default — Reports is where another method can be picked.
function HomeTaxShield() {
  const { token } = useSelector((state) => state.auth);
  const ucc = useSelector((state) => state.investorData?.data?.kyc?.ucc_code);
  const on = !!token && !!ucc;
  const { data: orders, isSuccess } = useQuery({
    queryKey: ["mfOrderHistory", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc }),
    select: (res) => (Array.isArray(res?.data?.orders) ? res.data.orders : []),
    enabled: on,
  });
  const { data: laravelOrders } = useQuery({
    queryKey: ["investedFunds"],
    queryFn: () => getApiWithToken(laravelUrl(import.meta.env.VITE_GET_FUNDLIST)),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
    enabled: on,
  });
  const { data: bseHoldings } = useQuery({
    queryKey: ["bsePortfolio", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/getClientPortfolio"), { data: { ucc } }),
    select: (res) => res?.data?.holdings || [],
    enabled: on,
  });
  const shield = useMemo(() => {
    if (!on || !isSuccess) return null;
    const { categories, navByScheme } = categoriesAndNav(mergePortfolio(laravelOrders || [], bseHoldings || []));
    const { realised, openLots } = matchLots(orders, { categories });
    return ltcgShieldInputs(realised, unrealisedFromLots(openLots, navByScheme), categories);
  }, [on, isSuccess, orders, laravelOrders, bseHoldings]);
  // No investor data yet (guest, no UCC, or still loading): the empty calculator.
  if (!shield) return <TaxShield />;
  return <TaxShield key={`${shield.booked}|${shield.unrealised}`} booked={shield.booked} unrealised={shield.unrealised} />;
}

const Home = () => (
  <div className="w-full">
    <HeroSection />
    <TrustStrip />
    <GuidedJourney />
    <HomeChart />
    <CategoryGrid />
    <HomeTaxShield />
    <ServiceDesk />
    <CasBanner />
    <AppBanner />
    <FAQSection />
  </div>
);

export default Home;
