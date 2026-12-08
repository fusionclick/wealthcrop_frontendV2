import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiWithToken, postApiWithToken } from "../api/api";
import { laravelUrl } from "../utils/nodeApi";

// QA B34 — once you have answered, the poll shows how everyone answered.
function PollResults({ options, results }) {
  const total = results.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="mt-4 space-y-2" aria-label="Results so far">
      {options.map((o, i) => {
        const pct = Math.round((results[i] / total) * 100);
        return (
          <div key={i} className="text-xs text-gray-700 dark:text-[var(--text-secondary)]">
            <div className="flex justify-between"><span>{o}</span><span>{pct}%</span></div>
            <div className="h-2 rounded bg-gray-100 dark:bg-white/10"><div className="h-2 rounded bg-emerald-500" style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
      <p className="text-xs text-gray-500">{results.reduce((a, b) => a + b, 0)} answer(s) so far</p>
    </div>
  );
}

// QA B33 — one-question surveys from Admin → Newsletters & Surveys. The answer can be changed until the survey closes.
export default function Surveys() {
  const signedIn = !!localStorage.getItem("token");
  const qc = useQueryClient();
  const [saving, setSaving] = useState(null);
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["surveys"],
    enabled: signedIn,
    queryFn: async () => {
      const res = await getApiWithToken(laravelUrl("/surveys"));
      if (!res) throw new Error("load failed");
      return res.data?.data || [];
    },
  });

  const answer = async (id, option) => {
    setSaving(id);
    const ok = await postApiWithToken(laravelUrl(`/surveys/${id}`), { option });
    setSaving(null);
    if (ok) qc.invalidateQueries({ queryKey: ["surveys"] }); // refetch: the answer and everyone's results
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-blue-950 dark:text-[var(--text-primary)]">Surveys</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-[var(--text-secondary)]">Short questions from WealthCrop. Your answer helps us improve; you can change it until the survey closes.</p>
      {!signedIn && (
        <p className="mt-6 text-sm">
          <Link to="/login" className="text-emerald-700 dark:text-emerald-400 underline">Log in</Link> to answer.
        </p>
      )}
      {signedIn && isLoading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}
      {signedIn && isError && <p className="mt-6 text-sm text-red-600">Could not load surveys. Please try again later.</p>}
      {signedIn && !isLoading && !isError && !data.length && <p className="mt-6 text-sm text-gray-500">No open surveys right now.</p>}
      {data.map((s) => (
        <fieldset key={s.id} className="mt-6 rounded-xl border border-gray-200 dark:border-[var(--border-color)] p-5" disabled={saving === s.id}>
          <legend className="px-1 font-semibold text-blue-950 dark:text-[var(--text-primary)]">{s.question}</legend>
          {s.options.map((o, i) => (
            <label key={i} className="mt-2 flex items-center gap-3 text-sm cursor-pointer text-gray-800 dark:text-[var(--text-primary)]">
              <input type="radio" name={`survey-${s.id}`} checked={s.answer === i} onChange={() => answer(s.id, i)} />
              {o}
            </label>
          ))}
          {s.answer !== null && <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400">Thanks, your answer is saved.</p>}
          {s.results && <PollResults options={s.options} results={s.results} />}
        </fieldset>
      ))}
    </div>
  );
}
