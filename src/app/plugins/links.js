// Бета: зв'язки-стрілки між картками й медіа, як у Figma: тягнете від точки на краю об'єкта до іншого,
// виділену стрілку можна вигинати (тягніть за лінію або за точки), двічі клацніть по згину — прибрати.
// Дані — board.x.links: {id, a, b, pts?: [[x, y], ...]}. Прод ці дані не бачить, але й не стирає.
import { currentLang } from '../i18n.js';
import { center, linkPoints, rotBox, roundedPath, nearestSeg, align, cleanPts } from './geom.js';
import { floatBar, onView, ICONS } from './float.js';

const L = {
  uk: {
    name: 'Зв’язки між картками',
    desc: 'Наведіть на картку чи картинку й тягніть від точки на краю до іншої — з’явиться стрілка. Виділену стрілку можна вигинати: тягніть за лінію або за точки; подвійне клацання по згину прибирає його. Інструмент «Зв’язок» (клавіша 4) теж працює.',
    tool: 'Зв’язок (4)', next: 'Тепер натисніть на картку чи картинку, до якої провести стрілку', del: 'Видалити стрілку', straight: 'Випрямити',
  },
  en: {
    name: 'Links between cards',
    desc: 'Hover a card or image and drag from a dot on its edge to another one — an arrow appears. Bend a selected arrow by dragging the line or its points; double-click a bend to remove it. The Link tool (key 4) works too.',
    tool: 'Link (4)', next: 'Now click the card or image to draw the arrow to', del: 'Delete arrow', straight: 'Straighten',
  },
}[currentLang()];
const ICON = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M10 7h3a3 3 0 0 1 3 3v4"/></svg>';
const NS = 'http://www.w3.org/2000/svg';
const f1 = (n) => Math.round(n * 10) / 10;

