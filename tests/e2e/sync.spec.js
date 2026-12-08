import { test, expect, device, login, makeCard } from './fixtures.js';

test('два пристрої: зміни приходять у реальному часі, офлайн-правки доходять після відновлення', async ({ browser, server }) => {
  server.addUser('sync@x.ua');
  const pc = await device(browser, server), tab = await device(browser, server, { viewport: { width: 1024, height: 768 } });
  await login(pc.page, 'sync@x.ua');
  // Нова дошка на ПК: перша правка відправляє в акаунт і її, і демо-дошку.
  await pc.page.click('#bbtn');
  await pc.page.click('[data-act=new]');
  await pc.page.fill('#bmenu input', 'Робоча');
  await pc.page.keyboard.press('Enter');
  await pc.page.keyboard.press('Escape');
  await makeCard(pc.page, 420, 300, 'З ПК', 200, 120);
  await expect(pc.page.locator('#sync')).toHaveAttribute('data-s', 'synced');

  await login(tab.page, 'sync@x.ua');
  await tab.page.click('#bbtn');
  await expect(tab.page.locator('.bn')).toHaveText(['Мої плани', 'Робоча']);
  await tab.page.locator('.bn', { hasText: 'Робоча' }).click();
  await expect(tab.page.locator('.card', { hasText: 'З ПК' })).toBeVisible();

  // Реальний час: ПК → планшет.
  await makeCard(pc.page, 700, 300, 'Ще одна', 200, 120);
  await expect(tab.page.locator('.card', { hasText: 'Ще одна' })).toBeVisible({ timeout: 5000 });

  // Планшет офлайн: правка чекає, потім доходить на ПК.
  await tab.setOffline(true);
  await makeCard(tab.page, 300, 520, 'Офлайн-нотатка', 200, 120);
  await expect(tab.page.locator('#sync')).toHaveAttribute('data-s', 'offline');
  await tab.page.waitForTimeout(1200);
  await expect(pc.page.locator('.card', { hasText: 'Офлайн-нотатка' })).toHaveCount(0);
  await tab.setOffline(false);
  await expect(pc.page.locator('.card', { hasText: 'Офлайн-нотатка' })).toBeVisible({ timeout: 8000 });

  // Нова дошка й видалення синхронізуються.
  await pc.page.click('#bbtn');
  await pc.page.click('[data-act=new]');
  await pc.page.fill('#bmenu input', 'Спільна');
  await pc.page.keyboard.press('Enter');
  await tab.page.click('#bbtn');
  await expect(tab.page.locator('.bn', { hasText: 'Спільна' })).toBeVisible({ timeout: 5000 });
  await pc.page.locator('.bi.on [data-act=del]').click();
  await pc.page.locator('.bi.on [data-act=del]').click();
  await expect(tab.page.locator('.bn', { hasText: 'Спільна' })).toHaveCount(0, { timeout: 5000 });

  // Перезавантаження: дошки підтягуються з акаунта.
  await tab.page.reload();
  await expect(tab.page.locator('.card', { hasText: 'Офлайн-нотатка' })).toBeVisible();
  expect([...pc.errors, ...tab.errors]).toEqual([]);
  await pc.close(); await tab.close();
});

test('гостьові дошки переносяться в акаунт після входу', async ({ browser, server }) => {
  server.addUser('guest@x.ua');
  const d = await device(browser, server);
  const { page } = d;
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await page.click('#bbtn');
  await page.click('[data-act=new]');
  await page.fill('#bmenu input', 'Гостьова');
  await page.keyboard.press('Enter');
  await makeCard(page, 400, 300, 'нотатка гостя');
  await page.click('#gbanner [data-a=in]');
  await page.fill('#aemail', 'guest@x.ua');
  await page.fill('#apass', 'password123');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#dlgt')).toHaveText('Перенести дошки в акаунт?');
  await page.click('#dlgf .btn.pri');
  await expect(page.locator('#bname')).toHaveText('Гостьова');
  await expect.poll(() => [...(server.boards.get(server.users.get('guest@x.ua').id) || new Map()).values()].map((b) => b.name)).toContain('Гостьова');
  await d.close();
});
