import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import BasketCard from "./BasketCard";
import BasketBuilderModal from "./BasketBuilderModal";
import { getApiWithToken } from "../../api/api";
import { useDistributorIdentity } from "../../components/DistributorIdentity";

// Client 2026-10-09 — category tabs. Curated baskets carry their `kind` from the server;
// anything an investor built is a Custom basket (older rows have no kind at all).
const TABS = [
  ["all", "All"],
  ["goal_based", "Goal-Based"],
  ["tax_saver", "Tax Saver (80C)"],
  ["thematic", "Thematic"],
  ["asset_allocation", "Asset Allocation"],
  ["custom", "Custom Baskets"],
];
const kindOf = (b) => (b?.is_curated && b?.kind ? b.kind : "custom");

export default function BasketList({ baskets: initial }) {
  const [tab, setTab] = useState("all");
  const [building, setBuilding] = useState(false);
  const qc = useQueryClient();
  const info = useDistributorIdentity();

  // Read here rather than only from App's one-off fetch, so a basket created in the modal
  // shows up without a reload.
  const { data: baskets = Array.isArray(initial) ? initial : [] } = useQuery({
    queryKey: ["baskets"],
    queryFn: () => getApiWithToken(`${import.meta.env.VITE_URL}/baskets`).then((res) => res?.data?.data ?? []),
    initialData: Array.isArray(initial) && initial.length ? initial : undefined,
  });

  const filtered = baskets.filter((b) => tab === "all" || kindOf(b) === tab);
  const label = TABS.find(([k]) => k === tab)?.[1];

  return (
    <div className="min-h-screen px-4 sm:px-12 py-8 bg-[#f3f7fb] dark:bg-[var(--app-bg)]">
      {/* Client 2026-12-13 — hero, tabs and grid laid out as in the client's mock. */}
      <div className="mb-8 flex flex-col justify-between gap-6 rounded-2xl border border-[#e0e7ef] bg-linear-to-r from-[#e8f2ff] to-[#f4faff] p-6 shadow-md md:p-8 lg:flex-row lg:items-center dark:border-[var(--border-color)] dark:from-[var(--white-10)] dark:to-[var(--white-10)]">
        <div className="max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <span>AMFI-Registered MFD Curated Collections</span>
            <span>•</span>
            <span>Regular Plans</span>
            <span>•</span>
            <span>All 6 SEBI Riskometer Levels</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-blue-900 md:text-3xl dark:text-[var(--text-primary)]">Curated Mutual Fund Baskets</h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[var(--text-secondary)]">
            Multi-scheme Regular Plan baskets across Equity, Debt, Hybrid, Solution-Oriented and Other (Index / Gold / FoF) categories, or build your own from 2 to 5 schemes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setBuilding(true)}
          className="self-start rounded-xl bg-blue-500 px-5 py-2.5 text-xs font-semibold text-white shadow transition hover:bg-blue-600 lg:self-auto"
        >
          + Build Custom Basket (2–5 Funds)
        </button>
      </div>

      {/* CATEGORY TABS */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2" role="tablist">
          {TABS.map(([key, text]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                tab === key
                  ? "border-blue-500 bg-blue-500 text-white"
                  : "border-[#d2dae3] bg-white text-slate-700 hover:bg-blue-50 dark:border-[var(--border-color)] dark:bg-[var(--white-5)] dark:text-[var(--text-primary)] dark:hover:bg-blue-500/15"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-500 dark:text-[var(--text-secondary)]">
          Showing <strong className="text-slate-800 dark:text-[var(--text-primary)]">{filtered.length}</strong> basket{filtered.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* EMPTY STATE */}
      {filtered.length === 0 && (
        <div className="bg-white rounded-xl shadow-md border border-[#e0e7ef] p-10 text-center max-w-lg mx-auto dark:bg-[var(--card-bg)] dark:border-[var(--border-color)]">
          <h2 className="text-xl font-semibold text-slate-800 dark:text-[var(--text-primary)]">
            {tab === "all" ? "No baskets yet" : `No ${label} baskets yet`}
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-[var(--text-secondary)]">
            {tab === "custom" || tab === "all" ? "Build your own basket from 2 to 5 schemes." : "Curated baskets of this kind will appear here once published."}
          </p>
          <button
            type="button"
            onClick={() => setBuilding(true)}
            className="mt-5 px-6 py-3 rounded-xl shadow transition bg-blue-500 text-white hover:bg-blue-600"
          >
            + Create Basket
          </button>
        </div>
      )}

      {/* BASKET CARD GRID */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((basket) => (
          <BasketCard key={basket.id} basket={basket} />
        ))}
      </div>

      {/* Client 2026-10-09 — mandatory, persistent footnote. The entity and ARN are the
          server's (Admin → Settings), never typed into the bundle. */}
      <p className="mt-10 rounded-xl border border-slate-200 bg-white p-4 text-[11px] leading-relaxed text-slate-600 dark:border-[var(--border-color)] dark:bg-[var(--card-bg)] dark:text-[var(--text-secondary)]">
        <strong className="text-slate-800 dark:text-[var(--text-primary)]">SEBI riskometer &amp; category disclosure:</strong> SEBI&apos;s riskometer has six levels (Low, Low to Moderate,
        Moderate, Moderately High, High, Very High), set by each AMC for its own scheme. A basket&apos;s risk badge is an indicative
        weight-adjusted summary of its schemes, not a separate SEBI rating. *Hist. 3Y return is the weighted 3-year return of the
        schemes when the basket was published. Past performance may or may not be sustained in future.
      </p>

      <p className="mt-4 rounded-xl border border-slate-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--card-bg)] p-4 text-xs leading-relaxed text-slate-600 dark:text-[var(--text-secondary)]">
        Mutual Fund Baskets are pre-configured execution tools provided solely for user convenience.{" "}
        {info?.entity || "Wealthcrop"}
        {info?.arn ? ` (${info.arn})` : ""} operates as an AMFI-registered Mutual Fund Distributor offering Regular Plans.
      </p>

      {building && <BasketBuilderModal onClose={() => setBuilding(false)} onCreated={() => qc.invalidateQueries({ queryKey: ["baskets"] })} />}
    </div>
  );
}
