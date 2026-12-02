// QA I11 — the "Wealth & Protect" menu, column by column as in the client's mock-up
// (pre-login-wealth-protect-menu). Wealthcrop sells none of these products yet, so each one
// opens its row on a single honest landing page (/wealth-protect#<id>) instead of a page with
// made-up rates or listings. The mock-up's yield and approval-time claims are left out for the
// same reason. Items with `to` open a calculator that already exists.
export const WEALTH_PROTECT = [
  {
    id: "fixed-income",
    title: "Fixed Income",
    subtitle: "Deposits & Bonds",
    items: [
      { id: "corporate-fd", title: "Corporate Fixed Deposits", desc: "Fixed deposits from rated companies." },
      { id: "bonds", title: "Government & Corporate Bonds", desc: "Fixed-rate bonds and sovereign yields." },
      { id: "sgb", title: "Sovereign Gold Bonds (SGB)", desc: "Government bonds linked to the gold price." },
    ],
  },
  {
    id: "retirement",
    title: "Retirement & NPS",
    subtitle: "Pension Corpus & Tax Saving",
    items: [
      { id: "nps", title: "National Pension System (NPS)", desc: "Retirement savings with tax benefits." },
      { id: "annuities", title: "Immediate & Deferred Annuities", desc: "A pension paid out for life." },
      { title: "Retirement Calculator", desc: "Estimate the corpus you need.", to: "/calculator/retirement-calculator" },
    ],
  },
  {
    id: "insurance",
    title: "Insurance",
    subtitle: "Life, Health & Assets",
    items: [
      { id: "term-life", title: "Term Life Insurance", desc: "Pure protection cover for your family." },
      { id: "health", title: "Health & Critical Illness", desc: "Hospitalisation and family floater plans." },
      { id: "motor-travel", title: "Motor & Travel Cover", desc: "Car, two-wheeler and overseas travel." },
    ],
  },
  {
    id: "credit",
    title: "Credit Solutions",
    subtitle: "Loans & Liquidity",
    items: [
      { id: "lamf", title: "Loan Against Mutual Funds", desc: "Borrow against your units without redeeming." },
      { id: "personal-credit", title: "Personal & Business Credit", desc: "Loans from partner lenders." },
      { title: "EMI Calculator", desc: "Plan a loan's monthly instalment.", to: "/calculator/emi-calculator" },
    ],
  },
];

export const wealthProtectPath = (item) => item.to || `/wealth-protect#${item.id}`;
