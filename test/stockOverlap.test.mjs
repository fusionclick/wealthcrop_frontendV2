// QA I24 — Check Stock Overlap across the investor's funds.
import test from "node:test";
import assert from "node:assert/strict";
import { stockOverlap } from "../src/utils/overlap.js";

test("pairs are ranked by overlap and shared stocks list every fund holding them", () => {
  const r = stockOverlap([
    { name: "A", holdings: [{ name: "HDFC Bank Ltd", pct: 10 }, { name: "Infosys Limited", pct: 5 }, { name: "TREPS", pct: 3 }] },
    { name: "B", holdings: [{ name: "HDFC Bank", pct: 8 }, { name: "TCS", pct: 4 }] },
    { name: "C", holdings: [{ name: "Infosys", pct: 6 }, { name: "HDFC BANK LTD.", pct: 2 }] },
    { name: "No data", holdings: [] },
  ]);
  assert.equal(r.checked, 3);
  assert.deepEqual(r.pairs.map((p) => [p.a, p.b, p.pct]), [["A", "B", 8], ["A", "C", 7], ["B", "C", 2]]);
  assert.equal(r.stocks[0].name, "HDFC Bank Ltd");
  assert.equal(r.stocks[0].funds.length, 3);
  assert.deepEqual(r.stocks.map((s) => s.funds.length), [3, 2]);
  assert.ok(!r.stocks.some((s) => /treps/i.test(s.name)));
});
