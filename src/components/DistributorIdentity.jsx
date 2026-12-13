import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApi } from "../api/api";
import { nodeUrl } from "../utils/nodeApi";

/**
 * AMFI §1.A — the branding line and the Regular Plan disclosure that must appear on EVERY
 * web page and app screen.
 *
 * ── The font-size rule is the whole point of this component ──────────────────────────────
 * AMFI requires at least 12pt, which the spec spells out as 16px. Tailwind's `text-sm` is
 * 14px and `text-xs` is 12px, and a footer is exactly where a 14px default gets applied
 * without anyone noticing — so the size is written as an inline style rather than a utility
 * class. A utility can be purged, overridden by a later class in the cascade, or "tidied"
 * to text-sm by someone making the footer look balanced; `fontSize: 16` survives all three.
 *
 * ── Why the text is fetched, not hardcoded ───────────────────────────────────────────────
 * The ARN belongs to the distributor, not to the bundle. A stale ARN on a live screen is a
 * misrepresentation to every visitor, and this codebase has already shipped one ARN that
 * belonged to somebody else. The server owns it; a change takes effect without a frontend
 * deploy, and one value cannot be current on one screen and stale on another.
 *
 * ── What happens when the ARN is not configured ──────────────────────────────────────────
 * Nothing renders. An "ARN: " with nothing after it, or a placeholder, is a false statement
 * of registration — worse than an absent line, which is merely incomplete. The absence is
 * loud in the console instead, so an unconfigured deployment is noticed.
 */
/**
 * The same server answer for anything else that states the registration (the homepage trust
 * strip). null while loading; empty strings when not configured — print nothing then.
 */
export function useDistributorIdentity() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    let live = true;
    getApi(nodeUrl("/disclaimers"))
      .then((res) => {
        if (!live) return;
        const data = res?.data?.data || res?.data;
        setInfo({
          line: String(data?.distributor?.line || ""),
          arn: String(data?.distributor?.arn || ""),
          entity: String(data?.distributor?.legal_entity || ""),
          validFrom: String(data?.distributor?.valid_from || ""),
          validUntil: String(data?.distributor?.valid_until || ""),
          address: String(data?.distributor?.address || ""),
          termsUrl: String(data?.distributor?.terms_url || ""),
          privacyUrl: String(data?.distributor?.privacy_url || ""),
          charterUrl: String(data?.distributor?.charter_url || ""),
          commissionUrl: String(data?.commission_url || ""),
          regularPlan: String(data?.disclaimers?.regular_plan_commission || ""),
        });
      })
      .catch(() => live && setInfo({ line: "", arn: "", entity: "", regularPlan: "" }));
    return () => {
      live = false;
    };
  }, []);

  return info;
}

// `short`: the Android sign-in screen's layout (client 2026-12-08). Same server values, same 16px.
export default function DistributorIdentity({ className = "", short = false }) {
  const info = useDistributorIdentity();

  if (!info) return null;

  if (!info.line) {
    // Not a user-facing message: the operator has to see it, the investor must not be shown
    // a half-finished registration claim.
    console.warn("[compliance] DISTRIBUTOR_ARN is not configured — the AMFI identity line is not being shown.");
    return null;
  }

  // ponytail: the strip drops the server text's "to us as an AMFI-registered…" tail (the line
  // above already names us), and its last "commission" opens our own disclosure page.
  const regular = (info.regularPlan || "").replace(/\s+to us as an AMFI-registered Mutual Fund Distributor(?=\.?$)/i, "");
  const at = regular.lastIndexOf("commission");

  if (short) {
    return (
      <div className={`text-gray-700 dark:text-gray-300 ${className}`} style={{ fontSize: 16, lineHeight: 1.5 }}>
        <p className="font-semibold">{info.entity || info.line}</p>
        {info.entity && info.arn ? (
          <p>
            AMFI-Registered Mutual Fund Distributor | {info.arn}
            {info.validFrom && info.validUntil ? ` (Valid: ${info.validFrom} to ${info.validUntil})` : ""}
          </p>
        ) : null}
        <p className="mt-1">
          Regular Plans Only •{" "}
          <Link to="/grievance-redressal" className="underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-400">Grievance</Link>
        </p>
      </div>
    );
  }

  return (
    <div className={`text-gray-700 dark:text-gray-300 ${className}`} style={{ fontSize: 16, lineHeight: 1.5 }}>
      {/* §1.A.1 — legal entity | AMFI-registered Mutual Fund Distributor | ARN */}
      <p className="font-semibold">{info.line}</p>
      {info.validFrom && info.validUntil ? <p>Validity: {info.validFrom} to {info.validUntil}</p> : null}
      {/* §1.A.2 — the Regular Plan and trail commission disclosure. */}
      {regular ? (
        <p className="mt-1">
          {at < 0 ? regular : <>{regular.slice(0, at)}<Link to="/commission-structure" className="underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-400">commission</Link>{regular.slice(at + "commission".length)}</>}
        </p>
      ) : null}
    </div>
  );
}
