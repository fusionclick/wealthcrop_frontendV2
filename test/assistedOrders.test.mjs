// Roadmap 3.3 / QA A9 — an order the client's RM started, placed once the client has authorised it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { approvalRequest, spreadPlanBody } from "../src/utils/approvals.js";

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

test("B21: an RM-started SIP cancel and modify name the registration and the approval they spend", () => {
  const cancel = approvalRequest({ id: 9, kind: "sip_cancel", intent: { reg_no: "SIP456", reason: "Client asked" } }, { acknowledged: acks, investor });
  assert.equal(cancel.path, "/cancelXsp");
  assert.deepEqual([cancel.body.data.reg_no, cancel.body.data.reason, cancel.body.data.approval_id], ["SIP456", "Client asked", 9]);

  const modify = approvalRequest(
    { id: 10, kind: "sip_modify", intent: { reg_no: "SIP123", amount: 2500, freq: "m", start_date: "2026-01-05" } },
    { acknowledged: acks, investor, today: "2026-03-20" }
  );
  assert.equal(modify.path, "/modifyXsp");
  assert.deepEqual([modify.body.data.reg_no, modify.body.data.amount, modify.body.data.approval_id], ["SIP123", 2500, 10]);
  assert.ok(modify.body.data.start_date > "2026-03-20", "a start date that passed rolls forward");
  assert.equal(modify.body.data.start_date.slice(8, 10), "05", "on the same day of the month");
});

test("B21: an RM-started spread becomes the client's own immediate plan with the RM's funds", () => {
  const body = spreadPlanBody({ id: 11, kind: "spread", amount: 10000, scheme_name: "Spread across 2 funds", intent: { amount: 10000, funds: [{ scheme_code: "LIQ1", percent: 60, scheme_name: "Liquid" }, { scheme_code: "GILT2", percent: 40 }] } }, "2026-03-20");
  assert.deepEqual([body.mode, body.instalments, body.total_amount, body.start_date], ["immediate", 1, 10000, "2026-03-20"]);
  assert.deepEqual(body.funds.map((f) => [f.scheme_code, f.percent]), [["LIQ1", 60], ["GILT2", 40]]);
  const src = fs.readFileSync(new URL("../src/pages/profile/order/ApprovedOrders.jsx", import.meta.url), "utf8");
  assert.match(src, /id: i === 0 \? approval\.id : undefined/, "only the first leg spends the approval");
});
