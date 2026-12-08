import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// QA I52 — order history: filters, search, and server-side pagination. The filtering and
// paging logic itself is pinned in Backend/test/orderHistory.test.js; this pins that the
// page actually asks the server for one filtered page instead of loading everything.
test("QA I52: the Orders page asks the server for one filtered page and pages by its total", () => {
  const page = readFileSync("src/pages/mutual_fund/OrdersMF.jsx", "utf8");

  assert.match(page, /const PAGE_SIZE = 20;/);
  assert.match(
    page,
    /postApiWithToken\(nodeUrl\("\/orderHistory"\), \{ ucc, \.\.\.filters, start: page \* PAGE_SIZE, length: PAGE_SIZE \}\)/,
    "without `length` the server returns the whole list and nothing is paged"
  );
  // Filters and page are in the key (else a page change serves the cached page) and the key
  // still starts with "mfOrderHistory", so a cancel elsewhere invalidates it.
  assert.match(page, /queryKey: \["mfOrderHistory", ucc, filters, page\]/);
  // The pager counts the FILTERED total from the server, not the rows on this page.
  assert.match(page, /total: Number\(res\?\.data\?\.total \?\? 0\)/);
  assert.match(page, /Math\.ceil\(total \/ PAGE_SIZE\)/);

  // Every filter change goes back to page 1, or a narrowed list opens on an empty page 4.
  assert.match(page, /const setFilter = \(key, value\) => \{\s*setPage\(0\);/);
  for (const status of ["pending", "completed", "rejected", "cancelled"]) {
    assert.match(page, new RegExp(`\\["${status}", `), `status filter offers ${status}`);
  }
  assert.match(page, /type="date" value=\{filters\.from\}/);
  assert.match(page, /type="date" value=\{filters\.to\}/);
  assert.match(page, /setFilter\("q", search\.trim\(\)\)/);
});

test("QA I52: All Orders (where checkout lands) also asks Laravel for one filtered page", () => {
  const page = readFileSync("src/pages/profile/order/MutualFundOrder.jsx", "utf8");
  assert.match(page, /new URLSearchParams\(\{ per_page: PAGE_SIZE, page, \.\.\.Object\.fromEntries/);
  assert.match(page, /setTotal\(Number\(res\?\.data\?\.meta\?\.total \?\? items\.length\)\)/);
  assert.match(page, /\}, \[reloadKey, filters, page\]\);/);
  assert.match(page, /const setFilter = \(key, value\) => \{\s*setPage\(1\);/);
  for (const status of ["pending", "completed", "rejected", "cancelled"]) assert.match(page, new RegExp(`\\["${status}", `));
  assert.match(page, /setFilter\("q", search\.trim\(\)\)/);
});
