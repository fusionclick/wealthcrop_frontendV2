// Phase 4 — QA rows I49 (fresh liquid purchase + STP), I50 (Basket Lumpsum - Deploy Today),
// I51 (allocation in % or ₹).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSpreadPlan, splitByPercent } from "../src/utils/spread.js";

const page = fs.readFileSync("src/pages/mutual_fund/SpreadInvest.jsx", "utf8");
const funds = [
  { scheme_code: "A", name: "A" },
  { scheme_code: "B", name: "B" },
  { scheme_code: "C", name: "C" },
];

test("I51: rupees typed per fund come back exactly, to the paisa", () => {
  const { legs, errors } = buildSpreadPlan({
    total: 500000,
    by: "amount",
    funds: funds.map((f, i) => ({ ...f, rupees: [123457, 276543, 100000][i] })),
  });
  assert.deepEqual(errors, []);
  // Rounding the derived % to 2dp would have made the first leg ₹123,450.
  assert.deepEqual(legs.map((l) => l.amount), [123457, 276543, 100000]);
});

test("I51: rupees that do not add up to the amount are refused in rupees", () => {
  const { errors } = buildSpreadPlan({
    total: 10000,
    by: "amount",
    funds: funds.map((f) => ({ ...f, rupees: 3000 })),
  });
  assert.ok(errors.some((e) => e.includes("Amounts must add up to ₹10000.00") && e.includes("₹9000.00")));
  assert.ok(!errors.some((e) => e.includes("100%")), "the % message is noise in ₹ mode");
});

test("I51: switching % → ₹ → % keeps the totals valid", () => {
  const total = 100000;
  const pct = buildSpreadPlan({ total, funds: funds.map((f, i) => ({ ...f, percent: [33.33, 33.33, 33.34][i] })) });
  assert.deepEqual(pct.errors, []);

  // % → ₹: the page carries each leg's exact amount (switchAlloc).
  const amt = buildSpreadPlan({ total, by: "amount", funds: funds.map((f, i) => ({ ...f, rupees: pct.legs[i].amount })) });
  assert.deepEqual(amt.errors, []);
  assert.equal(amt.legs.reduce((s, l) => s + l.amount, 0), total);

  // ₹ → %: 2dp percentages that still sum to exactly 100.
  const back = splitByPercent(100, amt.legs.map((l) => l.percent));
  assert.deepEqual(back, [33.33, 33.33, 33.34]);
  assert.deepEqual(buildSpreadPlan({ total, funds: funds.map((f, i) => ({ ...f, percent: back[i] })) }).errors, []);
  assert.match(page, /const switchAlloc = \(next\) =>/);
});

test("I50: 'All at once' is now Basket Lumpsum - Deploy Today", () => {
  assert.match(page, /title: "Basket Lumpsum - Deploy Today"/);
  assert.doesNotMatch(page, /title: "All at once"/);
});

test("I49: no liquid holding → fresh purchase + saved STPs, never a 'No holdings' dead end", () => {
  assert.doesNotMatch(page, /No holdings to transfer from/);
  // Defaults to buying when nothing liquid is held, and is the only path with no holdings.
  assert.match(page, /const freshLiquid = !holdings\.length \|\| \(srcMode \?\? \(holdings\.some\(isLiquid\) \? "holding" : "buy"\)\) === "buy"/);

  const submit = page.slice(page.indexOf("const submit = async"), page.indexOf("const cancel = async"));
  // Plan first (its source is the liquid fund being bought), then the purchase of the total.
  assert.ok(submit.indexOf("/spreads`") < submit.indexOf("/purchaseNewOrder"));
  assert.match(submit, /freshLiquid \? \{ scheme_bse_code: liquid\.scheme_bse_code/);
  assert.match(submit, /lumpsumPayload\(\{ scheme_code: liquid\.scheme_bse_code, per_instalment: total \}/);
  // A purchase that fails takes the plan with it, and the STPs are not registered on this
  // pass — BSE refuses an STP from a folio with no units.
  const fresh = submit.slice(submit.indexOf("if (staggered && freshLiquid) {"), submit.indexOf("// 2. Place each leg."));
  assert.match(fresh, /deleteApiWithToken\(`\$\{import\.meta\.env\.VITE_URL\}\/spreads\/\$\{plan\.id\}`\)/);
  assert.doesNotMatch(fresh, /xspRegister|placeLegs/);

  // Second half: once the liquid folio holds units, the pending legs register against it.
  assert.match(page, /const sourceFor = \(s\) => holdings\.find\(\(h\) => h\.scheme_bse_code === s\.source_scheme && h\.folio\)/);
  assert.match(page, /const placed = await placeLegs\(s, sourceFor\(s\), start, riskAck\)/);
  assert.match(page, /plan\.legs\.filter\(\(l\) => l\.status !== "placed"\)/);
});
