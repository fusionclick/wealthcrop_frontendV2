import { useRef, useEffect, useState } from "react";
import { Search, ArrowLeft, Bookmark } from "lucide-react";
import { postApi } from "../api/api";
import { searchStocks } from "../api/marketApi";
import { useNavigate } from "react-router-dom";
import { nodeUrl, fundPath, loadMfWatchlist, toggleMfWatchlist } from "../utils/nodeApi";
import { toastSuccess } from "../utils/notifyCustom";
import { titleCase } from "../utils/schemeName";
import { RiskBadge, DIRECT_NOT_OFFERED, isDirectPlan } from "./FundBadges";
import { WEALTH_PROTECT, wealthProtectPath } from "../utils/wealthProtect";

const savedKeysNow = () => new Set(loadMfWatchlist().map((f) => `${f.isin}|${f.code}`));

// Client 2026-10-09 — MF is the default filter, then All and Stocks; under MF sit Growth,
// IDCW-Payout, IDCW-Reinvestment and ETF. Each sub-filter names a catalogue filter
// (master-scheme-list `txn` keys, Audit #11), so the server narrows the whole catalogue, not
// just the 100 rows it returns.
// Client report: "All" removed, order MF - Stocks - Others. "Others" is everything else the
// platform offers, as on Groww/Kuvera: Wealth & Protect is read from the same list its menu
// uses, so a product added there shows up here too.
const TAGS = ["MF", "Stocks", "Others"];
const OTHERS = [
  { title: "IPO Watch", desc: "Upcoming and open IPOs.", to: "/ipo" },
  { title: "New Fund Offers (NFO)", desc: "Mutual fund NFOs open now.", to: "/nfo" },
  { title: "Baskets", desc: "Ready-made fund baskets.", to: "/baskets" },
  ...WEALTH_PROTECT.flatMap((g) => g.items.map((i) => ({ title: i.title, desc: i.desc, to: wealthProtectPath(i) }))),
];
const SUB_TXN = { Growth: "growth", "IDCW-Payout": "idcw_payout", "IDCW-Reinvestment": "idcw_reinvest", ETF: "etf" };
const SUB_TITLE = {
  Growth: "Growth option — gains stay invested",
  "IDCW-Payout": "IDCW payout — distributions paid out",
  "IDCW-Reinvestment": "IDCW reinvestment — distributions bought back as units",
  ETF: "Exchange traded funds and funds of ETFs",
};

