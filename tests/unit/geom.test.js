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
