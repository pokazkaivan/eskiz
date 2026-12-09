import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './landing.css';
import { appLink } from '../shared/hosts.js';

// Масштаб демо-дошки під ширину екрана.
const wrap = document.getElementById('scenewrap'), scene = document.getElementById('scene');
const fit = () => {
  const k = Math.min(1.1, wrap.clientWidth / 1000);
  scene.style.transform = `scale(${k})`;
  wrap.style.height = 520 * k + 'px';
};
new ResizeObserver(fit).observe(wrap);
fit();

// Живі картки: перетягування й чекбокси.
let z = 20;
scene.querySelectorAll('.dcard').forEach((card) => {
  card.addEventListener('pointerdown', (e) => {
    const box = e.target.closest('.todo');
    if (box && e.target.tagName === 'I') { box.classList.toggle('on'); return; }
    const k = wrap.clientWidth / 1000 > 1.1 ? 1.1 : wrap.clientWidth / 1000;
    const sx = e.clientX, sy = e.clientY, x0 = card.offsetLeft, y0 = card.offsetTop;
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
});

const nav = document.querySelector('.nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
document.getElementById('yr').textContent = new Date().getFullYear();

// Застосунок — на app.<домен>: ведемо туди напряму, без зайвої переадресації.
document.querySelectorAll('a[href^="/app/"]').forEach((a) => { a.href = appLink(a.getAttribute('href').slice(5)); });
