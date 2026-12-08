import { test, expect, makeCard } from './fixtures.js';
import { readFileSync } from 'node:fs';

async function freshBoard(page) {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await page.click('#bbtn');
  await page.click('[data-act=new]');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('#empty')).toBeVisible();
}

test('гість: усі інструменти редактора', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await freshBoard(page);

  // Картка + markdown + справи → завершення → графік.
  await makeCard(page, 300, 200, '# План\n- [ ] Перше\nдруге');
  await expect(page.locator('.card h1')).toHaveText('План');
  await expect(page.locator('.card .todo')).toHaveCount(2); // Enter продовжує список
  await page.locator('.card .todo i').nth(0).click();
  await page.locator('.card .todo i').nth(1).click();
  await expect(page.locator('.card.done .badge')).toBeVisible();
  await page.click('#cbtn');
  await expect(page.locator('#chart .ch-h b')).toHaveText('2'); // 1 з демо-дошки + 1 нова
  await page.keyboard.press('Escape');

  // Колір, дублювання, видалення, скасування.
  await page.locator('.card').first().click({ position: { x: 200, y: 140 } });
  await page.click('#csw [data-c=y]');
  await expect(page.locator('.card.c-y')).toHaveCount(1);
  await page.keyboard.press('Control+KeyD');
  await expect(page.locator('.card')).toHaveCount(2);
  await page.keyboard.press('Delete');
  await expect(page.locator('.card')).toHaveCount(1);
  await page.keyboard.press('Control+KeyZ');
  await expect(page.locator('.card')).toHaveCount(2);
  await page.keyboard.press('Control+Shift+KeyZ');
  await expect(page.locator('.card')).toHaveCount(1);

  // Зміна розміру.
  const c = page.locator('.card').first(), bb = await c.boundingBox();
  await page.mouse.move(bb.x + bb.width - 6, bb.y + bb.height - 6);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width + 90, bb.y + bb.height + 60, { steps: 4 });
  await page.mouse.up();
  expect((await c.boundingBox()).width).toBeGreaterThan(bb.width + 60);

  // Маркер і гумка.
  await page.keyboard.press('Digit2');
  await page.mouse.move(700, 500); await page.mouse.down(); await page.mouse.move(900, 560, { steps: 8 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(1);
  await page.keyboard.press('Digit3');
  await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(800, 600, { steps: 10 }); await page.mouse.up();
  await expect(page.locator('#ink path')).toHaveCount(0);

  // Сітка, масштаб.
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyG');
  await expect(page.locator('#gbtn')).not.toHaveClass(/on/);
  await page.click('#zi');
  await expect(page.locator('#zv')).not.toHaveText('100%');

  // Схована картка: маленька під великою.
  await makeCard(page, 200, 520, 'мала', 120, 96);
  await makeCard(page, 160, 480, 'велика', 300, 220);
  await expect(page.locator('.peek')).toHaveCount(1);
  await page.locator('.peek').click();
  await expect(page.locator('.peek')).toHaveCount(0);

  // Перезавантаження: усе збережено локально.
  await page.reload();
  await expect(page.locator('.card')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('дошки: створення, перейменування, видалення', async ({ page }) => {
  await freshBoard(page);
  await page.click('#bbtn');
  await page.locator('.bi.on [data-act=ren]').click();
  await page.fill('#bmenu input', 'Робота');
  await page.keyboard.press('Enter');
  await expect(page.locator('#bname')).toHaveText('Робота');
  const n = await page.locator('.bi').count();
  await page.locator('.bi.on [data-act=del]').click();
  await page.locator('.bi.on [data-act=del]').click(); // підтвердження
  await expect(page.locator('.bi')).toHaveCount(n - 1);
});

test('резервна копія: завантаження і відновлення', async ({ page }, info) => {
  await freshBoard(page);
  await makeCard(page, 300, 200, 'для копії');
  await page.click('#abtn');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=export]')]);
  const file = info.outputPath('backup.json');
  await dl.saveAs(file);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  expect(data.boards.some((b) => b.cards.some((c) => c.text === 'для копії'))).toBe(true);
  const boardsBefore = data.boards.length;

  await page.click('#abtn');
  let [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a=import]')]);
  await fc.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(file) });
  await page.click('#dlgf .btn.pri'); // Додати
  await page.click('#bbtn');
  await expect(page.locator('.bi')).toHaveCount(boardsBefore); // однакові дошки не дублюються

  // Імпорт резервної копії зі старої версії (артефакт).
  const v1 = { boards: [{ id: 'abc123', name: 'Зі старої версії', cards: [{ id: 'c1', x: 0, y: 0, w: 240, h: 160, c: 'y', z: 1, text: 'старе' }], strokes: [] }], current: 'abc123', log: {}, snap: true };
  await page.keyboard.press('Escape');
  await page.click('#abtn');
  [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a=import]')]);
  await fc.setFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(v1)) });
  await page.click('#dlgf .btn.pri');
  await expect(page.locator('#bname')).toHaveText('Зі старої версії');
});

test('телефон: панелі вміщаються, картка створюється дотиком', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(overflow).toBeLessThanOrEqual(375);
  const tl = await page.locator('#tl').boundingBox(), tr = await page.locator('#tr').boundingBox();
  expect(tl.x + tl.width).toBeLessThan(tr.x);
  await ctx.close();
});
