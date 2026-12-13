// node --test — Phase 4, QA row I44: no exchange names (BSE, NSE, StAR MF) anywhere in the UI.
// The investor sees WealthCrop as an AMFI-registered distributor; which exchange routes the
// order is our plumbing, so copy says "the exchange" and stock labels drop the name.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { hideExchangeName, apiErrorMessage, orderErrorMessage } from "../src/utils/nodeApi.js";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
const EXCHANGE = /\bBSE\b|\bNSE\b|StarMF|StAR MF/g;

// Code uses that never reach the screen. Each entry is removed before the scan, so keep them
// exact — a broad pattern here would hide real copy.
const ALLOWED = {
  // TradingView needs the exchange prefix on a symbol; it is a widget parameter, not text.
  "components/chart/TradingViewWidget.jsx": [/"NSE:TATAMOTORS"/g, /`NSE:\$\{s\}`/g],
  "utils/tradingView.js": [/`NSE:\$\{sym\}`/g],
  // Strip that same prefix off a symbol before showing or looking it up.
  "components/StockDetails.jsx": [/\/\^NSE:\/i/g],
  "pages/stocks/Explore.jsx": [/\/\^NSE:\//g],
  "utils/stockLogo.js": [/\/\^NSE:\//g],
  // Acronyms kept upper-case inside AMC scheme names ("… BSE Sensex Index Fund") — the fund's
  // own legal name, not our copy.
  "utils/schemeName.js": [/"BSE", "NSE",/g],
  // Client 2026-12-06 overrides I44 for the home trust strip only: that one exact line.
  "components/home/HomeSections.jsx": [/"Exchange-Integrated: BSE StAR MF & NSE Invest"/g],
  // The I44 safety net's own pattern (hideExchangeName).
  "utils/nodeApi.js": [/\/\\bBSE StAR MF\\b\|\\bBSE StarMF\\b\|\\b\(\?:BSE\|NSE\)\\b\/g/g],
};
// The user's own uncommitted work; out of scope for this row.
const SKIP = new Set(["pages/IndicesDetails.jsx"]);

const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return /\.(jsx|js)$/.test(e.name) ? [p] : [];
  });

test("I44: no BSE / NSE / StAR MF in any string or JSX text of the investor app", () => {
  const hits = [];
  for (const file of sources(SRC)) {
    const rel = relative(SRC, file).replace(/\\/g, "/");
    if (SKIP.has(rel)) continue;
    let code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    for (const allowed of ALLOWED[rel] || []) code = code.replace(allowed, "");
    code.split(/\r?\n/).forEach((line, i) => {
      if (line.match(EXCHANGE)) hits.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(hits, [], `exchange names on screen:\n${hits.join("\n")}`);
});

test("I44: every allowlist entry still matches something, so none of them goes stale", () => {
  for (const [rel, patterns] of Object.entries(ALLOWED)) {
    const code = readFileSync(join(SRC, rel), "utf8");
    for (const p of patterns) assert.match(code, new RegExp(p.source), `${rel}: ${p} no longer matches`);
  }
});

test("I44: a server message nobody reworded is still shown without the exchange's name", () => {
  assert.equal(hideExchangeName("BSE rejected the request"), "The exchange rejected the request");
  assert.equal(hideExchangeName("Placed through BSE StAR MF."), "Placed through the exchange.");
  assert.equal(hideExchangeName("not recognised by NSE"), "not recognised by the exchange");
  // Codes and identifiers are not words, so they pass untouched.
  assert.equal(hideExchangeName("BSE_LIVE_UNAVAILABLE"), "BSE_LIVE_UNAVAILABLE");
  assert.equal(hideExchangeName(undefined), undefined);

  assert.equal(apiErrorMessage({ response: { data: { message: "Could not read this UCC from BSE" } } }), "Could not read this UCC from the exchange");
  assert.equal(orderErrorMessage({ status: "error", items: [{ remarks: "BSE: scheme closed" }] }), "The exchange: scheme closed");
  assert.equal(orderErrorMessage({}, undefined), undefined);
});
