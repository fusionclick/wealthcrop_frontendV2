import { usePlatformSettings } from './usePlatformSettings';
import { androidDownloadLabel, isPlayStoreUrl } from '../utils/appLinks';

export function useAppLinks() {
  const { data } = usePlatformSettings();
  const configured = data?.play_store_url ?? import.meta.env.VITE_PLAY_STORE_URL ?? '';
  // A raw .apk (or any non-store link) is dropped: no Android button is better than a sideload.
  const playStore = isPlayStoreUrl(configured) ? configured : '';
  return {
    appStore: data?.app_store_url ?? import.meta.env.VITE_APP_STORE_URL ?? '',
    playStore,
    androidLabel: androidDownloadLabel(playStore),
    whatsapp: String(data?.whatsapp_number ?? import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, ''),
  };
}
