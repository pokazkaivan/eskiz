// Бета: значок «Бета» і панель, де кожну нову фічу можна вимкнути для порівняння.
import { currentLang } from '../i18n.js';

const FLASK = '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/></svg>';
const KEY = 'eskiz:beta:off';
const L = {
  uk: { badge: 'Бета', title: 'Бета-фічі', body: 'Нові можливості, які ще тестуються. Дані спільні з основною версією Ескізу. Вимкніть фічу, щоб порівняти поведінку.', cancel: 'Скасувати', apply: 'Застосувати' },
  en: { badge: 'Beta', title: 'Beta features', body: 'New features still being tested. Data is shared with the main version of Eskiz. Turn a feature off to compare behavior.', cancel: 'Cancel', apply: 'Apply' },
}[currentLang()];

export const readOff = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export function betaPanel(all, off) {
  return {
    id: 'beta-panel',
    setup(api) {
      const style = document.createElement('style');
      style.textContent = '.bbadge{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--acc);color:#fff;letter-spacing:.02em}.bf{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer}.bf input{width:20px;height:20px;margin-top:2px;flex:none;accent-color:var(--acc)}.bf b{display:block}.bf span{font-size:14px;color:var(--mut)}@media(max-width:600px){.bbadge{display:none}}';
      document.head.appendChild(style);
      const wm = document.querySelector('#tl .wm');
      if (wm) wm.insertAdjacentHTML('afterend', `<span class="bbadge">${L.badge}</span>`);
      const btn = api.addButton({
        title: L.title,
        icon: FLASK,
        onClick: async () => {
          const r = await api.dialog({
            title: L.title,
            body: `<p>${L.body}</p>` +
              all.map((p) => `<label class="bf"><input type="checkbox" data-id="${p.id}"${off.includes(p.id) ? '' : ' checked'}><div><b>${api.esc(p.name)}</b><span>${api.esc(p.desc)}</span></div></label>`).join(''),
            buttons: [{ label: L.cancel, value: null }, { label: L.apply, kind: 'pri', value: 'ok' }],
          });
          if (r !== 'ok') return;
          const next = [...document.querySelectorAll('#dlgb .bf input')].filter((i) => !i.checked).map((i) => i.dataset.id);
          try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* */ }
          location.reload();
        },
      });
      btn.id = 'betabtn';
    },
  };
}
