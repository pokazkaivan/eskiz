import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSync } from '../../src/app/sync.js';
import { normState, normTrash, putTrash, TRASH_DAYS, seedState } from '../../src/app/model.js';
import { createServer } from './fake-server.js';

const USER = { id: 'u1', email: 'a@x.ua' };
const DAY = 864e5;
const card = (id) => ({ id, x: 0, y: 0, w: 100, h: 80, text: id });
function device(server, state) {
  const d = { S: state };
  d.sync = createSync({ backend: server.backendFor(USER.id), getState: () => d.S, isBusy: () => false, onApplied: () => {}, onStatus: () => {}, persist: () => {} });
  /** Як deleteBoard у редакторі. */
  d.del = (id) => { const b = d.S.boards.find((x) => x.id === id); putTrash(d.S, b); d.S.boards = d.S.boards.filter((x) => x !== b); d.S.tomb[id] = Date.now(); d.sync.markDirty([id]); };
  return d;
}
const st = (boards) => { const s = normState({ boards, current: boards[0].id }); s.pristine = false; return s; };
const tick = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

describe('кошик', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T10:00:00Z')); });
  afterEach(() => vi.useRealTimers());

  it(`зберігає ${TRASH_DAYS} днів, порожні й прострочені відкидає`, () => {
    const now = Date.now(), b = { id: 'b1', name: 'Б', cards: [card('c1')] };
    expect(TRASH_DAYS).toBe(30);
    expect(normTrash([{ board: b, at: now - 29 * DAY }], now)).toHaveLength(1);
    expect(normTrash([{ board: b, at: now - 31 * DAY }], now)).toHaveLength(0);
    expect(normTrash([{ board: { id: 'e', name: 'порожня' }, at: now }], now)).toHaveLength(0);
    expect(normState({ boards: [b], trash: [{ board: { ...b, id: 'b2' }, at: now }] }).trash).toHaveLength(1);
  });

  it('видалена дошка лишається на сервері з вмістом і з’являється в кошику іншого пристрою; відновлення повертає її всюди', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'Перша', cards: [card('c1')] }, { id: 'b2', name: 'Друга', cards: [card('c2')] }]));
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    expect(b.S.boards).toHaveLength(2);

    a.del('b2'); await tick();
    const row = server.boards.get('u1').get('b2');
    expect(row.deleted).toBe(true);
    expect(row.data.cards[0].text).toBe('c2'); // вміст не втрачено
    expect(b.S.boards.map((x) => x.id)).toEqual(['b1']);
    expect(b.S.trash.map((e) => e.board.id)).toEqual(['b2']);

    // Новий пристрій бачить кошик одразу після входу.
    const c = device(server, seedState());
    await c.sync.start(USER); await tick();
    expect(c.S.trash.map((e) => e.board.name)).toEqual(['Друга']);

    // Відновлення на B (як restoreBoard у редакторі).
    const e = b.S.trash[0];
    b.S.trash = []; delete b.S.tomb.b2;
    b.S.boards.push({ ...e.board, t: Date.now() + 5 });
    b.sync.markDirty(['b2']); await tick();
    expect(server.boards.get('u1').get('b2').deleted).toBe(false);
    expect(a.S.boards.map((x) => x.id).sort()).toEqual(['b1', 'b2']);
    expect(a.S.trash).toHaveLength(0);
  });

  it('«видалити назавжди» стирає вміст на сервері й прибирає з кошиків', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'Перша', cards: [card('c1')] }, { id: 'b2', name: 'Друга', cards: [card('c2')] }]));
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    a.del('b2'); await tick();
    expect(b.S.trash).toHaveLength(1);
    a.S.trash = []; a.S.tomb.b2 = Date.now() + 10; a.sync.markDirty(['b2']); await tick();
    expect(server.boards.get('u1').get('b2').data).toEqual({});
    expect(b.S.trash).toHaveLength(0);
  });
});

describe('синхронізація: зміна під час відправлення', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T10:00:00Z')); });
  afterEach(() => vi.useRealTimers());

  it('«назавжди» одразу після видалення (поки видалення ще летить) доходить до сервера', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'Перша', cards: [card('c1')] }, { id: 'b2', name: 'Друга', cards: [card('c2')] }]));
    await a.sync.start(USER); await tick();
    // Повільний сервер: збереження триває 2 с.
    const be = server.backendFor(USER.id), save = be.saveBoard.bind(be);
    const slow = { ...be, saveBoard: async (b) => { await new Promise((r) => setTimeout(r, 2000)); return save(b); } };
    a.sync = createSync({ backend: slow, getState: () => a.S, isBusy: () => false, onApplied: () => {}, onStatus: () => {}, persist: () => {} });
    await a.sync.start(USER); await tick(3000);
    a.del('b2');
    await tick(900); // видалення вже відправляється
    a.S.trash = []; a.S.tomb.b2 = Date.now(); a.sync.markDirty(['b2']);
    await tick(8000);
    const row = server.boards.get('u1').get('b2');
    expect(row.deleted).toBe(true);
    expect(row.data).toEqual({});
    expect(a.S.pending).toEqual([]);
  });

  it('редагування під час відправлення не губиться', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'Перша', cards: [card('c1')] }]));
    const be = server.backendFor(USER.id), save = be.saveBoard.bind(be);
    a.sync = createSync({ backend: { ...be, saveBoard: async (b) => { await new Promise((r) => setTimeout(r, 2000)); return save(b); } }, getState: () => a.S, isBusy: () => false, onApplied: () => {}, onStatus: () => {}, persist: () => {} });
    await a.sync.start(USER); await tick(3000);
    const b = a.S.boards[0];
    b.name = 'Версія 1'; b.t = Date.now(); a.sync.markDirty(['b1']);
    await tick(900);
    b.name = 'Версія 2'; b.t = Date.now(); a.sync.markDirty(['b1']);
    await tick(8000);
    expect(server.boards.get('u1').get('b1').name).toBe('Версія 2');
  });
});
