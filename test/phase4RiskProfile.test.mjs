// node --test — QA I67: the client's new risk profile (PR p.42-44).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { riskQuestions, reprofileQuestion } from "../src/pages/riskProfile/riskQuestions.js";

const read = (p) => readFileSync(p, "utf8");

test("five questions, the spec's options in order, option n scores n points", () => {
  const titles = riskQuestions.map((q) => q.options.map((o) => o.title));
  assert.deepEqual(titles, [
    ["Capital Protection", "Stable Income", "Balanced Growth", "Aggressive Wealth Creation"],
    ["Near-Term", "Short-Term", "Medium-Term", "Long-Term"],
    ["Threat", "Uncertainty", "Opportunity", "Advantage"],
    ["Exit Position", "De-risk Allocation", "Maintain Course", "Accumulate More"],
    ["Conservative Portfolio", "Balanced Portfolio", "Growth Portfolio", "High-Growth Portfolio"],
  ]);
  for (const q of riskQuestions) assert.deepEqual(q.options.map((o) => o.score), [1, 2, 3, 4]);

  // Q5's visual metrics: target gain / potential downside.
  assert.deepEqual(
    riskQuestions[4].options.map((o) => [o.gain, o.downside]),
    [[8, 2], [18, 10], [28, 20], [40, 35]]
  );
  assert.equal(reprofileQuestion.options.length, 4);
});

test("the page sends the five answers under the keys the server scores", () => {
  const page = read("src/pages/riskProfile/RiskProfilingPage.jsx");
  const service = read("../admin_php/app/Services/RiskProfileService.php");
  const sent = [...page.matchAll(/^\s*\d+:\s*"(q\d_[a-z_]+)"/gm)].map((m) => m[1]);
  const scored = [...service.split("QUESTIONS = [")[1].split("];")[0].matchAll(/'(q\d_[a-z_]+)'/g)].map((m) => m[1]);
  assert.equal(scored.length, 5);
  assert.deepEqual(sent, scored);
  assert.match(service, /\(\$raw - 5\) \/ 15 \* 100/, "S_psych: five 1-4 answers mapped onto 0-100");
  assert.match(service, /round\(\$sPsych \* \$mCap\)/, "Final Risk Score = round(S_psych * M_cap)");
});

test("Q0 opens the questionnaire only before the review date", () => {
  const page = read("src/pages/riskProfile/RiskProfilingPage.jsx");
  assert.match(page, /const isEarlyReprofile = \(o\) => Boolean\(o\?\.review_due_at\) && !o\.review_due;/);
  assert.match(page, /setCurrentQ\(isEarlyReprofile\(data\) \? -1 : 0\)/);
  // Submit waits for Q0's reason when it was asked.
  assert.match(page, /\(early && !reason\)/);
});
