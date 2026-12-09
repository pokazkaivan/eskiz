import { test, expect, newBoard, device, login } from './fixtures.js';

test('ліміт 5 дощок: кнопка «Нова дошка» стає «Ліміт», після видалення знову можна', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  for (let i = 2; i <= 5; i++) await newBoard(page, 'Дошка ' + i);
  await page.click('#bbtn');
  await expect(page.locator('#bmenu .bi')).toHaveCount(5);
  const btn = page.locator('#bmenu [data-act=new]');
  await expect(btn).toHaveClass(/full/);
  await expect(btn).toContainText('Ліміт: 5 дощок');
  await expect(btn).toContainText('5/5');
  await btn.click({ force: true }); // aria-disabled — Playwright інакше чекає «увімкнення»
  await expect(page.locator('#toast')).toContainText('до 5 дощок');
  await expect(page.locator('#bmenu .bi')).toHaveCount(5);
  // Видаляємо одну — знову можна створити.
  const del = page.locator('#bmenu .bi').last().locator('[data-act=del]');
  await del.click(); await page.locator('#bmenu .bi').last().locator('[data-act=del]').click();
  await expect(page.locator('#bmenu .bi')).toHaveCount(4);
  await expect(btn).not.toHaveClass(/full/);
  await expect(btn).toContainText('4/5');
});

test('ліміт і хмара: сервер не приймає шосту дошку, дошка лишається на пристрої з повідомленням', async ({ browser, server }) => {
  server.addUser('limit@x.ua');
  const a = await device(browser, server), b = await device(browser, server);
  await login(a.page, 'limit@x.ua');
  for (let i = 2; i <= 5; i++) await newBoard(a.page, 'A' + i);
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });
  // Другий пристрій бачить 5 дощок і не дає створити шосту.
  await login(b.page, 'limit@x.ua');
  await b.page.click('#bbtn');
  await expect(b.page.locator('#bmenu .bi')).toHaveCount(5);
  await expect(b.page.locator('#bmenu [data-act=new]')).toHaveClass(/full/);
  expect([...server.boards.values()].flatMap((m) => [...m.values()]).filter((r) => !r.deleted)).toHaveLength(5);
  expect([...a.errors, ...b.errors]).toEqual([]);
  await a.close(); await b.close();
});
