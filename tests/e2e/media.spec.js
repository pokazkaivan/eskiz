import { test, expect, device, login, makeCard, newBoard } from './fixtures.js';

/** PNG, намальований у браузері: фото без прозорості або кружечок на прозорому тлі. */
async function png(page, { w = 400, h = 300, cut = false } = {}) {
  const b64 = await page.evaluate(({ w, h, cut }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#e0383e';
    if (cut) { x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, Math.PI * 2); x.fill(); } else x.fillRect(0, 0, w, h);
    return c.toDataURL('image/png').split(',')[1];
  }, { w, h, cut });
  return { name: cut ? 'cut.png' : 'photo.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
const addImage = async (page, file) => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#mediabtn')]);
  await chooser.setFiles(file);
};
/** Колір пікселя наліпки (у її власних пікселях). */
const pixel = (page, id, x, y) => page.evaluate(({ id, x, y }) => {
  const im = document.querySelector(`#media .media[data-id="${id}"] img`), c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const px = Math.round(x < 0 ? c.width + x : x), py = Math.round(y < 0 ? c.height + y : y);
  return [...g.getImageData(px, py, 1, 1).data];
}, { id, x, y });

test('медіа-стікери: додати, контур, рух, масштаб, видалення, зберігаються після перезавантаження', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Медіа');

  await addImage(page, await png(page));
  const m = page.locator('#media .media');
  await expect(m).toHaveCount(1);
  await expect(m).not.toHaveClass(/loading/);
  await expect(m).toHaveClass(/sel/);
  await expect(page.locator('#mbar')).toBeVisible();
  const id = await m.getAttribute('data-id');
  // Товстий білий контур навколо фото, всередині — сама картинка.
  expect((await pixel(page, id, 6, 160)).slice(0, 3)).toEqual([255, 255, 255]);
  const mid = await pixel(page, id, 200, 160);
  expect(mid[0]).toBeGreaterThan(200); expect(mid[1]).toBeLessThan(90);

  // Рух.
  let bb = await m.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down(); await page.mouse.move(bb.x + bb.width / 2 + 150, bb.y + bb.height / 2 + 60, { steps: 5 }); await page.mouse.up();
  const bb2 = await m.boundingBox();
  expect(bb2.x - bb.x).toBeGreaterThan(120);
  // Масштаб за кут зберігає пропорції.
  const ratio = bb2.width / bb2.height, rz = await page.locator('#media .media.sel .mrz').boundingBox();
  await page.mouse.move(rz.x + rz.width / 2, rz.y + rz.height / 2);
  await page.mouse.down(); await page.mouse.move(rz.x + 160, rz.y + 20, { steps: 5 }); await page.mouse.up();
  bb = await m.boundingBox();
  expect(bb.width).toBeGreaterThan(bb2.width + 100);
  expect(Math.abs(bb.width / bb.height - ratio)).toBeLessThan(0.03);

  // Вирізаний PNG: контур повторює форму, кути лишаються прозорими.
  await addImage(page, await png(page, { w: 300, h: 300, cut: true }));
  await expect(m).toHaveCount(2);
  const id2 = await page.locator('#media .media.sel').getAttribute('data-id');
  await expect(page.locator(`#media .media[data-id="${id2}"]`)).not.toHaveClass(/loading/);
  expect((await pixel(page, id2, 4, 4))[3]).toBe(0);
  const ring = await pixel(page, id2, 161 + 100 + 6, 161);
  expect(Math.min(...ring)).toBeGreaterThan(248); // білий непрозорий (WebP стискає з втратами)

  // Видалення з панелі й скасування.
  await page.click('#mbar [data-a=del]');
  await expect(m).toHaveCount(1);
  await page.keyboard.press('Control+KeyZ');
  await expect(m).toHaveCount(2);

  // Після перезавантаження картинки беруться з кешу пристрою.
  await page.reload();
  await expect(m).toHaveCount(2);
  await expect(page.locator('#media .media.loading, #media .media.missing')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('стрілки як у Figma: протягнути до картинки, вигнути, прибрати згин, перепривʼязати', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Стрілки');
  await makeCard(page, 200, 200, 'Звідси', 240, 160);
  await makeCard(page, 200, 480, 'Запасна', 240, 120);
  await addImage(page, await png(page));
  const img = page.locator('#media .media');
  await expect(img).not.toHaveClass(/loading/);
  // Відсунути картинку праворуч.
  let bb = await img.boundingBox();
  await page.mouse.move(bb.x + 40, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + 40 + 900 - bb.x, bb.y + 40 + 200 - bb.y, { steps: 6 }); await page.mouse.up();

  // Наводимо на картку → з'являються точки; тягнемо від правої до картинки.
  const card = page.locator('.card', { hasText: 'Звідси' });
  const cb = await card.boundingBox();
  await page.mouse.click(1240, 700); // зняти виділення
  await page.mouse.move(cb.x + 60, cb.y + 60);
  await expect(page.locator('#links .cd')).toHaveCount(4);
  const dots = await page.locator('#links .cd').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
  const right = dots.sort((a, b) => b[0] - a[0])[0];
  bb = await img.boundingBox();
  await page.mouse.move(right[0], right[1]);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 8 });
  await expect(page.locator('#links path.tmp')).toBeVisible();
  await expect(img).toHaveClass(/lk-tgt/);
  await page.mouse.up();
  await expect(page.locator('#links path.l')).toHaveCount(1);
  await expect(page.locator('#links path.l.sel')).toHaveCount(1); // нова стрілка одразу виділена

  // Тягнемо за саму лінію — з'являється згин.
  const d0 = await page.locator('#links path.l').getAttribute('d');
  const mp = await page.locator('#links .mp').first().boundingBox();
  await page.mouse.move(mp.x + mp.width / 2, mp.y + mp.height / 2);
  await page.mouse.down(); await page.mouse.move(mp.x + 20, mp.y + 220, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('#links .wp')).toHaveCount(1);
  const d1 = await page.locator('#links path.l').getAttribute('d');
  expect(d1).not.toBe(d0);
  expect(d1).toContain('Q'); // заокруглений кут
  const pts = () => page.evaluate(() => JSON.parse(localStorage.getItem('eskiz:v2:guest')).boards.find((b) => b.name === 'Стрілки').x.links?.[0]?.pts ?? null);
  await page.waitForTimeout(400);
  expect((await pts()) || []).toHaveLength(1);

  // Ще один згин через середню точку, потім подвійне клацання прибирає згин.
  const mp2 = await page.locator('#links .mp').last().boundingBox();
  await page.mouse.move(mp2.x + mp2.width / 2, mp2.y + mp2.height / 2);
  await page.mouse.down(); await page.mouse.move(mp2.x + 60, mp2.y + 80, { steps: 4 }); await page.mouse.up();
  await expect(page.locator('#links .wp')).toHaveCount(2);
  const wp = await page.locator('#links .wp').first().boundingBox();
  await page.mouse.dblclick(wp.x + wp.width / 2, wp.y + wp.height / 2);
  await expect(page.locator('#links .wp')).toHaveCount(1);
  // «Випрямити».
  await page.click('#lbar [data-a=straight]');
  await expect(page.locator('#links .wp')).toHaveCount(0);
  await page.keyboard.press('Control+KeyZ');
  await expect(page.locator('#links .wp')).toHaveCount(1);

  // Перепривʼязати кінець стрілки до іншої картки.
  const eps = await page.locator('#links .ep').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: e.dataset.w, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
  const eb = eps.find((e) => e.w === 'b'), spare = await page.locator('.card', { hasText: 'Запасна' }).boundingBox();
  await page.mouse.move(eb.x, eb.y); await page.mouse.down();
  await page.mouse.move(spare.x + 100, spare.y + 60, { steps: 8 });
  await page.mouse.up();
  // Стрілка тепер веде до «Запасної»: її кінець біля картки.
  const eb2 = await page.locator('#links .ep[data-w=b]').boundingBox(), end = [eb2.x + eb2.width / 2, eb2.y + eb2.height / 2];
  expect(end[0]).toBeGreaterThan(spare.x - 4); expect(end[0]).toBeLessThan(spare.x + spare.width + 4);
  expect(end[1]).toBeGreaterThan(spare.y - 4); expect(end[1]).toBeLessThan(spare.y + spare.height + 4);

  // Видалення стрілки з панелі.
  await page.click('#lbar [data-a=del]');
  await expect(page.locator('#links path.l')).toHaveCount(0);
});

