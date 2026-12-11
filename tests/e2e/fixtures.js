// Спільний мок-сервер для e2e: кілька браузерних контекстів = кілька пристроїв одного користувача.
import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export function createMockServer() {
  const users = new Map(); // email -> {id, password, confirmed}
  const boards = new Map(); // uid -> Map
  const settings = new Map();
  const events = [];
  const media = new Map(); // path -> data URL
  const mediaAt = new Map(), orph = new Map(); // час завантаження файлу; позначки «без посилань»
  let seq = 0;
  const ub = (uid) => boards.get(uid) || (boards.set(uid, new Map()), boards.get(uid));
  const need = (a) => { if (!a.uid) throw new Error('not authenticated'); };
  const ops = {
    signUp({ email, password }) {
      if (users.has(email)) throw new Error('User already registered');
      users.set(email, { id: 'u' + users.size + Math.random().toString(36).slice(2, 6), password, confirmed: false });
      return { confirmed: false };
    },
    signIn({ email, password }) {
      const u = users.get(email);
      if (!u || u.password !== password) throw new Error('Invalid login credentials');
      if (!u.confirmed) throw new Error('Email not confirmed');
      return { id: u.id, email };
    },
    magicLink() { return true; },
    resetPassword() { return true; },
    updatePassword(a) { need(a); for (const u of users.values()) if (u.id === a.uid) u.password = a.password; return true; },
    deleteAccount(a) { need(a); for (const [e, u] of users) if (u.id === a.uid) users.delete(e); boards.delete(a.uid); settings.delete(a.uid); return true; },
    listBoards(a) { need(a); return [...ub(a.uid).values()].sort((x, y) => x.position - y.position); },
    getBoard(a) { need(a); return ub(a.uid).get(a.id) || null; },
    saveBoard(a) {
      need(a);
      const m = ub(a.uid), cur = m.get(a.b.id);
      if (cur && cur.ts > a.b.ts) return false;
      // Як тригер boards_limit у базі: нова активна дошка понад ліміт — помилка.
      if (!a.b.deleted && !(cur && !cur.deleted) && [...m.values()].filter((r) => !r.deleted && r.id !== a.b.id).length >= 5) throw new Error('board_limit: 5 boards max');
      // deletedAt — як колонка deleted_at у базі: коли дошку вперше видалили.
      const deletedAt = a.b.deleted ? (cur && cur.deleted && cur.deletedAt) || Date.now() : null;
      const row = { id: a.b.id, name: a.b.name, position: a.b.position, data: a.b.data, deleted: !!a.b.deleted, ts: a.b.ts, deletedAt };
      m.set(row.id, row);
      events.push({ seq: ++seq, uid: a.uid, kind: 'board', row });
      return true;
    },
    getSettings(a) { need(a); return settings.get(a.uid) || null; },
    saveSettings(a) {
      need(a);
      const cur = settings.get(a.uid);
      if (cur && cur.ts > a.s.ts) return false;
      settings.set(a.uid, a.s);
      events.push({ seq: ++seq, uid: a.uid, kind: 'settings', row: a.s });
      return true;
    },
    mediaPut(a) { need(a); if (!a.path.startsWith(a.uid + '/')) throw new Error('row-level security'); if (!media.has(a.path)) { media.set(a.path, a.u); mediaAt.set(a.path, Date.now()); } return true; },
    mediaList(a) { need(a); return [...media.keys()].filter((p) => p.startsWith(a.uid + '/')).map((p) => ({ name: p.slice(a.uid.length + 1), created: mediaAt.get(p) || 0 })); },
    mediaRemove(a) { need(a); for (const p of a.paths) if (p.startsWith(a.uid + '/')) { media.delete(p); mediaAt.delete(p); } return true; },
    orphans(a) { need(a); return [...(orph.get(a.uid) || new Map())]; },
    markOrphans(a) { need(a); const m = orph.get(a.uid) || new Map(); for (const x of a.list) m.set(x.path, x.since); orph.set(a.uid, m); return true; },
    unmarkOrphans(a) { need(a); const m = orph.get(a.uid); if (m) for (const p of a.paths) m.delete(p); return true; },
    mediaGet(a) { need(a); if (!a.path.startsWith(a.uid + '/')) throw new Error('row-level security'); return media.get(a.path) || null; },
    events(a) { return events.filter((e) => e.uid === a.uid && e.seq > a.since); },
  };
  return {
    users, boards, settings, media, mediaAt, orph,
    confirm(email) { users.get(email).confirmed = true; },
    addUser(email, password = 'password123') { ops.signUp({ email, password }); users.get(email).confirmed = true; return users.get(email).id; },
    handle(op, json) {
      try { return JSON.stringify({ ok: ops[op](JSON.parse(json)) }); } catch (e) { return JSON.stringify({ error: e.message }); }
    },
  };
}

export async function device(browser, server, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, acceptDownloads: true, ...(opts.locale ? { locale: opts.locale } : {}), ...(opts.colorScheme ? { colorScheme: opts.colorScheme } : {}) });
  const state = { offline: false };
  await ctx.exposeFunction('__mockcall', (op, a) => server.handle(op, a));
  await ctx.exposeFunction('__mockoff', () => state.offline);
  await ctx.addInitScript(() => { window.__mock = { call: (o, a) => window.__mockcall(o, a), offline: () => window.__mockoff() }; });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return {
    ctx, page, errors,
    setOffline: async (v) => { state.offline = v; await page.evaluate((x) => window.dispatchEvent(new Event(x ? 'offline' : 'online')), v); },
    close: () => ctx.close(),
  };
}

export async function login(page, email, password = 'password123') {
  await page.goto('/app/#signin');
  await page.fill('#aemail', email);
  await page.fill('#apass', password);
  await page.click('#aform button[type=submit]');
  await expect(page.locator('#auth')).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/booting/);
}

/** Нова дошка з назвою. Працює і в проді, і в беті (де спершу пропонується шаблон). */
export async function newBoard(page, name) {
  await page.click('#bbtn');
  await page.click('[data-act=new]');
  const empty = page.locator('#dlgf button:has-text("Порожня")');
  if (await empty.isVisible().catch(() => false)) await empty.click();
  await page.locator('#bmenu input').waitFor();
  if (name) await page.fill('#bmenu input', name);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
}

export const isBeta = () => { try { return /VITE_CHANNEL=beta/.test(readFileSync('.env.e2e', 'utf8')); } catch { return false; } };

/** Створити картку інструментом «Картка» і вписати текст. */
export async function makeCard(page, x, y, text, w = 240, h = 160) {
  await page.keyboard.press('Digit1');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + w, y + h, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.type(text);
  await page.mouse.click(1200, 120);
}

export const test = base.extend({ server: async ({}, use) => use(createMockServer()) });
export { expect };
