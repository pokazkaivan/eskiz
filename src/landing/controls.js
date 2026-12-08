// Перемикачі теми й мови в шапці лендінга та документів.
import { getTheme, setTheme, applyTheme, setLang } from '../shared/prefs.js';

export function initControls() {
  applyTheme();
  const mark = () => {
    const cur = getTheme();
    document.querySelectorAll('button[data-theme]').forEach((b) => {
      const on = b.dataset.theme === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    });
  };
  document.querySelectorAll('button[data-theme]').forEach((b) => b.addEventListener('click', () => { setTheme(b.dataset.theme); mark(); }));
  // Вибір мови запам'ятовується: англійська головна більше не перенаправлятиме на українську, і навпаки.
  document.querySelectorAll('a[data-lang]').forEach((a) => a.addEventListener('click', () => setLang(a.dataset.lang)));
  // Системна тема змінилась (наприклад, увечері) — оновити колір вкладки.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
  mark();
}
