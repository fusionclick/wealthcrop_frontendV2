// QA I62 — fund page holdings (indianapi.in, admin upload as fallback). Source-level, like
// phase4FundDetails: it fails if the section loses its bar, tabs, toggle or empty-guard.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fd = readFileSync(new URL("../src/pages/mutual_fund/FundDetails.jsx", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

test("I62: holdings are one accordion section, hidden when there is no portfolio (I63)", () => {
  assert.match(fd, /\{\(fundsList\?\.holdings \|\| \[\]\)\.length \? \(\s*<Section title="Portfolio & Holdings">/);
});

test("I62: allocation bar, asset-class tabs, a tag per holding and Show complete portfolio", () => {
  const sec = fd.slice(fd.indexOf('<Section title="Portfolio & Holdings">'), fd.indexOf("</Section>", fd.indexOf('<Section title="Portfolio & Holdings">')));
  assert.match(sec, /role="img"[\s\S]*aria-label=\{`Asset allocation:/);
  assert.match(sec, /<Tabs tabs=\{holdingTabs\}/);
  assert.match(fd, /\["All Assets", \.\.\.holdingClasses\]/);
  assert.match(sec, /\{h\.sector \|\| h\.instrument\}/);
  assert.match(sec, /holdingRows\.slice\(0, 10\)/);
  assert.match(sec, /Show complete portfolio/);
});
