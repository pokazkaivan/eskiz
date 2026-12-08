// Бета: ручний вибір теми (авто / світла / темна). Зберігається в налаштуваннях акаунта.
const ICONS = {
  auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  light: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
};
const NAMES = { auto: 'Тема: як у системі', light: 'Тема: світла', dark: 'Тема: темна' };
const ORDER = ['auto', 'light', 'dark'];

export default {
  id: 'theme',
  name: 'Світла й темна тема',
  desc: 'Кнопка теми: як у системі, світла або темна. Вибір синхронізується між пристроями.',
  setup(api) {
    let btn = null;
    const cur = () => (ORDER.includes(api.state && api.state.prefs.theme) ? api.state.prefs.theme : 'auto');
    const apply = () => {
      const t = cur();
      if (t === 'auto') delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = t;
      if (btn) { btn.innerHTML = ICONS[t]; btn.title = NAMES[t]; btn.setAttribute('aria-label', NAMES[t]); }
    };
    btn = api.addButton({
      title: NAMES.auto, icon: ICONS.auto,
      onClick: () => {
        api.state.prefs.theme = ORDER[(ORDER.indexOf(cur()) + 1) % ORDER.length];
        apply();
        api.dirty([]);
        api.toast(NAMES[cur()]);
      },
    });
    btn.id = 'themebtn';
    api.on('render', apply);
  },
};
