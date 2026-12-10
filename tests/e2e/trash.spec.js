import { test, expect, newBoard, makeCard, device, login } from './fixtures.js';

const delBoard = async (page, i) => {
  const row = () => page.locator('#bmenu .bi').nth(i);
  await row().locator('[data-act=del]').click();
  await row().locator('[data-act=del]').click();
};

test('кошик: видалена дошка відновлюється, «назавжди» — з підтвердженням; на ліміті відновити не можна', async ({ page }) => {
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  await newBoard(page, 'Важлива');
  await makeCard(page, 300, 300, 'Не загубити');
  await page.click('#bbtn');
  await expect(page.locator('#bmenu .btrash')).toHaveCount(0); // кошик з'являється, лише коли в ньому щось є
  await delBoard(page, 1);
  await expect(page.locator('#toast')).toHaveText('Дошку перенесено в кошик');
  await expect(page.locator('#bmenu .bi')).toHaveCount(1);
  await expect(page.locator('#bmenu .btrash')).toContainText('Кошик');
  await expect(page.locator('#bmenu .btrash .bcount')).toHaveText('1');

  await page.click('#bmenu .btrash');
  await expect(page.locator('#bmenu .thint')).toContainText('30 днів');
  const item = page.locator('#bmenu .bi.ti');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Важлива');
  await expect(item).toContainText('зникне');
  await item.locator('[data-act=restore]').click();
  await expect(page.locator('#toast')).toHaveText('Дошку відновлено');
  await expect(page.locator('#bname')).toHaveText('Важлива');
  await expect(page.locator('.card')).toContainText('Не загубити');

  // Видалити ще раз і стерти назавжди.
  await page.click('#bbtn');
  await delBoard(page, 1);
  await page.click('#bmenu .btrash');
  await page.locator('#bmenu .bi.ti [data-act=purge]').click();
  await expect(page.locator('#bmenu .bi.ti [data-act=purge]')).toHaveText('Назавжди?');
  await page.locator('#bmenu .bi.ti [data-act=purge]').click();
  await expect(page.locator('#bmenu .tempty')).toHaveText('Кошик порожній');
  await page.click('#bmenu .bback');
  await expect(page.locator('#bmenu .btrash')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Після перезавантаження кошик зберігається; на ліміті відновлення не дозволено.
  await newBoard(page, 'Б2'); await makeCard(page, 300, 300, 'x');
  await page.click('#bbtn'); await delBoard(page, 1); await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  for (let i = 2; i <= 5; i++) await newBoard(page, 'Д' + i);
  await page.click('#bbtn');
  await page.click('#bmenu .btrash');
  await page.locator('#bmenu .bi.ti [data-act=restore]').click();
  await expect(page.locator('#toast')).toContainText('до 5 дощок');
  await expect(page.locator('#bmenu .bi.ti')).toHaveCount(1);
});

test('кошик синхронізується: видалене на одному пристрої можна відновити на іншому', async ({ browser, server }) => {
  server.addUser('trash@x.ua');
  const a = await device(browser, server), b = await device(browser, server);
  await login(a.page, 'trash@x.ua');
  await newBoard(a.page, 'Спільна');
  await makeCard(a.page, 300, 300, 'Текст');
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });
  await login(b.page, 'trash@x.ua');
  await b.page.click('#bbtn');
  await expect(b.page.locator('#bmenu .bi')).toHaveCount(2);
  await b.page.keyboard.press('Escape');

  await a.page.click('#bbtn');
  await delBoard(a.page, 1);
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });

  await b.page.click('#bbtn');
  await expect(b.page.locator('#bmenu .bi')).toHaveCount(1);
  await b.page.click('#bmenu .btrash');
  await b.page.locator('#bmenu .bi.ti [data-act=restore]').click();
  await expect(b.page.locator('.card')).toContainText('Текст');
  await a.page.click('#bbtn'); await a.page.click('#bbtn');
  await expect(a.page.locator('#bmenu .bi')).toHaveCount(2, { timeout: 5000 });
  expect([...a.errors, ...b.errors]).toEqual([]);
  await a.close(); await b.close();
});
