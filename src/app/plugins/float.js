// Спільне для бета-плагінів: стежимо за зумом/панорамою (--iz = 1/зум для ручок сталого розміру)
// і показуємо плаваючу панель дій над виділеним об'єктом.

const watchers = new Set();
let started = false, lastV = '';

/** Викликати fn(view) щоразу, коли змінюється вигляд полотна (зум чи зсув). */
export function onView(api, fn) {
  watchers.add(fn);
  if (started) return;
  started = true;
  new MutationObserver(() => {
    if (!api.state) return;
    const v = api.board().view;
    if (!v) return;
    const k = v.x + ',' + v.y + ',' + v.z;
    if (k === lastV) return;
    lastV = k;
    document.documentElement.style.setProperty('--iz', String(1 / v.z));
    watchers.forEach((w) => { try { w(v); } catch (e) { console.error(e); } });
  }).observe(api.world, { attributes: true, attributeFilter: ['style'] });
}

let css = false;
/** Плаваюча панель із кнопками над прямокутником у координатах полотна. */
export function floatBar(api, id) {
  if (!css) {
    css = true;
    const s = document.createElement('style');
    s.textContent = '.fbar{position:fixed;z-index:15}.fbar .tb{width:40px;height:40px}.fbar .tb svg{width:20px;height:20px}';
    document.head.appendChild(s);
  }
  const el = document.createElement('div');
  el.id = id; el.className = 'grp fbar'; el.hidden = true;
  document.body.appendChild(el);
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
  let html = '';
  return {
    el,
    show(buttons, r) {
      const h = buttons.map((b) => `<button class="tb" data-a="${b.a}" title="${b.title}" aria-label="${b.title}">${b.icon}</button>`).join('');
      if (h !== html) { el.innerHTML = h; html = h; }
      el.hidden = false;
      const v = api.board().view, bw = el.offsetWidth, bh = el.offsetHeight;
      const x = v.x + (r.x + r.w / 2) * v.z, y = v.y + r.y * v.z;
      let top = y - bh - 16;
      if (top < 64) top = Math.min(v.y + (r.y + r.h) * v.z + 16, innerHeight - bh - 80);
      el.style.left = Math.min(Math.max(8, x - bw / 2), innerWidth - bw - 8) + 'px';
      el.style.top = Math.max(64, top) + 'px';
    },
    hide() { el.hidden = true; },
  };
}

export const ICONS = {
  rotate: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  dup: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  straight: '<svg viewBox="0 0 24 24"><path d="M4 18L20 6"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="6" r="1.6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M12 4l8 4.5-8 4.5-8-4.5z"/><path d="M4 12.5l8 4.5 8-4.5" opacity=".45"/><path d="M12 21v-4"/></svg>',
};
