// QA A18 — a white-label registration link, /signup?wl=<tenant slug>. The slug is kept for the
// visit (sessionStorage) so the OTP step, on another URL, still sends it. The server only accepts
// an active tenant's slug; anything else registers the investor as Wealthcrop direct.
export function tenantSlug() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("wl");
    if (fromUrl && /^[a-z0-9-]{1,64}$/i.test(fromUrl)) {
      sessionStorage.setItem("wc_tenant", fromUrl);
      return fromUrl;
    }
    return sessionStorage.getItem("wc_tenant") || undefined;
  } catch {
    return undefined;
  }
}
