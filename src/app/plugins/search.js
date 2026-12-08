// Бета: швидкий пошук по всіх дошках (Ctrl+K або /).
import { currentLang } from '../i18n.js';

const L = {
  uk: { name: 'Пошук по всіх дошках', desc: 'Ctrl+K або / — знайти картку чи дошку за словом і перейти до неї.', ph: 'Пошук у картках і дошках…', aria: 'Пошук', board: 'Дошка', none: 'Нічого не знайдено', btn: 'Пошук (Ctrl+K)' },
  en: { name: 'Search all boards', desc: 'Ctrl+K or / — find a card or board by a word and jump to it.', ph: 'Search cards and boards…', aria: 'Search', board: 'Board', none: 'Nothing found', btn: 'Search (Ctrl+K)' },
}[currentLang()];
const ICON = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>';

export default {
  id: 'search',
  name: L.name,
  desc: L.desc,
  setup(api) {
    const box = document.createElement('div');
    box.className = 'pop'; box.id = 'search'; box.hidden = true;
    box.innerHTML = `<input id="sq" type="search" placeholder="${L.ph}" aria-label="${L.aria}" autocomplete="off"><div id="sres" role="listbox"></div>`;
    document.body.appendChild(box);
    const style = document.createElement('style');
    style.textContent = '#search{left:50%;top:84px;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));padding:10px}#sq{width:100%;height:48px;border:1.5px solid var(--line);border-radius:12px;padding:0 14px;font-size:16px;background:var(--bg);color:var(--ink);outline:none}#sq:focus{border-color:var(--acc)}#sres{max-height:50vh;overflow:auto;margin-top:6px}.sr{display:block;width:100%;text-align:left;border:0;background:none;border-radius:10px;padding:9px 12px;cursor:pointer}.sr.on,.sr:hover{background:var(--hov)}.sr b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sr span{font-size:13px;color:var(--mut)}.sr mark{background:#ffd84d;color:#2a2205;border-radius:3px}.snone{padding:14px 12px;color:var(--mut)}';
    document.head.appendChild(style);
    const q = box.querySelector('#sq'), res = box.querySelector('#sres');
    let items = [], at = 0;

    const plain = (t) => t.replace(/^\s*[-*]\s+\[[ xX]\]/gm, ' ').replace(/\]\(https?:\/\/[^)]*\)/g, ' ').replace(/[#*`>~_[\]()-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const hl = (t, s) => {
      const i = t.toLowerCase().indexOf(s);
      if (i < 0) return api.esc(t.slice(0, 90));
      const a = Math.max(0, i - 30);
      return (a ? '…' : '') + api.esc(t.slice(a, i)) + '<mark>' + api.esc(t.slice(i, i + s.length)) + '</mark>' + api.esc(t.slice(i + s.length, i + s.length + 60));
    };
    function search() {
      const s = q.value.trim().toLowerCase();
      items = [];
      if (s) {
        for (const b of api.state.boards) {
          if (b.name.toLowerCase().includes(s)) items.push({ b, title: b.name, sub: L.board, html: hl(b.name, s) });
          for (const c of b.cards) {
            const t = plain(c.text);
            if (t.toLowerCase().includes(s)) items.push({ b, c, title: t.split(' ').slice(0, 8).join(' '), sub: b.name, html: hl(t, s) });
            if (items.length >= 40) break;
          }
        }
      }
      at = 0;
      res.innerHTML = !s ? '' : items.length ? items.map((it, i) => `<button class="sr${i === 0 ? ' on' : ''}" data-i="${i}" role="option"><b>${it.html}</b><span>${api.esc(it.sub)}</span></button>`).join('') : `<p class="snone">${L.none}</p>`;
    }
    function go(i) {
      const it = items[i];
      if (!it) return;
      close();
      api.openBoard(it.b.id);
      if (it.c) { const c = api.findCard(it.c.id); if (c) { api.centerOn(c); api.select(c.id); } }
    }
    function open() { api.hidePops(); box.hidden = false; q.value = ''; search(); q.focus(); }
    function close() { q.blur(); box.hidden = true; }
    q.addEventListener('input', search);
    q.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyK')) { e.preventDefault(); close(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(at); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        at = Math.max(0, Math.min(items.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
        res.querySelectorAll('.sr').forEach((b, i) => b.classList.toggle('on', i === at));
        const el = res.querySelector('.sr.on'); if (el) el.scrollIntoView({ block: 'nearest' });
      }
    });
    res.addEventListener('click', (e) => { const b = e.target.closest('.sr'); if (b) go(+b.dataset.i); });
    api.on('keydown', (e) => {
      if (((e.ctrlKey || e.metaKey) && e.code === 'KeyK') || (!e.ctrlKey && !e.metaKey && e.key === '/')) { e.preventDefault(); open(); return true; }
    });
    const btn = api.addButton({ title: L.btn, icon: ICON, onClick: () => (box.hidden ? open() : close()) });
    btn.setAttribute('data-pop', '');
    btn.id = 'searchbtn';
  },
};
