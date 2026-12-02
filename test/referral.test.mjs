// QA B34 — referral link: captured from /signup?ref=, sent with both signup paths, and a Refer page.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("the ref code rides along with email and Google signup", () => {
  const reg = read("../src/auth/Register.jsx");
  assert.match(reg, /useState\(referralCode\)/);
  assert.match(reg, /form: \{ \.\.\.formData, tenant: tenantSlug\(\), ref \}/);
  assert.match(reg, /\{ credential, tenant: tenantSlug\(\), ref \}/);
  assert.match(read("../src/auth/Login.jsx"), /ref: referralCode\(\)/);
  assert.match(read("../src/utils/referral.js"), /localStorage\.setItem\("wc_ref"/);
});

test("refer page is routed, in the menu, and builds a /signup?ref= link", () => {
  assert.match(read("../src/App.jsx"), /<Route path="\/refer" element=\{<Refer \/>\} \/>/);
  assert.match(read("../src/components/hovercomp/MoreMenu.jsx"), /navigate\("\/refer"\)/);
  assert.match(read("../src/pages/Refer.jsx"), /\/signup\?ref=\$\{data\.code\}/);
});
