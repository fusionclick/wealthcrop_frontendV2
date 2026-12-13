// Client 2026-12-08 — footer v3, the client's footer-reffered mockup: brand + registration,
// two-column Quick Navigation, app + social, then Partner AMCs / Fund Categories /
// Calculators, the Regular Plan box, a collapsible statutory panel and the legal line.
// Layout is the mockup's; colours stay the site's. The registration itself (entity, ARN,
// validity, office) still comes from the server through useDistributorIdentity, never from
// the bundle (Audit #34), and AMFI §1.A text keeps its 16px floor (see DistributorIdentity).
import { Link } from "react-router-dom";
import { Info, ChevronDown, ArrowRight } from "lucide-react";
import { FaAndroid, FaApple, FaLinkedinIn, FaXTwitter, FaYoutube, FaFacebookF } from "react-icons/fa6";
import BrandLogo from "./BrandLogo";
import { useDistributorIdentity } from "./DistributorIdentity";
import { TOP_AMCS, exploreUrl } from "../utils/mfCollections";
import { useAppLinks } from "../hooks/useAppLinks";

const AMFI_CODE_OF_CONDUCT = "https://www.amfiindia.com/Themes/Theme1/downloads/circulars/ARNCircular22a-RevisedCodeofConductforMFDs2022.pdf";
const SUPPORT_EMAIL = "support@wealthcrop.in";
const SUPPORT_PHONE = "+91 33 35442278";

// The mockup's links, pointed at this site's real routes.
const NAV = [
  ["Home", "/"],
  ["About Us", "/about"],
  ["Explore Funds", exploreUrl()],
  ["Goal Investing", "/goals"],
  ["Curated Baskets", "/baskets"],
  ["NFOs", "/nfo"],
  ["Stocks & ETFs", "/user/stocks/explore"],
  ["Upcoming IPOs", "/ipo"],
  ["CAS Health-Check", "/user/mutual_fund/external"],
  ["Learning Center", "/learning-centre"],
  ["Blog & News", "/blogs"],
  ["All Calculators", "/calculators"],
  ["Partner Console", "/partner-console"], // client 2026-12-13: partner onboarding
];

const CATEGORIES = [
  ["Large Cap Funds", "large_cap"],
  ["Flexi & Multi Cap Funds", "flexi_multi_cap"],
  ["Mid & Small Cap Funds", "mid_small_cap"],
  ["ELSS (Tax Savers)", "elss"],
  ["Balanced Advantage Funds", "balanced_advantage"],
  ["Multi-Asset Allocation", "multi_asset"],
  ["Liquid & Overnight Funds", "liquid_overnight"],
  ["Corporate Bond & Gilt", "corporate_bond_gilt"],
  ["Index & Passive Schemes", "index_funds"],
];

const CALCULATORS = [
  ["SIP Calculator", "sip-calculator"],
  ["Lumpsum Calculator", "lumpsum-calculator"],
  ["SWP Calculator", "swp-calculator"],
  ["FD Calculator", "fd-calculator"],
  ["EMI Calculator", "emi-calculator"],
  ["Retirement Planner", "retirement-calculator"],
  ["CAGR Calculator", "cagr-calculator"],
];

// ponytail: handles as given in the client's mockup.
const SOCIAL = [
  ["LinkedIn", "https://linkedin.com/company/wealthcrop", FaLinkedinIn],
  ["X", "https://x.com/wealthcrop", FaXTwitter],
  ["YouTube", "https://youtube.com/@wealthcrop", FaYoutube],
  ["Facebook", "https://facebook.com/wealthcrop", FaFacebookF],
];

// "2024-06-14" → "14-Jun-2024", as the mockup writes it; anything unparseable is shown as sent.
const ddMonYyyy = (d) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
};

const linkCls = "transition-colors hover:text-blue-700 dark:hover:text-blue-400";
const ext = { target: "_blank", rel: "noopener noreferrer" };

const Heading = ({ children, dot = false }) => (
  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-blue-950 dark:text-gray-100">
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />}
    {children}
  </h3>
);

/** An inline row of links separated by bars. */
const Row = ({ heading, items }) => (
  <div>
    <Heading dot>{heading}</Heading>
    <div className="flex flex-wrap items-center gap-y-2 text-sm text-gray-600 dark:text-gray-400">
      {items.map(([label, to], idx) => (
        <span key={label} className="flex items-center">
          <Link to={to} className={linkCls}>{label}</Link>
          {idx !== items.length - 1 && <span className="px-2.5 text-gray-300 dark:text-gray-600">|</span>}
        </span>
      ))}
    </div>
  </div>
);

// No href = the store listing is not live yet: the button shows, says so, and links nowhere.
const StoreButton = ({ href, icon: Icon, label }) => {
  const body = (
    <>
      <Icon className="text-xl text-blue-900 dark:text-gray-200" />
      <span className="leading-tight">
        <span className="block text-[10px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Download for</span>
        <span className="block text-sm font-semibold text-blue-950 dark:text-gray-100">{label}</span>
      </span>
    </>
  );
  const cls = "flex items-center gap-3 rounded-lg border border-gray-300 dark:border-white/15 px-4 py-2";
  return href ? (
    <a href={href} {...ext} className={`${cls} hover:border-blue-600 dark:hover:border-blue-400 transition-colors`}>{body}</a>
  ) : (
    <span aria-disabled="true" className={`${cls} cursor-default`}>{body}</span>
  );
};

