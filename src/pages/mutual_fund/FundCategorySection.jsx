import { FaCoins, FaChartLine, FaChartPie, FaLayerGroup, FaShieldAlt } from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { postApi } from "../../api/api";
import FundListSkeleton from "../../components/ui/skeleton/main/FundListSkeleton";
import { nodeUrl, fundPath } from "../../utils/nodeApi";
import AmcMark from "../../components/AmcMark";
import { collectionSlug, collectionLabel, MF_COLLECTIONS, COLLECTIONS_NOTE } from "../../utils/mfCollections";
import { navLabel, useNavMap } from "../../utils/navSocket";
import { titleCase } from "../../utils/schemeName";

const PAGE_SIZE = 20;
const ICONS = {
  gold_funds: <FaCoins size={28} className="text-amber-500" />,
  large_cap: <FaChartPie size={28} className="text-indigo-500" />,
  mid_cap: <FaChartLine size={28} className="text-cyan-500" />,
  small_cap: <FaChartPie size={28} className="text-pink-500" />,
  flexi_cap: <FaLayerGroup size={28} className="text-emerald-500" />,
  elss: <FaShieldAlt size={28} className="text-sky-500" />,
};

const FundCategorySection = () => {
  const params = useParams();
  const categorySlug = params.categorySlug || params.slug || Object.values(params)[0];
  const navigate = useNavigate();
  const category = collectionSlug(categorySlug);
  const navs = useNavMap();
  const url = nodeUrl(import.meta.env.VITE_GET_ALL_FUNDS || "/master-scheme-list");

  const { data, isLoading } = useQuery({
    queryKey: ["FUNDS", category],
    queryFn: () =>
      postApi(url, {
        start: 0,
        length: PAGE_SIZE,
        category,
      }),
    staleTime: 5 * 60 * 1000,
  });

  const funds = data?.data?.lists || [];
  const title = collectionLabel(category);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 lg:px-8 py-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-sm text-slate-500 dark:text-[var(--text-secondary)] mt-1">{funds.length ? `${funds.length} schemes` : "Mutual fund collection"}</p>
      <p className="text-xs text-slate-500 dark:text-[var(--text-secondary)] mt-1">{COLLECTIONS_NOTE}</p>

      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-3 mt-5">
        {MF_COLLECTIONS.map((item) => {
          const on = category === item.slug;
          return (
            <button
              key={item.slug}
              onClick={() => navigate(`/mutual_fund/collections/${item.slug}`)}
              className={`rounded-2xl p-4 flex flex-col items-center gap-2 border transition ${
                on
                  ? "bg-white dark:bg-[var(--card-bg)] border-slate-300 dark:border-[var(--border-color)] shadow-md"
                  : "bg-slate-100 border-transparent hover:bg-white dark:bg-[var(--card-bg)] hover:shadow-sm"
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-[var(--card-bg)] shadow-sm flex items-center justify-center">{ICONS[item.slug]}</div>
              <p className="text-sm font-medium text-center leading-tight">{item.name}</p>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="mt-6">{FundListSkeleton()}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {funds.map((fund) => (
            <button
              key={`${fund.scheme_isin || fund.scheme_isin}-${fund.scheme_bse_code || fund.scheme_bse_code}`}
              onClick={() =>
                navigate(fundPath(fund.scheme_isin || fund.scheme_isin, fund.scheme_bse_code || fund.scheme_bse_code))
              }
              className="text-left rounded-2xl p-4 bg-white dark:bg-[var(--card-bg)] border border-slate-200 dark:border-[var(--border-color)] shadow-sm hover:shadow-md transition"
            >
              <AmcMark name={fund.name} />
              <p className="text-sm font-semibold mt-3 line-clamp-2 min-h-10">{titleCase(fund.name) || "—"}</p>
              <p className="text-[11px] text-slate-500 dark:text-[var(--text-secondary)] mt-1 line-clamp-1">{fund.subType || fund.category || "Mutual Fund"}</p>
              <p className="text-sm font-medium mt-4">
                {navLabel(fund, navs)}
              </p>
            </button>
          ))}
        </div>
      )}

      {!isLoading && !funds.length && (
        <p className="text-center text-slate-500 dark:text-[var(--text-secondary)] py-16">No funds in this collection yet.</p>
      )}
    </div>
  );
};

export default FundCategorySection;
