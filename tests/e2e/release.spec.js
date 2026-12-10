import { test, expect, makeCard } from './fixtures.js';
import { readFileSync } from 'node:fs';

test('прод: картинки й PNG є, бета-фіч (пошук, зв’язки, шаблони, панель) немає', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await expect(page.locator('#searchbtn')).toHaveCount(0);
  await expect(page.locator('#betabtn')).toHaveCount(0);
  await expect(page.locator('[data-tool=links]')).toHaveCount(0);
  await makeCard(page, 300, 300, 'Картка для PNG');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[title="Зберегти дошку як картинку (PNG)"]')]);
  const f = info.outputPath('board.png');
  await dl.saveAs(f);
  expect(readFileSync(f).subarray(1, 4).toString()).toBe('PNG');
  // «Нова дошка» одразу створює порожню, без діалогу шаблонів.
  await page.click('#bbtn');
  await page.click('#bmenu [data-act=new]');
  await expect(page.locator('#dlgf')).toBeHidden();
  expect(errors).toEqual([]);
});