export default function SearchPopup({ onClose }) {
  const containerRef = useRef(null);

  const [filterTag, setFilterTag] = useState("MF")
  const [subTag, setSubTag] = useState("")
  const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [stockResults, setStockResults] = useState([]);
    const [loading, setLoading] = useState(false)
    const [savedKeys, setSavedKeys] = useState(savedKeysNow)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  // ponytail: tag argument is liye ke tag badalte hi dobara search chalani hoti hai aur
  // usi render mein `filterTag` abhi purana hota hai.
  const searchAssets = async (text, tag = filterTag, sub = subTag) => {

    setLoading(true)

    setQuery(text);

    if (text.length < 2 || tag === "Others") {
      setResults([]);
      setStockResults([]);
      setLoading(false);
      return;
    }

    const searchStocksNow =
      tag === "Stocks"
        ? searchStocks(text)
            .then((r) => setStockResults(r?.data ?? []))
            .catch(() => setStockResults([]))
        : Promise.resolve().then(() => setStockResults([]));

    if (tag === "Stocks") {
      await searchStocksNow;
      setResults([]);
      setLoading(false);
      return;
    }

    await searchStocksNow;

    const payload = {
      data:{
        txn: (tag === "MF" && SUB_TXN[sub]) || "",
        // Client 2026-10-09 — "always hide the Direct plans, show only Regular": a distributor
        // offers Regular plans only, so search never lists a Direct one.
        plan: "regular",
        count_only: false,
        start: 0,
        length: 100,
        filter_param: {
          scheme_amc_name: "",
          scheme_category: "",
          scheme_sub_category: "",
          investment_mode: "",
          scheme_option: "",
          scheme_plan: "",
          scheme_isin: "",
          settlement_days: "",
          transaction_allowed: "",
        },
        search: {
          value: text,
        },
      }
      };


    const url = nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list");
    try {
      const res = await postApi(url, payload);

      if (res?.status === 200 || res?.status === true || res?.status === "success") {
        setResults(res?.data?.lists || []);
      }
    } catch (error) {
      console.error("Search failed:", error);
      setResults([]);
    } finally{
      setLoading(false)
    }

    // const matches = ASSETS[type]
    //   .filter((a) =>
    //     a.name.toLowerCase().includes(text.toLowerCase())
    //   )
    //   .slice(0, 4); // show max 4 results

    // setResults(matches);
  };

    const navigate = useNavigate()

 const showFundPage = (isin,code) => {
  // const cleanName = fundName.replace(/\s+/g, "");
  onClose();
  // Audit #1 — ISIN in the address bar; the exact BSE code rides in router state.
  navigate(fundPath(isin, code), { state: { code } });
};

  // ponytail: pehle yahan `toggleBookmark` call hota tha jo kahin define hi nahi tha —
  // har bookmark click ReferenceError deta tha. Watchlist ka helper pehle se maujood hai.
  const toggleSaved = (asset) => {
    const isin = asset?.scheme_isin || "";
    const code = asset?.scheme_bse_code || "";
    const nowSaved = toggleMfWatchlist({ isin, code, name: asset?.name || "Fund" });
    setSavedKeys(savedKeysNow());
    toastSuccess(nowSaved ? "Saved to watchlist" : "Removed from watchlist");
  };

  return (
  <div
  className="
    fixed inset-0 flex items-center justify-center
    bg-black/40 z-[99999] animate-fadeInn
  "
>
  <div
    ref={containerRef}
    className="
      bg-white shadow-lg
      w-full h-full
      sm:w-[600px] sm:h-[75vh]
      sm:rounded-2xl
      overflow-hidden
      transition-all duration-300
      sm:animate-slideUp
      flex flex-col
      dark:bg-[var(--card-bg)]
      dark:border dark:border-[var(--border-color)]
    "
  >
    {/* HEADER */}
    <div
      className="
        sticky top-0 z-20
        bg-white border-b border-gray-100
        dark:bg-[var(--card-bg)]
        dark:border-[var(--border-color)]
        relative
      "
    >
      {/* SEARCH ROW */}
      <div className="flex items-center gap-3 py-3 px-5">
        <button
          onClick={onClose}
          className="
            p-2 rounded-full
            hover:bg-gray-100
            dark:hover:bg-[var(--gray-800)] dark:bg-white/5"
        >
          <ArrowLeft className="w-5 h-5 text-gray-700 dark:text-[var(--text-primary)]" />
        </button>

        <div
          className="
            flex items-center flex-1
            border border-gray-200
            rounded-full
            px-3 py-2
            bg-gray-50

            dark:border-[var(--border-color)]
            dark:bg-[var(--gray-800)]
          "
        >
          <Search className="w-4 h-4 mr-2 text-gray-400" />

          <input
            autoFocus
            value={query}
            onChange={(e) => searchAssets(e.target.value)}
            placeholder="Search Wealthcrop..."
            className="
              flex-1 bg-transparent outline-none
              text-sm

              dark:text-[var(--text-primary)]
            "
          />
        </div>
      </div>

      {/* TAGS */}
      <div className="flex flex-wrap gap-2 px-5 pb-4">
        {TAGS.map((tag) => (
          <button
            key={tag}
            onClick={() => {
              setFilterTag(tag);
              setSubTag("");
              if (query.length >= 2) searchAssets(query, tag, "");
            }}
            className={`
              px-4 py-1.5
              rounded-full
              text-sm
              border
              transition

              ${
                tag === filterTag
                  ? "bg-green-50 border-green-500 text-green-600 dark:bg-[var(--gray-800)]"
                  : "border-gray-200 dark:border-[var(--border-color)] hover:bg-green-50"
              }

              dark:border-[var(--border-color)]
              dark:text-[var(--text-primary)]
              dark:hover:bg-[var(--gray-800)]
            `}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* MF sub-filters — one at a time, a second click clears it. */}
      {filterTag === "MF" && (
        <div className="flex flex-wrap gap-2 px-5 pb-4 -mt-2">
          {Object.keys(SUB_TXN).map((sub) => (
            <button
              key={sub}
              title={SUB_TITLE[sub]}
              aria-pressed={sub === subTag}
              onClick={() => {
                const next = sub === subTag ? "" : sub;
                setSubTag(next);
                if (query.length >= 2) searchAssets(query, "MF", next);
              }}
              className={`px-3 py-1 rounded-full text-xs border transition ${
                sub === subTag
                  ? "bg-green-50 border-green-500 text-green-700 dark:bg-[var(--gray-800)] dark:text-green-400"
                  : "border-gray-200 text-gray-600 hover:bg-green-50 dark:border-[var(--border-color)] dark:text-[var(--text-secondary)] dark:hover:bg-[var(--gray-800)]"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      )}

      {/* LOADING BAR */}
      {loading && (
        <div className="absolute bottom-0 left-0 w-full h-[2px] overflow-hidden">
          <div className="loading-bar" />
        </div>
      )}
    </div>

    {/* CONTENT */}
    <div className="flex-1 overflow-hidden">
      {filterTag === "Others" && (
        <div className="h-full overflow-y-auto">
          {OTHERS.filter((o) => `${o.title} ${o.desc}`.toLowerCase().includes(query.trim().toLowerCase())).map((o) => (
            <button
              key={o.title}
              onClick={() => { onClose(); navigate(o.to); }}
              className="w-full text-left px-5 py-3 border-b border-gray-100 hover:bg-gray-50 dark:bg-white/5 dark:border-[var(--border-color)] dark:hover:bg-[var(--gray-800)]"
            >
              <div className="text-sm font-medium dark:text-[var(--text-primary)]">{o.title}</div>
              <div className="text-xs text-gray-500 line-clamp-1">{o.desc}</div>
            </button>
          ))}
        </div>
      )}
      {stockResults.length > 0 && (
        <div className="border-b border-gray-100 dark:border-[var(--border-color)]">
          <h3 className="px-5 pt-4 pb-2 text-xs font-semibold text-gray-500">Stocks</h3>
          {stockResults.map((stock) => (
            <div
              key={stock.symbol}
              onClick={() => {
                onClose();
                navigate(`/stocks/${stock.symbol}`);
              }}
              className="px-5 py-3 cursor-pointer hover:bg-gray-50 dark:bg-[var(--white-5)] dark:hover:bg-[var(--gray-800)] flex justify-between items-center"
            >
              <div>
                <div className="text-sm font-medium dark:text-[var(--text-primary)]">
                  {stock.companyName}
                </div>
                <div className="text-xs text-gray-500">{stock.symbol}</div>
              </div>
              {stock.lastPrice > 0 && (
                <div className="text-sm font-semibold dark:text-[var(--text-primary)]">
                  ₹{stock.lastPrice}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {results.length > 0 ? (
        <div className="h-full overflow-y-auto">
          {results.map((asset) => (
            <div
              key={`${asset.scheme_isin || ""}-${asset.scheme_bse_code || asset.name}`}
              onClick={() => showFundPage(asset?.scheme_isin, asset?.scheme_bse_code)}
              className="
                px-5 py-4
                border-b border-gray-100
                cursor-pointer

                flex items-center justify-between

                hover:bg-gray-50 text-gray-700

                dark:border-[var(--border-color)]
                dark:hover:bg-[var(--gray-800)] dark:text-[var(--text-primary)] dark:bg-white/5"
            >
              <div className="min-w-0">
                <div className=" text-sm dark:text-[var(--text-primary)]">
                  {titleCase(asset.name)}
                </div>

                {/* Audit #1 / #4 — the ISIN the investor sees on their CAS, and the SEBI
                    risk level, on the result itself. Never the BSE code. */}
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {asset.scheme_isin && (
                    <span className="text-[11px] font-mono text-gray-500 dark:text-[var(--text-secondary)]">
                      {asset.scheme_isin}
                    </span>
                  )}
                  <RiskBadge risk={asset.risk} />
                </div>
                {/* Compliance #31 — said before the investor opens a fund they cannot buy here. */}
                {isDirectPlan(asset) && (
                  <div className="text-[11px] mt-0.5 text-amber-700 dark:text-amber-400">{DIRECT_NOT_OFFERED}</div>
                )}

                {asset.type && (
                  <div className="text-xs text-gray-500">
                    {asset.type}
                  </div>
                )}
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSaved(asset);
                }}
                className="
                  p-2 rounded-full
                  hover:bg-gray-100

                  dark:hover:bg-[var(--gray-700)] dark:bg-white/5"
              >
                <Bookmark
                  className={
                    savedKeys.has(`${asset.scheme_isin || ""}|${asset.scheme_bse_code || ""}`)
                      ? "w-5 h-5 text-green-600 fill-green-600"
                      : "w-5 h-5 text-gray-500"
                  }
                />
              </button>
            </div>
          ))}
        </div>
      ) : stockResults.length === 0 && filterTag !== "Others" ? (
        <div className="h-full overflow-y-auto">
          {/* TRENDING */}
          <div className="px-5 pt-5">
            <h3 className="text-xs font-semibold text-gray-500 mb-3">
              Trending searches
            </h3>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {/* ponytail: pehle poore legal naam ("Vodafone Idea Ltd.") thay jin par backend
                  ka substring match fail hota hai — ye wahi naam hain jo waqai hit karte hain. */}
              {[
                "Vodafone",
                "Suzlon",
                "Reliance Power",
                "Tata Motors",
                "HDFC Bank",
                "SBI Gold",
              ].map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    // "All" is gone: company names search Stocks, the one fund searches MF.
                    const tag = item === "SBI Gold" ? "MF" : "Stocks";
                    setFilterTag(tag);
                    setSubTag("");
                    searchAssets(item, tag, "");
                  }}
                  className="
                    border border-gray-200
                    rounded-xl
                    p-3 text-gray-700

                    text-left text-sm

                    flex items-center gap-2

                    hover:bg-green-50 transition

                    dark:border-[var(--border-color)]
                    dark:text-[var(--text-primary)]
                    dark:hover:bg-[var(--gray-800)]
                  "
                >
                  <Search className="w-4 h-4" />
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* TRY SEARCHING */}
          <div className="px-5 pb-8">
            <h3 className="text-xs font-semibold text-gray-500 mb-3">
              Try searching for
            </h3>

            <div className="space-y-3">
              {/* ponytail: pehle yahan "Stocks Under 100" jaisi screener-lines thin jo search
                  se match hi nahi karti — ab wohi terms jin par catalogue waqai jawab deta hai. */}
              {[
                "Large Cap",
                "Small Cap",
                "Flexi Cap",
                "Index Fund",
                "ELSS",
                "Liquid Fund",
              ].map((item) => (
                <button
                  key={item}
                  onClick={() => searchAssets(item)}
                  className="
                    flex items-center gap-2
                    text-sm text-gray-700

                    hover:text-green-600 dark:text-[var(--text-primary)]"
                >
                  <Search className="w-4 h-4" />
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  </div>
</div>
  );
}
