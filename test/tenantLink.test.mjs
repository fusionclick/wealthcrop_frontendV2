import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// QA row A18 — a white-label link (/signup?wl=<slug>) tags the new investor with that tenant.
const store = new Map();
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.window = { location: { search: '' } };
const { tenantSlug } = await import('../src/utils/tenant.js');

test('the slug is read from ?wl= and kept for the OTP step on another URL', () => {
  window.location.search = '?wl=alpha';
  assert.equal(tenantSlug(), 'alpha');
  window.location.search = '';
  assert.equal(tenantSlug(), 'alpha');
});

test('a malformed slug is ignored', () => {
  store.clear();
  window.location.search = '?wl=%3Cscript%3E';
  assert.equal(tenantSlug(), undefined);
});

test('email registration and Google sign-in both send the tenant', () => {
  const register = readFileSync(new URL('../src/auth/Register.jsx', import.meta.url), 'utf8');
  const login = readFileSync(new URL('../src/auth/Login.jsx', import.meta.url), 'utf8');
  assert.match(register, /form: \{ \.\.\.formData, tenant: tenantSlug\(\)(, ref)? \}/);
  assert.match(register, /\{ credential, tenant: tenantSlug\(\)(, ref)? \}/);
  assert.match(login, /\{ credential, tenant: tenantSlug\(\)(, ref: referralCode\(\))? \}/);
});
