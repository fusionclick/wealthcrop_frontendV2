/**
 * Only use logo URLs supplied with permission (the admin publishes only those).
 * QA B6 — an AMC logo (`amcLogos`, matched on the start of the scheme name, longest AMC first so
 * "ICICI Prudential" wins over "ICICI") comes first; an older per-scheme logo is the fallback.
 */
export function amcLogoUrl(name = "", media = [], amcLogos = []) {
  const n = String(name).trim().toLowerCase();
  const https = (u) => (/^https:\/\//i.test(u || "") ? u : "");
  const amc = (Array.isArray(amcLogos) ? amcLogos : [])
    .filter((row) => {
      const a = String(row.amc || "").trim().toLowerCase();
      return a && (n === a || n.startsWith(`${a} `));
    })
    .sort((x, y) => y.amc.length - x.amc.length)[0];
  if (https(amc?.logo_url)) return amc.logo_url;
  const match = (Array.isArray(media) ? media : []).find((row) => String(row.scheme_name || "").trim().toLowerCase() === n);
  return https(match?.logo_url);
}
export function amcInitial(name = "") {
  const t = String(name).trim();
  return t ? t[0].toUpperCase() : "F";
}
