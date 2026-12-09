import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

// Багатосторінкова збірка: лендінг, застосунок, юридичні сторінки, 404.
let outDir = 'dist';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Адреса сайту: змінна VITE_SITE_URL має пріоритет (задайте її, коли підключите власний домен).
  const DEFAULT_SITES = { production: 'https://eskiz.me', beta: 'https://beta.eskiz.me' };
  const site = (env.VITE_SITE_URL
    || (process.env.VERCEL_GIT_COMMIT_REF === 'beta' ? DEFAULT_SITES.beta
      : process.env.VERCEL_ENV === 'production' ? DEFAULT_SITES.production
      : process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL
      : 'http://localhost:5173')).replace(/\/$/, '');
  process.env.VITE_SITE_URL = site;
  // Застосунок на власних доменах — на піддомені app. (app.eskiz.me, app.beta.eskiz.me), деінде — під /app/.
  process.env.VITE_APP_URL = /^https:\/\/(beta\.)?eskiz\.me$/.test(site) ? site.replace('://', '://app.') : site + '/app';
  // Бета має власну, окрему базу (Supabase-проєкт eskiz-beta): дані бети й проду ніколи не змішуються.
  // Ключ публічний (publishable), доступ обмежують правила RLS. Прод цих значень не бачить — лише гілка beta.
  if (process.env.VERCEL_GIT_COMMIT_REF === 'beta' && env.VITE_BACKEND !== 'mock') {
    process.env.VITE_SUPABASE_URL = 'https://ekrupnwlzezzuqvihpfu.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'sb_publishable_f1rXjlhdCRVEA8l-gtFFfg_NFRjakO9';
  }
  // Індексація пошуковиками вимкнена, доки не задано VITE_INDEXING=on (до релізу сайт закритий).
  // Бета закрита завжди.
  const beta = env.VITE_CHANNEL === 'beta';
  const indexable = !beta && env.VITE_INDEXING === 'on';
  process.env.VITE_CONTACT_EMAIL = env.VITE_CONTACT_EMAIL || 'hello@' + new URL(site).hostname;
  process.env.VITE_LEGAL_NAME = env.VITE_LEGAL_NAME || 'власник сервісу «Ескіз»';
  return {
    build: {
      target: 'es2022',
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          app: resolve(import.meta.dirname, 'app/index.html'),
          privacy: resolve(import.meta.dirname, 'privacy/index.html'),
          terms: resolve(import.meta.dirname, 'terms/index.html'),
          notfound: resolve(import.meta.dirname, '404.html'),
        },
      },
    },
    plugins: [{
      name: 'eskiz-seo-files',
      apply: 'build',
      configResolved(c) { outDir = c.build.outDir; },
      transformIndexHtml(html) {
        if (indexable || /name="robots"/.test(html)) return html;
        return html.replace('<head>', '<head>\n<meta name="robots" content="noindex, nofollow">');
      },
      closeBundle() {
        const out = resolve(import.meta.dirname, outDir);
        writeFileSync(out + '/robots.txt', !indexable ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /app/\nSitemap: ${site}/sitemap.xml\n`);
        const pages = ['/', '/privacy/', '/terms/'];
        writeFileSync(out + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
      },
    }],
  };
});
