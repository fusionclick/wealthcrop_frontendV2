import { useEffect, useState } from "react";
import { getApi } from "../api/api";
import { useDistributorIdentity } from "../components/DistributorIdentity";

// AMFI §1.B — the investor site's copy of admin_php's commission-disclosure.blade.php. The rows
// come from that same table (/api/internal/commission-structure), so the two pages never disagree.
// Public: a disclosure behind a login is not one.
const card = "rounded-xl border border-gray-200 bg-white p-5 mb-5 dark:border-white/10 dark:bg-gray-800/60";
const muted = "text-gray-500 dark:text-gray-400";

export default function CommissionStructure() {
  const info = useDistributorIdentity();
  const [data, setData] = useState(null);

  useEffect(() => {
    getApi(`${import.meta.env.VITE_URL}/commission-structure`)
      .then((res) => setData(res?.data || { rows: [], version: "" }))
      // ponytail: a failed fetch shows the "being published" note, never an empty table.
      .catch(() => setData({ rows: [], version: "" }));
  }, []);

  const rows = data?.rows || [];

  return (
    // AMFI's 12pt floor applies here too: this page IS a disclosure.
    <div className="mx-auto max-w-[940px] px-5 pt-8 pb-16 text-gray-900 dark:text-gray-100" style={{ fontSize: 16, lineHeight: 1.6 }}>
      <h1 className="mb-1.5 font-bold" style={{ fontSize: 26 }}>Trail Commission Structure</h1>
      <p className={`mb-6 ${muted}`}>
        {info?.entity && info?.arn ? `${info.entity} · AMFI-registered Mutual Fund Distributor · ${info.arn}` : null}
        {data?.version ? ` · version ${data.version}` : null}
      </p>

      <div className={card}>
        <p className="mt-0">
          All mutual fund transactions offered on this platform are under <strong>Regular Plans</strong>, which involve the
          payment of trail commission to us as an AMFI-registered Mutual Fund Distributor. The rates below are what we receive
          from each Asset Management Company, expressed as a percentage per annum of the amount you hold. They are paid by the
          AMC out of the scheme's expense ratio &mdash; <strong>they are not charged to you separately</strong>.
        </p>
        <p className={`mb-0 mt-3 ${muted}`} style={{ fontSize: 14 }}>
          Rates are set by each AMC and can change. This page shows what is in force today.
        </p>
      </div>

      <div className={card}>
        {!data ? (
          <p className={`m-0 ${muted}`}>Loading…</p>
        ) : rows.length === 0 ? (
          <p className={`m-0 ${muted}`}>
            The AMC-wise rates are being published here. Until they appear, please write to{" "}
            <a href="mailto:support@wealthcrop.in" className="text-blue-700 underline dark:text-blue-400">support@wealthcrop.in</a> and we
            will send you the current structure for any scheme you are considering.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className={muted} style={{ fontSize: 14 }}>
                  {["AMC", "Scheme category", "Trail commission (p.a.)", "Notes"].map((h) => (
                    <th key={h} className="border-b border-gray-200 px-3 py-2.5 font-semibold dark:border-white/10">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.amc_name}|${r.scheme_category}`}>
                    <td className="border-b border-gray-200 px-3 py-2.5 dark:border-white/10">{r.amc_name}</td>
                    <td className="border-b border-gray-200 px-3 py-2.5 dark:border-white/10">{r.scheme_category || "All categories"}</td>
                    <td className="border-b border-gray-200 px-3 py-2.5 whitespace-nowrap tabular-nums dark:border-white/10">{r.trail_label}</td>
                    <td className={`border-b border-gray-200 px-3 py-2.5 dark:border-white/10 ${muted}`} style={{ fontSize: 14 }}>{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className={muted} style={{ fontSize: 14 }}>
        Mutual fund investments are subject to market risks. Read all scheme related documents carefully before investing.
        Mutual funds do not offer assured or guaranteed returns, and past performance of any scheme or asset class is not
        indicative of future results.
      </p>
    </div>
  );
}
