import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Newspaper,
  HelpCircle,
  Calculator,
  MessagesSquare,
  Bot,
  ShieldCheck,
  FileText,
  Video,
  ClipboardList,
  Gift,
  Globe,
} from "lucide-react";
import { useLocation } from "react-router-dom";

import MenuItem from "./MenuItem";
import { MenuDisclaimer, MenuIntro, MENU_PANEL } from "./MenuItem";
import { useGatedNavigate } from "./GatedTeaser";
const MoreMenu = ({ token }) => {
  const [openMenu, setOpenMenu] = useState(false);
  const { go: navigate, teaser } = useGatedNavigate();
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
      {/* NAV ITEM — "Markets & Insights", the fourth top-level menu, for everyone. QA I11: the
          label appears once (the panel no longer repeats it as a column heading), the columns
          are the client's pre-login-markets-insights-menu mock-up, and FDs, NPS, loans and
          insurance live under Wealth & Protect instead. Only items with a page are listed.
          Client report N16 — signed in, the panel stays shut and the label opens Market News;
          the other pages are in the account drawer. */}
      <button onClick={() => token && navigate("/market-news")} className="h-16 px-4 font-semibold cursor-pointer
                         text-blue-900 dark:text-white
                         hover:text-blue-600 dark:hover:text-blue-400">
        Markets &amp; Insights
      </button>

      {/* MEGA MENU */}
      {openMenu && !token && (
        <div className={MENU_PANEL}>
          <div className="max-w-[1280px] mx-auto px-10 py-6">

            {/* ================= ONE ROW LAYOUT ================= */}
            <div className="grid grid-cols-[260px_1fr] gap-10">

              <MenuIntro
                icon={Globe}
                title="Markets & Insights"
                text="Market news, analysis tools, investor education and support in one place."
                cta="Explore All"
                onClick={() => navigate("/calculators")}
              />

              {/* ========= RIGHT MENU GRID ========= */}
              <div className="grid grid-cols-4 gap-6 text-sm">

                {/* Analysis Tools, then Market Pulse below it in the same column */}
                <div className="space-y-3 pr-6 border-r border-slate-300 dark:border-white/10">
                  <div>
                    <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                      Analysis Tools
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-gray-400">Asset Allocation &amp; Tax Analytics</p>
                  </div>

                  <MenuItem
                    icon={Bot}
                    title="Wealthcrop Asset Navigator"
                    desc="Rule-based portfolio rebalancing to maintain optimal risk-adjusted diversification across market cycles."
                    onClick={() => navigate("/advisor")}
                  />

                  <MenuItem
                    icon={Calculator}
                    title="Capital Gains Tax Estimator"
                    desc="Estimate capital gains tax on a sale."
                    onClick={() => navigate("/calculator/ltcg-calculator")}
                  />

                  <div className="pt-2">
                    <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                      Market Pulse
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-gray-400">Updates &amp; Analysis</p>
                  </div>

                  <MenuItem
                    icon={Newspaper}
                    title="Market News"
                    desc="Daily market updates."
                    onClick={() => navigate("/market-news")}
                  />
                </div>

                {/* Academy & Blogs — seven items, two columns wide */}
                <div className="col-span-2 pr-6 border-r border-slate-300 dark:border-white/10">
                  <div className="mb-3">
                    <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                      Academy &amp; Blogs
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-gray-400">Education &amp; Guidance</p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">

                  <MenuItem
                    icon={BookOpen}
                    title="Learning Center"
                    desc="Beginner to advanced."
                    onClick={() => navigate("/learning-centre")}
                  />

                  <MenuItem
                    icon={Newspaper}
                    title="Blog"
                    desc="Insights & articles."
                    onClick={() => navigate("/blogs")}
                  />

                  <MenuItem
                    icon={BookOpen}
                    title="Glossary"
                    desc="Investing terms in plain language."
                    onClick={() => navigate("/glossary")}
                  />

                  <MenuItem
                    icon={Video}
                    title="Webinars"
                    desc="Live sessions and recordings."
                    onClick={() => navigate("/webinars")}
                  />

                  <MenuItem
                    icon={ClipboardList}
                    title="Surveys"
                    desc="Answer a quick question from us."
                    onClick={() => navigate("/surveys")}
                  />

                  <MenuItem
                    icon={Gift}
                    title="Refer a friend"
                    desc="Share your invite link."
                    onClick={() => navigate("/refer")}
                  />

                  <MenuItem
                    icon={FileText}
                    title="SEBI Investor Charter"
                    desc="Your rights and responsibilities as an investor."
                    onClick={() => navigate("/investor-charter")}
                  />
                  </div>
                </div>

                {/* Investor Support */}
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold text-blue-950 dark:text-gray-100">
                      Investor Support
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-gray-400">Help &amp; Redressal</p>
                  </div>

                  <MenuItem
                    icon={ShieldCheck}
                    title="Grievance Redressal"
                    desc="Escalation levels and SEBI SCORES."
                    onClick={() => navigate("/grievance-redressal")}
                  />

                  <MenuItem
                    icon={MessagesSquare}
                    title="Community"
                    desc="Ask our support team, talk to investors."
                    onClick={() => navigate("/community")}
                  />

                  <MenuItem
                    icon={HelpCircle}
                    title="Help & Support"
                    desc="FAQs & guidance."
                    onClick={() => navigate("/support")}
                  />
                </div>
              </div>
            </div>
            {/* ================================================== */}
            <MenuDisclaimer>
              Market updates and articles here are for investor education only and are not investment advice.
            </MenuDisclaimer>
          </div>
        </div>
      )}
      {teaser}
    </div>
  );
};


export default MoreMenu;
