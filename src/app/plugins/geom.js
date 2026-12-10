// Геометрія зв'язків-стрілок: кінці на краях об'єктів, згини, заокруглені кути. Без DOM — покрито unit-тестами.

const f = (n) => Math.round(n * 10) / 10;
export const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];

/** Точка на краю прямокутника r на прямій від його центру до (tx, ty). */
export function edgePoint(r, tx, ty) {
  const [cx, cy] = center(r), dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  const t = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}

/** Усі точки стрілки: край A → згини → край B. */
export function linkPoints(A, B, pts = []) {
  const first = pts.length ? pts[0] : center(B), last = pts.length ? pts[pts.length - 1] : center(A);
  return [edgePoint(A, first[0], first[1]), ...pts.map((p) => [p[0], p[1]]), edgePoint(B, last[0], last[1])];
}

/** SVG-шлях через точки з заокругленими кутами радіуса rad. */
export function roundedPath(P, rad = 14) {
  if (!P.length) return '';
  let d = `M${f(P[0][0])} ${f(P[0][1])}`;
  for (let i = 1; i < P.length - 1; i++) {
    const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by), r = Math.min(rad, l1 / 2, l2 / 2);
    if (r < 0.5) { d += `L${f(bx)} ${f(by)}`; continue; }
    d += `L${f(bx - ((bx - ax) / l1) * r)} ${f(by - ((by - ay) / l1) * r)}Q${f(bx)} ${f(by)} ${f(bx + ((cx - bx) / l2) * r)} ${f(by + ((cy - by) / l2) * r)}`;
  }
  const l = P[P.length - 1];
  return d + `L${f(l[0])} ${f(l[1])}`;
}

export function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

/** Індекс відрізка P[i]→P[i+1], найближчого до точки. */
export function nearestSeg(P, x, y) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < P.length - 1; i++) { const d = segDist(x, y, P[i], P[i + 1]); if (d < bd) { bd = d; best = i; } }
  return best;
}

/** Вирівнювання згину по сусідах: якщо майже на одній вертикалі/горизонталі — точно на ній. */
export function align(p, refs, tol) {
  let [x, y] = p, bx = tol, by = tol;
  for (const r of refs) {
    const ex = Math.abs(r[0] - p[0]), ey = Math.abs(r[1] - p[1]);
    if (ex < bx) { bx = ex; x = r[0]; }
    if (ey < by) { by = ey; y = r[1]; }
  }
  return [x, y];
}

/** Згини з даних: лише скінченні пари чисел, не більше 50. */
export const cleanPts = (pts) => (Array.isArray(pts) ? pts : [])
  .filter((p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]))
  .slice(0, 50).map((p) => [+p[0], +p[1]]);

/** Кут у межах (-180, 180]. */
export const normAngle = (a) => { let r = ((a % 360) + 360) % 360; if (r > 180) r -= 360; return Math.round(r * 10) / 10; };
/** Прилипання кута: з Shift — крок 15°, без — до 0/90/180/270, якщо ближче за 4°. */
export function snapAngle(a, shift) {
  if (shift) return normAngle(Math.round(a / 15) * 15);
  const q = Math.round(a / 90) * 90;
  return normAngle(Math.abs(a - q) < 4 ? q : a);
}
/** Прямокутник, що охоплює повернутий об'єкт {x, y, w, h, r°} (для стрілок і меж дошки). */
export function rotBox(o) {
  const r = +o.r || 0;
  if (!r) return o;
  const t = (r * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
  const W = o.w * c + o.h * s, H = o.w * s + o.h * c, cx = +o.x + o.w / 2, cy = +o.y + o.h / 2;
  return { ...o, x: cx - W / 2, y: cy - H / 2, w: W, h: H };
}
/** Новий x, y при зміні розміру повернутого об'єкта так, щоб його верхній лівий кут лишився на місці. */
export function resizeKeepCorner(o, nw, nh) {
  const t = ((+o.r || 0) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const rot = (x, y) => [x * c - y * s, x * s + y * c];
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2, [ax, ay] = rot(-o.w / 2, -o.h / 2);
  const tl = [cx + ax, cy + ay], [bx, by] = rot(-nw / 2, -nh / 2), ncx = tl[0] - bx, ncy = tl[1] - by;
  return { x: Math.round(ncx - nw / 2), y: Math.round(ncy - nh / 2) };
}
