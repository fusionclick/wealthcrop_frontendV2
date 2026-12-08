import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("logout: website and Android app both go to /login (owner, 2026-12-08)", () => {
  for (const f of ["../src/components/OldHeader.jsx", "../src/pages/Profile.jsx", "../src/utils/LoginPinModal.jsx"]) {
    const src = fs.readFileSync(new URL(f, import.meta.url), "utf8");
    const body = src.slice(src.indexOf("const handleLogout"));
    assert.match(body, /^const handleLogout = \(\) => \{[\s\S]*?navigate\("\/login"\);/, f);
  }
});
