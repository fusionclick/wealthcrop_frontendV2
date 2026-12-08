import { useEffect, useState } from "react";
import { sipSeries } from "../utils/calculators";
import { formatRupee } from "../utils/format";
import { allocate, exitEstimate, EXIT_LOAD } from "../utils/splashMath";

// QA M5/M6 — the /app splash: the static brand line, a tagline per slide, and three small
// illustrations that rotate every 4.2s. Rotation stays off for reduced motion and pauses
// while a finger, pointer or keyboard focus is on the carousel.
const INTERVAL_MS = 4200;
const AMOUNTS = [1000, 5000, 10000];
const LUMP_SUM = 500000;
const SLIDES = [
  { title: "SIP accumulator", tagline: "Track. Transact. Monitor." },
  { title: "Multi-asset allocator", tagline: "Diversify. Balance. Grow." },
  { title: "Smart exit estimator", tagline: "Hold. Redeem. Keep more." },
];
const BAR = { equity: "bg-blue-700", debt: "bg-sky-400", gold: "bg-amber-400" };

function Range({ label, value, ...props }) {
  return (
    <label className="mt-2 block text-xs text-slate-600 dark:text-gray-400">
      {label}: <span className="font-semibold text-blue-950 dark:text-gray-100">{value}</span>
      <input type="range" value={value} {...props} className="block w-full accent-blue-700" />
    </label>
  );
}

export default function AppSplash({ cagr }) {
  const [slide, setSlide] = useState(0);
  const [pointerIn, setPointerIn] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  const [monthly, setMonthly] = useState(5000);
  const [years, setYears] = useState(10);
  const [equity, setEquity] = useState(60);
  const [gold, setGold] = useState(10);
  const [months, setMonths] = useState(18);

  useEffect(() => {
    if (pointerIn || focusIn || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setSlide((s) => (s + 1) % SLIDES.length), INTERVAL_MS);
    return () => clearTimeout(t);
  }, [slide, pointerIn, focusIn]);

  const series = sipSeries({ monthly, years, cagr });
  const final = series[series.length - 1];
  const parts = allocate(monthly, equity, gold);
  const exit = exitEstimate({ invested: LUMP_SUM, months, cagr });

  // Under 680px tall (keyboard open, or a short phone) the carousel drops out so the
  // sign-in form below stays on screen. Fixed height otherwise, so changing slide never moves it.
  return (
    <>
      <div className="shrink-0 text-center">
        {/* "INVEST SMART, LIVE WEALTHY" is part of the logo art since the 2026-12-08 logo; printing it again doubled it. */}
        <p className="text-sm font-medium text-blue-700 dark:text-blue-400">{SLIDES[slide].tagline}</p>
      </div>

      <section
        aria-roledescription="carousel"
        aria-label="Investment illustrations"
        onPointerEnter={() => setPointerIn(true)}
        onPointerLeave={() => setPointerIn(false)}
        onFocus={() => setFocusIn(true)}
        onBlur={() => setFocusIn(false)}
        className="no-glass flex h-[216px] shrink-0 flex-col overflow-hidden rounded-3xl border border-blue-100 bg-white p-4 shadow-[0_8px_30px_-12px_rgba(30,64,175,0.18)] dark:border-white/10 dark:bg-[#0f172a] dark:shadow-none [@media(max-height:679px)]:hidden"
      >
        <h2 className="text-base font-semibold">{SLIDES[slide].title}</h2>

        {slide === 0 && (
          <>
            <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Monthly amount">
              {AMOUNTS.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={monthly === a}
                  onClick={() => setMonthly(a)}
                  className={`rounded-2xl border py-1.5 text-sm font-semibold transition active:scale-[0.98] ${
                    monthly === a
                      ? "border-blue-700 bg-blue-700 text-white"
                      : "border-blue-100 bg-blue-50 text-blue-900 hover:border-blue-300 dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
                  }`}
                >
                  {formatRupee(a)}
                </button>
              ))}
            </div>
            <Range label="Years" value={years} min={3} max={25} onChange={(e) => setYears(Number(e.target.value))} />
            <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">
              Invested {formatRupee(final.invested)}, could grow to{" "}
              <span className="font-semibold text-blue-950 dark:text-gray-100">{formatRupee(final.value)}*</span>
            </p>
          </>
        )}

        {slide === 1 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Range label="Equity %" value={parts[0].pct} min={0} max={100} step={5} onChange={(e) => setEquity(Number(e.target.value))} />
              <Range label="Gold %" value={parts[2].pct} min={0} max={100 - parts[0].pct} step={5} onChange={(e) => setGold(Number(e.target.value))} />
            </div>
            <div className="mt-2 flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">
              {parts.map((p) => (
                <div key={p.key} className={BAR[p.key]} style={{ width: `${p.pct}%` }} />
              ))}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              {parts.map((p) => (
                <div key={p.key} className="rounded-xl bg-blue-50/60 py-1 dark:bg-white/5">
                  <p className="text-slate-600 dark:text-gray-400">{p.label} {p.pct}%</p>
                  <p className="font-semibold">{formatRupee(p.amount)}/mo</p>
                </div>
              ))}
            </div>
          </>
        )}

        {slide === 2 && (
          <>
            <p className="mt-1 text-xs text-slate-600 dark:text-gray-400">{formatRupee(LUMP_SUM)} in an equity fund, redeemed after</p>
            <Range label="Months held" value={months} min={1} max={36} onChange={(e) => setMonths(Number(e.target.value))} />
            <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-2 text-xs text-slate-600 dark:text-gray-400">
              <dt>Value at exit*</dt>
              <dd className="text-right font-semibold text-blue-950 dark:text-gray-100">{formatRupee(exit.value)}</dd>
              <dt>Exit load (typically {EXIT_LOAD.pct * 100}% under {EXIT_LOAD.withinMonths} mo)</dt>
              <dd className="text-right font-semibold text-blue-950 dark:text-gray-100">{exit.load ? formatRupee(exit.load) : "Nil"}</dd>
              <dt>
                {exit.longTerm
                  ? `LTCG ${exit.rate * 100}% over ${formatRupee(exit.exemption)}/yr`
                  : `STCG ${exit.rate * 100}%`}{" "}
                + cess
              </dt>
              <dd className="text-right font-semibold text-blue-950 dark:text-gray-100">{formatRupee(exit.tax)}</dd>
            </dl>
          </>
        )}

        <p className="mt-auto text-[10px] text-slate-500 dark:text-gray-500">*Illustration at {cagr}% p.a., not a guarantee or a recommendation.</p>
        <div className="flex justify-center gap-1">
          {SLIDES.map((s, i) => (
            <button key={s.title} type="button" aria-label={`Show ${s.title}`} aria-current={i === slide} onClick={() => setSlide(i)} className="p-1">
              <span className={`block h-2 rounded-full transition-all motion-reduce:transition-none ${i === slide ? "w-5 bg-blue-700" : "w-2 bg-blue-200 dark:bg-white/20"}`} />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
