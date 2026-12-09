// Модель даних Ескізу: нормалізація, markdown, допоміжні функції. Без DOM — покрито unit-тестами.
import { t as tr } from './i18n.js';

export const GRID = 24;
export const COLORS = ['k', 'y', 'o', 'p', 'v', 'b', 'g'];
export const PENS = [3, 6, 12];
/** Назви кольорів мовою інтерфейсу. */
export const cname = (c) => tr('colors')[c] || c;

export const uid = () => {
  const a = new Uint8Array(9);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (n) => (n % 36).toString(36)).join('');
};
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const r1 = (n) => Math.round(n * 10) / 10;
export const dayKey = (d = new Date()) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);

const ID_RE = /^[a-z0-9_-]{1,64}$/i;
const okId = (s) => (typeof s === 'string' && ID_RE.test(s) ? s : uid());
const num = (n, f) => (n !== null && n !== '' && n !== undefined && Number.isFinite(+n) ? +n : f);
const col = (c) => (COLORS.includes(c) ? c : 'k');
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);

/** Картка: відомі поля перевіряються, невідомі (від майбутніх версій) зберігаються як є. */
export function normCard(c) {
  c = isObj(c) ? c : {};
  return {
    ...c,
    id: okId(c.id),
    x: num(c.x, 0), y: num(c.y, 0),
    w: Math.max(120, num(c.w, 240)), h: Math.max(72, num(c.h, 160)),
    c: col(c.c), z: num(c.z, 1),
    text: String(c.text ?? '').slice(0, 20000),
    done: !!c.done,
    doneAt: typeof c.doneAt === 'string' ? c.doneAt.slice(0, 10) : null,
  };
}

export function normStroke(s) {
  if (!isObj(s) || !Array.isArray(s.pts) || !s.pts.length) return null;
  return { ...s, id: okId(s.id), c: col(s.c), w: clamp(num(s.w, 6), 1, 40), pts: s.pts.slice(0, 5000).map((p) => [num(p && p[0], 0), num(p && p[1], 0)]) };
}

/** Дошка в пам'яті: {id, name, t, view, cards, strokes, x}. x — невідомі поля data (сумісність з бетою). */
export function normBoard(b) {
  b = isObj(b) ? b : {};
  const data = isObj(b.data) ? b.data : b;
  const { cards, strokes, ...rest } = data;
  const x = isObj(b.x) ? b.x : isObj(b.data) ? rest : {};
  const ids = new Set();
  const cs = (Array.isArray(cards) ? cards : []).map(normCard).filter((c) => !ids.has(c.id) && ids.add(c.id));
  return {
    id: okId(b.id),
    name: String(b.name || tr('board.default')).slice(0, 120),
    t: num(b.t ?? b.ts, 0),
    view: isObj(b.view) ? { x: num(b.view.x, 80), y: num(b.view.y, 80), z: clamp(num(b.view.z, 1), 0.2, 3) } : null,
    cards: cs,
    strokes: (Array.isArray(strokes) ? strokes : []).map(normStroke).filter(Boolean),
    x: stripKnown(x),
  };
}
function stripKnown(x) {
  const o = { ...x };
  for (const k of ['id', 'name', 't', 'ts', 'view', 'cards', 'strokes', 'x', 'data']) delete o[k];
  return o;
}

/** Дані дошки для сервера: невідомі поля + картки + лінії. */
export const boardData = (b) => ({ ...b.x, cards: b.cards, strokes: b.strokes });

export function normLog(l) {
  const o = {};
  if (isObj(l)) for (const k in l) if (/^\d{4}-\d\d-\d\d$/.test(k)) o[k] = Math.max(0, num(l[k], 0) | 0);
  return o;
}

export function normPrefs(p) {
  p = isObj(p) ? p : {};
  return { ...p, snap: p.snap !== false, pc: col(p.pc || 'o'), cc: col(p.cc || 'k'), pw: PENS.includes(p.pw) ? p.pw : 6 };
}

/** Увесь стан. Приймає і формат v1 (резервна копія з артефакту), і v2. */
export function normState(d) {
  if (!isObj(d) || !Array.isArray(d.boards)) throw new Error('bad state');
  const seen = new Set();
  const boards = d.boards.map(normBoard).map((b) => {
    while (seen.has(b.id)) b.id = uid();
    seen.add(b.id);
    return b;
  });
  const prefs = normPrefs(isObj(d.prefs) ? d.prefs : { snap: d.snap, pc: d.pc, cc: d.cc, pw: d.pw });
  if (!boards.length) boards.push(emptyBoard(tr('board.n', { n: 1 })));
  return {
    v: 2,
    boards,
    current: boards.some((b) => b.id === d.current) ? d.current : boards[0].id,
    log: normLog(d.log),
    prefs,
    mt: num(d.mt, 0),
    pristine: d.pristine === true,
    spending: d.spending === true,
    pending: Array.isArray(d.pending) ? d.pending.filter((x) => typeof x === 'string') : [],
    tomb: isObj(d.tomb) ? Object.fromEntries(Object.entries(d.tomb).filter(([k, v]) => ID_RE.test(k) && Number.isFinite(+v))) : {},
    trash: normTrash(d.trash),
  };
}

