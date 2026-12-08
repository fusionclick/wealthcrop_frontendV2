// Pre-login chat assistant (client 2026-12-08): fixed answers, matched on keywords.
// ponytail: keyword scoring, no AI and no server. Swap answer() for an API call when the
// client wants free-form answers; the widget only needs { text, link }.
//
// Every answer stays inside what a mutual fund distributor may say: no fund picks, no
// promised returns (Audit #34 wording rules).

export const GREETING =
  "Hi! I'm the Wealthcrop assistant. Ask me about getting started, KYC, SIPs, fees or withdrawals. I give general information only, not investment advice.";

export const SUGGESTIONS = [
  "How do I start investing?",
  "What documents do I need for KYC?",
  "What is the minimum SIP amount?",
  "Are there any fees?",
];

const ANSWERS = [
  {
    keys: ["start", "begin", "invest", "open", "account", "signup", "sign", "register", "join", "new"],
    text: "Getting started takes a few minutes: sign up with your mobile number, complete your KYC with PAN and Aadhaar, take the Product Suitability Assessment, then pick a fund or a curated basket and start a SIP or a lumpsum.",
    link: { to: "/signup", label: "Sign up" },
  },
  {
    keys: ["kyc", "document", "documents", "pan", "aadhaar", "aadhar", "verification", "verify", "proof"],
    text: "For KYC you need your PAN, your Aadhaar-linked mobile number for the OTP, and your bank account details. KYC is done once and works across all fund houses.",
    link: { to: "/signup", label: "Start KYC" },
  },
  {
    keys: ["minimum", "min", "least", "small", "500", "100", "amount"],
    text: "Most SIPs start at ₹500 a month, and some funds accept less. Lumpsum minimums are set by each fund and shown on its page.",
    link: { to: "/user/mutual_fund/explore", label: "Explore funds" },
  },
  {
    keys: ["sip", "monthly", "systematic", "stepup", "step", "topup"],
    text: "A SIP invests a fixed amount every month, debited automatically from your bank account through a one-time mandate. You can pause, step up or stop it at any time. If the date falls on a holiday, the debit happens the next working day.",
    link: { to: "/calculators", label: "SIP calculator" },
  },
  {
    keys: ["fee", "fees", "charge", "charges", "cost", "free", "commission", "brokerage", "pay"],
    text: "Wealthcrop charges ₹0 platform fees. We distribute regular plans: the fund house pays us a commission that is already included in the fund's expense ratio. The full commission structure is published on our site.",
  },
  {
    keys: ["safe", "secure", "risk", "trust", "registered", "sebi", "amfi", "arn", "legit", "genuine", "fraud"],
    text: "Wealthcrop is an AMFI-registered mutual fund distributor; our ARN is shown at the foot of every page. Orders go through a stock exchange's mutual fund order platform, and units are allotted by the fund house directly in your name. Mutual fund investments are subject to market risks.",
  },
  {
    keys: ["withdraw", "withdrawal", "redeem", "redemption", "sell", "exit", "payout", "money", "back"],
    text: "You can redeem most funds at any time, except ELSS during its 3-year lock-in. Money goes to your registered bank account in about 1 working day for liquid and debt funds, and 2–3 working days for equity funds. Exit load and tax may apply.",
  },
  {
    keys: ["nav", "cutoff", "cut", "time", "timing", "timings"],
    text: "Cut-off for same-day NAV: 1:30 PM for liquid and overnight funds, 3:00 PM for equity, hybrid and debt funds. Orders after the cut-off get the next business day's NAV.",
  },
  {
    keys: ["which", "best", "recommend", "suggest", "good", "top", "return", "returns", "profit", "should"],
    text: "We don't pick funds for you. Take the Product Suitability Assessment and we show the schemes that fit your risk profile, along with Curated Mutual Fund Baskets and Goal-based SIPs. The final choice is always yours. Past returns do not guarantee future returns.",
    link: { to: "/user/mutual_fund/explore", label: "Explore funds" },
  },
  {
    keys: ["tax", "elss", "80c", "saving", "save", "ltcg", "stcg", "capital", "gains"],
    text: "ELSS funds qualify for the Section 80C deduction (under the old tax regime) and have a 3-year lock-in. Gains on mutual funds are taxed as capital gains, and the rate depends on the fund type and how long you held it.",
  },
  {
    keys: ["demat", "folio", "units", "hold", "statement", "track", "portfolio"],
    text: "No demat account is needed. Units are held in a folio with the fund house in your name, and you can track every holding, its NAV and its growth on your dashboard after you sign in.",
  },
  {
    keys: ["goal", "goals", "retirement", "child", "education", "house", "plan", "planning"],
    text: "Goal-based SIPs help you plan for things like retirement, a child's education or a home: set the target amount and date, and we show the monthly SIP needed. Try the Goal Calculator on the home page.",
    link: { to: "/calculators", label: "Calculators" },
  },
  {
    keys: ["app", "android", "ios", "mobile", "download", "iphone"],
    text: "Wealthcrop works fully in your phone's browser, so you can sign in and invest from your phone right now.",
  },
  {
    keys: ["contact", "support", "help", "call", "email", "phone", "complaint", "human", "agent", "talk"],
    text: "You can reach our team at support@wealthcrop.in or through the Support page. Never share your OTP, PIN or password with anyone, including us.",
    link: { to: "/support", label: "Support" },
  },
  {
    keys: ["login", "password", "pin", "forgot", "otp", "locked"],
    text: "Sign in with your mobile number and OTP, or your PAN and PIN. If you forgot your PIN, use 'Forgot PIN' on the login page. Never share an OTP with anyone.",
    link: { to: "/login", label: "Log in" },
  },
  {
    keys: ["hi", "hello", "hey", "namaste", "hii", "salam"],
    text: "Hello! How can I help you today? You can ask about investing, KYC, SIPs, fees or withdrawals.",
  },
  {
    keys: ["thanks", "thank", "thx", "ok", "okay", "great", "bye", "shukriya"],
    text: "You're welcome! Anything else I can help with?",
  },
];

export const FALLBACK = {
  text: "Sorry, I don't have an answer for that yet. Our support team can help: write to support@wealthcrop.in or use the Support page.",
  link: { to: "/support", label: "Support" },
};

const words = (s) => String(s).toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** The best-matching fixed answer: most keyword hits wins, ties go to the earlier entry. */
export function answer(question) {
  const asked = new Set(words(question));
  let best = null;
  let bestHits = 0;
  for (const entry of ANSWERS) {
    const hits = entry.keys.filter((k) => asked.has(k)).length;
    if (hits > bestHits) {
      best = entry;
      bestHits = hits;
    }
  }
  return best ? { text: best.text, link: best.link } : FALLBACK;
}
