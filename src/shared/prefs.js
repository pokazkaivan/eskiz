// Мова й тема інтерфейсу — спільні для лендінга й застосунку.
// Вибір людини зберігається в браузері; для акаунта застосунок ще й синхронізує його між пристроями.
export const LANGS = ['en', 'uk'];
export const THEMES = ['system', 'light', 'dark'];
const LK = 'eskiz:lang';
const TK = 'eskiz:theme';

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* приватний режим */ } };

/** Мова браузера: українська, якщо людина віддає їй перевагу перед англійською, інакше англійська. */
export function browserLang(list) {
  if (!list) list = typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]) : [];
  for (const l of list) {
    const p = String(l || '').slice(0, 2).toLowerCase();
    if (p === 'uk') return 'uk';
    if (p === 'en') return 'en';
  }
  return 'en';
}

export const savedLang = () => (LANGS.includes(get(LK)) ? get(LK) : null);
export const setLang = (l) => set(LK, LANGS.includes(l) ? l : null);

export const getTheme = () => (THEMES.includes(get(TK)) ? get(TK) : 'system');

/** Застосувати тему до сторінки: світла/темна — примусово, системна — як у ОС. */
export function applyTheme(t = getTheme()) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t;
  else delete root.dataset.theme;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => {
    if (!m.dataset.def) m.dataset.def = m.content;
    m.content = t === 'system' ? m.dataset.def : dark ? '#121214' : '#f6f6f3';
  });
}

export function setTheme(t) {
  t = THEMES.includes(t) ? t : 'system';
  set(TK, t === 'system' ? null : t);
  applyTheme(t);
  return t;
}

export const THEME_ICONS = {
  system: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  light: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
};
