import { test, expect, isBeta } from './fixtures.js';

test('лендінг: зміст, посилання, живі картки, без помилок', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  // Плавна прокрутка сторінки збиває координати миші в тесті — вимикаємо лише тут.
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await expect(page.locator('h1')).toContainText('на одному полотні');
  await expect(page.locator('a[href="/app/#signup"]').first()).toBeVisible();
  await expect(page.locator('#faq details')).toHaveCount(7);
  await expect(page.locator('#story .frag')).toHaveCount(6);
  const card = page.locator('.dcard').first();
  await card.scrollIntoViewIfNeeded();
  const before = await card.boundingBox();
  await page.mouse.move(before.x + 60, before.y + 20);
  await page.mouse.down();
  await page.mouse.move(before.x + 160, before.y + 70, { steps: 5 });
  await page.mouse.up();
  const after = await card.boundingBox();
  expect(after.x - before.x).toBeGreaterThan(60);
  // Жива дошка: маркер малює, гумка стирає, інструмент «Картка» додає картку.
  const inkCount = () => page.locator('#scene .ink path').count();
  const n0 = await inkCount();
  // Стабільні координати: шрифти завантажені, прокрутка без «якоря» й без плавності.
  await page.addStyleTag({ content: 'html{overflow-anchor:none}' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getElementById('scenewrap').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(300);
  await page.click('.dbar [data-tool=marker]');
  const r = await page.locator('#scene').boundingBox();
  const y0 = r.y + r.height * 0.55;
  await page.mouse.move(r.x + 300, y0); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(r.x + 300 + i * 20, y0 - i * 3);
  await page.mouse.up();
  expect(await inkCount()).toBe(n0 + 1);
  await page.click('.dbar [data-tool=eraser]');
  // Точка посередині намальованої лінії — у координатах екрана саме зараз.
  const [mx, my] = await page.evaluate(() => {
    const path = [...document.querySelectorAll('#scene .ink path')].pop();
    const pt = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(path.getScreenCTM());
    return [pt.x, pt.y];
  });
  await page.mouse.click(mx, my);
  await expect.poll(inkCount).toBe(n0);
  const cards0 = await page.locator('#scene .dcard').count();
  await page.click('.dbar [data-tool=card]');
  const r2 = await page.locator('#scene').boundingBox(); // клік по панелі міг прокрутити сторінку
  await page.mouse.click(r2.x + r2.width * 0.6, r2.y + r2.height * 0.9);
  await expect(page.locator('#scene .dcard')).toHaveCount(cards0 + 1);
  await expect(page.locator('#scenewrap')).toHaveAttribute('data-tool', 'select');
  // Перемикач сценаріїв демо-дошки.
  await page.locator('.chip[data-scene=trip]').click();
  await expect(page.locator('.chip[data-scene=trip]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#scene .dcard').first()).toContainText('Карпати');
  await expect(page.locator('#scenename')).toHaveText('Поїздка');
  // Вкладки з фічами: клік і стрілки, справжні скриншоти завантажуються.
  await page.locator('#tab-marker').click();
  await expect(page.locator('#panel-marker')).toBeVisible();
  await expect(page.locator('#panel-plan')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tab-images')).toBeFocused();
  await expect(page.locator('#panel-images')).toBeVisible();
  const img = page.locator('#panel-images img.shot-light');
  await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBe(2160);
  await page.locator('#faq summary').first().click();
  await expect(page.locator('#faq details').first()).toHaveAttribute('open', '');
  expect(errors).toEqual([]);
});

test('лендінг на телефоні не має горизонтальної прокрутки', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(w).toBeLessThanOrEqual(360);
});

test('документи, 404, SEO-файли', async ({ page, request }) => {
  await page.goto('/uk/privacy/');
  await expect(page.locator('h1')).toHaveText('Політика конфіденційності');
  await page.goto('/uk/terms/');
  await expect(page.locator('h1')).toHaveText('Умови користування');
  await page.goto('/privacy/');
  await expect(page.locator('h1')).toHaveText('Privacy Policy');
  await page.goto('/terms/');
  await expect(page.locator('h1')).toHaveText('Terms of Use');
  const robots = await (await request.get('/robots.txt')).text();
  // До релізу (без VITE_INDEXING=on) і на беті сайт закритий від пошуковиків.
  const indexable = !isBeta() && process.env.VITE_INDEXING === 'on';
  if (indexable) expect(robots).toContain('Sitemap:');
  else {
    expect(robots).toContain('Disallow: /\n');
    await page.goto('/');
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  }
  const sm = await (await request.get('/sitemap.xml')).text();
  expect(sm).toContain('/privacy/');
  expect(sm).toContain('/uk/terms/');
  expect((await request.get('/og.png')).ok()).toBeTruthy();
  expect((await request.get('/manifest.webmanifest')).ok()).toBeTruthy();
  await page.goto('/404.html');
  await expect(page.locator('h1')).toHaveText('Page not found');
});
