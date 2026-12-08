import { test, expect, device, login } from './fixtures.js';

test('реєстрація → підтвердження пошти → вхід → вихід', async ({ browser, server }) => {
  const d = await device(browser, server);
  const { page } = d;
  await page.goto('/app/#signup');
  await expect(page.locator('.tabs button.on')).toHaveText('Реєстрація');
  await page.fill('#aemail', 'Ivan@Example.com');
  await page.fill('#apass', 'short');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#aerr')).toContainText('щонайменше 8');
  await page.fill('#apass', 'password123');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#aview h1')).toHaveText('Перевірте пошту');
  await expect(page.locator('.ok')).toContainText('ivan@example.com');

  // Вхід до підтвердження пошти — зрозуміла помилка.
  await page.click('[data-go=signin]');
  await page.fill('#apass', 'password123');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#aerr')).toContainText('Пошту ще не підтверджено');

  server.confirm('ivan@example.com');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#auth')).toBeHidden();
  await expect(page.locator('.card')).not.toHaveCount(0); // демо для нового акаунта
  await expect(page.locator('#ava')).toHaveText('i');

  // Неправильний пароль.
  await page.click('#abtn');
  await page.click('[data-a=logout]');
  await expect(page.locator('#auth')).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(0); // дошки попереднього користувача прибрано зі сторінки
  await page.fill('#aemail', 'ivan@example.com');
  await page.fill('#apass', 'wrongpass1');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#aerr')).toHaveText('Неправильна пошта або пароль.');
  expect(d.errors).toEqual([]);
  await d.close();
});

test('вхід за посиланням і відновлення пароля показують підтвердження', async ({ browser, server }) => {
  const { page } = await device(browser, server);
  await page.goto('/app/');
  await page.click('[data-go=magic]');
  await page.fill('#aemail', 'a@b.ua');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('.ok')).toContainText('Посилання для входу надіслано');
  await page.click('[data-go=signin]');
  await page.click('[data-go=forgot]');
  await page.fill('#aemail', 'nope');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#aerr')).toContainText('коректну адресу');
  await page.fill('#aemail', 'a@b.ua');
  await page.click('#aform button[type=submit]');
  await expect(page.locator('.ok')).toContainText('посилання для нового пароля');
});

test('зміна пароля і видалення акаунта', async ({ browser, server }) => {
  server.addUser('del@x.ua');
  const d = await device(browser, server);
  const { page } = d;
  await login(page, 'del@x.ua');
  await page.click('#abtn');
  await page.click('[data-a=pass]');
  await page.fill('#np1', 'newpassword1');
  await page.fill('#np2', 'newpassword2');
  await page.click('#dlgf .btn.pri');
  await expect(page.locator('#nperr')).toHaveText('Паролі не збігаються.');
  await page.fill('#np2', 'newpassword1');
  await page.click('#dlgf .btn.pri');
  await expect(page.locator('#toast')).toHaveText('Пароль змінено');
  expect(server.users.get('del@x.ua').password).toBe('newpassword1');

  await page.click('#abtn');
  await page.click('[data-a=delete]');
  await page.click('#dlgf .btn.bad');
  await expect(page.locator('#delerr')).toBeVisible();
  await page.fill('#delc', 'видалити');
  await page.click('#dlgf .btn.bad');
  await expect(page.locator('#auth .ok')).toContainText('Акаунт і всі дошки видалено');
  expect(server.users.has('del@x.ua')).toBe(false);
  await d.close();
});
