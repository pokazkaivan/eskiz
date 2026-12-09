// Бета: медіа-стікери. Картинки з товстим білим контуром (як у наліпки), їх можна рухати й масштабувати.
// Дані — board.x.media: {id, f, u, x, y, w, h, z}. f — файл, u — власник (id користувача; null — лише на цьому пристрої).
// Файли: кеш у IndexedDB на пристрої + приватний бакет Supabase Storage {u}/{f}.
import { currentLang } from '../i18n.js';
import { floatBar, onView, ICONS } from './float.js';

const L = {
  uk: {
    name: 'Медіа-стікери',
    desc: 'Кнопка «Додати картинку», перетягування файлів на дошку або вставка (Ctrl+V). Картинка стає наліпкою з білим контуром: тягніть, щоб перемістити, кут — щоб змінити розмір.',
    add: 'Додати картинку', adding: 'Додаю картинку…', big: 'Файл завеликий (до 40 МБ)', bad: 'Не вдалося відкрити цю картинку',
    del: 'Видалити', dup: 'Дублювати', back: 'На задній план', deleted: 'Картинку видалено', missing: 'Картинка недоступна на цьому пристрої', drop: 'Відпустіть, щоб додати на дошку',
  },
  en: {
    name: 'Media stickers',
    desc: 'An “Add image” button, drag files onto the board, or paste (Ctrl+V). The image becomes a sticker with a white outline: drag to move, use the corner to resize.',
    add: 'Add image', adding: 'Adding image…', big: 'File is too large (up to 40 MB)', bad: 'Couldn’t open this image',
    del: 'Delete', dup: 'Duplicate', back: 'Send to back', deleted: 'Image deleted', missing: 'Image isn’t available on this device', drop: 'Drop to add to the board',
  },
}[currentLang()];
const ICON = '<svg viewBox="0 0 24 24"><path d="M14 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V10"/><circle cx="9.5" cy="9.5" r="1.6"/><path d="M20 15.5l-4.5-4.5L6 20.5M18 2.5v6M15 5.5h6"/></svg>';

const RX_F = /^[a-z0-9_-]{1,64}\.(webp|png)$/, RX_ID = /^[a-z0-9_-]{1,64}$/i;
const MAX_IN = 40 * 1024 * 1024, MAX_PX = 1600, VIEW = 320, MIN = 40;
const num = (n) => Number.isFinite(+n);
/** Лише коректні елементи з даних (дані можуть прийти з іншої версії чи бути пошкоджені). */
export const okItem = (m) => m && typeof m === 'object' && RX_ID.test(m.id) && RX_F.test(m.f) && (m.u == null || RX_ID.test(m.u)) &&
  num(m.x) && num(m.y) && num(m.w) && num(m.h) && m.w > 0 && m.h > 0;

// ─── IndexedDB: файли на пристрої ────────────────────────────────────────
let dbp = null;
const db = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open('eskiz-media', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('blobs');
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));
async function idb(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('blobs', mode), rq = fn(tx.objectStore('blobs'));
    tx.oncomplete = () => res(rq && rq.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}
const idbGet = (k) => idb('readonly', (s) => s.get(k)).catch(() => null);
const idbPut = (k, v) => idb('readwrite', (s) => s.put(v, k));

// ─── Картинка → наліпка ─────────────────────────────────────────────────
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* спробуємо через <img> */ }
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toBlob = (cv, type, q) => new Promise((r) => cv.toBlob(r, type, q));
function hasAlpha(src) {
  const c = canvas(48, 48), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 245) return true;
  return false;
}
/** Зменшує, додає білий контур (по формі для PNG з прозорістю, заокруглений для фото) і стискає. */
export async function makeSticker(file) {
  const src = await decode(file);
  const sw = src.width, sh = src.height;
  if (!sw || !sh) throw new Error('empty image');
  const k = Math.min(1, MAX_PX / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const b = Math.round(Math.max(10, Math.max(w, h) * 0.035)), W = w + 2 * b, H = h + 2 * b;
  const cv = canvas(W, H), ctx = cv.getContext('2d');
  if (!hasAlpha(src)) {
    const r = Math.round(Math.min(w, h) * 0.05);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.roundRect(0, 0, W, H, r + b); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(b, b, w, h, r); ctx.clip();
    ctx.drawImage(src, b, b, w, h);
    ctx.restore();
  } else {
    // Біла «тінь» форми, розширена на b у всі боки, — контур наліпки по краю вирізаного об'єкта.
    const sil = canvas(w, h), s = sil.getContext('2d');
    s.drawImage(src, 0, 0, w, h);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = '#fff'; s.fillRect(0, 0, w, h);
    for (const rad of [b, b * 0.66, b * 0.33]) for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      ctx.drawImage(sil, b + Math.cos(a) * rad, b + Math.sin(a) * rad);
    }
    ctx.drawImage(src, b, b, w, h);
  }
  if (src.close) src.close();
  let blob = await toBlob(cv, 'image/webp', 0.86);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(cv, 'image/png');
  if (!blob) throw new Error('encode failed');
  return { blob, w: W, h: H };
}

