import { postApiWithToken } from "../api/api";
import { nodeUrl } from "../utils/nodeApi";

/** Node /portfolio-metrics for these holdings — shared by My Investments and the combined portfolio, one cache. */
export const metricsQuery = (holdings) => ({
  queryKey: ["portfolioMetrics", holdings],
  queryFn: () => postApiWithToken(nodeUrl("/portfolio-metrics"), { holdings }, { silent: true }),
  select: (res) => res?.data || null,
  enabled: holdings.length > 0,
  staleTime: 30 * 60 * 1000,
  retry: false,
});
