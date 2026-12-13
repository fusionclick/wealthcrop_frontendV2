import { usePlatformSettings } from './usePlatformSettings';
import { BUNDLED_APK_PATH, androidDownloadLabel, isPlayStoreUrl } from '../utils/appLinks';

export function useAppLinks() {
  const { data } = usePlatformSettings();
  const configured = data?.play_store_url ?? import.meta.env.VITE_PLAY_STORE_URL ?? '';
  // A Play listing if the admin set one, else the APK shipped with the site (appLinks.js).
  const playStore = isPlayStoreUrl(configured) ? configured : new URL(BUNDLED_APK_PATH, window.location.origin).href;
  return {
    appStore: data?.app_store_url ?? import.meta.env.VITE_APP_STORE_URL ?? '',
    playStore,
    androidLabel: androidDownloadLabel(playStore),
    whatsapp: String(data?.whatsapp_number ?? import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, ''),
  };
}
