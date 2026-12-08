import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chart as ChartJS, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { Line } from "react-chartjs-2";
import { useDistributorIdentity } from "../../components/DistributorIdentity";
import { inr } from "../../utils/calcSafe";
import { PRESETS, QUICK, SHOCKS, fmtAmt, fmtShort, simulateGoalDip } from "../../utils/goalDip";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

// Client 2026-12-09 — the "Goal & Dip Check" mockup, on the site's own light/dark theme (dark
// mode is the mockup's palette). Listed on /calculators.
const card = "rounded-[14px] border border-slate-200 bg-slate-50 dark:border-[#1f293d] dark:bg-[#111827]";
const pill = "border rounded-lg transition";
const off = "border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300";
const TONE = { red: "text-red-500 dark:text-red-400", amber: "text-amber-600 dark:text-amber-400", blue: "text-blue-600 dark:text-blue-400", purple: "text-purple-600 dark:text-purple-400", slate: "text-slate-600 dark:text-slate-300" };

const Slider = ({ label, value, shown, min, max, step, onChange, accent = "accent-blue-500", valueCls = "text-blue-600 dark:text-blue-400", className = "" }) => (
  <label className={`block ${className}`}>
    <span className="flex justify-between text-xs mb-1">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      <span className={`font-bold ${valueCls}`}>{shown}</span>
    </span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className={`w-full h-1.5 cursor-pointer ${accent}`} />
  </label>
);

