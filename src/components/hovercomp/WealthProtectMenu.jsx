import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Landmark, PiggyBank, ShieldCheck, Wallet } from "lucide-react";

import MenuItem from "./MenuItem";
import { MenuDisclaimer } from "./MenuItem";
import { WEALTH_PROTECT, wealthProtectPath } from "../../utils/wealthProtect";

// QA I11 — the third top-level menu, between Stocks & ETFs and Markets & Insights. Columns and
// items come from utils/wealthProtect.js, shared with the /wealth-protect landing page.
const ICONS = { "fixed-income": Landmark, retirement: PiggyBank, insurance: ShieldCheck, credit: Wallet };

const WealthProtectMenu = ({ token }) => {
  const [openMenu, setOpenMenu] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setOpenMenu(false);
  }, [location.pathname]);

  return (
    <div
      className="relative group"
      onMouseEnter={() => setOpenMenu(true)}
      onMouseLeave={() => setOpenMenu(false)}
    >
      <button
        onClick={() => navigate("/wealth-protect")}
        className={`h-16 px-4 font-semibold cursor-pointer transition ${
          location.pathname === "/wealth-protect"
            ? "text-blue-600 dark:text-blue-400"
            : "text-blue-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
        }`}
      >
        Wealth &amp; Protect
      </button>

      {/* QA I69 — signed in, the public "coming soon" panel stays shut; the button still opens the page. */}
      {openMenu && !token && (
        <div className="fixed left-0 right-0 top-full z-50 bg-white dark:bg-gray-900 shadow-md dark:shadow-white/5 border-t border-gray-200 dark:border-white/10">
          <div className="max-w-[1280px] mx-auto px-10 py-8">
            <div className="grid grid-cols-[280px_1fr] gap-10">
              <div className="pr-8 border-r border-slate-300 dark:border-white/10">
                <h2 className="text-xl font-semibold text-blue-950 dark:text-gray-100 mb-2">Wealth &amp; Protect</h2>
                <p className="text-sm leading-relaxed mb-4 text-slate-600 dark:text-gray-400">
                  Expand your financial strategy beyond equities with fixed income deposits, tax-saving
                  retirement plans, insurance cover and liquidity solutions. Coming soon.
                </p>
                <button
                  onClick={() => navigate("/wealth-protect")}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-gray-200 dark:bg-white/10 text-blue-900 dark:text-gray-200 text-sm font-medium hover:bg-gray-300 dark:hover:bg-white/15"
                >
                  Explore All <ArrowRight size={14} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-6 text-sm">
                {WEALTH_PROTECT.map((col) => (
                  <div key={col.id} className="space-y-3">
                    <div>
                      <h3 className="font-semibold text-blue-950 dark:text-gray-100">{col.title}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-gray-400">{col.subtitle}</p>
                    </div>
                    {col.items.map((item) => (
                      <MenuItem
                        key={item.title}
                        icon={ICONS[col.id]}
                        title={item.title}
                        desc={item.desc}
                        onClick={() => navigate(wealthProtectPath(item))}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <MenuDisclaimer>
              Partner products are offered and serviced by their issuers, on their terms. Insurance is the subject matter of solicitation.
            </MenuDisclaimer>
          </div>
        </div>
      )}
    </div>
  );
};

export default WealthProtectMenu;