export default {
  id: 'media',
  name: L.name,
  desc: L.desc,
  setup(api) {
    const style = document.createElement('style');
    style.textContent = [
      '#media .media{position:absolute;cursor:grab;touch-action:none}',
      '#media .media img{display:block;width:100%;height:100%;pointer-events:none;-webkit-user-drag:none;filter:drop-shadow(0 3px 8px rgba(0,0,0,.16)) drop-shadow(0 1px 1px rgba(0,0,0,.12))}',
      '#media .media.sel{outline:calc(2px * var(--iz,1)) solid var(--acc);outline-offset:calc(4px * var(--iz,1));border-radius:10px}',
      '#media .media.loading,#media .media.missing{border-radius:14px;background:rgba(127,127,127,.12);border:2px dashed var(--line)}',
      '#media .media.loading img,#media .media.missing img{visibility:hidden}',
      '#media .media.missing::after{content:"?";position:absolute;inset:0;display:grid;place-items:center;font-size:28px;color:var(--mut)}',
      '#media .mrz{position:absolute;right:calc(-9px * var(--iz,1));bottom:calc(-9px * var(--iz,1));width:calc(18px * var(--iz,1));height:calc(18px * var(--iz,1));border-radius:50%;background:#fff;border:calc(2px * var(--iz,1)) solid var(--acc);cursor:nwse-resize;display:none;box-sizing:border-box}',
      '#media .media.sel .mrz{display:block}',
      '#media .media.drop{animation:mdrop .5s cubic-bezier(.2,.8,.3,1.2)}',
      '@keyframes mdrop{0%{transform:translateY(-36px) scale(1.08) rotate(-5deg);opacity:0}55%{transform:translateY(3px) scale(.99) rotate(1deg);opacity:1}100%{transform:none}}',
      '@media (prefers-reduced-motion:reduce){#media .media.drop{animation:none}}',
      'body[data-tool=marker] #media .media,body[data-tool=eraser] #media .media{pointer-events:none}',
      'body[data-tool=links] #media .media{cursor:crosshair}',
      '#mdrop{position:fixed;inset:10px;z-index:40;border:3px dashed var(--acc);border-radius:22px;background:rgba(59,108,255,.08);display:grid;place-items:center;font-weight:600;font-size:18px;pointer-events:none}',
    ].join('');
    document.head.appendChild(style);
    const layer = document.createElement('div');
    layer.id = 'media';
    const cardsEl = api.world.querySelector('#cards');
    cardsEl.parentNode.insertBefore(layer, cardsEl); // #layer: спільний порядок z з картками, малюнок маркером згори

    const urls = new Map(), els = new Map(), fresh = new Set(), uploaded = new Set();
    let selId = null, drag = null;
    const items = (b = api.board()) => ((b.x && b.x.media) || []).filter(okItem);
    const find = (id) => items().find((m) => m.id === id);
    const bar = floatBar(api, 'mbar');

    // ─── Завантаження файлів ─────────────────────────────────────────────
    async function load(m) {
      const cur = urls.get(m.f);
      if (cur === 'loading' || typeof cur === 'string' || (cur && Date.now() - cur.fail < 15000)) return;
      urls.set(m.f, 'loading');
      try {
        const rec = await idbGet(m.f);
        let blob = rec && rec.blob;
        if (!blob && m.u && api.user && api.user.id === m.u && api.backend && api.backend.media) {
          blob = await api.backend.media.download(m.u + '/' + m.f);
          uploaded.add(m.f);
          idbPut(m.f, { blob, up: true }).catch(() => {});
        }
        if (!blob) throw new Error('missing');
        urls.set(m.f, URL.createObjectURL(blob));
      } catch {
        urls.set(m.f, { fail: Date.now() });
        setTimeout(() => api.state && draw(), 15500);
      }
      draw();
    }

    let upBusy = false, upT = 0;
    /** Відправити на сервер файли, які є лише на цьому пристрої (нові або додані гостем до входу). */
    async function uploadPending() {
      if (upBusy || !api.user || !api.backend || !api.backend.media || !api.state) return;
      upBusy = true;
      const uid = api.user.id, changed = new Set();
      try {
        for (const b of api.state.boards) for (const m of items(b)) {
          if ((m.u && m.u !== uid) || uploaded.has(m.f)) continue;
          const rec = await idbGet(m.f);
          if (!rec || !rec.blob) continue;
          if (!rec.up) {
            await api.backend.media.upload(uid + '/' + m.f, rec.blob);
            await idbPut(m.f, { blob: rec.blob, up: true });
          }
          uploaded.add(m.f);
          if (!m.u) { m.u = uid; changed.add(b.id); }
        }
      } catch (e) {
        console.warn('media upload', e);
        clearTimeout(upT); upT = setTimeout(uploadPending, 20000);
      } finally {
        upBusy = false;
        if (changed.size) api.dirty([...changed]);
      }
    }
    api.on('user', (u) => { if (u) setTimeout(uploadPending, 800); });
    addEventListener('online', () => uploadPending());
    let rT = 0;

    // ─── Малювання ───────────────────────────────────────────────────────
    function draw() {
      if (!api.state) return;
      const list = items(), seen = new Set();
      for (const m of list) {
        seen.add(m.id);
        let el = els.get(m.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'media';
          el.dataset.id = m.id;
          el.innerHTML = '<img alt="" draggable="false"><span class="mrz"></span>';
          layer.appendChild(el);
          els.set(m.id, el);
          if (fresh.delete(m.id)) { el.classList.add('drop'); el.addEventListener('animationend', () => el.classList.remove('drop'), { once: true }); }
        }
        Object.assign(el.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px', zIndex: String(+m.z || 1) });
        el.classList.toggle('sel', m.id === selId);
        const u = urls.get(m.f), img = el.firstChild;
        if (typeof u === 'string' && u !== 'loading') {
          if (img.getAttribute('src') !== u) img.src = u;
          el.classList.remove('loading', 'missing'); el.removeAttribute('title');
        } else if (u && u.fail) {
          el.classList.remove('loading'); el.classList.add('missing'); el.title = L.missing;
          load(m);
        } else { el.classList.add('loading'); load(m); }
      }
      for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
      if (selId && !seen.has(selId)) selId = null;
      placeBar();
      clearTimeout(rT); rT = setTimeout(uploadPending, 3000);
    }
    function placeBar() {
      const m = selId && find(selId);
      if (!m || drag || api.tool !== 'select') { bar.hide(); return; }
      bar.show([{ a: 'back', title: L.back, icon: ICONS.back }, { a: 'dup', title: L.dup, icon: ICONS.dup }, { a: 'del', title: L.del, icon: ICONS.trash }], m);
    }
    api.on('render', draw);
    onView(api, () => placeBar());

    // ─── Виділення й дії ─────────────────────────────────────────────────
    function setSel(id) {
      if (id === selId) return;
      selId = id;
      if (id) { if (api.selected) api.select(null); api.emit('pluginSelect', 'media'); }
      draw();
    }
    api.on('pluginSelect', (k) => { if (k !== 'media' && selId) { selId = null; draw(); } });
    api.on('cardDown', () => { if (selId) { selId = null; draw(); } });
    api.on('tool', (t) => { if (t !== 'select' && selId) { selId = null; draw(); } });

    function remove(id) {
      api.checkpoint();
      api.board().x.media = (api.board().x.media || []).filter((m) => m.id !== id);
      selId = null;
      api.emit('cardDeleted', id);
      api.render();
      api.toast(L.deleted);
    }
    function duplicate(id) {
      const m = find(id);
      if (!m) return;
      api.checkpoint();
      const n = { ...m, id: api.uid(), x: m.x + 24, y: m.y + 24, z: api.maxZ() + 1 };
      api.board().x.media.push(n);
      fresh.add(n.id); selId = n.id;
      api.render();
    }
    function toBack(id) {
      const m = find(id);
      if (!m) return;
      api.checkpoint();
      const b = api.board(), lo = Math.min(...b.cards.map((c) => c.z), ...items().map((o) => +o.z || 1));
      m.z = lo - 1;
      api.render();
    }
    bar.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]');
      if (!a || !selId) return;
      ({ del: remove, dup: duplicate, back: toBack })[a.dataset.a](selId);
    });

    // ─── Жести: рух і масштаб ────────────────────────────────────────────
    api.on('stageDown', ({ e, wx, wy }) => {
      const el = e.target.closest && e.target.closest('#media .media');
      if (!el) { if (selId) { selId = null; draw(); } return; }
      const m = find(el.dataset.id);
      if (!m) return;
      setSel(m.id);
      if ((+m.z || 0) < api.maxZ()) { m.z = api.maxZ() + 1; el.style.zIndex = m.z; }
      drag = { m, mode: e.target.classList.contains('mrz') ? 'size' : 'move', sx: wx, sy: wy, cx: e.clientX, cy: e.clientY, x: m.x, y: m.y, w: m.w, h: m.h, moved: false };
      bar.hide();
      return true;
    });
    api.on('toolMove', ({ e, wx, wy }) => {
      if (!drag) return;
      const d = drag, m = d.m;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 4) return;
        api.checkpoint(); d.moved = true;
      }
      if (d.mode === 'move') { m.x = api.snap(d.x + wx - d.sx); m.y = api.snap(d.y + wy - d.sy); }
      else {
        const k = Math.max((d.w + wx - d.sx) / d.w, (d.h + wy - d.sy) / d.h, MIN / Math.min(d.w, d.h));
        m.w = Math.round(d.w * k); m.h = Math.round(d.h * k);
      }
      const el = els.get(m.id);
      if (el) Object.assign(el.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' });
      api.emit('render');
      return true;
    });
    api.on('toolUp', () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) api.dirty();
      draw();
    });
    api.on('keydown', (e) => {
      if (!selId) return;
      if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); remove(selId); return true; }
      if (e.key === 'Escape') { selId = null; draw(); return true; }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') { e.preventDefault(); duplicate(selId); return true; }
    });

    // ─── Додавання: кнопка, перетягування, вставка ───────────────────────
    async function addFiles(files, at) {
      const list = [...files].filter((f) => /^image\//.test(f.type) || /\.(heic|heif|avif|webp|png|jpe?g|gif|bmp)$/i.test(f.name)).slice(0, 20);
      if (!list.length || !api.state) return;
      api.toast(L.adding);
      const [cx, cy] = at || api.toWorld(innerWidth / 2, innerHeight / 2), added = [];
      for (const f of list) {
        if (f.size > MAX_IN) { api.toast(L.big); continue; }
        try {
          const s = await makeSticker(f);
          const id = api.uid(), file = id + (s.blob.type === 'image/webp' ? '.webp' : '.png');
          await idbPut(file, { blob: s.blob, up: false });
          urls.set(file, URL.createObjectURL(s.blob));
          const k = VIEW / Math.max(s.w, s.h), w = Math.round(s.w * k), h = Math.round(s.h * k), i = added.length;
          added.push({ id, f: file, u: api.user ? api.user.id : null, x: Math.round(cx - w / 2 + i * 32), y: Math.round(cy - h / 2 + i * 32), w, h, z: 1 });
        } catch (err) { console.error('media', err); api.toast(L.bad); }
      }
      if (!added.length) return;
      api.checkpoint();
      const b = api.board(), arr = (b.x.media ||= []);
      for (const m of added) { m.z = api.maxZ() + 1; arr.push(m); fresh.add(m.id); }
      api.setTool('select');
      if (api.selected) api.select(null);
      selId = added[added.length - 1].id;
      api.emit('pluginSelect', 'media');
      api.render();
      uploadPending();
    }

    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.hidden = true;
    document.body.appendChild(input);
    input.addEventListener('change', () => { const f = [...input.files]; input.value = ''; addFiles(f); });
    const btn = api.addButton({ title: L.add, icon: ICON, onClick: () => input.click() });
    btn.id = 'mediabtn';

    let dropEl = null;
    const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    const hideDrop = () => { if (dropEl) { dropEl.remove(); dropEl = null; } };
    api.stage.addEventListener('dragover', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!dropEl) { dropEl = document.createElement('div'); dropEl.id = 'mdrop'; dropEl.textContent = L.drop; document.body.appendChild(dropEl); }
    });
    api.stage.addEventListener('dragleave', (e) => { if (!e.relatedTarget || !api.stage.contains(e.relatedTarget)) hideDrop(); });
    api.stage.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); hideDrop();
      addFiles(e.dataTransfer.files, api.toWorld(e.clientX, e.clientY));
    });
    let lastPtr = null;
    api.stage.addEventListener('pointermove', (e) => { lastPtr = [e.clientX, e.clientY]; }, { passive: true });
    document.addEventListener('paste', (e) => {
      if (!api.state || e.target.closest('input,textarea') || !document.querySelector('#auth').hidden || !document.querySelector('#dlg').hidden) return;
      const files = [...(e.clipboardData ? e.clipboardData.files : [])].filter((f) => /^image\//.test(f.type));
      if (!files.length) return;
      e.preventDefault();
      addFiles(files, lastPtr ? api.toWorld(lastPtr[0], lastPtr[1]) : null);
    });

    // Для інших плагінів (зв'язки, експорт PNG).
    api.media = { items, selected: () => selId, img: (id) => { const el = els.get(id); const i = el && el.firstChild; return i && i.complete && i.naturalWidth ? i : null; } };
  },
};