export default function GoalDipCalculator() {
  const navigate = useNavigate();
  const id = useDistributorIdentity();
  const arn = id?.arn ? (/^ARN/i.test(id.arn) ? id.arn : `ARN-${id.arn}`) : "";
  const firm = (id?.entity || "").replace(/Private Limited$/i, "Pvt. Ltd.");

  const [preset, setPreset] = useState("EQUITY");
  const [sip, setSip] = useState(15000);
  const [lump, setLump] = useState(2);
  const [years, setYears] = useState(12);
  const [target, setTarget] = useState(50);
  const [shock, setShock] = useState(null); // {key, drop, rec, label}
  const [advanced, setAdvanced] = useState(false);

  const sim = useMemo(() => simulateGoalDip({ preset, sip, lump, years, target, shock }), [preset, sip, lump, years, target, shock]);
  const cap = `${(PRESETS[preset].cagrCap * 100).toFixed(2)}%`;
  const pick = (s, label) => setShock(shock?.key === s.key ? null : { key: s.key, drop: s.drop, rec: s.rec, label });

  const data = {
    labels: sim.labels,
    datasets: [
      { label: "Median Path", data: sim.p50, borderColor: "#3b82f6", backgroundColor: "rgba(59, 130, 246, 0.12)", fill: true, borderWidth: 2.5, tension: 0.25, pointRadius: 0 },
      { label: shock?.label || "Dip Scenario", data: sim.dip, borderColor: "#ef4444", borderDash: [4, 4], borderWidth: 2, tension: 0.2, pointRadius: 0, hidden: !shock },
      { label: "90th Pct (Capped)", data: sim.p90, borderColor: "#10b981", borderDash: [3, 3], borderWidth: 1.5, tension: 0.25, pointRadius: 0, hidden: !advanced },
      { label: "10th Pct", data: sim.p10, borderColor: "#f59e0b", borderDash: [3, 3], borderWidth: 1.5, tension: 0.25, pointRadius: 0, hidden: !advanced },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { display: advanced || !!shock, labels: { color: "#94a3b8", boxWidth: 10, font: { size: 9 }, filter: (item, d) => !d.datasets[item.datasetIndex].hidden } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 9 }, maxTicksLimit: 6 } },
      y: { grid: { color: "rgba(148,163,184,0.12)" }, ticks: { color: "#94a3b8", font: { size: 9 }, callback: (v) => `₹${Number(v).toFixed(0)}L` } },
    },
  };

  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-emerald-50 dark:from-[#030712] dark:to-[#030712] p-3 sm:p-6">
      <div className="max-w-[440px] mx-auto rounded-[26px] border border-slate-200 bg-white dark:border-[#1e293b] dark:bg-[#090d16] p-4 shadow-2xl">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-blue-600 text-white text-xs font-extrabold px-2 py-0.5 rounded-md">WC</span>
            <h2 className="text-base font-bold text-blue-950 dark:text-white">Goal &amp; Dip Check</h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Illustrative planner • Wealthcrop{arn ? ` (${arn})` : ""}</p>
        </div>
        <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800 px-2 py-1 rounded-full font-semibold">AMFI Capped</span>
      </div>

      {/* Asset mix */}
      <div className="mb-3">
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5 font-medium">Choose Asset Mix (Non-Scheme Illustration)</div>
        <div className="grid grid-cols-4 gap-1.5">
          {Object.entries(PRESETS).map(([key, p]) => (
            <button key={key} type="button" onClick={() => setPreset(key)} aria-pressed={preset === key} className={`${pill} py-1.5 px-1 text-center ${preset === key ? "bg-blue-600 text-white border-blue-500" : off}`}>
              <div className="text-[11px] font-semibold">{p.label}</div>
              <div className="text-[9px] opacity-80">{(p.cagrCap * 100).toFixed(2)}% cap</div>
            </button>
          ))}
        </div>
      </div>

      {/* Sliders */}
      <div className={`${card} p-3.5 mb-3`}>
        <Slider className="mb-3" label="Monthly SIP" value={sip} shown={`₹${inr(sip, { maximumFractionDigits: 0 })}`} min={1000} max={100000} step={1000} onChange={setSip} />
        <Slider className="mb-3" label="Initial Lump Sum (Optional)" value={lump} shown={`₹${lump.toFixed(2)} Lakh`} min={0} max={50} step={0.5} onChange={setLump} />
        <Slider label="Time Horizon" value={years} shown={`${years} Years`} min={3} max={30} step={1} onChange={setYears} accent="accent-emerald-500" valueCls="text-emerald-600 dark:text-emerald-400" />
      </div>

      {/* Result */}
      <div className="rounded-[14px] border border-blue-200 bg-gradient-to-br from-white to-blue-50 dark:border-blue-900/50 dark:from-slate-900 dark:to-blue-950/40 p-3.5 mb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Median Illustrative Corpus (50th Pct)</div>
            <div className="text-2xl font-extrabold text-blue-950 dark:text-white mt-0.5">{fmtAmt(sim.p50[years])}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Total Invested: <strong className="text-slate-700 dark:text-slate-200">{fmtAmt(sim.invested)}</strong>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 dark:text-blue-300 dark:bg-blue-950/90 dark:border-blue-800 px-2 py-0.5 rounded">Up to {cap} p.a.</span>
            <div className={`text-[10px] mt-1.5 ${shock ? "text-red-500 dark:text-red-400 font-semibold" : "text-slate-500 dark:text-slate-400"}`}>{shock ? `Shock: ${shock.label}` : "Baseline path"}</div>
          </div>
        </div>
        <div className="h-40 w-full mt-3">
          <Line data={data} options={options} />
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">Test a Market Dip Midway:</span>
            {shock && (
              <button type="button" onClick={() => setShock(null)} className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline">Clear</button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {QUICK.map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => pick(SHOCKS.find((s) => s.key === q.key), q.label)}
                className={`${pill} py-1.5 px-2 text-[10px] font-semibold ${shock?.key === q.key ? "bg-red-50 border-red-500 text-red-600 dark:bg-red-600/20 dark:text-red-300" : off}`}
              >
                {q.chip}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progressive disclosure */}
      <button
        type="button"
        onClick={() => setAdvanced((v) => !v)}
        aria-expanded={advanced}
        className="w-full py-2.5 px-3 mb-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/90 dark:hover:bg-slate-800 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-between"
      >
        <span>Show 1,000-Trial Range &amp; All 8 Stress Scenarios</span>
        <span>{advanced ? "▲" : "▼"}</span>
      </button>

      {advanced && (
        <div className="space-y-3 mb-3">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["UPPER (90TH)", sim.p90, "text-emerald-600 dark:text-emerald-400"],
              ["MEDIAN (50TH)", sim.p50, "text-blue-600 dark:text-blue-400"],
              ["ADVERSE (10TH)", sim.p10, "text-amber-600 dark:text-amber-400"],
            ].map(([label, series, cls]) => (
              <div key={label} className={`${card} p-2.5 text-center`}>
                <div className={`text-[9px] font-semibold ${cls}`}>{label}</div>
                <div className="text-xs font-bold text-blue-950 dark:text-white mt-0.5">{fmtShort(series[years])}</div>
              </div>
            ))}
          </div>

          <div className={`${card} p-3`}>
            <Slider className="mb-2" label="Target Goal Corpus" value={target} shown={`₹${target.toFixed(2)} Lakh`} min={10} max={500} step={5} onChange={setTarget} valueCls="text-blue-950 dark:text-white" />
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">Simulated paths reaching goal:</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">{sim.reach.toFixed(1)}%</span>
            </div>
          </div>

          <div className={`${card} p-3`}>
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2">All 8 Historical &amp; Macro Shock Overlays</div>
            <div className="grid grid-cols-2 gap-1.5 text-left">
              {SHOCKS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => pick(s, s.label)}
                  className={`p-2 rounded-lg border ${shock?.key === s.key ? "border-blue-500 bg-blue-50 dark:bg-blue-900/35" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70"}`}
                >
                  <div className={`text-[10px] font-bold ${TONE[s.tone]}`}>{s.title}</div>
                  <div className="text-[9px] text-slate-500 dark:text-slate-400">{s.note}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <button type="button" onClick={() => navigate("/user/mutual_fund/explore")} className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold mb-3">
        Explore Regular Plan Funds →
      </button>

      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-2.5">
        <p className="text-slate-700 dark:text-slate-300 font-semibold">Mutual Fund investments are subject to market risks, read all scheme related documents carefully.</p>
        <p className="mt-1">
          Past performance may or may not be sustained in future and is not a guarantee of any future returns. Mathematical illustration only (AMFI Circular 135/BP/109/2023-24 benchmark caps); not investment advice or a scheme recommendation.
          {firm || arn ? ` ${[firm, arn && `(${arn})`].filter(Boolean).join(" ")} •` : ""} Regular Plans • ₹0 platform fee.
        </p>
      </div>
      </div>
    </div>
  );
}
