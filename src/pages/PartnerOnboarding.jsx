// Client 2026-12-13 — "Partner Console" (footer link): the client's partner-self-onboarding mockup,
// a four-step accordion, in this site's colours. It posts to Laravel /partner-onboarding; the
// application then waits in Admin → Business Partners, and the partner's login stays locked until
// the Business Super Admin approves it. The mockup's "Preview Encoded Payload" is left out: base64 in
// the browser protects nothing. The server encrypts the account number instead.
import { useEffect, useState } from "react";
import axios from "axios";
import { ChevronDown, CheckCircle2 } from "lucide-react";
import { laravelUrl } from "../utils/nodeApi";
import { useDistributorIdentity } from "../components/DistributorIdentity";

// ponytail: the production partner portal host, as provisioned (Wealthcrop_Portal_Logins).
const PARTNER_LOGIN = "https://mfd.wealthcrop.co/mfd/login";

const FLASH = [
  "Grow your wealth distribution practice — start as a Business Associate or Empanelled Sub-Distributor with fast digital onboarding & monthly trail payouts!",
  "Join as a Business Associate with your EUIN & NISM V-A / KYD — enable white-label branding anytime from partner settings!",
  "Existing ARN holder? Empanel as a Sub-Distributor to unlock turnkey web/mobile tools, CAS analytics & automated trail MIS!",
];

const TRACKS = [
  {
    id: "BUSINESS_ASSOCIATE", tag: "Most Popular · Mapped EUIN", name: "1. Business Associate",
    desc: "Join with your EUIN & NISM V-A / KYD under Wealthcrop's platform. Start on your partner portal, enable white-label branding anytime, and earn up to 91% trail share*.",
  },
  {
    id: "SUB_DISTRIBUTOR", tag: "Own ARN + EUIN", name: "2. Empanelled Sub-Distributor",
    desc: "Bring your existing ARN & EUIN to scale with turnkey web/mobile tools, CAS analytics, and transparent trail payouts.",
  },
];

const NEXT = [null, "Next: Identity & Credentials", "Next: Registered Address", "Next: Payout Bank & Consent"];

const STEPS = [
  ["Partnership Track & Portal Setup", "Select Business Associate (Mapped EUIN) or Empanelled Sub-Distributor (Own ARN). White-labeling can also be enabled later in partner settings."],
  ["Partner Identity & AMFI Credentials", "Name, firm, contact, PAN (masked view), EUIN & NISM/KYD validity, portal password"],
  ["Registered Office / Correspondence Address", "Street address, city, state & 6-digit PIN code"],
  ["Payout Bank Details & Compliance Declarations", "Account number (masked), IFSC, cheque proof & mandatory declarations"],
];

// Which step holds each field, so a server error opens the right one.
const STEP_OF = {
  track: 0, arn_code: 0, portal_slug: 0, wl_domain: 0, wl_color: 0, wl_logo: 0,
  name: 1, firm_name: 1, email: 1, phone: 1, pan: 1, euin: 1, nism_ref: 1, reg_expiry: 1, gstin: 1, password: 1,
  addr1: 2, addr2: 2, city: 2, state: 2, pin: 2,
};

const field =
  "w-full rounded-lg border border-gray-300 dark:border-[var(--border-color)] bg-white dark:bg-[var(--white-5)] px-3 py-2 text-sm text-gray-900 dark:text-[var(--text-primary)] focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 read-only:bg-gray-100 read-only:text-gray-500 dark:read-only:bg-white/5";
const label = "text-xs font-semibold text-gray-800 dark:text-[var(--text-primary)]";
const btnPrimary = "rounded-full bg-blue-900 hover:bg-blue-800 disabled:opacity-60 px-5 py-2 text-sm font-semibold text-white transition";
const btnOutline = "rounded-full border border-blue-900 dark:border-white/20 bg-white dark:bg-transparent px-5 py-2 text-sm font-semibold text-blue-900 dark:text-gray-100 hover:bg-sky-50 dark:hover:bg-white/5 transition";

const Field = ({ label: text, req, children, className = "" }) => (
  <label className={`flex flex-col gap-1 ${className}`}>
    <span className={label}>{text} {req && <span className="text-red-600">*</span>}</span>
    {children}
  </label>
);

