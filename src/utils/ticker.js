// QA I5 / I7 — the market ticker (carousel/MutualFundCarousel.jsx).
//
// I5: indices only, and only the client's ten. Keys are the names /market/indices can send:
// NseMarketService relabels "NIFTY 50" → "NIFTY" and "NIFTY BANK" → "BANKNIFTY", and the raw
// NSE names are listed too so an index the backend adds later shows up without a code change.
// Anything not in this map (stocks, funds, FINNIFTY, NIFTY100…) never reaches the strip.
const TICKER_INDICES = {
  NIFTY: "Nifty 50",
  "NIFTY 50": "Nifty 50",
  SENSEX: "Sensex",
  BANKNIFTY: "Nifty Bank",
  "NIFTY BANK": "Nifty Bank",
  "NIFTY NEXT 50": "Nifty Next 50",
  "NIFTY MIDCAP 150": "Nifty Midcap 150",
  "NIFTY SMALLCAP 250": "Nifty Smallcap 250",
  "NIFTY 500": "Nifty 500",
  "NIFTY IT": "Nifty IT",
  "NIFTY PHARMA": "Nifty Pharma",
  "NIFTY AUTO": "Nifty Auto",
};
export const TICKER_LABELS = [...new Set(Object.values(TICKER_INDICES))];

export const tickerItems = (rows) =>
  (Array.isArray(rows) ? rows : [])
    .filter((r) => TICKER_INDICES[r?.name])
    .map((r) => ({
      key: r.name,
      label: TICKER_INDICES[r.name],
      value: r.value,
      change: Number(r.pChange ?? 0),
      href: `/indices/${r.name}`,
    }))
    .sort((a, b) => TICKER_LABELS.indexOf(a.label) - TICKER_LABELS.indexOf(b.label));

// I7: the public home page and the signed-in home (Login lands on /user/mutual_fund, which
// redirects to its explore tab). Every other route — fund pages, invest/SIP/redeem flows,
// orders, profile — has no ticker.
const TICKER_ROUTES = ["/", "/user/mutual_fund", "/user/mutual_fund/explore"];
export const showsTicker = (pathname = "") => TICKER_ROUTES.includes(pathname.replace(/\/+$/, "") || "/");
