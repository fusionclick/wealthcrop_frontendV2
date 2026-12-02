// QA B34 — a referral link, /signup?ref=<code>. Kept in localStorage so a friend who browses first
// and signs up later is still credited. The server checks the code; a bad one is ignored.
export function referralCode() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ref");
    if (fromUrl && /^[0-9A-Za-z]{5,14}$/.test(fromUrl)) {
      localStorage.setItem("wc_ref", fromUrl);
      return fromUrl;
    }
    return localStorage.getItem("wc_ref") || undefined;
  } catch {
    return undefined;
  }
}
