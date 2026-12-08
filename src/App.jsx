import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import Footer from "./components/Footer";
import CompactFooter, { FooterLines } from "./components/CompactFooter";
import { goToAppHost } from "./utils/appHost";
import WebsiteAccessGate from "./components/WebsiteAccessGate";
import MutualFundCarousel from "./carousel/MutualFundCarousel";
import { showsTicker } from "./utils/ticker";
import Home from "./pages/Home";
import AboutSection from "./components/home/AboutSection";
import GrievanceRedressal from "./pages/GrievanceRedressal";
import LegalDocument from "./pages/LegalDocument";
import CommissionStructure from "./pages/CommissionStructure";
import FloatingContact from "./components/FloatingContact";
import Portfolio from "./pages/Portfolio";
import Profile from "./pages/Profile";
import Login from "./auth/Login";
import Register from "./auth/Register";
import VerifyOtp from "./auth/VerifyOtp";
import AppEntry from "./pages/AppEntry";
import { Toaster } from "react-hot-toast";
import { lazy, Suspense, useEffect, useState } from "react";
import Dashboard from "./components/DashBoard";
import OldHeader from "./components/OldHeader";
import ProtectRoute from "./components/ProtectRoute";
import { LoginTeaser } from "./components/hovercomp/LoginTeaser";
import MFDashboard from "./components/MFDashboard";
import { useDispatch, useSelector } from "react-redux";
import BasicDetails from "./pages/profile/BasicDetails";
import ChangePassword from "./pages/profile/ChangePassword";
import ChangePin from "./pages/profile/ChangePin";
import ReportActivity from "./pages/profile/ReportActivity";
import AccountForm from "./pages/profile/AccountForm";
import Explore from "./pages/stocks/Explore";
import Watchlist from "./pages/stocks/Watchlist";
import NomineeDetails from "./pages/profile/NomineeDetails";
import BankAccounts from "./pages/profile/BankAccounts";
import DataRights from "./pages/profile/DataRights";
import UserOrder from "./pages/profile/order/UserOrder";
import MutualFundOrder from "./pages/profile/order/MutualFundOrder";
import Support from "./pages/Support";
import Grievance from "./pages/Grievance";
import Reports from "./pages/Reports";
import AddMoney from "./pages/AddMoney";
import BottomHeader from "./components/BottomHeader";
import ExploreMF from "./pages/mutual_fund/ExploreMF";
import CompareMF from "./pages/mutual_fund/CompareMF";
import WatchlistMF from "./pages/mutual_fund/WatchlistMF";
import DashBoardMF from "./pages/mutual_fund/DashBoardMF";
import ExternalMF from "./pages/mutual_fund/ExternalMF";
import CombinedMF from "./pages/mutual_fund/CombinedMF";
import SIPs from "./pages/mutual_fund/SIPs";
import OrdersMF from "./pages/mutual_fund/OrdersMF";
import FundDetails from "./pages/mutual_fund/FundDetails";
// import StockDetails from "./components/StockDetails";
import NFO from "./pages/NFO";
import CalculatorsPage from "./pages/calculators/CalculatorsPage";
import Goals from "./pages/Goals";
import Advisor from "./pages/Advisor";
import Community from "./pages/Community";
import CommunityTopic from "./pages/CommunityTopic";
import CoursePage from "./pages/CoursePage";
import { calculatorRoutes } from "./utils/CalculatorRoutes";
import ScrollToTopButton from "./utils/ScrollToTopButton";
import IndicesDetails from "./pages/IndicesDetails";
import InvestmentOptions from "./pages/InvestmentOptions";
import Blog from "./pages/Blog";
import Glossary from "./pages/Glossary";
import Webinars from "./pages/Webinars";
import Surveys from "./pages/Surveys";
import Refer from "./pages/Refer";
import BlogPost from "./pages/BlogPost";
import TradingViewWidget from "./components/chart/TradingViewWidget";
import FundCategorySection from "./pages/mutual_fund/FundCategorySection";
import IpoDashboardPage from "./components/ipo/IpoDashboardPage";
import ManageSipPage from "./components/sip/ManageSipPage";
import ManageSxpPage from "./components/sip/ManageSxpPage";
import IpoDetails from "./components/ipo/IpoDetails";
import BondPage from "./components/BondPage";
import ErrorPage from "./components/ErrorPage";
import { OneTimeInvestmentPage } from "./components/OneTimeInvestmentPage";
import { SIPInvestmentPage } from "./components/SIPInvestmentPage";
import TrackPage from "./components/TrackPage";
import DematAccountPage from "./pages/DematAccountPage";
import LearningCenterPage from "./pages/LearningCenterPage";
import MarketNewsPage from "./pages/MarketNewsPage";
import WealthProtect from "./pages/WealthProtect";
import MutualFundLearning from "./pages/MutualFundLearning";
import StockMarketLearning from "./pages/StockMarketLearning";
import SIPWealthLearning from "./pages/SIPWealthLearning";
import TaxPlanningLearning from "./pages/TaxPlanningLearning";
import BasketList from "./pages/basket/BasketList";
import CreateBasket from "./pages/basket/CreateBasket";
import BasketDetails from "./pages/basket/BasketDetails";

