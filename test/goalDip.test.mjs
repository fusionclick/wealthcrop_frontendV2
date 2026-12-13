import test from "node:test";
import assert from "node:assert/strict";
import { PRESETS, simulateGoalDip } from "../src/utils/goalDip.js";

test("Goal & Dip: seeded, ordered percentiles, never above the cap, dip lands a third in", () => {
  const args = { preset: "EQUITY", sip: 15000, lump: 2, years: 12, target: 50, startYear: 2026 };
  const a = simulateGoalDip(args);
  assert.deepEqual(a, simulateGoalDip(args)); // same inputs, same numbers
  assert.equal(a.labels[0], "2026");
  assert.equal(a.invested, 2 + (15000 * 12 * 12) / 100000);
  const g = PRESETS.EQUITY.cagrCap;
  const capped = 2 * (1 + g) ** 12 + 1.8 * (((1 + g) ** 12 - 1) / g);
  assert.ok(a.p10[12] <= a.p50[12] && a.p50[12] <= a.p90[12] && a.p90[12] <= capped + 1e-9);
  assert.equal(a.dip.length, 0);

  const d = simulateGoalDip({ ...args, shock: { drop: 0.25, rec: 1 } });
  assert.equal(d.dip[4], d.p50[4] * 0.75); // floor(12 / 3) = year 4
  assert.equal(d.dip[3], d.p50[3]);
  assert.ok(simulateGoalDip({ ...args, target: 500 }).reach < a.reach);
});
