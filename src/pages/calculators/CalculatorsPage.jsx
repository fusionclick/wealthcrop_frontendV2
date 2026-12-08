import React from "react";
import { Link } from "react-router-dom";
import {
  Calculator,
  PiggyBank,
  LineChart,
  TrendingUp,
  Wallet,
  BarChart3,
  Percent,
  Landmark,
  PieChart,
  ArrowRight,
  Banknote,
  HandCoins,
  IndianRupee,
  CreditCard,
  WalletMinimal,
  TrendingDown
} from "lucide-react";

const calculators = [
  {
    name: "SIP Calculator",
    path: "/calculator/sip-calculator",
    icon: PiggyBank,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Goal-Based Calculator",
    path: "/calculator/goal-based-calculator",
    icon: PiggyBank,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Goal & Dip Check",
    path: "/calculator/goal-dip-check",
    icon: TrendingDown,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Emergency Fund Calculator",
    path: "/calculator/emergency-fund-calculator",
    icon: WalletMinimal,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "EPF Calculator",
    path: "/calculator/epf-calculator",
    icon: HandCoins,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "FD Calculator",
    path: "/calculator/fd-calculator",
    icon: Banknote,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Retirement Calculator",
    path: "/calculator/retirement-calculator",
    icon: LineChart,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "NPS Calculator",
    path: "/calculator/nps-calculator",
    icon: Landmark,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Lumpsum Calculator",
    path: "/calculator/lumpsum-calculator",
    icon: Wallet,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "CAGR Calculator",
    path: "/calculator/cagr-calculator",
    icon: TrendingUp,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "SWP Calculator",
    path: "/calculator/swp-calculator",
    icon: HandCoins,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "EMI Calculator",
    path: "/calculator/emi-calculator",
    icon: WalletMinimal,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "PPF Calculator",
    path: "/calculator/ppf-calculator",
    icon: Percent,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "APY Calculator",
    path: "/calculator/apy-calculator",
    icon: BarChart3,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Inflation Calculator",
    path: "/calculator/inflation-calculator",
    icon: PieChart,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "HRA Calculator",
    path: "/calculator/hra-calculator",
    icon: Calculator,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Education cost Calculator",
    path: "/calculator/education-cost-calculator",
    icon: Wallet,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "ELSS Calculator",
    path: "/calculator/elss-calculator",
    icon: HandCoins,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "LTCG Calculator",
    path: "/calculator/ltcg-calculator",
    icon: Landmark,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "80C Tracker",
    path: "/calculator/eightyC-calculator",
    icon: BarChart3,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Income Tax Calculator",
    path: "/calculator/income-tax-calculator",
    icon: IndianRupee,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
  {
    name: "Rent vs Buy Calculator",
    path: "/calculator/rent-calculator",
    icon: Landmark,
    bg: "from-blue-100 via-indigo-100 to-emerald-100",
  },
];


const CalculatorsPage = () => {
  return (
    <div
  className="
    min-h-screen p-6
    bg-linear-to-br from-blue-50 to-emerald-50
    dark:from-slate-900 dark:to-slate-800
  "
>
  <div className="max-w-6xl mx-auto">

    {/* HEADER */}
    <div className="text-center mb-10">
      <h1 className="text-4xl font-extrabold tracking-tight text-blue-950 dark:text-white">Financial <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400">Calculators</span></h1>
      <p className="text-blue-800 mt-3 text-sm font-medium max-w-2xl mx-auto dark:text-slate-300">
        WealthCrop provides more advanced calculators to help you make smarter
        and more accurate financial decisions. Choose a tool below and start
        planning your wealth journey today.
      </p>
    </div>

    {/* CALCULATOR GRID */}
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
      {calculators.map((item, idx) => {
        const Icon = item.icon;
        return (
          <Link
            key={idx}
            to={item.path}
            className="
              rounded-2xl overflow-hidden
              shadow-md hover:shadow-xl transition transform hover:-translate-y-1
              bg-white border border-gray-200
              dark:bg-slate-900 dark:border-slate-700
            "
          >
            <div
              className={`
                p-4 flex flex-col items-center
                bg-linear-to-br ${item.bg}
                dark:brightness-90
              `}
            >
              <Icon className="text-blue-900 dark:text-blue-300" size={28} />
            </div>

            <div className="p-4 flex flex-col items-center text-center">
              <h3 className="text-sm font-semibold text-blue-900 dark:text-slate-200">
                {item.name}
              </h3>
              <ArrowRight
                className="text-blue-600 mt-2 dark:text-blue-400"
                size={18}
              />
            </div>
          </Link>
        );
      })}
    </div>

    {/* FOOT NOTE */}
    <div className="text-center text-xs text-blue-700 mt-10 font-medium dark:text-slate-400">
      These tools help estimate returns but do not provide guaranteed results.
    </div>
  </div>
</div>

  );
};

export default CalculatorsPage;
