// Пасхалка «Хрестики-нулики»: розпізнавання намальованої сітки #, хрестиків і нуликів. Без DOM — покрито тестами.

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pathLen = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; };
export function bbox(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/** Рівномірна перевибірка точок із кроком step (згладжує тремтіння руки). */
export function resample(p, step) {
  if (p.length < 2) return p.slice();
  const out = [p[0]];
  let prev = p[0], acc = 0;
  for (let i = 1; i < p.length; i++) {
    let cur = p[i], d = dist(prev, cur);
    while (acc + d >= step && d > 0) {
      const t = (step - acc) / d, q = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
      out.push(q); prev = q; d = dist(prev, cur); acc = 0;
    }
    acc += d; prev = cur;
  }
  if (dist(out[out.length - 1], p[p.length - 1]) > step * 0.3) out.push(p[p.length - 1]);
  return out;
}

/** Майже пряма лінія: 'h' (горизонталь), 'v' (вертикаль) або null. */
export function lineKind(s) {
  const p = s.pts;
  if (!p || p.length < 2) return null;
  const a = p[0], b = p[p.length - 1], ch = dist(a, b), L = pathLen(p);
  if (ch < 60 || ch / L < 0.88) return null;
  const ang = Math.abs((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) % 180;
  if (ang < 25 || ang > 155) return 'h';
  if (Math.abs(ang - 90) < 25) return 'v';
  return null;
}

function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (!den) return false;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
/** Відрізок між кінцями штриха, подовжений на ext з обох боків (рука не завжди дотягує до перетину). */
function chord(s, ext) {
  const a = s.pts[0], b = s.pts[s.pts.length - 1], l = dist(a, b) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
  return [[a[0] - ux * ext, a[1] - uy * ext], [b[0] + ux * ext, b[1] + uy * ext]];
}

/**
 * Шукає сітку # серед останніх штрихів: дві горизонталі й дві вертикалі, що перетинаються.
 * Повертає { ids, last, x1, x2, y1, y2, dx, dy, bottom, cx } — найсвіжішу сітку, або null.
 */
export function findGrid(strokes, skip = []) {
  const from = Math.max(0, strokes.length - 40), H = [], V = [];
  for (let i = from; i < strokes.length; i++) {
    const s = strokes[i];
    if (skip.includes(s.id)) continue;
    const k = lineKind(s);
    if (k === 'h') H.push({ s, i, y: (s.pts[0][1] + s.pts[s.pts.length - 1][1]) / 2 });
    if (k === 'v') V.push({ s, i, x: (s.pts[0][0] + s.pts[s.pts.length - 1][0]) / 2 });
  }
  let best = null;
  for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) {
    const [h1, h2] = H[a].y < H[b].y ? [H[a], H[b]] : [H[b], H[a]], dy = h2.y - h1.y;
    if (dy < 30) continue;
    for (let c = 0; c < V.length; c++) for (let d = c + 1; d < V.length; d++) {
      const [v1, v2] = V[c].x < V[d].x ? [V[c], V[d]] : [V[d], V[c]], dx = v2.x - v1.x;
      if (dx < 30 || dx / dy > 2.5 || dy / dx > 2.5) continue;
      const e = Math.min(dx, dy) * 0.12;
      if (![h1, h2].every((h) => [v1, v2].every((v) => { const [p, q] = chord(h.s, e), [r, t] = chord(v.s, e); return segX(p, q, r, t); }))) continue;
      const last = Math.max(h1.i, h2.i, v1.i, v2.i);
      if (best && best.last >= last) continue;
      const all = [h1, h2, v1, v2].flatMap((o) => o.s.pts);
      best = { ids: [h1.s.id, h2.s.id, v1.s.id, v2.s.id], last, x1: v1.x, x2: v2.x, y1: h1.y, y2: h2.y, dx, dy, bottom: bbox(all).y1, cx: (v1.x + v2.x) / 2 };
    }
  }
  return best;
}

/** Номер клітинки 0..8 для точки, або -1, якщо поза полем. */
export function cellAt(g, x, y) {
  const col = x < g.x1 ? 0 : x < g.x2 ? 1 : 2, row = y < g.y1 ? 0 : y < g.y2 ? 1 : 2;
  if (x < g.x1 - g.dx * 1.15 || x > g.x2 + g.dx * 1.15 || y < g.y1 - g.dy * 1.15 || y > g.y2 + g.dy * 1.15) return -1;
  return row * 3 + col;
}
/** Центр клітинки. */
export function cellCenter(g, i) {
  const col = i % 3, row = (i / 3) | 0;
  return [[g.x1 - g.dx / 2, (g.x1 + g.x2) / 2, g.x2 + g.dx / 2][col], [g.y1 - g.dy / 2, (g.y1 + g.y2) / 2, g.y2 + g.dy / 2][row]];
}

/** Нулик: штрих, що замикається (сумарний поворот ≈ повне коло або кінці близько при довгому шляху). */
export function isO(s, cell) {
  const b = bbox(s.pts), size = Math.max(b.w, b.h);
  if (size < cell * 0.22 || Math.min(b.w, b.h) < size * 0.35) return false;
  const p = resample(s.pts, size / 16);
  if (p.length < 6) return false;
  let turn = 0;
  for (let i = 2; i < p.length; i++) {
    const a1 = Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]), a2 = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    turn += d;
  }
  const gap = dist(s.pts[0], s.pts[s.pts.length - 1]), L = pathLen(s.pts);
  return Math.abs(turn) > Math.PI * 1.35 || (gap < size * 0.3 && L > size * 2.4);
}

