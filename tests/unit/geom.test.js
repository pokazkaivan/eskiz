import { describe, it, expect } from 'vitest';
import { edgePoint, linkPoints, roundedPath, nearestSeg, align, cleanPts } from '../../src/app/plugins/geom.js';
import { bounds } from '../../src/app/model.js';

const A = { x: 0, y: 0, w: 100, h: 100 }, B = { x: 300, y: 0, w: 100, h: 100 };

describe('геометрія стрілок', () => {
  it('кінець стрілки — на краю картки', () => {
    expect(edgePoint(A, 350, 50)).toEqual([100, 50]);
    expect(edgePoint(A, 50, -200)).toEqual([50, 0]);
    expect(edgePoint(A, 50, 50)).toEqual([50, 50]);
  });
  it('без згинів — пряма між краями, зі згинами — через них', () => {
    expect(linkPoints(A, B)).toEqual([[100, 50], [300, 50]]);
    const P = linkPoints(A, B, [[50, 200], [350, 200]]);
    expect(P).toEqual([[50, 100], [50, 200], [350, 200], [350, 100]]);
  });
  it('шлях заокруглює кути й закінчується точно в кінці', () => {
    const d = roundedPath([[0, 0], [100, 0], [100, 100]], 10);
    expect(d).toBe('M0 0L90 0Q100 0 100 10L100 100');
    expect(roundedPath([[0, 0], [10, 0]])).toBe('M0 0L10 0');
  });
  it('найближчий відрізок і вирівнювання згину', () => {
    const P = [[0, 0], [100, 0], [100, 100]];
    expect(nearestSeg(P, 50, 4)).toBe(0);
    expect(nearestSeg(P, 96, 60)).toBe(1);
    expect(align([103, 47], [[100, 0], [200, 50]], 8)).toEqual([100, 50]);
    expect(align([130, 20], [[100, 0]], 8)).toEqual([130, 20]);
  });
  it('згини з пошкоджених даних відкидаються', () => {
    expect(cleanPts([[1, 2], 'x', [NaN, 1], [3, '4'], null])).toEqual([[1, 2], [3, 4]]);
    expect(cleanPts(undefined)).toEqual([]);
  });
  it('межі дошки враховують медіа і згини', () => {
    const b = { cards: [{ x: 0, y: 0, w: 100, h: 100 }], strokes: [], x: { media: [{ x: 500, y: 500, w: 50, h: 40 }], links: [{ pts: [[-80, 20]] }] } };
    expect(bounds(b)).toEqual({ x0: -80, y0: 0, x1: 550, y1: 540 });
  });
});

import { normAngle, snapAngle, rotBox, resizeKeepCorner } from '../../src/app/plugins/geom.js';
describe('поворот картинок', () => {
  it('кут нормалізується й прилипає', () => {
    expect(normAngle(270)).toBe(-90);
    expect(normAngle(-190)).toBe(170);
    expect(snapAngle(88, false)).toBe(90);
    expect(snapAngle(-3, false)).toBe(0);
    expect(snapAngle(37.2, false)).toBe(37.2);
    expect(snapAngle(37.2, true)).toBe(30);
    expect(snapAngle(52, true)).toBe(45);
  });
  it('охоплюючий прямокутник повернутої картинки', () => {
    const o = { x: 0, y: 0, w: 200, h: 100 };
    expect(rotBox(o)).toBe(o);
    const r = rotBox({ ...o, r: 90 });
    expect(r.w).toBeCloseTo(100); expect(r.h).toBeCloseTo(200); expect(r.x).toBeCloseTo(50); expect(r.y).toBeCloseTo(-50);
    expect(rotBox({ ...o, r: 45 }).w).toBeCloseTo(300 / Math.SQRT2);
  });
  it('зміна розміру повернутої картинки тримає її верхній лівий кут на місці', () => {
    const o = { x: 0, y: 0, w: 200, h: 100, r: 30 };
    const corner = (q) => { const t = (q.r * Math.PI) / 180, cx = q.x + q.w / 2, cy = q.y + q.h / 2; return [cx + (-q.w / 2) * Math.cos(t) - (-q.h / 2) * Math.sin(t), cy + (-q.w / 2) * Math.sin(t) + (-q.h / 2) * Math.cos(t)]; };
    const p = resizeKeepCorner(o, 400, 200), a = corner(o), b = corner({ ...p, w: 400, h: 200, r: 30 });
    expect(Math.abs(a[0] - b[0])).toBeLessThan(1); expect(Math.abs(a[1] - b[1])).toBeLessThan(1);
  });
});
