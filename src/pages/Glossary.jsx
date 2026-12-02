import { useState } from "react";

// Audit #30 — a plain-language glossary of the terms investors meet on this platform. Tax
// figures match the ones the calculators use (utils/taxlots.js, HomeSections TaxShield).
export const TERMS = [
  ["AMC (Asset Management Company)", "The fund house that runs a mutual fund's schemes and invests the money pooled from investors."],
  ["AUM (Assets Under Management)", "The total market value of the money a scheme (or a fund house) manages."],
  ["NAV (Net Asset Value)", "The value of one unit of a scheme: its assets minus liabilities, divided by the units outstanding. Published every business day."],
  ["Units", "What you receive when you invest. Amount invested ÷ applicable NAV = units allotted."],
  ["Folio number", "Your account number with a fund house. Holdings in that AMC's schemes sit under it."],
  ["SIP (Systematic Investment Plan)", "Investing a fixed amount at regular intervals, usually monthly, instead of all at once."],
  ["Step-Up SIP", "A SIP whose instalment rises by a set amount at a set interval, for example ₹500 more every year."],
  ["Lumpsum", "A one-time investment of the full amount."],
  ["STP (Systematic Transfer Plan)", "Moving a fixed amount at regular intervals from one scheme to another scheme of the same fund house."],
  ["SWP (Systematic Withdrawal Plan)", "Redeeming a fixed amount at regular intervals from a scheme."],
  ["Redemption", "Selling units back to the fund house at the applicable NAV."],
  ["Switch", "Redeeming from one scheme and investing in another scheme of the same fund house in one transaction."],
  ["Regular plan", "The plan of a scheme bought through a distributor. Its expense ratio includes the distributor's commission."],
  ["Direct plan", "The plan of a scheme bought directly from the fund house, with no distributor commission and so a lower expense ratio."],
  ["Growth option", "Gains stay invested and are reflected in the NAV; nothing is paid out."],
  ["IDCW (Income Distribution cum Capital Withdrawal)", "An option that may pay out part of the scheme's money to investors. The payout comes out of the NAV and is not guaranteed."],
  ["Expense ratio (TER)", "The yearly cost of running a scheme, as a percentage of its assets. It is deducted from the scheme before the NAV is declared."],
  ["Exit load", "A charge on redeeming units before a stated period, as a percentage of the redemption value."],
  ["Lock-in", "A period during which units cannot be redeemed, such as 3 years for ELSS."],
  ["ELSS (Equity Linked Savings Scheme)", "An equity scheme with a 3-year lock-in whose investment can be claimed for deduction under Section 80C in the old tax regime."],
  ["Riskometer", "SEBI's six-level risk label on every scheme: Low, Low to Moderate, Moderate, Moderately High, High, Very High."],
  ["Risk profile", "Your own capacity and willingness to take risk, from the risk questionnaire. Orders are checked against it."],
  ["SID / SAI / KIM", "Scheme Information Document, Statement of Additional Information and Key Information Memorandum: the scheme's offer documents. Read them before investing."],
  ["NFO (New Fund Offer)", "The first subscription period of a new scheme, before it opens for regular buying and selling."],
  ["Benchmark", "The index a scheme's performance is compared with. SEBI requires the Total Return Index (TRI) variant, which includes dividends."],
  ["CAGR", "Compound Annual Growth Rate: the constant yearly rate that takes a starting value to an ending value over a period."],
  ["XIRR", "The annualised return on a series of investments made at different dates, such as a SIP."],
  ["Rolling returns", "Returns measured over every window of a fixed length (say 3 years) across history, showing how consistent a scheme has been."],
  ["Standard deviation", "How much a scheme's returns swing around their average. Higher means more volatile."],
  ["Sharpe ratio", "Return earned above a risk-free rate per unit of volatility. Higher means more return for the risk taken."],
  ["Beta", "How much a scheme moves relative to its benchmark. Above 1 moves more than the market, below 1 less."],
  ["Index fund", "A scheme that tracks an index such as the Nifty 50 by holding the same securities in the same weights."],
  ["ETF (Exchange Traded Fund)", "A fund whose units trade on a stock exchange like a share, at market prices through the day."],
  ["Fund of Funds (FoF)", "A scheme that invests in other mutual fund schemes or ETFs rather than directly in securities."],
  ["Liquid fund", "A debt scheme investing in money-market instruments maturing within 91 days."],
  ["Hybrid fund", "A scheme that invests in more than one asset class, typically equity and debt."],
  ["LTCG (Long-Term Capital Gains)", "Gain on units held long enough to count as long-term. For equity-oriented funds: held over 12 months, taxed at 12.5% on gains above ₹1.25 lakh a financial year."],
  ["STCG (Short-Term Capital Gains)", "Gain on units sold before they turn long-term. For equity-oriented funds: taxed at 20%."],
  ["KYC (Know Your Customer)", "The one-time identity and address verification required before investing, recorded with a KRA."],
  ["CAS (Consolidated Account Statement)", "One statement of all your mutual fund holdings across fund houses, issued by the depositories and registrars."],
  ["ARN / EUIN", "The AMFI Registration Number of a mutual fund distributor, and the Employee Unique Identification Number of the person who advised a transaction."],
];

export default function Glossary() {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = TERMS.filter(([t, d]) => !needle || t.toLowerCase().includes(needle) || d.toLowerCase().includes(needle));

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-blue-950 dark:text-[var(--text-primary)]">Glossary</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-[var(--text-secondary)]">Mutual fund and investing terms, in plain language.</p>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search a term, e.g. NAV"
        aria-label="Search the glossary"
        className="mt-6 w-full rounded-lg border border-gray-300 dark:border-[var(--border-color)] bg-white dark:bg-[var(--white-5)] px-3 py-2 text-sm text-gray-900 dark:text-[var(--text-primary)]"
      />
      <dl className="mt-6 divide-y divide-gray-200 dark:divide-[var(--border-color)]">
        {shown.map(([term, def]) => (
          <div key={term} className="py-4">
            <dt className="font-semibold text-blue-950 dark:text-[var(--text-primary)]">{term}</dt>
            <dd className="mt-1 text-sm text-gray-700 dark:text-[var(--text-secondary)]">{def}</dd>
          </div>
        ))}
      </dl>
      {!shown.length && <p className="mt-6 text-sm text-gray-500">No term matches “{q}”.</p>}
      <p className="mt-8 text-xs text-gray-500 dark:text-[var(--text-secondary)]">
        Mutual Fund investments are subject to market risks. Read all scheme related documents carefully. Tax figures are general and
        may change; confirm with a tax professional.
      </p>
    </div>
  );
}
