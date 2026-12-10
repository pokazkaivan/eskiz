import { describe, it, expect } from 'vitest';
import { md, normState, normBoard, boardData, mergeGuestBoards, autoDone, toggleTodoLine, seedState, fitView } from '../../src/app/model.js';

describe('markdown', () => {
  it('екранує HTML і не дає вставити скрипт', () => {
    const h = md('<img src=x onerror=alert(1)>\n# <script>x</script>');
    expect(h).not.toContain('<img');
    expect(h).not.toContain('<script');
    expect(h).toContain('&lt;script&gt;');
  });
  it('рендерить заголовки, справи, списки, розділювач, посилання лише https', () => {
    const h = md('# Т\n- [x] a\n- [ ] b\n- c\n1. d\n---\n[ok](https://x.ua) [bad](javascript:alert(1))');
    expect(h).toContain('<h1>Т</h1>');
    expect(h.match(/class="todo on"/g)).toHaveLength(1);
    expect(h).toContain('class="li"');
    expect(h).toContain('data-n="1."');
    expect(h).toContain('<hr>');
    expect(h).toContain('href="https://x.ua"');
    expect(h).not.toContain('javascript:alert(1)"');
  });
  it('перемикає справу в рядку', () => {
    expect(toggleTodoLine('- [ ] a\n- [x] b', 0)).toBe('- [x] a\n- [x] b');
    expect(toggleTodoLine('- [ ] a\n- [x] b', 1)).toBe('- [ ] a\n- [ ] b');
  });
});

describe('стан і сумісність', () => {
  it('приймає резервну копію з артефакту (формат v1)', () => {
    const v1 = { boards: [{ id: 'abc123', name: 'Робота', view: { x: 1, y: 2, z: 1 }, cards: [{ id: 'c1', x: 0, y: 0, w: 240, h: 160, c: 'y', z: 1, text: 'hi', done: false }], strokes: [] }], current: 'abc123', log: { '2026-11-27': 2 }, snap: false, pc: 'b' };
    const s = normState(v1);
    expect(s.boards[0].name).toBe('Робота');
    expect(s.prefs.snap).toBe(false);
    expect(s.prefs.pc).toBe('b');
    expect(s.log['2026-11-27']).toBe(2);
  });
  it('зберігає невідомі поля дошки й картки (дані бета-фіч не губляться в проді)', () => {
    const b = normBoard({ id: 'b1', name: 'X', ts: 5, data: { cards: [{ id: 'c1', text: 'a', due: '2026-12-31' }], strokes: [], links: [{ id: 'l1', a: 'c1', b: 'c2' }], future: { k: 1 } } });
    expect(b.x.links).toHaveLength(1);
    expect(b.cards[0].due).toBe('2026-12-31');
    const d = boardData(b);
    expect(d.links[0].id).toBe('l1');
    expect(d.future.k).toBe(1);
    // Повторна нормалізація з пам'яті не губить поля.
    expect(boardData(normBoard(b)).links).toHaveLength(1);
  });
  it('відкидає некоректні дані', () => {
    expect(() => normState({})).toThrow();
    const s = normState({ boards: [{ cards: [{ c: 'zzz', w: -5, x: 'abc' }], strokes: [{ pts: [] }, null] }] });
    expect(s.boards[0].cards[0].c).toBe('k');
    expect(s.boards[0].cards[0].w).toBe(120);
    expect(s.boards[0].strokes).toHaveLength(0);
  });
  it('демо-дошка позначена як недоторкана', () => {
    const s = seedState();
    expect(s.pristine).toBe(true);
    expect(s.boards[0].cards.length).toBeGreaterThan(3);
  });
  it('fitView вміщує вміст у вікно', () => {
    const b = normBoard({ cards: [{ x: 0, y: 0, w: 1000, h: 500 }] });
    const v = fitView(b, 800, 600);
    expect(v.z).toBeLessThan(1);
    expect(v.x).toBeGreaterThan(0);
  });
});

describe('статистика', () => {
  it('картка завершується, коли відмічені всі справи, і рахується в графіку', () => {
    const st = { log: {} }, c = { text: '- [x] a\n- [x] b', done: false };
    autoDone(st, c);
    expect(c.done).toBe(true);
    expect(Object.values(st.log)[0]).toBe(1);
    c.text = '- [x] a\n- [ ] b';
    autoDone(st, c);
    expect(c.done).toBe(false);
    expect(Object.values(st.log)[0]).toBe(0);
  });
});

describe('перенесення гостьових дошок', () => {
  it('нічого не губить і не дублює', () => {
    const acc = [normBoard({ id: 'a', name: 'A', cards: [{ id: 'c', text: '1' }] })];
    const guest = [
      normBoard({ id: 'a', name: 'A', cards: [{ id: 'c', text: '1' }] }), // така сама — пропустити
      normBoard({ id: 'a', name: 'A2', cards: [{ id: 'c', text: 'інший' }] }), // той самий id, інший вміст — новий id
      normBoard({ id: 'g', name: 'G', cards: [{ id: 'c', text: 'g' }] }),
      normBoard({ id: 'e', name: 'Порожня' }), // порожня — пропустити
    ];
    const { boards, added } = mergeGuestBoards(acc, guest, 9);
    expect(boards).toHaveLength(3);
    expect(added).toHaveLength(2);
    expect(new Set(boards.map((b) => b.id)).size).toBe(3);
  });
});

import { lineDir } from '../../src/app/model.js';
describe('рівна лінія (Shift)', () => {
  it('напрям — найближчий з 8', () => {
    expect(lineDir(10, 1)).toEqual([1, 0]);
    expect(lineDir(-10, 2)).toEqual([-1, 0]);
    expect(lineDir(1, -9)).toEqual([0, -1]);
    const [x, y] = lineDir(10, 8);
    expect(x).toBeCloseTo(Math.SQRT1_2); expect(y).toBeCloseTo(Math.SQRT1_2);
  });
});
