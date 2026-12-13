import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { MF_FAQS } from "../content/mfFaqs";

/** The Support page's accordion, shared. */
export default function FaqList({ items = MF_FAQS, title = "Frequently Asked Questions", className = "" }) {
  const [open, setOpen] = useState(null);
  return (
    <section className={`bg-white shadow-md rounded-xl p-6 md:p-8 dark:bg-[var(--card-bg)] ${className}`}>
      {title && <h2 className="text-2xl font-semibold text-blue-950 mb-5 dark:text-[var(--text-primary)]">{title}</h2>}
      <div className="divide-y divide-gray-200 dark:divide-[var(--border-color)]">
        {items.map((faq, index) => (
          <div key={faq.question} className="py-4">
            <button
              type="button"
              aria-expanded={open === index}
              className="w-full flex justify-between items-center text-left"
              onClick={() => setOpen(open === index ? null : index)}
            >
              <span className="text-gray-900 font-medium text-sm md:text-base dark:text-[var(--text-primary)]">{faq.question}</span>
              <ChevronDown className={`shrink-0 transition-transform duration-300 dark:text-[var(--text-secondary)] ${open === index ? "rotate-180" : ""}`} />
            </button>
            {open === index && <p className="text-gray-600 mt-2 text-sm md:text-base dark:text-[var(--text-secondary)]">{faq.answer}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
