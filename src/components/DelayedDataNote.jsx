import { useSelector } from "react-redux";

// Client report p.44 §3 — the public-page data statement, word for word (S11). Guests only: a
// guest's quotes are served from a 15-minute cache (admin_php MarketController::delayedForGuests),
// a signed-in investor's are live, so for them the statement would be false (audit bug 9).
export const DELAYED_DATA_NOTE =
  "Market tickers, stock quotes, and interactive charts are provided on a 15-minute delayed basis for informational and educational purposes only via third-party data vendor feeds.";

export const useIsGuest = () => !useSelector((state) => state.auth?.token);

export default function DelayedDataNote({ className = "" }) {
  if (!useIsGuest()) return null;
  return <p className={`text-[11px] text-slate-500 dark:text-[var(--text-secondary)] ${className}`}>{DELAYED_DATA_NOTE}</p>;
}
