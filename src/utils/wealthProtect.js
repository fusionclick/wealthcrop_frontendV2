// QA I11 — the "Wealth & Protect" menu, column by column as in the client's mock-up
// (pre-login-wealth-protect-menu). Wealthcrop sells none of these products yet, so each one
// opens its row on a single honest landing page (/wealth-protect#<id>) instead of a page with
// made-up rates or listings. The mock-up's yield and approval-time claims are left out for the
// same reason. Items with `to` open a calculator that already exists.
// Each `desc` is a short paragraph so a signed-out visitor learns what the product is.
export const WEALTH_PROTECT = [
  {
    id: "fixed-income",
    title: "Fixed Income",
    subtitle: "Deposits & Bonds",
    items: [
      {
        id: "corporate-fd",
        title: "Corporate Fixed Deposits",
        desc: "Fixed deposits issued by companies and NBFCs and rated by agencies such as CRISIL or ICRA. They usually pay more than bank FDs, but they are not covered by DICGC deposit insurance, so the rating matters.",
      },
      {
        id: "bonds",
        title: "Government & Corporate Bonds",
        desc: "Bonds pay a fixed coupon until they mature. Government securities carry sovereign backing; corporate bonds pay more in return for the issuer's credit risk.",
      },
      {
        id: "sgb",
        title: "Sovereign Gold Bonds (SGB)",
        desc: "Bonds issued by the RBI for the Government of India and priced in grams of gold. They pay a fixed yearly interest on top of any rise in the gold price.",
      },
    ],
  },
  {
    id: "retirement",
    title: "Retirement & NPS",
    subtitle: "Pension Corpus & Tax Saving",
    items: [
      {
        id: "nps",
        title: "National Pension System (NPS)",
        desc: "A PFRDA-regulated pension account that invests in equity, corporate bonds and government securities until you retire. Under the old tax regime, contributions earn an extra deduction of up to ₹50,000 under Section 80CCD(1B).",
      },
      {
        id: "annuities",
        title: "Immediate & Deferred Annuities",
        desc: "Turn a lump sum into a pension paid by an insurer for life. An immediate annuity starts paying at once; a deferred annuity starts on a date you choose.",
      },
      { title: "Retirement Calculator", desc: "Estimate the corpus you need.", to: "/calculator/retirement-calculator" },
    ],
  },
  {
    id: "insurance",
    title: "Insurance",
    subtitle: "Life, Health & Assets",
    items: [
      {
        id: "term-life",
        title: "Term Life Insurance",
        desc: "Pure protection: a large life cover for a low premium, paid to your family if you die during the policy term. There is no maturity payout.",
      },
      {
        id: "health",
        title: "Health & Critical Illness",
        desc: "Pays hospital bills, cashless at network hospitals, for you alone or your whole family on a floater plan. Critical-illness cover pays a lump sum when a listed illness is diagnosed.",
      },
      {
        id: "motor-travel",
        title: "Motor & Travel Cover",
        desc: "Third-party cover is mandatory by law for every car and two-wheeler; a comprehensive policy also pays for damage to your own vehicle. Travel cover handles medical emergencies and trip problems abroad.",
      },
    ],
  },
  {
    id: "credit",
    title: "Credit Solutions",
    subtitle: "Loans & Liquidity",
    items: [
      {
        id: "lamf",
        title: "Loan Against Mutual Funds",
        desc: "Pledge your mutual fund units to a lender and borrow against them instead of selling. Your units stay invested while you repay the loan.",
      },
      {
        id: "personal-credit",
        title: "Personal & Business Credit",
        desc: "Personal loans and business credit from partner banks and NBFCs, with a tenure chosen to suit your repayments.",
      },
      { title: "EMI Calculator", desc: "Plan a loan's monthly instalment.", to: "/calculator/emi-calculator" },
    ],
  },
];

export const wealthProtectPath = (item) => item.to || `/wealth-protect#${item.id}`;
