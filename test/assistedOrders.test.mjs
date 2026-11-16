// Roadmap 3.3 / QA A9 — an order the client's RM started, placed once the client has authorised it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { approvalRequest } from "../src/utils/approvals.js";

const investor = { kyc: { ucc_code: "UCC1" }, email: "c@example.com" };
const acks = ["market_risk", "rm_assisted:E654321"];

test("an RM-started redemption is placed as a sell of that folio, naming its approval", () => {
  const { path, body } = approvalRequest(
    { id: 7, kind: "redeem", intent: { scheme: "S5", folio: "F5", all_units: true, amount: 0 } },
    { acknowledged: acks, investor }
  );
  assert.equal(path, "/purchaseNewOrder");
  const [o] = body.data.orders;
  assert.deepEqual([o.type, o.scheme, o.folio, o.all_units, o.amount, o.is_fresh], ["r", "S5", "F5", true, 0, false]);
  assert.equal(body.data.approval_id, 7);
  assert.deepEqual(body.data.acknowledged, acks, "the RM declaration travels, never execution-only");
});

test("an RM-started SWP is registered against its folio, naming its approval", () => {
  const { path, body } = approvalRequest(
    { id: 8, kind: "swp", intent: { scheme: "S6", folio: "F6", amount: 700, freq: "m", start_date: "2099-01-05", end_date: "2100-01-05" } },
    { acknowledged: acks, investor, today: "2098-12-01" }
  );
  assert.equal(path, "/xspRegister");
  assert.deepEqual([body.data.sxp_type, body.data.folio, body.data.amount, body.data.approval_id], ["swp", "F6", 700, 8]);
});

test("the client's screen asks for the code, offers a new one and a decline, and never treats an RM order as admin-approved", () => {
  const src = fs.readFileSync(new URL("../src/pages/profile/order/ApprovedOrders.jsx", import.meta.url), "utf8");
  for (const action of ["verify", "otp", "decline"]) assert.match(src, new RegExp(`call\\("${action}"`));
  assert.match(src, /!r\.assisted && r\.state === "approved"/, "admin-approved list excludes RM orders");
  assert.match(src, /<OrderDisclaimers[^>]*lockRm/, "the client cannot re-declare an RM order as execution-only");
});
