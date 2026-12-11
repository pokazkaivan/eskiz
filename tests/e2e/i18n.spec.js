import { test, expect, device, login } from './fixtures.js';

// Мова й тема: англійська за замовчуванням, українська для українських браузерів, вибір запам'ятовується.

test('англомовний браузер: англійський лендінг, документи й застосунок', async ({ browser, server }) => {
  const d = await device(browser, server, { locale: 'en-US' });
  const p = d.page;
  await p.goto('/');
  await expect(p).toHaveURL(/\/$/);
  await expect(p.locator('html')).toHaveAttribute('lang', 'en');
  await expect(p.locator('h1')).toContainText('one canvas');
  await expect(p.locator('link[hreflang=uk]')).toHaveAttribute('href', /\/uk\/$/);
  await p.goto('/app/#guest');
  await expect(p.locator('body')).not.toHaveClass(/booting/);
  await expect(p.locator('#bname')).toHaveText('My plans');
  await expect(p.locator('#undo')).toHaveAttribute('aria-label', 'Undo');
  await expect(p.locator('.card h1').first()).toHaveText('Hello!');
  await p.goto('/app/#signup');
  await expect(p.locator('#auth h1')).toHaveText('Create your account');
  await expect(p.locator('#auth .legal a').first()).toHaveAttribute('href', '/terms/');
  expect(d.errors).toEqual([]);
  await d.close();
});

test('український браузер: перенаправлення на /uk/, а вибір EN запам’ятовується', async ({ browser, server }) => {
  const d = await device(browser, server, { locale: 'uk-UA' });
  const p = d.page;
  await p.goto('/');
  await expect(p).toHaveURL(/\/uk\/$/);
  await expect(p.locator('h1')).toContainText('на одному полотні');
  await p.click('.nav-tools a[data-lang=en]');
  await expect(p).toHaveURL(/\/$/);
  await expect(p.locator('h1')).toContainText('one canvas');
  await p.goto('/');
  await expect(p).toHaveURL(/\/$/); // більше не перенаправляє
  await p.goto('/app/#guest');
  await expect(p.locator('body')).not.toHaveClass(/booting/);
  await expect(p.locator('#undo')).toHaveAttribute('aria-label', 'Undo');
  await d.close();
});

test('лендінг завжди світлий, тема на інших сторінках застосовується й зберігається', async ({ browser, server }) => {
  const d = await device(browser, server, { locale: 'en-US', colorScheme: 'dark' });
  const p = d.page;
  // Лендінг: перемикача немає, і навіть у темній системі він світлий.
  await p.goto('/');
  await expect(p.locator('.nav-tools [data-theme]')).toHaveCount(0);
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'light');
  const light = () => p.evaluate(() => ({ scheme: getComputedStyle(document.documentElement).colorScheme, bg: getComputedStyle(document.body).backgroundColor }));
  expect(await light()).toEqual({ scheme: 'light', bg: expect.not.stringMatching(/18, 18, 20/) });
  await expect(p.locator('img.shot-dark')).toHaveCount(0);
  // Документи: тема як і була — вибір темної діє й переходить у застосунок.
  await p.goto('/privacy/');
  await p.click('.nav-tools [data-theme=dark]');
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await p.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(18, 18, 20)');
  await p.goto('/app/#guest');
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(p.locator('#undo')).toHaveAttribute('aria-label', 'Undo');
  // Збережена темна тема не впливає на лендінг.
  await p.goto('/uk/');
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await light()).toEqual({ scheme: 'light', bg: expect.not.stringMatching(/18, 18, 20/) });
  await d.close();
});

test('меню акаунта: тема й мова, тема синхронізується між пристроями', async ({ browser, server }) => {
  const a = await device(browser, server, { locale: 'en-US' });
  // Реєстрація через мок: підтверджуємо пошту напряму.
  await a.page.goto('/app/#signup');
  await a.page.fill('#aemail', 'lang@test.dev');
  await a.page.fill('#apass', 'password123');
  await a.page.click('#aform button[type=submit]');
  await expect(a.page.locator('#auth h1')).toHaveText('Check your email');
  server.confirm('lang@test.dev');
  await login(a.page, 'lang@test.dev');

  await a.page.click('#abtn');
  await a.page.click('#amenu [data-theme=light]');
  await expect(a.page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(a.page.locator('#amenu [data-theme=light]')).toHaveAttribute('aria-checked', 'true');
  await expect(a.page.locator('#sync')).toHaveAttribute('data-s', 'synced', { timeout: 8000 });

  // Другий пристрій отримує тему з акаунта.
  const b = await device(browser, server, { locale: 'en-US' });
  await login(b.page, 'lang@test.dev');
  await expect(b.page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Перемикання мови перезавантажує застосунок українською (меню ще відкрите).
  await a.page.click('#amenu [data-lang=uk]');
  await expect(a.page.locator('#undo')).toHaveAttribute('aria-label', 'Скасувати');
  await a.page.click('#abtn');
  await expect(a.page.locator('#amenu [data-a=logout]')).toHaveText('Вийти');
  expect(a.errors).toEqual([]);
  await a.close(); await b.close();
});
