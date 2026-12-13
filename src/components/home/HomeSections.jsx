import { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Target, ShieldCheck, ShoppingBasket, Wallet, LineChart, IdCard, Users, FileText, MessageSquareWarning, FileUp, Smartphone } from "lucide-react";
import { useDistributorIdentity } from "../DistributorIdentity";
import { MF_CATEGORY_MENU } from "../../utils/mfCollections";
import { useAppLinks } from '../../hooks/useAppLinks';
import { QRCodeSVG } from 'qrcode.react';
import { FaAndroid, FaApple } from 'react-icons/fa';

// Client 2026-10-09 — the homepage sections between the hero and the FAQ, in the client's
// order: trust strip, 5-step journey, (planner), category grid, LTCG tax shield, service
// desk, CAS health-check banner, app banner. Small and static, so one file.

const card = "rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5";
const h2 = "text-2xl md:text-3xl font-bold text-blue-950 dark:text-gray-100";
const sub = "mt-2 text-sm text-slate-600 dark:text-gray-400";

/** AMFI registration from the server (never bundled — see DistributorIdentity). */
// Client 2026-12-06 — the trust strip's own wording (both exchanges, at the client's request),
// and the one place the exchanges are named.
export function TrustStrip() {
  const info = useDistributorIdentity();
  const items = [
    info?.arn ? `AMFI-Registered Mutual Fund Distributor • ${info.arn}` : null,
    "Exchange-Integrated: BSE StAR MF & NSE Invest",
    "Direct AMC Folio Allotment • No Demat Required",
    "₹0 Platform Fees • Assisted Regular Plans",
  ].filter(Boolean);
  return (
    <section className="border-y border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#020617] px-6 py-4">
      <ul className="max-w-6xl mx-auto flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm font-medium text-blue-950 dark:text-gray-200">
        {items.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400" /> {t}
          </li>
        ))}
      </ul>
    </section>
  );
}

const JOURNEY = [
  { icon: Target, title: "Goal", text: "Name what you are saving for, by when and how much.", to: "/goals", cta: "Set a goal" },
  { icon: ShieldCheck, title: "Suitability", text: "Answer a short risk profile so only suitable scheme categories are shown.", to: "/risk", cta: "Check suitability" },
  { icon: ShoppingBasket, title: "Basket", text: "Pick one scheme or a curated basket of several.", to: "/baskets", cta: "See baskets" },
  { icon: Wallet, title: "Invest", text: "Lumpsum or SIP, placed through the exchange.", to: "/user/mutual_fund/explore", cta: "Explore funds" },
  { icon: LineChart, title: "Track", text: "Follow every holding, its XIRR and your goal's progress.", to: "/user/mutual_fund/investments", cta: "My investments" },
];

