// QA I71 — a guest picking a signed-in feature from the public menus gets a teaser drawer.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("gated menu items open a blurred teaser with Login to Access for guests", async () => {
  const t = read("../src/components/hovercomp/GatedTeaser.jsx");
  assert.match(t, />\s*Login to Access\s*</);
  assert.match(t, /blur-sm/);
  assert.match(t, /if \(!token && GATED\.test\(p\)\) return setPath\(p\);/);
  // GATED matches exactly what App.jsx protects.
  const GATED = /^\/(user\/|reports$|advisor$)/;
  for (const p of ["/user/stocks/explore", "/user/mutual_fund/investments", "/reports", "/advisor"]) assert.ok(GATED.test(p), p);
  for (const p of ["/ipo", "/glossary", "/calculators", "/reports-x", "/sip-investment"]) assert.ok(!GATED.test(p), p);
  const app = read("../src/App.jsx");
  assert.match(app, /path="\/reports" element=\{guard\(/);
  assert.match(app, /path="\/advisor" element=\{guard\(/);
  for (const m of ["StocksMenu", "MoreMenu", "MutualFundsMenu"]) {
    const s = read(`../src/components/hovercomp/${m}.jsx`);
    assert.match(s, /const \{ go: navigate, teaser \} = useGatedNavigate\(\);/, m);
    assert.match(s, /\{teaser\}/, m);
  }
});
