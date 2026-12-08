// QA has filed this same bug four times — Advisor/Goals, Calculators (10.1), Community
// (11.1), Learning Centre — always as "the button doesn't exist after login, but it exists
// before login". One cause: MoreMenu holds these links and is rendered
// `{!token && <MoreMenu/>}`, gated `!token` internally too, so it is a logged-OUT menu.
//
// And there are TWO signed-in surfaces, because App renders
// `{(!token || isLg) && <OldHeader/>}` — below 1024px a logged-in investor has no header at
// all, only BottomHeader, whose Profile tab is the only way in. A link added to the desktop
// dropdown alone is still invisible to every mobile user.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCOUNT_LINKS } from "../src/utils/accountLinks.js";

const read = (p) => readFileSync(p, "utf8");

test("every investor section an investor owns is in the shared account list", () => {
  const paths = ACCOUNT_LINKS.map((l) => l.to);
  for (const p of [
    "/advisor",
    "/goals",
    "/reports",
    "/user/approvals",
    "/calculators",
    "/learning-centre",
    "/community",
  ]) {
    assert.ok(paths.includes(p), `${p} must be reachable from the account menu`);
  }
  // Every entry needs a label and an icon, or it renders as an invisible row.
  for (const l of ACCOUNT_LINKS) {
    assert.ok(l.label && l.Icon, `${l.to} is missing a label or icon`);
  }
  assert.equal(new Set(paths).size, paths.length, "a duplicated path renders the row twice");
});

test("both signed-in surfaces render the shared list, not their own copy", () => {
  for (const f of ["src/components/OldHeader.jsx", "src/pages/Profile.jsx"]) {
    const src = read(f);
    assert.match(src, /from "\.\.\/utils\/accountLinks"/, `${f} must import the shared list`);
    assert.match(src, /ACCOUNT_LINKS\.map\(/, `${f} must render it`);
    // A second inline copy is how these drifted apart in the first place.
    assert.doesNotMatch(src, /const ACCOUNT_LINKS = \[/, `${f} must not keep its own copy`);
  }
});

test("the logged-out mega-menu is still the logged-out one", () => {
  // Not a regression to fix — MoreMenu is correctly for visitors. This pins WHY the account
  // list has to exist separately, so nobody "simplifies" it back into MoreMenu.
  // QA I11 (2026-11) replaced MoreMenu with the client's four Markets & Insights columns, so
  // its signed-out "Account & Support" column (and the `!token` gate) went. The point stands
  // and is now stronger: MoreMenu carries no account links at all.
  const more = read("src/components/hovercomp/MoreMenu.jsx");
  for (const p of ["/user/approvals", "/profile", "/reports"]) {
    assert.doesNotMatch(more, new RegExp(`navigate\\("${p}"\\)`), `MoreMenu must not carry ${p}`);
  }
});

// The account menu grew from 4 entries to 7 and ran off the bottom of the screen: the
// container had no height cap, so there was nothing to scroll and Log out — which lives in
// the footer below the links — simply could not be reached. Reported as "logout ka button
// chup gaya".
//
// Pinning the footer rather than scrolling the whole menu: Log out is the one control you
// must never have to hunt for, least of all on a shared machine.
test("the account menu caps its height and scrolls the links, not the logout footer", () => {
  const src = read("src/components/OldHeader.jsx");

  // The panel is bounded and lays its sections out in a column.
  assert.match(src, /max-h-\[calc\(100vh-6rem\)\] flex flex-col overflow-hidden/);

  // Only the link list scrolls. min-h-0 matters: without it a flex child refuses to shrink
  // below its content and the overflow never engages.
  assert.match(src, /\{\/\* Links[\s\S]*?className="py-2 space-y-1 flex-1 min-h-0 overflow-y-auto"/);

  // And the footer holding Log out cannot be squeezed out.
  assert.match(src, /shrink-0 flex items-center justify-between px-4 py-3/);
});

// QA (audit #39) — the mobile account list switched on one tap with no re-authentication, and
// the desktop check proved the wrong thing: it verified the PIN with the CURRENT account's
// token and then switched using a stored token that might have expired.
test("switching accounts re-authenticates the TARGET account on both layouts", () => {
  for (const f of ["src/components/OldHeader.jsx", "src/pages/Profile.jsx"]) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /<SwitchAccountModal/, `${f} switches without re-authentication`);
    assert.match(src, /const handleSwitch = \(acc\) => setPendingAccount\(acc\)/, f);
  }

  const modal = readFileSync("src/components/SwitchAccountModal.jsx", "utf8");
  // The PIN is checked with the target's own token, via fetch so a stale token cannot trip the
  // global "session ended" interceptor and log out the account the user is still in.
  assert.match(modal, /checkPin\(account\?\.token, secret\)/);
  assert.match(modal, /await fetch\(PIN_URL\(\)/);
  assert.doesNotMatch(modal, /postApiWithToken/);
  // The fresh token from either check is what the switch uses.
  assert.match(modal, /finish\(body\.token, true\)/);
  assert.match(modal, /finish\(res\.token, res\.pin_set\)/);

  // The mobile Profile screen is itself a full-screen layer; the dialog sat underneath it and
  // the switch looked dead. It has to stack above every layer it can be opened from.
  const z = (src) => Math.max(...[...src.matchAll(/z-\[(\d+)\]/g)].map((m) => Number(m[1])));
  assert.ok(z(modal) > z(readFileSync("src/pages/Profile.jsx", "utf8")), "the switch dialog opens underneath the Profile screen");
});
