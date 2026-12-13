import { useQuery } from "@tanstack/react-query";
import { getApi } from "../api/api";
import { laravelUrl } from "../utils/nodeApi";

// Webinars added in Admin → Learning: each is a link (Zoom, YouTube, …) or an uploaded recording.
const when = (iso) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default function Webinars() {
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["webinars"],
    queryFn: async () => (await getApi(laravelUrl("/learning/webinars")))?.data || [],
  });
  const now = Date.now();
  const upcoming = data.filter((w) => new Date(w.starts_at).getTime() >= now).reverse();
  const past = data.filter((w) => new Date(w.starts_at).getTime() < now);

  const card = (w) => (
    <li key={`${w.title}|${w.starts_at}`} className="py-5">
      <p className="text-xs text-gray-500 dark:text-[var(--text-secondary)]">{when(w.starts_at)} IST</p>
      <h3 className="mt-1 font-semibold text-blue-950 dark:text-[var(--text-primary)]">{w.title}</h3>
      {w.description && <p className="mt-1 text-sm text-gray-700 dark:text-[var(--text-secondary)]">{w.description}</p>}
      {w.video_url ? (
        <video controls preload="metadata" src={w.video_url} className="mt-3 w-full rounded-lg bg-black" />
      ) : (
        w.url && (
          <a href={w.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-emerald-700 dark:text-emerald-400 underline">
            {new Date(w.starts_at).getTime() >= now ? "Join / register" : "Watch"} →
          </a>
        )
      )}
    </li>
  );

  const section = (title, rows) =>
    rows.length > 0 && (
      <section className="mt-8">
        <h2 className="text-lg font-semibold text-blue-950 dark:text-[var(--text-primary)]">{title}</h2>
        <ul className="divide-y divide-gray-200 dark:divide-[var(--border-color)]">{rows.map(card)}</ul>
      </section>
    );

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-blue-950 dark:text-[var(--text-primary)]">Webinars</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-[var(--text-secondary)]">Live sessions and recordings on investing basics.</p>
      {isLoading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}
      {isError && <p className="mt-6 text-sm text-red-600">Could not load webinars. Please try again later.</p>}
      {!isLoading && !isError && !data.length && <p className="mt-6 text-sm text-gray-500">No webinars scheduled yet.</p>}
      {section("Upcoming", upcoming)}
      {section("Past sessions", past)}
      <p className="mt-8 text-xs text-gray-500 dark:text-[var(--text-secondary)]">
        Webinars are for education only and are not investment advice. Mutual Fund investments are subject to market risks. Read all
        scheme related documents carefully.
      </p>
    </div>
  );
}
