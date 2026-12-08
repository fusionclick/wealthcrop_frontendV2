// node --test — MFD compliance wording (QA rows B28, I68).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("risk profiling never calls the tool an Advisor", () => {
  const page = readFileSync("src/pages/riskProfile/RiskProfilingPage.jsx", "utf8");
  assert.doesNotMatch(page, /\bthe Advisor\b/);
});

test("the allocation output is labelled Illustrative Model Allocation", () => {
  const page = readFileSync("src/pages/Advisor.jsx", "utf8");
  assert.match(page, /Illustrative Model Allocation\. \{monthlyAmount/);
  assert.doesNotMatch(page, /Suggested portfolio|Here is the plan/);
});
