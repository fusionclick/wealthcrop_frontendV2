// Client demo — /reports?demo=1 renders this sample portfolio instead of the investor's own,
// with a "Sample data" banner, so the page can be shown from an account with no orders.
// ponytail: static fixture; nothing here is sent anywhere or mixed with real data.
const o = (id, date, type, scheme, units, nav) => ({
  id, date, type, status: "ALLOTTED", units, nav, amount: units * nav, folio: scheme.folio,
  scheme_name: scheme.name, scheme_bse_code: scheme.code,
});

const FLEXI = { code: "DEMO-FLEXI", name: "Sample Flexi Cap Fund - Regular Plan - Growth", folio: "DEMO/1001", category: "Equity • Flexi Cap", nav: 95 };
const ELSS = { code: "DEMO-ELSS", name: "Sample ELSS Tax Saver Fund - Regular Plan - Growth", folio: "DEMO/1002", category: "Equity • ELSS", nav: 58 };
const LIQUID = { code: "DEMO-LIQ", name: "Sample Liquid Fund - Regular Plan - Growth", folio: "DEMO/1003", category: "Debt • Liquid", nav: 3980 };

export const DEMO_ORDERS = [
  o("d1", "2023-04-12", "P", FLEXI, 500, 55),
  o("d2", "2023-12-20", "P", ELSS, 1000, 42),
  o("d3", "2024-01-15", "P", FLEXI, 400, 64),
  o("d4", "2024-12-18", "P", ELSS, 800, 50),
  o("d5", "2025-03-10", "P", FLEXI, 200, 78),
  o("d6", "2026-06-05", "P", LIQUID, 20, 3900),
  o("d7", "2026-08-20", "R", FLEXI, 600, 92),
  o("d8", "2026-10-01", "R", LIQUID, 10, 3950),
];

// Units still held × today's sample NAV — what the page values open lots at.
export const DEMO_HOLDINGS = [[FLEXI, 500], [ELSS, 1800], [LIQUID, 10]].map(([s, units]) => ({
  scheme_bse_code: s.code, scheme_name: s.name, scheme_category: s.category, units, current_value: units * s.nav,
}));