export default {
  id: 'links',
  name: L.name,
  desc: L.desc,
  setup(api) {
    const svg = document.createElementNS(NS, 'svg');
    svg.id = 'links';
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><g class="ls"></g><path class="tmp" hidden marker-end="url(#arr)"/><g class="hs"></g>';
    api.world.insertBefore(svg, api.world.querySelector('#ink'));
    const gL = svg.querySelector('.ls'), gH = svg.querySelector('.hs'), tmp = svg.querySelector('.tmp');
    const style = document.createElement('style');
    style.textContent = [
      '#links{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:2}',
      '#links path.l,#links path.tmp{fill:none;stroke:var(--ink);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;opacity:.75}',
      '#links path.tmp{stroke:var(--acc);opacity:1;stroke-dasharray:6 6}',
      '#links path.l.sel{stroke:var(--acc);opacity:1;stroke-width:3}',
      '#links path.hit{fill:none;stroke:transparent;stroke-linecap:round;pointer-events:stroke;cursor:pointer}',
      '#links .hs circle{pointer-events:all;fill:#fff;stroke:var(--acc)}',
      '#links .hs .cd{cursor:crosshair}#links .hs .cd:hover{fill:var(--acc)}',
      '#links .hs .wp{fill:var(--acc);stroke:#fff;cursor:move}',
      '#links .hs .mp{cursor:copy;opacity:.85}',
      '#links .hs .ep{cursor:grab}',
      'body[data-tool=marker] #links .hit,body[data-tool=eraser] #links .hit,body[data-tool=card] #links .hit{pointer-events:none}',
      '.lk-tgt{outline:calc(3px * var(--iz,1)) solid var(--acc)!important;outline-offset:calc(4px * var(--iz,1))}',
      '.card.from{outline:2px dashed var(--acc);outline-offset:3px}',
      'body[data-tool=links] .card{cursor:crosshair}',
    ].join('');
    document.head.appendChild(style);
    const bar = floatBar(api, 'lbar');

    let selLink = null, hover = null, drag = null, from = null, lastWp = { k: '', t: 0 };
    const links = () => (api.board().x.links ||= []);
    const zoom = () => (api.board().view ? api.board().view.z : 1);
    const mediaItems = (b = api.board()) => (api.media ? api.media.items(b) : ((b.x && b.x.media) || []).filter((m) => m && m.id && Number.isFinite(+m.w)));
    function objects() {
      const b = api.board(), m = new Map();
      for (const c of b.cards) m.set(c.id, c);
      for (const o of mediaItems(b)) m.set(o.id, rotBox(o));
      return m;
    }
    const domOf = (id) => api.cardEl(id) || document.querySelector('#media .media[data-id="' + id + '"]');
    /** Об'єкт (картка чи медіа) під курсором — поверх стрілок і ручок. */
    function objectAt(x, y) {
      for (const el of document.elementsFromPoint(x, y)) {
        const o = el.closest && el.closest('#cards .card, #media .media');
        if (o) return o.dataset.id;
      }
      return null;
    }

    // ─── Малювання ───────────────────────────────────────────────────────
    function draw() {
      if (!api.state) return;
      const b = api.board(), objs = objects();
      // Прибираємо зв'язки до видалених об'єктів (без запису в історію — undo поверне разом з об'єктом).
      if ((b.x.links || []).some((l) => !objs.has(l.a) || !objs.has(l.b))) b.x.links = b.x.links.filter((l) => objs.has(l.a) && objs.has(l.b));
      const z = zoom(), hw = 16 / z;
      gL.innerHTML = (b.x.links || []).map((l) => {
        const P = linkPoints(objs.get(l.a), objs.get(l.b), cleanPts(l.pts)), d = roundedPath(P, 16);
        return `<path class="l${l.id === selLink ? ' sel' : ''}" d="${d}" marker-end="url(#arr)"/><path class="hit" stroke-width="${f1(hw)}" data-id="${api.esc(l.id)}" d="${d}"/>`;
      }).join('');
      handles();
      placeBar();
    }
    const circ = (cls, x, y, r, data) => `<circle class="${cls}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" stroke-width="${f1(2 / zoom())}" ${data}/>`;
    function handles() {
      const z = zoom(), objs = objects();
      let h = '';
      const l = selLink && links().find((x) => x.id === selLink);
      if (l && !(drag && drag.type === 'new')) {
        const P = linkPoints(objs.get(l.a), objs.get(l.b), cleanPts(l.pts));
        h += circ('ep', P[0][0], P[0][1], 6 / z, 'data-w="a"') + circ('ep', P[P.length - 1][0], P[P.length - 1][1], 6 / z, 'data-w="b"');
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i], c = P[i + 1];
          if (Math.hypot(c[0] - a[0], c[1] - a[1]) * z > 46) h += circ('mp', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 4.5 / z, `data-i="${i}"`);
        }
        for (let i = 1; i < P.length - 1; i++) h += circ('wp', P[i][0], P[i][1], 6 / z, `data-i="${i - 1}"`);
      }
      // Точки для нової стрілки: на наведеному або виділеному об'єкті.
      const tid = drag || (api.media && api.media.dragging && api.media.dragging()) ? null : hover || api.selected || (api.media && api.media.selected());
      const t = tid && (api.tool === 'select' || api.tool === 'links') && objs.get(tid);
      if (t) {
        // Точки посередині сторін; у повернутої картинки — на її справжніх краях.
        const raw = (api.media && api.media.items().find((m) => m.id === tid)) || t, o = 16 / z, [cx, cy] = center(raw);
        const a = ((+raw.r || 0) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
        for (const [dx, dy] of [[0, -raw.h / 2 - o], [raw.w / 2 + o, 0], [0, raw.h / 2 + o], [-raw.w / 2 - o, 0]]) {
          h += circ('cd', cx + dx * co - dy * si, cy + dx * si + dy * co, 5.5 / z, `data-o="${api.esc(t.id)}"`);
        }
      }
      gH.innerHTML = h;
    }
    function placeBar() {
      const l = selLink && links().find((x) => x.id === selLink);
      if (!l || drag || api.tool !== 'select') { bar.hide(); return; }
      const objs = objects(), P = linkPoints(objs.get(l.a), objs.get(l.b), cleanPts(l.pts));
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), r = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      const btns = [];
      if (cleanPts(l.pts).length) btns.push({ a: 'straight', title: L.straight, icon: ICONS.straight });
      btns.push({ a: 'del', title: L.del, icon: ICONS.trash });
      bar.show(btns, r);
    }
    api.on('render', draw);
    onView(api, () => draw());
    bar.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'), l = selLink && links().find((x) => x.id === selLink);
      if (!a || !l) return;
      api.checkpoint();
      if (a.dataset.a === 'del') { api.board().x.links = links().filter((x) => x !== l); selLink = null; }
      else delete l.pts;
      api.render();
    });

    function selectLink(id) {
      selLink = id;
      if (id) { if (api.selected) api.select(null); api.emit('pluginSelect', 'links'); }
      draw();
    }
    api.on('pluginSelect', (k) => { if (k !== 'links' && selLink) { selLink = null; draw(); } });
    api.on('cardDown', () => { if (selLink) { selLink = null; draw(); } });
    api.on('cardDeleted', () => draw());

    // Наведення: показати точки для протягування стрілки.
    addEventListener('pointermove', (e) => {
      if (!api.state || drag) return;
      let h = hover;
      if (e.buttons) h = null;
      else if (e.target.closest && e.target.closest('#links .cd')) return;
      else { const o = e.target.closest && e.target.closest('#cards .card, #media .media'); h = o ? o.dataset.id : null; }
      if (h !== hover) { hover = h; handles(); }
    }, { passive: true });

    // ─── Інструмент «Зв'язок» ────────────────────────────────────────────
    api.addTool({ id: 'links', title: L.tool, icon: ICON, code: 'Digit4' });
    const clearFrom = () => { from = null; document.querySelectorAll('.card.from, .media.from').forEach((e) => e.classList.remove('from')); };
    api.on('tool', (t) => { if (t !== 'links') clearFrom(); if (t !== 'select' && selLink) selLink = null; draw(); });

    function addLink(a, b, pts) {
      if (!a || !b || a === b) return null;
      if (links().some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return null;
      api.checkpoint();
      const l = { id: api.uid(), a, b };
      if (pts && pts.length) l.pts = pts;
      links().push(l);
      return l;
    }
    const setTgt = (id) => {
      document.querySelectorAll('.lk-tgt').forEach((e) => e.classList.remove('lk-tgt'));
      const el = id && domOf(id);
      if (el) el.classList.add('lk-tgt');
    };

    /** Натискання на ручку чи лінію (у будь-якому інструменті, де вони видимі). */
    function handleDown(e, wx, wy) {
      const t = e.target;
      if (!t.closest) return false;
      const cd = t.closest('#links .cd');
      if (cd) { drag = { type: 'new', a: cd.dataset.o, x: wx, y: wy, over: null }; hover = null; draw(); return true; }
      const l = selLink && links().find((x) => x.id === selLink);
      const wp = t.closest('#links .wp');
      if (wp && l) {
        const k = l.id + ':' + wp.dataset.i;
        if (lastWp.k === k && Date.now() - lastWp.t < 350) {
          lastWp = { k: '', t: 0 };
          api.checkpoint();
          l.pts = cleanPts(l.pts).filter((_, i) => i !== +wp.dataset.i);
          if (!l.pts.length) delete l.pts;
          api.render();
          return true;
        }
        lastWp = { k, t: Date.now() };
        drag = { type: 'pt', l, i: +wp.dataset.i, moved: false, cx: e.clientX, cy: e.clientY };
        return true;
      }
      const mp = t.closest('#links .mp');
      if (mp && l) { drag = { type: 'pull', l, seg: +mp.dataset.i, moved: false, cx: e.clientX, cy: e.clientY }; return true; }
      const ep = t.closest('#links .ep');
      if (ep && l) { drag = { type: 'end', l, w: ep.dataset.w, x: wx, y: wy, over: null, moved: false, cx: e.clientX, cy: e.clientY }; draw(); return true; }
      const hit = t.closest('#links path.hit');
      if (hit) {
        const id = hit.dataset.id;
        if (selLink !== id) selectLink(id);
        const ln = links().find((x) => x.id === id), objs = objects();
        if (ln) {
          const P = linkPoints(objs.get(ln.a), objs.get(ln.b), cleanPts(ln.pts));
          drag = { type: 'pull', l: ln, seg: nearestSeg(P, wx, wy), moved: false, cx: e.clientX, cy: e.clientY };
        }
        return true;
      }
      return false;
    }

    api.on('stageDown', ({ e, wx, wy }) => {
      if (handleDown(e, wx, wy)) return true;
      if (selLink) { selLink = null; draw(); }
    });
    api.on('toolDown', ({ e, wx, wy }) => {
      if (api.tool !== 'links') return;
      if (handleDown(e, wx, wy)) return true;
      const id = objectAt(e.clientX, e.clientY);
      if (!id) { clearFrom(); if (selLink) { selLink = null; draw(); } return true; }
      if (from && from !== id) { const ok = addLink(from, id); clearFrom(); if (ok) api.render(); return true; }
      drag = { type: 'new', a: id, x: wx, y: wy, over: null, tool: true, cx: e.clientX, cy: e.clientY, moved: false };
      return true;
    });

    api.on('toolMove', ({ e, wx, wy }) => {
      if (!drag) return;
      const d = drag, objs = objects();
      if (!d.moved && d.cx !== undefined) { if (Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 4) return true; d.moved = true; }
      if (d.type === 'new' || d.type === 'end') {
        d.x = wx; d.y = wy;
        const keep = d.type === 'new' ? d.a : d.w === 'a' ? d.l.b : d.l.a;
        const o = objectAt(e.clientX, e.clientY);
        d.over = o && o !== keep ? o : null;
        setTgt(d.over);
        const K = objs.get(keep);
        if (!K) return true;
        const pts = d.type === 'end' ? cleanPts(d.l.pts) : [];
        const T = d.over ? objs.get(d.over) : { x: wx, y: wy, w: 0, h: 0 };
        const P = linkPoints(K, T, d.type === 'end' && d.w === 'b' ? pts : d.type === 'end' ? [...pts].reverse() : []);
        tmp.setAttribute('d', roundedPath(P, 16));
        tmp.removeAttribute('hidden');
        return true;
      }
      if (d.type === 'pull' || d.type === 'pt') {
        if (d.type === 'pull') { // перший рух по лінії — вставляємо новий згин у цьому відрізку
          api.checkpoint();
          const pts = cleanPts(d.l.pts);
          pts.splice(d.seg, 0, [wx, wy]);
          d.l.pts = pts; d.type = 'pt'; d.i = d.seg;
        } else if (!d.cp) { api.checkpoint(); }
        d.cp = true;
        const pts = cleanPts(d.l.pts), A = objs.get(d.l.a), B = objs.get(d.l.b);
        const prev = d.i > 0 ? pts[d.i - 1] : A && center(A), next = d.i < pts.length - 1 ? pts[d.i + 1] : B && center(B);
        pts[d.i] = align([wx, wy], [prev, next].filter(Boolean), 10 / zoom()).map((n) => Math.round(n));
        d.l.pts = pts;
        draw();
        return true;
      }
    });
    api.on('toolUp', () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      tmp.setAttribute('hidden', '');
      setTgt(null);
      if (d.type === 'new') {
        if (!d.moved && d.tool) { from = d.a; const el = domOf(d.a); if (el) el.classList.add('from'); api.toast(L.next); draw(); return true; }
        const l = d.over && addLink(d.a, d.over);
        if (l) { selLink = l.id; api.emit('pluginSelect', 'links'); api.render(); } else draw();
        return true;
      }
      if (d.type === 'end') {
        if (d.over) {
          const other = d.w === 'a' ? d.l.b : d.l.a;
          if (d.over !== other && !links().some((x) => x !== d.l && ((x.a === d.over && x.b === other) || (x.b === d.over && x.a === other)))) {
            api.checkpoint();
            d.l[d.w] = d.over;
            api.render();
            return true;
          }
        }
        draw();
        return true;
      }
      if (d.cp) api.dirty();
      draw();
      return true;
    });
    api.on('keydown', (e) => {
      if (!selLink) return;
      if (e.code === 'Delete' || e.code === 'Backspace') {
        e.preventDefault();
        api.checkpoint();
        api.board().x.links = links().filter((l) => l.id !== selLink);
        selLink = null;
        api.render();
        return true;
      }
      if (e.key === 'Escape') { selLink = null; draw(); return true; }
    });
  },
};
