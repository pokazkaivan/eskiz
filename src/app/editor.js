// Редактор полотна: картки, маркер, гумка, дошки, історія, графік. Має API для плагінів (бета-фіч).
import {
  GRID, COLORS, PENS, cname, uid, clamp, r1, dayKey, esc, md, toggleTodoLine, autoDone, setDone,
  pathD, lineDir, dseg, fitView, emptyBoard, boardData, isEmptyBoard, BOARD_LIMIT, TRASH_DAYS, trashUntil, putTrash, dropTrash,
} from './model.js';
import { t } from './i18n.js';

const $ = (s) => document.querySelector(s);
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const PEN = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
const CORE_TOOLS = ['select', 'card', 'marker', 'eraser'];

export function createEditor({ onChange, onPersist, onIdle }) {
  const stage = $('#stage'), world = $('#world'), cardsEl = $('#cards'), ink = $('#ink'), marks = $('#marks'), ghost = $('#ghost');
  let S = null;
  let tool = 'select', sel = null, editing = null, g = null, space = false, last = {}, toastT = 0, autoFit = false, delArm = null, trashView = false;
  const ptrs = new Map(), hist = {}, handlers = {}, extraTools = [];

  // ─── Події для плагінів ────────────────────────────────────────────────
  const on = (ev, fn) => { (handlers[ev] ||= []).push(fn); };
  const emit = (ev, ...a) => { for (const f of handlers[ev] || []) { try { if (f(...a) === true) return true; } catch (e) { console.error('plugin', ev, e); } } return false; };

  const B = () => S.boards.find((b) => b.id === S.current) || S.boards[0];
  const findCard = (id) => B().cards.find((c) => c.id === id);
  const cardEl = (id) => cardsEl.querySelector('[data-id="' + id + '"]');
  // Медіа (бета) ділять з картками спільний порядок шарів.
  const maxZ = () => B().cards.reduce((m, c) => Math.max(m, c.z), ((B().x && B().x.media) || []).reduce((m, o) => Math.max(m, +o.z || 0), 0));
  const snapN = (n) => (S.prefs.snap ? Math.round(n / GRID) * GRID : Math.round(n));

  function toast(s) {
    const t = $('#toast');
    t.textContent = s;
    t.classList.remove('off');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.add('off'), 2200);
  }

  // ─── Зміни ─────────────────────────────────────────────────────────────
  function dirty(ids) {
    const now = Date.now();
    let list = ids || [S.current];
    // Перша правка на демо-дошці: відтепер усі дошки пристрою — справжні, відправляємо всі.
    if (S.pristine) { list = [...new Set([...list, ...S.boards.map((b) => b.id)])]; S.pristine = false; }
    list.forEach((id) => { const b = S.boards.find((x) => x.id === id); if (b) b.t = now; });
    onChange(list);
  }
  const persist = () => onPersist();

  // ─── Історія ───────────────────────────────────────────────────────────
  const H = () => hist[S.current] || (hist[S.current] = { u: [], r: [] });
  const snapB = () => JSON.stringify({ cards: B().cards, strokes: B().strokes, x: B().x, log: S.log });
  function checkpoint() { const h = H(); h.u.push(snapB()); if (h.u.length > 150) h.u.shift(); h.r = []; dirty(); }
  function restore(s) {
    commitEdit();
    const o = JSON.parse(s), b = B();
    b.cards = o.cards; b.strokes = o.strokes; b.x = o.x || {}; S.log = o.log;
    if (sel && !findCard(sel)) sel = null;
    render(); dirty();
  }
  function undo() { const h = H(); if (!h.u.length) return toast(t('nothing.undo')); commitEdit(); h.r.push(snapB()); restore(h.u.pop()); }
  function redo() { const h = H(); if (!h.r.length) return; commitEdit(); h.u.push(snapB()); restore(h.r.pop()); }

  // ─── Рендер ────────────────────────────────────────────────────────────
  const strokeSVG = (s) => `<path class="s-${s.c}" stroke-width="${s.w}" d="${pathD(s.pts)}"/>`;
  function renderInk() { ink.innerHTML = B().strokes.map(strokeSVG).join(''); }
  function cardHTML(c) {
    return `<div class="card c-${c.c}${c.id === sel ? ' sel' : ''}${c.done ? ' done' : ''}" data-id="${c.id}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;z-index:${c.z}"><div class="md">${md(c.text)}</div>${c.done ? '<span class="badge">' + CHECK + '</span>' : ''}<span class="rz"></span></div>`;
  }
  function renderHidden() {
    const s = [...B().cards].sort((a, b) => a.z - b.z), cnt = {};
    let h = '';
    s.forEach((c, i) => {
      for (let j = s.length - 1; j > i; j--) {
        const o = s[j];
        if (o.x <= c.x && o.y <= c.y && o.x + o.w >= c.x + c.w && o.y + o.h >= c.y + c.h) {
          const k = (cnt[o.id] = (cnt[o.id] || 0) + 1);
          h += `<button class="peek c-${c.c}" data-id="${c.id}" style="left:${o.x + 14 + (k - 1) * 32}px;top:${o.y - 12}px;z-index:${o.z}" title="${t('peek')}" aria-label="${t('peek.a')}"></button>`;
          break;
        }
      }
    });
    marks.innerHTML = h;
  }
  function updEmpty() { $('#empty').hidden = !isEmptyBoard(B()); }
  function render() {
    commitEdit();
    const b = B();
    cardsEl.innerHTML = b.cards.map(cardHTML).join('');
    renderInk(); renderHidden(); updEmpty();
    $('#bname').textContent = b.name;
    document.title = b.name + ' — ' + t('brand');
    applyView();
    updSw();
    emit('render');
  }
  function posCard(c) {
    const el = cardEl(c.id);
    if (el) { el.style.left = c.x + 'px'; el.style.top = c.y + 'px'; el.style.width = c.w + 'px'; el.style.height = c.h + 'px'; }
    renderHidden(); ctx(); emit('render');
  }

  // ─── Вигляд ────────────────────────────────────────────────────────────
  const calcFit = (b) => fitView(b, innerWidth, innerHeight);
  function applyView() {
    const b = B();
    if (!b.view) b.view = calcFit(b);
    const v = b.view, gz = GRID * v.z;
    world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
    stage.style.backgroundSize = `${gz}px ${gz}px`;
    stage.style.backgroundPosition = `${v.x - gz / 2}px ${v.y - gz / 2}px`;
    stage.classList.toggle('nogrid', !S.prefs.snap || gz < 9);
    $('#zv').textContent = Math.round(v.z * 100) + '%';
    $('#gbtn').classList.toggle('on', S.prefs.snap);
    ctx();
  }
  const toWorld = (x, y) => { const v = B().view; return [(x - v.x) / v.z, (y - v.y) / v.z]; };
  function zoomAt(sx, sy, nz) {
    const v = B().view;
    nz = clamp(nz, 0.2, 3);
    v.x = sx - ((sx - v.x) * nz) / v.z; v.y = sy - ((sy - v.y) * nz) / v.z; v.z = nz;
    applyView(); persist();
  }
  const zoomBy = (f) => zoomAt(innerWidth / 2, innerHeight / 2, B().view.z * f);
  function fit() { B().view = calcFit(B()); applyView(); persist(); }
  /** Плавно зсунути вигляд на (dx, dy) пікселів екрана. */
  function panBy(dx, dy) {
    const v = B().view, x0 = v.x, y0 = v.y, t0 = performance.now(), D = 280;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3), cur = B().view;
      cur.x = x0 + dx * e; cur.y = y0 + dy * e; applyView();
      if (k < 1) requestAnimationFrame(step); else persist();
    };
    requestAnimationFrame(step);
  }
  function centerOn(c) {
    const v = B().view, z = Math.max(v.z, 0.8);
    B().view = { z, x: innerWidth / 2 - (c.x + c.w / 2) * z, y: innerHeight / 2 - (c.y + c.h / 2) * z };
    applyView(); persist();
  }

  // ─── Виділення й редагування ───────────────────────────────────────────
  function select(id) {
    if (id) {
      const c = findCard(id), m = maxZ();
      if (!c) return;
      if (sel === id && c.z === m) return;
      if (c.z !== m) c.z = m + 1;
    } else if (sel === null) return;
    sel = id; render(); persist();
  }
  function ctx() {
    const el = $('#ctx'), c = sel && findCard(sel);
    if (!c || (tool !== 'select' && tool !== 'card') || (g && g.moved)) { el.hidden = true; $('#addm').hidden = true; return; }
    const v = B().view, x = v.x + c.x * v.z, y = v.y + c.y * v.z;
    el.hidden = false;
    const bw = el.offsetWidth, bh = el.offsetHeight;
    let top = y - bh - 14;
    if (top < 64) top = Math.min(y + c.h * v.z + 14, innerHeight - bh - 80);
    el.style.left = clamp(x + (c.w * v.z) / 2 - bw / 2, 8, innerWidth - bw - 8) + 'px';
    el.style.top = Math.max(64, top) + 'px';
    el.querySelectorAll('.sw').forEach((s) => s.classList.toggle('on', s.dataset.c === c.c));
    $('#cdone').classList.toggle('on', c.done);
    const a = $('#addm');
    if (!a.hidden) {
      const r = $('#cadd').getBoundingClientRect();
      a.style.left = clamp(r.left, 8, innerWidth - 208) + 'px';
      a.style.top = (r.bottom + 8 + 150 > innerHeight ? r.top - 158 : r.bottom + 8) + 'px';
    }
  }
  function startEdit(c) {
    if (!c) return;
    if (editing) commitEdit();
    if (tool !== 'select') setTool('select');
    const el = cardEl(c.id);
    if (!el) return;
    editing = { id: c.id, orig: c.text, snap: snapB() };
    el.classList.add('editing');
    el.querySelector('.md').hidden = true;
    const ta = document.createElement('textarea');
    ta.className = 'ed'; ta.value = c.text; ta.spellcheck = true; ta.setAttribute('aria-label', t('card.text'));
    ta.placeholder = t('card.ph');
    el.appendChild(ta);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    ta.addEventListener('input', () => { c.text = ta.value; dirty(); });
    ta.addEventListener('blur', () => { if (editing && editing.id === c.id) render(); });
    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); ta.blur(); }
      else if (ev.key === 'Enter' && !ev.shiftKey) cont(ta, ev);
    });
    ctx();
  }
  function cont(ta, ev) {
    const s = ta.selectionStart, v = ta.value, ls = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(ls, s);
    const m = line.match(/^(\s*)([-*] \[[ xX]\] |[-*•] |(\d+)[.)] )/);
    if (!m) return;
    ev.preventDefault();
    if (line === m[0]) { ta.value = v.slice(0, ls) + v.slice(s); ta.selectionStart = ta.selectionEnd = ls; }
    else ta.setRangeText('\n' + m[1] + (m[3] ? +m[3] + 1 + '. ' : m[2].replace(/\[[xX]\]/, '[ ]')), s, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input'));
  }
  function commitEdit() {
    if (!editing) return;
    const e = editing;
    editing = null;
    const c = findCard(e.id);
    if (c && c.text !== e.orig) { const h = H(); h.u.push(e.snap); h.r = []; autoDone(S, c); dirty(); }
    setTimeout(idle);
  }
  function insert(k) {
    const c = findCard(sel);
    if (!c) return;
    if (!editing || editing.id !== c.id) startEdit(c);
    const ta = cardEl(c.id) && cardEl(c.id).querySelector('textarea');
    if (!ta) return;
    const s = ta.selectionStart, v = ta.value, pre = s > 0 && v[s - 1] !== '\n' ? '\n' : '';
    ta.setRangeText(pre + { h: '## ', t: '- [ ] ', d: '---\n' }[k], s, ta.selectionEnd, 'end');
    ta.focus(); ta.dispatchEvent(new Event('input'));
    $('#addm').hidden = true;
  }
  function newCard(r) {
    checkpoint();
    const c = { id: uid(), x: r.x, y: r.y, w: Math.max(120, r.w), h: Math.max(72, r.h), c: S.prefs.cc, z: maxZ() + 1, text: '', done: false, doneAt: null };
    B().cards.push(c);
    sel = c.id; setTool('select'); render(); startEdit(c);
    return c;
  }
  function dup() {
    const c = sel && findCard(sel);
    if (!c) return;
    checkpoint();
    const n = { ...c, id: uid(), x: c.x + GRID, y: c.y + GRID, z: maxZ() + 1, done: false, doneAt: null };
    B().cards.push(n); sel = n.id; render();
  }
  function del() {
    const c = sel && findCard(sel);
    if (!c) return;
    checkpoint(); editing = null;
    B().cards = B().cards.filter((x) => x !== c);
    emit('cardDeleted', c.id);
    sel = null; render(); dirty();
    toast(t('card.deleted'));
  }
  function toggleTodo(c, i) {
    c.text = toggleTodoLine(c.text, i);
    const was = c.done;
    autoDone(S, c);
    if (!was && c.done) toast(t('card.done'));
  }

  // ─── Інструменти ───────────────────────────────────────────────────────
  function setTool(t) {
    tool = t;
    document.body.dataset.tool = t;
    document.querySelectorAll('#bar [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    if (t !== 'select' && editing) render();
    $('#ecur').hidden = t !== 'eraser';
    updSw(); ctx(); emit('tool', t);
  }
  function updSw() {
    if (!S) return;
    const cur = tool === 'marker' ? S.prefs.pc : S.prefs.cc;
    document.querySelectorAll('#sws .sw').forEach((s) => s.classList.toggle('on', s.dataset.c === cur));
    const pw = $('#pw');
    pw.hidden = tool !== 'marker';
    pw.firstChild.style.width = pw.firstChild.style.height = S.prefs.pw + 4 + 'px';
    $('#sws').title = tool === 'marker' ? t('marker.color') : t('card.color');
  }
  const swHTML = COLORS.map((c) => `<button class="sw" data-c="${c}" title="${cname(c)}" aria-label="${cname(c)}"><i class="c-${c}"></i></button>`).join('');
  $('#sws').innerHTML = swHTML;
  $('#csw').innerHTML = swHTML;

  // ─── Жести ─────────────────────────────────────────────────────────────
  function eraseAt(x, y) {
    const b = B(), r = 10 / b.view.z;
    const keep = b.strokes.filter((s) => { const p = s.pts; for (let i = 0; i < p.length; i++) if (dseg(x, y, p[i], p[i + 1] || p[i]) < r + s.w / 2) return false; return true; });
    if (keep.length !== b.strokes.length) { if (!g.hit) { checkpoint(); g.hit = true; } b.strokes = keep; renderInk(); updEmpty(); }
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  stage.addEventListener('pointerdown', (e) => {
    if (!S) return;
    autoFit = false;
    if (e.target.closest('textarea,a')) return;
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      if (g && g.type === 'stroke') { B().strokes.pop(); H().u.pop(); renderInk(); }
      const [a, b] = [...ptrs.values()];
      g = { type: 'pinch', d: dist(a, b) || 1, m: mid(a, b), v: { ...B().view } };
      return;
    }
    if (ptrs.size > 2) return;
    if (editing && !e.target.closest('.card.editing')) render();
    const v = B().view;
    if (e.button === 1 || space) { e.preventDefault(); g = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y }; stage.classList.add('panning'); return; }
    if (e.button !== 0) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (!CORE_TOOLS.includes(tool)) { const r = emit('toolDown', { e, wx, wy, card: e.target.closest('.card') }); if (r) { g = { type: 'plugin' }; return; } }
    if (tool === 'marker') {
      checkpoint();
      const s = { id: uid(), c: S.prefs.pc, w: S.prefs.pw, pts: [[r1(wx), r1(wy)]] };
      B().strokes.push(s);
      ink.insertAdjacentHTML('beforeend', strokeSVG(s));
      g = { type: 'stroke', s, el: ink.lastElementChild };
      updEmpty();
      return;
    }
    if (tool === 'eraser') { g = { type: 'erase', hit: false }; eraseAt(wx, wy); return; }
    const pk = e.target.closest('.peek');
    if (pk) { const c = findCard(pk.dataset.id); if (c) { c.z = maxZ() + 1; sel = c.id; render(); persist(); } return; }
    const ce = e.target.closest('.card');
    if (ce) {
      const c = findCard(ce.dataset.id);
      if (!c) return;
      if (emit('cardDown', { e, card: c })) return;
      const td = e.target.closest('.todo');
      if (td && e.target.tagName === 'I') { checkpoint(); toggleTodo(c, +td.dataset.l); sel = c.id; render(); dirty(); return; }
      if (e.target.classList.contains('rz')) { select(c.id); g = { type: 'resize', c, sx: wx, sy: wy, w: c.w, h: c.h, moved: false }; return; }
      const now = Date.now();
      if (last.id === c.id && now - last.t < 380 && !(editing && editing.id === c.id)) { last = {}; select(c.id); startEdit(findCard(c.id)); return; }
      last = { id: c.id, t: now };
      if (editing && editing.id === c.id) return;
      select(c.id);
      g = { type: 'move', c, dx: wx - c.x, dy: wy - c.y, sx: e.clientX, sy: e.clientY, moved: false };
      return;
    }
    if (tool === 'card') { g = { type: 'create', x0: snapN(wx), y0: snapN(wy), r: null }; return; }
    if (emit('stageDown', { e, wx, wy })) { g = { type: 'plugin' }; return; }
    select(null);
    g = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
    stage.classList.add('panning');
  });
  addEventListener('pointermove', (e) => {
    if (!S) return;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (tool === 'eraser') { const c = $('#ecur'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }
    if (!g) return;
    const v = B().view;
    if (g.type === 'plugin') { const [wx, wy] = toWorld(e.clientX, e.clientY); emit('toolMove', { e, wx, wy }); return; }
    if (g.type === 'pinch') {
      const p = [...ptrs.values()];
      if (p.length < 2) return;
      const m = mid(p[0], p[1]), nz = clamp((g.v.z * dist(p[0], p[1])) / g.d, 0.2, 3);
      v.z = nz; v.x = m[0] - ((g.m[0] - g.v.x) * nz) / g.v.z; v.y = m[1] - ((g.m[1] - g.v.y) * nz) / g.v.z;
      applyView(); return;
    }
    if (g.type === 'pan') { v.x = g.vx + e.clientX - g.sx; v.y = g.vy + e.clientY - g.sy; applyView(); return; }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (g.type === 'stroke') {
      const p = g.s.pts;
      // Shift — рівна лінія: напрям (горизонталь, вертикаль чи діагональ) береться з перших пікселів руху
      // від точки, де затиснули Shift. Відпустили Shift — лінія фіксується, далі малюється вільно.
      if (e.shiftKey) {
        if (!g.st) g.st = { base: p.length, a: p[p.length - 1], dir: null };
        const st = g.st, dx = wx - st.a[0], dy = wy - st.a[1];
        if (!st.dir) {
          if (Math.hypot(dx, dy) * v.z < 8) return;
          st.dir = lineDir(dx, dy);
        }
        const len = dx * st.dir[0] + dy * st.dir[1];
        p.length = st.base;
        p.push([r1(st.a[0] + st.dir[0] * len), r1(st.a[1] + st.dir[1] * len)]);
        g.el.setAttribute('d', pathD(p)); return;
      }
      g.st = null;
      const l = p[p.length - 1];
      if (Math.hypot(wx - l[0], wy - l[1]) * v.z < 1.5) return;
      if (p.length < 5000) p.push([r1(wx), r1(wy)]);
      g.el.setAttribute('d', pathD(p)); return;
    }
    if (g.type === 'erase') { eraseAt(wx, wy); return; }
    if (g.type === 'create') {
      const x1 = snapN(wx), y1 = snapN(wy);
      g.r = { x: Math.min(g.x0, x1), y: Math.min(g.y0, y1), w: Math.abs(x1 - g.x0), h: Math.abs(y1 - g.y0) };
      Object.assign(ghost.style, { left: g.r.x + 'px', top: g.r.y + 'px', width: g.r.w + 'px', height: g.r.h + 'px' });
      ghost.hidden = false; return;
    }
    if (g.type === 'move') {
      if (!g.moved) { if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 4) return; checkpoint(); g.moved = true; }
      g.c.x = snapN(wx - g.dx); g.c.y = snapN(wy - g.dy); posCard(g.c); return;
    }
    if (g.type === 'resize') {
      if (!g.moved) { checkpoint(); g.moved = true; }
      g.c.w = Math.max(120, snapN(g.w + wx - g.sx)); g.c.h = Math.max(72, snapN(g.h + wy - g.sy)); posCard(g.c);
    }
  });
  function idle() { if (!editing && !g) onIdle(); }
  function up(e) {
    ptrs.delete(e.pointerId);
    if (!g) return;
    const t = g.type;
    if (t === 'pinch') { if (!ptrs.size) { g = null; persist(); idle(); } return; }
    stage.classList.remove('panning');
    if (t === 'plugin') { const [wx, wy] = toWorld(e.clientX, e.clientY); emit('toolUp', { e, wx, wy }); }
    if (t === 'pan') persist();
    if (t === 'stroke') { const p = g.s.pts; if (p.length === 1) p.push([p[0][0] + 0.1, p[0][1]]); dirty(); g = null; emit('ink'); }
    else if (t === 'erase' && g.hit) { dirty(); g = null; emit('ink'); }
    if (t === 'create') {
      ghost.hidden = true;
      const r = g.r && g.r.w >= GRID * 2 && g.r.h >= GRID * 2 ? g.r : { x: g.x0, y: g.y0, w: 264, h: 192 };
      g = null; newCard(r); return;
    }
    if ((t === 'move' || t === 'resize') && g.moved) { g = null; render(); dirty(); idle(); return; }
    g = null; ctx(); idle();
  }
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => {
    if (!S) return;
    autoFit = false;
    if (e.target.closest('textarea') && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const v = B().view;
    if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, v.z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01)));
    else { v.x -= e.deltaX; v.y -= e.deltaY; applyView(); persist(); }
  }, { passive: false });
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  // ─── Клавіатура ────────────────────────────────────────────────────────
  addEventListener('keydown', (e) => {
    if (!S || !$('#auth').hidden || !$('#dlg').hidden) return;
    if (e.target.closest('input,textarea')) return;
    if (emit('keydown', e)) return;
    const c = e.code, mod = e.ctrlKey || e.metaKey;
    if (mod) {
      if (c === 'KeyZ') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (c === 'KeyY') { e.preventDefault(); redo(); }
      else if (c === 'KeyD') { e.preventDefault(); dup(); }
      else if (c === 'KeyP') { e.preventDefault(); print(); }
      else if (c === 'Equal' || c === 'NumpadAdd') { e.preventDefault(); zoomBy(1.2); }
      else if (c === 'Minus' || c === 'NumpadSubtract') { e.preventDefault(); zoomBy(1 / 1.2); }
      else if (c === 'Digit0') { e.preventDefault(); zoomAt(innerWidth / 2, innerHeight / 2, 1); }
      return;
    }
    if (e.target.closest('button') && (c === 'Space' || c === 'Enter')) return;
    if (c === 'Space') { e.preventDefault(); if (!space) { space = true; stage.classList.add('space'); } return; }
    if (c === 'Digit1' && e.shiftKey) { fit(); return; }
    const et = extraTools.find((t) => t.code === c);
    if (et) { setTool(et.id); return; }
    if (c === 'Digit1') setTool('card');
    else if (c === 'Digit2') setTool('marker');
    else if (c === 'Digit3') setTool('eraser');
    else if (c === 'KeyV') setTool('select');
    else if (e.key === 'Escape') { hidePops(); if (tool === 'select') select(null); setTool('select'); }
    else if (c === 'KeyG') toggleSnap();
    else if ((c === 'Delete' || c === 'Backspace') && sel) { e.preventDefault(); del(); }
    else if (c === 'Enter' && sel) { e.preventDefault(); startEdit(findCard(sel)); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; stage.classList.remove('space'); } });
  function toggleSnap() { S.prefs.snap = !S.prefs.snap; applyView(); dirty([]); toast(S.prefs.snap ? t('snap.on') : t('snap.off')); }

  // ─── Панелі ────────────────────────────────────────────────────────────
  function hidePops() { document.querySelectorAll('.pop').forEach((p) => (p.hidden = true)); }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.pop,[data-pop]')) hidePops(); }, true);
  const toggle = (id, fn) => { const p = $(id), open = p.hidden; hidePops(); if (open) { fn && fn(); p.hidden = false; } };
  $('#bar').addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]');
    if (t) setTool(t.dataset.tool);
    const s = e.target.closest('#sws .sw');
    if (s) { if (tool === 'marker') S.prefs.pc = s.dataset.c; else S.prefs.cc = s.dataset.c; updSw(); dirty([]); }
  });
  $('#pw').onclick = () => { S.prefs.pw = PENS[(PENS.indexOf(S.prefs.pw) + 1) % PENS.length]; updSw(); dirty([]); };
  $('#gbtn').onclick = toggleSnap;
  $('#cbtn').onclick = () => toggle('#chart', chart);
  $('#hbtn').onclick = () => toggle('#help');
  $('#bbtn').onclick = () => toggle('#bmenu', () => { trashView = false; delArm = null; boardsMenu(); });
  $('#undo').onclick = undo;
  $('#redo').onclick = redo;
  $('#zi').onclick = () => zoomBy(1.2);
  $('#zo').onclick = () => zoomBy(1 / 1.2);
  $('#zv').onclick = () => zoomAt(innerWidth / 2, innerHeight / 2, 1);
  $('#zf').onclick = fit;
  $('#enew').onclick = () => { const [x, y] = toWorld(innerWidth / 2, innerHeight / 2); newCard({ x: snapN(x - 132), y: snapN(y - 96), w: 264, h: 192 }); };
  ['#ctx', '#addm'].forEach((s) => $(s).addEventListener('pointerdown', (e) => e.preventDefault()));
  $('#csw').addEventListener('click', (e) => {
    const s = e.target.closest('.sw'), c = findCard(sel);
    if (!s || !c || c.c === s.dataset.c) return;
    checkpoint();
    c.c = s.dataset.c; S.prefs.cc = c.c;
    const el = cardEl(c.id);
    COLORS.forEach((k) => el.classList.remove('c-' + k));
    el.classList.add('c-' + c.c);
    renderHidden(); updSw(); ctx(); dirty();
  });
  $('#cadd').onclick = () => { const a = $('#addm'), open = a.hidden; hidePops(); a.hidden = !open; ctx(); };
  $('#addm').addEventListener('click', (e) => { const b = e.target.closest('[data-ins]'); if (b) insert(b.dataset.ins); });
  $('#cdone').onclick = () => { const c = findCard(sel); if (!c) return; checkpoint(); setDone(S, c, !c.done); render(); dirty(); if (c.done) toast(t('card.done')); };
  $('#cdup').onclick = dup;
  $('#cdel').onclick = del;

  function chart() {
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
    const vals = days.map((d) => S.log[dayKey(d)] || 0), max = Math.max(1, ...vals), tot = vals.reduce((a, b) => a + b, 0);
    const N = t('days');
    $('#chart').innerHTML = `<div class="ch-h"><b>${tot}</b><span>${t('chart.total')}</span></div><div class="bars">${vals.map((v, i) => `<div class="bc${i === 6 ? ' today' : ''}"><span class="bv">${v || ''}</span><div class="bt"><i style="height:${(v / max) * 100}%"></i></div><span class="bd">${i === 6 ? t('chart.today') : N[days[i].getDay()]}</span></div>`).join('')}</div><p class="ch-n">${t('chart.note')}</p>`;
  }

  // ─── Дошки ─────────────────────────────────────────────────────────────
  const RESTORE = '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>';
  /** Кошик: видалені дошки, які ще можна відновити. */
  function trashMenu() {
    const now = Date.now(), list = (S.trash || []).filter((e) => trashUntil(e) > now);
    const lang = document.documentElement.lang || 'uk';
    const when = (e) => new Date(trashUntil(e)).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
    $('#bmenu').innerHTML = `<button class="bback" data-act="back">${BACK} ${t('trash.title')}</button>`
      + `<p class="thint">${t('trash.hint', { n: TRASH_DAYS })}</p>`
      + (list.length ? list.map((e) => `<div class="bi ti" data-id="${e.board.id}"><span class="bn"><b>${esc(e.board.name)}</b><small>${t('trash.until', { d: when(e) })}</small></span>`
        + `<button class="tb" data-act="restore" title="${t('trash.restore')}" aria-label="${t('trash.restore')}">${RESTORE}</button>`
        + (delArm === e.board.id ? `<button class="tb warn" data-act="purge">${t('trash.purge.q')}</button>` : `<button class="tb" data-act="purge" title="${t('trash.purge')}" aria-label="${t('trash.purge')}">${TRASH}</button>`)
        + '</div>').join('') : `<p class="tempty">${t('trash.empty')}</p>`);
  }
  function boardsMenu(renId) {
    const m = $('#bmenu');
    if (trashView && !renId) return trashMenu();
    trashView = false;
    m.innerHTML = S.boards.map((b) => `<div class="bi${b.id === S.current ? ' on' : ''}" data-id="${b.id}">${b.id === renId ? `<input value="${esc(b.name)}" maxlength="120" aria-label="${t('board.name')}">` : `<button class="bn" data-act="open">${esc(b.name)}</button><button class="tb" data-act="ren" title="${t('board.rename')}" aria-label="${t('board.rename')}">${PEN}</button>${S.boards.length > 1 ? (delArm === b.id ? `<button class="tb warn" data-act="del">${t('board.del.q')}</button>` : `<button class="tb" data-act="del" title="${t('del')}" aria-label="${t('board.del')}">${TRASH}</button>`) : ''}`}</div>`).join('') + (S.boards.length >= BOARD_LIMIT
      ? `<button class="bnew full" data-act="new" aria-disabled="true">${t('board.limit.btn', { n: BOARD_LIMIT })}<span class="bcount">${S.boards.length}/${BOARD_LIMIT}</span></button>`
      : `<button class="bnew" data-act="new">${PLUS} ${t('board.new')}<span class="bcount">${S.boards.length}/${BOARD_LIMIT}</span></button>`)
      + ((S.trash || []).length ? `<button class="btrash" data-act="trash">${TRASH} ${t('trash.title')}<span class="bcount">${S.trash.length}</span></button>` : '');
    const inp = m.querySelector('input');
    if (inp) {
      inp.focus(); inp.select();
      let fin = false;
      const done = () => {
        if (fin) return; fin = true;
        const b = S.boards.find((x) => x.id === renId), v = inp.value.trim().slice(0, 120);
        if (b && v && v !== b.name) { b.name = v; dirty([b.id]); }
        inp.remove(); $('#bname').textContent = B().name; boardsMenu();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { inp.value = ''; done(); } });
      inp.addEventListener('blur', done);
    }
  }
  function openBoard(id) { commitEdit(); sel = null; S.current = id; render(); persist(); }
  const canCreateBoard = () => S.boards.length < BOARD_LIMIT;
  function createBoard({ name = t('board.n', { n: S.boards.length + 1 }), cards = [], strokes = [], x = {} } = {}) {
    if (!canCreateBoard()) { toast(t('board.limit.msg', { n: BOARD_LIMIT })); return null; }
    const nb = { ...emptyBoard(name), cards, strokes, x };
    S.boards.push(nb);
    dirty([nb.id]); openBoard(nb.id);
    return nb;
  }
  function deleteBoard(id) {
    const gone = S.boards.find((x) => x.id === id), now = Date.now();
    if (gone) putTrash(S, gone, now); // 30 днів у кошику — можна відновити
    S.boards = S.boards.filter((x) => x.id !== id);
    S.tomb[id] = now;
    delete hist[id];
    if (S.current === id) openBoard(S.boards[0].id);
    dirty([id]);
    toast(t(gone && (S.trash || []).some((e) => e.board.id === id) ? 'trash.moved' : 'board.deleted'));
  }
  function restoreBoard(id) {
    const e = (S.trash || []).find((x) => x.board.id === id);
    if (!e) return;
    if (!canCreateBoard()) { toast(t('board.limit.msg', { n: BOARD_LIMIT })); return false; }
    dropTrash(S, id);
    delete S.tomb[id];
    S.boards.push({ ...e.board, t: Date.now(), view: null });
    dirty([id]);
    trashView = false;
    openBoard(id);
    toast(t('trash.restored'));
    return true;
  }
  function purgeBoard(id) {
    dropTrash(S, id);
    S.tomb[id] = Date.now();
    dirty([id]);
  }
  $('#bmenu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, id = b.closest('.bi') && b.closest('.bi').dataset.id;
    if (a !== 'del' && a !== 'purge') delArm = null;
    if (a === 'trash') { trashView = true; boardsMenu(); }
    else if (a === 'back') { trashView = false; boardsMenu(); }
    else if (a === 'restore') { if (restoreBoard(id)) hidePops(); else boardsMenu(); }
    else if (a === 'purge') { if (delArm !== id) { delArm = id; boardsMenu(); return; } delArm = null; purgeBoard(id); boardsMenu(); }
    else if (a === 'open') { openBoard(id); hidePops(); }
    else if (a === 'ren') boardsMenu(id);
    else if (a === 'del') { if (delArm !== id) { delArm = id; boardsMenu(); return; } delArm = null; deleteBoard(id); boardsMenu(); }
    else if (a === 'new') { if (!canCreateBoard()) { toast(t('board.limit.msg', { n: BOARD_LIMIT })); return; } hidePops(); if (emit('newBoard')) return; const nb = createBoard(); $('#bmenu').hidden = false; boardsMenu(nb.id); }
  });

  // ─── Діалоги ───────────────────────────────────────────────────────────
  let dlgResolve = null;
  function dialog({ title, body = '', buttons = [{ label: t('close'), value: null }], onOpen }) {
    const d = $('#dlg');
    $('#dlgt').textContent = title;
    $('#dlgb').innerHTML = body;
    $('#dlgf').innerHTML = buttons.map((b, i) => `<button class="btn${b.kind ? ' ' + b.kind : ''}" data-i="${i}">${esc(b.label)}</button>`).join('');
    d.hidden = false;
    hidePops();
    return new Promise((res) => {
      dlgResolve = (v) => { d.hidden = true; dlgResolve = null; res(v); };
      $('#dlgf').onclick = (e) => {
        const btn = e.target.closest('[data-i]');
        if (!btn) return;
        const b = buttons[+btn.dataset.i];
        if (b.action) { const r = b.action(); if (r === false) return; }
        dlgResolve(b.value);
      };
      const first = d.querySelector('input') || d.querySelector('.btn.pri') || d.querySelector('.btn');
      if (first) first.focus();
      if (onOpen) onOpen(d);
    });
  }
  $('#dlg').addEventListener('pointerdown', (e) => { if (e.target.id === 'dlg' && dlgResolve) dlgResolve(null); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && dlgResolve) dlgResolve(null); });

  // ─── Експорт / імпорт / друк ───────────────────────────────────────────
  function download(name, text, type = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function exportJSON() {
    commitEdit();
    const data = { app: 'eskiz', v: 2, exported: new Date().toISOString(), boards: S.boards.map((b) => ({ id: b.id, name: b.name, ...boardData(b) })), log: S.log, prefs: S.prefs, current: S.current };
    download(t('backup.file') + '-' + dayKey() + '.json', JSON.stringify(data, null, 1));
    toast(t('backup.done'));
  }
  function print() {
    commitEdit(); hidePops();
    const b = B(), keep = b.view;
    b.view = fitView(b, 1060, 700, { t: 10, b: 10, x: 10 });
    applyView();
    const restoreView = () => { b.view = keep; applyView(); removeEventListener('afterprint', restoreView); };
    addEventListener('afterprint', restoreView);
    setTimeout(() => { window.print(); setTimeout(restoreView, 500); }, 50);
  }

  addEventListener('resize', () => { if (!S) return; if (autoFit) { B().view = calcFit(B()); applyView(); } else ctx(); });

  // ─── Публічне API ──────────────────────────────────────────────────────
  const api = {
    get state() { return S; },
    board: B, findCard, cardEl, render, toast, dialog, hidePops, dirty, checkpoint, select, openBoard, createBoard, canCreateBoard,
    centerOn, panBy, setTool, toWorld, fit, on, emit, esc, uid, exportJSON, print, maxZ, snap: snapN, posCard,
    /** Поточний користувач (null — гість) і бекенд; встановлює main.js. */
    user: null, backend: null,
    /** Відкрити меню дошок з полем перейменування. */
    renameBoard(id) { hidePops(); $('#bmenu').hidden = false; boardsMenu(id); },
    get tool() { return tool; },
    get selected() { return sel; },
    world, stage,
    /** Додати інструмент у нижню панель. */
    addTool({ id, title, icon, code }) {
      extraTools.push({ id, code });
      $('#plugsep').hidden = false;
      $('#plugtools').insertAdjacentHTML('beforeend', `<button class="tb" data-tool="${id}" title="${esc(title)}" aria-label="${esc(title)}">${icon}</button>`);
    },
    /** Додати кнопку в нижню панель (дія, не інструмент). */
    addButton({ title, icon, onClick }) {
      $('#plugsep').hidden = false;
      const b = document.createElement('button');
      b.className = 'tb'; b.title = title; b.setAttribute('aria-label', title); b.innerHTML = icon; b.onclick = onClick;
      $('#plugtools').appendChild(b);
      return b;
    },
    load(state, { fitNow = false } = {}) {
      S = state; sel = null; editing = null; g = null;
      for (const k in hist) delete hist[k];
      autoFit = fitNow || !B().view;
      if (fitNow) B().view = null;
      render(); setTool('select');
    },
    /** Після змін із сервера: перемалювати без втрати поточного виду. */
    remoteApplied(ids) {
      if (!S) return;
      (ids || []).forEach((id) => delete hist[id]);
      if (!S.boards.some((b) => b.id === S.current)) S.current = S.boards[0].id;
      if (sel && !findCard(sel)) sel = null;
      if (!editing && !g) render();
      if (!$('#bmenu').hidden) boardsMenu();
    },
    isBusy: (id) => !!S && id === S.current && (!!editing || !!g),
    /** Прибрати дошки з екрана (після виходу чи видалення акаунта), щоб нічого не лишилось у сторінці. */
    unload() {
      editing = null; g = null; sel = null; S = null;
      cardsEl.innerHTML = ''; ink.innerHTML = ''; marks.innerHTML = '';
      $('#bname').textContent = ''; $('#ctx').hidden = true; $('#empty').hidden = true;
      hidePops();
      for (const k in hist) delete hist[k];
    },
    flushEdit: commitEdit,
  };
  return api;
}
