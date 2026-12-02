import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

// Routes that need a signed-in investor (App.jsx: ProtectRoute around /user/*, guard() on these).
export const GATED = /^\/(user\/|reports$|advisor$)/;

/**
 * QA I71 — in the public mega-menus, a guest who picks a signed-in feature gets a teaser
 * drawer (blurred preview + "Login to Access") instead of being bounced to /login unexplained.
 * Drop-in for useNavigate(): `go` navigates as before for everything else, and for everyone
 * signed in. Render `teaser` anywhere in the menu.
 */
export function useGatedNavigate() {
  const navigate = useNavigate();
  const { token } = useSelector((s) => s.auth);
  const [path, setPath] = useState(null);

  const go = (to, opts) => {
    const p = String(to || "").split(/[?#]/)[0];
    if (!token && GATED.test(p)) return setPath(p);
    return navigate(to, opts);
  };

  const teaser = path && (
    <div className="fixed inset-0 z-[80] bg-black/40 flex justify-end" onClick={() => setPath(null)}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Sign in to continue"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-sm bg-white dark:bg-gray-900 p-6 flex flex-col"
      >
        <button type="button" onClick={() => setPath(null)} aria-label="Close" className="self-end text-xl text-slate-500">
          ×
        </button>
        {/* A preview, not real data: blurred placeholder rows. */}
        <div aria-hidden="true" className="mt-4 space-y-3 blur-sm select-none pointer-events-none">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-white/10 p-3">
              <div className="h-8 w-8 rounded-full bg-slate-200 dark:bg-white/10" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-white/10" />
                <div className="h-3 w-1/3 rounded bg-emerald-200 dark:bg-emerald-500/30" />
              </div>
            </div>
          ))}
        </div>
        <h3 className="mt-6 text-lg font-semibold text-blue-950 dark:text-gray-100">Sign in to see this</h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">This part of WealthCrop uses your account and portfolio.</p>
        <button
          type="button"
          onClick={() => {
            setPath(null);
            navigate("/login");
          }}
          className="mt-5 w-full rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2.5"
        >
          Login to Access
        </button>
      </aside>
    </div>
  );

  return { go, teaser };
}
