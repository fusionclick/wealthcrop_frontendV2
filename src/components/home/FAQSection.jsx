import React, { useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const faqs = [
  {
    question: "How do I start investing with Wealthcrop?",
    answer:
      "Simply sign up, complete your KYC verification, and explore our curated mutual fund options based on your goals and risk appetite.",
  },
  {
    // Audit #34 — "Yes, … safe" promised what no mutual fund can; the value of units moves
    // with the market. What IS true is how orders and units are held.
    question: "How are my orders and units handled?",
    answer:
      "Orders are placed through a stock exchange's mutual fund order platform, and units are allotted by the fund house in your own name. Mutual fund investments are subject to market risks.",
  },
  {
    question: "Can I withdraw my investments anytime?",
    answer:
      "Most mutual funds allow withdrawals at any time, though exit load and tax implications may apply depending on your holding period.",
  },
  {
    // Audit #34 — a distributor does not recommend funds; it assesses product suitability.
    question: "How do I know which funds suit me?",
    answer:
      "Complete the Product Suitability Assessment and we show which schemes fall within your risk profile, alongside Curated Mutual Fund Baskets and Goal-based SIPs. The choice of scheme is always yours.",
  },
  {
    question: "Is there any minimum investment amount?",
    answer:
      "You can start investing with as little as ₹500 in most SIPs. We believe wealth building should be accessible to everyone.",
  },
  {
    question: "How can I track the performance of my funds?",
    answer:
      "You can view live NAV updates, growth charts, and detailed performance reports anytime from your dashboard.",
  },
];




const FAQSection = () => {
  const [open, setOpen] = useState(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [copied, setCopied] = useState(false);

const navigate = useNavigate()
const handleRedirect = (url)=>{
  navigate(url)
}


  return (
    <section className="py-20 px-6 bg-gray-50 dark:bg-[#020617]">
      <div className="max-w-3xl mx-auto">
        <div className="text-center">
          <span className="inline-block rounded-full bg-blue-100 dark:bg-blue-500/15 px-3 py-1 text-xs font-semibold tracking-wide text-blue-800 dark:text-blue-300">
            FAQ
          </span>
          <h2 className="mt-4 text-3xl md:text-4xl font-bold text-blue-950 dark:text-gray-100">
            Frequently Asked Questions
          </h2>
          <p className="mt-3 text-slate-600 dark:text-gray-400">
            Quick answers about investing with Wealthcrop.
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {faqs.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={i}
                className={`rounded-2xl border bg-white dark:bg-white/5 transition-colors ${
                  isOpen ? "border-blue-300 dark:border-blue-400/40 shadow-sm" : "border-slate-200 dark:border-white/10 hover:border-blue-200 dark:hover:border-white/20"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-blue-950 dark:text-gray-100"
                >
                  {item.question}
                  <span className={`shrink-0 grid place-items-center w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-blue-800 dark:text-blue-300 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>
                    <FaChevronDown size={12} />
                  </span>
                </button>
                {isOpen && (
                  <p className="px-5 pb-5 -mt-1 text-sm leading-relaxed text-slate-600 dark:text-gray-400">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-8 text-center">
          <h3 className="text-xl font-bold text-blue-950 dark:text-gray-100">Still have questions?</h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-gray-400">
            Our support team is here to help. Reach out anytime.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={() => handleRedirect("/support")}
              className="px-6 py-2.5 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Contact Support
            </button>
            {/* A "Live Chat" button here only opened /support again — there was no chat behind
                it. The WhatsApp chat box (FloatingContact) is the chat now. */}
            <a
              href="mailto:support@wealthcrop.in?subject=%5BOther%5D%20Help%20request"
              onClick={() => setEmailOpen(true)}
              className="px-6 py-2.5 rounded-lg font-semibold border border-slate-300 dark:border-white/20 dark:bg-transparent text-blue-950 dark:text-gray-100 hover:bg-slate-50 dark:hover:bg-white/10"
            >
              Email Support
            </a>
          </div>
          {emailOpen && (
            <div className="mt-4 text-sm text-slate-600 dark:text-gray-300" role="status">
              <p className="break-all">support@wealthcrop.in</p>
              <p className="mt-1">No mail app opened? Use Gmail or copy the address.</p>
              <div className="mt-2 flex flex-wrap justify-center gap-4">
                <a className="text-blue-700 dark:text-blue-300 underline" href="https://mail.google.com/mail/?view=cm&fs=1&to=support%40wealthcrop.in&su=%5BOther%5D%20Help%20request" target="_blank" rel="noopener noreferrer">Open Gmail</a>
                <button type="button" className="text-blue-700 dark:text-blue-300 underline" onClick={async () => {
                  try { await navigator.clipboard.writeText("support@wealthcrop.in"); setCopied(true); }
                  catch { setCopied(false); }
                }}>{copied ? "Copied" : "Copy email"}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
