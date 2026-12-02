import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("report p.35: phones get a compact footer on the home pages only, the identity line elsewhere", () => {
  const app = read("../src/App.jsx");
  assert.match(app, /\) : isLg \? \(\s*<Footer \/>\s*\) : showsTicker\(pathname\) \? \(\s*<CompactFooter \/>\s*\) : \(\s*<DistributorIdentity className="px-4 pb-6 text-center" \/>/);
  const compact = read("../src/components/CompactFooter.jsx");
  // AMFI §1.A line stays (16px rule lives in DistributorIdentity), plus the mock-up's lines.
  assert.match(compact, /<DistributorIdentity \/>/);
  assert.match(compact, /Mutual Fund investments are subject to market risks/);
  assert.match(compact, /Commission Structure/);
  assert.match(compact, /Legal Disclosures/);
});
