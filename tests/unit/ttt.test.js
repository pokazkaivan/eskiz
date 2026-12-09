import { describe, it, expect } from 'vitest';
import { findGrid, readBoard, winner, lineKind, isO, cellAt } from '../../src/app/plugins/ttt-recognize.js';

let n = 0;
const jitter = (i) => Math.sin(i * 1.7) * 2;
const line = (a, b, k = 30) => ({ id: 's' + n++, pts: Array.from({ length: k + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / k + jitter(i), a[1] + ((b[1] - a[1]) * i) / k + jitter(i + 3)]) });
const circle = (cx, cy, r, from = -1.2, sweep = 5.9) => ({ id: 's' + n++, pts: Array.from({ length: 40 }, (_, i) => { const a = from + (sweep * i) / 39; return [cx + r * Math.cos(a) + jitter(i), cy + r * 0.9 * Math.sin(a)]; }) });
const arc = (a, b, bulge) => ({ id: 's' + n++, pts: Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [a[0] + (b[0] - a[0]) * t - bulge * Math.sin(Math.PI * t), a[1] + (b[1] - a[1]) * t + bulge * 0.3 * Math.sin(Math.PI * t)]; }) });
const X = (cx, cy, r = 50) => [line([cx - r, cy - r], [cx + r, cy + r], 12), line([cx + r, cy - r], [cx - r, cy + r], 12)];
// Сітка як на скриншоті: лінії виходять за перетини, нерівні.
const grid = () => [line([130, 348], [650, 348]), line([260, 150], [258, 915]), line([443, 65], [443, 985]), line([160, 590], [735, 590])];

describe('хрестики-нулики: розпізнавання', () => {
  it('прямі лінії', () => {
    expect(lineKind(line([0, 0], [300, 10]))).toBe('h');
    expect(lineKind(line([0, 0], [8, 300]))).toBe('v');
    expect(lineKind(line([0, 0], [200, 200]))).toBe(null);
    expect(lineKind(circle(0, 0, 80))).toBe(null);
  });
  it('знаходить сітку # у будь-якому порядку ліній', () => {
    const g = findGrid(grid());
    expect(g).not.toBe(null);
    for (const [k, v] of [['x1', 259], ['x2', 443], ['y1', 348], ['y2', 590]]) expect(Math.abs(g[k] - v)).toBeLessThan(3);
    expect(cellAt(g, 160, 250)).toBe(0); expect(cellAt(g, 540, 740)).toBe(8); expect(cellAt(g, 2000, 0)).toBe(-1);
  });
  it('не бачить сітку там, де лінії не перетинаються', () => {
    expect(findGrid([line([0, 0], [300, 0]), line([0, 100], [300, 100]), line([400, 0], [400, 300]), line([500, 0], [500, 300])])).toBe(null);
  });
  it('нулик з розривом і без, хрестик з дуг', () => {
    expect(isO(circle(0, 0, 60), 180)).toBe(true);
    expect(isO(circle(0, 0, 60, 0, 5.2), 180)).toBe(true); // незамкнений, як «G»
    expect(isO(line([0, 0], [100, 100]), 180)).toBe(false);
    const s = [...grid(), arc([300, 420], [450, 570], 40), arc([260, 545], [375, 410], -30)];
    const g = findGrid(s), r = readBoard(s, g);
    expect(r.cells[4]).toBe('x');
  });
  it('поле як на скриншоті: X O / _ X _ / O _ X — перемога хрестиків по діагоналі', () => {
    const s = [...grid(), ...X(160, 240, 40), circle(540, 235, 55), ...X(350, 480), circle(180, 730, 60, -1, 5.4), ...X(560, 750)];
    const g = findGrid(s), r = readBoard(s, g);
    expect(r.cells).toEqual(['x', null, 'o', null, 'x', null, 'o', null, 'x']);
    expect(r.marks.map((m) => m.t)).toEqual(['x', 'o', 'x', 'o', 'x']);
    expect(winner(r.cells)).toEqual({ t: 'x', line: [0, 4, 8] });
  });
  it('один штрих хрестика ще не знак; штрихи до сітки не рахуються', () => {
    const s = [circle(350, 470, 50), ...grid(), line([300, 420], [400, 520], 10)];
    const g = findGrid(s), r = readBoard(s, g);
    expect(r.cells.every((c) => c === null)).toBe(true);
    expect(winner(['o', 'o', null, 'x', 'x', 'x', null, null, null])).toEqual({ t: 'x', line: [3, 4, 5] });
  });
});