test('медіа синхронізуються між пристроями акаунта', async ({ browser, server }) => {
  server.addUser('media@x.ua');
  const pc = await device(browser, server), tab = await device(browser, server);
  await login(pc.page, 'media@x.ua');
  await newBoard(pc.page, 'Фото');
  await addImage(pc.page, await png(pc.page));
  await expect(pc.page.locator('#media .media')).not.toHaveClass(/loading/);
  await expect(pc.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });
  await expect.poll(() => server.media.size, { timeout: 8000 }).toBe(1);

  await login(tab.page, 'media@x.ua');
  await tab.page.click('#bbtn');
  await tab.page.locator('.bn', { hasText: 'Фото' }).click();
  await expect(tab.page.locator('#media .media')).toHaveCount(1);
  await expect(tab.page.locator('#media .media')).not.toHaveClass(/loading|missing/, { timeout: 8000 });
  expect(await tab.page.locator('#media img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(300);
  expect([...pc.errors, ...tab.errors]).toEqual([]);
  await pc.close(); await tab.close();
});

test('гостьові картинки завантажуються в акаунт після входу', async ({ browser, server }) => {
  server.addUser('guestmedia@x.ua');
  const dev = await device(browser, server), page = dev.page;
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await makeCard(page, 300, 300, 'Гостьова картка');
  await addImage(page, await png(page));
  await expect(page.locator('#media .media')).not.toHaveClass(/loading/);
  await login(page, 'guestmedia@x.ua');
  await page.click('#dlgf button.pri'); // перенести гостьові дошки
  await expect.poll(() => server.media.size, { timeout: 10000 }).toBe(1);
  const [path] = [...server.media.keys()];
  expect(path.startsWith([...server.users.values()][0].id + '/')).toBe(true);
  await dev.close();
});

test('поворот картинки: ручка, прилипання, Shift, +90°, скидання, масштаб повернутої', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Поворот');
  await addImage(page, await png(page));
  const m = page.locator('#media .media');
  await expect(m).not.toHaveClass(/loading/);
  await page.waitForTimeout(600); // анімація падіння
  const rot = () => page.evaluate(() => JSON.parse(localStorage.getItem('eskiz:v2:guest')).boards.find((b) => b.name === 'Поворот').x.media[0].r ?? 0);
  const center = async () => { const b = await m.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [cx, cy] = await center();
  const h = await page.locator('#media .media.sel .mrot').boundingBox();
  expect(h.y + h.height).toBeLessThan(cy); // ручка над картинкою

  // Тягнемо ручку на ~37° за годинниковою стрілкою: вільний кут.
  const R = cy - (h.y + h.height / 2), aim = (deg) => [cx + R * Math.sin((deg * Math.PI) / 180), cy - R * Math.cos((deg * Math.PI) / 180)];
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  for (const d of [10, 25, 37]) await page.mouse.move(...aim(d), { steps: 3 });
  await expect(page.locator('#mang')).toHaveText(/^3[5-9]°$/);
  await page.mouse.up();
  await expect(page.locator('#mang')).toHaveCount(0);
  await page.waitForTimeout(400);
  const r1 = await rot();
  expect(r1).toBeGreaterThan(33); expect(r1).toBeLessThan(41);
  expect(await m.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');

  // З Shift — кратне 15°; біля 90° — прилипає рівно до 90.
  let hb = await page.locator('#media .media.sel .mrot').boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
  await page.keyboard.down('Shift');
  for (const d of [45, 55, 62]) await page.mouse.move(...aim(d), { steps: 3 });
  await page.mouse.up(); await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  expect((await rot()) % 15).toBe(0);
  hb = await page.locator('#media .media.sel .mrot').boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down();
  for (const d of [70, 80, 88]) await page.mouse.move(...aim(d), { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(await rot()).toBe(90);

  // +90° з панелі; скасування повертає назад.
  await page.click('#mbar [data-a=rot]');
  await page.waitForTimeout(300);
  expect(await rot()).toBe(180);
  await page.keyboard.press('Control+KeyZ');
  await page.waitForTimeout(300);
  expect(await rot()).toBe(90);

  // Масштаб повернутої картинки: розмір росте, пропорції ті самі.
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('eskiz:v2:guest')).boards.find((b) => b.name === 'Поворот').x.media[0]);
  const rz = await page.locator('#media .media.sel .mrz').boundingBox();
  await page.mouse.move(rz.x + rz.width / 2, rz.y + rz.height / 2); await page.mouse.down();
  await page.mouse.move(rz.x - 60, rz.y + 120, { steps: 6 }); await page.mouse.up(); // при 90° «праворуч-вниз» картинки — це ліворуч-вниз на екрані
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('eskiz:v2:guest')).boards.find((b) => b.name === 'Поворот').x.media[0]);
  expect(after.w).toBeGreaterThan(before.w + 40);
  expect(Math.abs(after.w / after.h - before.w / before.h)).toBeLessThan(0.03);
  expect(after.r).toBe(90);

  // Подвійне клацання по ручці — скидає поворот.
  const hr = await page.locator('#media .media.sel .mrot').boundingBox();
  await page.mouse.dblclick(hr.x + hr.width / 2, hr.y + hr.height / 2);
  await page.waitForTimeout(400);
  expect(await rot()).toBe(0);
  expect(errors).toEqual([]);
});

