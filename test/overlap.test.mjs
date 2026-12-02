// Audit — fund portfolio overlap on the Compare page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { holdingsOverlap } from "../src/utils/overlap.js";

test("overlap is the sum of the smaller weight of each common security; cash/TREPS ignored", () => {
  const a = [{ name: "HDFC Bank Ltd.", pct: 9 }, { name: "Reliance Industries Limited", pct: 7 }, { name: "TREPS", pct: 5 }, { name: "Infosys Ltd", pct: 4 }];
  const b = [{ name: "HDFC Bank Limited", pct: 6 }, { name: "Reliance Industries Ltd", pct: 8 }, { name: "TREPS", pct: 3 }, { name: "TCS", pct: 5 }];
  const o = holdingsOverlap(a, b);
  assert.equal(o.pct, 13);
  assert.deepEqual(o.common.map((c) => c.shared), [7, 6]);
  assert.deepEqual(holdingsOverlap(a, []), { pct: 0, common: [] });
});

test("Compare page shows a Portfolio overlap section for every pair", () => {
  const s = fs.readFileSync(new URL("../src/pages/mutual_fund/CompareMF.jsx", import.meta.url), "utf8");
  assert.match(s, /Portfolio overlap/);
  assert.match(s, /const o = holdingsOverlap\(ha, hb\);/);
  assert.match(s, /holdings not disclosed for/);
  // The holdings queries run before any early return (rules of hooks).
  assert.ok(s.indexOf("useQueries({") < s.indexOf("if (picks.length < 2)"));
});
