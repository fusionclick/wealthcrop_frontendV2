import React, { useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight, X, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import emptyWatchlist from "../../assets/watchlist/emptyWatchlist.svg";
import { postApi } from "../../api/api";
import { fundPath, nodeUrl } from "../../utils/nodeApi";
import { MF_COLUMNS, moveColumn, toggleFund } from "../../utils/mfWatchlists";
import { fetchMfLists, saveMfLists } from "../../utils/mfWatchlistSync";
import { titleCase } from "../../utils/schemeName";

// QA I36 — several named lists, kept on the server, with columns the investor picks and orders.
const cell = (key, d) => {
  const v = d?.[key];
  if (v == null || v === "") return "—";
  if (key === "nav") return `₹${Number(v).toFixed(2)}`;
  if (key === "expense") return `${v}%`;
  if (key === "minSip" || key === "minLumpsum") return `₹${Number(v).toLocaleString("en-IN")}`;
  return typeof v === "object" ? "—" : String(v);
};

const WatchlistMF = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [doc, setDoc] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    fetchMfLists().then((d) => {
      setDoc(d);
      setActiveId(d.lists[0]?.id ?? null);
    });
  }, []);

  const update = (next) => {
    setDoc(next);
    saveMfLists(next);
  };

  const active = doc?.lists.find((l) => l.id === activeId) || doc?.lists[0];
  const funds = active?.funds || [];
  const columns = doc?.columns || [];

  // Each fund's live row from the scheme master, for the chosen columns.
  const details = useQueries({
    queries: funds.map((f) => ({
      queryKey: ["WATCH_FUND", f.code, f.isin],
      queryFn: () => postApi(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), { scheme_code: f.code, isin: f.isin }),
      select: (res) => res?.data?.lists?.[0] || null,
      staleTime: 10 * 60 * 1000,
      enabled: columns.length > 0,
    })),
  });

  if (!doc) return <p className="p-6 text-sm text-[var(--text-secondary)]">Loading…</p>;

  const createList = (e) => {
    e.preventDefault();
    const name = newName.trim().slice(0, 40);
    if (!name || doc.lists.some((l) => l.name.toLowerCase() === name.toLowerCase())) return;
    const id = `wl_${Date.now().toString(36)}`;
    update({ ...doc, lists: [...doc.lists, { id, name, funds: [] }] });
    setActiveId(id);
    setNewName("");
  };
  const deleteList = (id) => {
    update({ ...doc, lists: doc.lists.filter((l) => l.id !== id) });
    setActiveId(doc.lists[0].id);
  };

  const rows = funds
    .map((f, i) => ({ f, d: details[i]?.data }))
    .filter(({ f }) => (f.name || "").toLowerCase().includes(searchQuery.toLowerCase()));
  const unused = Object.keys(MF_COLUMNS).filter((k) => !columns.includes(k));
  const tab = (on) => `px-3 py-1.5 rounded-lg text-sm ${on ? "bg-emerald-500 text-white" : "border border-[var(--border-color)] text-[var(--text-primary)]"}`;

  return (
    <div className="m-auto max-w-[1200px] bg-[var(--card-bg)] border border-[var(--border-color)] rounded-lg mt-5">
      <div className="px-5 pt-5 flex flex-wrap items-center gap-2">
        {doc.lists.map((l, i) => (
          <span key={l.id} className="inline-flex items-center gap-1">
            <button type="button" className={tab(l.id === active?.id)} onClick={() => setActiveId(l.id)}>
              {l.name} ({l.funds.length})
            </button>
            {/* The first list is where a fund page's save heart puts funds, so it stays. */}
            {i > 0 && (
              <button type="button" aria-label={`Delete ${l.name}`} className="text-[var(--text-secondary)]" onClick={() => deleteList(l.id)}>
                <X size={14} />
              </button>
            )}
          </span>
        ))}
        <form onSubmit={createList} className="inline-flex items-center gap-1">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={40}
            placeholder="New list"
            className="w-32 px-2 py-1.5 rounded-lg bg-[var(--card-bg)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
          />
          <button type="submit" aria-label="Create list" className="p-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]">
            <Plus size={14} />
          </button>
        </form>
      </div>

      <div className="px-5 pt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        Columns:
        {columns.map((c, i) => (
          <span key={c} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-color)] text-[var(--text-primary)]">
            <button type="button" aria-label={`Move ${MF_COLUMNS[c]} left`} onClick={() => update({ ...doc, columns: moveColumn(columns, i, -1) })}>
              <ChevronLeft size={12} />
            </button>
            {MF_COLUMNS[c]}
            <button type="button" aria-label={`Move ${MF_COLUMNS[c]} right`} onClick={() => update({ ...doc, columns: moveColumn(columns, i, 1) })}>
              <ChevronRight size={12} />
            </button>
            <button type="button" aria-label={`Remove ${MF_COLUMNS[c]}`} onClick={() => update({ ...doc, columns: columns.filter((x) => x !== c) })}>
              <X size={12} />
            </button>
          </span>
        ))}
        {unused.length > 0 && (
          <select
            value=""
            onChange={(e) => e.target.value && update({ ...doc, columns: [...columns, e.target.value] })}
            className="px-2 py-1 rounded-md bg-[var(--card-bg)] border border-[var(--border-color)] text-[var(--text-primary)]"
          >
            <option value="">+ Add column</option>
            {unused.map((k) => (
              <option key={k} value={k}>{MF_COLUMNS[k]}</option>
            ))}
          </select>
        )}
      </div>

      {funds.length === 0 ? (
        <div className="p-6 min-h-[300px] flex flex-col sm:flex-row items-center justify-center gap-10">
          <img src={emptyWatchlist} alt="" className="w-64 object-contain" />
          <div className="flex flex-col space-y-4 text-center sm:text-left">
            <h1 className="text-2xl font-semibold text-[var(--text-primary)]">Not watching any funds</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {doc.lists[0]?.id === active?.id ? "Save a fund from its details page to see it here." : "Add funds to this list from your other lists."}
            </p>
            <button
              type="button"
              onClick={() => navigate("/user/mutual_fund/explore")}
              className="mt-4 bg-emerald-500 hover:bg-emerald-600 text-white px-4 w-40 py-2 rounded-lg text-sm font-medium"
            >
              Explore all funds
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="px-5 py-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search this list"
                className="w-full px-10 py-1.5 rounded-lg bg-[var(--card-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-sky-500"
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[var(--text-secondary)]">
                  <th className="px-5 py-2 font-medium">Fund</th>
                  {columns.map((c) => (
                    <th key={c} className="px-3 py-2 font-medium">{MF_COLUMNS[c]}</th>
                  ))}
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {rows.map(({ f: item, d }) => (
                  <tr key={`${item.isin}-${item.code}`}>
                    <td className="px-5 py-3 min-w-[220px]">
                      <button type="button" className="text-left font-semibold text-[var(--text-primary)]" onClick={() => navigate(fundPath(item.isin, item.code))}>
                        {titleCase(item.name)}
                      </button>
                    </td>
                    {columns.map((c) => (
                      <td key={c} className="px-3 py-3 text-[var(--text-primary)] whitespace-nowrap">
                        {cell(c, d || (c === "nav" ? item : null))}
                      </td>
                    ))}
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-sm" onClick={() => navigate(fundPath(item.isin, item.code))}>
                          Buy
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg bg-orange-500 text-white text-sm"
                          onClick={() => navigate("/mutual_fund/redeem", { state: { isin: item.isin, code: item.code, scheme_bse_code: item.code } })}
                        >
                          Sell
                        </button>
                        {doc.lists.length > 1 && (
                          <select
                            value=""
                            aria-label="Add to another list"
                            onChange={(e) => e.target.value && update(toggleFund(doc, e.target.value, item, true))}
                            className="px-2 py-1.5 rounded-lg bg-[var(--card-bg)] border border-[var(--border-color)] text-sm text-[var(--text-primary)]"
                          >
                            <option value="">Add to…</option>
                            {doc.lists.filter((l) => l.id !== active.id).map((l) => (
                              <option key={l.id} value={l.id}>{l.name}</option>
                            ))}
                          </select>
                        )}
                        <button type="button" className="px-3 py-1.5 rounded-lg border text-sm" onClick={() => update(toggleFund(doc, active.id, item, false))}>
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default WatchlistMF;
