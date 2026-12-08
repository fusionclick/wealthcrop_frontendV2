import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, Plus, FileUp } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { deleteApiWithToken, getApiWithToken, postApi, postApiWithToken } from "../../api/api";
import { externalTotals, laravelUrl, navForDate, navLooksPlausible, nodeUrl, unitsFor } from "../../utils/nodeApi";
import { useNavMap, liveNav } from "../../utils/navSocket";
import { ensureExternalNav } from "../../utils/externalNav";
import Combo from "../../components/ui/Combo";
import FundDashboardSkeleton from "../../components/ui/skeleton/main/FundDashboardSkeleton";
import HoldingSheet from "../../components/mutual_fund/HoldingSheet";
import CasImport from "../../components/mutual_fund/CasImport";
import StockOverlap from "../../components/mutual_fund/StockOverlap";
import usePortfolios, { holdingKey } from "../../hooks/usePortfolios";
import { titleCase } from "../../utils/schemeName";

const EXTERNAL_URL = () => laravelUrl(import.meta.env.VITE_EXTERNAL_MF || "/portfolio/mf/external");
const money = (n) => n == null ? "—" : `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const EMPTY = { units: "", invested_amount: "", folio: "", source: "", purchased_at: "" };
// Aaj se aage ki tareekh purchase date nahi ho sakti. en-CA isi liye — YYYY-MM-DD local mein,
// toISOString UTC deta hai to IST ki raat ko ek din peeche chala jata.
const today = () => new Date().toLocaleDateString("en-CA");

const ExternalMF = () => {
  const qc = useQueryClient();
  const navs = useNavMap();
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [showCas, setShowCas] = useState(false);
  // Client 2026-10-09 — the menu's "CAS Upload" lands here with ?cas=1 and opens the import.
  const [params] = useSearchParams();
  useEffect(() => {
    if (params.get("cas") === "1") setShowCas(true);
  }, [params]);
  // QA I24 — the home page's "Check Stock Overlap" lands here with ?overlap=1.
  const [overlapRun, setOverlapRun] = useState(params.get("overlap") === "1");
  const [schemeText, setSchemeText] = useState("");
  const [schemeQuery, setSchemeQuery] = useState("");
  const [error, setError] = useState("");
  const [openHolding, setOpenHolding] = useState(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["externalMf"],
    queryFn: () => getApiWithToken(EXTERNAL_URL()),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });

  const addMutation = useMutation({
    mutationFn: (payload) => postApiWithToken(EXTERNAL_URL(), payload),
    onSuccess: (res) => {
      if (!res?.status) {
        setError(res?.message || "Could not save this holding");
        return;
      }
      setForm(EMPTY);
      setSchemeText("");
      setShowForm(false);
      qc.invalidateQueries({ queryKey: ["externalMf"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id) => deleteApiWithToken(`${EXTERNAL_URL()}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["externalMf"] }),
  });

  // FR 4.1 / QA 5.7 — the same portfolios the investments tab files BSE folios into. A CAS
  // or hand-added holding is named `ext:<external_mf_holdings.id>` (usePortfolios.js:22,
  // and the server only accepts `bse:…|…` or `ext:<digits>`), so the id has to be the row's
  // own id — the one Remove already deletes by.
  const { portfolios, byHolding, assign } = usePortfolios();
  const extKey = (row) => holdingKey(row, "external");

  const navOf = (row) =>
    liveNav(row, navs);
  const totals = useMemo(() => externalTotals(rows, navOf), [rows, navs]);

  // ponytail: published NAV catalogue/AMFI se lao — Assets−Liabilities formula AMC calculate karti hai
  useEffect(() => {
    let cancelled = false;
    const need = rows.filter((r) => !r.scheme_isin || !(Number(r.nav) > 0));
    if (!need.length) return undefined;

    (async () => {
      let patched = 0;
      for (const row of need) {
        if (cancelled) return;
        const res = await ensureExternalNav(row, navs);
        if (res.patched) patched += 1;
      }
      if (!cancelled && patched > 0) {
        qc.invalidateQueries({ queryKey: ["externalMf"] });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rows, navs, qc]);

  useEffect(() => {
    const t = setTimeout(() => setSchemeQuery(schemeText.trim()), 250);
    return () => clearTimeout(t);
  }, [schemeText]);

  // ponytail: wahi catalogue endpoint jo Explore use karta hai — server-side filter,
  // 28k schemes browser mein nahi aa sakte. Khali field par pehla page dikhta hai.
  const { data: schemes = [] } = useQuery({
    queryKey: ["externalSchemeSearch", schemeQuery],
    queryFn: () =>
      postApi(nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list"), {
        start: 0,
        length: 50,
        search: schemeQuery,
      }),
    select: (res) => res?.data?.lists || [],
    placeholderData: (prev) => prev,
    staleTime: 5 * 60 * 1000,
    enabled: showForm,
  });

  const picked = schemes.find((f) => f.name === schemeText.trim());
  // Catalogue sirf priced schemes deta hai, is liye chuni hui fund par NAV hamesha hoti hai.
  const pickedNav = picked?.nav ?? null;
  const { data: historical, isFetching: isFetchingHistoricalNav } = useQuery({
    queryKey: ["externalPurchaseNav", picked?.scheme_isin, picked?.scheme_bse_code],
    queryFn: () =>
      postApi(nodeUrl(import.meta.env.VITE_SCHEME_DETAILS || "/scheme-details"), {
        isin: picked.scheme_isin,
        scheme_code: picked.scheme_bse_code,
      }),
    enabled: Boolean(picked && form.purchased_at),
    staleTime: 6 * 60 * 60 * 1000,
  });
  const purchaseNav = historical?.data?.synthetic
    ? null
    : navForDate(historical?.data?.chartData, form.purchased_at);
  const derived = unitsFor(form.invested_amount, form.purchased_at ? purchaseNav : pickedNav);
  const units = form.units !== "" ? Number(form.units) : derived;
  const preview = units > 0 && pickedNav ? units * pickedNav : null;

  const submit = (e) => {
    e.preventDefault();
    setError("");
    const scheme_name = schemeText.trim();
    if (!scheme_name) return setError("Fund ka naam zaroori hai");
    if (!picked) return setError("List se fund chuno — tabhi published NAV milti hai");
    if (!(Number(form.invested_amount) > 0)) return setError("Invested amount 0 se zyada honi chahiye");
    if (!(units > 0)) {
      return setError(
        form.purchased_at
          ? "Selected date ki NAV nahi mili — units manually enter karo"
          : "Units 0 se zyada honi chahiye — ya list se fund chuno"
      );
    }
    if (!(pickedNav > 0)) return setError("Is fund ki NAV catalogue mein nahi mili");
    addMutation.mutate({
      ...form,
      scheme_name,
      scheme_isin: picked?.scheme_isin || "",
      scheme_bse_code: picked?.scheme_bse_code || "",
      scheme_category: picked?.category || "",
      // NAV bhi save hoti hai: AMFI kuch schemes publish nahi karta aur socket map usi
      // par bana hai — warna aisi holding ki current value hamesha "—" rehti.
      nav: pickedNav,
      nav_source: "catalogue",
      nav_date: picked.nav_date || null,
      units,
      invested_amount: Number(form.invested_amount),
      purchased_at: form.purchased_at || null,
    });
  };

  if (isLoading) return <FundDashboardSkeleton />;

  return (
    <div className="p-4 min-h-screen bg-slate-50 dark:bg-[var(--app-bg)]">
      <div className="flex flex-col sm:flex-row items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-blue-950 dark:text-[var(--text-primary)]">
            External Portfolio
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Doosre AMC, bank ya platform se li hui units — yahan sirf track hoti hain, buy/sell nahi.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowCas((v) => !v)}
            className="flex items-center gap-1 border border-emerald-600 text-emerald-700 dark:text-emerald-400 px-4 py-2 rounded-lg text-xs"
          >
            <FileUp size={14} /> Import CAS
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="flex items-center gap-1 bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs"
          >
            <Plus size={14} /> Add Fund
          </button>
        </div>
      </div>

      <CasImport
        open={showCas}
        onClose={() => setShowCas(false)}
        existing={rows}
        onSave={(payload) => postApiWithToken(EXTERNAL_URL(), payload)}
        onDone={() => qc.invalidateQueries({ queryKey: ["externalMf"] })}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Card label="Current Value" value={money(totals.current)} />
        <Card label="Invested" value={money(totals.invested)} />
        <Card
          label="P&amp;L"
          value={totals.pnl == null ? "—" : `${totals.pnl >= 0 ? "+" : ""}${money(totals.pnl)}`}
          tone={totals.pnl == null ? "" : totals.pnl >= 0 ? "text-emerald-600" : "text-red-500"}
        />
        <Card label="Returns" value={totals.pnlPct == null ? "—" : `${totals.pnlPct.toFixed(2)}%`} />
      </div>

      {totals.priced < rows.length && (
        <p className="text-[11px] text-amber-600 mb-4">
          {rows.length - totals.priced} holding(s) ki current NAV unavailable hai — total current value aur P&amp;L unavailable hain.
        </p>
      )}

      {showForm && (
        <form
          onSubmit={submit}
          className="bg-white dark:bg-[var(--white-10)] border dark:border-[var(--border-color)] rounded-xl p-4 mb-5 space-y-3"
        >
          <Combo
            id="external-scheme"
            value={schemeText}
            onChange={setSchemeText}
            placeholder="Fund ka naam likhna shuru karo, ya poori list ke liye click karo"
            className="w-full border rounded-md px-3 py-2 pr-9 text-sm dark:bg-transparent dark:border-[var(--border-color)]"
            options={schemes.map((f) => ({
              key: f.scheme_bse_code || f.scheme_isin,
              label: f.name,
              hint: `${f.subType} · NAV ₹${Number(f.nav || 0).toFixed(2)}`,
            }))}
          />

          {picked ? (
            <p className="text-[11px] text-emerald-600">
              {/* Audit #1 — the ISIN only; the BSE code is our routing detail. */}
              Linked: {picked.scheme_isin} · NAV ₹{pickedNav.toFixed(2)}
            </p>
          ) : (
            !!schemeText.trim() && (
              <p className="text-[11px] text-amber-600">
                List se chuna nahi gaya — NAV nahi lagegi, units khud likhni hongi.
              </p>
            )
          )}

          {picked && form.purchased_at && (
            <p className={`text-[11px] ${purchaseNav ? "text-emerald-600" : "text-amber-600"}`}>
              {isFetchingHistoricalNav
                ? "Selected date ki NAV fetch ho rahi hai…"
                : purchaseNav
                  ? `${form.purchased_at} ki purchase NAV ₹${purchaseNav.toFixed(4)}`
                  : "Selected date ki published NAV nahi mili — units manually enter karo"}
            </p>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field
              label="Invested Amount (₹)"
              type="number"
              value={form.invested_amount}
              onChange={(v) => setForm((p) => ({ ...p, invested_amount: v }))}
            />
            <Field
              label="Units"
              type="number"
              step="0.0001"
              placeholder={derived ? `${derived} (auto)` : ""}
              value={form.units}
              onChange={(v) => setForm((p) => ({ ...p, units: v }))}
            />
            <Field
              label="Folio (optional)"
              value={form.folio}
              onChange={(v) => setForm((p) => ({ ...p, folio: v }))}
            />
            <Field
              label="Bought from (optional)"
              value={form.source}
              onChange={(v) => setForm((p) => ({ ...p, source: v }))}
            />
            <Field
              label="Purchase date (optional)"
              type="date"
              max={today()}
              value={form.purchased_at}
              onChange={(v) => setForm((p) => ({ ...p, purchased_at: v }))}
            />
          </div>

          {preview != null && (
            <p className="text-[11px] text-slate-500">
              {units} units × NAV ₹{pickedNav.toFixed(2)} = <b>{money(preview)}</b> aaj ki value
            </p>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            disabled={addMutation.isPending}
            className="bg-emerald-600 text-white px-5 py-2 rounded-lg text-xs disabled:opacity-60"
          >
            {addMutation.isPending ? "Saving…" : "Save Holding"}
          </button>
        </form>
      )}

      {!rows.length ? (
        <div className="text-center py-16 border border-dashed rounded-xl dark:border-[var(--border-color)]">
          <p className="text-sm font-medium">No external funds added yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Kisi doosri jagah se khareede hue funds yahan add karke track karo.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const nav = navOf(row);
            const inv = Number(row.invested_amount || 0);
            const units = Number(row.units) || 0;
            const ok = navLooksPlausible(inv, units, nav);
            const value = ok ? units * nav : null;
            const pnl = value == null ? null : value - inv;
            return (
              <div
                key={row.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpenHolding({ ...row, name: row.scheme_name, nav, current: value })}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") &&
                  setOpenHolding({ ...row, name: row.scheme_name, nav, current: value })
                }
                className="p-4 rounded-lg border bg-white dark:bg-[var(--white-10)] dark:border-[var(--border-color)] flex justify-between gap-3 cursor-pointer hover:border-slate-300 hover:shadow-sm transition"
              >
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{titleCase(row.scheme_name)}</p>
                  <div className="flex flex-wrap items-center gap-1 mt-0.5">
                    {nav == null && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Current NAV unavailable
                      </span>
                    )}
                    {nav != null && !ok && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Units/invested check karo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">
                    {units} units
                    {nav != null ? ` · NAV ₹${Number(nav).toFixed(2)}` : " · NAV —"}
                    {row.folio ? ` · Folio ${row.folio}` : ""}
                    {row.source ? ` · ${row.source}` : ""}
                  </p>
                  {row.nav_source === "statement" && row.nav > 0 && (
                    <p className="text-[11px] text-slate-500">Statement NAV ₹{Number(row.nav).toFixed(2)}{row.nav_date ? ` · ${String(row.nav_date).slice(0, 10)}` : " · date unavailable"}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold text-sm">{money(value)}</p>
                  <p className="text-[11px] text-slate-500">Invested {money(inv)}</p>
                  {pnl != null ? (
                    <p className={`text-xs ${pnl >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                      {pnl >= 0 ? "+" : ""}
                      {money(pnl)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-amber-600">P&amp;L unavailable</p>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMutation.mutate(row.id);
                    }}
                    className="mt-2 text-xs px-3 py-1 rounded-md bg-red-600 text-white inline-flex items-center gap-1"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <StockOverlap rows={rows} run={overlapRun} onRun={() => setOverlapRun(true)} />

      <HoldingSheet
        holding={openHolding}
        source="external"
        onClose={() => setOpenHolding(null)}
        onRemove={(h) => {
          removeMutation.mutate(h.id);
          setOpenHolding(null);
        }}
        portfolios={portfolios}
        currentPortfolioId={openHolding ? byHolding.get(extKey(openHolding))?.id ?? null : null}
        onAssignPortfolio={(id) => assign(id, extKey(openHolding))}
      />
    </div>
  );
};

const Card = ({ label, value, tone = "" }) => (
  <div className="bg-white dark:bg-[var(--white-10)] p-4 rounded-xl border shadow-sm dark:border-[var(--border-color)]">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className={`text-lg font-semibold ${tone}`}>{value}</p>
  </div>
);

const Field = ({ label, value, onChange, type = "text", step, placeholder, max }) => (
  <label className="block">
    <span className="text-[11px] text-slate-500">{label}</span>
    <input
      type={type}
      step={step}
      max={max}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full border rounded-md px-3 py-2 text-sm mt-1 dark:bg-transparent dark:border-[var(--border-color)]"
    />
  </label>
);

export default ExternalMF;
