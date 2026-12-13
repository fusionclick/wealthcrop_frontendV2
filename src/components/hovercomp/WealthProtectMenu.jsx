import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Landmark, PiggyBank, ShieldCheck, Umbrella, Wallet } from "lucide-react";

import MenuItem from "./MenuItem";
import { MenuDisclaimer, MenuIntro, MENU_PANEL } from "./MenuItem";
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
        onClick={() => token && navigate("/wealth-protect")}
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
        <div className={MENU_PANEL}>
          <div className="max-w-[1280px] mx-auto px-10 py-6">
            <div className="grid grid-cols-[260px_1fr] gap-10">
              <MenuIntro
                icon={Umbrella}
                title="Wealth & Protect"
                text="Expand your financial strategy beyond equities with fixed income deposits, tax-saving retirement plans, insurance cover and liquidity solutions. Coming soon."
                cta="Explore All"
                onClick={() => navigate("/wealth-protect")}
              />

              <div className="grid grid-cols-4 gap-6 text-sm">
                {WEALTH_PROTECT.map((col) => (
                  <div key={col.id} className="space-y-3 pr-5 border-r border-slate-300 dark:border-white/10 last:border-r-0 last:pr-0">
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
