import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './landing.css';
import { initControls } from './controls.js';

initControls({ theme: false }); // лендінг лише світлий

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Лінії маркера домальовуються (довжина — з самої лінії). */
function drawInk(root, from = 0) {
  if (reduce) return;
  $$('.ink path', root).forEach((p, i) => {
    const len = Math.ceil(p.getTotalLength ? p.getTotalLength() : 300) + 2;
    p.style.setProperty('--len', len);
    p.style.setProperty('--dd', from + i * 0.18 + 's');
    p.style.setProperty('--dur', Math.min(1.2, 0.35 + len / 600) + 's');
    p.classList.remove('draw'); void p.getBoundingClientRect(); p.classList.add('draw');
  });
}
const stagger = (root, step = 60, from = 0) => $$('.dcard', root).forEach((c, i) => { c.style.animationDelay = from + i * step + 'ms'; });

// ═════ Перший екран: жива демо-дошка ═════
const wrap = $('#scenewrap'), scene = $('#scene');
const TOP = 64, BOTTOM = 76;
const scale = () => Math.min(1.1, wrap.clientWidth / 1000);
const fit = () => {
  const k = scale();
  scene.style.transform = `translate(${(wrap.clientWidth - 1000 * k) / 2}px, ${TOP}px) scale(${k})`;
  wrap.style.height = 520 * k + TOP + BOTTOM + 'px';
};
new ResizeObserver(fit).observe(wrap);
fit();
stagger(scene, 70, 900);
drawInk(scene, 1.5);

