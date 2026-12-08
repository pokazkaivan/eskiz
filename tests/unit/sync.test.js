import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSync } from '../../src/app/sync.js';
import { normState, normBoard, seedState } from '../../src/app/model.js';
import { createServer } from './fake-server.js';

const USER = { id: 'u1', email: 'a@x.ua' };

function device(server, state) {
  const d = { S: state, busy: null, applied: 0, statuses: [] };
  d.sync = createSync({
    backend: server.backendFor(USER.id),
    getState: () => d.S,
    isBusy: (id) => d.busy === id,
    onApplied: () => d.applied++,
    onStatus: (s) => d.statuses.push(s),
    persist: () => {},
  });
  d.edit = (boardId, fn, t) => {
    const b = d.S.boards.find((x) => x.id === boardId);
    fn(b);
    b.t = t ?? Date.now();
    d.S.pristine = false;
    d.sync.markDirty([boardId]);
  };
  return d;
}
const st = (boards) => normState({ boards, current: boards[0] && boards[0].id });
const tick = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

describe('синхронізація', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-08T10:00:00Z')); });
  afterEach(() => vi.useRealTimers());

  it('перший вхід: локальні дошки вивантажуються, другий пристрій їх отримує', async () => {
    const server = createServer();
    const pc = device(server, st([{ id: 'b1', name: 'Робота', t: 1, cards: [{ id: 'c1', text: 'з ПК' }] }]));
    await pc.sync.start(USER); await tick();
    expect(server.boards.get('u1').get('b1').data.cards[0].text).toBe('з ПК');

    const tab = device(server, seedState());
    await tab.sync.start(USER); await tick();
    expect(tab.S.boards.map((b) => b.id)).toEqual(['b1']); // демо замінено дошками з акаунта
  });

  it('правка на одному пристрої миттєво приходить на інший', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B', cards: [] }]));
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    a.edit('b1', (x) => x.cards.push({ id: 'n1', x: 0, y: 0, w: 200, h: 100, c: 'y', z: 1, text: 'нова', done: false }));
    await tick();
    expect(b.S.boards[0].cards.map((c) => c.text)).toEqual(['нова']);
  });

  it('новіша версія перемагає; старіша не перезаписує сервер', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B', cards: [] }]));
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    server.setOffline(true);
    a.edit('b1', (x) => (x.name = 'Стара правка'), Date.now());
    await tick(100);
    vi.setSystemTime(Date.now() + 5000);
    b.edit('b1', (x) => (x.name = 'Новіша правка'), Date.now());
    server.setOffline(false);
    await tick(40000);
    expect(server.boards.get('u1').get('b1').name).toBe('Новіша правка');
    expect(a.S.boards[0].name).toBe('Новіша правка');
    expect(b.S.boards[0].name).toBe('Новіша правка');
  });

  it('офлайн-зміни зберігаються в черзі й відправляються після відновлення', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B', cards: [] }]));
    await a.sync.start(USER); await tick();
    server.setOffline(true);
    a.edit('b1', (x) => (x.name = 'Офлайн'));
    await tick(1500);
    expect(a.statuses).toContain('offline');
    expect(a.S.pending).toContain('b1');
    expect(a.sync.hasUnsynced()).toBe(true);
    server.setOffline(false);
    await tick(35000);
    expect(server.boards.get('u1').get('b1').name).toBe('Офлайн');
    expect(a.S.pending).toHaveLength(0);
  });

  it('видалення дошки поширюється на інші пристрої', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B1' }, { id: 'b2', name: 'B2' }]));
    a.S.pristine = false;
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    expect(b.S.boards).toHaveLength(2);
    a.S.boards = a.S.boards.filter((x) => x.id !== 'b2');
    a.S.tomb.b2 = Date.now() + 1;
    a.sync.markDirty(['b2']);
    await tick();
    expect(server.boards.get('u1').get('b2').deleted).toBe(true);
    expect(b.S.boards.map((x) => x.id)).toEqual(['b1']);
  });

  it('чужу зміну дошки, яку ви редагуєте, застосовує після завершення редагування', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B' }]));
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    b.busy = 'b1';
    a.edit('b1', (x) => (x.name = 'Від A'));
    await tick();
    expect(b.S.boards[0].name).toBe('B');
    b.busy = null;
    b.sync.resume();
    expect(b.S.boards[0].name).toBe('Від A');
  });

  it('налаштування та статистика синхронізуються', async () => {
    const server = createServer();
    const a = device(server, st([{ id: 'b1', name: 'B' }]));
    a.S.pristine = false;
    await a.sync.start(USER); await tick();
    const b = device(server, seedState());
    await b.sync.start(USER); await tick();
    a.S.prefs.snap = false;
    a.S.log['2026-12-08'] = 3;
    a.sync.markDirty([]);
    await tick();
    expect(b.S.prefs.snap).toBe(false);
    expect(b.S.log['2026-12-08']).toBe(3);
  });

  it('недоторкана демо-дошка не потрапляє в порожній акаунт', async () => {
    const server = createServer();
    const a = device(server, seedState());
    await a.sync.start(USER); await tick();
    expect(server.boards.get('u1')?.size || 0).toBe(0);
    a.edit('demo', (x) => (x.name = 'Моя'));
    await tick();
    expect(server.boards.get('u1').get('demo').name).toBe('Моя');
  });

  it('дані бета-фіч (невідомі поля) переживають правку в проді', async () => {
    const server = createServer();
    const beta = device(server, st([{ id: 'b1', name: 'B', cards: [{ id: 'c1', text: 'a' }, { id: 'c2', text: 'b' }] }]));
    beta.S.boards[0].x.links = [{ id: 'l1', a: 'c1', b: 'c2' }];
    beta.S.pristine = false;
    await beta.sync.start(USER); await tick();
    const prod = device(server, seedState());
    await prod.sync.start(USER); await tick();
    prod.edit('b1', (x) => (x.cards[0].text = 'змінено в проді'));
    await tick();
    const row = server.boards.get('u1').get('b1');
    expect(row.data.links).toEqual([{ id: 'l1', a: 'c1', b: 'c2' }]);
    expect(row.data.cards[0].text).toBe('змінено в проді');
    expect(normBoard(beta.S.boards[0]).x.links).toHaveLength(1);
  });
});
