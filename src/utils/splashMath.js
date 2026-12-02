import { CESS, ruleOn } from "./taxlots.js";

// The /app splash carousel's illustrations (QA M6). Local maths only — no fund, NAV or
// scheme data — and the splash labels every number as an illustration.

/** A monthly amount split across equity and gold, with debt taking the rest. */
export const allocate = (amount, equityPct, goldPct) => {
  const equity = Math.min(100, Math.max(0, Math.round(Number(equityPct) || 0)));
  const gold = Math.min(100 - equity, Math.max(0, Math.round(Number(goldPct) || 0)));
  const rupees = (pct) => Math.round((amount * pct) / 100);
  return [
    { key: "equity", label: "Equity", pct: equity, amount: rupees(equity) },
    { key: "debt", label: "Debt", pct: 100 - equity - gold, amount: rupees(100 - equity - gold) },
    { key: "gold", label: "Gold", pct: gold, amount: rupees(gold) },
  ];
};

// ponytail: one typical equity-fund load (1% within a year). Each scheme's SID decides the real one.
export const EXIT_LOAD = { pct: 0.01, withinMonths: 12 };

/**
 * A lump sum in an equity-oriented fund, redeemed after `months` at an assumed CAGR: the
 * exit load, then capital-gains tax under today's rules from taxlots.js (STCG up to 12
 * months, LTCG above them with the yearly exemption), cess included. Exit load is a
 * transfer expense, so it comes off the gain before tax.
 */
export const exitEstimate = ({ invested, months, cagr, on = new Date() }) => {
  const rule = ruleOn(on).equity;
  const value = Math.round(invested * Math.pow(1 + cagr / 100, months / 12));
  const load = months < EXIT_LOAD.withinMonths ? Math.round(value * EXIT_LOAD.pct) : 0;
  const gain = Math.max(0, value - load - invested);
  const longTerm = months > rule.longAfterMonths;
  const taxable = longTerm ? Math.max(0, gain - rule.exemption) : gain;
  const rate = longTerm ? rule.ltcg : rule.stcg;
  return { value, load, gain, longTerm, rate, exemption: rule.exemption, tax: Math.round(taxable * rate * (1 + CESS)) };
};
