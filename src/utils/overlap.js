// Fund portfolio overlap: how much two schemes hold in common, from their disclosed holdings.
// Overlap % = sum over common securities of min(weight in A, weight in B) — the share of either
// portfolio that is the same money in the same securities.
// ponytail: matched on the normalised security name (the disclosures carry no ISIN per
// holding); add ISIN matching if the holdings feed starts sending one.

const NOT_A_SECURITY = /\b(treps|tri-?party|reverse repo|net current|cash|margin|receivable|payable)\b/i;

const norm = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/\b(ltd|limited|inc|corp|corporation|co)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const weights = (holdings = []) => {
  const m = new Map();
  for (const h of holdings) {
    if (!h?.name || NOT_A_SECURITY.test(h.name)) continue;
    const k = norm(h.name);
    if (!k) continue;
    const prev = m.get(k) || { name: h.name, pct: 0 };
    m.set(k, { name: prev.name, pct: prev.pct + (Number(h.pct) || 0) });
  }
  return m;
};

export function holdingsOverlap(a = [], b = []) {
  const wa = weights(a);
  const wb = weights(b);
  const common = [];
  for (const [k, x] of wa) {
    const y = wb.get(k);
    if (y) common.push({ name: x.name, a: x.pct, b: y.pct, shared: Math.min(x.pct, y.pct) });
  }
  common.sort((p, q) => q.shared - p.shared);
  const pct = common.reduce((s, c) => s + c.shared, 0);
  return { pct: Math.round(pct * 100) / 100, common };
}

/**
 * QA I24 — "Check Stock Overlap" across an investor's funds (e.g. a CAS import).
 * funds: [{ name, holdings }]. Returns every pair's overlap (highest first) and the stocks held
 * by two or more of the funds, with each fund's weight in it.
 */
export function stockOverlap(funds = []) {
  const withData = funds.filter((f) => f.holdings?.length);
  const pairs = [];
  for (let i = 0; i < withData.length; i++) {
    for (let j = i + 1; j < withData.length; j++) {
      pairs.push({ a: withData[i].name, b: withData[j].name, pct: holdingsOverlap(withData[i].holdings, withData[j].holdings).pct });
    }
  }
  pairs.sort((p, q) => q.pct - p.pct);

  const byStock = new Map();
  for (const f of withData) {
    for (const [k, w] of weights(f.holdings)) {
      const s = byStock.get(k) || { name: w.name, funds: [] };
      s.funds.push({ fund: f.name, pct: w.pct });
      byStock.set(k, s);
    }
  }
  const stocks = [...byStock.values()]
    .filter((s) => s.funds.length > 1)
    .sort((p, q) => q.funds.length - p.funds.length || q.funds.reduce((t, x) => t + x.pct, 0) - p.funds.reduce((t, x) => t + x.pct, 0));

  return { checked: withData.length, pairs, stocks };
}
