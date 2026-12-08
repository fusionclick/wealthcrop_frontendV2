// QA B33 — surveys from Admin → Newsletters & Surveys: routed, in the menu, answered with the investor's token.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("surveys page is routed, linked from the menu, and posts the chosen option", () => {
  assert.match(read("../src/App.jsx"), /<Route path="\/surveys" element=\{<Surveys \/>\} \/>/);
  assert.match(read("../src/components/hovercomp/MoreMenu.jsx"), /navigate\("\/surveys"\)/);
  const page = read("../src/pages/Surveys.jsx");
  assert.match(page, /getApiWithToken\(laravelUrl\("\/surveys"\)\)/);
  assert.match(page, /postApiWithToken\(laravelUrl\(`\/surveys\/\$\{id\}`\), \{ option \}\)/);
  assert.match(page, /type="radio"/);
  assert.match(page, /s\.results && <PollResults/); // QA B34: results after answering
});
