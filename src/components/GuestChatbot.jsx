import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bot, Send, X } from "lucide-react";
import { GREETING, SUGGESTIONS, answer } from "../utils/guestBot";

// Client 2026-12-08 — a chat assistant for signed-out visitors, with fixed answers (utils/guestBot).
export default function GuestChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([{ from: "bot", text: GREETING }]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open]);

  const ask = (q) => {
    const text = q.trim();
    if (!text) return;
    setMessages((m) => [...m, { from: "you", text }, { from: "bot", ...answer(text) }]);
    setInput("");
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Wealthcrop assistant"
          className="w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--card-bg)] shadow-xl overflow-hidden flex flex-col"
        >
          <div className="bg-blue-950 text-white px-4 py-3">
            <p className="font-semibold">Wealthcrop Assistant</p>
            <p className="text-xs text-blue-100">Automated answers. Not investment advice.</p>
          </div>

          <div className="max-h-[45vh] overflow-y-auto p-3 space-y-2" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.from === "you" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    m.from === "you"
                      ? "max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 text-white px-3 py-2 text-sm"
                      : "max-w-[85%] rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[var(--white-5)] text-slate-800 dark:text-gray-100 px-3 py-2 text-sm"
                  }
                >
                  {m.text}
                  {m.link && (
                    <Link
                      to={m.link.to}
                      onClick={() => setOpen(false)}
                      className="block mt-1.5 font-semibold text-blue-700 dark:text-blue-300 underline"
                    >
                      {m.link.label} →
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-full border border-blue-200 dark:border-white/20 px-3 py-1 text-xs text-blue-900 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-[var(--white-5)]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 dark:border-white/10 p-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              aria-label="Your question"
              maxLength={300}
              className="flex-1 rounded-full border border-slate-300 dark:border-white/20 bg-transparent px-3 py-2 text-sm text-slate-800 dark:text-gray-100 outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              aria-label="Send"
              className="h-9 w-9 shrink-0 rounded-full bg-blue-950 hover:bg-blue-900 text-white flex items-center justify-center"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close assistant" : "Chat with us"}
        className="h-14 w-14 rounded-full bg-blue-950 hover:bg-blue-900 text-white shadow-lg flex items-center justify-center"
      >
        {open ? <X size={24} /> : <Bot size={26} />}
      </button>
    </>
  );
}
