import { Bot, Target, BarChart3, ShieldCheck, Calculator, BookOpen, MessageSquare, Eye, Rocket, Activity, Newspaper, Video, FileText, PenLine, ClipboardList, Gift, ScrollText } from "lucide-react";

/**
 * The signed-in investor's own sections, in one place.
 *
 * These pages have routes and no entry point of their own. MoreMenu carries the same links
 * but is rendered `{!token && <MoreMenu/>}` (and gated `!token` internally too), so anything
 * living only there vanishes the moment someone logs in. QA filed that as four separate bugs
 * before the pattern was obvious: Advisor/Goals, then Calculators (10.1), then Community
 * (11.1), then Learning Centre.
 *
 * There are TWO signed-in surfaces and both need this list, which is why it is not inlined
 * in either:
 *   - desktop: the account dropdown in OldHeader
 *   - mobile:  the Profile page, because App renders `{(!token || isLg) && <OldHeader/>}`, so
 *              below 1024px a logged-in investor has no header at all — only BottomHeader,
 *              whose Profile tab is the only way in.
 *
 * Add a section here, not to either surface.
 *
 * `group` is the drawer heading (client report N8, sidebar-drawer mock-up); Profile ignores it.
 * Signed in, the Stocks and Markets hover panels stay shut (N16), so their pages live here.
 */
const MF = "Mutual Funds & Portfolio Tools";
const EQUITY = "Equity & Markets";
const LEARN = "Knowledge & Investor Community";
const SUPPORT = "Preferences & 24/7 Support";

export const ACCOUNT_LINKS = [
  // Client 2026-10-09 — the robo-allocation page is "Wealthcrop Asset Navigator".
  // QA I12 — the client's tooltip on the nav item itself, not only on the page heading.
  { to: "/advisor", label: "Wealthcrop Asset Navigator", Icon: Bot, group: MF,
    title: "Rule-based portfolio rebalancing to maintain optimal risk-adjusted diversification across market cycles." },
  { to: "/goals", label: "Goals", Icon: Target, group: MF },
  { to: "/reports", label: "Reports", Icon: BarChart3, group: MF },
  { to: "/user/approvals", label: "Approvals", Icon: ShieldCheck, group: MF },
  { to: "/calculators", label: "Calculators", Icon: Calculator, group: MF },
  { to: "/user/stocks/watchlist", label: "Live Market Watchlist", Icon: Eye, group: EQUITY },
  { to: "/ipo", label: "IPO Watch", Icon: Rocket, group: EQUITY },
  { to: "/terminal", label: "Interactive Technical Charts", Icon: Activity, group: EQUITY },
  { to: "/market-news", label: "Market News", Icon: Newspaper, group: EQUITY },
  { to: "/learning-centre", label: "Learning Centre", Icon: BookOpen, group: LEARN },
  { to: "/webinars", label: "Webinars", Icon: Video, group: LEARN },
  { to: "/glossary", label: "Glossary", Icon: FileText, group: LEARN },
  { to: "/community", label: "Community", Icon: MessageSquare, group: LEARN },
  { to: "/blogs", label: "Blog", Icon: PenLine, group: LEARN },
  { to: "/surveys", label: "Surveys", Icon: ClipboardList, group: LEARN },
  { to: "/refer", label: "Refer a friend", Icon: Gift, group: LEARN },
  { to: "/investor-charter", label: "SEBI Investor Charter", Icon: ScrollText, group: SUPPORT },
];
