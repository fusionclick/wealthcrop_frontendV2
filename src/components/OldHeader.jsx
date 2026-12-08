import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HiMenu, HiX, HiBell, HiUserCircle } from "react-icons/hi";
import BrandLogo from "./BrandLogo";
import { useDispatch, useSelector } from "react-redux";
import SearchPopup from "./SearchPopup";
import { login, logout } from "../redux/authenticationSlice";
import { clearPushToken } from "../api/notifications";
// stock.jpg / stock1.jpg / stock2.jpg were imported here and never rendered - 18.6 MB
// of JPEG that Vite emitted into dist/assets on every build because the import alone is
// enough to pull an asset into the graph. The files are still in src/assets/mutualFund.
import {
  User,
  Mail,
  FileText,
  Headphones,
  BarChart3,
  Bot,
  Target,
  ShieldCheck,
  LogOut,
  Settings,
  Sun,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import {
  FileSearch,
  LayoutDashboard,
  PieChart,
  LineChart,
} from "lucide-react";
import {
  CandlestickChart,
} from "lucide-react";
import {
  HelpCircle,
  BookOpen,
  Lightbulb,
} from "lucide-react";
// Shared with the Profile page, which is the only signed-in surface on mobile.
import { ACCOUNT_LINKS } from "../utils/accountLinks";

const token = localStorage.getItem("token"); // check login


import useUnreadNotifications from "../hooks/useUnreadNotifications";
import SwitchAccountModal from "./SwitchAccountModal";
import MutualFundCarousel from "../carousel/MutualFundCarousel";
import MutualFundsMenu from "./hovercomp/MutualFundsMenu";
import StocksMenu from "./hovercomp/StocksMenu";
import WealthProtectMenu from "./hovercomp/WealthProtectMenu";
import MoreMenu from "./hovercomp/MoreMenu";
import { WEALTH_PROTECT } from "../utils/wealthProtect";
import ThemeToggle from "../utils/ThemeToggle";
import KotakNeoButton from "./KotakNeoButton";
import { MF_RISK_LINE } from "./hovercomp/MenuItem";
import { isKycVerified } from "../utils/kycVerdict";

// The drawer's headings, in the order ACCOUNT_LINKS first uses them.
const DRAWER_GROUPS = [...new Set(ACCOUNT_LINKS.map((l) => l.group))];
const DRAWER_HEADING = "flex items-center justify-between px-4 py-2.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 hover:text-[var(--accent)]";

const drawerRow = ({ to, label, Icon, title }) => (
  <Link
    key={to}
    to={to}
    title={title}
    className="
      flex items-center justify-between px-4 py-1.5
      text-gray-800 dark:text-gray-200
      hover:bg-gray-50 dark:hover:bg-gray-800
      transition dark:bg-white/5"
  >
    <div className="flex items-center gap-3">
      <Icon size={18} className="dark:text-gray-300" />
      <span>{label}</span>
    </div>
    <ChevronRight size={18} className="text-gray-400 dark:text-gray-500" />
  </Link>
);

export default function OldHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [investOpen, setInvestOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [showAll, setShowAll] = useState(false)
  // QA 4.6 — the account menu was hover-only CSS (`group-hover`), so the avatar button did
  // nothing at all on click. With DevTools open the pointer has to leave the page to reach
  // the panel, which closes the menu, and in device-emulation mode the browser dispatches
  // touch events where :hover never applies — either way the menu was unreachable and the
  // test could not be run. Hover still works; this just gives it a real click toggle.
  const [acctOpen, setAcctOpen] = useState(false);

  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);
  const location = useLocation();
  const navigate = useNavigate()
  // SRS FR 6.1 — the bell's dot used to be permanent decoration; this is the real count.
  const unreadCount = useUnreadNotifications(Boolean(token));
  // The account chosen in the dropdown, waiting for re-authentication.
  const [pendingAccount, setPendingAccount] = useState(null);

  // Client report p.44 — the top menu stays sticky and fixed while scrolling (it used to hide
  // on scroll-down).



  // ✅ Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
    setAcctOpen(false);
  }, [location.pathname]);

  // ✅ Keep Redux in sync if localStorage token removed manually
  useEffect(() => {
    const checkToken = () => {
      const storedToken = localStorage.getItem("token");
      if (!storedToken && token) {
        dispatch({ type: "auth/logout" });
      }
    };

    checkToken();
    window.addEventListener("storage", checkToken);
    return () => window.removeEventListener("storage", checkToken);
  }, [token, dispatch]);

  // const handleLogout = () => {
  //   localStorage.clear();
  //   dispatch(logout());
  //   navigate("/"); // redirect to home
  //   // window.location.reload()
  // };

  const handleLogout = () => {
  localStorage.removeItem("currentAccount");
  clearPushToken();
  dispatch(logout());
  navigate("/login");
};

  const handleSetting = () => {
    navigate("/profile")
  }