/** Зображення як файл: «скриншот» (пласкі кольори й текст) або «фото» (шум і градієнти). */
async function img(page, kind, w = 900, h = 600) {
  const b64 = await page.evaluate(({ kind, w, h }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (kind === 'shot') {
      x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#1b6ef3'; x.fillRect(0, 0, w, 60);
      x.fillStyle = '#222'; x.font = '18px sans-serif';
      for (let i = 0; i < 20; i++) x.fillText('Рядок тексту на скриншоті номер ' + i, 30, 100 + i * 24);
    } else {
      const d = x.createImageData(w, h);
      let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < d.data.length; i += 4) {
        const p = i / 4, X = p % w, Y = (p / w) | 0;
        d.data[i] = (X / w) * 200 + rnd() * 55; d.data[i + 1] = (Y / h) * 180 + rnd() * 75; d.data[i + 2] = 120 + rnd() * 100; d.data[i + 3] = 255;
      }
      x.putImageData(d, 0, 0);
    }
    return c.toDataURL('image/png').split(',')[1];
  }, { kind, w, h });
  return { name: kind + '.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
/** Файли наліпок на пристрої: ім'я, розмір, формат (VP8L — WebP без втрат, VP8 — з втратами). */
const stored = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('eskiz-media', 1);
  r.onsuccess = () => {
    const out = [], st = r.result.transaction('blobs').objectStore('blobs'), cur = st.openCursor();
    cur.onsuccess = async () => {
      const c = cur.result;
      if (c) { out.push({ k: c.key, blob: c.value.blob }); c.continue(); return; }
      res(await Promise.all(out.map(async ({ k, blob }) => ({ k, size: blob.size, type: blob.type, fmt: blob.type === 'image/png' ? 'png' : ((h) => h.includes('VP8L') ? 'VP8L' : h.includes('VP8 ') ? 'VP8 ' : '?')(new TextDecoder('latin1').decode(await blob.slice(0, 4096).arrayBuffer())) }))));
    };
  };
}));

