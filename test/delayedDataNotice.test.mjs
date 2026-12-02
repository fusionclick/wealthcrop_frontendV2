import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("report p.44 §3: signed-out stock pages state the 15-minute delay", () => {
  const src = read("../src/components/StockDetails.jsx");
  assert.match(src, /\{!token && \(\s*<p[^>]*>\s*Market tickers, stock quotes, and interactive charts are provided on a 15-minute delayed basis/);
});
