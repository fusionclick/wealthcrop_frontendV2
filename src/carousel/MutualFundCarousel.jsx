import { useMemo, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MdOutlineArrowDropDown, MdOutlineArrowDropUp, MdPause, MdPlayArrow } from "react-icons/md";
import { fetchMarketIndices } from "../api/marketApi";
import { showsTicker, tickerItems } from "../utils/ticker";
import { DELAYED_DATA_NOTE, useIsGuest } from "../components/DelayedDataNote";

// QA I5 / I7 — the client's ten indices only, and only on the two home pages. Both rules
// live in utils/ticker.js; this guard covers every place the ticker is mounted (OldHeader
// on desktop, App on signed-in mobile).
function MutualFundCarousel() {
  const guest = useIsGuest(); // S11 — the delayed chip is true for guests only
  const { pathname } = useLocation();
  const visible = showsTicker(pathname);
  const [paused, setPaused] = useState(false);

  const { data } = useQuery({
    queryKey: ["ticker-indices"],
    queryFn: fetchMarketIndices,
    enabled: visible,
    staleTime: 60_000,
  });

  const items = useMemo(() => tickerItems(data?.data), [data]);

  if (!visible || !items.length) return null;

  const strip = [...items, ...items];

  return (
    <div className="flex w-full bg-white dark:bg-gray-900 overflow-hidden border-b border-gray-100 dark:border-white/10" style={{ height: 40 }}>
      <div className="min-w-0 flex-1 overflow-hidden">
      <div className="flex whitespace-nowrap items-center h-full animate-marquee w-max" style={{ animationPlayState: paused ? "paused" : "running" }}>
        {strip.map((item, idx) => {
          const up = item.change >= 0;
          const color = up ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";
          const Arrow = up ? MdOutlineArrowDropUp : MdOutlineArrowDropDown;
          const inner = (
            <>
              <span className="font-medium text-blue-950 dark:text-white">{item.label}</span>
              <span className="mx-2 text-sm text-gray-700 dark:text-gray-400">{item.value}</span>
              <span className={`${color} text-sm inline-flex items-center`}>
                <Arrow className="text-lg" />
                {item.change.toFixed(2)}%
              </span>
            </>
          );
          return item.href ? (
            <Link key={`${item.key}-${idx}`} to={item.href} className="flex items-center px-4 hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-white/10">
              {inner}
            </Link>
          ) : (
            <div key={`${item.key}-${idx}`} className="flex items-center px-4">
              {inner}
            </div>
          );
        })}
      </div>
      </div>
      {/* S11 — a 40px strip has no room for the full statement; the chip carries it as its title. */}
      {guest && <span title={DELAYED_DATA_NOTE} className="shrink-0 self-center px-2 text-[10px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
        15-min delayed<span className="sr-only">: {DELAYED_DATA_NOTE}</span>
      </span>}
      <button type="button" onClick={() => setPaused(!paused)}
        aria-label={paused ? "Resume market ticker" : "Pause market ticker"}
        title={paused ? "Resume market ticker" : "Pause market ticker"}
        className="shrink-0 px-3 text-blue-950 dark:text-white border-l border-gray-100 dark:border-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
        {paused ? <MdPlayArrow aria-hidden="true" /> : <MdPause aria-hidden="true" />}
      </button>
    </div>
  );
}

export default MutualFundCarousel;
