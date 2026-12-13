import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { History, RefreshCw } from "lucide-react";
import { postApiWithToken } from "../../api/api";
import { isSell, nodeUrl, orderIsFinal, orderTypeLabel, orderTypeTone } from "../../utils/nodeApi";
import { titleCase } from "../../utils/schemeName";

/**
 * Every order this UCC has placed, whatever happened to it.
 *
 * The investments page shows what the investor HOLDS; that list is deliberately filtered
 * to allotted orders. A rejected purchase, a cancelled SIP instalment and a completed
 * redemption all vanish from it — and those are exactly the things people come looking
 * for when something has gone wrong. The server does the BSE call and the merge (see
 * orderHistory); this only renders.
 */

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// BSE sends dd-mm-yyyy on some endpoints and an ISO instant on others. Parse the shape,
// never `new Date(string)` — that reads 03-04-2026 as March in one browser and April in
// the next, and an order date off by a month is worse than no date.
const asDate = (v) => {
  const s = String(v || "").trim();
  if (!s) return "—";
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[3]} ${MONTHS[Number(iso[2]) - 1]} ${iso[1]}`;
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})/.exec(s);
  if (dmy) return `${dmy[1]} ${MONTHS[Number(dmy[2]) - 1]} ${dmy[3]}`;
  return s;
};

// BSE's own status words, grouped by what the investor needs to do about them.
const TONE = (status) => {
  const s = String(status || "").toUpperCase();
  if (/ALLOT|SUCCESS|COMPLET|PAID/.test(s)) return "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400";
  if (/REJECT|FAIL|CANCEL/.test(s)) return "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400";
  return "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400";
};

// QA I52 — the server filters and pages (see pageOrders); `status` uses its state model.
const PAGE_SIZE = 20;
const STATUSES = [["", "All statuses"], ["pending", "Pending"], ["completed", "Completed"], ["rejected", "Rejected"], ["cancelled", "Cancelled"]];
const NO_FILTERS = { status: "", from: "", to: "", q: "" };
const FIELD = "px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] text-xs text-slate-700 dark:text-[var(--text-primary)]";

const OrdersMF = () => {
  const navigate = useNavigate();
  const { data: investorData } = useSelector((state) => state.investorData);
  const ucc = investorData?.kyc?.ucc_code;

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(0);
  const setFilter = (key, value) => {
    setPage(0);
    setFilters((f) => ({ ...f, [key]: value }));
  };
  const filtered = Object.values(filters).some(Boolean);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    // Still under "mfOrderHistory", so a cancel or "Place now" elsewhere refreshes this too.
    queryKey: ["mfOrderHistory", ucc, filters, page],
    queryFn: () => postApiWithToken(nodeUrl("/orderHistory"), { ucc, ...filters, start: page * PAGE_SIZE, length: PAGE_SIZE }),
    select: (res) => ({ orders: Array.isArray(res?.data?.orders) ? res.data.orders : [], total: Number(res?.data?.total ?? 0) }),
    placeholderData: (prev) => prev,
    enabled: !!ucc,
    // QA 3.4 — a page left open never re-read status, so an order that BSE allotted ten
    // minutes ago still showed as pending until the investor navigated away and back.
    //
    // Polls only while something can still change: once every row is allotted, rejected or
    // cancelled there is no news left to fetch, and polling a settled list would be load
    // for nothing. `select` has not run yet here, so the raw response shape is read.
    refetchInterval: (query) => {
      const rows = query.state.data?.data?.orders;
      return Array.isArray(rows) && rows.some((o) => !orderIsFinal(o.status)) ? 60_000 : false;
    },
  });
  const orders = data?.orders || [];
  const total = data?.total || 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (!ucc) {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-slate-500 dark:text-[var(--text-secondary)]">
          Your investment account is not registered yet, so there are no orders to show.
        </p>
        <button
          onClick={() => navigate("/kyc")}
          className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
        >
          Complete KYC
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-1">
        <History size={18} className="text-slate-600 dark:text-[var(--text-secondary)]" />
        <h1 className="text-lg font-semibold text-slate-900 dark:text-[var(--text-primary)]">Order history</h1>
        {/* The poll above covers a page left open; this is for the investor who wants an
            answer now rather than at the next minute boundary. */}
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          title="Check for updated statuses"
          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-[var(--text-secondary)] disabled:opacity-50"
        >
          <RefreshCw size={13} className={isFetching ? "animate-spin" : ""} />
          {isFetching ? "Checking…" : "Refresh"}
        </button>
      </div>
      <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)] mb-5">
        Every purchase, redemption and switch on this account — including the ones that did not go through.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilter("q", search.trim());
        }}
        className="flex flex-wrap items-center gap-2 mb-4"
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search scheme"
          aria-label="Search by scheme"
          className={`${FIELD} flex-1 min-w-[160px]`}
        />
        <select value={filters.status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Status" className={FIELD}>
          {STATUSES.map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
        <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter("from", e.target.value)} aria-label="From date" className={FIELD} />
        <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter("to", e.target.value)} aria-label="To date" className={FIELD} />
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium">
          Search
        </button>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setPage(0);
              setFilters(NO_FILTERS);
            }}
            className="text-xs font-medium text-slate-600 dark:text-[var(--text-secondary)] hover:underline"
          >
            Clear
          </button>
        )}
      </form>

      {isLoading &&<p className="text-center text-slate-400 py-10 text-sm">Loading orders…</p>}

      {isError && (
        <div className="text-center py-10">
          <p className="text-sm text-red-600 dark:text-red-400">Could not reach the exchange for your orders.</p>
          <button
            onClick={() => refetch()}
            className="mt-3 px-4 py-2 rounded-lg border border-slate-300 dark:border-[var(--border-color)] text-sm font-medium"
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !isError && !orders.length && filtered && (
        <p className="text-center py-12 text-sm text-slate-500 dark:text-[var(--text-secondary)]">No orders match these filters.</p>
      )}

      {!isLoading && !isError && !orders.length && !filtered && (
        <div className="text-center py-12">
          <p className="text-sm text-slate-500 dark:text-[var(--text-secondary)]">
            No orders yet. Once you invest, every order shows up here.
          </p>
          <button
            onClick={() => navigate("/user/mutual_fund/explore")}
            className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
          >
            Explore funds
          </button>
        </div>
      )}

      {!!orders.length && (
        <div className="rounded-lg border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] divide-y divide-slate-200 dark:divide-[var(--border-color)] overflow-hidden">
          {orders.map((o, i) => (
            <div key={o.id ?? i} className="px-4 py-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm leading-snug line-clamp-2 text-slate-900 dark:text-[var(--text-primary)]">
                  {/* Audit #1 — a missing name falls back to the ISIN, never the BSE code
                      (the server fills a nameless row's scheme_name with the code itself). */}
                  {titleCase((o.scheme_name !== o.scheme_bse_code && o.scheme_name) || "") || o.scheme_isin || "Unnamed scheme"}
                </p>
                {/* QA 3.7 — the type was printed raw here, so BSE's "R" sat in grey 11px
                    text next to a plain rupee figure and a redemption read like a purchase.
                    Same badge and the same labels as /user/order/mutual-funds: the two
                    pages disagreeing about which way the money moved is the actual bug. */}
                <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1 flex items-center gap-1.5 flex-wrap">
                  {o.type && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${orderTypeTone(o.type)}`}>
                      {orderTypeLabel(o.type)}
                    </span>
                  )}
                  <span>{asDate(o.date)}</span>
                  {o.folio ? <span>· Folio {o.folio}</span> : null}
                  {o.id ? <span>· #{o.id}</span> : null}
                  {/* Merged from Laravel and not yet in BSE's own list. Without this, a
                      just-placed order looks identical to one BSE has confirmed. */}
                  {o.source === "local" ? <span className="italic">· awaiting confirmation</span> : null}
                </p>
                {/* BSE puts the reason a rejected order failed in `remarks`, and it is the
                    only place the investor can find out why. */}
                {o.remarks && (
                  <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1">{o.remarks}</p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className={`font-semibold text-sm ${isSell(o.type) ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-[var(--text-primary)]"}`}>
                  {o.amount ? `${isSell(o.type) ? "−" : ""}${money(o.amount)}` : o.units ? `${o.units} units` : "—"}
                </p>
                {o.status && (
                  <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded ${TONE(o.status)}`}>
                    {String(o.status).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 mt-4 text-xs text-slate-500 dark:text-[var(--text-secondary)]">
          <span>
            {page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)} of {total} orders
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || isFetching}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[var(--border-color)] disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page + 1} of {pageCount}
            </span>
            <button
              type="button"
              disabled={page + 1 >= pageCount || isFetching}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[var(--border-color)] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersMF;
