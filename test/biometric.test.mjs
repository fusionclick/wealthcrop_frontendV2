import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = {};
const bio = await import("../src/utils/biometric.js");

test("M8 fingerprint: nothing shows in a browser or an older APK", () => {
  assert.equal(bio.biometricAvailable(), false);
  assert.equal(bio.biometricEnabled(), false);
});

test("M8 fingerprint: the app saves PAN + PIN and hands them back after the fingerprint", async () => {
  let vault;
  window.WealthcropApp = {
    biometricEnabled: () => true,
    biometricEnable: (secret) => {
      vault = secret;
      setTimeout(() => window.onWealthcropBiometric("ok", ""));
    },
    biometricUnlock: () => setTimeout(() => window.onWealthcropBiometric("ok", vault)),
  };
  const login = { pan: "ABCDE1234F", pin: "4821", email: "a@b.co" };
  assert.equal(await bio.enableBiometric(login), true);
  assert.deepEqual(await bio.unlockBiometric(), login);
  assert.equal(window.onWealthcropBiometric, null); // one answer per prompt

  window.WealthcropApp.biometricUnlock = () => window.onWealthcropBiometric("cancel", "");
  assert.equal(await bio.unlockBiometric(), null);
  window.WealthcropApp.biometricEnable = () => window.onWealthcropBiometric("cancel", "");
  assert.equal(await bio.enableBiometric(login), false);
});
