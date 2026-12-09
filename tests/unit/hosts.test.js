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
    for (const r of v.routes) for (const h of r.has || []) expect(h.value).toHaveProperty('eq');
    const re = (r) => new RegExp(r.src);
    for (const r of v.routes.filter((x) => x.status === 308)) {
      const from = r.has[0].value.eq, to = r.headers.Location;
      if (from.startsWith('app.')) expect(to.startsWith('/') || to.startsWith('https://' + from.slice(4) + '/')).toBe(true);
      else expect(to.startsWith('https://app.' + from + '/')).toBe(true);
    }
    // /app/ з кінцевою скісною рискою, /app і /app/x/ ловляться; /apple — ні.
    const old = v.routes.find((r) => r.has[0].value.eq === 'beta.eskiz.me');
    for (const p of ['/app/', '/app', '/app/x/']) expect(re(old).test(p)).toBe(true);
    expect(re(old).test('/apple/')).toBe(false);
    expect('/app/'.replace(re(old), old.headers.Location)).toBe('https://app.beta.eskiz.me/');
    const doc = v.routes.find((r) => r.has[0].value.eq === 'app.eskiz.me' && r.src.includes('privacy'));
    expect('/uk/terms/'.replace(re(doc), doc.headers.Location)).toBe('https://eskiz.me/uk/terms/');
    expect(v.routes.filter((r) => r.dest).map((r) => r.has[0].value.eq).sort()).toEqual(['app.beta.eskiz.me', 'app.eskiz.me']);
    // Корінь app. обробляється до загальних заголовків — тож заголовки безпеки мають бути й тут, ті самі.
    const sec = Object.fromEntries(v.headers[0].headers.map((h) => [h.key, h.value]));
    for (const r of v.routes.filter((x) => x.dest)) expect(r.headers).toEqual({ ...sec, 'X-Robots-Tag': 'noindex, nofollow' });
  });
});
