import { describe, it, expect, afterEach, vi } from 'vitest';
import { isAppHost, siteOrigin, appBase, appLink } from '../../src/shared/hosts.js';
import { readFileSync } from 'node:fs';

const at = (hostname) => vi.stubGlobal('location', { hostname, protocol: 'https:' });
afterEach(() => vi.unstubAllGlobals());

describe('застосунок на піддомені app.', () => {
  it('прод і бета: застосунок у корені app., лендінг на основному домені', () => {
    at('app.eskiz.me');
    expect(isAppHost()).toBe(true); expect(appBase()).toBe('/'); expect(siteOrigin()).toBe('https://eskiz.me');
    at('app.beta.eskiz.me');
    expect(appBase()).toBe('/'); expect(siteOrigin()).toBe('https://beta.eskiz.me');
    at('eskiz.me');
    expect(appLink('#signup')).toBe('https://app.eskiz.me/#signup');
    at('beta.eskiz.me');
    expect(appLink()).toBe('https://app.beta.eskiz.me/');
  });
  it('інші адреси (localhost, *.vercel.app) — як раніше, /app/', () => {
    for (const h of ['localhost', 'eskiz-abc123.vercel.app']) {
      at(h);
      expect(isAppHost()).toBe(false); expect(appBase()).toBe('/app/'); expect(siteOrigin()).toBe(''); expect(appLink('#guest')).toBe('/app/#guest');
    }
  });
  it('vercel.json: точні хости, без петель переадресації', () => {
    const v = JSON.parse(readFileSync('vercel.json', 'utf8'));
    const rules = [...v.redirects, ...v.rewrites];
    for (const r of rules) for (const h of r.has || []) expect(h.value).toHaveProperty('eq');
    // Переадресація з основного домену веде лише на app., а з app. — лише на основний домен або в корінь.
    for (const r of v.redirects) {
      const from = r.has[0].value.eq;
      if (from.startsWith('app.')) expect(r.destination.startsWith('/') || r.destination.startsWith('https://' + from.slice(4) + '/')).toBe(true);
      else expect(r.destination.startsWith('https://app.' + from + '/')).toBe(true);
    }
    expect(v.rewrites.map((r) => r.has[0].value.eq).sort()).toEqual(['app.beta.eskiz.me', 'app.eskiz.me']);
  });
});
