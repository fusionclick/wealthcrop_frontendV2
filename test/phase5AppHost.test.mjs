import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appHostUrl } from "../src/utils/appHost.js";

// QA I76 — wealthcrop.in is marketing only; signing in lands on app.wealthcrop.in.
const APP = "https://app.wealthcrop.in";
const at = (pathname, origin = "https://wealthcrop.in", search = "") => appHostUrl({ origin, pathname, search }, { appOrigin: APP });

test("I76: sign-in, sign-up and the investor area move to the app host, path intact", () => {
  assert.equal(at("/login"), `${APP}/login`);
  assert.equal(at("/signup", "https://www.wealthcrop.in", "?ref=x"), `${APP}/signup?ref=x`);
  assert.equal(at("/user/mutual_fund/orders"), `${APP}/user/mutual_fund/orders`);
  assert.equal(at("/app"), `${APP}/app`);
});

test("I76: marketing pages stay; nothing moves on the app host or when unconfigured", () => {
  assert.equal(at("/"), null);
  assert.equal(at("/about"), null);
  assert.equal(at("/loginx"), null, "only whole path segments match");
  assert.equal(at("/login", APP), null);
  assert.equal(appHostUrl({ origin: "http://localhost:5181", pathname: "/login" }, { appOrigin: "" }), null);
});

test("I76: App runs the redirect on every route change", () => {
  const app = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(app, /useEffect\(\(\) => \{\s*goToAppHost\(\);\s*\}, \[pathname\]\)/);
});
