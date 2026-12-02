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
} from "lucide-react";
import stockMenu from "../../assets/menu/stockMenu.svg";

import MenuItem from "./MenuItem";
import { useGatedNavigate } from "./GatedTeaser";

// QA I11 — "Stocks & ETFs", second after Mutual Funds, with the column headings of the
// client's stocks-etfs-mega-menu mock-up. Only items with a page in the app are listed: the
// mock-up's Kotak Neo gateway, eCAS equity sync and Equity + MF overlap are not built.
//
// One panel for everyone; signed out, a /user/* item opens the "Login to Access" teaser
// (QA I71, GatedTeaser) instead of a silent bounce to the login screen.
const StocksMenu = () => {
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
      {openMenu && (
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
          </div>
        </div>
      )}
      {teaser}
    </div>
  );
};


export default StocksMenu;