import Invest from "./pages/basket/Invest";
import Performance from "./pages/basket/Performance";
import KYC from "./components/kyc/KYC";
import RiskProfilingPage from "./pages/riskProfile/RiskProfilingPage";
import MutualFundInvestPage from "./pages/mutual_fund/MutualFundInvestPage";
import SIPSetupPage from "./pages/mutual_fund/SIPSetupPage";
import RedeemMF from "./pages/mutual_fund/RedeemMF";
import SwitchMF from "./pages/mutual_fund/SwitchMF";
import SpreadInvest from "./pages/mutual_fund/SpreadInvest";
import Approvals from "./pages/Approvals";
import { isPinExpired } from "./utils/pinExpireChecker";

// PIN gate sirf dashboard par lagta hai. Onboarding (signup -> verify -> KYC) ke
// beech user ko PIN nahi poochhna — wahan uska PIN hota hi nahi.
const PIN_FREE_ROUTES = ["/login", "/signup", "/verify-otp", "/kyc", "/reset-password"];
const PUBLIC_LEGAL_ROUTES = ["/terms", "/privacy", "/investor-charter", "/commission-structure"];

// Onboarding screens ek viewport me rehni chahiye — footer/disclaimer wahan sirf
// scroll banate hain. Wahi routes jinme PIN gate nahi lagta.
const CHROME_FREE_ROUTES = PIN_FREE_ROUTES;
import LoginPinModal from "./utils/LoginPinModal";
import KycPrompt from "./components/kyc/KycPrompt";
import ResetPassword from "./pages/ResetPassword";
import SocketHandler from "./utils/socketHandler";
// ResetPin is rendered inline by LoginPinModal (the "Forgot PIN?" flow), not as a route.
import Notifications from "./pages/Notifications";
import StockList from "./pages/stocks/StockList";
import PageLoader from "./components/PageLoader";
import ErrorBoundary from "./components/ErrorBoundary";
import { clearToasts, toastError } from "./utils/notifyCustom";
import { capCalcInput } from "./utils/calcSafe";
import { getApiWithToken } from "./api/api";
import { fetchInvestorData } from "./redux/investorDataSlice";


// ponytail: react-query ke defaults kabhi set hi nahi hue the. refetchOnWindowFocus har tab
// switch par saari queries dobara chalata tha — BSE down ho to wahi 502 baar-baar aata tha.
// FundDetails apna refetchOnWindowFocus khud true karta hai, wo pehle jaisa hi chalega.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {

// Core pages
// const Home = lazy(() => import("./pages/Home"));
// const Portfolio = lazy(() => import("./pages/Portfolio"));
// const Profile = lazy(() => import("./pages/Profile"));
// const Support = lazy(() => import("./pages/Support"));
// const Reports = lazy(() => import("./pages/Reports"));
// const Balance = lazy(() => import("./pages/Balance"));
// const AddMoney = lazy(() => import("./pages/AddMoney"));
// const Blog = lazy(() => import("./pages/Blog"));
// const BlogPost = lazy(() => import("./pages/BlogPost"));
// const DematAccountPage = lazy(() => import("./pages/DematAccountPage"));
// const LearningCenterPage = lazy(() => import("./pages/LearningCenterPage"));
// const MarketNewsPage = lazy(() => import("./pages/MarketNewsPage"));


