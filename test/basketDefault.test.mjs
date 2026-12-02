import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("report p.25: the basket amount starts at the basket's own minimum, not a fixed ₹5000", () => {
  const src = read("../src/pages/basket/Invest.jsx");
  assert.doesNotMatch(src, /useState\(5000\)/);
  assert.match(src, /setAmount\(\(a\) => \(a === "" \? minimum : a\)\)/);
});
