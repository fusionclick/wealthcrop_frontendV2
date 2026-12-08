import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { TeaserPanel } from "./LoginTeaser";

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
        <TeaserPanel
          onLogin={() => {
            setPath(null);
            navigate("/login");
          }}
        />
      </aside>
    </div>
  );

  return { go, teaser };
}