/** Goal ➔ Suitability ➔ Basket ➔ Invest ➔ Track — a step opens its own explanation. */
export function GuidedJourney() {
  const [step, setStep] = useState(0);
  const s = JOURNEY[step];
  return (
    <section className="py-16 px-6 bg-white dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto">
        <h2 className={`${h2} text-center`}>Your investing journey in 5 steps</h2>
        <ol className="mt-8 grid grid-cols-5 gap-2">
          {JOURNEY.map((j, i) => (
            <li key={j.title}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={i === step ? "step" : undefined}
                className={`w-full flex flex-col items-center gap-2 rounded-xl px-2 py-3 transition ${
                  i === step ? "bg-blue-50 dark:bg-white/10" : "hover:bg-slate-50 dark:hover:bg-white/5"
                }`}
              >
                <span
                  className={`h-11 w-11 rounded-full flex items-center justify-center ${
                    i <= step ? "bg-blue-900 text-white dark:bg-blue-500" : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-gray-300"
                  }`}
                >
                  <j.icon size={20} />
                </span>
                <span className="text-xs sm:text-sm font-semibold text-blue-950 dark:text-gray-100">
                  {i + 1}. {j.title}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className={`${card} mt-4 p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between`}>
          <p className="text-slate-700 dark:text-gray-300">{s.text}</p>
          <Link to={s.to} className="shrink-0 px-5 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 dark:bg-blue-500 text-white text-sm font-semibold">
            {s.cta}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Curated baskets + the SEBI category groups (the same list as the Mutual Funds menu). */
export function CategoryGrid() {
  return (
    <section className="py-16 px-6 bg-slate-50 dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h2 className={h2}>Curated Scheme Baskets &amp; Categories</h2>
            <p className={sub}>Schemes grouped the way SEBI categorises them, for your own evaluation.</p>
          </div>
          <Link to="/baskets" className="self-start md:self-auto px-5 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 dark:bg-blue-500 text-white text-sm font-semibold">
            Curated Scheme Baskets
          </Link>
        </div>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MF_CATEGORY_MENU.map((g) => (
            <div key={g.id} className={`${card} p-5`}>
              <h3 className="font-semibold text-blue-950 dark:text-gray-100">{g.name}</h3>
              <p className="text-xs text-slate-500 dark:text-gray-400">{g.subtext}</p>
              <ul className="mt-3 space-y-1.5">
                {g.items.map((it) => (
                  <li key={it.slug}>
                    <Link to={`/mutual_fund/collections/${it.slug}`} className="text-sm text-blue-800 dark:text-blue-300 hover:underline">
                      {it.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Equity long-term gains: ₹1.25 lakh exempt per financial year, 12.5% above it (Budget 2024;
// unchanged by Budget 2026 for FY 2026-27). Cess and surcharge left out — it is an estimate.
const LTCG_EXEMPT = 125000;
const LTCG_RATE = 0.125;

/**
 * How much of this year's exemption is left, and what booking that much gain would save.
 * The Reports page passes both numbers from the investor's own lots (ltcgShieldInputs); on the
 * home page a signed-in investor gets a link there instead of typing them.
 */
export function TaxShield({ booked: bookedFromLots, unrealised: unrealisedFromLots } = {}) {
  const prefilled = bookedFromLots != null;
  const { token } = useSelector((state) => state.auth);
  const [booked, setBooked] = useState(prefilled ? String(bookedFromLots) : "");
  const [unrealised, setUnrealised] = useState(prefilled ? String(unrealisedFromLots ?? "") : "");
  const left = Math.max(0, LTCG_EXEMPT - (Number(booked) || 0));
  const harvest = Math.min(left, Math.max(0, Number(unrealised) || 0));
  const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const input = "w-full mt-1 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-sm text-blue-950 dark:text-gray-100";
  return (
    <section className="py-16 px-6 bg-white dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8 items-center">
        <div>
          <h2 className={h2}>LTCG Tax Shield</h2>
          <p className={sub}>
            Long-term gains on equity funds are tax-free up to {inr(LTCG_EXEMPT)} each financial year and taxed at 12.5% above it.
            Booking gains within that limit before 31 March, and reinvesting, resets your cost without tax.
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-gray-400">An estimate before cess and surcharge, not tax advice. Confirm with a tax professional.</p>
        </div>
        <div className={`${card} p-6 space-y-4`}>
          <label className="block text-sm text-slate-700 dark:text-gray-300">
            Long-term gains already booked this year (₹)
            <input type="number" min="0" inputMode="decimal" value={booked} onChange={(e) => setBooked(e.target.value)} className={input} placeholder="0" />
          </label>
          <label className="block text-sm text-slate-700 dark:text-gray-300">
            Unrealised long-term gains in your equity funds (₹)
            <input type="number" min="0" inputMode="decimal" value={unrealised} onChange={(e) => setUnrealised(e.target.value)} className={input} placeholder="e.g. 200000" />
          </label>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-50 dark:bg-white/5 p-3">
              <p className="text-slate-500 dark:text-gray-400">Gain you can book tax-free</p>
              <p className="text-lg font-semibold text-blue-950 dark:text-gray-100">{inr(harvest)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-white/5 p-3">
              <p className="text-slate-500 dark:text-gray-400">Tax it keeps out of a later sale</p>
              <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">{inr(harvest * LTCG_RATE)}</p>
            </div>
          </div>
          {prefilled ? (
            <p className="text-xs text-slate-500 dark:text-gray-400">Filled in from your orders on this platform. Gains made elsewhere are not included.</p>
          ) : (
            <Link to="/reports" className="inline-block text-sm font-semibold text-blue-800 dark:text-blue-300 hover:underline">
              {token ? "Fill this in from my holdings →" : "See your capital gains report →"}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

const DESK = [
  { icon: IdCard, title: "Digital KYC & bank details", text: "Complete or update KYC and your bank account online.", to: "/kyc" },
  { icon: Users, title: "Nominee audit", text: "Check every folio has a nominee, and update it.", to: "/profile/nominee_details" },
  { icon: Users, title: "Family folios", text: "Add family members' accounts and switch between them.", to: "/profile" },
  { icon: FileText, title: "Statements", text: "Account statement, P&L and capital gains.", to: "/reports" },
  { icon: MessageSquareWarning, title: "Raise a request", text: "Service requests and grievances, tracked to closure.", to: "/support/complaint" },
];

/** Family Folio & Digital Service Desk — non-transaction services in one place. */
export function ServiceDesk() {
  return (
    <section className="py-16 px-6 bg-slate-50 dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto">
        <h2 className={h2}>Family Folio &amp; Digital Service Desk</h2>
        <p className={sub}>Everything that is not a purchase: KYC, bank, nominees, statements and requests.</p>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {DESK.map((d) => (
            <Link key={d.title} to={d.to} className={`${card} p-5 hover:border-blue-400 transition`}>
              <d.icon size={22} className="text-blue-800 dark:text-blue-300" />
              <h3 className="mt-3 font-semibold text-blue-950 dark:text-gray-100">{d.title}</h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-gray-400">{d.text}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Signed-in investors can open the CAS importer directly. */
export function CasBanner() {
  return (
    <section className="px-6 py-12 bg-white dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto rounded-2xl bg-blue-950 dark:bg-white/5 dark:border dark:border-white/10 text-white p-8 flex flex-col md:flex-row md:items-center gap-6 justify-between">
        <div>
          <h2 className="text-2xl font-bold">Portfolio Health-Check from your CAS</h2>
          <p className="mt-2 text-sm text-blue-100 dark:text-gray-400">
            Upload your Consolidated Account Statement to see funds held anywhere — overlap, allocation and returns in one view.
          </p>
        </div>
        <div className="shrink-0 flex flex-wrap gap-3">
          <Link to={localStorage.getItem("token") ? "/user/mutual_fund/external?cas=1" : "/track"} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white text-blue-950 dark:bg-blue-500 dark:text-white text-sm font-semibold">
            <FileUp size={16} /> Upload CAS
          </Link>
          {/* QA I24 — the health-check's Check Stock Overlap tool. */}
          <Link to={localStorage.getItem("token") ? "/user/mutual_fund/external?overlap=1" : "/track"} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/70 text-white text-sm font-semibold">
            Check Stock Overlap
          </Link>
        </div>
      </div>
    </section>
  );
}

// The Android destination can be a directly hosted WebView APK or a published store listing.

export function AppBanner() {
  const { appStore, playStore, androidLabel } = useAppLinks();
  // iOS shows beside Android always (as in the footer); it links only once Admin sets app_store_url.
  const stores = [
    playStore && [androidLabel, playStore, FaAndroid],
    ["iOS app", appStore, FaApple],
  ].filter(Boolean);
  // H15 — no store listing yet, so no banner at all (the client asked for no APK placeholder).
  if (!playStore && !appStore) return null;
  const perks = [
    [LineChart, "Track your portfolio"],
    [Target, "Start SIPs & goals"],
    [MessageSquareWarning, "Raise requests"],
  ];
  return (
    <section className="px-6 py-16 bg-slate-50 dark:bg-[#020617]">
      <div className="max-w-6xl mx-auto rounded-3xl border border-blue-100 dark:border-white/10 bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-blue-950/40 dark:via-white/5 dark:to-indigo-950/30 p-8 md:p-12 grid md:grid-cols-[1fr_auto] gap-10 items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-100 dark:bg-blue-500/15 px-3 py-1 text-xs font-semibold text-blue-800 dark:text-blue-300">
            <Smartphone size={14} /> Mobile app
          </span>
          <h2 className="mt-4 text-3xl md:text-4xl font-bold text-blue-950 dark:text-gray-100">Wealthcrop on your phone</h2>
          <p className="mt-3 max-w-lg text-slate-600 dark:text-gray-400">Invest, track and raise requests from anywhere, in one app.</p>
          <ul className="mt-6 flex flex-wrap gap-3">
            {perks.map(([Icon, t]) => (
              <li key={t} className="inline-flex items-center gap-2 rounded-lg bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-3 py-2 text-sm font-medium text-blue-950 dark:text-gray-200">
                <Icon size={16} className="text-blue-700 dark:text-blue-300" /> {t}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            {/* No href (no app_store_url yet) = same look, but not a link: an <a> without href is inert. */}
            {stores.map(([label, url, Icon]) => (
              <a key={label} href={url || undefined} aria-disabled={!url || undefined} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-950 hover:bg-blue-900 dark:bg-blue-500 dark:hover:bg-blue-600 text-white text-sm font-semibold transition">
                <Icon size={18} /> {label}
              </a>
            ))}
          </div>
        </div>
        {/* Desktop only: a phone cannot scan its own screen. White in dark mode too, so scanners read it. */}
        <div className="hidden md:flex flex-col items-center gap-3 no-glass rounded-2xl bg-white dark:bg-white p-5 shadow-lg border border-slate-200 dark:border-white/10">
          <QRCodeSVG value={playStore || appStore} size={140} />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-700">Scan to get the app</p>
        </div>
      </div>
    </section>
  );
}
