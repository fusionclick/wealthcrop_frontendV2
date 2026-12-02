import { Link } from "react-router-dom";
import DistributorIdentity, { useDistributorIdentity } from "./DistributorIdentity";

// Client report p.35 (mobile) — no full footer on a phone; the home page gets this one, two or
// three lines, as in the footer-mobile-home-screen-page mock-up. Every other mobile page keeps
// only the AMFI identity line (App.jsx), which §1.A requires on every screen.
const link = "underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-400";

export default function CompactFooter() {
  const info = useDistributorIdentity();

  return (
    <footer className="px-4 py-5 text-center border-t border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900">
      <DistributorIdentity />
      <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
        Mutual Fund investments are subject to market risks. Read all scheme related documents carefully before investing.
      </p>
      <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 space-x-2">
        {info?.commissionUrl && (
          <><a href={info.commissionUrl} target="_blank" rel="noopener noreferrer" className={link}>Commission Structure</a><span>•</span></>
        )}
        <Link to="/terms" className={link}>Legal Disclosures</Link><span>•</span>
        <Link to="/grievance-redressal" className={link}>Grievance</Link>
      </p>
    </footer>
  );
}