// Dashboard
// const Dashboard = lazy(() => import("./components/DashBoard"));
// const FODashboard = lazy(() => import("./components/F&ODashboard"));
// const MFDashboard = lazy(() => import("./components/MFDashboard"));

// // Profile section
// const BasicDetails = lazy(() => import("./pages/profile/BasicDetails"));
// const ChangePassword = lazy(() => import("./pages/profile/ChangePassword"));
// const ChangePin = lazy(() => import("./pages/profile/ChangePin"));
// const ReportActivity = lazy(() => import("./pages/profile/ReportActivity"));
// const AccountForm = lazy(() => import("./pages/profile/AccountForm"));
// const NomineeDetails = lazy(() => import("./pages/profile/NomineeDetails"));

// // Orders
// const UserOrder = lazy(() => import("./pages/profile/order/UserOrder"));
// const Stocks = lazy(() => import("./pages/profile/order/Stocks"));
// const FutureandOptions = lazy(() =>
//   import("./pages/profile/order/FutureandOptions")
// );
// const MutualFundOrder = lazy(() =>
//   import("./pages/profile/order/MutualFundOrder")
// );

//! Stocks
// const Explore = lazy(() => import("./pages/stocks/Explore"));
// const Holdings = lazy(() => import("./pages/stocks/Holdings"));
// const Positions = lazy(() => import("./pages/stocks/Positions"));
// const Orders = lazy(() => import("./pages/stocks/Orders"));
// const Watchlist = lazy(() => import("./pages/stocks/Watchlist"));
// const StockList = lazy(() => import("./pages/stocks/StockList"));
const StockDetails = lazy(() => import("./components/StockDetails"));

// // Mutual Funds
// const ExploreMF = lazy(() => import("./pages/mutual_fund/ExploreMF"));
// const WatchlistMF = lazy(() => import("./pages/mutual_fund/WatchlistMF"));
// const DashBoardMF = lazy(() => import("./pages/mutual_fund/DashBoardMF"));
// const SIPs = lazy(() => import("./pages/mutual_fund/SIPs"));
// const FundDetails = lazy(() => import("./pages/mutual_fund/FundDetails"));
// const FundCategorySection = lazy(() =>
//   import("./pages/mutual_fund/FundCategorySection")
// );
// const MutualFundInvestPage = lazy(() =>
//   import("./pages/mutual_fund/MutualFundInvestPage")
// );

// // Calculators
// const SipCalculator = lazy(() =>
//   import("./pages/calculators/SipCalculator")
// );
// const FDCalculator = lazy(() =>
//   import("./pages/calculators/FDCalculator")
// );
// const RetirementCalculator = lazy(() =>
//   import("./pages/calculators/RetirementCalculator")
// );
// const CalculatorsPage = lazy(() =>
//   import("./pages/calculators/CalculatorsPage")
// );

// // IPO / Bonds / NFO
// const IpoDashboardPage = lazy(() =>
//   import("./components/ipo/IpoDashboardPage")
// );
// const IpoDetails = lazy(() => import("./components/ipo/IpoDetails"));
// const BondPage = lazy(() => import("./components/BondPage"));
// const NFO = lazy(() => import("./pages/NFO"));

// // Basket
// const BasketList = lazy(() => import("./pages/basket/BasketList"));
// const CreateBasket = lazy(() => import("./pages/basket/CreateBasket"));
// const BasketDetails = lazy(() => import("./pages/basket/BasketDetails"));
// const Invest = lazy(() => import("./pages/basket/Invest"));
// const Performance = lazy(() => import("./pages/basket/Performance"));

// // Charts (heavy → MUST lazy)
// const ChartPage = lazy(() => import("./components/chart/ChartPage"));
// const TerminalChart = lazy(() =>
//   import("./components/chart/TerminalChart")
// );
// const TradingViewWidget = lazy(() =>
//   import("./components/chart/TradingViewWidget")
// );
// const GrowChart = lazy(() => import("./components/chart/GrowChart"));

