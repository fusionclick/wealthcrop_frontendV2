import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis, ResponsiveContainer } from "recharts";
import { sipForGoal } from "../../utils/calculators";
import { Car, Gem, GraduationCap, House, Plane, TreePalm } from "lucide-react";

// Client 2026-10-09 — "Smart Goal & SIP Wealth Planner: multi-preset life goals with an
// inflation toggle". Client 2026-12-08 — laid out like the smart-goal-sip-wealth-planner mockup:
// a preset fills amount, horizon and return; every slider and the inflation pills re-run
// sipForGoal (the calculator pages' maths) live.
const PRESETS = [
  { key: "retirement", label: "Retirement", icon: TreePalm, goal: 10000000, years: 20, rate: 12 },
  { key: "education", label: "Child's Education", icon: GraduationCap, goal: 3000000, years: 12, rate: 11.5 },
  { key: "home", label: "Home", icon: House, goal: 5000000, years: 10, rate: 12 },
  { key: "car", label: "Car", icon: Car, goal: 1500000, years: 5, rate: 10 },
  { key: "travel", label: "Travel", icon: Plane, goal: 600000, years: 3, rate: 9 },
  { key: "wealth", label: "Wealth Creation", icon: Gem, goal: 20000000, years: 15, rate: 13 },
];
const INFLATIONS = [0, 4, 6, 8];

const inRupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const axis = (v) => (v >= 1e7 ? `₹${(v / 1e7).toFixed(1)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1)} L` : `₹${v}`);

const Slider = ({ label, value, shown, accent, ...range }) => (
  <div>
    <div className="flex justify-between items-center mb-2">
      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</label>
      <span className={`text-lg font-bold ${accent ? "text-blue-600 dark:text-blue-400" : "text-blue-950 dark:text-white"}`}>{shown}</span>
    </div>
    <input type="range" value={value} {...range} aria-label={label} className="no-glass w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
  </div>
);

