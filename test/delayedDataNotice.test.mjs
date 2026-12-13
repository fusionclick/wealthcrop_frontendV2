import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("report p.44 §3: signed-out stock pages state the 15-minute delay", () => {
  const note = read("../src/components/DelayedDataNote.jsx");
  assert.match(note, /Market tickers, stock quotes, and interactive charts are provided on a 15-minute delayed basis/);
  const src = read("../src/components/StockDetails.jsx");
  assert.match(src, /\{!token && <DelayedDataNote/);
});

test("S7: guests get one quote fetch, only signed-in users get the 5 s feed", () => {
  const src = read("../src/components/StockDetails.jsx");
  assert.match(src, /const interval = token \? setInterval\(load, 5000\) : null;/);
});

test("S11: the ticker, both indices lists and the terminal carry the delay note", () => {
  assert.match(read("../src/carousel/MutualFundCarousel.jsx"), /title=\{DELAYED_DATA_NOTE\}/);
  for (const p of ["../src/components/DashBoard.jsx", "../src/pages/stocks/Explore.jsx", "../src/components/chart/TradingViewWidget.jsx"]) {
    assert.match(read(p), /<DelayedDataNote/, p);
  }
});
