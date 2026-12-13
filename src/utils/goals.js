/**
 * Goals — the arithmetic the Goals page does itself. Projections, the stored plan and the
 * planned curve all come from the server (Goal.php), because alerts:run emails from the same
 * numbers; these only combine what the server sent with what the browser alone can see.
 */

const PRIORITY_ORDER = ["high", "medium", "low"];

/**
 * Audit #59 — one monthly budget, split across the goals: high priority first, then medium,
 * then low, each goal asking for the SIP the server says lands it on target
 * (`required_monthly`). Inside a priority that the budget cannot fully cover, the money is
 * shared in proportion to need, so no goal at that level is starved for another.
 *
 * Achieved and archived goals ask for nothing. Money left over is reported, not spread
 * around: putting more into a goal than it needs is a choice for the investor, not a default.
 */
export function splitBudget(goals = [], budget = 0) {
  const total = Math.max(0, Number(budget) || 0);
  const need = (g) => Math.max(0, Number(g.required_monthly) || 0);
  const open = goals.filter((g) => g.status !== "achieved" && g.status !== "archived");

  let left = total;
  const rows = [];
  for (const priority of PRIORITY_ORDER) {
    const group = open.filter((g) => (PRIORITY_ORDER.includes(g.priority) ? g.priority : "medium") === priority);
    const groupNeed = group.reduce((a, g) => a + need(g), 0);
    const share = Math.min(left, groupNeed);
    for (const g of group) {
      const suggested = groupNeed > 0 ? Math.round((share * need(g)) / groupNeed) : 0;
      rows.push({ id: g.id, name: g.name, priority, need: Math.round(need(g)), suggested, short: Math.round(need(g)) - suggested });
    }
    left -= share;
  }

  const totalNeed = Math.round(open.reduce((a, g) => a + need(g), 0));
  return {
    rows,
    totalNeed,
    shortfall: Math.max(0, totalNeed - Math.round(total)),
    spare: Math.max(0, Math.round(left)),
  };
}

const sameScheme = (a, b) =>
  String(a || "").trim().toUpperCase() !== "" && String(a || "").trim().toUpperCase() === String(b || "").trim().toUpperCase();

/** Does this link point at this holding? A SIP link names a scheme only, so every folio of it counts. */
export const linkMatches = (link, holding) =>
  sameScheme(link?.scheme_bse_code, holding?.scheme_bse_code) &&
  (!link.folio || String(holding.folio || "").trim() === String(link.folio).trim());

/**
 * Do two links reach the same money? Then one of them must go: a holding linked to two goals
 * would be counted in both, and each goal would look further along than the money allows.
 */
export const linksOverlap = (a, b) =>
  sameScheme(a?.scheme_bse_code, b?.scheme_bse_code) &&
  (!a.folio || !b.folio || String(a.folio).trim() === String(b.folio).trim());

/**
 * Audit #60 — the value of the holdings linked to a goal: today's value where a NAV priced
 * it, its cost where none did (the MF dashboard's rule), and what it all cost — so the goal
 * can show its own return. `atCost` says when part of the value is only the cost.
 */
export function linkedValue(links = [], holdings = []) {
  const matched = holdings.filter((h) => links.some((l) => linkMatches(l, h)));
  const value = matched.reduce((a, h) => a + (Number(h.current_value) || Number(h.inv_amo) || 0), 0);
  const invested = matched.reduce((a, h) => a + (Number(h.inv_amo) || 0), 0);

  return {
    value: Math.round(value * 100) / 100,
    invested: Math.round(invested * 100) / 100,
    count: matched.length,
    atCost: matched.some((h) => !(Number(h.current_value) > 0)),
  };
}

/**
 * Audit #60 — the planned curve (server) and the recorded values (server history) on one
 * monthly axis for the chart. A month with several recorded values shows the last one.
 */
export function planVsActual(planCurve = [], history = []) {
  const byMonth = new Map();
  for (const p of planCurve) byMonth.set(p.d.slice(0, 7), { month: p.d.slice(0, 7), planned: p.v });
  for (const h of history) {
    const month = h.d.slice(0, 7);
    byMonth.set(month, { ...(byMonth.get(month) || { month }), actual: h.v });
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * Goal.php's calculator (monthsLeft, targetFuture, projectedAmount, requiredMonthly), so the
 * card and the form answer while the investor types, like the calculators do.
 * ponytail: a copy of Goal.php — change both together. The server's numbers still drive the
 * alert emails, and they replace these the moment the goal is saved.
 */
export function goalMath(g, now = new Date()) {
  const [y, m, d] = String(g?.target_date || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = (new Date(y, m - 1, d) - today) / 86400000;
  const months = Math.max(0, Math.round(days / 30.4375));
  const saved = Number(g.saved_amount) || 0;
  const monthly = Number(g.monthly_contribution) || 0;
  const rate = (Number(g.expected_return) || 0) / 1200;
  const inflation = Number(g.inflation_pct) || 0;
  const target = (Number(g.target_amount) || 0) * (inflation > 0 ? (1 + inflation / 100) ** Math.max(0, days / 365.25) : 1);

  if (months === 0) return { months, target, projected: saved, required: Math.max(0, target - saved) };

  const growth = (1 + rate) ** months;
  const annuity = rate > 0 ? (growth - 1) / rate : months;
  const gap = target - saved * growth;
  return { months, target, projected: saved * growth + monthly * annuity, required: gap > 0 ? gap / annuity : 0 };
}

// The curated baskets that suit a goal type, matched on the basket's name. A type with no
// basket of its own (or "Something else") gets none: never another goal's basket.
const TYPE_BASKET = {
  retirement: /retire|pension/i,
  education: /educat|child|school|college/i,
  vacation: /vacation|travel|holiday/i,
  purchase: /house|home|car|purchase/i,
  emergency: /emergenc|liquid/i,
};
export const basketsForType = (type, baskets = []) => baskets.filter((b) => TYPE_BASKET[type]?.test(b.name || ""));

/** Year-by-year value of savings plus a monthly SIP, for the goal wizard's trajectory chart. */
export function goalPath(g, sip, months) {
  const rate = (Number(g.expected_return) || 0) / 1200;
  const saved = Number(g.saved_amount) || 0;
  const at = (k) => {
    const growth = (1 + rate) ** k;
    return Math.round(saved * growth + sip * (rate > 0 ? (growth - 1) / rate : k));
  };
  const points = [];
  for (let k = 0; k < months; k += 12) points.push({ label: `Year ${k / 12}`, value: at(k) });
  points.push({ label: months % 12 ? `${months} mo` : `Year ${months / 12}`, value: at(months) });
  return points;
}
