import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

// QA I43: no order button works before the consent tick.
test("I43: Spread's Place button and the basket's Send OTP wait for the tick", () => {
  const spread = read("../src/pages/mutual_fund/SpreadInvest.jsx");
  assert.match(spread, /disabled=\{submitting \|\| !disc\.ready \|\| errors\.length/);
  assert.match(spread, /const submit = async[\s\S]{0,400}if \(!disc\.ready\) return toastError/);
  assert.match(read("../src/pages/basket/Invest.jsx"), /onClick=\{sendOtp\}\s*disabled=\{sendingOtp \|\| !disc\.ready\}/);
});
