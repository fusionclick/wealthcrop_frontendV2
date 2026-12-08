import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { HiOutlineLockClosed, HiOutlineMail } from "react-icons/hi";
import { MdFingerprint } from "react-icons/md";
import { usePlatformSettings } from "../hooks/usePlatformSettings";
import { isMobile } from "../utils/FormSchema";
import { z } from "zod";
import BrandLogo from "../components/BrandLogo";
import DistributorIdentity from "../components/DistributorIdentity";
import AppSplash from "../components/AppSplash";
import ThemeToggle from "../utils/ThemeToggle";
import ResetPin from "./ResetPin";
import { toastError, toastSuccess } from "../utils/notifyCustom";
import axios from "axios";
import { postApi } from "../api/api";
import { biometricAvailable, biometricEnabled, clearBiometric, enableBiometric, unlockBiometric } from "../utils/biometric";
import { saveSession } from "../utils/session";

// The Android app opens here (NativeAndroid MainActivity). Login/signup first; after that the
// investor is in the same web screens as everyone else, so this page only routes.
const CAGR = 12; // the footer disclaimer below states this assumption — change both together

export default function AppEntry() {
  const { token } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [useEmail, setUseEmail] = useState(false);
  const [error, setError] = useState("");
  // QA M8 — PAN + the 4-digit app PIN set after the first login (the client spec calls it M-PIN).
  const [panMode, setPanMode] = useState(false);
  const [pan, setPan] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  // Forgot PIN: null, "email" (ask where to send the OTP) or "reset" (the OTP + new PIN form).
  const [forgot, setForgot] = useState(null);
  const [forgotEmail, setForgotEmail] = useState("");
  const dispatch = useDispatch();
  // Report p.34 §1.5 — mobile (+91) first, but only once the server can send the SMS; until
  // MSG91 is configured the screen stays on email, which works today.
  const { data: settings } = usePlatformSettings();
  const mobileMode = settings?.sms_otp_enabled === true && !useEmail;

  if (token) return <Navigate to="/user/mutual_fund" replace />;

  // PAN + PIN login, typed or read back by the fingerprint (QA M8).
  const loginWithPan = async (pan, pin, viaFingerprint = false) => {
    setBusy(true);
    // axios directly (not postApi): a 401 has to be told apart from a lockout or no network.
    const res = await axios
      .post(`${import.meta.env.VITE_URL}/login-pan`, { pan, pin })
      .then((r) => r.data)
      .catch((err) => {
        toastError(err.response?.data?.message || "Something went wrong");
        return { failed: err.response?.status };
      });
    setBusy(false);
    if (!res?.status || !res?.token) {
      setPin("");
      // The saved PIN was refused, so it was reset since: stop offering the fingerprint.
      if (viaFingerprint && res?.failed === 401) {
        clearBiometric();
        setPan(pan);
        setPanMode(true);
        setError("Your PIN has changed. Log in with PAN & PIN to turn fingerprint login on again.");
      }
      return;
    }
    // Android app: after a typed PIN works, offer the fingerprint once (a cancel is remembered).
    if (!viaFingerprint && biometricAvailable() && !biometricEnabled() && !localStorage.getItem("biometric_declined")) {
      const on = await enableBiometric({ pan, pin, email: res.data?.email ?? "" });
      if (!on) localStorage.setItem("biometric_declined", "1");
    }
    localStorage.setItem("username", res.data?.name ?? "");
    localStorage.setItem("email", res.data?.email ?? "");
    localStorage.setItem("Kstatus", res.data?.kyc_status ?? "");
    // The session every other login leaves (account list, current account for the PIN lock);
    // res.pin_set is true and the PIN was just entered, so the app lock is satisfied.
    saveSession(res, dispatch);
    navigate("/user/mutual_fund", { replace: true });
  };
  const fingerprintLogin = async () => {
    setError("");
    const saved = await unlockBiometric();
    if (saved) return loginWithPan(saved.pan, saved.pin, true);
    // A newly added fingerprint turns it off (the app clears the saved PIN).
    if (!biometricEnabled()) {
      setPanMode(true);
      setError("Fingerprint login is off. Log in with PAN & PIN to turn it on again.");
    }
  };
  const fingerprintOn = biometricEnabled();

  // ponytail: hands off to the existing OTP login (it takes an email or a verified mobile).
  const submit = async (e) => {
    e.preventDefault();
    if (panMode) {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) return setError("Enter your 10-character PAN, e.g. ABCDE1234F");
      if (!/^\d{4}$/.test(pin)) return setError("Enter your 4-digit PIN");
      return loginWithPan(pan, pin);
    }
    if (mobileMode) {
      if (!isMobile(mobile)) return setError("Enter your 10-digit mobile number");
      return navigate("/login", { state: { identity: mobile } });
    }
    const value = email.trim();
    if (!z.string().email().safeParse(value).success) return setError("Enter a valid email address");
    navigate("/login", { state: { identity: value } });
  };
  const switchMode = () => {
    setUseEmail((v) => !v);
    setError("");
  };
  const sendPinOtp = async (e) => {
    e.preventDefault();
    const value = forgotEmail.trim().toLowerCase();
    if (!z.string().email().safeParse(value).success) return setError("Enter the email on your account");
    setBusy(true);
    const res = await postApi(`${import.meta.env.VITE_URL}${import.meta.env.VITE_FORGET_PIN}`, { email: value });
    setBusy(false);
    if (!res?.status) return;
    setError("");
    if (res.auto_reset) {
      // Local dev server only: it resets the PIN on the spot instead of emailing an OTP.
      toastSuccess(`New PIN: ${res.pin}`);
      return setForgot(null);
    }
    toastSuccess(res.message || "OTP sent to your email");
    setForgotEmail(value);
    setForgot("reset");
  };
  const togglePan = () => {
    setPanMode((v) => !v);
    setPin("");
    setError("");
  };

  // QA M1: one fixed, non-scrolling screen, full height (no bottom nav before login, report p.33).
  // Nothing here scrolls the page, so the keyboard cannot shift it; only the compliance footer
  // scrolls inside itself when a short screen has no room for it.
  return (
    <div className="fixed inset-0 overflow-hidden bg-gradient-to-b from-blue-50 via-white to-white px-4 pt-4 text-blue-950 dark:bg-none dark:bg-[var(--app-bg)] dark:text-gray-100">
      <div className="mx-auto flex h-full max-w-md flex-col gap-2">
        <header className="relative flex shrink-0 flex-col items-center text-center">
          <BrandLogo className="h-11 w-auto" />
          {/* Theme switch before sign-in too. Absolute, so the logo stays centred and the screen gains no height. */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2">
            <ThemeToggle />
          </div>
        </header>

        <AppSplash cagr={CAGR} />

        <section className="no-glass shrink-0 rounded-3xl border border-blue-100 bg-white p-4 shadow-[0_8px_30px_-12px_rgba(30,64,175,0.18)] dark:border-white/10 dark:bg-[#0f172a] dark:shadow-none">
          <h1 className="sr-only">Get started</h1>

          <form onSubmit={submit} noValidate className="flex flex-col gap-2">
            {panMode ? (
            <>
            <label htmlFor="app-pan" className="text-sm font-medium text-slate-700 dark:text-gray-300">
              PAN
            </label>
            <input
              id="app-pan"
              value={pan}
              onChange={(e) => {
                setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10));
                setError("");
              }}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="ABCDE1234F"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "app-email-error" : undefined}
              className="no-glass w-full rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-base uppercase tracking-wider text-blue-950 dark:border-white/10 dark:bg-white/5 dark:text-gray-100 placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
            />
            <label htmlFor="app-pin" className="text-sm font-medium text-slate-700 dark:text-gray-300">
              PIN
            </label>
            <input
              id="app-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, "").slice(0, 4));
                setError("");
              }}
              placeholder="4-digit PIN"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "app-email-error" : undefined}
              className="no-glass w-full rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-base tracking-[0.5em] text-blue-950 dark:border-white/10 dark:bg-white/5 dark:text-gray-100 placeholder:tracking-normal placeholder:text-slate-500 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
            />
            </>
            ) : mobileMode ? (
            <>
            <label htmlFor="app-mobile" className="text-sm font-medium text-slate-700 dark:text-gray-300">
              Mobile number
            </label>
            <div className="flex items-center rounded-2xl border border-slate-300 bg-white dark:border-white/10 dark:bg-white/5 focus-within:border-blue-700 focus-within:ring-1 focus-within:ring-blue-700">
              <span className="ml-4 mr-2 shrink-0 text-base font-medium text-slate-600 dark:text-gray-400">+91</span>
              <input
                id="app-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                autoComplete="tel"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, "").slice(-10));
                  setError("");
                }}
                placeholder="98765 43210"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "app-email-error" : undefined}
                className="no-glass w-full rounded-2xl bg-transparent py-2.5 pr-4 text-base text-blue-950 dark:text-gray-100 placeholder:text-slate-500 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </div>
            </>
            ) : (
            <>
            <label htmlFor="app-email" className="text-sm font-medium text-slate-700 dark:text-gray-300">
              Email address
            </label>
            <div className="flex items-center rounded-2xl border border-slate-300 bg-white dark:border-white/10 dark:bg-white/5 focus-within:border-blue-700 focus-within:ring-1 focus-within:ring-blue-700">
              <HiOutlineMail className="ml-4 mr-2 shrink-0 text-xl text-slate-600 dark:text-gray-400" aria-hidden="true" />
              <input
                id="app-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "app-email-error" : undefined}
                className="no-glass w-full rounded-2xl bg-transparent py-2.5 pr-4 text-base text-blue-950 dark:text-gray-100 placeholder:text-slate-500 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </div>
            </>
            )}
            {error && (
              <p id="app-email-error" className="text-sm text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="mt-1 rounded-2xl bg-blue-700 py-2.5 text-base font-semibold text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.6)] transition hover:bg-blue-800 active:scale-[0.98] disabled:opacity-60"
            >
              {panMode ? (busy ? "Signing in…" : "Login with PIN") : "Login with OTP"}
            </button>
            {fingerprintOn && (
              <button
                type="button"
                onClick={fingerprintLogin}
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-2xl border border-blue-700 py-3 text-base font-semibold text-blue-700 disabled:opacity-60 dark:border-blue-400 dark:text-blue-400"
              >
                <MdFingerprint className="text-2xl" aria-hidden="true" />
                Login with fingerprint
              </button>
            )}
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-medium">
            <button type="button" onClick={togglePan} className="text-blue-700 hover:underline dark:text-blue-400">
              {panMode ? "Login with OTP" : "PAN & PIN"}
            </button>
            {panMode && (
              <button type="button" onClick={() => { setForgot("email"); setError(""); }} className="text-blue-700 hover:underline dark:text-blue-400">
                Forgot PIN?
              </button>
            )}
            {!panMode && settings?.sms_otp_enabled === true && (
              <button type="button" onClick={switchMode} className="text-blue-700 hover:underline dark:text-blue-400">
                {useEmail ? "Use mobile number" : "Continue with Email"}
              </button>
            )}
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
          <DistributorIdentity short />
          <p>
            {/* Client 2026-12-08 wording; the illustration note sits in the carousel card. */}
            By continuing, you agree to our{" "}
            <Link to="/terms" className="text-blue-700 underline dark:text-blue-400">Terms &amp; Conditions</Link>,{" "}
            <Link to="/privacy" className="text-blue-700 underline dark:text-blue-400">Privacy Policy</Link> &{" "}
            <Link to="/commission-structure" className="text-blue-700 underline dark:text-blue-400">Disclosures</Link>.
          </p>
          <p>Mutual fund investments are subject to market risks, read all scheme related documents carefully.</p>
        </footer>
      </div>

      {forgot && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Reset PIN">
          <div className="relative w-[90%] max-w-sm rounded-2xl bg-white p-6 dark:bg-[#020617]">
            {forgot === "reset" ? (
              <ResetPin email={forgotEmail} onBack={() => setForgot(null)} />
            ) : (
              <form onSubmit={sendPinOtp} noValidate className="flex flex-col gap-2">
                <h2 className="text-center text-xl font-semibold">Forgot PIN</h2>
                <label htmlFor="forgot-email" className="text-sm text-slate-700 dark:text-gray-300">
                  Email on your Wealthcrop account
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  inputMode="email"
                  autoCapitalize="none"
                  value={forgotEmail}
                  onChange={(e) => { setForgotEmail(e.target.value); setError(""); }}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border px-4 py-2 dark:border-white/10 dark:bg-white/5"
                />
                {error && <p className="text-sm text-red-600">{error}</p>}
                <button type="submit" disabled={busy} className="mt-2 rounded-lg bg-blue-950 py-2 text-white disabled:opacity-60 dark:bg-blue-600">
                  {busy ? "Sending…" : "Email me an OTP"}
                </button>
                <button type="button" onClick={() => { setForgot(null); setError(""); }} className="text-sm text-blue-600 underline">
                  Cancel
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