const HomeChart = () => {
  const [preset, setPreset] = useState("home");
  const [goal, setGoal] = useState(5000000);
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState(12);
  const [inflation, setInflation] = useState(6);
  const [custom, setCustom] = useState(false);
  const [customRate, setCustomRate] = useState(6.5);

  const infl = custom ? customRate : inflation;
  const plan = sipForGoal({ goal, years, cagr: rate, inflation: infl });
  const chartData = plan.series.map((p) => ({ year: p.year, value: p.total, invested: p.principal }));
  const last = chartData[chartData.length - 1] || { value: 0, invested: 0 };

  const pick = (p) => {
    setPreset(p.key);
    setGoal(p.goal);
    setYears(p.years);
    setRate(p.rate);
  };

  return (
    <section className="py-16 px-4 md:px-6 bg-white dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto bg-slate-50 border border-slate-200 text-blue-950 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100 rounded-3xl p-6 md:p-10 shadow-xl dark:shadow-2xl">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 dark:text-white tracking-tight">
            Smart Goal &amp;{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400">SIP Wealth Planner</span>
          </h2>
          <p className="text-slate-600 dark:text-slate-400 text-sm md:text-base mt-2">Pick a life goal and calculate the monthly SIP needed to build your target wealth.</p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 md:gap-3 mb-10">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={p.key === preset}
              onClick={() => pick(p)}
              className={`px-4 py-2 rounded-full text-xs md:text-sm font-semibold border transition-all ${
                p.key === preset
                  ? "bg-blue-500 border-blue-500 text-white shadow-[0_0_15px_rgba(59,130,246,0.4)]"
                  : "border-slate-300 bg-white text-slate-700 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-500"
              }`}
            >
              <p.icon className="inline-block align-[-0.15em] mr-1.5" size="1em" aria-hidden="true" />{p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800/80 rounded-2xl p-6 space-y-6">
            <Slider label="Goal Today (Target Amount)" shown={inRupees(goal)} value={goal} min={500000} max={20000000} step={500000} onChange={(e) => setGoal(+e.target.value)} />
            <Slider label="Time Horizon" shown={`${years} Years`} value={years} min={1} max={30} step={1} onChange={(e) => setYears(+e.target.value)} />
            <Slider label="Expected Return (CAGR)" shown={`${rate}% p.a.`} accent value={rate} min={6} max={20} step={0.5} onChange={(e) => setRate(+e.target.value)} />

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-900 dark:border-slate-800/80 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Adjust for Inflation</span>
                <span className="text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200 dark:text-blue-400 dark:bg-blue-950/80 dark:border-blue-800/60 px-2.5 py-0.5 rounded-md">{infl}% p.a.</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 bg-white dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
                {INFLATIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={!custom && inflation === r}
                    onClick={() => {
                      setCustom(false);
                      setInflation(r);
                    }}
                    className={`py-1.5 text-xs rounded-lg transition-all ${!custom && inflation === r ? "bg-blue-600 text-white font-bold" : "font-medium text-slate-500 hover:text-blue-950 dark:text-slate-400 dark:hover:text-white"}`}
                  >
                    {r}%
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={custom}
                  onClick={() => setCustom(true)}
                  className={`py-1.5 text-xs rounded-lg transition-all ${custom ? "bg-blue-600 text-white font-bold" : "font-medium text-slate-500 hover:text-blue-950 dark:text-slate-400 dark:hover:text-white"}`}
                >
                  Custom
                </button>
              </div>
              {custom && (
                <div className="pt-2">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span>Custom Inflation Rate:</span>
                    <span className="text-blue-950 dark:text-white font-semibold">{customRate}%</span>
                  </div>
                  <input type="range" min={0} max={12} step={0.5} value={customRate} onChange={(e) => setCustomRate(+e.target.value)} aria-label="Custom inflation rate" className="no-glass w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900 dark:bg-blue-950/20 dark:border-blue-900/40 dark:text-blue-200 flex justify-between items-center">
              <span>
                Target Amount in <strong>{years} years</strong>:
              </span>
              <strong className="text-sm text-blue-600 dark:text-blue-400 font-bold">{inRupees(plan.target)}</strong>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-white via-white to-emerald-50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/40 border border-emerald-500/30 shadow-[0_0_25px_-5px_rgba(16,185,129,0.25)]">
              <div className="text-xs font-bold tracking-wider text-emerald-600 dark:text-emerald-400 uppercase">Required Monthly SIP</div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl md:text-4xl font-extrabold text-blue-950 dark:text-white tracking-tight">{inRupees(plan.monthlySIP)}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">/ month</span>
              </div>
            </div>

            <Link
              to="/goals"
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 hover:brightness-110 text-white font-bold text-sm tracking-wide shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2"
            >
              Plan This Goal Now
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300 font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-blue-500" />
                  Amount Invested
                </span>
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  Portfolio Growth
                </span>
              </div>
              <span className="text-slate-500 dark:text-slate-400">
                Assumed Return: <strong className="text-blue-950 dark:text-white">{rate}% CAGR</strong>
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800">
              <ResponsiveContainer width="100%" height={340}>
                <AreaChart data={chartData} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="plannerGreen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="plannerBlue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(148,163,184,0.25)" />
                  {/* dataKey ke baghair recharts row ka index dikhata hai — is liye x-axis par
                      saal ki jagah 0,1,2… chhap raha tha. */}
                  <XAxis dataKey="year" tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="rgba(148,163,184,0.5)" />
                  <YAxis tickFormatter={axis} tick={{ fill: "#94a3b8", fontSize: 11 }} stroke="rgba(148,163,184,0.5)" width={70} />
                  <Tooltip
                    formatter={(value, name) => [inRupees(value), name]}
                    contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", color: "#cbd5e1", borderRadius: 8 }}
                    labelStyle={{ color: "#f8fafc" }}
                  />
                  <Area type="monotone" dataKey="value" name="Portfolio value" stroke="#10b981" strokeWidth={3} fill="url(#plannerGreen)" dot={{ r: 4, fill: "#10b981" }} activeDot={{ r: 7 }} />
                  <Area type="linear" dataKey="invested" name="Amount invested" stroke="#3b82f6" strokeWidth={2} strokeDasharray="5 5" fill="url(#plannerBlue)" dot={{ r: 3, fill: "#3b82f6" }} activeDot={{ r: 6 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Invested Capital</p>
                <p className="mt-1 text-xl font-bold text-blue-950 dark:text-white">{inRupees(last.invested)}</p>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Wealth Gained</p>
                <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">{inRupees(last.value - last.invested)}</p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Illustration at the assumed return. Mutual fund returns are not guaranteed.</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HomeChart;
