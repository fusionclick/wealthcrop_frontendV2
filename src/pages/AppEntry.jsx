import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { HiOutlineLockClosed, HiOutlineMail } from "react-icons/hi";
import { z } from "zod";
import logo from "../assets/logo.png";
import DistributorIdentity from "../components/DistributorIdentity";
import AppSplash from "../components/AppSplash";

// The Android app opens here (NativeAndroid MainActivity). Login/signup first; after that the
// investor is in the same web screens as everyone else, so this page only routes.
const CAGR = 12; // the footer disclaimer below states this assumption — change both together

export default function AppEntry() {
  const { token } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  if (token) return <Navigate to="/user/mutual_fund" replace />;

  // ponytail: hands off to the existing OTP login rather than duplicating it here.
  // Email, not mobile: the live server has no SMS provider, so mobile OTPs cannot be sent.
  const submit = (e) => {
    e.preventDefault();
    const value = email.trim();
    if (!z.string().email().safeParse(value).success) return setError("Enter a valid email address");
    navigate("/login", { state: { identity: value } });
  };

  // QA M1: one fixed, non-scrolling screen (it stops above the guest bottom nav, 56px, below lg).
  // Nothing here scrolls the page, so the keyboard cannot shift it; only the compliance footer
  // scrolls inside itself when a short screen has no room for it.
  return (
    <div className="fixed inset-x-0 top-0 bottom-14 overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white px-4 pt-4 text-blue-950 lg:bottom-0 dark:bg-none dark:bg-[var(--app-bg)] dark:text-gray-100">
      <div className="mx-auto flex h-full max-w-md flex-col gap-2">
        <header className="flex shrink-0 flex-col items-center text-center">
          <img src={logo} alt="Wealthcrop" className="h-10 w-auto" />
        </header>

        <AppSplash cagr={CAGR} />

        <section className="no-glass shrink-0 rounded-3xl border border-blue-100 bg-white p-4 shadow-[0_8px_30px_-12px_rgba(30,64,175,0.18)] dark:border-white/10 dark:bg-[#0f172a] dark:shadow-none">
          <h1 className="sr-only">Get started</h1>

          <form onSubmit={submit} noValidate className="flex flex-col gap-2">
            <label htmlFor="app-email" className="text-sm font-medium text-slate-700 dark:text-gray-300">
              Email address
            </label>
            <div className="flex items-center rounded-2xl border border-slate-300 bg-white dark:border-white/10 dark:bg-white/5 focus-within:border-blue-700 focus-within:ring-1 focus-within:ring-blue-700">
              <HiOutlineMail className="ml-4 mr-2 shrink-0 text-xl text-slate-600 dark:text-gray-400" aria-hidden="true" />
              <input
                id="app-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "app-email-error" : undefined}
                className="no-glass w-full rounded-2xl bg-transparent py-3 pr-4 text-base text-blue-950 dark:text-gray-100 placeholder:text-slate-500 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </div>
            {error && (
              <p id="app-email-error" className="text-sm text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="mt-2 rounded-2xl bg-blue-700 py-3 text-base font-semibold text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.6)] transition hover:bg-blue-800 active:scale-[0.98]"
            >
              Login with OTP
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-medium">
            <Link to="/login" className="flex items-center gap-1 text-blue-700 hover:underline dark:text-blue-400">
              <HiOutlineLockClosed aria-hidden="true" />
              Login with Password
            </Link>
            <Link to="/signup" className="text-blue-700 hover:underline dark:text-blue-400">
              Create account
            </Link>
            <Link to="/" className="text-blue-700 hover:underline dark:text-blue-400">
              Continue as Guest
            </Link>
          </div>
        </section>

        <footer className="flex min-h-12 flex-1 flex-col gap-2 overflow-y-auto pb-3 text-center text-xs leading-relaxed text-slate-600 dark:text-gray-400">
          <DistributorIdentity />
          <p>
            By continuing, you accept our{" "}
            <Link to="/terms" className="text-blue-700 underline dark:text-blue-400">Terms</Link> &{" "}
            <Link to="/privacy" className="text-blue-700 underline dark:text-blue-400">Privacy Policy</Link>.
          </p>
          <p>
            *Illustration assumes {CAGR}% p.a. returns and is not a guarantee. Mutual Fund
            investments are subject to market risks, read all scheme related documents carefully.
          </p>
        </footer>
      </div>
    </div>
  );
}
