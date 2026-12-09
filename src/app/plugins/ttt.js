// Пасхалка: намалюйте маркером сітку # і поставте перший хрестик чи нулик — вмикається гра.
// Під полем — рахунок, чий хід, «Почати знову» й «Закінчити гру», зі звуками.
// Дані — board.x.ttt: {g: id штрихів сітки, x, o: рахунок, w: підпис зарахованої перемоги}; x.tttOff — сітки, де гру завершили.
import { currentLang } from '../i18n.js';
import { findGrid, readBoard, winner, cellCenter } from './ttt-recognize.js';

const L = {
  uk: {
    name: 'Хрестики-нулики (пасхалка)', desc: 'Намалюйте маркером сітку # і поставте хрестик чи нулик — вмикається гра з рахунком і звуками.',
    found: 'Гра! Хрестики-нулики ✕ ◯', turn: 'Хід', win: 'Перемога', draw: 'Нічия', again: 'Почати знову', end: 'Закінчити гру',
    ended: 'Гру завершено', sound: 'Звук', score: 'Рахунок',
  },
  en: {
    name: 'Tic-tac-toe (easter egg)', desc: 'Draw a # grid with the marker and place an X or an O — a game with score and sounds starts.',
    found: 'Game on! Tic-tac-toe ✕ ◯', turn: 'Turn', win: 'wins', draw: 'Draw', again: 'Play again', end: 'End game',
    ended: 'Game over', sound: 'Sound', score: 'Score',
  },
}[currentLang()];
const SYM = { x: '✕', o: '◯' };
const SND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
const SND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
const IX = '<svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></svg>', IO = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/></svg>';
const AGAIN = '<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>';

// ─── Звуки (Web Audio, без файлів) ───────────────────────────────────────
let ac = null, muted = false;
try { muted = localStorage.getItem('eskiz:ttt-mute') === '1'; } catch { /* приватний режим */ }
function tone(f, at, dur, type = 'sine', vol = 0.11, to = 0) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export function play(kind) {
  if (muted) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const S = {
      start: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.1)),
      x: () => { tone(620, 0, 0.09, 'square', 0.05); tone(880, 0.07, 0.1, 'square', 0.04); },
      o: () => tone(330, 0, 0.22, 'sine', 0.14, 520),
      win: () => { [523, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.16, 'triangle', 0.11)); tone(1047, 0.34, 0.5, 'triangle', 0.12); tone(1319, 0.34, 0.5, 'sine', 0.05); },
      draw: () => { tone(440, 0, 0.18, 'triangle', 0.1); tone(330, 0.18, 0.3, 'triangle', 0.1); },
      again: () => tone(300, 0, 0.18, 'sine', 0.09, 900),
      end: () => { tone(660, 0, 0.12, 'triangle', 0.08); tone(440, 0.1, 0.22, 'triangle', 0.08); },
    };
    (S[kind] || (() => {}))();
  } catch { /* без звуку — не біда */ }
}

