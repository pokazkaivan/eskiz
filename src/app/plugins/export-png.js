// Бета: експорт поточної дошки в PNG (картки, текст, лінії маркера, зв'язки).
import { currentLang } from '../i18n.js';

const L = {
  uk: { name: 'Експорт у PNG', desc: 'Кнопка «Зберегти як картинку»: поточна дошка в PNG високої якості, разом із картинками й стрілками.', btn: 'Зберегти дошку як картинку (PNG)', done: 'Картинку збережено' },
  en: { name: 'Export to PNG', desc: 'A “Save as image” button: the current board as a high-quality PNG.', btn: 'Save board as image (PNG)', done: 'Image saved' },
}[currentLang()];
import { pathD, bounds, dayKey } from '../model.js';
import { linkPoints, roundedPath, cleanPts, rotBox } from './geom.js';

const ICON = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>';
const CARD = { y: ['#ffd84d', '#2a2205'], o: ['#ffa463', '#2b1506'], p: ['#ff9cc6', '#2d0a19'], v: ['#bfa9ff', '#1b1033'], b: ['#82c2ff', '#061a2e'], g: ['#8fe0a0', '#08240f'] };
const PEN = { y: '#f0bf00', o: '#ff8a3d', p: '#ff5f9e', v: '#8f6dff', b: '#2f8fff', g: '#2fb355' };

function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of [text]) {
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
const strip = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/~~(.+?)~~/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

export function renderBoard(board, { dark = false, scale = 2, media = [], img = () => null } = {}) {
  const r = bounds(board) || { x0: 0, y0: 0, x1: 400, y1: 300 };
  const pad = 48, W = r.x1 - r.x0 + pad * 2, H = r.y1 - r.y0 + pad * 2;
  const k = Math.min(scale, 8000 / Math.max(W, H));
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * k); cv.height = Math.ceil(H * k);
  const ctx = cv.getContext('2d');
  ctx.scale(k, k);
  ctx.translate(pad - r.x0, pad - r.y0);
  const bg = dark ? '#121214' : '#f6f6f3', ink = dark ? '#ececef' : '#17171a', k0 = dark ? '#2c2c31' : '#1b1b1e';
  ctx.fillStyle = bg; ctx.fillRect(r.x0 - pad, r.y0 - pad, W, H);
  const font = (w, s) => `${w} ${s}px Onest, system-ui, sans-serif`;
  const items = [...board.cards, ...media.map((m) => ({ ...m, media: true }))].sort((a, b) => (+a.z || 0) - (+b.z || 0));
  for (const c of items) {
    if (c.media) {
      const im = img(c.id);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.16)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
      ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
      if (+c.r) ctx.rotate((+c.r * Math.PI) / 180);
      if (im) ctx.drawImage(im, -c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
      continue;
    }
    const [fill, fg] = c.c === 'k' ? [k0, '#f3f3f4'] : CARD[c.c];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 14); ctx.fillStyle = fill; ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 14); ctx.clip();
    ctx.fillStyle = fg; ctx.strokeStyle = fg; ctx.globalAlpha = c.done ? 0.62 : 1;
    let y = c.y + 14;
    const x = c.x + 16, maxW = c.w - 32;
    for (const raw of c.text.split('\n')) {
      let m, size = 15, weight = 400, indent = 0, box = null, bullet = false, hr = false;
      let t = raw;
      if ((m = raw.match(/^(#{1,3})\s+(.*)/))) { size = [22, 18, 16][m[1].length - 1]; weight = 700; t = m[2]; }
      else if ((m = raw.match(/^\s*[-*]\s+\[([ xX])\]\s?(.*)/))) { box = m[1] !== ' '; t = m[2]; indent = 26; }
      else if (/^\s*(---|\*\*\*|___)\s*$/.test(raw)) hr = true;
      else if ((m = raw.match(/^\s*[-*•]\s+(.*)/))) { bullet = true; t = m[1]; indent = 16; }
      if (hr) { ctx.globalAlpha *= 0.25; ctx.fillRect(x, y + 8, maxW, 1); ctx.globalAlpha = c.done ? 0.62 : 1; y += 17; continue; }
      if (!t.trim()) { y += 8; continue; }
      ctx.font = font(weight, size);
      const lines = wrap(ctx, strip(t), maxW - indent), lh = Math.round(size * 1.4);
      if (box !== null) { ctx.lineWidth = 1.7; ctx.beginPath(); ctx.roundRect(x, y + 3, 16, 16, 4); box ? ctx.fill() : ctx.stroke(); }
      if (bullet) { ctx.beginPath(); ctx.arc(x + 5, y + lh / 2 + 1, 2.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.textBaseline = 'top';
      for (const l of lines) { ctx.fillText(l, x + indent, y + (lh - size) / 2); y += lh; if (y > c.y + c.h) break; }
      if (y > c.y + c.h) break;
    }
    ctx.restore();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const byId = new Map([...board.cards, ...media.map(rotBox)].map((c) => [c.id, c]));
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.75;
  for (const l of (board.x && board.x.links) || []) {
    const A = byId.get(l.a), B = byId.get(l.b);
    if (!A || !B) continue;
    const P = linkPoints(A, B, cleanPts(l.pts)), [x1, y1] = P[P.length - 2], [x2, y2] = P[P.length - 1], ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.stroke(new Path2D(roundedPath(P, 16)));
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 11 * Math.cos(ang - 0.45), y2 - 11 * Math.sin(ang - 0.45)); ctx.lineTo(x2 - 11 * Math.cos(ang + 0.45), y2 - 11 * Math.sin(ang + 0.45)); ctx.fill();
  }
  // Малюнок маркером — поверх усього, як на полотні.
  ctx.globalAlpha = 1;
  for (const s of board.strokes) { ctx.strokeStyle = s.c === 'k' ? ink : PEN[s.c]; ctx.lineWidth = s.w; ctx.stroke(new Path2D(pathD(s.pts))); }
  return cv;
}

export default {
  id: 'png',
  name: L.name,
  desc: L.desc,
  setup(api) {
    api.addButton({
      title: L.btn,
      icon: ICON,
      onClick: async () => {
        await document.fonts.ready;
        const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
        const cv = renderBoard(api.board(), { dark, media: api.media ? api.media.items() : [], img: (id) => (api.media ? api.media.img(id) : null) });
        cv.toBlob((blob) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = (api.board().name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'eskiz') + ' ' + dayKey() + '.png';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          api.toast(L.done);
        }, 'image/png');
      },
    });
  },
};
