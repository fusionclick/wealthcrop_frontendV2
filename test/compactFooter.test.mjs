import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("client 2026-12-06: full footer on public pages, compact in the portal and on the phone's home page", () => {
  const app = read("../src/App.jsx");
  assert.match(app, /: token \|\| \(!isLg && showsTicker\(pathname\)\) \? \(\s*<CompactFooter \/>\s*\) : \(\s*<Footer \/>\s*\)\}/);
  // Client 2026-12-08: signed in, only the home page (ticker routes) has a footer.
  assert.match(app, /\) : token && !showsTicker\(pathname\) \? null : token/);
  const compact = read("../src/components/CompactFooter.jsx");
  // Client 2026-12-08: the same lines as the app's sign-in footer, from one component.
  // AMFI §1.A line stays (16px rule lives in DistributorIdentity).
  assert.match(compact, /<DistributorIdentity short \/>/);
  assert.match(compact, /Mutual fund investments are subject to market risks/);
  assert.match(compact, /to="\/commission-structure"/);
  assert.match(compact, /to="\/terms"/);
  assert.match(read("../src/pages/AppEntry.jsx"), /<FooterLines \/>/);
});
