import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getApiWithToken } from "../api/api";
import { laravelUrl } from "../utils/nodeApi";

// QA B34 — the investor's invite link and how many friends joined / invested. No names are shown.
export default function Refer() {
  const signedIn = !!localStorage.getItem("token");
  const [copied, setCopied] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["referrals"],
    enabled: signedIn,
    queryFn: async () => {
      const res = await getApiWithToken(laravelUrl("/referrals"));
      if (!res) throw new Error("load failed");
      return res.data?.data;
    },
  });
  const link = data ? `${window.location.origin}/signup?ref=${data.code}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-blue-950 dark:text-[var(--text-primary)]">Refer a friend</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-[var(--text-secondary)]">Share your link. When a friend signs up through it, they are linked to you.</p>
      {!signedIn && (
        <p className="mt-6 text-sm">
          <Link to="/login" className="text-emerald-700 dark:text-emerald-400 underline">Log in</Link> to get your link.
        </p>
      )}
      {signedIn && isLoading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}
      {signedIn && isError && <p className="mt-6 text-sm text-red-600">Could not load your link. Please try again later.</p>}
      {data && (
        <>
          <div className="mt-6 flex gap-2">
            <input readOnly value={link} aria-label="Your invite link" className="flex-1 rounded-lg border border-gray-200 dark:border-[var(--border-color)] bg-white dark:bg-[var(--white-10)] px-3 py-2 text-sm" onFocus={(e) => e.target.select()} />
            <button type="button" onClick={copy} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500">Your code: <span className="font-mono">{data.code}</span></p>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-200 dark:border-[var(--border-color)] p-4">
              <p className="text-2xl font-semibold text-blue-950 dark:text-[var(--text-primary)]">{data.joined}</p>
              <p className="text-xs text-gray-500">Friends who joined</p>
            </div>
            <div className="rounded-xl border border-gray-200 dark:border-[var(--border-color)] p-4">
              <p className="text-2xl font-semibold text-blue-950 dark:text-[var(--text-primary)]">{data.invested}</p>
              <p className="text-xs text-gray-500">Who have made their first investment</p>
            </div>
          </div>
        </>
      )}
      <p className="mt-8 text-xs text-gray-500 dark:text-[var(--text-secondary)]">
        Mutual Fund investments are subject to market risks. Read all scheme related documents carefully.
      </p>
    </div>
  );
}
