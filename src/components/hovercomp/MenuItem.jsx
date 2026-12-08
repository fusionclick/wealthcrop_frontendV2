import { ArrowRight } from "lucide-react";

/**
 * One row in a header mega-menu: icon, title, one-line description.
 *
 * This was defined four times — byte-identical copies in StocksMenu, FOMenu,
 * MutualFundsMenu and MoreMenu — so a styling change had to be made four times or the
 * menus drifted apart.
 */
export default function MenuItem({ icon: Icon, title, desc, onClick }) {
  return (
    <div
      onClick={onClick}
      className="group/item flex gap-3 p-2 -mx-2 rounded-lg cursor-pointer transition-colors hover:bg-slate-50 dark:bg-transparent dark:hover:bg-white/5"
    >
      <span className="mt-0.5 h-8 w-8 shrink-0 grid place-items-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-100 transition-colors group-hover/item:bg-blue-600 group-hover/item:text-white group-hover/item:ring-blue-600 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20">
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <p className="font-medium leading-snug text-blue-950 group-hover/item:text-blue-700 dark:text-gray-100 dark:group-hover/item:text-blue-300">{title}</p>
        <p className="text-xs leading-snug text-slate-500 dark:text-gray-400 line-clamp-2">{desc}</p>
      </div>
    </div>
  );
}

// The full-width panel every header mega menu drops. The height cap is only a fallback for
// short laptop screens; at a normal height the panel fits without a scrollbar.
export const MENU_PANEL =
  "fixed left-0 right-0 top-full z-50 max-h-[calc(100vh-4rem)] overflow-y-auto bg-white dark:bg-gray-900 shadow-xl shadow-slate-900/5 dark:shadow-black/40 border-t border-gray-200 dark:border-white/10";

// The left card of each mega menu: an icon tile in place of the old illustrations, so all
// four menus open with the same shape.
export function MenuIntro({ icon: Icon, title, text, cta, onClick }) {
  return (
    <div className="self-start rounded-2xl p-5 bg-gradient-to-br from-blue-50 to-white ring-1 ring-blue-100 dark:from-white/5 dark:to-transparent dark:ring-white/10">
      <span className="h-11 w-11 grid place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 text-white shadow-md shadow-blue-600/25">
        <Icon size={22} />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-blue-950 dark:text-gray-100">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-gray-400">{text}</p>
      <button
        type="button"
        onClick={onClick}
        className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
      >
        {cta} <ArrowRight size={14} />
      </button>
    </div>
  );
}

// Client report N9 — the one-line regulatory note at the foot of each mega menu.
export const MF_RISK_LINE = "Mutual fund investments are subject to market risks, read all scheme related documents carefully.";

export function MenuDisclaimer({ children }) {
  return (
    <p className="mt-4 pt-3 border-t border-gray-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-gray-400">
      {children}
    </p>
  );
}
