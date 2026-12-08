// Audit #30 — a glossary page, routed and reachable from the Markets & Insights menu.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("glossary is routed, linked from the menu, and its tax figures match the calculators", () => {
  assert.match(read("../src/App.jsx"), /<Route path="\/glossary" element=\{<Glossary \/>\} \/>/);
  assert.match(read("../src/components/hovercomp/MoreMenu.jsx"), /navigate\("\/glossary"\)/);
  const g = read("../src/pages/Glossary.jsx");
  const home = read("../src/components/home/HomeSections.jsx");
  assert.match(home, /const LTCG_EXEMPT = 125000;/);
  assert.match(home, /const LTCG_RATE = 0\.125;/);
  assert.match(g, /taxed at 12\.5% on gains above ₹1\.25 lakh/);
  // Each term appears once.
  const terms = [...g.matchAll(/^\s*\["([^"]+)",/gm)].map((m) => m[1]);
  assert.ok(terms.length >= 30);
  assert.equal(new Set(terms).size, terms.length);
});
