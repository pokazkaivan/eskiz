// Скриншоти застосунку для лендінга: справжній Ескіз (гостьовий режим, тестовий бекенд),
// світла й темна тема, англійська й українська. Результат — public/landing/<scene>-<lang>-<theme>.webp.
//   npm run build -- --mode e2e --outDir dist-e2e && node scripts/landing-shots.mjs
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'public/landing');
const TMP = resolve(ROOT, '.shots-tmp');
const PORT = 4311, BASE = `http://localhost:${PORT}`;
mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });

let n = 0;
const id = () => 'l' + (++n).toString(36).padStart(4, '0') + 'x';
const C = (x, y, w, h, c, z, text, done = false) => ({ id: id(), x, y, w, h, c, z, text, done, doneAt: done ? '2026-12-10' : null });
/** Плавна лінія маркера через опорні точки (Catmull-Rom). */
function curve(points, c = 'o', w = 4) {
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < 12; s++) {
      const t = s / 12, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      pts.push([Math.round(f(p0[0], p1[0], p2[0], p3[0]) * 10) / 10, Math.round(f(p0[1], p1[1], p2[1], p3[1]) * 10) / 10]);
    }
  }
  pts.push(points[points.length - 1]);
  return { id: id(), c, w, pts };
}
/** Стрілка: лінія й вістря. */
function arrow(points, c = 'o') {
  const line = curve(points, c);
  const e = points[points.length - 1], p = line.pts[line.pts.length - 4];
  const dx = e[0] - p[0], dy = e[1] - p[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const head = (a) => [Math.round(e[0] - 18 * (ux * Math.cos(a) - uy * Math.sin(a))), Math.round(e[1] - 18 * (ux * Math.sin(a) + uy * Math.cos(a)))];
  return [line, { id: id(), c, w: 4, pts: [head(0.5), e, head(-0.5)] }];
}
const ellipse = (cx, cy, rx, ry, c = 'p') => curve(Array.from({ length: 15 }, (_, i) => { const a = -0.6 + i * 0.47; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }), c);

const T = {
  en: {
    plan: 'Week plan', brain: 'Product ideas', mood: 'Kitchen moodboard', trip: 'Trip to Lisbon', old1: 'Old notes', old2: 'Q3 retro',
    cards: {
      week: '# This week\n- [x] Send mockups to the client\n- [ ] Team call at 3 pm\n- [ ] Update my portfolio\n- [ ] Pay the internet bill',
      launch: '## Launch checklist\n- [x] Landing copy\n- [x] Pricing page\n- [ ] Email to subscribers\n---\nRelease on **Friday**',
      read: '### Reading\n- The Design of Everyday Things\n- Shape Up\n- Notes on typography',
      run: '### Morning run\n- [x] 5 km\n- [x] Stretching',
      ideas: '### Ideas\n1. Weekly review on Sunday\n2. No-meeting Wednesday\n3. Deep work — `90 min`',
      shop: '### Groceries\n- [x] Apples\n- [ ] Coffee beans\n- [ ] Oat milk',
      b1: '## Onboarding\nFirst board in **30 seconds**',
      b2: '### Problem\nPeople keep plans in 5 different apps',
      b3: '### Idea\nOne canvas: notes, to-dos and sketches',
      b4: '### Next step\n- [ ] Interview 5 users\n- [ ] Clickable prototype',
      b5: '### Risks\n- Too many features\n- Mobile first?',
      m1: '## Kitchen\nWarm wood, matte black, lots of plants',
      m2: '### Shopping\n- [x] Pendant lamp\n- [ ] Oak shelves\n- [ ] Herb pots',
      m3: '### Budget\n**$2,400** total',
      t1: '## Lisbon\n- [x] Flights\n- [ ] Tram 28 tickets\n- [ ] Pastéis de nata spot',
      t2: '### Packing\n- Sunscreen\n- Comfy shoes',
    },
  },
  uk: {
    plan: 'План на тиждень', brain: 'Ідеї продукту', mood: 'Мудборд кухні', trip: 'Поїздка до Львова', old1: 'Старі нотатки', old2: 'Ретро за квартал',
    cards: {
      week: '# Цей тиждень\n- [x] Надіслати макети клієнту\n- [ ] Дзвінок з командою о 15:00\n- [ ] Оновити портфоліо\n- [ ] Оплатити інтернет',
      launch: '## Запуск\n- [x] Тексти лендінга\n- [x] Сторінка цін\n- [ ] Лист підписникам\n---\nРеліз у **п’ятницю**',
      read: '### Читати\n- Дизайн звичних речей\n- Shape Up\n- Нотатки про типографіку',
      run: '### Ранкова пробіжка\n- [x] 5 км\n- [x] Розтяжка',
      ideas: '### Ідеї\n1. Огляд тижня в неділю\n2. Середа без зустрічей\n3. Глибока робота — `90 хв`',
      shop: '### Покупки\n- [x] Яблука\n- [ ] Кава в зернах\n- [ ] Вівсяне молоко',
      b1: '## Онбординг\nПерша дошка за **30 секунд**',
      b2: '### Проблема\nПлани розкидані по 5 застосунках',
      b3: '### Ідея\nОдне полотно: нотатки, справи й ескізи',
      b4: '### Наступний крок\n- [ ] 5 інтерв’ю з людьми\n- [ ] Клікабельний прототип',
      b5: '### Ризики\n- Забагато функцій\n- Спершу телефон?',
      m1: '## Кухня\nТепле дерево, матовий чорний, багато рослин',
      m2: '### Купити\n- [x] Підвісна лампа\n- [ ] Дубові полиці\n- [ ] Горщики для зелені',
      m3: '### Бюджет\n**95 000 грн** разом',
      t1: '## Львів\n- [x] Квитки на потяг\n- [ ] Кав’ярня з видом\n- [ ] Екскурсія дахами',
      t2: '### Взяти\n- Парасолька\n- Зручне взуття',
    },
  },
};

function boards(lang) {
  const L = T[lang], k = L.cards;
  const plan = { id: 'plan', name: L.plan, t: 1, view: null, cards: [
    C(0, 0, 320, 250, 'k', 2, k.week), C(360, 0, 300, 270, 'y', 3, k.launch), C(700, 0, 290, 190, 'b', 4, k.read),
    C(0, 290, 300, 180, 'p', 5, k.ideas), C(340, 310, 270, 140, 'g', 6, k.run, true), C(700, 230, 290, 190, 'o', 7, k.shop),
  ], strokes: [] };
  const brain = { id: 'brain', name: L.brain, t: 2, view: null, cards: [
    C(0, 40, 272, 150, 'v', 2, k.b2), C(368, 0, 288, 150, 'y', 3, k.b3), C(736, 40, 272, 200, 'g', 4, k.b4),
    C(180, 300, 288, 140, 'k', 5, k.b1), C(560, 320, 248, 150, 'p', 6, k.b5),
  ], strokes: [
    ...arrow([[272, 110], [318, 70], [362, 74]], 'o'),
    ...arrow([[656, 76], [700, 90], [730, 120]], 'o'),
    ellipse(512, 76, 196, 112, 'p'),
    curve([[200, 404], [260, 412], [330, 404], [400, 412], [452, 406]], 'b'),
    ...arrow([[830, 260], [800, 330], [814, 380], [808, 398]], 'v'),
  ] };
  const mood = { id: 'mood', name: L.mood, t: 3, view: null, cards: [
    C(600, 0, 270, 150, 'k', 9, k.m1), C(600, 330, 250, 150, 'y', 9, k.m2), C(0, 380, 200, 100, 'g', 9, k.m3),
  ], strokes: [...arrow([[590, 110], [540, 140], [500, 170]], 'o'), ellipse(100, 432, 112, 58, 'p')] };
  const trip = { id: 'trip', name: L.trip, t: 4, view: null, cards: [C(0, 0, 280, 200, 'b', 2, k.t1), C(320, 30, 220, 150, 'o', 3, k.t2)], strokes: [] };
  return { plan, brain, mood, trip };
}

function state(lang, current) {
  const L = T[lang], b = boards(lang);
  const now = Date.now(), day = 864e5;
  return {
    current, pristine: false, mt: now, log: { '2026-12-04': 2, '2026-12-05': 4, '2026-12-06': 1, '2026-12-07': 5, '2026-12-08': 3, '2026-12-09': 6, '2026-12-10': 4 },
    boards: [b.plan, b.brain, b.mood, b.trip], tomb: { old1: now - 3 * day, old2: now - 12 * day },
    trash: [
      { board: { id: 'old1', name: L.old1, cards: [C(0, 0, 200, 120, 'y', 1, '### ' + L.old1)], strokes: [] }, at: now - 3 * day },
      { board: { id: 'old2', name: L.old2, cards: [C(0, 0, 200, 120, 'b', 1, '### ' + L.old2)], strokes: [] }, at: now - 12 * day },
    ],
    prefs: { snap: false },
  };
}

/** Ілюстрації для наліпок (малюються в браузері). */
const ART = {
  sunset: (c, x) => { const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#ff9a5a'); g.addColorStop(.55, '#ffd28a'); g.addColorStop(1, '#f6e7cf'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(c.width * .62, c.height * .5, c.height * .16, 0, 7); x.fill(); const m = (col, h, a) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, c.height); for (let i = 0; i <= 12; i++) x.lineTo(i * c.width / 12, c.height * h - Math.sin(i * a) * c.height * .09 - (i % 2) * c.height * .05); x.lineTo(c.width, c.height); x.fill(); }; m('#c96f52', .62, 1.3); m('#8a4b45', .74, .9); m('#4d2f3a', .86, 1.7); },
  wood: (c, x) => { x.fillStyle = '#c89363'; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(${90 + (i * 37) % 60},${50 + (i * 13) % 30},20,${.12 + (i % 5) * .03})`; x.lineWidth = 2 + (i % 4); x.beginPath(); const y = i * c.height / 60; x.moveTo(0, y); for (let s = 0; s <= 20; s++) x.lineTo(s * c.width / 20, y + Math.sin(s * .7 + i) * 6); x.stroke(); } x.fillStyle = '#1d1d1f'; x.fillRect(c.width * .18, c.height * .22, c.width * .64, c.height * .07); x.fillStyle = '#f3efe6'; x.beginPath(); x.arc(c.width * .5, c.height * .62, c.height * .17, Math.PI, 0); x.fill(); x.fillRect(c.width * .33, c.height * .62, c.width * .34, c.height * .05); },
  plant: (c, x) => { x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#e9e4da'; x.beginPath(); x.moveTo(c.width * .3, c.height * .62); x.lineTo(c.width * .7, c.height * .62); x.lineTo(c.width * .64, c.height * .96); x.lineTo(c.width * .36, c.height * .96); x.fill(); const leaf = (a, l, col) => { x.save(); x.translate(c.width * .5, c.height * .62); x.rotate(a); x.fillStyle = col; x.beginPath(); x.ellipse(0, -l / 2, l * .2, l / 2, 0, 0, 7); x.fill(); x.restore(); }; [[-.9, 260, '#3f8f4e'], [-.45, 330, '#4fa35d'], [0, 380, '#357a43'], [.45, 320, '#5bb36a'], [.9, 250, '#3f8f4e'], [-.2, 230, '#6cc07a'], [.25, 240, '#2f6d3b']].forEach(([a, l, col]) => leaf(a, l * c.height / 600, col)); },
  palette: (c, x) => { const cols = ['#2a2522', '#8b5a3c', '#c89363', '#e9dcc6', '#6f8f5e', '#f4f1ea']; cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * c.width / cols.length, 0, c.width / cols.length + 1, c.height); }); },
};

const shots = [
  { scene: 'plan', board: 'plan', setup: async () => {} },
  { scene: 'marker', board: 'brain', setup: async (p) => { await p.keyboard.press('2'); } },
  { scene: 'images', board: 'mood', images: [
    { art: 'sunset', w: 900, h: 600, at: [0, 0, 330, 220, -4] },
    { art: 'wood', w: 700, h: 900, at: [330, 40, 220, 283, 3] },
    { art: 'plant', w: 600, h: 600, alpha: true, at: [880, 120, 230, 230, 0] },
    { art: 'palette', w: 900, h: 300, at: [250, 360, 300, 100, -2] },
  ], select: 1 },
  { scene: 'trash', board: 'trip', setup: async (p) => { await p.click('#bbtn'); await p.click('#bmenu .btrash'); await p.waitForTimeout(300); } },
];

async function run() {
  const srv = spawn('npx', ['vite', 'preview', '--outDir', 'dist-e2e', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/app/'); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
    const browser = await chromium.launch();
    for (const lang of ['en', 'uk']) for (const theme of ['light', 'dark']) {
      for (const s of shots) {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 880 }, deviceScaleFactor: 2, locale: lang === 'uk' ? 'uk-UA' : 'en-US', colorScheme: theme });
        const p = await ctx.newPage();
        await p.addInitScript(({ st, lang, theme }) => {
          sessionStorage.setItem('eskiz-banner-off', '1');
          if (sessionStorage.getItem('seeded')) return;
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem('eskiz:v2:guest', JSON.stringify(st));
          localStorage.setItem('eskiz:lang', lang); localStorage.setItem('eskiz:theme', theme);
        }, { st: state(lang, s.board), lang, theme });
        await p.goto(BASE + '/app/#guest');
        await p.waitForSelector('body:not(.booting)');
        if (s.images) {
          for (const im of s.images) {
            const b64 = await p.evaluate(({ art, w, h }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); (0, eval)('(' + art + ')')(c, x); return c.toDataURL('image/png').split(',')[1]; }, { art: ART[im.art].toString(), w: im.w, h: im.h });
            const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('#mediabtn')]);
            await ch.setFiles({ name: im.art + '.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
            await p.waitForFunction((n) => document.querySelectorAll('#media .media:not(.loading)').length >= n, s.images.indexOf(im) + 1);
          }
          await p.waitForTimeout(600);
          // Розкласти наліпки: позиції й повороти — у збереженому стані, потім перезавантажити.
          await p.evaluate((list) => {
            const st = JSON.parse(localStorage.getItem('eskiz:v2:guest'));
            const b = st.boards.find((x) => x.id === st.current);
            b.x.media.forEach((m, i) => { const [x, y, w, h, r] = list[i]; Object.assign(m, { x, y, w, h, r, z: 2 + i }); });
            b.view = null;
            localStorage.setItem('eskiz:v2:guest', JSON.stringify(st));
          }, s.images.map((im) => im.at));
          await p.reload();
          await p.waitForSelector('body:not(.booting)');
          await p.waitForFunction((n) => document.querySelectorAll('#media .media img').length >= n && [...document.querySelectorAll('#media .media img')].every((i) => i.complete && i.naturalWidth), s.images.length);
          if (s.select != null) await p.locator('#media .media').nth(s.select).click({ position: { x: 60, y: 60 } });
        }
        await p.keyboard.press('Shift+Digit1');
        await p.waitForTimeout(500);
        if (s.setup) await s.setup(p);
        await p.mouse.move(1300, 120);
        await p.waitForTimeout(400);
        const png = resolve(TMP, `${s.scene}-${lang}-${theme}.png`);
        await p.screenshot({ path: png });
        execFileSync('python3', ['-c', `from PIL import Image;im=Image.open('${png}').convert('RGB');im=im.resize((2160,1320),Image.LANCZOS);im.save('${resolve(OUT, `${s.scene}-${lang}-${theme}.webp`)}','WEBP',quality=80,method=6)`]);
        console.log('✓', s.scene, lang, theme);
        await ctx.close();
      }
    }
    await browser.close();
  } finally { process.kill(-srv.pid); rmSync(TMP, { recursive: true, force: true }); }
}
run().catch((e) => { console.error(e); process.exit(1); });
