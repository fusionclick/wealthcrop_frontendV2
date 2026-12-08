import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { logoutPath } from "../src/utils/biometric.js";

test("logout: the Android app goes back to /app, a browser keeps its page", () => {
  globalThis.window = {};
  assert.equal(logoutPath("/"), "/");
  assert.equal(logoutPath("/login"), "/login");
  globalThis.window = { WealthcropApp: {} };
  assert.equal(logoutPath("/"), "/app");
  assert.equal(logoutPath("/login"), "/app");
  delete globalThis.window;

  for (const f of ["../src/components/OldHeader.jsx", "../src/pages/Profile.jsx", "../src/utils/LoginPinModal.jsx"]) {
    const src = fs.readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(src, /navigate\(logoutPath\("\/(login)?"\)\)/, f);
  }
});
