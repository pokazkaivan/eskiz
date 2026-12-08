// Бета: зв'язки-стрілки між картками. Зберігаються в board.x.links — прод ці дані не бачить, але й не стирає.
import { currentLang } from '../i18n.js';

const L = {
  uk: { name: 'Зв’язки між картками', desc: 'Інструмент «Зв’язок» (клавіша 4): натисніть на одну картку, потім на іншу — з’явиться стрілка, яка рухається разом з картками.', tool: 'Зв’язок (4)', next: 'Тепер натисніть на картку, до якої провести стрілку', sel: 'Зв’язок виділено · Delete — видалити' },
  en: { name: 'Links between cards', desc: 'The Link tool (key 4): click one card, then another — an arrow appears that moves with the cards.', tool: 'Link (4)', next: 'Now click the card to draw the arrow to', sel: 'Link selected · Delete to remove' },
}[currentLang()];
const ICON = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M10 7h3a3 3 0 0 1 3 3v4"/></svg>';

/** Точка на краю прямокутника картки в напрямку (dx, dy) від центру. */
function edge(c, dx, dy) {
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
  if (!dx && !dy) return [cx, cy];
  const t = Math.min(dx ? c.w / 2 / Math.abs(dx) : Infinity, dy ? c.h / 2 / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}

export default {
  id: 'links',
  name: L.name,
  desc: L.desc,
  setup(api) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.id = 'links';
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><g></g>';
    api.world.insertBefore(svg, api.world.querySelector('#ink'));
    const g = svg.querySelector('g');
    const style = document.createElement('style');
    style.textContent = '#links{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:100000}#links path.l{fill:none;stroke:var(--ink);stroke-width:2.5;stroke-linecap:round;opacity:.75}#links path.l.sel{stroke:var(--acc);opacity:1;stroke-width:3.5}#links path.hit{fill:none;stroke:transparent;stroke-width:16;pointer-events:stroke;cursor:pointer}body[data-tool=marker] #links path.hit,body[data-tool=eraser] #links path.hit{pointer-events:none}.card.from{outline:2px dashed var(--acc);outline-offset:3px}body[data-tool=links] .card{cursor:crosshair}';
    document.head.appendChild(style);
    let from = null, selLink = null;

    const links = () => (api.board().x.links ||= []);
    function draw() {
      const b = api.board(), L = b.x.links || [];
      const byId = new Map(b.cards.map((c) => [c.id, c]));
      // Прибираємо зв'язки до видалених карток (без запису в історію).
      if (L.some((l) => !byId.has(l.a) || !byId.has(l.b))) b.x.links = L.filter((l) => byId.has(l.a) && byId.has(l.b));
      g.innerHTML = (b.x.links || []).map((l) => {
        const A = byId.get(l.a), B = byId.get(l.b);
        const dx = B.x + B.w / 2 - (A.x + A.w / 2), dy = B.y + B.h / 2 - (A.y + A.h / 2);
        const [x1, y1] = edge(A, dx, dy), [x2, y2] = edge(B, -dx, -dy);
        const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
        return `<path class="l${l.id === selLink ? ' sel' : ''}" d="${d}" marker-end="url(#arr)"/><path class="hit" data-id="${api.esc(l.id)}" d="${d}"/>`;
      }).join('');
    }
    api.on('render', draw);
    api.on('cardDeleted', () => draw());

    api.addTool({ id: 'links', title: L.tool, icon: ICON, code: 'Digit4' });
    api.on('tool', (t) => { if (t !== 'links' && from) { from = null; document.querySelectorAll('.card.from').forEach((e) => e.classList.remove('from')); } });
    api.on('toolDown', ({ card }) => {
      if (api.tool !== 'links') return;
      if (!card) { from = null; draw(); api.render(); return true; }
      const id = card.dataset.id;
      if (!from) { from = id; card.classList.add('from'); api.toast(L.next); return true; }
      if (from === id) return true;
      if (!links().some((l) => (l.a === from && l.b === id) || (l.a === id && l.b === from))) {
        api.checkpoint();
        links().push({ id: api.uid(), a: from, b: id });
      }
      from = null;
      api.render();
      return true;
    });
    api.on('stageDown', ({ e }) => {
      const hit = e.target.closest && e.target.closest('path.hit');
      if (hit) { selLink = hit.dataset.id; draw(); api.toast(L.sel); return true; }
      if (selLink) { selLink = null; draw(); }
    });
    api.on('keydown', (e) => {
      if (selLink && (e.code === 'Delete' || e.code === 'Backspace')) {
        e.preventDefault();
        api.checkpoint();
        api.board().x.links = links().filter((l) => l.id !== selLink);
        selLink = null;
        api.render();
        return true;
      }
    });
  },
};
