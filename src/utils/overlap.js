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
