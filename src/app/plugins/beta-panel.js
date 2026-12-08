// Бета: значок «Бета» і панель, де кожну нову фічу можна вимкнути для порівняння.
const FLASK = '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/></svg>';
const KEY = 'eskiz:beta:off';

export const readOff = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

export function betaPanel(all, off) {
  return {
    id: 'beta-panel',
    setup(api) {
      const style = document.createElement('style');
      style.textContent = '.bbadge{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--acc);color:#fff;letter-spacing:.02em}.bf{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer}.bf input{width:20px;height:20px;margin-top:2px;flex:none;accent-color:var(--acc)}.bf b{display:block}.bf span{font-size:14px;color:var(--mut)}@media(max-width:600px){.bbadge{display:none}}';
      document.head.appendChild(style);
      const wm = document.querySelector('#tl .wm');
      if (wm) wm.insertAdjacentHTML('afterend', '<span class="bbadge">Бета</span>');
      const btn = api.addButton({
        title: 'Бета-фічі',
        icon: FLASK,
        onClick: async () => {
          const r = await api.dialog({
            title: 'Бета-фічі',
            body: '<p>Нові можливості, які ще тестуються. Дані спільні з основною версією Ескізу. Вимкніть фічу, щоб порівняти поведінку.</p>' +
              all.map((p) => `<label class="bf"><input type="checkbox" data-id="${p.id}"${off.includes(p.id) ? '' : ' checked'}><div><b>${api.esc(p.name)}</b><span>${api.esc(p.desc)}</span></div></label>`).join(''),
            buttons: [{ label: 'Скасувати', value: null }, { label: 'Застосувати', kind: 'pri', value: 'ok' }],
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
