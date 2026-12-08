import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { WEALTH_PROTECT } from "../utils/wealthProtect";

// QA I11 — the one page behind the Wealth & Protect menu. None of these products can be bought
// on Wealthcrop yet, and this page says so rather than showing listings or rates.
export default function WealthProtect() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [hash]);

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-10">
      <h1 className="text-2xl font-semibold text-blue-950 dark:text-gray-100">Wealth &amp; Protect</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-gray-400 max-w-2xl">
        Fixed income, retirement, insurance and credit. These products are coming soon and cannot be
        bought on Wealthcrop yet. Tell us which one you are interested in and we will get back to you.
      </p>
      <Link
        to="/support"
        className="inline-block mt-4 bg-blue-900 text-white rounded-full px-4 py-1.5 text-sm font-semibold hover:bg-blue-800"
      >
        Contact us
      </Link>

      <div className="grid md:grid-cols-2 gap-6 mt-8">
        {WEALTH_PROTECT.map((col) => (
          <section key={col.id} id={col.id} className="rounded-xl border border-gray-200 dark:border-white/10 p-5">
            <h2 className="font-semibold text-blue-950 dark:text-gray-100">{col.title}</h2>
            <p className="text-xs text-slate-500 dark:text-gray-400">{col.subtitle}</p>
            <ul className="mt-3 space-y-3">
              {col.items.map((item) => (
                <li key={item.title} id={item.id} className="text-sm">
                  {item.to ? (
                    <Link to={item.to} className="font-medium text-blue-700 dark:text-blue-400 hover:underline">
                      {item.title}
                    </Link>
                  ) : (
                    <span className="font-medium text-blue-950 dark:text-gray-100">
                      {item.title}
                      <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                        Coming soon
                      </span>
                    </span>
                  )}
                  <span className="block text-xs text-slate-500 dark:text-gray-400">{item.desc}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
