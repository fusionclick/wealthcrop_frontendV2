// QA row I27 (SEBI CSCRF) asked for the Google Play listing only. The app is not on Play yet,
// so on 2026-12-08 the owner chose to publish the signed APK with the website meanwhile: a
// Play listing set in Admin Settings still wins over it.
export const BUNDLED_APK_PATH = "/downloads/wealthcrop-1.0.6.apk";

export function isPlayStoreUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'play.google.com' && parsed.pathname.startsWith('/store/apps');
  } catch {
    return false;
  }
}

export function androidDownloadLabel(url) {
  return isPlayStoreUrl(url) ? 'Google Play (Android)' : 'Android app';
}
