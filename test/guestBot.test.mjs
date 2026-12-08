import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { answer, FALLBACK, SUGGESTIONS } from "../src/utils/guestBot.js";

test("guest assistant: each suggested question gets its own topic answer", () => {
  const texts = SUGGESTIONS.map((q) => answer(q).text);
  assert.equal(new Set(texts).size, SUGGESTIONS.length);
  assert.ok(texts.every((t) => t !== FALLBACK.text));
  assert.match(answer("What documents do I need for KYC?").text, /PAN/);
  assert.match(answer("What is the minimum SIP amount?").text, /₹500/);
});

test("guest assistant: a topic beats a greeting, unknown questions fall back to support", () => {
  assert.match(answer("hello, I want to start investing").text, /sign up/i);
  assert.match(answer("hi").text, /How can I help/);
  assert.deepEqual(answer("what is the weather in Delhi"), FALLBACK);
  assert.deepEqual(answer(""), FALLBACK);
});

test("guest assistant: never picks a fund or promises returns", () => {
  const t = answer("which fund is best for good returns?").text;
  assert.match(t, /don't pick funds/);
  assert.doesNotMatch(t, /guaranteed returns|safe investment/i);
});

test("guest assistant shows only to signed-out visitors", () => {
  const fc = fs.readFileSync(new URL("../src/components/FloatingContact.jsx", import.meta.url), "utf8");
  assert.match(fc, /const guest = !useSelector\(\(state\) => state\.auth\.token\)/);
  assert.match(fc, /\{guest && <GuestChatbot \/>\}/);
});

test("the app QR comes back on every visit: closing it is not saved", () => {
  const fc = fs.readFileSync(new URL("../src/components/FloatingContact.jsx", import.meta.url), "utf8");
  assert.match(fc, /<QRCodeSVG value=\{APP_URL\}/);
  assert.match(fc, /useState\(false\)/);
  assert.doesNotMatch(fc, /wc_app_qr_hidden|setItem/);
});
