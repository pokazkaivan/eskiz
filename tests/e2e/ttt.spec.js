import { test, expect, newBoard } from './fixtures.js';

/** Малює маркером ламану/криву через точки екрана. */
async function draw(page, pts) {
  await page.mouse.move(pts[0][0], pts[0][1]);
  await page.mouse.down();
  for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
}
const circle = (cx, cy, r, from = -1.2, sweep = 5.9) => Array.from({ length: 28 }, (_, i) => { const a = from + (sweep * i) / 27; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const X = async (page, cx, cy, r = 32) => { await draw(page, [[cx - r, cy - r], [cx + r, cy + r]]); await draw(page, [[cx + r, cy - r], [cx - r, cy + r]]); };

test('пасхалка: сітка + перший знак → гра з рахунком; почати знову; закінчити', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app/#guest');
  await expect(page.locator('body')).not.toHaveClass(/booting/);
  test.skip(!(await page.locator('#mediabtn').count()), 'лише на беті');
  await newBoard(page, 'Гра');
  await page.keyboard.press('Digit2');
  // Сітка: клітинки ~110px; центр поля (640, 310).
  await draw(page, [[470, 255], [810, 257]]);
  await draw(page, [[475, 365], [805, 363]]);
  await draw(page, [[585, 145], [586, 475]]);
  await draw(page, [[695, 150], [694, 470]]);
  await expect(page.locator('#ttt')).toBeHidden(); // лише сітка — ще не гра

  await X(page, 530, 200);
  await expect(page.locator('#ttt')).toBeVisible();
  await expect(page.locator('#ttt .tt-st')).toContainText('◯');   // наступний хід — нулик
  await draw(page, circle(750, 200, 34));
  await expect(page.locator('#ttt .tt-st')).toContainText('✕');
  await X(page, 640, 310);
  await draw(page, circle(530, 420, 34, -1, 5.3));             // незамкнений нулик теж рахується
  await X(page, 750, 420);                                       // діагональ ✕
  await expect(page.locator('#ttt .tt-st')).toHaveClass(/win/);
  await expect(page.locator('#ttt .nx')).toHaveText('1');
  await expect(page.locator('#ttt .no')).toHaveText('0');
  await expect(page.locator('#tttwin path')).toHaveCount(1);
  // Панель — під полем.
  const pb = await page.locator('#ttt').boundingBox();
  expect(pb.y).toBeGreaterThan(470);
  expect(Math.abs(pb.x + pb.width / 2 - 640)).toBeLessThan(20);

  // Почати знову: знаки зникають, сітка й рахунок лишаються.
  const before = await page.locator('#ink path').count();
  await page.click('#ttt [data-a=again]');
  await expect(page.locator('#ink path')).toHaveCount(before - 8);
  await expect(page.locator('#tttwin path')).toHaveCount(0);
  await expect(page.locator('#ttt .nx')).toHaveText('1');
  // Новий раунд: нулики виграють по вертикалі.
  await draw(page, circle(530, 200, 34)); await X(page, 640, 200); await draw(page, circle(530, 310, 34)); await X(page, 750, 310); await draw(page, circle(530, 420, 34));
  await expect(page.locator('#ttt .no')).toHaveText('1');
  // Рахунок зберігається після перезавантаження.
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('#ttt')).toBeVisible();
  await expect(page.locator('#ttt .nx')).toHaveText('1');
  await expect(page.locator('#ttt .no')).toHaveText('1');
  // Закінчити гру: панель зникає, малюнок лишається, гра не вмикається знову на цій сітці.
  const n = await page.locator('#ink path').count();
  await page.click('#ttt [data-a=end]');
  await expect(page.locator('#ttt')).toBeHidden();
  await expect(page.locator('#ink path')).toHaveCount(n);
  await page.keyboard.press('Digit2');
  await X(page, 750, 200);
  await expect(page.locator('#ttt')).toBeHidden();
  expect(errors).toEqual([]);
});