// // Misc
// const HoverSection = lazy(() =>
//   import("./components/hovercomp/HoverSection")
// );
// const MutualFundCarousel = lazy(() =>
//   import("./carousel/MutualFundCarousel")
// );
// const IndicesDetails = lazy(() =>
//   import("./pages/IndicesDetails")
// );
// const InvestmentOptions = lazy(() =>
//   import("./pages/InvestmentOptions")
// );
// const ExploreFO = lazy(() =>
//   import("./pages/future_&_options/ExploreFO")
// );
// const PositionsFO = lazy(() =>
//   import("./pages/future_&_options/PositionsFO")
// );
// const OrdersFO = lazy(() =>
//   import("./pages/future_&_options/OrdersFO")
// );
// const Notifications = lazy(() =>
//   import("./pages/Notifications")
// );

// // Investment pages
// const OneTimeInvestmentPage = lazy(() =>
//   import("./components/OneTimeInvestmentPage")
// );
// const SIPInvestmentPage = lazy(() =>
//   import("./components/SIPInvestmentPage") 
// );


  // const [token, setToken] = useState(localStorage.getItem("token"));
  //   const [token, setToken] = useState(localStorage.getItem("token"));

  // useEffect(() => {
  //   setToken(localStorage.getItem("token"));
  // }, []);

  const [locked, setLocked] = useState(false);


  const { pathname } = useLocation();
  const { token } = useSelector((state) => state.auth);
  // The Android app's start screen draws its own full-screen layout and identity line.
  const appEntry = pathname === "/app";

  // SRS §15.2 — routes that render investor data had NO route-level gate at all: a logged
  // out visitor reached the page and only the API refused, which left the form or shell on
  // screen. One guard here rather than a token check inside every page.
  //
  // Deliberately a function returning an element, not a component: a component declared in
  // this scope is a new type on every render, which would remount the whole page under it.
  // QA I71 — a guest gets the teaser page; its "Login to Access" goes to /login.
  const guard = (element) => (token ? element : <LoginTeaser />);
  // QA I76 — sign-in, sign-up and the investor area always run on the app host. A guarded page
  // opened on the marketing host has no session there, so guard() sends it to /login, and this
  // sends /login across.
  useEffect(() => {
    goToAppHost();
  }, [pathname]);
    // const [baskets] = useState(basketsData); // static for now
  const [baskets, setBaskets] = useState([]);

    useEffect(() => {

      if(!token) return

      const fetchBasket = async () => {
        const url = `${import.meta.env.VITE_URL}/baskets`;
        // setLoading(true);

        try {
          const res = await getApiWithToken(url);
          setBaskets(res?.data?.data ?? []);
        } catch (error) {
          toastError(error.message);
          setBaskets([]);
        }
      };

      fetchBasket();
    }, [token]);

  useEffect(() => {
    window.scrollTo(0, 0);
    clearToasts();
  }, [pathname]);

  const [isLg, setIsLg] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const handleResize = () => setIsLg(window.innerWidth >= 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  //   useEffect(() => {
  //   if (window.innerWidth < 1024) {
  //     setActiveCategory("stocks"); // default
  //     navigate("/user/stocks/explore");
  //   }
  // }, []);

useEffect(() => {
  const check = () => {
    const onboarding = PIN_FREE_ROUTES.some((p) => pathname.startsWith(p));
    const needsPin = localStorage.getItem("pin_set") !== "true";
    setLocked(Boolean(token) && !onboarding && !PUBLIC_LEGAL_ROUTES.includes(pathname) && (needsPin || isPinExpired()));
  };

  check();

  const interval = setInterval(check, 5000);

  return () => clearInterval(interval);
}, [token, pathname]);

    const dispatch = useDispatch();

    useEffect(() => {
  if (token) {
    dispatch(fetchInvestorData());
  }
}, [dispatch, token]);



  // useEffect(() => {
  //   // Listen for token changes (manual refresh of state)
  //   const handleStorageChange = () => {
  //     setToken(localStorage.getItem("token"));
  //   };
  //   window.addEventListener("storage", handleStorageChange);
  //   return () => window.removeEventListener("storage", handleStorageChange);
  // }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SocketHandler />
      {locked && <LoginPinModal onSuccess={() => setLocked(false)} />}
      {/* Audit #44 — the KYC pop-up: signed in, off the onboarding routes, never over the PIN modal. */}
      {token && !locked && !PIN_FREE_ROUTES.some((p) => pathname.startsWith(p)) && !PUBLIC_LEGAL_ROUTES.includes(pathname) && <KycPrompt />}
      {/*  Always on top of everything */}
      {/* <div className="fixed top-0 left-0 w-full z-[60]">
      <MutualFundCarousel />
    </div> */}
      {/*  Fixed Header */}
      {/*  Large screens (always show OldHeader) */}
      <ScrollToTopButton />
      {!appEntry && <FloatingContact />}
      {/* ================= TOP HEADER ================= */}
      {!appEntry && (!token || isLg) && <OldHeader />}
      {token && !isLg && <MutualFundCarousel />}

      {/* Top spacer */}
      {/* QA I7 — the 40px ticker is in the fixed header only on the home pages. */}
      {!appEntry && (!token || isLg) && <div className={showsTicker(pathname) ? "h-[96px]" : "h-[56px]"} />}


      {/*  Page Content */}
      <main className="min-h-screen bg-white dark:bg-[var(--app-bg)]">
        {/* Ek page ka crash poori app ko safed na kare. Route badalne par khud reset. */}
        <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<PageLoader />}>
          <WebsiteAccessGate token={token}>
          <Routes>
            {/* Protected routes */}
            <Route element={<ProtectRoute user={token} />}>
              {/* Stocks — market data only. Client scope update 2026-11: no order execution
                  and no broker account linking, so no holdings/positions/orders tabs. */}
                <Route path="/user/stocks" element={<Dashboard />}>
                  <Route index element={<Navigate to="explore" replace />} />
                  <Route path="explore" element={<Explore />} />
                  <Route path="watchlist" element={<Watchlist />} />
                </Route>

              {/* MutualFund */}
              <Route path="/user/mutual_fund" element={<MFDashboard />}>
                <Route index element={<Navigate to="explore" replace />} />
                <Route path="explore" element={<ExploreMF />} />
                <Route path="investments" element={<DashBoardMF />} />
                <Route path="external" element={<ExternalMF />} />
                <Route path="combined" element={<CombinedMF />} />
                <Route path="systematic-plans" element={<SIPs />} />
                {/* The tab's old address, kept for bookmarks and notification links. */}
                <Route path="sip" element={<Navigate to="/user/mutual_fund/systematic-plans" replace />} />
                <Route path="orders" element={<OrdersMF />} />
                <Route path="watchlist" element={<WatchlistMF />} />
              </Route>

              <Route path="/mutual_fund/manage-sip" element={<ManageSipPage />} />
              {/* Tickets 17, 18: an SWP and an STP are started from the redeem and switch
                  forms, so all they need of their own is somewhere to be seen and stopped. */}
              <Route path="/mutual_fund/manage-swp" element={<ManageSxpPage type="swp" />} />
              <Route path="/mutual_fund/manage-stp" element={<ManageSxpPage type="stp" />} />
              <Route path="/mutual_fund/sip-setup" element={<SIPSetupPage />} />
              {/* Scheme URLs preserve the fund across refresh. The bare /sip-setup accepts
                  a goal amount and asks for a fund before registration.
                  Declared before /:isin/:code so the literal segments
                  above cannot be swallowed by the dynamic pair. */}
              <Route path="/mutual_fund/:isin/:code/sip" element={<SIPSetupPage />} />
              {/* Audit #1 — the ISIN-only form fundSipPath builds now; the two-segment
                  route above stays for old links. The page resolves the code itself. */}
              <Route path="/mutual_fund/:isin/sip" element={<SIPSetupPage />} />
              <Route path="/mutual_fund/redeem" element={<RedeemMF />} />
              <Route path="/mutual_fund/switch" element={<SwitchMF />} />
              {/* SRS §4 — a lump sum split across funds, and optionally across time. */}
              <Route path="/mutual_fund/spread" element={<SpreadInvest />} />
              {/* Fund comparison. A literal segment, so it must stay above /:isin/:code —
                  the dynamic pair would otherwise match "compare" as an ISIN. */}
              <Route path="/mutual_fund/compare" element={<CompareMF />} />
              <Route
                path="/mutual_fund/collections/:categorySlug"
                element={<FundCategorySection />}
              />

              {/* <Route path="/user/mutual_fund" element={<MFDashboard />} /> */}

              {/* Profile Order */}
              <Route path="/user/order" element={<UserOrder />}>
                <Route index element={<Navigate to="mutual-funds" replace />} />
                <Route path="mutual-funds" element={<MutualFundOrder />} />
              </Route>

              {/* Profile */}

              {isLg ? (
                <Route path="/profile" element={<Profile />}>
                  <Route index element={<Navigate to="basic" replace />} />
                  <Route path="basic" element={<BasicDetails />} />
                  <Route path="change-password" element={<ChangePassword />} />
                  <Route path="change-pin" element={<ChangePin />} />
                  <Route path="report-activity" element={<ReportActivity />} />
                  <Route path="nominee_details" element={<NomineeDetails />} />
                  <Route path="banks" element={guard(<BankAccounts />)} />
                  {/* SRS "Compliance" — GDPR access, portability and erasure. */}
                  <Route path="data" element={guard(<DataRights />)} />
                  <Route path="account-forms" element={<AccountForm />} />
                </Route>
              ) : (
                <>
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/profile/basic" element={<BasicDetails />} />
                  <Route
                    path="/profile/change-password"
                    element={<ChangePassword />}
                  />
                  <Route path="/profile/change-pin" element={<ChangePin />} />
                  <Route
                    path="/profile/report-activity"
                    element={<ReportActivity />}
                  />
                  <Route
                    path="/profile/nominee_details"
                    element={<NomineeDetails />}
                  />
                  <Route path="/profile/banks" element={guard(<BankAccounts />)} />
                  <Route path="/profile/data" element={guard(<DataRights />)} />
                  <Route
                    path="/profile/account-forms"
                    element={<AccountForm />}
                  />
                </>
              )}
              <Route path="/reports" element={guard(<Reports />)} />
              {/* SRS §4 — transactions held for authorisation. */}
              <Route path="/user/approvals" element={guard(<Approvals />)} />
              <Route path="/user/balance/inr" element={<AddMoney />} />
              <Route path="/investments" element={<InvestmentOptions />} />
              <Route path="/portfolio" element={guard(<Portfolio />)} />
              <Route path="/risk" element={guard(<RiskProfilingPage />)} />
              {/* SRS §8.2 — goals, and §8 robo advisory. Both read the risk profile. */}
              <Route path="/goals" element={guard(<Goals />)} />
              <Route path="/advisor" element={guard(<Advisor />)} />
              {/* SRS §10 — forum and Q&A. §11 — a course, with its quizzes. */}
              <Route path="/community" element={<Community />} />
              <Route path="/community/:id" element={<CommunityTopic />} />
              <Route path="/learning-centre/course/:slug" element={<CoursePage />} />
              <Route
                path="/mutual_fund/:isin/:code/buy"
                element={<MutualFundInvestPage />}
              />
              <Route path="/stockList/:name" element={<StockList />} />

              <Route path="/bond" element={<BondPage />} />

              {/* Baskets */}
              <Route
                path="/baskets"
                element={<BasketList baskets={baskets} />}
              />

              <Route path="/basket/:id" element={<BasketDetails />} />

              <Route
                path="/invest/:id"
                element={<Invest baskets={baskets} />}
              />

              <Route path="/performance/:id" element={<Performance />} />
              <Route path="/create-basket" element={<CreateBasket />} />
            </Route>

            {/* Public routes */}
            <Route path="/" element={<Home />} />
            {/* Client 2026-10-09 — About left the homepage for its own page, linked from the footer. */}
            <Route path="/about" element={<AboutSection />} />
            <Route path="*" element={<ErrorPage notFound />} />

            {/* Landing page ka "Invest Now" pehle yahan bhejta tha aur ye route mojood hi
                nahi tha — purane links aur bookmarks ko asli calculator par utaar do. */}
            <Route path="/sip_cal" element={<Navigate to="/calculator/sip-calculator" replace />} />

            {/* Support page mein na koi API call hai na user data, aur landing page ka
                "Contact Support"/"Live Chat" isi par jata hai — is liye ye login ke peeche
                nahi ho sakta. Pehle ProtectRoute ke andar tha, yaani har logged-out
                visitor seedha /login par phenk diya jata tha. */}
            <Route path="/support" element={<Support />} />
            {/* Client 2026-10-09 — the escalation matrix, public like any disclosure. */}
            <Route path="/grievance-redressal" element={<GrievanceRedressal />} />
            <Route path="/terms" element={<LegalDocument document="terms" />} />
            <Route path="/privacy" element={<LegalDocument document="privacy" />} />
            <Route path="/investor-charter" element={<LegalDocument document="investor-charter" />} />
            <Route path="/commission-structure" element={<CommissionStructure />} />

            {/* §4.4 — the grievance module. Behind ProtectRoute because a complaint is filed
                against an account: an anonymous one cannot be traced to an order, answered,
                or counted in SEBI's monthly grievance report. */}
            <Route
              path="/support/complaint"
              element={
                // ProtectRoute redirects whenever `user` is falsy, so omitting the prop
                // would send every signed-in investor to /login as well.
                <ProtectRoute user={token}>
                  <Grievance />
                </ProtectRoute>
              }
            />

            <Route path="/app" element={<AppEntry />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Register />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            {/* QA 1.10 — there was a standalone /reset-pin route here rendering <ResetPin />
                with no props. ResetPin is an embedded component (needs `email` and `onBack`),
                so as a bare route it was broken and reachable by nobody. PIN reset already
                works in context: the login PIN modal's "Forgot PIN?" sends the OTP and
                renders ResetPin inline (LoginPinModal.jsx). The dead route is removed. */}
            <Route path="/nfo" element={<NFO />} />
            <Route
              path="/mutual_fund/:isin/:code"
              element={
                <Suspense fallback={<PageLoader/>} >
                  <FundDetails />
                </Suspense>
              }
            />
            {/* Audit #1 — the fund page by ISIN alone (fundPath). Literal pages such as
                /mutual_fund/compare still win: React Router ranks a static segment above
                :isin wherever it is declared. */}
            <Route
              path="/mutual_fund/:isin"
              element={
                <Suspense fallback={<PageLoader />}>
                  <FundDetails />
                </Suspense>
              }
            />
            {/* <Route path="/stocks/:name" element={<StockDetails />} /> */}
            <Route
              path="/stocks/:name"
              element={
                <Suspense fallback={<PageLoader />}>
                  <StockDetails />
                </Suspense>
              }
            />
            <Route path="/indices/:name" element={<IndicesDetails />} />
            <Route path="/blogs" element={<Blog />} />
            <Route path="/glossary" element={<Glossary />} />
            <Route path="/webinars" element={<Webinars />} />
            <Route path="/surveys" element={<Surveys />} />
            <Route path="/refer" element={<Refer />} />
            <Route path="/blog/:id" element={<BlogPost />} />
            {/* AMC page ka saara content hardcoded mock tha — AUM growth ki ghadi hui
                series, placeholder logo, aur fund manager ke invented naam
                ("Ravi Sharma, CFA, MBA"). Investor use asli maloomat samajhta. Koi
                AMC data source mojood nahi, is liye route hata diya. Component repo
                mein hai; asli data aane par ek line wapas. */}
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/loader" element={<PageLoader />} />

            {/* IPO */}
            <Route path="/ipo" element={<IpoDashboardPage />} />
            <Route path="/ipo/:ipoName" element={<IpoDetails />} />

            <Route
              path="/one-time-investment"
              element={<OneTimeInvestmentPage />}
            />
            <Route path="/sip-investment" element={<SIPInvestmentPage />} />
            <Route path="/track" element={<TrackPage />} />
            <Route path="/demat-account" element={<DematAccountPage />} />
            <Route path="/learning-centre" element={<LearningCenterPage />} />
            <Route path="/market-news" element={<MarketNewsPage />} />
            <Route path="/wealth-protect" element={<WealthProtect />} />

            {/* Learning Centre */}
            <Route
              path="/learning-centre/mutual_fund"
              element={<MutualFundLearning />}
            />
            <Route
              path="/learning-centre/stock_market"
              element={<StockMarketLearning />}
            />
            <Route
              path="/learning-centre/sip_investment"
              element={<SIPWealthLearning />}
            />
            <Route
              path="/learning-centre/tax_planning"
              element={<TaxPlanningLearning />}
            />

            {/* /chart kahin se link nahi tha aur uska fetch bhi comment out para tha,
                is liye CandleChart apne `chartData.js` fallback par chalta tha — wo file
                khud kehti hai "random but realistic candle data". Ek dev leftover jo
                ghadi hui candles dikhata tha. Route hata diya. */}
            {/* <Route path="/terminal" element={<TerminalChart/>} /> */}
            <Route path="/terminal" element={<TradingViewWidget />} />
            {/* <Route path="/terminal" element={<GrowChart/>} /> */}

            {/* Calculators */}
            <Route path="/calculators" element={<CalculatorsPage />} />
            {/* <Route path="/kyc" element={<VideoKYC />} /> */}
            <Route path="/kyc" element={guard(<KYC />)} />

            {/* QA 5.1 — no calculator field takes more than 12 digits; the 13th is refused
                as it is typed. `contents` keeps the wrapper out of the layout. */}
            {calculatorRoutes.map((route, i) => (
              <Route
                key={i}
                path={`/calculator/${route.path}`}
                element={
                  <div className="contents" onChangeCapture={capCalcInput}>
                    {route.element}
                  </div>
                }
              />
            ))}
          </Routes>
          </WebsiteAccessGate>
        </Suspense>
        </ErrorBoundary>
      </main>

      {/* ================= FOOTER ================= */}
      {/* AMFI §1.A requires the distributor identity on EVERY screen. The onboarding routes
          deliberately drop the whole footer to stay in one viewport, so they get the line on
          its own rather than an exemption — signup and KYC are exactly where an investor is
          deciding who they are dealing with. */}
      {/* Client 2026-12-06 — the full regulatory footer on every public page; the compact
          compliance footer inside the signed-in portal (a token means the investor area: the
          marketing pages live on their own host, QA I76) and, per report p.35, on the phone's
          home page. */}
      {/* Client 2026-12-08 — signed in, the footer shows on the home page (the ticker routes)
          only; every other portal page has none, by the client's explicit choice. */}
      {appEntry ? null : CHROME_FREE_ROUTES.some((p) => pathname.startsWith(p)) ? (
        <footer className="flex flex-col gap-2 px-4 pb-6 text-center text-xs leading-relaxed text-slate-600 dark:text-gray-400">
          <FooterLines />
        </footer>
      ) : token && !showsTicker(pathname) ? null : token || (!isLg && showsTicker(pathname)) ? (
        <CompactFooter />
      ) : (
        <Footer />
      )}

      {/*  BOTTOM SPACER (mobile only, matches BottomHeader height) */}
      {/* Client report p.33 §1.2 — signed-in only: no bottom navigation before login. */}
      {!appEntry && token && <div className="h-[72px] lg:hidden" />}

      {/* ================= FIXED BOTTOM HEADER (MOBILE) ================= */}
      {token && (
        <div className="fixed bottom-0 left-0 w-full z-50 lg:hidden">
          <BottomHeader />
        </div>
      )}

      {/* One place to tune every toast in the app. notifyCustom.js only picks the type. */}
      <Toaster
        position="top-right"
        gutter={10}
        containerStyle={{ top: 88 }}
        toastOptions={{
          duration: 3000,
          className:
            "!bg-white dark:bg-[var(--card-bg)] dark:!bg-[#0f172a] !text-blue-950 dark:text-[var(--text-primary)] dark:!text-gray-100 " +
            "!border !border-gray-200 dark:border-[var(--border-color)] dark:!border-white/10 !rounded-xl " +
            "!shadow-lg !shadow-black/5 !text-sm !font-medium !px-4 !py-3 !max-w-sm",
          success: { iconTheme: { primary: "#16a34a", secondary: "#fff" } },
          error: { duration: 4000, iconTheme: { primary: "#dc2626", secondary: "#fff" } },
        }}
      />
    </QueryClientProvider>
  );
}

export default App;