/** Скільки днів видалена дошка лежить у кошику (безкоштовний тариф). Те саме правило — у базі (trash_days). */
export const TRASH_DAYS = 30;
const DAY = 864e5;
/** Коли дошка остаточно зникне з кошика (мс). */
export const trashUntil = (e) => e.at + TRASH_DAYS * DAY;
/** Кошик: [{ board, at }] — видалені дошки з вмістом; прострочені й порожні відкидаються. */
export function normTrash(list, now = Date.now()) {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .filter((e) => isObj(e) && isObj(e.board) && Number.isFinite(+e.at))
    .map((e) => ({ board: normBoard(e.board), at: +e.at }))
    .filter((e) => trashUntil(e) > now && !isEmptyBoard(e.board) && !seen.has(e.board.id) && seen.add(e.board.id))
    .sort((a, b) => b.at - a.at);
}
/** Покласти дошку в кошик (або оновити запис, якщо вже там). Порожні дошки в кошик не потрапляють. */
export function putTrash(st, board, at = Date.now()) {
  st.trash = (st.trash || []).filter((e) => e.board.id !== board.id);
  if (!isEmptyBoard(board)) st.trash.unshift({ board: { ...board, view: null }, at });
}
export const dropTrash = (st, id) => { st.trash = (st.trash || []).filter((e) => e.board.id !== id); };

/** Скільки активних дощок можна мати (безкоштовний тариф). Те саме правило — у базі (board_limit). */
export const BOARD_LIMIT = 5;

export const emptyBoard = (name = tr('board.new')) => ({ id: uid(), name, t: 0, view: null, cards: [], strokes: [], x: {} });
export const isEmptyBoard = (b) => !b.cards.length && !b.strokes.length && !(b.x && Array.isArray(b.x.media) && b.x.media.length);

/** Демо-дошка для першого запуску без акаунта. */
export function seedState() {
  const t = dayKey();
  const D = tr('demo.cards');
  const C = (x, y, w, h, c, z, text, done) => ({ id: uid(), x, y, w, h, c, z, text, done: !!done, doneAt: done ? t : null });
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, a = 1 - u;
    pts.push([r1(a * a * 770 + 2 * a * u * 790 + u * u * 624), r1(a * a * 196 + 2 * a * u * 340 + u * u * 380)]);
  }
  const e = pts[24], dx = e[0] - 790, dy = e[1] - 340, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const head = (s) => { const c = Math.cos(s), n = Math.sin(s); return [r1(e[0] - 16 * (ux * c - uy * n)), r1(e[1] - 16 * (ux * n + uy * c))]; };
  return normState({
    current: 'demo', log: { [t]: 1 }, pristine: true, mt: 0,
    boards: [{ id: 'demo', name: tr('demo.name'), t: 0, view: null, cards: [
      C(0, 0, 288, 240, 'k', 2, D[0]),
      C(336, 0, 264, 264, 'y', 3, D[1]),
      C(0, 288, 288, 192, 'b', 4, D[2]),
      C(672, 24, 168, 96, 'v', 1, D[3]),
      C(648, 0, 240, 168, 'p', 5, D[4]),
      C(336, 312, 264, 144, 'g', 6, D[5], true),
    ], strokes: [{ id: uid(), c: 'o', w: 4, pts }, { id: uid(), c: 'o', w: 4, pts: [head(0.5), e, head(-0.5)] }] }],
  });
}

// ─── Markdown ────────────────────────────────────────────────────────────
export function inl(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/\*(.+?)\*/g, '<i>$1</i>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (m, t, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`);
}

