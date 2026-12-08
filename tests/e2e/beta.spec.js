import { test, expect, makeCard } from './fixtures.js';
import { readFileSync } from 'node:fs';

async function guestBoard(page, name) {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await page.click('#bbtn');
  await page.click('[data-act=new]');
  await page.click('#dlgf button:has-text("Порожня")');
  await page.click('#bbtn');
  await page.locator('.bi.on [data-act=ren]').click();
  await page.fill('#bmenu input', name);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
}

test('бета: значок, шаблони, пошук, зв’язки, тема, PNG, панель фіч', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await guestBoard(page, 'Перша');
  await expect(page.locator('.bbadge')).toHaveText('Бета');

  // Шаблон.
  await page.click('#bbtn');
  await page.click('[data-act=new]');
  await page.click('#dlgf button:has-text("Ретро")');
  await expect(page.locator('#bname')).toHaveText('Ретро');
  await expect(page.locator('.card')).toHaveCount(3);

  // Пошук знаходить картку на іншій дошці й відкриває її.
  await page.click('#bbtn');
  await page.locator('.bn', { hasText: 'Перша' }).click();
  await makeCard(page, 300, 220, 'Купити фарбу для стін');
  await page.click('#bbtn');
  await page.locator('.bn', { hasText: 'Ретро' }).click();
  await page.keyboard.press('Control+KeyK');
  await page.fill('#sq', 'фарбу');
  await expect(page.locator('.sr')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('#bname')).toHaveText('Перша');
  await expect(page.locator('.card.sel')).toContainText('Купити фарбу');

  // Зв'язок між двома картками, переживає перезавантаження, видаляється.
  await makeCard(page, 700, 420, 'Друга картка');
  await page.keyboard.press('Digit4');
  await page.locator('.card', { hasText: 'Купити фарбу' }).click({ position: { x: 120, y: 120 } });
  await page.locator('.card', { hasText: 'Друга картка' }).click({ position: { x: 120, y: 120 } });
  await expect(page.locator('#links path.l')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#links path.l')).toHaveCount(1);
  const card = page.locator('.card', { hasText: 'Друга картка' }), bb = await card.boundingBox();
  const before = await page.locator('#links path.l').getAttribute('d');
  await page.mouse.move(bb.x + 100, bb.y + 60); await page.mouse.down(); await page.mouse.move(bb.x + 200, bb.y + 160, { steps: 4 }); await page.mouse.up();
  expect(await page.locator('#links path.l').getAttribute('d')).not.toBe(before); // стрілка рухається з карткою
  await page.locator('.card', { hasText: 'Друга картка' }).click({ position: { x: 100, y: 60 } });
  await page.keyboard.press('Delete');
  await expect(page.locator('#links path.l')).toHaveCount(0); // видалили картку — зник і зв'язок
  await page.keyboard.press('Control+KeyZ');
  await expect(page.locator('#links path.l')).toHaveCount(1);

  // Тема.
  await page.click('#themebtn');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.click('#themebtn');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // PNG.
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[title="Зберегти дошку як картинку (PNG)"]')]);
  const f = info.outputPath('board.png');
  await dl.saveAs(f);
  expect(readFileSync(f).subarray(1, 4).toString()).toBe('PNG');

  // Панель фіч: вимкнути пошук.
  await page.click('#betabtn');
  await page.locator('.bf input[data-id=search]').uncheck();
  await page.click('#dlgf .btn.pri');
  await page.waitForLoadState();
  await expect(page.locator('#searchbtn')).toHaveCount(0);
  await expect(page.locator('#links path.l')).toHaveCount(1);
  expect(errors).toEqual([]);
});