/** Чи перетинаються два штрихи (для хрестика). */
export function crosses(a, b) {
  const pa = resample(a.pts, 6), pb = resample(b.pts, 6);
  for (let i = 1; i < pa.length; i++) for (let j = 1; j < pb.length; j++) if (segX(pa[i - 1], pa[i], pb[j - 1], pb[j])) return true;
  return false;
}
const straightish = (s) => { const L = pathLen(s.pts); return L > 0 && dist(s.pts[0], s.pts[s.pts.length - 1]) / L > 0.6; };

/**
 * Знаки на полі: штрихи, намальовані після сітки, центр яких у клітинці.
 * Повертає { cells: ['x'|'o'|null ×9], marks: [{cell, t, ids, order}], ids: усі штрихи всередині поля }.
 */
export function readBoard(strokes, g) {
  const idx = new Map(strokes.map((s, i) => [s.id, i])), start = Math.max(...g.ids.map((id) => idx.get(id) ?? -1)) + 1;
  const cell = Math.min(g.dx, g.dy), byCell = Array.from({ length: 9 }, () => []), inside = [];
  for (let i = start; i < strokes.length; i++) {
    const s = strokes[i];
    if (!s.pts || s.pts.length < 2) continue;
    const b = bbox(s.pts);
    if (Math.max(b.w, b.h) > Math.max(g.dx, g.dy) * 1.6) continue;
    const c = cellAt(g, b.cx, b.cy);
    if (c < 0) continue;
    byCell[c].push({ s, i });
    inside.push(s.id);
  }
  const cells = Array(9).fill(null), marks = [];
  byCell.forEach((list, c) => {
    let m = null;
    for (const o of list) if (isO(o.s, cell)) { m = { t: 'o', ids: [o.s.id], order: o.i }; break; }
    for (let a = 0; a < list.length && !m; a++) for (let b = a + 1; b < list.length && !m; b++) {
      if (straightish(list[a].s) && straightish(list[b].s) && crosses(list[a].s, list[b].s)) m = { t: 'x', ids: [list[a].s.id, list[b].s.id], order: list[b].i };
    }
    if (m) { cells[c] = m.t; marks.push({ cell: c, ...m }); }
  });
  marks.sort((a, b) => a.order - b.order);
  return { cells, marks, ids: inside };
}

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Переможець: { t, line } або null. */
export function winner(cells) {
  for (const l of LINES) { const t = cells[l[0]]; if (t && t === cells[l[1]] && t === cells[l[2]]) return { t, line: l }; }
  return null;
}
