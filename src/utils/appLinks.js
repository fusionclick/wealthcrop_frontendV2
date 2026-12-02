// QA row I27 (SEBI CSCRF): the Android app is offered only through its Google Play listing,
// never as a raw .apk download.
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