const Footer = () => {
  const info = useDistributorIdentity();
  const { appStore, playStore } = useAppLinks();
  // The legal entity is the server's (Admin → Settings), so one name is current everywhere.
  const entity = info?.entity || "Wealthcrop";
  // No registration claim until the server has stated one (DistributorIdentity's rule).
  const registered = Boolean(info?.line && info?.arn);
  const arn = info?.arn ? (/^ARN/i.test(info.arn) ? info.arn : `ARN-${info.arn}`) : "";

  return (
    <footer className="bg-white text-blue-950 dark:bg-gray-900 dark:text-gray-100 border-t-2 border-gray-300 dark:border-white/10">
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        {/* ── Top: brand + registration | quick navigation | app + social ── */}
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-3">
            <Link to="/" className="inline-block">
              <BrandLogo className="w-36 md:w-44" />
            </Link>
            {/* AMFI §1.A.1 — entity, AMFI-registered MFD, ARN: 16px, never smaller. */}
            <div style={{ fontSize: 16, lineHeight: 1.5 }} className="space-y-2">
              <p className="font-bold">{entity}</p>
              {registered && (
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-md border border-blue-300 bg-blue-50 px-2 py-0.5 font-medium text-blue-800 dark:border-blue-400/30 dark:bg-blue-500/10 dark:text-blue-300">
                    AMFI-registered Mutual Fund Distributor
                  </span>
                  {/* ponytail: ARN and its validity share one line, wrapping together. */}
                  <span className="flex items-center gap-2">
                    <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                      {arn}
                    </span>
                    {info.validFrom && info.validUntil && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">(Valid: {ddMonYyyy(info.validFrom)} to {ddMonYyyy(info.validUntil)})</span>
                    )}
                  </span>
                </div>
              )}
            </div>
            <dl className="space-y-1.5 text-sm text-gray-700 dark:text-gray-300">
              {info?.address && (
                <div className="flex gap-2">
                  <dt className="font-semibold shrink-0">Registered Office:</dt>
                  <dd>{info.address}</dd>
                </div>
              )}
              <div className="flex gap-2">
                <dt className="font-semibold">Email ID:</dt>
                <dd><a href={`mailto:${SUPPORT_EMAIL}`} className={linkCls}>{SUPPORT_EMAIL}</a></dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold">Contact No:</dt>
                <dd><a href={`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`} className={linkCls}>{SUPPORT_PHONE}</a></dd>
              </div>
            </dl>
          </div>

          <div>
            <Heading>Quick Navigation</Heading>
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm text-gray-700 dark:text-gray-300">
              {NAV.map(([label, to]) => (
                <Link key={label} to={to} className={linkCls}>{label}</Link>
              ))}
            </div>
            <Link to="/support" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline">
              Service Desk &amp; Support <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            </Link>
          </div>

          <div>
            <Heading>Get the Wealthcrop App</Heading>
            {/* iOS shows beside Android always; it links only once Admin sets app_store_url. */}
            <div className="flex flex-wrap gap-3">
              {playStore && <StoreButton href={playStore} icon={FaAndroid} label="Android App" />}
              <StoreButton href={appStore} icon={FaApple} label="iOS App" />
            </div>
            <p className="mt-5 mb-2 text-sm text-gray-600 dark:text-gray-400">Connect with us:</p>
            <div className="flex gap-2">
              {SOCIAL.map(([label, href, Icon]) => (
                <a
                  key={label}
                  href={href}
                  {...ext}
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-gray-300 dark:border-white/15 text-gray-600 dark:text-gray-300 hover:text-blue-700 hover:border-blue-600 dark:hover:text-blue-400 dark:hover:border-blue-400 transition-colors"
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </div>

        <hr className="border-gray-300 dark:border-white/10" />

        {/* ── Link rows — each AMC and category opens the fund list filtered to it. ── */}
        <Row heading="Partner AMCs" items={TOP_AMCS.map(([label, term]) => [label, exploreUrl({ amc: term })])} />
        <Row heading="Fund Categories & Asset Classes" items={CATEGORIES.map(([label, slug]) => [label, exploreUrl({ collection: slug })])} />
        <Row heading="Financial Calculators & Tools" items={CALCULATORS.map(([label, path]) => [label, `/calculator/${path}`])} />

        {/* ── AMFI §1.A.2 — Regular Plan disclosure, server text, 16px. ── */}
        <div className="flex flex-col md:flex-row md:items-center gap-4 rounded-xl border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 px-4 py-3">
          <p className="flex-1 text-gray-700 dark:text-gray-300" style={{ fontSize: 16, lineHeight: 1.5 }}>
            <strong className="text-blue-950 dark:text-gray-100">Regular Plan Disclosure:</strong>{" "}
            {info?.regularPlan ||
              `All mutual fund transactions on this portal are offered under Regular Plans. ${entity} receives distribution commissions (trail commission) paid directly by Asset Management Companies (AMCs). No direct platform fees or advisory fees are charged to investors.`}
          </p>
          {info?.commissionUrl && (
            <a
              href={info.commissionUrl}
              {...ext}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-blue-600 dark:border-blue-400 px-3 py-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10"
            >
              Commission Structure <ArrowRight size={14} />
            </a>
          )}
        </div>

        {/* ── The detailed notices, collapsed (the mockup's dropper). ── */}
        <details className="group rounded-xl border border-gray-300 dark:border-white/10">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-gray-700 dark:text-gray-300 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <Info size={15} /> Detailed Statutory Disclosures, Grievance Redressal &amp; Non-Advisory Notice
            </span>
            <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 border-t border-gray-300 dark:border-white/10 px-4 py-4 text-sm text-gray-700 dark:text-gray-400">
            <p>
              <strong className="text-blue-950 dark:text-gray-200">Entity Details:</strong> {entity} is an AMFI-registered Mutual Fund
              Distributor{arn ? ` (${arn})` : ""} and an Authorized Person (AP) of Kotak Securities Limited (SEBI Reg. INZ000200137).
              Order execution is processed through recognized stock exchange and clearing corporation infrastructure.
              {/* I44 / Audit #34 / §3.B — the mockup named the exchanges and SEBI's adviser
                  regulations; neither may reach an investor, so the wording is v2's. */}
            </p>
            <p>
              <strong className="text-blue-950 dark:text-gray-200">Non-Advisory Disclaimer:</strong> Pre-configured scheme combinations,
              category filters, and analytical tools are provided solely for self-directed investor evaluation and convenience. They do
              not constitute investment advice or recommendations tailored to any individual.
            </p>
            {/* Kept from footer v2 (client 2026-10-09): the mockup dropped it, compliance did not. */}
            <p>
              <strong className="text-blue-950 dark:text-gray-200">No Assured Returns:</strong> {entity} does not offer any guarantee,
              promise, or assurance of fixed or protected returns on any investments. Past performance and benchmark metrics displayed
              across the platform are strictly for informational purposes and do not guarantee future results.
            </p>
            <p>
              <strong className="text-blue-950 dark:text-gray-200">Grievance Redressal:</strong> For complaints or service queries, please
              follow our internal{" "}
              <Link to="/grievance-redressal" className="text-blue-700 dark:text-blue-400 underline underline-offset-2">Grievance Redressal Mechanism</Link>{" "}
              and write to us at{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-blue-700 dark:text-blue-400 underline underline-offset-2">{SUPPORT_EMAIL}</a>. If your
              grievance remains unresolved after taking it up with us, you may escalate directly via{" "}
              <a href="https://scores.sebi.gov.in/" {...ext} className="text-blue-700 dark:text-blue-400 underline underline-offset-2">SEBI SCORES 2.0</a> or the{" "}
              <a href="https://smartodr.in/" {...ext} className="text-blue-700 dark:text-blue-400 underline underline-offset-2">SMART ODR Portal</a>.
            </p>
          </div>
        </details>

        <div className="rounded-xl border border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 px-4 py-3 text-sm text-gray-700 dark:text-gray-400">
          <strong className="text-blue-950 dark:text-gray-200">STATUTORY &amp; RISK DISCLOSURES:</strong> Mutual Fund investments are subject to
          market risks, read all scheme related documents carefully. The NAVs of the schemes may go up or down depending upon the factors and
          forces affecting the securities market including fluctuations in interest rates. The past performance of mutual funds is not
          necessarily indicative of future performance. Investments in the securities market are subject to market risks; read all related
          documents carefully before investing. Third-party non-broking referral products and services (including Corporate FDs, Pension
          Plans, Insurance, and Loans) facilitated by Wealthcrop are non-exchange traded products where Wealthcrop acts solely as a
          distributor/referral partner. All disputes with respect to distribution activities of non-exchange products will not have access to
          Exchange investor redressal forums or Arbitration mechanisms. Investors are advised to seek appropriate advice from professional
          experts before taking any investment decisions.
        </div>

        {/* ── Legal line. The business panel publishes the approved documents. ── */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-t border-gray-300 dark:border-white/10 pt-5 text-sm text-gray-500 dark:text-gray-400">
          <p>© {new Date().getFullYear()} {entity}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {[
              [info?.termsUrl, "/terms", "Terms of Use"],
              [info?.privacyUrl, "/privacy", "Privacy Policy"],
              [info?.charterUrl, "/investor-charter", "Investor Charter"],
            ].map(([url, path, label]) => (
              <span key={label} className="flex items-center gap-3">
                {url ? <a href={url} {...ext} className={linkCls}>{label}</a> : <Link to={path} className={linkCls}>{label}</Link>}
                <span aria-hidden="true">•</span>
              </span>
            ))}
            <a href={AMFI_CODE_OF_CONDUCT} {...ext} className={linkCls}>AMFI Code of Conduct</a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
