// Client 2026-12-09 — "Goal & Dip Check" (wealthcrop-goal-dip-check-calculator.html), ported
// as-is: 1,000 seeded yearly trials per asset mix, each year capped at the mix's illustrative
// CAGR, plus an optional market dip overlaid on the median path a third of the way in.
// Amounts are in lakh, as in the mockup.

export const PRESETS = {
  EQUITY: { label: "Equity", cagrCap: 0.1264, sigma: 0.145 },
  HYBRID: { label: "Hybrid", cagrCap: 0.1128, sigma: 0.11 },
  MULTI: { label: "Multi-Asset", cagrCap: 0.098, sigma: 0.085 },
  DEBT: { label: "Debt", cagrCap: 0.0695, sigma: 0.035 },
};

// key, drop, recovery years, label, and the advanced card's title / note / colour.
export const SHOCKS = [
  { key: "covid", drop: 0.384, rec: 1, label: "2020 COVID (-38.4%)", title: "2020 COVID Crash", note: "-38.4% • ~7 mo recovery", tone: "red" },
  { key: "gfc", drop: 0.517, rec: 2, label: "2008 GFC (-51.7%)", title: "2008 Financial Crisis", note: "-51.7% • ~25 mo recovery", tone: "red" },
  { key: "dotcom", drop: 0.445, rec: 3, label: "2000 Tech (-44.5%)", title: "2000 Tech Bubble", note: "-44.5% • ~36 mo recovery", tone: "amber" },
  { key: "ratehike", drop: 0.12, rec: 1, label: "RBI Rate Hike (-12%)", title: "RBI Rate Hike Shock", note: "-12.0% duration dip", tone: "blue" },
  { key: "inflation", drop: 0.2, rec: 2, label: "CPI Inflation Drag", title: "High Inflation Drag", note: "-20.0% real purchasing cut", tone: "amber" },
  { key: "oil", drop: 0.22, rec: 1, label: "Oil & War Shock (-22%)", title: "Oil & Geopolitical", note: "-22.0% • ~12 mo recovery", tone: "red" },
  { key: "instant25", drop: 0.25, rec: 1, label: "Instant -25% Drop", title: "Instant -25% Test", note: "Mid-horizon correction", tone: "purple" },
  { key: "sideways", drop: 0.15, rec: 3, label: "3-Yr Sideways Market", title: "3-Yr Sideways Market", note: "Flat cycle + SIP units", tone: "slate" },
];
// The three quick chips under the chart (their own labels, same shocks).
export const QUICK = [
  { key: "instant25", chip: "-25% Dip", label: "-25% Correction" },
  { key: "covid", chip: "2020 Crash", label: "2020 Crash (-38%)" },
  { key: "sideways", chip: "3-Yr Flat", label: "3-Yr Flat Market" },
];

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextGaussian(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export const fmtAmt = (lakh) => (lakh >= 100 ? `₹${(lakh / 100).toFixed(2)} Cr` : `₹${lakh.toFixed(2)} Lakh`);
export const fmtShort = (lakh) => (lakh >= 100 ? `₹${(lakh / 100).toFixed(1)} Cr` : `₹${lakh.toFixed(1)} L`);

/** sip in ₹/month, lump and target in lakh. `shock` = {drop, rec} or null. */
export function simulateGoalDip({ preset: key = "EQUITY", sip, lump, years, target, shock = null, startYear = new Date().getFullYear() }) {
  const preset = PRESETS[key];
  const TRIALS = 1000;
  const rng = mulberry32(297008 + years * 17 + key.charCodeAt(0));
  const buckets = Array.from({ length: years + 1 }, () => []);
  const annualSipLakh = (sip * 12) / 100000;
  const medianMu = preset.cagrCap * 0.82;
  let hits = 0;

  for (let t = 0; t < TRIALS; t++) {
    let w = lump;
    buckets[0].push(w);
    for (let y = 1; y <= years; y++) {
      const r = Math.max(-0.45, Math.min(preset.cagrCap * 1.15, medianMu + preset.sigma * nextGaussian(rng)));
      w = Math.max(0, (w + annualSipLakh * 0.5) * (1 + r) + annualSipLakh * 0.5);
      const capW = lump * Math.pow(1 + preset.cagrCap, y) + annualSipLakh * ((Math.pow(1 + preset.cagrCap, y) - 1) / preset.cagrCap);
      w = Math.min(w, capW);
      buckets[y].push(w);
    }
    if (w >= target) hits++;
  }

  const labels = [], p10 = [], p50 = [], p90 = [], dip = [];
  const shockYear = Math.max(1, Math.min(years - 1, Math.floor(years / 3)));
  for (let y = 0; y <= years; y++) {
    labels.push(String(startYear + y));
    const s = buckets[y].slice().sort((a, b) => a - b);
    const v50 = s[Math.floor(TRIALS * 0.5)];
    p10.push(s[Math.floor(TRIALS * 0.1)]);
    p50.push(v50);
    p90.push(s[Math.floor(TRIALS * 0.9)]);
    if (shock) {
      if (y < shockYear) dip.push(v50);
      else if (y === shockYear) dip.push(v50 * (1 - shock.drop));
      else if (y <= shockYear + shock.rec) dip.push(v50 * (1 - shock.drop * (1 - (y - shockYear) / (shock.rec + 1))));
      else dip.push(v50 * (1 - shock.drop * 0.12));
    }
  }
  return { labels, p10, p50, p90, dip, invested: lump + (sip * 12 * years) / 100000, reach: (hits / TRIALS) * 100 };
}
