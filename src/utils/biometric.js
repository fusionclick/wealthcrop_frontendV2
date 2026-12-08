// QA M8 — fingerprint login, Android app only (NativeAndroid BiometricVault). The app keeps the
// investor's PAN + PIN encrypted behind the fingerprint; a fingerprint login is the ordinary
// PAN + PIN login. In a browser, or an APK older than 1.0.4, none of these methods exist and
// every check below is false, so nothing shows.
const app = () => (typeof window === "undefined" ? undefined : window.WealthcropApp);

// The Android app starts at /app (MainActivity.homeUrl), so a manual logout in the app goes
// back to that sign-in screen, not to the website's home page. A browser keeps webPath.
export const logoutPath = (webPath) => (app() ? "/app" : webPath);

// A bridge method that throws in Java throws here too; during render that blanks the whole
// app (APK 1.0.4 without USE_BIOMETRIC, 2026-12-08), so a failing check is just "no".
const safe = (fn) => {
  try {
    return fn();
  } catch {
    return undefined;
  }
};
export const biometricAvailable = () => Boolean(safe(() => app()?.biometricAvailable?.()));
export const biometricEnabled = () => Boolean(safe(() => app()?.biometricEnabled?.()));
export const clearBiometric = () => safe(() => app()?.biometricClear?.());

// The app answers once, through window.onWealthcropBiometric(status, secret);
// status is "ok", "cancel", "invalidated" (a fingerprint was added) or "error".
const ask = (start) =>
  new Promise((resolve) => {
    window.onWealthcropBiometric = (status, secret) => {
      window.onWealthcropBiometric = null;
      resolve({ status, secret });
    };
    start();
  });

/** Shows the fingerprint prompt; true once PAN + PIN are saved behind it. */
export const enableBiometric = async (login) =>
  (await ask(() => app().biometricEnable(JSON.stringify(login)))).status === "ok";

/** Shows the fingerprint prompt; the saved { pan, pin, email }, or null (cancelled, failed). */
export const unlockBiometric = async () => {
  const { status, secret } = await ask(() => app().biometricUnlock());
  if (status !== "ok") return null;
  try {
    return JSON.parse(secret);
  } catch {
    clearBiometric();
    return null;
  }
};
