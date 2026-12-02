import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kotakNeoCta, KOTAK_ACCOUNT_URL, KOTAK_TRADE_URL } from "../src/utils/kotakNeo.js";

// QA I4 — mapped PAN: "Trade on Kotak Neo" to the login; unmapped or signed out: co-branded opening.
test("I4: label and URL follow the KAP status", () => {
  assert.deepEqual(kotakNeoCta(true), { label: "Trade on Kotak Neo", href: "https://trade.kotakneo.com/Login" });
  assert.deepEqual(kotakNeoCta(false), { label: "Open Kotak Demat Account", href: KOTAK_ACCOUNT_URL });
  assert.equal(kotakNeoCta(undefined).label, "Open Kotak Demat Account", "signed out");
  assert.equal(kotakNeoCta(1).label, "Open Kotak Demat Account", "only a real true maps");
  assert.match(KOTAK_ACCOUNT_URL, /^https:\/\/www\.kotakneo\.com\/.*partner-wealthcrop/);
  assert.equal(kotakNeoCta(true, { kotak_trade_url: "https://x.example/login" }).href, "https://x.example/login");
  assert.equal(kotakNeoCta(true, { kotak_trade_url: "" }).href, KOTAK_TRADE_URL);
});

test("I4: one button on the stock detail and chart screens, opening a new tab", () => {
  const button = readFileSync(new URL("../src/components/KotakNeoButton.jsx", import.meta.url), "utf8");
  assert.match(button, /target="_blank"/);
  assert.match(button, /rel="noopener noreferrer"/);
  for (const f of ["../src/components/StockDetails.jsx", "../src/components/chart/TradingViewWidget.jsx"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.equal(src.match(/<KotakNeoButton\b/g)?.length, 1, `${f} has exactly one Kotak Neo button`);
  }
});
