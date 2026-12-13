import { useSelector } from "react-redux";
import { usePlatformSettings } from "../hooks/usePlatformSettings";
import { kotakNeoCta } from "../utils/kotakNeo";
import { ArrowUpRight } from "lucide-react";

// QA I4 — outbound link only. No trading or broker credentials happen in this app.
export default function KotakNeoButton({ className = "" }) {
  const token = useSelector((s) => s.auth?.token);
  const investor = useSelector((s) => s.investorData?.data);
  const { data: settings } = usePlatformSettings();
  const { label, href } = kotakNeoCta(Boolean(token) && investor?.kap_mapped, settings);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 ${className}`}
    >
      {label} <ArrowUpRight className="inline-block align-[-0.15em]" size="1em" aria-hidden="true" />
    </a>
  );
}
