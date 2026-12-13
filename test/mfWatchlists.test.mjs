// QA I36 — several MF watchlists with columns the investor adds and reorders.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { moveColumn, seedDoc, toggleFund } from "../src/utils/mfWatchlists.js";

test("a column moves one place and stays put at either end", () => {
  assert.deepEqual(moveColumn(["nav", "risk", "expense"], 0, 1), ["risk", "nav", "expense"]);
  assert.deepEqual(moveColumn(["nav", "risk", "expense"], 2, -1), ["nav", "expense", "risk"]);
  assert.deepEqual(moveColumn(["nav", "risk"], 0, -1), ["nav", "risk"]);
  assert.deepEqual(moveColumn(["nav", "risk"], 1, 1), ["nav", "risk"]);
});

test("a fund is added to one list once and removed from only that list", () => {
  const fund = { isin: "INF1", code: "100", name: "Alpha" };
  let doc = { ...seedDoc([]), lists: [...seedDoc([]).lists, { id: "wl_2", name: "Tax", funds: [] }] };
  doc = toggleFund(doc, "wl_2", fund, true);
  doc = toggleFund(doc, "wl_2", { ...fund, code: 100 }, true);
  assert.equal(doc.lists[1].funds.length, 1);
  assert.equal(doc.lists[0].funds.length, 0);
  doc = toggleFund(doc, "wl_2", fund, false);
  assert.equal(doc.lists[1].funds.length, 0);
});

test("the fund-page heart also updates the server copy, and the page reads the server", () => {
  assert.match(readFileSync(new URL("../src/utils/nodeApi.js", import.meta.url), "utf8"), /syncHeart\(item, idx < 0\)/);
  assert.match(readFileSync(new URL("../src/pages/mutual_fund/WatchlistMF.jsx", import.meta.url), "utf8"), /fetchMfLists\(\)/);
});