export function md(t) {
  if (!t.trim()) return `<p class="ph">${esc(tr('card.empty'))}</p>`;
  return t.split('\n').map((l, i) => {
    let m;
    if ((m = l.match(/^(#{1,3})\s+(.*)/))) return `<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`;
    if ((m = l.match(/^\s*[-*]\s+\[([ xX])\]\s?(.*)/))) return `<div class="todo${m[1] !== ' ' ? ' on' : ''}" data-l="${i}"><i role="checkbox" aria-checked="${m[1] !== ' '}"></i><span>${inl(m[2])}</span></div>`;
    if (/^\s*(---|\*\*\*|___)\s*$/.test(l)) return '<hr>';
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) return `<div class="li"><span>${inl(m[1])}</span></div>`;
    if ((m = l.match(/^\s*(\d+)[.)]\s+(.*)/))) return `<div class="li ol" data-n="${m[1]}."><span>${inl(m[2])}</span></div>`;
    if ((m = l.match(/^>\s?(.*)/))) return `<blockquote>${inl(m[1])}</blockquote>`;
    return l.trim() ? `<p>${inl(l)}</p>` : '<div class="sp"></div>';
  }).join('');
}

export function todoStats(text) {
  const all = text.match(/^\s*[-*]\s+\[[ xX]\]/gm) || [];
  const on = text.match(/^\s*[-*]\s+\[[xX]\]/gm) || [];
  return { total: all.length, on: on.length };
}

export function toggleTodoLine(text, i) {
  const L = text.split('\n');
  if (L[i] === undefined) return text;
  L[i] = L[i].replace(/\[([ xX])\]/, (m, v) => (v === ' ' ? '[x]' : '[ ]'));
  return L.join('\n');
}

/** Завершення картки з записом у статистику. */
export function setDone(state, c, v) {
  if (!!c.done === v) return false;
  if (v) {
    c.done = true; c.doneAt = dayKey();
    state.log[c.doneAt] = (state.log[c.doneAt] || 0) + 1;
  } else {
    if (c.doneAt && state.log[c.doneAt]) state.log[c.doneAt]--;
    c.done = false; c.doneAt = null;
  }
  return true;
}
export function autoDone(state, c) {
  const s = todoStats(c.text);
  return s.total ? setDone(state, c, s.total === s.on) : false;
}

// ─── Злиття дошок з різних джерел ───────────────────────────────────────
const sameContent = (a, b) => JSON.stringify([a.cards, a.strokes, a.x]) === JSON.stringify([b.cards, b.strokes, b.x]);

/**
 * Перенесення локальних (гостьових) дошок в акаунт. Нічого не губиться:
 * однакові дошки не дублюються, різні з однаковим id отримують новий id.
 */
export function mergeGuestBoards(accountBoards, guestBoards, now = Date.now(), limit = Infinity) {
  const out = accountBoards.slice();
  const added = [], idMap = {};
  let skipped = 0;
  for (const g of guestBoards) {
    if (isEmptyBoard(g)) continue;
    const same = out.find((b) => b.id === g.id);
    if (same && sameContent(same, g)) { idMap[g.id] = same.id; continue; }
    if (out.length >= limit) { skipped++; continue; }
    const nb = { ...g, id: same || out.some((b) => b.id === g.id) ? uid() : g.id, t: now };
    out.push(nb);
    added.push(nb.id);
    idMap[g.id] = nb.id;
  }
  return { boards: out, added, idMap, skipped };
}

/** Напрям рівної лінії (Shift): найближчий з 8 — горизонталь, вертикаль або діагональ. Одиничний вектор. */
export function lineDir(dx, dy) {
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const r = (n) => (Math.abs(n) < 1e-9 ? 0 : n);
  return [r(Math.cos(a)), r(Math.sin(a))];
}

export function pathD(p) {
  if (p.length < 3) {
    const a = p[0], b = p[1] || [a[0] + 0.1, a[1]];
    return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
  }
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${r1((p[i][0] + p[i + 1][0]) / 2)} ${r1((p[i][1] + p[i + 1][1]) / 2)}`;
  const l = p[p.length - 1];
  return d + `L${l[0]} ${l[1]}`;
}

export function dseg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

export function bounds(b) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  b.cards.forEach((c) => { add(c.x, c.y); add(c.x + c.w, c.y + c.h); });
  b.strokes.forEach((s) => s.pts.forEach((p) => add(p[0], p[1])));
  const x = b.x || {};
  if (Array.isArray(x.media)) x.media.forEach((m) => {
    if (!Number.isFinite(+m.x) || !Number.isFinite(+m.w)) return;
    // Повернута картинка займає більший прямокутник: беремо описане коло (просто й з запасом).
    const r = +m.r ? Math.hypot(+m.w, +m.h) / 2 : 0, cx = +m.x + +m.w / 2, cy = +m.y + +m.h / 2;
    if (r) { add(cx - r, cy - r); add(cx + r, cy + r); } else { add(+m.x, +m.y); add(+m.x + +m.w, +m.y + +m.h); }
  });
  if (Array.isArray(x.links)) x.links.forEach((l) => Array.isArray(l.pts) && l.pts.forEach((p) => Number.isFinite(+p[0]) && add(+p[0], +p[1])));
  return x0 > x1 ? null : { x0, y0, x1, y1 };
}

export function fitView(b, W, H, pad = { t: 76, b: 96, x: 48 }) {
  const r = bounds(b);
  const px = Math.min(pad.x, W * 0.06);
  if (!r || W < 120 || H < 160) return { x: Math.max(W, 1) / 2, y: Math.max(H, 1) / 2, z: 1 };
  const z = clamp(Math.min((W - 2 * px) / Math.max(1, r.x1 - r.x0), (H - pad.t - pad.b) / Math.max(1, r.y1 - r.y0)), 0.2, 1.2);
  return { x: (W - (r.x1 - r.x0) * z) / 2 - r.x0 * z, y: pad.t + (H - pad.t - pad.b - (r.y1 - r.y0) * z) / 2 - r.y0 * z, z };
}
