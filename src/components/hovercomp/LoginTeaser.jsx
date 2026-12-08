import { useNavigate } from "react-router-dom";

/** The blurred preview and its "Login to Access" button, shared by the menu drawer and the page. */
export function TeaserPanel({ onLogin }) {
  return (
    <>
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
    {/* Client report p.44 (N16) — the value pitch, word for word. */}
    <p className="mt-1 text-sm text-slate-600 dark:text-gray-400">
      Track your consolidated capital gains, XIRR returns, and rule-based portfolio rebalancing in real time.
    </p>
    <button
      type="button"
      onClick={onLogin}
      className="mt-5 w-full rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2.5"
    >
      Login to Access
    </button>
    </>
  );
}

/**
 * QA I71 — every other way into a signed-in page (a link, the mobile menu, a typed URL) shows
 * the same teaser full-page instead of bouncing the guest to /login unexplained.
 */
export function LoginTeaser() {
  const navigate = useNavigate();
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <TeaserPanel onLogin={() => navigate("/login")} />
      </div>
    </div>
  );
}
