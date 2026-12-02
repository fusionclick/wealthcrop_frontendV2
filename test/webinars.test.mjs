// Webinars managed in Admin → Learning: routed, in the menu, link or uploaded video.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("webinars page is routed, linked from the menu, and plays a link or an upload", () => {
  assert.match(read("../src/App.jsx"), /<Route path="\/webinars" element=\{<Webinars \/>\} \/>/);
  assert.match(read("../src/components/hovercomp/MoreMenu.jsx"), /navigate\("\/webinars"\)/);
  const page = read("../src/pages/Webinars.jsx");
  assert.match(page, /laravelUrl\("\/learning\/webinars"\)/);
  assert.match(page, /<video controls/);
  assert.match(page, /rel="noopener noreferrer"/);
});
