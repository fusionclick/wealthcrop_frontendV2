import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Target, Plus, Pencil, Trash2, TrendingUp, Wallet, Link2 } from "lucide-react";
import { deleteApiWithToken, getApiWithToken, postApiWithToken, putApiWithToken } from "../api/api";
import { laravelUrl, nodeUrl, mergePortfolio, mapXspToSip, xspItems, fundSipPath } from "../utils/nodeApi";
import { basketsForType, goalMath, goalPath, linkedValue, linksOverlap, planVsActual, splitBudget } from "../utils/goals";
import { toastError, toastSuccess } from "../utils/notifyCustom";
import { titleCase } from "../utils/schemeName";

/**
 * SRS §8.2 and §12.5 — Goal Setting, Progress Tracking, Goal Progress Alerts.
 *
 * The calculators already answered "how much a month?"; nothing kept the answer. A goal is
 * that calculation, saved, measured, and watched by alerts:run.
 *
 * The server sends progress_pct / projected_amount / required_monthly / advice with every
 * goal, and the alert emails are generated from those same numbers. goalMath() mirrors that
 * arithmetic only so the form and the card's monthly box answer while the investor types;
 * saving hands the numbers back to the server. Audit #60's stored plan (planned_now,
 * behind_pct, plan_curve) comes from the server only.
 */
const api = (path) => `${import.meta.env.VITE_URL}${path}`;
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const inLakh = (n) => `₹${(Number(n || 0) / 100000).toFixed(1)}L`;

const TYPES = [
  ["retirement", "Retirement"],
  ["education", "Education"],
  ["vacation", "Vacation"],
  ["purchase", "Major purchase"],
  ["emergency", "Emergency fund"],
  ["custom", "Something else"],
];

// The investor can still change it on step 2. Emergency money is today's expenses, so none.
const TYPE_INFLATION = { education: 9, emergency: 0 };

const BLANK = {
  name: "",
  type: "custom",
  target_amount: "",
  target_date: "",
  priority: "medium",
  monthly_contribution: "",
  saved_amount: "",
  expected_return: 12,
  // Client 2026-10-09 — Inflation Adjuster: the target is in today's money; the server grows
  // it to the target date at this rate before judging progress and the monthly needed.
  inflation_pct: 6,
};

// Audit #59 — the budget is one number the investor types; kept per browser and per login,
// like a calculator's last input. The split itself is recomputed from the server's numbers.
const budgetKey = () => {
  try {
    return `wc_goal_budget_${localStorage.getItem("email") || "me"}`;
  } catch {
    return "wc_goal_budget";
  }
};

