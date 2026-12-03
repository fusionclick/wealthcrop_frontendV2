// QA M8 — fingerprint login, Android app only (NativeAndroid BiometricVault). The app keeps the
// investor's PAN + PIN encrypted behind the fingerprint; a fingerprint login is the ordinary
// PAN + PIN login. In a browser, or an APK older than 1.0.4, none of these methods exist and
// every check below is false, so nothing shows.
const app = () => (typeof window === "undefined" ? undefined : window.WealthcropApp);

export const biometricAvailable = () => Boolean(app()?.biometricAvailable?.());
export const biometricEnabled = () => Boolean(app()?.biometricEnabled?.());
export const clearBiometric = () => app()?.biometricClear?.();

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
