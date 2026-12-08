import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { BUNDLED_APK_PATH, androidDownloadLabel, isPlayStoreUrl } from '../src/utils/appLinks.js';

// QA row I27 (SEBI CSCRF) — store listings only, never a raw APK.
test('only a Google Play listing counts as an Android download', () => {
  assert.equal(isPlayStoreUrl('https://play.google.com/store/apps/details?id=co.wealthcrop.app'), true);
  assert.equal(isPlayStoreUrl('https://downloads.example.com/Wealthcrop.APK?v=2'), false);
  assert.equal(isPlayStoreUrl('https://wealthcrop.co.in/downloads/wealthcrop-1.0.3.apk'), false);
  assert.equal(isPlayStoreUrl('https://play.google.com.fake.example/store/apps/details'), false);
  assert.equal(isPlayStoreUrl('http://play.google.com/store/apps/details?id=x'), false);
  assert.equal(isPlayStoreUrl(''), false);
  assert.equal(androidDownloadLabel('https://play.google.com/store/apps/details?id=co.wealthcrop.app'), 'Google Play (Android)');
  assert.equal(androidDownloadLabel('https://downloads.example.com/Wealthcrop.apk'), 'Android app');
});

test('exactly the APK the app links point at is shipped with the website (owner decision 2026-12-08)', () => {
  const apks = readdirSync('public', { recursive: true }).filter((f) => /\.apk$/i.test(String(f))).map((f) => '/' + String(f).replaceAll('\\', '/'));
  assert.deepEqual(apks, [BUNDLED_APK_PATH]);
});
