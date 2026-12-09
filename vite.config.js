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
  // Бета має власну, окрему базу (Supabase-проєкт eskiz-beta): дані бети й проду ніколи не змішуються.
  // Ключ публічний (publishable), доступ обмежують правила RLS. Прод цих значень не бачить — лише гілка beta.
  if (process.env.VERCEL_GIT_COMMIT_REF === 'beta' && env.VITE_BACKEND !== 'mock') {
    process.env.VITE_SUPABASE_URL = 'https://ekrupnwlzezzuqvihpfu.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'sb_publishable_f1rXjlhdCRVEA8l-gtFFfg_NFRjakO9';
  }
  // Застосунок на власних доменах — на піддомені app. (app.eskiz.me, app.beta.eskiz.me), деінде — під /app/.
  process.env.VITE_APP_URL = /^https:\/\/(beta\.)?eskiz\.me$/.test(site) ? site.replace('://', '://app.') : site + '/app';
  // Індексація пошуковиками вимкнена, доки не задано VITE_INDEXING=on (до релізу сайт закритий).
  // Бета закрита завжди.
  const beta = env.VITE_CHANNEL === 'beta';
  const indexable = !beta && env.VITE_INDEXING === 'on';
  process.env.VITE_CONTACT_EMAIL = env.VITE_CONTACT_EMAIL || 'hello@' + new URL(site).hostname;
  process.env.VITE_LEGAL_NAME = env.VITE_LEGAL_NAME || 'власник сервісу «Ескіз»';
  process.env.VITE_LEGAL_NAME_EN = env.VITE_LEGAL_NAME_EN || 'the owner of the Eskiz service';
  // Сторінки двома мовами: англійська — у корені, українська — під /uk/.
  const PAIRS = { '/': '/uk/', '/privacy/': '/uk/privacy/', '/terms/': '/uk/terms/' };
  const pageOf = (file) => '/' + file.replace(/^\//, '').replace(/index\.html$/, '');
  const alternates = (page) => {
    const en = Object.keys(PAIRS).find((k) => k === page || PAIRS[k] === page);
    if (!en) return '';
    return `<link rel="alternate" hreflang="en" href="${site}${en}">\n<link rel="alternate" hreflang="uk" href="${site}${PAIRS[en]}">\n<link rel="alternate" hreflang="x-default" href="${site}${en}">\n`;
  };
  // Тема без мерехтіння: застосовується до відмалювання сторінки.
  const THEME_JS = "<script>try{var t=localStorage.getItem('eskiz:theme');if(t=='light'||t=='dark')document.documentElement.dataset.theme=t}catch(e){}</script>";
  // Перший візит на англійську головну з українським браузером → /uk/ (якщо людина ще не обирала мову сама).
  const LANG_JS = "<script>try{if(!localStorage.getItem('eskiz:lang')){var l=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<l.length;i++){var p=String(l[i]||'').slice(0,2).toLowerCase();if(p=='en')break;if(p=='uk'){location.replace('/uk/'+location.search+location.hash);break}}}}catch(e){}</script>";
  return {
    build: {
      target: 'es2022',
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          app: resolve(import.meta.dirname, 'app/index.html'),
          privacy: resolve(import.meta.dirname, 'privacy/index.html'),
          terms: resolve(import.meta.dirname, 'terms/index.html'),
          ukMain: resolve(import.meta.dirname, 'uk/index.html'),
          ukPrivacy: resolve(import.meta.dirname, 'uk/privacy/index.html'),
          ukTerms: resolve(import.meta.dirname, 'uk/terms/index.html'),
          notfound: resolve(import.meta.dirname, '404.html'),
          // ТИМЧАСОВО (лише бета): перенесення акаунта з основної бази в базу бети.
          migrate: resolve(import.meta.dirname, 'migrate/index.html'),
        },
      },
    },
    plugins: [{
      name: 'eskiz-seo-files',
      configResolved(c) { outDir = c.build.outDir; },
      transformIndexHtml(html, ctx) {
        const page = pageOf(ctx.path || ctx.filename || '');
        let head = THEME_JS + '\n' + (page === '/' ? LANG_JS + '\n' : '') + alternates(page);
        if (!indexable && !/name="robots"/.test(html)) head += '<meta name="robots" content="noindex, nofollow">\n';
        return html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head);
      },
      closeBundle() {
        const out = resolve(import.meta.dirname, outDir);
        writeFileSync(out + '/robots.txt', !indexable ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /app/\nSitemap: ${site}/sitemap.xml\n`);
        const alt = (en) => `<xhtml:link rel="alternate" hreflang="en" href="${site}${en}"/><xhtml:link rel="alternate" hreflang="uk" href="${site}${PAIRS[en]}"/>`;
        const urls = Object.keys(PAIRS).flatMap((en) => [en, PAIRS[en]].map((p) => `  <url><loc>${site}${p}</loc>${alt(en)}</url>`));
        writeFileSync(out + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
      },
    }],
  };
});
