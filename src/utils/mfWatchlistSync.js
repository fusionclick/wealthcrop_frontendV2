// QA I36 — server sync for the MF watchlists (see mfWatchlists.js for the document shape).
import { getApiWithToken, putApiWithToken } from "../api/api.js";
import { MF_WATCHLIST_KEY, loadMfWatchlist } from "./nodeApi.js";
import { seedDoc, toggleFund } from "./mfWatchlists.js";

const url = () => `${import.meta.env.VITE_URL}/mf-watchlists`;

const mirror = (doc) => {
  try {
    localStorage.setItem(MF_WATCHLIST_KEY, JSON.stringify(doc.lists[0]?.funds || []));
  } catch {
    /* private mode */
  }
};

export async function fetchMfLists() {
  const res = await getApiWithToken(url(), { silent: true });
  const doc = res?.data?.data || seedDoc(loadMfWatchlist());
  mirror(doc);
  return doc;
}

export async function saveMfLists(doc) {
  mirror(doc);
  await putApiWithToken(url(), doc, { silent: true });
  return doc;
}

/**
 * The fund page's heart changed the local first list; apply the same change to the server's
 * copy (not overwrite it — this browser may not have seen the other device's funds yet).
 */
export async function syncHeart(item, added) {
  if (!localStorage.getItem("token")) return;
  const res = await getApiWithToken(url(), { silent: true });
  if (!res) return;
  const doc = res.data?.data || seedDoc(loadMfWatchlist());
  await saveMfLists(toggleFund(doc, doc.lists[0]?.id ?? "default", item, added));
}
