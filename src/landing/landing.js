import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './landing.css';
import { initControls } from './controls.js';

initControls();

// ── Жива демо-дошка: масштаб під ширину, перетягування карток, чекбокси, перемикач сценаріїв ──
const wrap = document.getElementById('scenewrap'), scene = document.getElementById('scene');
const TOP = 64, BOTTOM = 72; // місце під «шапку» і панель інструментів демо
const scale = () => Math.min(1.1, wrap.clientWidth / 1000);
const fit = () => {
  const k = scale();
  scene.style.transform = `translate(${(wrap.clientWidth - 1000 * k) / 2}px, ${TOP}px) scale(${k})`;
  wrap.style.height = 520 * k + TOP + BOTTOM + 'px';
};
new ResizeObserver(fit).observe(wrap);
fit();

let z = 20;
scene.addEventListener('pointerdown', (e) => {
  const card = e.target.closest('.dcard');
  if (!card) return;
  const box = e.target.closest('.todo');
  if (box && e.target.tagName === 'I') { box.classList.toggle('on'); return; }
  const k = scale(), sx = e.clientX, sy = e.clientY, x0 = card.offsetLeft, y0 = card.offsetTop;
  card.style.zIndex = ++z;
  card.classList.add('drag');
  card.setPointerCapture(e.pointerId);
  const move = (ev) => {
    card.style.left = Math.max(-40, Math.min(1000 - card.offsetWidth + 40, x0 + (ev.clientX - sx) / k)) + 'px';
    card.style.top = Math.max(-20, Math.min(520 - card.offsetHeight + 20, y0 + (ev.clientY - sy) / k)) + 'px';
  };
  const up = () => { card.classList.remove('drag'); card.removeEventListener('pointermove', move); card.removeEventListener('pointerup', up); card.removeEventListener('pointercancel', up); };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerup', up);
  card.addEventListener('pointercancel', up);
});

const SCENES = JSON.parse(document.getElementById('scenes').textContent);
const chips = [...document.querySelectorAll('.chip[data-scene]')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
chips.forEach((chip) => chip.addEventListener('click', () => {
  const s = SCENES[chip.dataset.scene];
  if (!s || chip.classList.contains('on')) return;
  chips.forEach((c) => { const on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
  const show = () => { scene.innerHTML = s.html; document.getElementById('scenename').textContent = s.label; scene.classList.remove('swap'); };
  if (reduce) show(); else { scene.classList.add('swap'); setTimeout(show, 180); }
}));

// ── Вкладки з фічами (стрілки ← → між вкладками, як у WAI-ARIA) ──
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
const select = (t, focus) => {
  tabs.forEach((x) => {
    const on = x === t;
    x.setAttribute('aria-selected', String(on));
    x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus) t.focus();
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
  });
});

const nav = document.querySelector('.nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
document.getElementById('yr').textContent = new Date().getFullYear();