export default function Goals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  // Goal wizard: 1 what, 2 how much and when, 3 how you will save. Save on the last step only.
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  // null = the form is creating; a goal id = it is editing that goal (PUT, not POST).
  const [editingId, setEditingId] = useState(null);
  const [budget, setBudget] = useState(() => {
    try {
      return localStorage.getItem(budgetKey()) || "";
    } catch {
      return "";
    }
  });

  const { data: investorData } = useSelector((state) => state.investorData);
  const ucc = investorData?.kyc?.ucc_code;

  // Same two calls the MF dashboard makes, under the same query keys — react-query serves
  // them from cache when the investor has already been there.
  const { data: laravelOrders } = useQuery({
    queryKey: ["investedFunds"],
    queryFn: () => getApiWithToken(laravelUrl(import.meta.env.VITE_GET_FUNDLIST)),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []),
  });

  const { data: bseHoldings } = useQuery({
    queryKey: ["bsePortfolio", ucc],
    queryFn: () => postApiWithToken(nodeUrl("/getClientPortfolio"), { data: { ucc } }),
    select: (res) => res?.data?.holdings || [],
    enabled: !!ucc,
  });

  // Audit #60 — SIPs can be linked too: their instalments land in the same scheme's folio.
  const { data: sips = [] } = useQuery({
    queryKey: ["goalSips", ucc],
    queryFn: () =>
      postApiWithToken(nodeUrl(import.meta.env.VITE_GET_ALL_XSP || "/getAllXsp"), {
        data: { fields: ["ALL"], start: 0, length: 50, filter_param: { sxp_type: "SIP", ucc } },
      }),
    select: (res) => xspItems(res).map(mapXspToSip).filter((s) => s.status === "ACTIVE" && s.schemeCode),
    enabled: !!ucc,
  });

  // QA I21 — the curated goal-based baskets a goal can be invested through.
  const { data: goalBaskets = [] } = useQuery({
    queryKey: ["goalBaskets"],
    queryFn: () => getApiWithToken(api("/baskets")),
    select: (res) => (Array.isArray(res?.data?.data) ? res.data.data : []).filter((b) => b.is_curated && b.kind === "goal_based"),
  });

  const holdings = useMemo(() => mergePortfolio(laravelOrders || [], bseHoldings || []), [laravelOrders, bseHoldings]);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getApiWithToken(api("/goals"));
    setGoals(res?.data?.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Audit #60 — a linked goal is worth what its linked holdings are worth today. The server
  // keeps that number, so progress, the plan comparison and the alerts all read the same one.
  // Only once both books have answered: half a portfolio is not the goal's value.
  const syncing = useRef(new Set());
  useEffect(() => {
    if (!bseHoldings || !laravelOrders) return;
    for (const g of goals) {
      if (!g.links?.length || syncing.current.has(g.id)) continue;
      const v = linkedValue(g.links, holdings);
      if (Math.abs(v.value - Number(g.saved_amount || 0)) < 1 && Math.abs(v.invested - Number(g.invested_amount || 0)) < 1) continue;

      syncing.current.add(g.id);
      putApiWithToken(api(`/goals/${g.id}`), { saved_amount: v.value, invested_amount: v.invested }, { silent: true })
        .then((res) => {
          if (res?.status) setGoals((prev) => prev.map((x) => (x.id === g.id ? res.data : x)));
        })
        .finally(() => syncing.current.delete(g.id));
    }
  }, [goals, holdings, bseHoldings, laravelOrders]);

  useEffect(() => {
    try {
      localStorage.setItem(budgetKey(), budget);
    } catch {
      /* private mode: the budget simply is not remembered */
    }
  }, [budget]);

  const split = useMemo(() => (Number(budget) > 0 ? splitBudget(goals, budget) : null), [goals, budget]);
  const formMath = goalMath(form);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toastError("Give the goal a name.");
    if (!(Number(form.target_amount) > 0)) return toastError("Enter the amount you need.");
    if (!form.target_date) return toastError("Pick the date you need it by.");

    const payload = {
      ...form,
      name: form.name.trim(),
      target_amount: Number(form.target_amount),
      monthly_contribution: Number(form.monthly_contribution || 0),
      saved_amount: Number(form.saved_amount || 0),
      expected_return: Number(form.expected_return || 12),
      inflation_pct: Number(form.inflation_pct || 0),
    };

    setBusy(true);
    const res = editingId
      ? await putApiWithToken(api(`/goals/${editingId}`), payload)
      : await postApiWithToken(api("/goals"), payload);
    setBusy(false);

    if (res?.status) {
      // The server recomputes progress, the projection and the required monthly on every
      // save, so the edited card is replaced wholesale rather than patched field by field.
      setGoals((prev) =>
        editingId ? prev.map((g) => (g.id === editingId ? res.data : g)) : [...prev, res.data]
      );
      closeForm();
      toastSuccess(editingId ? "Goal updated" : "Goal saved");
    }
  };

  const closeForm = () => {
    setForm(BLANK);
    setEditingId(null);
    setShowForm(false);
    setStep(1);
  };

  const nextStep = (e) => {
    e.preventDefault();
    if (step === 1 && !form.name.trim()) return toastError("Give the goal a name.");
    if (step === 2 && !(Number(form.target_amount) > 0)) return toastError("Enter the amount you need.");
    if (step === 2 && !form.target_date) return toastError("Pick the date you need it by.");
    setStep(step + 1);
  };

  const startEdit = (goal) => {
    setForm({
      name: goal.name ?? "",
      type: goal.type ?? "custom",
      target_amount: goal.target_amount ?? "",
      // <input type="date"> only accepts YYYY-MM-DD; the API sends a full timestamp.
      target_date: String(goal.target_date || "").slice(0, 10),
      priority: goal.priority ?? "medium",
      monthly_contribution: goal.monthly_contribution ?? "",
      saved_amount: goal.saved_amount ?? "",
      expected_return: goal.expected_return ?? 12,
      inflation_pct: goal.inflation_pct ?? 0,
    });
    setEditingId(goal.id);
    setStep(1);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const contribute = async (goal, amount, mode = "add") => {
    const res = await postApiWithToken(api(`/goals/${goal.id}/contribute`), { amount, mode });
    if (res?.status) {
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.data : g)));
      toastSuccess(mode === "set" ? "Balance updated" : "Contribution recorded");
    }
  };

  // Audit #60 — store which holdings/SIPs fund this goal. Its value follows from them (the
  // sync above), so linking replaces the hand-entered balance rather than adding to it.
  const link = async (goal, links) => {
    const v = linkedValue(links, holdings);
    // Value them now only if the holdings have loaded; otherwise the sync above does it.
    const valued = links.length && bseHoldings && laravelOrders ? { saved_amount: v.value, invested_amount: v.invested } : {};
    const res = await putApiWithToken(
      api(`/goals/${goal.id}`),
      links.length ? { links, ...valued } : { links, invested_amount: null }
    );
    if (res?.status) {
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.data : g)));
      toastSuccess(links.length ? "Linked — the goal is now valued from these funds" : "Links removed");
    }
  };

  // The card's monthly box: save the figure the investor settled on.
  const saveMonthly = async (goal, monthly) => {
    const res = await putApiWithToken(api(`/goals/${goal.id}`), { monthly_contribution: monthly });
    if (res?.status) {
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.data : g)));
      toastSuccess("Monthly saving updated");
    }
  };

  const remove = async (id) => {
    await deleteApiWithToken(api(`/goals/${id}`));
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const field =
    "w-full border border-slate-200 rounded-md px-2 py-1.5 text-sm bg-white dark:bg-[var(--white-10)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)]";

  return (
    <div className="min-h-screen px-4 py-6 bg-white dark:bg-[#020617]">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-blue-900 dark:text-white">Goals</h1>
            <p className="text-xs text-slate-500 dark:text-[#94a3b8]">
              What you are saving for, how far along it is, and whether the plan still gets there.
            </p>
          </div>
          <button
            onClick={() => (showForm ? closeForm() : setShowForm(true))}
            className="inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-2 rounded-md"
          >
            <Plus size={14} /> New goal
          </button>
        </div>

        {showForm && (
          <form onSubmit={step < 3 ? nextStep : submit} className="rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-4 mb-6 grid md:grid-cols-3 gap-3">
            <ol className="md:col-span-3 flex gap-2 text-[11px] font-semibold" aria-label="Steps">
              {["Your goal", "Amount & date", "How you'll save"].map((t, i) => (
                <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={`px-2 py-1 rounded ${step === i + 1 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500 dark:bg-white/10"}`}>
                  {i + 1}. {t}
                </li>
              ))}
            </ol>

            {step === 1 && (
              <>
            <label className="text-xs text-slate-500 md:col-span-2">
              Goal
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Daughter's college" className={field} />
            </label>
            <label className="text-xs text-slate-500">
              Type
              <select
                value={form.type}
                // Client 2026-12-08 (mockup) — each type starts at its own inflation, education 9%.
                // Editing keeps the goal's stored rate: changing type is not changing the plan.
                onChange={(e) => setForm({ ...form, type: e.target.value, ...(editingId ? {} : { inflation_pct: TYPE_INFLATION[e.target.value] ?? 6 }) })}
                className={field}
              >
                {TYPES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-500">
              Priority
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={field}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
              </>
            )}
            {step === 2 && (
              <>
            <label className="text-xs text-slate-500">
              Amount needed
              <input type="number" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })} placeholder="2500000" className={field} />
            </label>
            <label className="text-xs text-slate-500">
              Needed by
              <input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className={field} />
            </label>
            <label className="text-xs text-slate-500">
              Inflation (% a year, 0 to ignore)
              <input type="number" min="0" max="15" step="0.5" value={form.inflation_pct} onChange={(e) => setForm({ ...form, inflation_pct: e.target.value })} className={field} />
            </label>
              </>
            )}
            {step === 3 && (
              <>
            <label className="text-xs text-slate-500">
              Saving each month
              <input type="number" value={form.monthly_contribution} onChange={(e) => setForm({ ...form, monthly_contribution: e.target.value })} placeholder="10000" className={field} />
            </label>
            <label className="text-xs text-slate-500">
              Already saved
              <input type="number" value={form.saved_amount} onChange={(e) => setForm({ ...form, saved_amount: e.target.value })} placeholder="0" className={field} />
            </label>
            <label className="text-xs text-slate-500">
              Expected return (% a year)
              <input type="number" step="0.5" value={form.expected_return} onChange={(e) => setForm({ ...form, expected_return: e.target.value })} className={field} />
            </label>
              </>
            )}

            {/* Client 2026-12-08 — the mockup's roadmap, live: every keystroke above redraws it. */}
            {step > 1 && formMath && Number(form.target_amount) > 0 && (
              <div className="md:col-span-3 space-y-2">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                  <Stat
                    icon={<Target size={13} />}
                    label={`Target in ${form.target_date.slice(0, 4)}${Number(form.inflation_pct) > 0 ? ` (at ${form.inflation_pct}% inflation)` : ""}`}
                    value={money(formMath.target)}
                  />
                  <Stat icon={<Wallet size={13} />} label="Already saved" value={money(form.saved_amount)} />
                  <Stat icon={<TrendingUp size={13} />} label={`Monthly SIP needed (${formMath.months} months)`} value={`${money(formMath.required)}/mo`} />
                  <Stat
                    icon={<TrendingUp size={13} />}
                    label={Number(form.monthly_contribution) > 0 ? `You reach, at ${money(form.monthly_contribution)}/mo` : "You reach, at the SIP needed"}
                    value={money(Number(form.monthly_contribution) > 0 ? formMath.projected : formMath.target)}
                  />
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-white/5 p-2">
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={goalPath(form, Number(form.monthly_contribution) > 0 ? Number(form.monthly_contribution) : formMath.required, formMath.months)} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                      <YAxis tickFormatter={inLakh} tick={{ fontSize: 10 }} width={52} stroke="#94a3b8" />
                      <Tooltip formatter={(v) => [money(v), "Value"]} contentStyle={{ backgroundColor: "#020617", border: "1px solid rgba(255,255,255,0.1)", color: "#e5e7eb", fontSize: 12 }} />
                      <ReferenceLine y={formMath.target} stroke="#94a3b8" strokeDasharray="5 4" label={{ value: "Target", fontSize: 10, fill: "#94a3b8", position: "insideTopLeft" }} />
                      <Line type="monotone" dataKey="value" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                  <p className="text-[11px] text-slate-400 px-1">At {form.expected_return || 0}% a year assumed return.</p>
                </div>
              </div>
            )}

            <div className="md:col-span-3 flex items-center gap-2">
              {step > 1 && (
                <button type="button" onClick={() => setStep(step - 1)} className="text-xs font-semibold text-slate-600 border border-slate-300 dark:border-[var(--border-color)] dark:text-[var(--text-primary)] px-4 py-2 rounded-md">
                  Back
                </button>
              )}
              {step < 3 ? (
                <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-md">
                  Next
                </button>
              ) : (
                <button type="submit" disabled={busy} className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-md disabled:opacity-50">
                  {busy ? "Saving…" : editingId ? "Update goal" : "Save goal"}
                </button>
              )}
              {editingId && (
                <button type="button" onClick={closeForm} className="text-xs font-semibold text-slate-500 hover:text-slate-700 px-3 py-2 dark:text-[var(--text-primary)]">
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        {/* Audit #59 — one monthly budget, split across the goals by priority, then need. */}
        {goals.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-4 mb-6 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="w-48 text-xs text-slate-500 dark:text-[#94a3b8]">
                Monthly budget for all goals
                <input
                  type="number"
                  min="0"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="25000"
                  className={field}
                />
              </label>
              {split && (
                <p className="text-xs text-slate-600 dark:text-[#94a3b8] pb-2">
                  Your goals need {money(split.totalNeed)} a month to land on target.
                </p>
              )}
            </div>

            {split && (
              <>
                {split.shortfall > 0 ? (
                  <p className="rounded-lg px-3 py-2 text-xs bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    This budget is {money(split.shortfall)} a month short. High-priority goals are funded first, so the
                    lower-priority ones below get less than they need — raise the budget, move a date out, or lower a target.
                  </p>
                ) : (
                  <p className="rounded-lg px-3 py-2 text-xs bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                    The budget covers every goal{split.spare > 0 ? `, with ${money(split.spare)} a month to spare` : ""}.
                  </p>
                )}
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400">
                      <th className="text-left font-medium py-1">Goal</th>
                      <th className="text-left font-medium">Priority</th>
                      <th className="text-right font-medium">Needs</th>
                      <th className="text-right font-medium">Suggested SIP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {split.rows.map((r) => (
                      <tr key={r.id} className="border-t border-slate-100 dark:border-[var(--border-color)] text-slate-600 dark:text-[#94a3b8]">
                        <td className="py-1">{r.name}</td>
                        <td className="capitalize">{r.priority}</td>
                        <td className="text-right">{money(r.need)}/mo</td>
                        <td className={`text-right font-semibold ${r.short > 0 ? "text-amber-600 dark:text-amber-400" : ""}`}>
                          {money(r.suggested)}/mo{r.short > 0 ? ` (${money(r.short)} short)` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : goals.length === 0 ? (
          <div className="min-h-[40vh] flex items-center justify-center">
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-[#94a3b8]">
                <Target size={26} />
              </span>
              <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">No goals yet</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-[#94a3b8] max-w-sm">
                Retirement, a house, an emergency fund — set the target and we will track it and tell you when it slips.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-4">
            {goals.map((g) => (
              <GoalCard
                key={g.id}
                goal={g}
                holdings={holdings}
                sips={sips}
                baskets={goalBaskets}
                otherLinks={goals.filter((o) => o.id !== g.id).flatMap((o) => (o.links || []).map((l) => ({ ...l, goal: o.name })))}
                suggested={split?.rows.find((r) => r.id === g.id)}
                onContribute={contribute}
                onLink={link}
                onSaveMonthly={saveMonthly}
                onEdit={startEdit}
                onRemove={remove}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function GoalCard({ goal, holdings, sips, baskets = [], otherLinks, suggested, onContribute, onLink, onSaveMonthly, onEdit, onRemove }) {
  const [amount, setAmount] = useState("");
  const [picking, setPicking] = useState(null); // the links being chosen, or null
  // The monthly box works like a calculator: type a figure and the projection follows.
  const saved = Math.round(Number(goal.monthly_contribution || 0));
  const [monthly, setMonthly] = useState(String(saved));
  useEffect(() => setMonthly(String(saved)), [saved]);
  const changed = Math.round(Number(monthly) || 0) !== saved;
  const live = goalMath({ ...goal, monthly_contribution: monthly });
  const projected = live ? live.projected : Number(goal.projected_amount || 0);
  const required = live ? live.required : Number(goal.required_monthly || 0);
  const target = live ? live.target : Number(goal.target_future || goal.target_amount || 0);
  const advice = !changed
    ? goal.advice
    : projected >= target
    ? `On track at ${money(monthly)} a month.`
    : `Short by ${money(target - projected)} at ${money(monthly)} a month — ${money(required)} a month would close it.`;
  const pct = Number(goal.progress_pct || 0);
  const links = goal.links || [];
  const linked = links.length > 0;
  const value = linkedValue(links, holdings);
  const chart = useMemo(() => planVsActual(goal.plan_curve || [], goal.history || []), [goal.plan_curve, goal.history]);
  const navigate = useNavigate();
  // Client 2026-10-09 — when the projection falls short of the target, say by how much the
  // SIP has to rise, and offer the one click that does it: a SIP (top-up / step-up) on the
  // goal's own linked scheme, pre-filled with the gap, through the normal BSE SIP flow.
  // Client G2 — Goal::shortfallMonthly() mirrors this for the alert email; change both together.
  const shortfall = goal.status === "achieved" ? 0 : Math.max(0, Math.round(required - (Number(monthly) || 0)));
  const stepUp = () => {
    const code = links[0]?.scheme_bse_code;
    navigate(`${code ? fundSipPath("", code) : "/mutual_fund/sip-setup"}?amount=${shortfall}`);
  };

  // QA I21 — the goal's basket. ponytail: remembered per browser like the budget above;
  // a goals.basket_id column if it has to follow the investor across devices.
  const basketKey = `wc_goal_basket_${goal.id}`;
  const [basketId, setBasketId] = useState(() => {
    try {
      return localStorage.getItem(basketKey) || "";
    } catch {
      return "";
    }
  });
  // Client 2026-12-08 — only the baskets of this goal's type are offered: a Marriage or
  // Education goal never shows "Retirement Fund". No basket for the type = no basket row,
  // until an admin creates one (Admin → Curated Baskets, Goal-Based, type word in the name).
  const typeBaskets = basketsForType(goal.type, baskets);
  const chosenBasket = typeBaskets.find((b) => String(b.id) === String(basketId)) || typeBaskets[0] || null;
  const pickBasket = (id) => {
    setBasketId(id);
    try {
      localStorage.setItem(basketKey, id);
    } catch {
      /* private mode: not remembered */
    }
  };
  const monthlyNeed = Math.round(required);
  const investBasket = () => navigate(`/invest/${chosenBasket.id}${monthlyNeed > 0 ? `?amount=${monthlyNeed}` : ""}`);

  // What can be linked: every holding (scheme + folio) and every active SIP (its scheme).
  const candidates = useMemo(
    () => [
      ...holdings
        .filter((h) => h.scheme_bse_code)
        .map((h) => ({
          scheme_bse_code: h.scheme_bse_code,
          folio: h.folio || null,
          label: `${titleCase(h.scheme_name)}${h.folio ? ` · folio ${h.folio}` : ""}`,
          kind: "holding",
        })),
      ...sips.map((s) => ({
        scheme_bse_code: s.schemeCode,
        folio: s.folio || null,
        label: `${s.schemeName} · SIP ${money(s.sipAmount)}/mo`,
        kind: "sip",
      })),
    ],
    [holdings, sips]
  );
  const sameLink = (a, b) => a.kind === b.kind && a.scheme_bse_code === b.scheme_bse_code && (a.folio || null) === (b.folio || null);

  return (
    <li className="rounded-xl border border-slate-200 dark:border-[var(--border-color)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 dark:text-white truncate">
            {goal.name}
            <span className="ml-2 text-[10px] uppercase font-semibold text-slate-400">{goal.priority}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-[#94a3b8]">
            {money(goal.saved_amount)} of {money(goal.target_amount)}
            {Number(goal.inflation_pct) > 0 && goal.target_future ? ` (${money(goal.target_future)} then, at ${goal.inflation_pct}% inflation)` : ""} · by{" "}
            {new Date(goal.target_date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })} · {goal.months_left} months left
          </p>
        </div>

        <span
          className={`text-[11px] font-semibold px-2 py-1 rounded-md shrink-0 ${
            goal.status === "achieved"
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15"
              : goal.on_track
              ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15"
              : "bg-amber-50 text-amber-700 dark:bg-amber-500/15"
          }`}
        >
          {goal.status === "achieved" ? "Achieved" : goal.on_track ? (goal.planned_now != null ? "On plan" : "On track") : goal.planned_now != null ? "Behind plan" : "Behind"}
        </span>
      </div>

      {shortfall > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold px-2 py-1 rounded-md bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300">
            Shortfall: Increase SIP by {money(shortfall)}/mo
          </span>
          <button
            type="button"
            onClick={stepUp}
            className="text-[11px] font-semibold px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white"
            title={links.length ? "Start a SIP for the gap in this goal's linked fund" : "Link a fund to this goal, or pick one to start the SIP"}
          >
            Top-up / Step-Up SIP
          </button>
        </div>
      )}

      {goal.status !== "achieved" && chosenBasket && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <label className="text-slate-500 dark:text-[#94a3b8]">
            Goal basket{" "}
            <select value={chosenBasket.id} onChange={(e) => pickBasket(e.target.value)} className="ml-1 border border-slate-200 rounded px-1 py-0.5 bg-white dark:bg-[var(--white-10)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)]">
              {typeBaskets.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={investBasket} className="font-semibold px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white">
            Invest{monthlyNeed > 0 ? ` ${money(monthlyNeed)}` : ""}
          </button>
        </div>
      )}

      <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full ${goal.on_track || goal.status === "achieved" ? "bg-emerald-500" : "bg-amber-500"}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      <p className="text-[11px] text-slate-400 mt-1">
        {pct}% of the way there
        {/* Audit #60 — progress against the stored plan, not a projection against the target. */}
        {goal.planned_now != null &&
          ` · the plan set on ${new Date(goal.plan.start_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} expects ${money(goal.planned_now)} by now${
            goal.behind_pct > 0 ? ` — ${goal.behind_pct}% behind` : " — you are level or ahead"
          }`}
      </p>

      {/* Audit #60 — value and return of the linked holdings. */}
      {linked && (
        <p className="mt-2 text-xs text-slate-600 dark:text-[#94a3b8]">
          Valued from {links.length} linked fund{links.length === 1 ? "" : "s"}
          {goal.returns &&
            `: ${goal.returns.amount >= 0 ? "+" : "−"}${money(Math.abs(goal.returns.amount))} (${goal.returns.pct >= 0 ? "+" : ""}${goal.returns.pct}%) on ${money(
              goal.invested_amount
            )} invested`}
          {value.atCost && value.count > 0 && " — part of it at cost, where no NAV is published"}.
        </p>
      )}

      <div className="mt-3 grid sm:grid-cols-3 gap-2 text-xs">
        <Stat icon={<TrendingUp size={13} />} label="Projected at target date" value={money(projected)} />
        <div className="rounded-lg bg-slate-50 dark:bg-white/5 px-3 py-2">
          <label className="flex items-center gap-1 text-[11px] text-slate-400">
            <Wallet size={13} /> Saving each month
          </label>
          <div className="flex items-center gap-1">
            <span className="font-semibold text-slate-900 dark:text-white">₹</span>
            <input
              type="number"
              min="0"
              step="500"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              aria-label={`Monthly saving for ${goal.name}`}
              className="w-full min-w-0 bg-transparent font-semibold text-slate-900 dark:text-white border-b border-dashed border-slate-300 dark:border-[var(--border-color)] focus:outline-none focus:border-blue-600"
            />
            <span className="text-slate-400">/mo</span>
          </div>
        </div>
        <Stat icon={<Target size={13} />} label="Needed to land on target" value={`${money(required)}/mo`} />
      </div>

      <p className="mt-2 text-xs text-slate-600 dark:text-[#94a3b8]">
        {advice}
        {changed && (
          <>
            {" "}
            <button type="button" onClick={() => onSaveMonthly(goal, Math.round(Number(monthly) || 0))} className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
              Save {money(monthly)}/mo
            </button>{" "}
            <button type="button" onClick={() => setMonthly(String(saved))} className="text-slate-400 hover:underline">
              Reset
            </button>
          </>
        )}
      </p>
      {suggested && (
        <p className="mt-1 text-xs text-slate-600 dark:text-[#94a3b8]">
          From your monthly budget: <b>{money(suggested.suggested)}/mo</b> as a SIP{suggested.short > 0 ? ` (${money(suggested.short)} short of what it needs)` : ""}.
        </p>
      )}

      {/* Audit #60 — the plan stored when the goal was set, against the values actually recorded. */}
      {chart.length > 1 && (
        <div className="mt-3 rounded-lg bg-slate-50 dark:bg-white/5 p-2">
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={chart} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="#94a3b8" />
              <YAxis tickFormatter={inLakh} tick={{ fontSize: 10 }} width={52} stroke="#94a3b8" />
              <Tooltip
                formatter={(v, name) => [money(v), name]}
                contentStyle={{ backgroundColor: "#020617", border: "1px solid rgba(255,255,255,0.1)", color: "#e5e7eb", fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="planned" name="Planned" stroke="#94a3b8" strokeDasharray="5 4" dot={false} connectNulls />
              <Line type="monotone" dataKey="actual" name="Actual" stroke="#10b981" strokeWidth={2} dot={{ r: 2 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {picking && (
        <div className="mt-3 rounded-lg border border-slate-200 dark:border-[var(--border-color)] p-3 space-y-2">
          <p className="text-xs font-semibold text-slate-600 dark:text-[#94a3b8]">Funds behind this goal</p>
          {candidates.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#94a3b8]">No mutual fund holdings or SIPs to link yet.</p>
          ) : (
            candidates.map((c) => {
              const taken = otherLinks.find((l) => linksOverlap(l, c));
              const checked = picking.some((p) => sameLink(p, c));
              return (
                <label key={`${c.kind}-${c.scheme_bse_code}-${c.folio}`} className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#94a3b8]">
                  <input
                    type="checkbox"
                    disabled={Boolean(taken)}
                    checked={checked}
                    onChange={() => setPicking(checked ? picking.filter((p) => !sameLink(p, c)) : [...picking, c])}
                  />
                  <span className={taken ? "opacity-50" : ""}>
                    {c.label}
                    {taken && ` — already funds "${taken.goal}"`}
                  </span>
                </label>
              );
            })
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onLink(goal, picking);
                setPicking(null);
              }}
              className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md"
            >
              Save links
            </button>
            <button type="button" onClick={() => setPicking(null)} className="text-xs font-semibold text-slate-500 hover:text-blue-600 px-2">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {/* A linked goal's balance is its funds' value; adding to it by hand would double count. */}
        {!linked && (
          <>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Add amount"
              aria-label={`Add to ${goal.name}`}
              className="w-32 border border-slate-200 rounded-md px-2 py-1 text-sm bg-white dark:bg-[var(--white-10)] dark:border-[var(--border-color)] dark:text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                if (!(Number(amount) > 0)) return toastError("Enter an amount.");
                onContribute(goal, Number(amount));
                setAmount("");
              }}
              className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-md"
            >
              Add
            </button>
          </>
        )}

        {/* Audit #60 — replaces "Use my portfolio value", which set the goal to the WHOLE
            portfolio: link the holdings and SIPs that are actually for this goal. */}
        <button
          type="button"
          onClick={() => setPicking(links.map((l) => ({ ...l, folio: l.folio || null })))}
          className="inline-flex items-center gap-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-[#94a3b8] px-3 py-1.5 rounded-md"
        >
          <Link2 size={13} /> {linked ? "Change linked funds" : "Link funds"}
        </button>

        <button
          type="button"
          onClick={() => onEdit(goal)}
          aria-label={`Edit ${goal.name}`}
          title="Edit this goal"
          className="ml-auto text-slate-400 hover:text-blue-600"
        >
          <Pencil size={15} />
        </button>

        <button type="button" onClick={() => onRemove(goal.id)} aria-label="Delete goal" className="text-slate-400 hover:text-rose-600">
          <Trash2 size={15} />
        </button>
      </div>
    </li>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-white/5 px-3 py-2">
      <p className="flex items-center gap-1 text-[11px] text-slate-400">
        {icon} {label}
      </p>
      <p className="font-semibold text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}