test('стиснення: скриншот без втрат, фото з втратами, те саме зображення двічі — один файл', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  const m = page.locator('#media .media');

  const shot = await img(page, 'shot');
  await addImage(page, shot);
  await expect(m).toHaveCount(1);
  let files = await stored(page);
  expect(files).toHaveLength(1);
  expect(['VP8L', 'png']).toContain(files[0].fmt); // без втрат
  expect(files[0].k).toMatch(/^h[0-9a-f]{32}\.(webp|png)$/);
  expect(files[0].size).toBeLessThan(shot.buffer.length);

  await addImage(page, await img(page, 'photo'));
  await expect(m).toHaveCount(2);
  files = await stored(page);
  expect(files).toHaveLength(2);
  expect(files.find((f) => f.k !== files[0].k && f.fmt === 'VP8 ')).toBeTruthy(); // фото — з втратами

  // Той самий скриншот ще раз: нова наліпка, але файл той самий.
  await addImage(page, shot);
  await expect(m).toHaveCount(3);
  expect(await stored(page)).toHaveLength(2);
  const srcs = await m.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src')));
  expect(new Set(srcs).size).toBe(2);
});

test('прибирання: картинка видаленої наліпки зникає зі сховища лише через 30 днів без посилань', async ({ browser, server }) => {
  const uid = server.addUser('gc@x.ua');
  const a = await device(browser, server);
  await login(a.page, 'gc@x.ua');
  await addImage(a.page, await img(a.page, 'shot', 300, 200));
  await addImage(a.page, await img(a.page, 'photo', 300, 200));
  await expect.poll(() => server.media.size).toBe(2);
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });
  // Видаляємо другу наліпку.
  await a.page.locator('#media .media').nth(1).click();
  await a.page.keyboard.press('Delete');
  await expect(a.page.locator('#media .media')).toHaveCount(1);
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });
  const run = async () => { await a.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('eskiz-gc-')).forEach((k) => localStorage.removeItem(k))); await a.page.reload(); await expect(a.page.locator('body')).not.toHaveClass(/booting/); await a.page.waitForTimeout(1500); };

  // Перший прохід: лише позначка на файл без посилань, обидва файли на місці.
  await run();
  const marks = [...(server.orph.get(uid) || new Map()).keys()];
  expect(marks).toHaveLength(1);
  const gone = uid + '/' + marks[0];
  expect(server.media.has(gone)).toBe(true);
  expect(server.media.size).toBe(2);

  // «Минуло 30 днів»: позначка й файл старі — файл видаляється, живий лишається.
  const DAY = 864e5;
  server.orph.get(uid).set(gone.slice(uid.length + 1), Date.now() - 31 * DAY);
  for (const p of server.media.keys()) server.mediaAt.set(p, Date.now() - 40 * DAY);
  await run();
  expect(server.media.has(gone)).toBe(false);
  expect(server.media.size).toBe(1);
  await expect(a.page.locator('#media .media')).toHaveCount(1);
  await expect(a.page.locator('#media .media')).not.toHaveClass(/missing/);
  expect(a.errors).toEqual([]);
  await a.close();
});
