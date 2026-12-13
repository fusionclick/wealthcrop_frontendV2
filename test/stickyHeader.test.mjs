import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("report p.44: the top menu stays fixed while scrolling (never hides on scroll-down)", () => {
  const header = read("../src/components/OldHeader.jsx");
  assert.match(header, /fixed top-0 left-0 z-\[55\]/);
  assert.doesNotMatch(header, /-translate-y-full|lastScroll/);
});
