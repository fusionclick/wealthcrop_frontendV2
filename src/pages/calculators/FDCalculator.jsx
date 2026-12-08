import React, { useMemo, useState } from "react";
import { blank, inr } from "../../utils/calcSafe";
import { fdMaturity } from "../../utils/calculators";
import { useNavigate } from "react-router-dom";
import { ChartColumn, Lightbulb } from "lucide-react";

// Audit #69 — banks quote the compounding with the rate; quarterly is the Indian default.
const COMPOUNDING = [
  ["12", "Monthly"],
  ["4", "Quarterly"],
  ["2", "Half-yearly"],
  ["1", "Yearly"],
];

const FDCalculator = () => {
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [years, setYears] = useState("");
  const [perYear, setPerYear] = useState("4");
  const [openFAQ, setOpenFAQ] = useState(null);

  // QA 10.3 — `!rate` is true for a typed 0, so a 0% FD silently did nothing at all. Blank
  // still means "not filled in"; 0 is a real answer and 0% simply returns the principal. The
  // tenure is clamped inside fdMaturity — 100 years is past any real FD.
  // Audit #69 — the tenure is required too: a blank one was read as 0 years and printed
  // "Interest Earned ₹0". Live rather than on a button, so changing the compounding
  // re-prices the FD instead of leaving the last answer on screen.
  const result = useMemo(
    () => (blank(amount) || blank(rate) || blank(years) ? null : fdMaturity({ amount, rate, years, perYear })),
    [amount, rate, years, perYear]
  );
  const compounding = COMPOUNDING.find(([value]) => value === perYear)[1].toLowerCase();

  const faqs = [
    {
      q: "What is a Fixed Deposit?",
      a: "A fixed deposit (FD) is a secure investment option where money is deposited for a fixed tenure at a fixed interest rate.",
    },
    {
      q: "What is the lock-in period of an FD?",
      a: "Most FDs have no lock-in except tax-saving FDs which have a 5-year lock-in.",
    },
    {
      q: "What is the minimum investment to open an FD?",
      a: "Minimum investment usually starts from ₹1,000 depending on the bank.",
    },
    {
      q: "What are the tax implications of an FD?",
      a: "FD interest is taxable and TDS is deducted if annual interest exceeds ₹40,000.",
    },
    {
      q: "What happens if I break my FD early?",
      a: "Banks may charge a penalty of 0.5% to 1% on premature withdrawal.",
    },
    ];
    
     const navigate = useNavigate();
     const handleRedirect = (url) => {
       navigate(url);
     };

  return (
    <div
  className="
    min-h-screen
    bg-linear-to-r from-blue-100 to-green-100
   dark:from-gray-900 dark:to-gray-800
  "
>
  {/* 🔷 FIXED DEPOSIT CALCULATOR HEADER */}
  <div
    className="
      bg-linear-to-r from-blue-100 to-green-100
      dark:from-gray-900 dark:to-gray-800
      py-8 px-6 text-center
    "
  >
    <h1 className="text-4xl font-extrabold tracking-tight text-blue-950 dark:text-white">Fixed Deposit <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400">Calculator</span></h1>

    <p className="max-w-3xl mx-auto mt-4 text-gray-700 dark:text-gray-300 text-lg leading-relaxed">
      A Fixed Deposit (FD) is one of the safest and most popular investment
      options. It allows you to deposit a lump sum amount at a fixed
      interest rate for a specific tenure. Use this FD Calculator to
      estimate your maturity amount and interest earnings based on your
      investment, interest rate, and tenure.
    </p>
  </div>

  {/* 🔷 FD CALCULATOR MAIN BOX */}
  <div className="flex justify-center items-center p-4">
    <div
      className="
        w-full max-w-4xl
        bg-white dark:bg-[#020617]
        rounded-3xl shadow-xl overflow-hidden
        grid md:grid-cols-2
        border border-gray-200 dark:border-white/10
      "
    >
      {/* LEFT SIDE */}
      <div
        className="
          p-8
          bg-linear-to-br from-blue-50 to-emerald-50
          dark:from-gray-800 dark:to-gray-900
        "
      >
        <h2 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-6">
          Enter Your FD Details
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-400">
              Deposit Amount (₹)
            </label>
            <input
              type="number"
              placeholder="Enter Amount"
              className="
                w-full p-2 rounded-lg
                border border-blue-200
                bg-white dark:bg-gray-800 dark:border-gray-600
                text-gray-900 dark:text-white
                focus:ring-2 focus:ring-blue-400
                outline-none
              "
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-400">
              Interest Rate (%)
            </label>
            <input
              type="number"
              placeholder="Ex: 7.5"
              className="
                w-full p-2 rounded-lg
                border border-blue-200
                bg-white dark:bg-gray-800 dark:border-gray-600
                text-gray-900 dark:text-white
                focus:ring-2 focus:ring-blue-400
                outline-none
              "
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-400">
              Time (Years)
            </label>
            <input
              type="number"
              placeholder="Ex: 5"
              className="
                w-full p-2 rounded-lg
                border border-blue-200 
                bg-white dark:bg-gray-800 dark:border-gray-600
                text-gray-900 dark:text-white
                focus:ring-2 focus:ring-blue-400
                outline-none
              "
              value={years}
              onChange={(e) => setYears(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="fd-compounding" className="block text-sm font-medium text-gray-700 dark:text-gray-400">
              Interest Compounded
            </label>
            <select
              id="fd-compounding"
              value={perYear}
              onChange={(e) => setPerYear(e.target.value)}
              className="
                w-full p-2 rounded-lg
                border border-blue-200
                bg-white dark:bg-gray-800 dark:border-gray-600
                text-gray-900 dark:text-white
                focus:ring-2 focus:ring-blue-400
                outline-none
              "
            >
              {COMPOUNDING.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                  {value === "4" ? " (most banks)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div
        className="
          p-8
          bg-linear-to-br from-blue-600 via-indigo-600 to-emerald-600 dark:via-gray-800
          dark:from-gray-800 dark:to-gray-800
          text-white
          flex flex-col justify-center
        "
      >
        <h3 className="text-xl font-bold mb-4"><ChartColumn className="inline-block align-[-0.15em] mr-1.5" size="1em" aria-hidden="true" />FD Result Summary</h3>

        {result ? (
          <div className="bg-white/20 rounded-xl p-4 shadow-lg backdrop-blur-md dark:bg-[var(--card-bg)] break-words">
            <p className="text-lg">
              <strong>Maturity Amount:</strong> ₹{inr(result.maturity)}
            </p>
            <p className="text-lg mt-1">
              <strong>Interest Earned:</strong> ₹{inr(result.interest)}
            </p>
          </div>
        ) : (
          <p className="opacity-90">
            Enter the amount, rate and tenure to see your maturity value.
          </p>
        )}

        <div className="mt-8 text-sm opacity-90">
          <Lightbulb className="inline-block align-[-0.15em] mr-1.5" size="1em" aria-hidden="true" />Interest is compounded {compounding} — quarterly is what most Indian banks use. Tax
          on the interest is not deducted here.
        </div>
      </div>
    </div>
  </div>

  {/* 🔷 FAQ SECTION */}
  <div
    className="
      max-w-4xl mx-auto mt-10 p-6
      bg-linear-to-r from-blue-200 to-green-100
      dark:from-gray-700 dark:to-gray-800
      rounded-2xl shadow
    "
  >
    <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-6">
      Frequently Asked Questions
    </h2>

    {faqs.map((item, index) => (
      <div
        key={index}
        className="border-b border-gray-200 dark:border-white/10 py-3"
      >
        <button
          onClick={() => setOpenFAQ(openFAQ === index ? null : index)}
          className="
            w-full flex justify-between items-center text-left
            text-gray-700 dark:text-gray-200 font-medium
          "
        >
          {item.q}
          <span>{openFAQ === index ? "−" : "+"}</span>
        </button>

        {openFAQ === index && (
          <p className="mt-2 text-gray-600 dark:text-gray-300">
            {item.a}
          </p>
        )}
      </div>
    ))}
  </div>

  {/* 🔷 RELATED CALCULATORS */}
  <div className="max-w-4xl mx-auto mt-10 p-6">
    <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4">
      Related Calculators
    </h2>

    <div className="flex gap-4 flex-wrap">
      {/* Route ka naam "retirement-calculator" hai; underscore wala mojood hi nahi,
          is liye ye button har click par 404 par utaar deta tha. */}
      <button
        onClick={() => handleRedirect("/calculator/retirement-calculator")}
        className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg shadow"
      >
        Retirement Calculator
      </button>

      <button
        onClick={() => handleRedirect("/calculator/sip-calculator")}
        className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg shadow"
      >
        Simple Interest Calculator
      </button>

      <button
        onClick={() => handleRedirect("/calculator/sip-calculator")}
        className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg shadow"
      >
        SIP Calculator
      </button>

      <button
        onClick={() => handleRedirect("/calculator/sip-calculator")}
        className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg shadow"
      >
        Gratuity Calculator
      </button>
    </div>
  </div>

  <div className="pb-10" />
</div>

  );
};

export default FDCalculator;
