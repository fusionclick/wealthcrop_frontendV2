import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("QA B3: an order Node placed on the fallback exchange is recorded and paid on that exchange", () => {
  const page = read("../src/pages/mutual_fund/MutualFundInvestPage.jsx");
  assert.match(page, /const exchange = res\.exchange \|\| null;/);
  assert.match(page, /sendOrderDetails\(orderId, memberRefId, "purchase", exchange\)/);
  assert.match(page, /startPayment\(orderId, exchange\)/);
  // The primary exchange rejects unknown fields: its payment payload must not gain one.
  assert.match(page, /\.\.\.\(exchange \? \{ exchange \} : \{\}\)/);
  assert.match(page, /\.\.\.\(exchange \? \{ terminal: exchange \} : \{\}\)/);
});
