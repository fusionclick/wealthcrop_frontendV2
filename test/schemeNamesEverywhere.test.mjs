import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

// QA I31: Orders, Systematic Plans and CAS import showed BSE's SHOUTED scheme names.
test("I31: order and SIP screens render scheme names through titleCase", () => {
  const sites = {
    "../src/pages/mutual_fund/OrdersMF.jsx": /titleCase\(\(o\.scheme_name/,
    "../src/pages/mutual_fund/SIPs.jsx": /titleCase\(sip\.schemeName\)/,
    "../src/components/sip/ManageSxpPage.jsx": /titleCase\(row\.schemeName\)/,
    "../src/components/sip/ManageSipPage.jsx": /titleCase\(sip\.schemeName\)/,
    "../src/components/mutual_fund/CasImport.jsx": /titleCase\(row\.matched_name/,
  };
  for (const [file, re] of Object.entries(sites)) assert.match(read(file), re, file);
});
