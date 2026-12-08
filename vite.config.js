import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

// Багатосторінкова збірка: лендінг, застосунок, юридичні сторінки, 404.
let outDir = 'dist';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Адреса сайту: змінна VITE_SITE_URL має пріоритет (задайте її, коли підключите власний домен).
  const DEFAULT_SITES = { production: 'https://eskiz-board.vercel.app', beta: 'https://eskiz-board-beta.vercel.app' };
  const site = (env.VITE_SITE_URL
    || (process.env.VERCEL_GIT_COMMIT_REF === 'beta' ? DEFAULT_SITES.beta
      : process.env.VERCEL_ENV === 'production' ? DEFAULT_SITES.production
      : process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL
      : 'http://localhost:5173')).replace(/\/$/, '');
  process.env.VITE_SITE_URL = site;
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
      closeBundle() {
        const out = resolve(import.meta.dirname, outDir);
        const beta = env.VITE_CHANNEL === 'beta';
        writeFileSync(out + '/robots.txt', beta ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nDisallow: /app/\nSitemap: ${site}/sitemap.xml\n`);
        const pages = ['/', '/privacy/', '/terms/'];
        writeFileSync(out + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
      },
    }],
  };
});
