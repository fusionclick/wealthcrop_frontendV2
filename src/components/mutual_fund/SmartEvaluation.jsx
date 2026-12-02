import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { postApi, postApiWithToken } from "../../api/api";
import { nodeUrl, fundPath } from "../../utils/nodeApi";
import { titleCase } from "../../utils/schemeName";
import { toastSuccess } from "../../utils/notifyCustom";

/**
 * QA I66 — the fund page's Smart Evaluation card.
 *  - "Find Similar & Compare": a drawer with the five largest funds in the same sub-category
 *    (fund size, an objective order, not past returns), "Load Next 5", and Compare per row.
 *  - "Pick Suitable for Me": the order gate's own suitability check (Node POST /suitability).
 *    A mismatch opens a modal; "View Suitable Funds" lists funds at the riskometer levels the
 *    investor's profile allows. The order path still runs the same check itself.
 */
const PAGE = 5;
const subCategoryOf = (subType = "") =>
  (String(subType).split(" • ")[1] || "").replace(/\s+(fund|scheme)s?$/i, "").trim();

export default function SmartEvaluation({ fund }) {
  const navigate = useNavigate();
  const { token } = useSelector((s) => s.auth);
  const [drawer, setDrawer] = useState(null);
  const [mismatch, setMismatch] = useState(null);
  const [checking, setChecking] = useState(false);
  const sub = subCategoryOf(fund?.subType);
  const listUrl = nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list");

  const load = async (title, filter, start = 0, prev = []) => {
    setDrawer({ title, filter, rows: prev, start, total: 0, loading: true });
    const res = await postApi(listUrl, { start, length: PAGE, mode: "physical", sort: "aum", order: "desc", ...filter });
    const rows = (res?.data?.lists || []).filter((f) => f.scheme_isin !== fund?.scheme_isin || f.scheme_bse_code !== fund?.scheme_bse_code);
    setDrawer({ title, filter, rows: [...prev, ...rows], start: start + PAGE, total: Number(res?.data?.total || 0), loading: false });
  };

  const findSimilar = () => load(sub ? `Similar ${sub} funds` : "Similar funds", sub ? { subCategory: sub } : { schemeCategory: fund?.category || "" });

  const pickSuitable = async () => {
    if (!token) return navigate("/login");
    setChecking(true);
    const res = await postApiWithToken(nodeUrl("/suitability"), { scheme_code: fund?.scheme_bse_code || fund?.scheme_isin });
    setChecking(false);
    const d = res?.data;
    if (!d) return;
    if (d.ok) return toastSuccess(`This fund matches your ${d.profile} risk profile.`);
    setMismatch(d);
  };

  const compare = (other) => {
    const ids = [fund, other].map((f) => f.scheme_isin || `~${f.scheme_bse_code || ""}`).join(",");
    navigate(`/mutual_fund/compare?funds=${encodeURIComponent(ids)}`, {
      state: { codes: Object.fromEntries([fund, other].filter((f) => f.scheme_isin).map((f) => [f.scheme_isin, f.scheme_bse_code])) },
    });
  };

  const btn = "px-4 py-2 rounded-lg text-sm font-medium transition";
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={findSimilar} className={`${btn} border border-[var(--border-color)] text-[var(--text-primary)] hover:border-emerald-500`}>
          Find Similar &amp; Compare
        </button>
        <button type="button" onClick={pickSuitable} disabled={checking} className={`${btn} bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60`}>
          {checking ? "Checking…" : "Pick Suitable for Me"}
        </button>
      </div>

      {mismatch && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Suitability">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Not a match for your risk profile</h3>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{mismatch.message}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setMismatch(null)} className={`${btn} border border-[var(--border-color)] text-[var(--text-primary)]`}>
                Close
              </button>
              {mismatch.code === "risk_profile_missing" ? (
                <button type="button" onClick={() => navigate("/risk")} className={`${btn} bg-emerald-600 text-white`}>
                  Complete risk profile
                </button>
              ) : mismatch.allowed_risks?.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setMismatch(null);
                    load("Funds suitable for you", { risk: mismatch.allowed_risks.join(","), schemeCategory: fund?.category || "" });
                  }}
                  className={`${btn} bg-emerald-600 text-white`}
                >
                  View Suitable Funds
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {drawer && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex justify-end" onClick={() => setDrawer(null)}>
          <aside
            className="h-full w-full max-w-md bg-white dark:bg-gray-900 p-5 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={drawer.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">{drawer.title}</h3>
              <button type="button" onClick={() => setDrawer(null)} aria-label="Close" className="text-xl text-[var(--text-secondary)]">
                ×
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Largest by fund size first. Past performance is not a guide to future returns.</p>
            <ul className="mt-4 divide-y divide-[var(--border-color)]">
              {drawer.rows.map((f) => (
                <li key={`${f.scheme_isin}|${f.scheme_bse_code}`} className="py-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(fundPath(f.scheme_isin, f.scheme_bse_code), { state: { code: f.scheme_bse_code } })}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-2">{titleCase(f.name)}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{[f.risk && `${f.risk} risk`, f.scheme_amc_name].filter(Boolean).join(" · ")}</p>
                  </button>
                  <button type="button" onClick={() => compare(f)} className="shrink-0 text-xs font-medium text-emerald-700 dark:text-emerald-400 underline">
                    Compare
                  </button>
                </li>
              ))}
            </ul>
            {!drawer.loading && !drawer.rows.length && <p className="mt-4 text-sm text-[var(--text-secondary)]">No other funds found.</p>}
            {drawer.loading ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">Loading…</p>
            ) : (
              drawer.start < drawer.total && (
                <button
                  type="button"
                  onClick={() => load(drawer.title, drawer.filter, drawer.start, drawer.rows)}
                  className={`${btn} mt-4 w-full border border-[var(--border-color)] text-[var(--text-primary)]`}
                >
                  Load Next 5
                </button>
              )
            )}
          </aside>
        </div>
      )}
    </>
  );
}
