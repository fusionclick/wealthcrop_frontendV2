// QA I76 — wealthcrop.in serves the marketing pages; signing in and everything after it runs on
// the app host (app.wealthcrop.in). The session lives in the app host's localStorage, so a
// sign-in has to happen there: an app path opened on any other host is sent across, path intact.
// Off unless VITE_APP_ORIGIN is set, so local dev and a single-host deploy behave as before.
const APP_ORIGIN = String(import.meta.env?.VITE_APP_ORIGIN || "").replace(/\/+$/, "");

const APP_PATHS = /^\/(login|signup|app|user)(\/|$)/;

/** The app-host URL for this location, or null when it should stay where it is. */
export function appHostUrl({ origin, pathname, search = "", hash = "" }, { appOrigin = APP_ORIGIN } = {}) {
  if (!appOrigin || origin === appOrigin || !APP_PATHS.test(pathname)) return null;
  return `${appOrigin}${pathname}${search}${hash}`;
}

/** Sends the browser to the app host when appHostUrl says so; true when it did. */
export function goToAppHost() {
  const url = appHostUrl(window.location);
  if (url) window.location.replace(url);
}