const Vault = ({ text, shown, onToggle }) => (
  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:border-[var(--border-color)] dark:bg-white/5 dark:text-[var(--text-secondary)]">
    <span>{text}</span>
    <button type="button" onClick={onToggle} className="rounded-md border border-gray-300 bg-white px-2.5 py-1 font-bold text-gray-600 hover:text-blue-900 dark:border-[var(--border-color)] dark:bg-transparent dark:text-[var(--text-secondary)]">
      {shown}
    </button>
  </div>
);

const EMPTY = {
  track: "BUSINESS_ASSOCIATE", arn_code: "", portal_slug: "", wl_domain: "", wl_color: "#0d9488", wl_logo: "",
  name: "", firm_name: "", email: "", phone: "", pan: "", euin: "", nism_ref: "", reg_expiry: "", gstin: "", password: "", password_confirmation: "",
  addr1: "", addr2: "", city: "", state: "", pin: "",
  bank_holder: "", bank_name: "", bank_type: "CURRENT", bank_account: "", bank_ifsc: "",
};

const PartnerOnboarding = () => {
  const info = useDistributorIdentity();
  const platformArn = info?.arn ? (/^ARN/i.test(info.arn) ? info.arn.toUpperCase() : `ARN-${info.arn}`) : "";
  const [f, setF] = useState(EMPTY);
  const [open, setOpen] = useState([true, false, false, false]);
  const [done, setDone] = useState([false, false, false, false]);
  const [wl, setWl] = useState(false);
  const [showPan, setShowPan] = useState(false);
  const [showAcc, setShowAcc] = useState(false);
  const [cheque, setCheque] = useState(null);
  const [decl, setDecl] = useState({ accuracy: false, rules: true });
  const [alert, setAlert] = useState(null);
  const [sending, setSending] = useState(false);
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setFlash((i) => (i + 1) % FLASH.length), 4500);
    return () => clearInterval(t);
  }, []);

  const ba = f.track === "BUSINESS_ASSOCIATE";
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const openOnly = (i) => setOpen([0, 1, 2, 3].map((k) => k === i));
  const advance = (from) => { setDone((d) => d.map((v, k) => (k === from ? true : v))); openOnly(from + 1); };
  const fail = (step, msg) => { openOnly(step); setAlert({ ok: false, msg }); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const submit = async (e) => {
    e.preventDefault();
    const up = (v) => v.trim().toUpperCase();
    if (!ba && !/^ARN-[0-9]{5,7}$/.test(up(f.arn_code))) return fail(0, "Valid ARN (ARN-XXXXXX) is required for a Sub-Distributor.");
    if (!/^E[0-9]{6}$/.test(up(f.euin))) return fail(1, "A valid AMFI EUIN (EXXXXXX) is required.");
    if (wl && !f.wl_domain.trim()) return fail(0, "Please enter your custom domain or uncheck the ready white-label option.");
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(up(f.pan))) return fail(1, "Please enter a valid 10-character PAN (e.g., ABCDE1234F).");
    if (!/^[0-9]{10}$/.test(f.phone.trim())) return fail(1, "Please enter a valid 10-digit mobile number.");
    if (f.password.length < 8 || f.password !== f.password_confirmation) return fail(1, "Choose a portal password of at least 8 characters and type it twice.");
    if (!/^[0-9]{6}$/.test(f.pin.trim())) return fail(2, "Please enter a valid 6-digit PIN code.");
    if (!/^[0-9]{6,18}$/.test(f.bank_account.trim()) || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(up(f.bank_ifsc))) {
      return fail(3, "Please enter a valid bank account number and 11-character IFSC code.");
    }

    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => {
      if (k.startsWith("wl_") && !wl) return;
      if (k === "arn_code" && ba) return; // the server applies the platform ARN
      if (v !== "") fd.append(k, v.trim ? (k.startsWith("password") ? v : v.trim()) : v);
    });
    if (cheque) fd.append("cheque", cheque);
    fd.append("decl_accuracy", decl.accuracy ? "1" : "0");
    fd.append("decl_mf_rules", decl.rules ? "1" : "0");

    setSending(true);
    try {
      const res = await axios.post(laravelUrl("/partner-onboarding"), fd, { headers: { Accept: "application/json" } });
      setAlert({ ok: true, msg: res.data?.message || "Application received.", ref: res.data?.ref });
      setF(EMPTY); setCheque(null); setDone([true, true, true, true]); setOpen([false, false, false, false]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const errors = err.response?.data?.errors || {};
      const first = Object.keys(errors)[0];
      fail(STEP_OF[first] ?? 3, (first && errors[first][0]) || err.response?.data?.message || "Could not submit. Please try again.");
    } finally {
      setSending(false);
    }
  };

  // Plain functions, not components: a component defined in here would remount its inputs on
  // every keystroke and drop the focus.
  const header = (i) => (
    <button type="button" onClick={() => setOpen((o) => o.map((v, k) => (k === i ? !v : v)))}
      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-sky-50/60 dark:bg-transparent dark:hover:bg-white/5">
      <span className="flex items-center gap-3">
        <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${done[i] ? "bg-emerald-500" : "bg-blue-900 dark:bg-blue-700"}`}>{i + 1}</span>
        <span>
          <span className="block text-[15px] font-semibold text-blue-950 dark:text-gray-100">{STEPS[i][0]}</span>
          <span className="block text-xs text-gray-600 dark:text-[var(--text-secondary)]">{STEPS[i][1]}</span>
        </span>
      </span>
      <span className="flex items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${done[i] ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-[var(--text-secondary)]"}`}>
          {done[i] ? "Reviewed" : i === 0 ? "Step 1" : "Collapsed"}
        </span>
        <ChevronDown size={16} className={`text-gray-500 transition-transform ${open[i] ? "rotate-180" : ""}`} />
      </span>
    </button>
  );

  const card = (i, children) => (
    <section className="mb-4 overflow-hidden rounded-xl border-l-4 border-sky-600 bg-white shadow-md dark:border-sky-500 dark:bg-[#020617] dark:shadow-white/5">
      {header(i)}
      {open[i] && <div className="border-t border-gray-100 px-5 pb-5 pt-4 dark:border-white/10">{children}</div>}
    </section>
  );

  const footer = (back, next, children) => (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-gray-100 pt-3 dark:border-[var(--border-color)]">
      {back !== undefined ? <button type="button" className={btnOutline} onClick={() => openOnly(back)}>← Back</button> : <span className="text-xs text-gray-500 dark:text-[var(--text-secondary)]">Regular Plans Only · Client 2FA Required on Orders</span>}
      {children || <button type="button" className={btnPrimary} onClick={() => advance(next - 1)}>{NEXT[next]} →</button>}
    </div>
  );

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-sky-50 pt-3 dark:from-[#020617] dark:to-[#020617]">
      <div className="border-b border-sky-100 bg-white/70 px-4 py-2 text-center text-[13px] text-blue-950 dark:border-white/10 dark:bg-white/5 dark:text-gray-200">
        <span className="mr-2 rounded-full bg-blue-900 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Partner Advantage</span>
        {FLASH[flash]}
      </div>

      <header className="px-6 pb-8 pt-10 text-center">
        <h1 className="mb-3 text-3xl font-bold text-blue-950 md:text-4xl dark:text-gray-100">
          Wealthcrop <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 bg-clip-text text-transparent dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400">Partner</span> Onboarding
        </h1>
        <p className="mx-auto max-w-2xl text-gray-600 dark:text-gray-300">
          Start on your partner portal right away, enable white-labeling anytime from partner settings (or attach a ready domain now), and keep sensitive fields protected.
        </p>
        <div className="mx-auto mt-6 inline-flex flex-wrap items-center justify-center gap-4 rounded-xl border-l-4 border-sky-600 bg-white px-5 py-3 text-left shadow-md dark:border-sky-500 dark:bg-[#020617] dark:shadow-white/5">
          <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500 bg-clip-text text-2xl font-bold text-transparent dark:from-blue-400 dark:via-indigo-400 dark:to-emerald-400">Up to 91% Share*</span>
          <span className="text-xs text-gray-600 dark:text-gray-400">High trail revenue share · Optional white-label domain &amp; branding</span>
        </div>
        <div className="mt-4">
          <a href={PARTNER_LOGIN} className="text-sm font-semibold text-blue-900 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400">Already approved? Sign in to the Partner Console →</a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-14">
        {alert && (
          <div className={`mb-3.5 rounded-lg border px-4 py-3 text-sm font-semibold ${alert.ok ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300" : "border-red-300 bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300"}`}>
            {alert.ok && <CheckCircle2 size={16} className="mr-1.5 inline" />}
            {alert.msg}
            {alert.ok && <span className="mt-1 block font-normal">We will email you once it is reviewed. After approval, sign in at <a className="underline" href={PARTNER_LOGIN}>the Partner Console</a> with this email and the password you chose.</span>}
          </div>
        )}

        <form onSubmit={submit} noValidate>
          {card(0, <>
            <div className="grid gap-3 md:grid-cols-2">
              {TRACKS.map((t) => (
                <button key={t.id} type="button" onClick={() => setF((s) => ({ ...s, track: t.id }))}
                  className={`rounded-xl border-2 p-3.5 text-left transition ${f.track === t.id ? "border-sky-600 bg-sky-50 ring-4 ring-sky-600/10 dark:bg-sky-500/10" : "border-gray-200 bg-white hover:border-sky-300 dark:border-white/10 dark:bg-white/5"}`}>
                  <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${t.id === "SUB_DISTRIBUTOR" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"}`}>{t.tag}</span>
                  <span className="block text-sm font-bold text-blue-950 dark:text-[var(--text-primary)]">{t.name}</span>
                  <span className="mt-1 block text-xs text-gray-600 dark:text-[var(--text-secondary)]">{t.desc}</span>
                </button>
              ))}
            </div>
            <div className="mt-3.5 grid gap-3 md:grid-cols-2">
              <Field label={ba ? "Mapped Corporate ARN" : "Sub-Distributor ARN"} req>
                <input className={`${field} uppercase`} readOnly={ba} value={ba ? platformArn : f.arn_code} onChange={set("arn_code")} placeholder={ba ? "Wealthcrop's ARN" : "ARN-XXXXXX"} />
              </Field>
              <Field label="Portal Slug" req>
                <input className={field} value={f.portal_slug} onChange={set("portal_slug")} placeholder="e.g. zenith-wealth" required />
              </Field>
            </div>
            <label className="mt-3 flex items-start gap-2 text-xs text-gray-600 dark:text-[var(--text-secondary)]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-900" checked={wl} onChange={(e) => setWl(e.target.checked)} />
              <span><strong className="text-gray-800 dark:text-[var(--text-primary)]">I already have a custom domain &amp; branding ready</strong> to link now (otherwise you can enable or update white-label settings anytime later from your partner settings).</span>
            </label>
            {wl && (
              <div className="mt-3 grid gap-3 rounded-lg border border-dashed border-sky-300 bg-sky-50/60 p-3 md:grid-cols-3 dark:border-white/15 dark:bg-white/5">
                <Field label="Custom Domain" req><input className={field} value={f.wl_domain} onChange={set("wl_domain")} placeholder="invest.yourbrand.com" /></Field>
                <Field label="Brand Primary Color"><input className={field} value={f.wl_color} onChange={set("wl_color")} /></Field>
                <Field label="Brand Logo URL"><input type="url" className={field} value={f.wl_logo} onChange={set("wl_logo")} placeholder="https://yourbrand.com/logo.png" /></Field>
              </div>
            )}
            {footer(undefined, 1)}
          </>)}

          {card(1, <>
            <Vault text={<><strong>Protected Input Mode:</strong> PAN is masked by default on screen. Use Reveal when typing or checking.</>}
              shown={showPan ? "Hide PAN" : "Show PAN"} onToggle={() => setShowPan((v) => !v)} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Full Name (as per PAN)" req><input className={field} value={f.name} onChange={set("name")} autoComplete="name" /></Field>
              <Field label="Firm / Brand Name" req><input className={field} value={f.firm_name} onChange={set("firm_name")} /></Field>
              <Field label="Official Email" req><input type="email" className={field} value={f.email} onChange={set("email")} autoComplete="email" /></Field>
              <Field label="Mobile Number" req><input type="tel" maxLength={10} className={field} value={f.phone} onChange={set("phone")} placeholder="10-digit mobile" /></Field>
              <Field label="PAN" req><input type={showPan ? "text" : "password"} maxLength={10} className={`${field} uppercase`} value={f.pan} onChange={set("pan")} placeholder="ABCDE1234F" autoComplete="off" /></Field>
              <Field label="AMFI EUIN" req><input maxLength={7} className={`${field} uppercase`} value={f.euin} onChange={set("euin")} placeholder="EXXXXXX" /></Field>
              <Field label="NISM Series V-A / KYD Ref" req><input className={field} value={f.nism_ref} onChange={set("nism_ref")} /></Field>
              <Field label="Registration Valid Until" req><input type="date" className={field} value={f.reg_expiry} onChange={set("reg_expiry")} /></Field>
              <Field label="GSTIN (Optional)"><input maxLength={15} className={`${field} uppercase`} value={f.gstin} onChange={set("gstin")} /></Field>
              <Field label="Portal Password" req><input type="password" className={field} value={f.password} onChange={set("password")} placeholder="Min 8 characters" autoComplete="new-password" /></Field>
              <Field label="Confirm Password" req><input type="password" className={field} value={f.password_confirmation} onChange={set("password_confirmation")} autoComplete="new-password" /></Field>
            </div>
            {footer(0, 2)}
          </>)}

          {card(2, <>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Address Line 1" req><input className={field} value={f.addr1} onChange={set("addr1")} placeholder="Building / Office / Street" /></Field>
              <Field label="Landmark / Locality"><input className={field} value={f.addr2} onChange={set("addr2")} placeholder="Optional" /></Field>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="City" req><input className={field} value={f.city} onChange={set("city")} /></Field>
              <Field label="State" req><input className={field} value={f.state} onChange={set("state")} /></Field>
              <Field label="PIN Code" req><input maxLength={6} className={field} value={f.pin} onChange={set("pin")} placeholder="700001" /></Field>
            </div>
            {footer(1, 3)}
          </>)}

          {card(3, <>
            <Vault text={<><strong>Protected Bank Vault:</strong> Account number is masked on screen and stored encrypted.</>}
              shown={showAcc ? "Hide Account No." : "Show Account No."} onToggle={() => setShowAcc((v) => !v)} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Account Holder Name" req><input className={field} value={f.bank_holder} onChange={set("bank_holder")} /></Field>
              <Field label="Bank Name" req><input className={field} value={f.bank_name} onChange={set("bank_name")} /></Field>
              <Field label="Account Type" req>
                <select className={field} value={f.bank_type} onChange={set("bank_type")}>
                  <option value="CURRENT">Current Account</option>
                  <option value="SAVINGS">Savings Account</option>
                </select>
              </Field>
              <Field label="Bank Account Number" req><input type={showAcc ? "text" : "password"} className={field} value={f.bank_account} onChange={set("bank_account")} autoComplete="off" /></Field>
              <Field label="IFSC Code" req><input maxLength={11} className={`${field} uppercase`} value={f.bank_ifsc} onChange={set("bank_ifsc")} placeholder="HDFC0001234" /></Field>
              <Field label="Cancelled Cheque / Proof"><input type="file" accept=".pdf,.jpg,.jpeg,.png" className={field} onChange={(e) => setCheque(e.target.files[0] || null)} /></Field>
            </div>
            <label className="mt-3.5 flex items-start gap-2 text-xs text-gray-600 dark:text-[var(--text-secondary)]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-900" checked={decl.accuracy} onChange={(e) => setDecl((d) => ({ ...d, accuracy: e.target.checked }))} />
              <span>I confirm all PAN, address, bank, and registration details are accurate and consent to verification and audit logging.</span>
            </label>
            <label className="mt-2 flex items-start gap-2 text-xs text-gray-600 dark:text-[var(--text-secondary)]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-900" checked={decl.rules} onChange={(e) => setDecl((d) => ({ ...d, rules: e.target.checked }))} />
              <span>I agree to offer Regular Plans only with mandatory disclosures, client 2FA order approval, and active KYD/EUIN/ARN for trail payouts.</span>
            </label>
            {footer(2, null, <button type="submit" disabled={sending || !decl.accuracy || !decl.rules} className={btnPrimary}>{sending ? "Submitting…" : "Submit Partner Onboarding"}</button>)}
          </>)}
        </form>

        <p className="mt-2 text-center text-xs text-gray-500 dark:text-gray-400">
          <strong>{info?.entity || "Wealthcrop"}</strong>{platformArn && <> · AMFI-registered Mutual Fund Distributor ({platformArn})</>} · Regular Plans Only.
          {" "}*Trail commission share up to 91% is subject to partner tier, active KYD/EUIN/ARN compliance, and AMC brokerage receipts.
        </p>
      </main>
    </div>
  );
};

export default PartnerOnboarding;
