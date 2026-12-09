import { test, expect, makeCard, newBoard } from './fixtures.js';

const stroke = (page, i = 0) => page.evaluate((i) => JSON.parse(localStorage.getItem('eskiz:v2:guest')).boards.find((b) => b.name === 'Малюнок').strokes[i].pts, i);

test('Shift: рівна лінія за напрямом початку руху, після відпускання — вільна крива', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Малюнок');
  await page.keyboard.press('Digit2');

  // Горизонталь: рух трохи вгору-вниз, але лінія рівна.
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.keyboard.down('Shift');
  for (const [x, y] of [[320, 302], [360, 296], [420, 305], [500, 309]]) await page.mouse.move(x, y);
  // Відпускаємо Shift — далі вільна крива.
  await page.keyboard.up('Shift');
  for (const [x, y] of [[520, 340], [540, 380], [530, 420]]) await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const p = await stroke(page);
  const straight = p.slice(0, 2);
  expect(straight[0][1]).toBe(straight[1][1]);                // рівно по горизонталі
  expect(straight[1][0] - straight[0][0]).toBeGreaterThan(150);
  expect(p.length).toBeGreaterThan(4);                         // далі — вільні точки
  expect(new Set(p.slice(2).map((q) => q[1])).size).toBeGreaterThan(3);

  // Діагональ і вертикаль із Shift, затиснутим ще до натискання.
  await page.keyboard.down('Shift');
  await page.mouse.move(700, 200); await page.mouse.down();
  for (const [x, y] of [[712, 214], [760, 255], [830, 335]]) await page.mouse.move(x, y);
  await page.mouse.up();
  await page.mouse.move(900, 200); await page.mouse.down();
  for (const [x, y] of [[902, 215], [896, 300], [905, 420]]) await page.mouse.move(x, y);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  const d = await stroke(page, 1), v = await stroke(page, 2);
  expect(d).toHaveLength(2);
  expect(Math.abs((d[1][0] - d[0][0]) - (d[1][1] - d[0][1]))).toBeLessThan(0.5); // рівно 45°
  expect(v).toHaveLength(2);
  expect(v[1][0]).toBe(v[0][0]);                                // вертикаль
});

test('малюнок поверх карток, малювати можна по картках, гумка стирає лише намальоване', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Малюнок');
  await makeCard(page, 300, 250, 'Картка під малюнком', 300, 200);
  const card = page.locator('.card', { hasText: 'Картка під малюнком' });
  const cb = await card.boundingBox();
  // Картку піднімаємо на верх стопки — малюнок однаково має бути над нею.
  await card.click();
  await page.keyboard.press('Escape');

  await page.keyboard.press('Digit2');
  await page.click('#sws [data-c=o]');
  const y = cb.y + cb.height / 2;
  await page.mouse.move(cb.x - 60, y); await page.mouse.down();
  await page.mouse.move(cb.x + cb.width + 60, y, { steps: 20 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(1);
  // Що зверху в точці перетину: лінія маркера, а не картка.
  const top = await page.evaluate(([x, y]) => {
    const ink = document.querySelector('#ink'); ink.style.pointerEvents = 'auto'; ink.querySelectorAll('path').forEach((p) => (p.style.pointerEvents = 'stroke'));
    const el = document.elementFromPoint(x, y); ink.style.pointerEvents = ''; ink.querySelectorAll('path').forEach((p) => (p.style.pointerEvents = ''));
    return el.closest('#ink') ? 'ink' : el.closest('.card') ? 'card' : el.tagName;
  }, [cb.x + cb.width / 2, y]);
  expect(top).toBe('ink');
  const zs = await page.evaluate(() => [getComputedStyle(document.querySelector('#layer')).zIndex, getComputedStyle(document.querySelector('#ink')).zIndex].map(Number));
  expect(zs[1]).toBeGreaterThan(zs[0]);

  // Гумка над карткою стирає лінію, картка лишається.
  await page.keyboard.press('Digit3');
  await page.mouse.move(cb.x + cb.width / 2, y - 30); await page.mouse.down();
  await page.mouse.move(cb.x + cb.width / 2, y + 30, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(0);
  await expect(card).toHaveCount(1);
  // А в режимі виділення картка досі клікабельна крізь шар малюнка.
  await page.keyboard.press('Digit1');
  await page.locator('.card', { hasText: 'Картка під малюнком' }).click();
  await expect(page.locator('.card.sel')).toHaveCount(1);
});

test('бета: малюнок поверх картинок і стрілок, гумка їх не чіпає', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  test.skip(!(await page.locator('#mediabtn').count()), 'лише на беті');
  await newBoard(page, 'Малюнок');
  const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; c.getContext('2d').fillRect(0, 0, 400, 300); return c.toDataURL().split(',')[1]; });
  const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.click('#mediabtn')]);
  await ch.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  const m = page.locator('#media .media');
  await expect(m).not.toHaveClass(/loading/);
  const mb = await m.boundingBox();
  await page.keyboard.press('Digit2');
  await page.mouse.move(mb.x - 40, mb.y + mb.height / 2); await page.mouse.down();
  await page.mouse.move(mb.x + mb.width + 40, mb.y + mb.height / 2, { steps: 12 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(1);
  const z = await page.evaluate(() => ['#layer', '#links', '#ink'].map((s) => +getComputedStyle(document.querySelector(s)).zIndex));
  expect(z[2]).toBeGreaterThan(z[1]); expect(z[1]).toBeGreaterThan(z[0]);
  expect(await page.evaluate(() => document.querySelector('#media').parentElement.id)).toBe('layer');
  await page.keyboard.press('Digit3');
  await page.mouse.move(mb.x + mb.width / 2, mb.y + 20); await page.mouse.down();
  await page.mouse.move(mb.x + mb.width / 2, mb.y + mb.height - 20, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(0);
  await expect(m).toHaveCount(1);
});
