import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("client 2026-12-06: full footer on public pages, compact in the portal and on the phone's home page", () => {
  const app = read("../src/App.jsx");
  assert.match(app, /\) : token \|\| \(!isLg && showsTicker\(pathname\)\) \? \(\s*<CompactFooter \/>\s*\) : \(\s*<Footer \/>\s*\)\}/);
  const compact = read("../src/components/CompactFooter.jsx");
  // AMFI §1.A line stays (16px rule lives in DistributorIdentity), plus the mock-up's lines.
  assert.match(compact, /<DistributorIdentity \/>/);
  assert.match(compact, /Mutual Fund investments are subject to market risks/);
  assert.match(compact, /Commission Structure/);
  assert.match(compact, /Legal Disclosures/);
});
