// QA I4 — the one Kotak Neo button on stock screens. A KAP Mapped investor logs in to trade;
// everyone else (unmapped or signed out) is sent to Wealthcrop's co-branded account opening.
// Defaults match Admin -> Settings; the admin values from /platform-settings win.
export const KOTAK_TRADE_URL = "https://trade.kotakneo.com/Login";
export const KOTAK_ACCOUNT_URL = "https://www.kotakneo.com/landing-page/franchisee/open-demat-account-partner-wealthcrop-securities-private-limited-one/";

export function kotakNeoCta(kapMapped, settings = {}) {
  return kapMapped === true
    ? { label: "Trade on Kotak Neo", href: settings.kotak_trade_url || KOTAK_TRADE_URL }
    : { label: "Open Kotak Demat Account", href: settings.kotak_account_url || KOTAK_ACCOUNT_URL };
}
