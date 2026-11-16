// riskQuestions.js
// QA I67 — the client's risk profile (PR p.42-44): five visual questions, option n = n points.
// The server (RiskProfileService) turns them into S_psych 0-100 and multiplies by a capacity
// multiplier read from the investor's KYC record (income, occupation, age).
export const riskQuestions = [
  {
    id: 1,
    question: "What is the primary wealth objective for the capital you invest?",
    options: [
      { score: 1, icon: "🛡️", title: "Capital Protection", label: "Protect my principal amount from market loss, prioritising safety over growth." },
      { score: 2, icon: "🏦", title: "Stable Income", label: "Earn returns slightly higher than traditional bank fixed deposits with minimal price swings." },
      { score: 3, icon: "⚖️", title: "Balanced Growth", label: "Achieve steady wealth accumulation over time, accepting moderate short-term market movement." },
      { score: 4, icon: "🚀", title: "Aggressive Wealth Creation", label: "Maximize long-term compounding growth, comfortably accepting significant market volatility." },
    ],
  },
  {
    id: 2,
    question: "How long do you intend to stay invested before you begin withdrawing funds?",
    options: [
      { score: 1, icon: "⏱️", title: "Near-Term", label: "Less than 1 year (High priority on quick liquidity)" },
      { score: 2, icon: "📅", title: "Short-Term", label: "1 to 3 years" },
      { score: 3, icon: "🗓️", title: "Medium-Term", label: "3 to 5 years" },
      { score: 4, icon: "🌳", title: "Long-Term", label: "More than 5 years (Focus on multi-year compounding)" },
    ],
  },
  {
    id: 3,
    question: "In your personal view, how do you define financial market volatility?",
    options: [
      { score: 1, icon: "⚠️", title: "Threat", label: "Volatility represents a risk of permanent capital loss that makes me uneasy." },
      { score: 2, icon: "❓", title: "Uncertainty", label: "Volatility is unpredictable and requires a cautious, conservative approach." },
      { score: 3, icon: "💡", title: "Opportunity", label: "Volatility creates price adjustments that lead to long-term growth." },
      { score: 4, icon: "🎯", title: "Advantage", label: "Volatility provides exciting market entry points to build wealth." },
    ],
  },
  {
    id: 4,
    question: "If a sudden market downturn reduces your portfolio value by 25% within a month, how would you respond?",
    options: [
      { score: 1, icon: "🚪", title: "Exit Position", label: "Redeem my entire investment immediately to protect my remaining capital." },
      { score: 2, icon: "↘️", title: "De-risk Allocation", label: "Liquidate a portion of my equity holdings and reallocate into lower-risk debt funds." },
      { score: 3, icon: "⏸️", title: "Maintain Course", label: "Hold my existing investments and wait patiently for the market to recover." },
      { score: 4, icon: "➕", title: "Accumulate More", label: "Invest additional funds at discounted prices to lower my overall purchase cost." },
    ],
  },
  {
    id: 5,
    question: "Reviewing these 5-year historical risk and return scenarios, which portfolio range matches your comfort level?",
    // gain / downside are the spec's "Visual Metrics", drawn as bars.
    options: [
      { score: 1, title: "Conservative Portfolio", gain: 8, downside: 2 },
      { score: 2, title: "Balanced Portfolio", gain: 18, downside: 10 },
      { score: 3, title: "Growth Portfolio", gain: 28, downside: 20 },
      { score: 4, title: "High-Growth Portfolio", gain: 40, downside: 35 },
    ],
  },
];

/** Q0 — asked only when re-profiling before the 6-month review date. Codes match RiskProfileRequest::REPROFILE_REASONS. */
export const reprofileQuestion = {
  question: "What is the primary reason for updating your investment profile today?",
  options: [
    ["A", "Re-evaluating financial goals or investment timeframe"],
    ["B", "Material change in income or active debt/EMI commitments"],
    ["C", "Adjustment in household expenses or family dependents"],
    ["D", "My existing risk score no longer reflects my current mindset"],
  ],
};
