import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ArrowRight,
  TrendingUp,
  Layers,
  CandlestickChart,
  Download,
  Activity,
  Percent,
  PieChart,
} from "lucide-react";
import stockMenu from "../../assets/menu/stockMenu.svg";

import MenuItem from "./MenuItem";
import { MenuDisclaimer } from "./MenuItem";
import { useGatedNavigate } from "./GatedTeaser";
import KotakNeoButton from "../KotakNeoButton";

// QA I11 — "Stocks & ETFs", second after Mutual Funds, with the column headings of the
// client's stocks-etfs-mega-menu mock-up. Only items with a page in the app are listed. The
// mock-up's "Equity + MF Overlap View" is the CAS health-check's stock overlap (QA I24, H14):
// which stocks the investor's funds share. ponytail: funds only — direct equity joins it once
// demat holdings are imported. The mock-up's "eCAS Equity Portfolio Sync" is not listed: /track
// imports the mutual-fund CAS, not an NSDL/CDSL demat eCAS, and no demat parser exists. The
// Kotak Neo gateway is the shared KotakNeoButton (client report N12).
//
// Signed out, a /user/* item opens the "Login to Access" teaser (QA I71, GatedTeaser) instead
// of a silent bounce to the login screen. Signed in, the panel stays shut (client report N16):
// the label opens the stocks section and every sub-page is in the account drawer.
const StocksMenu = ({ token }) => {
  const [openMenu, setOpenMenu] = useState(false);
  const { go: navigate, teaser } = useGatedNavigate();
  const location = useLocation();

  useEffect(() => {
    setOpenMenu(false);
  }, [location.pathname]);

  const isActive =
    location.pathname.startsWith("/user/stocks");

  return (
    <div
      className="relative group"
      onMouseEnter={() => setOpenMenu(true)}
      onMouseLeave={() => setOpenMenu(false)}
    >
      {/* NAV ITEM */}
      <button
        onClick={() => navigate("/user/stocks/explore")}
        className={`
          h-16 px-4 font-semibold cursor-pointer transition
          ${
            isActive
              ? "text-blue-600 dark:text-blue-400"
              : "text-blue-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
          }
        `}
      >
        Stocks &amp; ETFs
      </button>

      {/* MEGA MENU */}
      {openMenu && !token && (
        <div
          className="
            fixed left-0 right-0 top-full z-50
            bg-white dark:bg-gray-900
            shadow-md dark:shadow-white/5
            border-t border-gray-200 dark:border-white/10
          "
        >
          <div className="max-w-[1280px] mx-auto px-10 py-8">
            <div className="grid grid-cols-[320px_1fr] gap-12">

              {/* ========= LEFT INFO PANEL ========= */}
              <div className="pr-8 border-r border-slate-300 dark:border-white/10">
                <div className="w-58 h-28 mb-4 rounded-xl flex items-center justify-center overflow-hidden">
                  <img
                    src={stockMenu}
                    alt="Stock menu"
                    className="w-full h-full object-contain"
                  />
                </div>

                <h2 className="text-xl font-semibold text-blue-950 dark:text-gray-100 mb-2">
                  Stocks &amp; ETFs
                </h2>

                <p className="text-sm leading-relaxed mb-4 text-slate-600 dark:text-gray-400">
                  Prices, charts and watchlists for stocks, ETFs and IPOs.
                </p>

                <button
                  onClick={() => navigate("/user/stocks")}
                  className="
                    inline-flex items-center gap-1 mt-2
                    px-4 py-1.5 rounded-full
                    bg-gray-200 dark:bg-white/10
                    text-blue-900 dark:text-gray-200
                    text-sm font-medium
                    hover:bg-gray-300 dark:hover:bg-white/15
                  "
                >
                  Explore Stocks <ArrowRight size={14} />
                </button>
              </div>

              {/* ========= RIGHT MENU GRID ========= */}
              <div className="grid grid-cols-3 gap-10 text-sm">

                {/* Markets & Discovery */}
                <div className="space-y-4 pr-8 border-r border-slate-300 dark:border-white/10">
                  <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                    Markets &amp; Discovery
                  </h3>

                  <MenuItem
                    icon={Layers}
                    title="Stock & ETF Explorer"
                    desc="Explore stocks and exchange-traded funds."
                    onClick={() => navigate("/user/stocks/explore")}
                  />

                  <MenuItem
                    icon={CandlestickChart}
                    title="IPO Watch"
                    desc="Upcoming and open IPOs."
                    onClick={() => navigate("/ipo")}
                  />

                  <MenuItem
                    icon={TrendingUp}
                    title="Live Market Watchlist"
                    desc="Track stocks live."
                    onClick={() => navigate("/user/stocks/watchlist")}
                  />
                </div>

                {/* Analytics */}
                <div className="space-y-4 pr-8 border-r border-slate-300 dark:border-white/10">
                  <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                    Analytics
                  </h3>

                  <MenuItem
                    icon={Activity}
                    title="Interactive Technical Charts"
                    desc="Price charts, moving averages and volume."
                    onClick={() => navigate("/terminal")}
                  />

                  <MenuItem
                    icon={PieChart}
                    title="Stock Overlap View"
                    desc="Stocks your funds hold in common — concentration check."
                    onClick={() => navigate("/user/mutual_fund/external?overlap=1")}
                  />
                </div>

                {/* Demat & Investor Tools */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                    Demat &amp; Investor Tools
                  </h3>

                  <MenuItem
                    icon={Layers}
                    title="Open Demat Account"
                    desc="Open a broker account."
                    onClick={() => navigate("/demat-account")}
                  />

                  <MenuItem
                    icon={Download}
                    title="Capital Gains & Tax Summary"
                    desc="Statements, P&L and capital gains."
                    onClick={() => navigate("/reports")}
                  />

                  <MenuItem
                    icon={Percent}
                    title="CAGR Calculator"
                    desc="Estimate long-term compounding."
                    onClick={() => navigate("/calculator/cagr-calculator")}
                  />
                </div>
              </div>
            </div>
            {/* Client report N12 — the Authorised Person strip, "Equity & Markets" in the client's
                words. ponytail: INZ000200137 is Kotak Securities' own SEBI registration, quoted
                from the client's brief; move it to /disclaimers if it ever needs to vary. */}
            <div className="mt-6 flex items-center gap-4 rounded-lg px-4 py-3 bg-emerald-50 dark:bg-emerald-500/10">
              <div className="text-sm">
                <p className="font-semibold text-blue-950 dark:text-gray-100">Equity &amp; Markets via Kotak Neo</p>
                <p className="text-xs text-slate-600 dark:text-gray-400">
                  Authorised Person of Kotak Securities Ltd. | SEBI Reg. INZ000200137
                </p>
              </div>
              <KotakNeoButton className="ml-auto shrink-0" />
            </div>
            <MenuDisclaimer>
              Investments in the securities market are subject to market risks. Equity orders are placed and executed by
              our broker partner, Kotak Securities Ltd., not by Wealthcrop.
            </MenuDisclaimer>
          </div>
        </div>
      )}
      {teaser}
    </div>
  );
};


export default StocksMenu;
