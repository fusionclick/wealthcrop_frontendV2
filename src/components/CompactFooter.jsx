import { Link } from "react-router-dom";
import DistributorIdentity from "./DistributorIdentity";

// Client 2026-12-08 — the web's compact footer carries the same lines as the app's sign-in
// screen (AppEntry renders FooterLines too), so the two cannot drift.
const link = "text-blue-700 underline dark:text-blue-400";

export function FooterLines() {
  return (
    <>
      <DistributorIdentity short />
      <p>
        By continuing, you agree to our{" "}
        <Link to="/terms" className={link}>Terms &amp; Conditions</Link>,{" "}
        <Link to="/privacy" className={link}>Privacy Policy</Link> &{" "}
        <Link to="/commission-structure" className={link}>Disclosures</Link>.
      </p>
      <p>Mutual fund investments are subject to market risks, read all scheme related documents carefully.</p>
    </>
  );
}

export default function CompactFooter() {
  return (
    <footer className="flex flex-col gap-2 px-4 py-5 text-center text-xs leading-relaxed text-slate-600 dark:text-gray-400 border-t border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900">
      <FooterLines />
    </footer>
  );
}