const I18N = JSON.parse($('#demo-i18n').textContent);
let tool = 'select', ink = $('.dbar .dot.on')?.dataset.ink || '#ff8a3d', z = 40, touched = false;
const hint = $('#dhint');
const touch = () => { if (!touched) { touched = true; hint.classList.add('off'); } };
const setTool = (t) => {
  tool = t; wrap.dataset.tool = t;
  $$('.dbar [data-tool]').forEach((b) => { const on = b.dataset.tool === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  if (t !== 'select') touch();
};
$$('.dbar [data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
$$('.dbar .dot').forEach((b) => b.addEventListener('click', () => {
  ink = b.dataset.ink;
  $$('.dbar .dot').forEach((d) => { d.classList.toggle('on', d === b); d.setAttribute('aria-pressed', String(d === b)); });
  if (tool !== 'marker') setTool('marker');
}));
// Клавіші, як у застосунку, — коли курсор над демо.
let over = false;
wrap.addEventListener('pointerenter', () => { over = true; });
wrap.addEventListener('pointerleave', () => { over = false; });
addEventListener('keydown', (e) => {
  if (!over || e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return;
  const t = { v: 'select', Escape: 'select', 1: 'card', 2: 'marker', 3: 'eraser' }[e.key];
  if (t) setTool(t);
});

const local = (e) => { const r = scene.getBoundingClientRect(), k = scale(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
const svgOf = () => $('.ink', scene);
const NS = 'http://www.w3.org/2000/svg';
// Гумка «чіпляє» лінію в радіусі 14 одиниць полотна — не треба влучати в 4-піксельний штрих.
const near = (path, x, y, r) => {
  const L = path.getTotalLength();
  for (let s = 0; s <= L; s += 5) { const p = path.getPointAtLength(s); if (Math.hypot(p.x - x, p.y - y) < r) return true; }
  return false;
};
function eraseAt(e) {
  const [x, y] = local(e);
  $$('.ink path:not(.gone)', scene).forEach((el) => { if (near(el, x, y, 14)) { el.classList.add('gone'); setTimeout(() => el.remove(), 250); } });
}
scene.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (tool === 'marker') {
    touch();
    e.preventDefault();
    const pts = [local(e)], path = document.createElementNS(NS, 'path');
    path.setAttribute('stroke', ink);
    svgOf().appendChild(path);
    scene.setPointerCapture(e.pointerId);
    const d = () => 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L');
    const move = (ev) => { const p = local(ev), q = pts[pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2) { pts.push(p); path.setAttribute('d', d()); } };
    const up = () => { if (pts.length < 2) path.remove(); scene.removeEventListener('pointermove', move); scene.removeEventListener('pointerup', up); scene.removeEventListener('pointercancel', up); };
    path.setAttribute('d', d() + ' L' + pts[0].join(' '));
    scene.addEventListener('pointermove', move); scene.addEventListener('pointerup', up); scene.addEventListener('pointercancel', up);
    return;
  }
  if (tool === 'eraser') {
    touch();
    eraseAt(e);
    const move = (ev) => eraseAt(ev);
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    return;
  }
  if (tool === 'card') {
    const [x, y] = local(e), colors = ['y', 'b', 'p', 'g', 'o', 'v'];
    const c = document.createElement('article');
    c.className = 'dcard new c-' + colors[$$('.dcard', scene).length % colors.length];
    c.style.cssText = `left:${Math.round(Math.min(800, Math.max(0, x - 100)))}px;top:${Math.round(Math.min(400, Math.max(0, y - 50)))}px;width:200px;height:110px;z-index:${++z}`;
    c.innerHTML = `<h3>${I18N.newCard}</h3><p>${I18N.newCardP}</p>`;
    scene.appendChild(c);
    setTool('select');
    return;
  }
  // Виділення: перетягування карток і чекбокси.
  const card = e.target.closest('.dcard');
  if (!card) return;
  const box = e.target.closest('.todo');
  if (box && e.target.tagName === 'I') { box.classList.toggle('on'); return; }
  touch();
  const k = scale(), sx = e.clientX, sy = e.clientY, x0 = card.offsetLeft, y0 = card.offsetTop;
  card.style.zIndex = ++z;
  card.classList.add('drag');
  card.setPointerCapture(e.pointerId);
  const move = (ev) => {
    card.style.left = Math.max(-40, Math.min(1000 - card.offsetWidth + 40, x0 + (ev.clientX - sx) / k)) + 'px';
    card.style.top = Math.max(-20, Math.min(520 - card.offsetHeight + 20, y0 + (ev.clientY - sy) / k)) + 'px';
  };
  const up = () => { card.classList.remove('drag'); card.removeEventListener('pointermove', move); card.removeEventListener('pointerup', up); card.removeEventListener('pointercancel', up); };
  card.addEventListener('pointermove', move); card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
});

// Перемикач сценаріїв.
const SCENES = JSON.parse($('#scenes').textContent);
const chips = $$('.chip[data-scene]');
chips.forEach((chip) => chip.addEventListener('click', () => {
  const s = SCENES[chip.dataset.scene];
  if (!s || chip.classList.contains('on')) return;
  chips.forEach((c) => { const on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  const show = () => { scene.innerHTML = s.html; $('#scenename').textContent = s.label; scene.classList.remove('swap'); stagger(scene, 50); drawInk(scene, 0.35); setTool('select'); };
  if (reduce) show(); else { scene.classList.add('swap'); setTimeout(show, 180); }
}));

// ═════ Поява при прокрутці (і запуск лічильників) ═════
const counters = (root) => $$('[data-count]', root).forEach((el) => {
  const n = +el.dataset.count;
  if (reduce || !n) return;
  const t0 = performance.now(), dur = 1200;
  const tick = (t) => { const p = clamp((t - t0) / dur); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
  el.textContent = '0';
  requestAnimationFrame(tick);
});
$$('[data-reveal=stagger]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--k', i)));
const io = new IntersectionObserver((list) => list.forEach((en) => {
  if (!en.isIntersecting) return;
  en.target.classList.add('in');
  counters(en.target);
  io.unobserve(en.target);
}), { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
$$('[data-reveal]').forEach((el) => io.observe(el));

// ═════ Епізод «хаос → порядок» (прив’язаний до прокрутки) ═════
const story = $('#story'), stage = $('#storystage'), sscene = $('#storyscene');
if (story) {
  const frags = $$('.frag', sscene).map((el, i) => ({ el, i, from: el.dataset.from.split(',').map(Number), to: el.dataset.to.split(',').map(Number) }));
  const steps = $$('.story-steps li', story), board = $('.story-board', story);
  $$('.sdraw', story).forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 2));
  const render = (p) => {
    const k = stage.clientWidth / 1000;
    sscene.style.transform = `scale(${k})`;
    // 0–.18 — хаос злегка «дихає»; .18–.72 — шматки по черзі летять на місця; далі — дошка й маркер.
    frags.forEach(({ el, i, from, to }) => {
      const t = ease(clamp((p - 0.18 - i * 0.05) / 0.32));
      const drift = (1 - t) * Math.sin(p * 18 + i * 1.7) * 6;
      const v = from.map((a, j) => a + (to[j] - a) * t);
      el.style.width = v[2] + 'px'; el.style.height = v[3] + 'px';
      el.style.transform = `translate(${v[0]}px, ${v[1] + drift}px) rotate(${v[4]}deg)`;
      el.style.setProperty('--m', clamp((t - 0.55) / 0.35));
      el.style.zIndex = t > 0.5 ? 5 + i : 1 + i;
    });
    board.style.setProperty('--b', clamp((p - 0.3) / 0.25));
    board.style.setProperty('--draw', clamp((p - 0.74) / 0.18));
    const step = p < 0.28 ? 0 : p < 0.7 ? 1 : 2;
    steps.forEach((li, i) => li.classList.toggle('on', i === step));
  };
  if (reduce) render(1);
  else {
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = story.getBoundingClientRect(), total = story.offsetHeight - innerHeight;
      render(clamp(-r.top / Math.max(1, total)));
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(update); };
    addEventListener('scroll', req, { passive: true });
    addEventListener('resize', req);
    update();
  }
}

// ═════ Вкладки: автоперемикання, клавіатура, лінива підвантажка скриншотів, нахил ═════
const tablist = $('.tabs'), tabs = $$('.tabs [role=tab]');
const DUR = 6500;
let auto = !reduce, timer = 0, inView = false;
tablist.style.setProperty('--dur', DUR + 'ms');
const select = (t, focus) => {
  tabs.forEach((x) => {
    const on = x === t, panel = document.getElementById(x.getAttribute('aria-controls'));
    x.setAttribute('aria-selected', String(on));
    x.tabIndex = on ? 0 : -1;
    panel.hidden = !on;
    if (on && !reduce) { panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
  });
  if (focus) t.focus();
  schedule();
};
const schedule = () => {
  clearTimeout(timer);
  tablist.classList.toggle('auto', auto && inView);
  if (!auto || !inView) return;
  // Перезапуск смужки прогресу.
  const cur = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
  const bar = $('.prog', cur); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
  timer = setTimeout(() => select(tabs[(tabs.indexOf(cur) + 1) % tabs.length]), DUR);
};
const stopAuto = () => { if (auto) { auto = false; schedule(); } };
tabs.forEach((t, i) => {
  t.addEventListener('click', () => { stopAuto(); select(t); });
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); stopAuto(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
  });
});
const product = $('#product');
product.addEventListener('pointerdown', (e) => { if (e.target.closest('.panel')) stopAuto(); });
new IntersectionObserver(([en]) => {
  inView = en.isIntersecting;
  // Скриншоти інших вкладок — заздалегідь, щойно розділ близько.
  if (inView) $$('.panel img[loading=lazy]', product).forEach((im) => { im.loading = 'eager'; });
  schedule();
}, { rootMargin: '200px 0px', threshold: 0.25 }).observe(product);

if (!reduce && matchMedia('(pointer: fine)').matches) {
  $$('[data-tilt]').forEach((f) => {
    f.addEventListener('pointermove', (e) => {
      const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      f.classList.add('tilting');
      f.style.setProperty('--ry', (x * 5).toFixed(2) + 'deg');
      f.style.setProperty('--rx', (-y * 4).toFixed(2) + 'deg');
    });
    f.addEventListener('pointerleave', () => { f.classList.remove('tilting'); f.style.setProperty('--rx', '0deg'); f.style.setProperty('--ry', '0deg'); });
  });
}

// ═════ Фінальний заклик: картки випливають, маркер домальовується, легкий паралакс ═════
const fin = $('.final');
if (fin) {
  const fcs = $$('.fc', fin);
  new IntersectionObserver(([en], obs) => {
    if (!en.isIntersecting) return;
    fin.classList.add('in-view');
    if (!reduce) $$('.fink path', fin).forEach((p, i) => {
      const len = Math.ceil(p.getTotalLength()) + 2;
      p.style.setProperty('--len', len); p.style.setProperty('--dd', 0.6 + i * 0.25 + 's'); p.style.setProperty('--dur', '1s');
      p.classList.add('draw');
    });
    obs.disconnect();
  }, { threshold: 0.3 }).observe(fin);
  if (!reduce) {
    let raf = 0;
    const par = () => {
      raf = 0;
      const r = fin.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const t = (innerHeight - r.top) / (innerHeight + r.height) - 0.5;
      fcs.forEach((c) => c.style.setProperty('--py', (t * +c.dataset.par * 900).toFixed(1) + 'px'));
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(par); }, { passive: true });
    par();
  }
}

const nav = $('.nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
$('#yr').textContent = new Date().getFullYear();