//! For switch account
  // SRS "Switch Accounts" step 3 — the system asks for re-authentication first. Picking an
  // account now opens the confirm modal; only its callback performs the switch.
  const handleSwitch = (acc) => setPendingAccount(acc);

  const completeSwitch = (acc) => {
  setPendingAccount(null);
  localStorage.setItem("currentAccount", JSON.stringify(acc));

  dispatch(login(acc.token));

  // socket?.disconnect();

  // socket = io(BASE_URL, {
  //   auth: { token: acc.token }
  // });


  window.location.reload(); // for now (later remove)
};

  // ---------------- Mobile Menu States ----------------

// Mutual Fund dropdown
const [mfOpen, setMfOpen] = useState(false);

// Stocks dropdown
const [stocksOpen, setStocksOpen] = useState(false);

// Wealth & Protect dropdown
const [wpOpen, setWpOpen] = useState(false);

// Markets & Insights dropdown
const [marketsOpen, setMarketsOpen] = useState(false);

// Calculators dropdown
// const [calcOpen, setCalcOpen] = useState(false);

// // Invest In (your older section)
// const [investOpen, setInvestOpen] = useState(false);

// // Mobile Search
// const [isSearchOpen, setIsSearchOpen] = useState(false);
const accounts = JSON.parse(localStorage.getItem("accounts")) || []
const visibleAcounts = showAll ? accounts : accounts.slice(0,2)
// const visibleAcounts = []
const current = JSON.parse(localStorage.getItem("currentAccount"))
const userName = current?.name
const email = current?.email
const investor = useSelector((s) => s.investorData?.data)
const ucc = investor?.kyc?.ucc_code
const kycVerified = isKycVerified(investor?.kyc?.kyc_status) || isKycVerified(investor?.kyc_status)

  return (
    <>
     {/* translate-y-0 is load-bearing: a translated nav is the containing block for the mega
         menus' `fixed top-full`, which puts them just under the nav. Without it they open
         below the viewport (9f3d009 dropped it with the scroll-hide classes). */}
     <nav
  className={`w-full bg-[var(--app-bg)]
  border-b border-[var(--border-color)]
  fixed top-0 left-0 z-[55] translate-y-0`}
>
  {/* ⭐ Always on top of everything */}
  <MutualFundCarousel />

  <div className="flex justify-between items-center px-4 md:px-8 py-1">
    {/* Logo */}
    <div className="flex items-center space-x-2">
      <Link to="/" className="mb-1">
        <BrandLogo className="w-28 md:w-32 h-auto" alt="Wealthcrop Logo" />
      </Link>
    </div>

    {/* Desktop Navigation — QA I11, in the client's order: Mutual Funds, Stocks & ETFs,
        Wealth & Protect, Markets & Insights; the account sits on the right. */}
    <div className="hidden md:flex items-center relative">
      <MutualFundsMenu token={token} />
      <StocksMenu token={token} />
      <WealthProtectMenu token={token} />
      <MoreMenu token={token} />
    </div>

    {/* Search (Desktop) */}
    <div className="hidden md:flex flex-1 mx-8 max-w-md relative">
      {/* ponytail: ye box sirf popup ka trigger hai — readOnly is liye ke pehle log isme
          type karte the aur popup (jo login ke peeche band tha) kabhi khulta hi nahi tha.
          Stock aur fund search dono bina token ke chalti hain, aur dono result pages public
          routes hain, so gate ki koi wajah nahi thi. */}
      <input
        type="text"
        readOnly
        placeholder="Search for mutual funds, stocks..."
        onFocus={() => setIsSearchOpen(true)}
        onClick={() => setIsSearchOpen(true)}
        className="
          w-full border border-[var(--border-color)]
          bg-[var(--glass-bg)]
          rounded-full pl-10 pr-4 py-1.5 text-[13px]
          focus:outline-none
          text-[var(--text-primary)]
          placeholder-[var(--text-secondary)]
          cursor-pointer
        "
      />
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="w-5 h-5 absolute left-3 top-2.5 text-gray-400 pointer-events-none"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"
        />
      </svg>
    </div>

    {/* Right Side */}
    <div className="hidden md:flex items-center space-x-5">
      {token ? (
        <>
          <Link to="/notifications" className="text-[var(--text-primary)] hover:text-[var(--accent)] transition relative">
            <HiBell className="text-2xl" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 flex items-center justify-center bg-red-600 text-white text-[10px] font-bold rounded-full">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAcctOpen((open) => !open)}
              aria-expanded={acctOpen}
              aria-label="Account menu"
              className="text-[var(--text-primary)] hover:text-[var(--accent)] transition cursor-pointer mt-1.5"
            >
              <User className="text-3xl" />
            </button>

            {/* Client report N8 — the account menu is the mock-up's sidebar drawer: a right-hand
                panel under the sticky header, opened by the avatar (click, not hover), with the
                profile on top and the links grouped under the mock-up's headings. */}
            {acctOpen && (
              <>
                <div className="fixed left-0 right-0 top-full h-screen bg-black/30" onClick={() => setAcctOpen(false)} />
                <aside
                  role="dialog"
                  aria-label="Account"
                  className="fixed right-0 top-full w-80 max-h-[calc(100vh-6rem)] flex flex-col overflow-hidden
                             bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200
                             shadow-xl border-l border-gray-100 dark:border-gray-700 z-50"
                >
  {/* Header */}
  <div
    className="flex items-start justify-between gap-3 px-4 py-3
               border-b border-gray-100 dark:border-gray-700"
  >
    <div className="w-10 h-10 shrink-0 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold">
      {(userName || "?").charAt(0)}
    </div>
    <div className="flex-1 min-w-0">
      <h3 className="font-semibold text-gray-900 dark:text-gray-100 truncate">
        {userName}
      </h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
        {email}
      </p>
      {/* Only what the server has told us: no badge until KYC is verified, no UCC until one exists. */}
      {(kycVerified || ucc) && (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {kycVerified && <span className="font-semibold text-emerald-600 dark:text-emerald-400">KYC Verified</span>}
          {kycVerified && ucc && " · "}
          {ucc && `UCC: ${ucc}`}
        </p>
      )}
    </div>
    <Settings
      onClick={handleSetting}
      size={18}
      aria-label="Profile settings"
      className="text-gray-500 dark:text-gray-400 mt-1 cursor-pointer shrink-0"
    />
    <button type="button" onClick={() => setAcctOpen(false)} aria-label="Close" className="text-gray-500 dark:text-gray-400 shrink-0">
      <HiX size={18} />
    </button>
  </div>

  {/* Switch Accounts */}
   {
    visibleAcounts?.length > 0 && (
        <div className="border-b border-gray-100 dark:border-gray-700">
  <p className="px-4 py-2 text-xs text-gray-500">Switch Account</p>

<div className="max-h-26 overflow-y-auto">

 
  {visibleAcounts.map((acc) => (
    <div
      key={acc.userId}
      onClick={() => handleSwitch(acc)}
      className={`flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-gray-800 ${
        current?.userId === acc.userId ? "bg-blue-50 dark:bg-blue-900/20" : ""
      }`}
    >
      <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center">
        {acc.name.charAt(0)}
      </div>

      <div>
        <p className="text-sm font-medium">{acc.name}</p>
        <p className="text-xs text-gray-500">{acc.email}</p>
      </div>
    </div>
  ))}
</div>
  {
    accounts.length > 2 && (
      <div onClick={() => setShowAll(!showAll)} className="px-4 py-2 text-blue-600 cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 dark:bg-white/10 dark:hover:bg[var(--gray-800)] text-xs font-semibold flex items-center gap-1">
        {showAll ? "Show less ↑" : "Show more ↓"}
      </div>
    )
  }

 
</div>
    )
  }
   {/* Add Account */}
  <div
    onClick={() => navigate("/login")}
    className="px-4 py-2 text-blue-600 cursor-pointer hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-gray-800 text-sm"
  >
    + Add Account
  </div>


  {/* Links — the only part that scrolls, so Log out below stays on screen.
      Adding Calculators, Learning Centre and Community made this list long enough to push
      the footer past the bottom of the viewport, and the whole menu had no height cap, so
      there was nothing to scroll and Log out simply could not be reached.
      Everything in ACCOUNT_LINKS is reachable ONLY from here once you are signed in: the
      Stocks and Markets hover panels are guest-only (N16). */}
  <div className="py-2 space-y-1 flex-1 min-h-0 overflow-y-auto">
    {/* Client 2026-12-08: headings collapse, click to open, so the drawer fits without scrolling.
        ponytail: native <details>; `name` makes it one-open-at-a-time where supported, the
        overflow-y-auto above is only the fallback for short screens. */}
    {DRAWER_GROUPS.map((g, i) => (
      <details key={g} name="drawer-groups" className="group/sec">
        <summary className={DRAWER_HEADING}>
          {g}
          <ChevronDown size={16} className="transition-transform group-open/sec:rotate-180" />
        </summary>
        {i === 0 && drawerRow({ to: "/user/order/mutual-funds", label: "All Orders", Icon: FileText })}
        {ACCOUNT_LINKS.map((l) => l.group === g && drawerRow(l))}
        {i === DRAWER_GROUPS.length - 1 && drawerRow({ to: "/support", label: "24 × 7 Customer Support", Icon: Headphones })}
      </details>
    ))}

    {/* The mock-up's "Partner Demat Gateway": trade on Kotak Neo if the PAN is mapped, else open an account. */}
    <details name="drawer-groups" className="group/sec">
      <summary className={DRAWER_HEADING}>
        Partner Demat Gateway
        <ChevronDown size={16} className="transition-transform group-open/sec:rotate-180" />
      </summary>
      <div className="px-4 pb-2"><KotakNeoButton /></div>
    </details>
  </div>

  <p className="shrink-0 px-4 py-2 text-[11px] text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700">
    {MF_RISK_LINE}
  </p>

  {/* Footer — shrink-0 so Log out is never the thing that gets squeezed out. */}
  <div
    className="shrink-0 flex items-center justify-between px-4 py-3
               border-t border-gray-100 dark:border-gray-700"
  >
    <button
      onClick={handleLogout}
      className="
        flex items-center gap-2 
        text-gray-700 dark:text-gray-300 
        cursor-pointer hover:text-[var(--accent)] 
        font-medium border-b border-dashed"
    >
      <LogOut size={18} />
      <span>Log out</span>
    </button>

    <ThemeToggle />
  </div>
                </aside>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <Link
            to="/login"
            className="bg-blue-900 text-white rounded-full px-4 py-1.5 text-[13px] font-semibold hover:bg-blue-800 transition"
          >
            Login / Signup
          </Link>
          <ThemeToggle />
        </>
      )}
    </div>

    {/* Mobile Menu Toggle. QA 8.2 — the theme toggle above sits in a `hidden md:flex` row,
        so below 768px (and in the Android app) a signed-out visitor had no way to switch. */}
    <div className="md:hidden flex items-center gap-3">
      <ThemeToggle />
      <button
        className="text-[var(--text-primary)] text-2xl"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <HiX /> : <HiMenu />}
      </button>
    </div>
  </div>

 {/* Mobile Dropdown */}
<div
  className={`md:hidden space-y-3
  bg-[var(--app-bg)]
  border-t border-[var(--border-color)]
  px-4 py-3 transition-all duration-300 ease-in-out ${
    menuOpen ? "max-h-screen opacity-100" : "max-h-0 opacity-0 overflow-hidden"
  }`}
>
  {/* ---------------- MUTUAL FUND (mobile dropdown) ---------------- */}
  <div>
    <button
      onClick={() => setMfOpen(!mfOpen)}
      className="w-full flex justify-between items-center
      text-[var(--text-primary)]
      font-medium"
    >
      <span>Mutual Funds</span>
      <span>{mfOpen ? "▴" : "▾"}</span>
    </button>

    {mfOpen && (
      <div className="pl-4 pt-2 space-y-2 text-sm">
        <Link to="/user/mutual_fund" className="block text-[var(--text-secondary)]">
          Explore Funds
        </Link>
        <Link to="/sip-investment" className="block text-[var(--text-secondary)]">
          SIP Investment
        </Link>
        <Link to="/goals" className="block text-[var(--text-secondary)]">
          Goal Based Investing
        </Link>
        <Link to="/nfo" className="block text-[var(--text-secondary)]">
          NFO — New Fund Offers
        </Link>
        <Link to="/baskets" className="block text-[var(--text-secondary)]">
          Curated Scheme Baskets
        </Link>
        <Link to="/track" className="block text-[var(--text-secondary)]">
          CAS Upload &amp; Portfolio Health-Check
        </Link>
      </div>
    )}
  </div>

  {/* ---------------- STOCKS (mobile dropdown) ---------------- */}
  <div>
    <button
      onClick={() => setStocksOpen(!stocksOpen)}
      className="w-full flex justify-between items-center
      text-[var(--text-primary)]
      font-medium"
    >
      <span>Stocks &amp; ETFs</span>
      <span>{stocksOpen ? "▴" : "▾"}</span>
    </button>

    {stocksOpen && (
      <div className="pl-4 pt-2 space-y-2 text-sm">
        <Link to="/user/stocks" className="block text-[var(--text-secondary)]">
          Stock Dashboard
        </Link>
        <Link to="/ipo" className="block text-[var(--text-secondary)]">
          IPO
        </Link>
      </div>
    )}
  </div>

  {/* ---------------- WEALTH & PROTECT (mobile dropdown) ---------------- */}
  <div>
    <button
      onClick={() => setWpOpen(!wpOpen)}
      className="w-full flex justify-between items-center
      text-[var(--text-primary)]
      font-medium"
    >
      <span>Wealth &amp; Protect</span>
      <span>{wpOpen ? "▴" : "▾"}</span>
    </button>

    {wpOpen && (
      <div className="pl-4 pt-2 space-y-2 text-sm">
        {WEALTH_PROTECT.map((col) => (
          <Link key={col.id} to={`/wealth-protect#${col.id}`} className="block text-[var(--text-secondary)]">
            {col.title}
          </Link>
        ))}
      </div>
    )}
  </div>

  {/* ---------------- MARKETS & INSIGHTS (mobile dropdown) ---------------- */}
  <div>
    <button
      onClick={() => setMarketsOpen(!marketsOpen)}
      className="w-full flex justify-between items-center
      text-[var(--text-primary)]
      font-medium"
    >
      <span>Markets &amp; Insights</span>
      <span>{marketsOpen ? "▴" : "▾"}</span>
    </button>

    {marketsOpen && (
      <div className="pl-4 pt-2 space-y-2 text-sm">
        <Link to="/market-news" className="block text-[var(--text-secondary)]">
          Market News
        </Link>
        <Link to="/learning-centre" className="block text-[var(--text-secondary)]">
          Learning Centre
        </Link>
        <Link to="/community" className="block text-[var(--text-secondary)]">
          Community
        </Link>
      </div>
    )}
  </div>

  {/* ---------------- CALCULATORS ---------------- */}
  <div className="mt-4">
    <button
      onClick={() => setCalcOpen(!calcOpen)}
      className="w-full flex justify-between items-center
      text-[var(--text-primary)]
      font-medium"
    >
      <span>Calculators</span>
      <span>{calcOpen ? "▴" : "▾"}</span>
    </button>

    {calcOpen && (
      <div className="pl-4 pt-2 space-y-2 text-sm">
        <Link to="/calculator/sip-calculator" className="block text-[var(--text-secondary)]">
          Mutual Fund Calculator
        </Link>
        <Link to="/calculator/fd-calculator" className="block text-[var(--text-secondary)]">
          FD Calculator
        </Link>
        <Link to="/calculator/retirement-calculator" className="block text-[var(--text-secondary)]">
          Retirement Calculator
        </Link>
      </div>
    )}
  </div>

  {/* ---------------- Static Links ---------------- */}
  <Link to="/blogs" className="block text-[var(--text-primary)] font-medium">
    Blog
  </Link>
  <Link to="/support" className="block text-[var(--text-primary)] font-medium">
    Help
  </Link>

  {/* ---------------- AUTH SECTION ---------------- */}
  {token ? (
    <div className="flex items-center justify-center gap-5 mt-5
    text-[var(--text-primary)]">
      <HiBell className="text-2xl" />
      <Link to="/profile">
        <HiUserCircle className="text-3xl" />
      </Link>
    </div>
  ) : (
    <Link
      to="/login"
      className="block text-center bg-blue-900 hover:bg-blue-800
      text-white rounded-full px-5 py-2 text-sm font-medium mt-4"
    >
      Login / Signup
    </Link>
  )}

  {/* Mobile Search (PRESERVED) */}
  <div className="mt-3">
    <input
      type="text"
      readOnly
      placeholder="Search..."
      onFocus={() => setIsSearchOpen(true)}
      onClick={() => setIsSearchOpen(true)}
      className="
        w-full border border-gray-200 dark:border-white/10
        bg-white dark:bg-white/5
        rounded-full px-4 py-2 text-sm
        focus:outline-none focus:ring-1 focus:ring-blue-700
        text-[var(--text-primary)]
        placeholder-gray-400 dark:placeholder-gray-500
      "
    />
  </div>
</div>

</nav>


      {/*  Global Search Popup */}
      {isSearchOpen && <SearchPopup onClose={() => setIsSearchOpen(false)} />}

      {/* SRS "Switch Accounts" — re-authentication before the account changes. */}
      {pendingAccount && (
        <SwitchAccountModal
          account={pendingAccount}
          onCancel={() => setPendingAccount(null)}
          onConfirmed={completeSwitch}
        />
      )}
    </>
  );
}
