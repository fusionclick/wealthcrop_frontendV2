// Mutual fund NAV is published once per business day, so "hourly" has no source
// data. These are the real resolutions BSE/AMFI NAV supports.
export const RANGES = { "1W": 7, "1M": 30, "3M": 90, "6M": 180, "1Y": 365, "3Y": 1095, "5Y": 1825, "10Y": 3650, ALL: Infinity };
export const INTERVALS = { D: "Daily", W: "Weekly", M: "Monthly" };

/**
 * How many days of NAV this fund actually has.
 *
 * A "10Y" button on a fund that listed in 2021 would quietly draw four years and label them
 * a decade. Ranges wider than the history are disabled instead, which is the same rule the
 * interval buttons already follow.
 */
export function spanDays(series = []) {
  const rows = series.filter((d) => d?.timestamp && Number(d.nav) > 0);
  if (rows.length < 2) return 0;
  return (rows[rows.length - 1].timestamp - rows[0].timestamp) / 86400;
}

/**
 * A cumulative % turned into the annual rate that compounds to it.
 *
 * Returns null where the maths does not exist, rather than NaN: a total of -100% or worse is
 * a root of zero or of a negative, and a window of no length divides by zero. Callers show
 * the cumulative figure instead — which is what the compare table's "Since" column does.
 */
export function annualise(totalPct, years) {
  if (totalPct == null || !(years > 0)) return null;
  const growth = 1 + totalPct / 100;
  if (!(growth > 0)) return null;
  return (Math.pow(growth, 1 / years) - 1) * 100;
}

/**
 * Rebase a window to its first point.
 *
 * "absolute" = cumulative % change since the start of the window — the line starts at 0%.
 * "cagr"     = that same growth annualised. It only starts once a full year has elapsed
 *              inside the window, because annualising three weeks turns a 3% move into
 *              several hundred percent "p.a." and that number is noise wearing a suit.
 */
export function toReturnSeries(rows = [], mode = "absolute") {
  if (rows.length < 2) return [];
  const base = Number(rows[0].nav);
  if (!(base > 0)) return [];
  const t0 = rows[0].timestamp;
  const out = [];
  for (const p of rows) {
    const ratio = Number(p.nav) / base;
    if (!(ratio > 0)) continue;
    if (mode === "cagr") {
      const years = (p.timestamp - t0) / (86400 * 365);
      if (years < 1) continue;
      out.push({ ...p, value: (Math.pow(ratio, 1 / years) - 1) * 100 });
    } else {
      out.push({ ...p, value: (ratio - 1) * 100 });
    }
  }
  return out;
}

const startOfWeek = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x.getTime();
};
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1).getTime();

/** YYYY-MM-DD -> unix seconds, at the given edge of that local day. */
const dayBound = (date, edge) => {
  if (!date) return null;
  const ms = Date.parse(edge === "end" ? `${date}T23:59:59` : `${date}T00:00:00`);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
};

/**
 * Slice the series to `range`, then keep the last NAV of each interval bucket.
 *
 * `span` ({from, to} as YYYY-MM-DD) overrides `range` when either side is given —
 * that is an explicit date filter, so it returns exactly what falls inside the window
 * with **no** short-slice fallback: showing the last 30 days when someone asked for a
 * week in 2019 would be a lie, an empty chart is the honest answer.
 */
export function bucketSeries(series = [], range = "1Y", interval = "D", span = null) {
  const rows = series.filter((d) => d && d.timestamp && Number(d.nav) > 0);
  if (!rows.length) return [];

  const from = dayBound(span?.from, "start");
  const to = dayBound(span?.to, "end");
  let slice;
  if (from || to) {
    slice = rows.filter((d) => (!from || d.timestamp >= from) && (!to || d.timestamp <= to));
  } else {
    const days = RANGES[range] ?? 365;
    const cut = rows[rows.length - 1].timestamp - days * 86400;
    slice = days === Infinity ? rows : rows.filter((d) => d.timestamp >= cut);
    if (slice.length < 2) slice = rows.slice(-Math.min(rows.length, 30));
  }
  if (interval === "D") return slice;

  const bucketOf = interval === "W" ? startOfWeek : startOfMonth;
  const byBucket = new Map();
  slice.forEach((d) => byBucket.set(bucketOf(new Date(d.timestamp * 1000)), d));
  return [...byBucket.values()].sort((a, b) => a.timestamp - b.timestamp);
}

export const fmtLabel = (ts, interval) => {
  const d = new Date(ts * 1000);
  if (interval === "M") return d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" });
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
};