export default {
  id: 'ttt',
  name: L.name,
  desc: L.desc,
  setup(api) {
    const style = document.createElement('style');
    style.textContent = [
      '#ttt{position:absolute;z-index:6;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 12px;border-radius:16px;height:auto;width:auto;white-space:nowrap;animation:tttin .35s cubic-bezier(.2,.8,.3,1.2)}',
      '#ttt[hidden]{display:none}',
      '#ttt .tt-sc{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}',
      '#ttt .tt-sc b{display:inline-flex;color:var(--mut)}#ttt .tt-sc b svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round}#ttt .tt-sc b.on{color:var(--acc)}#ttt .tt-sc i{font-style:normal;color:var(--mut);font-weight:500}',
      '#ttt .tt-st{font-size:13px;color:var(--mut);min-height:16px}#ttt .tt-st.win{color:var(--acc);font-weight:700}',
      '#ttt .tt-bt{display:flex;gap:6px}',
      '#ttt button{font:inherit;font-size:12.5px;font-weight:600;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:5px 11px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}',
      '#ttt button:hover{background:rgba(127,127,127,.12)}',
      '#ttt button svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
      '#ttt button.ic{padding:5px 7px}',
      '#ttt.pop{animation:tttpop .5s cubic-bezier(.2,.8,.3,1.4)}',
      '@keyframes tttin{from{opacity:0;transform:translateX(-50%) translateY(-8px) scale(.94)}}',
      '@keyframes tttpop{40%{transform:translateX(-50%) scale(1.08)}}',
      '#tttwin{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;z-index:6}',
      '#tttwin path{fill:none;stroke:var(--acc);stroke-width:9;stroke-linecap:round;opacity:.85;stroke-dasharray:var(--l);stroke-dashoffset:var(--l);animation:tttline .45s ease-out forwards}',
      '@keyframes tttline{to{stroke-dashoffset:0}}',
      '@media (prefers-reduced-motion:reduce){#ttt,#ttt.pop,#tttwin path{animation:none;stroke-dashoffset:0}}',
    ].join('');
    document.head.appendChild(style);

    const panel = document.createElement('div');
    panel.id = 'ttt'; panel.className = 'grp'; panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.innerHTML = `<div class="tt-sc" aria-label="${L.score}"><b class="bx">${IX}</b><span class="nx">0</span><i>:</i><span class="no">0</span><b class="bo">${IO}</b></div>
      <div class="tt-st" aria-live="polite"></div>
      <div class="tt-bt"><button data-a="again">${AGAIN}${L.again}</button><button data-a="end">${L.end}</button><button class="ic" data-a="mute"></button></div>`;
    api.world.appendChild(panel);
    const win = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    win.id = 'tttwin';
    api.world.appendChild(win);
    // Кліки по панелі не мають малювати чи рухати полотно.
    for (const ev of ['pointerdown', 'dblclick', 'wheel']) panel.addEventListener(ev, (e) => e.stopPropagation());
    const $ = (s) => panel.querySelector(s);
    const setMute = () => { const b = $('[data-a=mute]'); b.innerHTML = muted ? SND_OFF : SND_ON; b.title = L.sound; b.setAttribute('aria-pressed', String(!muted)); };
    setMute();

    let prev = { board: null, n: -1, sig: '' }, drawSig = '', lastWin = '';
    const hide = () => { panel.hidden = true; win.innerHTML = ''; lastWin = ''; };

    /** Поточна гра на дошці: сітка й прочитане поле, або null. */
    function current() {
      const b = api.board(), st = b.x.ttt;
      if (!st || !Array.isArray(st.g)) return null;
      const gs = st.g.map((id) => b.strokes.find((s) => s.id === id));
      if (gs.some((s) => !s)) return { gone: true };
      const g = findGrid(gs);
      return g ? { st, g, r: readBoard(b.strokes, g) } : { gone: true };
    }

    function update(fromInk) {
      if (!api.state) return;
      const b = api.board(), x = b.x;
      let cur = current();
      if (cur && cur.gone) { delete x.ttt; hide(); if (fromInk) api.dirty(); return; } // сітку стерли — гра закінчилась
      if (!cur) {
        if (!fromInk) { hide(); return; }
        const g = findGrid(b.strokes, x.tttOff || []);
        if (!g) { hide(); return; }
        const r = readBoard(b.strokes, g);
        if (!r.marks.length) { hide(); return; }
        x.ttt = { g: g.ids, x: 0, o: 0, w: null };
        cur = { st: x.ttt, g, r };
        play('start');
        api.toast(L.found);
        api.dirty();
        prev = { board: b.id, n: r.marks.length, sig: '' };
        panel.classList.remove('pop'); void panel.offsetWidth;
      }
      const { st, g, r } = cur, sig = r.marks.map((m) => m.cell + m.t).join('');
      const same = prev.board === b.id;
      if (fromInk && same && r.marks.length > prev.n) play(r.marks[r.marks.length - 1].t);
      prev = { board: b.id, n: r.marks.length, sig };

      const w = winner(r.cells), s = $('.tt-st');
      s.classList.toggle('win', !!w);
      if (w) {
        const wsig = r.marks.filter((m) => w.line.includes(m.cell)).flatMap((m) => m.ids).sort().join(',');
        if (st.w !== wsig) {
          st[w.t] = (+st[w.t] || 0) + 1; st.w = wsig;
          if (same || fromInk) { play('win'); panel.classList.remove('pop'); void panel.offsetWidth; panel.classList.add('pop'); }
          api.dirty();
        }
        s.textContent = currentLang() === 'en' ? `${SYM[w.t]} ${L.win}!` : `${L.win} ${SYM[w.t]}!`;
        winLine(g, w.line);
      } else {
        win.innerHTML = ''; lastWin = '';
        if (r.cells.every(Boolean)) {
          s.textContent = L.draw + ' 🤝';
          if (drawSig !== b.id + sig && fromInk) play('draw');
          drawSig = b.id + sig;
        } else {
          const first = r.marks[0] ? r.marks[0].t : 'x', nx = r.cells.filter((c) => c === 'x').length, no = r.cells.filter((c) => c === 'o').length;
          const next = nx === no ? first : nx > no ? 'o' : 'x';
          s.textContent = `${L.turn} ${SYM[next]}`;
        }
      }
      $('.nx').textContent = +st.x || 0;
      $('.no').textContent = +st.o || 0;
      $('.bx').classList.toggle('on', w ? w.t === 'x' : false);
      $('.bo').classList.toggle('on', w ? w.t === 'o' : false);
      Object.assign(panel.style, { left: g.cx + 'px', top: g.bottom + 22 + 'px' });
      const wasHidden = panel.hidden;
      panel.hidden = false;
      if (fromInk && (wasHidden || w)) reveal();
    }

    /** Якщо панель під нижньою панеллю інструментів чи за краєм екрана — плавно підсуваємо полотно. */
    function reveal() {
      requestAnimationFrame(() => {
        if (panel.hidden || !api.panBy) return;
        const r = panel.getBoundingClientRect(), bar = document.querySelector('#bar'), lim = (bar ? bar.getBoundingClientRect().top : innerHeight) - 14;
        if (r.bottom > lim) api.panBy(0, Math.max(lim - r.bottom, 90 - r.top));
      });
    }

    function winLine(g, line) {
      const key = line.join() + g.ids.join();
      if (key === lastWin) return;
      lastWin = key;
      const a = cellCenter(g, line[0]), c = cellCenter(g, line[2]), dx = c[0] - a[0], dy = c[1] - a[1], k = 0.32;
      const p = [a[0] - dx * k, a[1] - dy * k], q = [c[0] + dx * k, c[1] + dy * k], l = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]));
      win.innerHTML = `<path style="--l:${l}" d="M${p[0]} ${p[1]}L${q[0]} ${q[1]}"/>`;
    }

    panel.addEventListener('click', (e) => {
      const a = e.target.closest('button');
      if (!a) return;
      const act = a.dataset.a, b = api.board();
      if (act === 'mute') {
        muted = !muted;
        try { localStorage.setItem('eskiz:ttt-mute', muted ? '1' : '0'); } catch { /* ок */ }
        setMute();
        if (!muted) play('x');
        return;
      }
      const cur = current();
      if (!cur || cur.gone) return;
      if (act === 'again') {
        api.checkpoint();
        const del = new Set(cur.r.ids);
        b.strokes = b.strokes.filter((s) => !del.has(s.id));
        b.x.ttt.w = null;
        prev = { board: b.id, n: 0, sig: '' };
        play('again');
        api.render();
        api.dirty();
      } else if (act === 'end') {
        api.checkpoint();
        b.x.tttOff = [...(Array.isArray(b.x.tttOff) ? b.x.tttOff : []), ...cur.st.g].slice(-40);
        delete b.x.ttt;
        hide();
        play('end');
        api.toast(L.ended);
        api.render();
      }
    });

    api.on('ink', () => update(true));
    api.on('render', () => update(false));
  },
};
