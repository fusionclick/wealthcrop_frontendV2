// QA I36 — several named MF watchlists and the columns they show, kept on the server
// (Laravel /mf-watchlists) so they follow the investor to another device.
//
// The first list is the one a fund page's "save" heart adds to. It is mirrored into the old
// localStorage key so the heart (isMfSaved) still answers synchronously.

export const MF_COLUMNS = {
  nav: "NAV",
  category: "Category",
  risk: "Risk",
  expense: "Expense ratio",
  minSip: "Min SIP",
  minLumpsum: "Min lumpsum",
  exitLoad: "Exit load",
  scheme_amc_name: "Fund house",
};
export const DEFAULT_COLUMNS = ["nav", "category", "risk"];

const sameFund = (a, b) => a.isin === b.isin && String(a.code) === String(b.code);

/** A first visit has nothing on the server yet: start from this browser's single list. */
export const seedDoc = (localFunds = []) => ({
  lists: [{ id: "default", name: "My Watchlist", funds: localFunds }],
  columns: [...DEFAULT_COLUMNS],
});

/** Move a column one place left (-1) or right (+1); out of range leaves it where it is. */
export function moveColumn(columns, index, dir) {
  const to = index + dir;
  if (to < 0 || to >= columns.length) return columns;
  const next = [...columns];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** Add the fund to the list, or take it out. */
export const toggleFund = (doc, listId, item, add) => ({
  ...doc,
  lists: doc.lists.map((l) =>
    l.id !== listId ? l : { ...l, funds: add ? (l.funds.some((f) => sameFund(f, item)) ? l.funds : [...l.funds, item]) : l.funds.filter((f) => !sameFund(f, item)) }
  ),
});
