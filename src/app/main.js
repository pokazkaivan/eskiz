import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './app.css';
import { seedState, normState, mergeGuestBoards, isEmptyBoard, esc } from './model.js';
import { loadLocal, saveLocal, removeLocal, keyFor, getFlag, setFlag, flushLocal } from './store.js';
import { createEditor } from './editor.js';
import { createSync } from './sync.js';
import { createAuthUI } from './auth.js';
import plugins from './plugins/index.js';
import { siteOrigin } from '../shared/hosts.js';

// На app.<домен> логотип на екрані входу веде на лендінг основного домену.
if (siteOrigin()) document.querySelectorAll('a.abrand').forEach((a) => { a.href = siteOrigin() + '/'; });

const $ = (s) => document.querySelector(s);

async function makeBackend() {
  if (import.meta.env.VITE_BACKEND === 'mock') return (await import('./backend/mock.js')).createMockBackend();
  if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    return (await import('./backend/supabase.js')).createSupabaseBackend(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
  }
  return null;
}

const STATUS = {
  idle: '…',
  local: 'Без акаунта: дошки зберігаються лише на цьому пристрої',
  nocloud: 'Хмарне сховище не підключено: дошки зберігаються лише на цьому пристрої',
  connecting: 'Підключення до хмари…',
  saving: 'Зберігаємо…',
  saved: 'Збережено в хмарі',
  synced: 'Синхронізовано на всіх ваших пристроях',
  offline: 'Немає інтернету. Зміни збережено на пристрої й буде надіслано, щойно з’явиться зв’язок',
  error: 'Не вдалося синхронізувати. Повторюємо спробу; зміни збережено на пристрої',
};

(async () => {
  const backend = await makeBackend();
  let session = { user: null, key: null, S: null }, sync = null, status = 'idle';

  const persist = () => session.key && saveLocal(session.key, session.S);
  const editor = createEditor({
    onChange: (ids) => (sync ? sync.markDirty(ids) : persist()),
    onPersist: persist,
    onIdle: () => sync && sync.resume(),
  });
  for (const p of plugins) { try { p.setup(editor); } catch (e) { console.error('Плагін', p.id, e); } }

  function setStatus(s) {
    status = s;
    const el = $('#sync');
    el.dataset.s = s;
    el.title = STATUS[s] || s;
    el.setAttribute('aria-label', STATUS[s] || s);
    if (!$('#amenu').hidden) renderAccount();
  }
  $('#sync').onclick = () => editor.toast(STATUS[status] || status);

  const auth = backend && createAuthUI({ backend, onGuest: () => enterGuest() });
  const booting = (on, msg) => { document.body.classList.toggle('booting', on); if (msg) $('#bootmsg').textContent = msg; };

  // ─── Режими ────────────────────────────────────────────────────────────
  async function leave() {
    if (sync) { await sync.stop({ flushFirst: false }); sync = null; }
    flushLocal();
  }

  async function enterGuest() {
    await leave();
    const had = loadLocal('guest');
    session = { user: null, key: 'guest', S: had || seedState() };
    if (auth) auth.hide();
    setFlag('guest', '1');
    editor.load(session.S, { fitNow: !had });
    setStatus(backend ? 'local' : 'nocloud');
    renderAvatar();
    guestBanner();
    booting(false);
  }

  let entering = null;
  async function enterUser(u) {
    if ((session.user && session.user.id === u.id) || entering === u.id) return;
    entering = u.id;
    try { await enterUserInner(u); } finally { entering = null; }
  }
  async function enterUserInner(u) {
    await leave();
    if (auth) auth.hide();
    removeBanner();
    booting(true, 'Синхронізуємо дошки…');
    setFlag('guest', null);
    const key = keyFor(u), had = loadLocal(key);
    session = { user: u, key, S: had || seedState() };
    editor.load(session.S, { fitNow: !had });
    renderAvatar();
    sync = createSync({
      backend,
      getState: () => session.S,
      isBusy: editor.isBusy,
      onApplied: (ids) => editor.remoteApplied(ids),
      onStatus: setStatus,
      persist,
    });
    await Promise.race([sync.start(u), new Promise((r) => setTimeout(r, 8000))]);
    booting(false);
    if (!had) { session.S.boards.forEach((b) => (b.view = null)); editor.load(session.S, { fitNow: true }); }
    await offerGuestImport(u);
  }

  async function offerGuestImport(u) {
    const guest = loadLocal('guest');
    if (!guest || guest.pristine || getFlag('guest-declined:' + u.id)) return;
    const list = guest.boards.filter((b) => !isEmptyBoard(b));
    if (!list.length) return;
    const n = list.length;
    const r = await editor.dialog({
      title: 'Перенести дошки в акаунт?',
      body: `<p>На цьому пристрої є ${n} ${n === 1 ? 'дошка' : n < 5 ? 'дошки' : 'дошок'}, створених без акаунта: ${list.slice(0, 3).map((b) => '«' + esc(b.name) + '»').join(', ')}${n > 3 ? '…' : ''}. Перенести їх, щоб вони були на всіх ваших пристроях?</p>`,
      buttons: [{ label: 'Не зараз', value: 'no' }, { label: 'Перенести', kind: 'pri', value: 'yes' }],
    });
    if (r !== 'yes') { setFlag('guest-declined:' + u.id, '1'); return; }
    const S = session.S;
    if (S.pristine) { S.boards = []; S.pristine = false; }
    const { boards, added, idMap } = mergeGuestBoards(S.boards, list);
    S.boards = boards;
    for (const k in guest.log) S.log[k] = Math.max(S.log[k] || 0, guest.log[k]);
    if (idMap[guest.current]) S.current = idMap[guest.current];
    else if (added.length) S.current = added[0];
    saveLocal('guest-backup', guest, true);
    removeLocal('guest');
    sync.markDirty(added);
    editor.load(S);
    editor.toast(added.length ? 'Дошки перенесено в акаунт' : 'Ці дошки вже є в акаунті');
  }

  // ─── Банер для гостя ───────────────────────────────────────────────────
  function guestBanner() {
    removeBanner();
    if (!backend || sessionStorage.getItem('eskiz-banner-off')) return;
    const d = document.createElement('div');
    d.className = 'banner ui'; d.id = 'gbanner';
    d.innerHTML = '<span>Без акаунта дошки є лише на цьому пристрої.</span><button class="btn pri" data-a="in">Увійти</button><button class="tb" data-a="x" aria-label="Закрити"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
    d.onclick = (e) => {
      const a = e.target.closest('[data-a]');
      if (!a) return;
      if (a.dataset.a === 'in') showLogin();
      else { sessionStorage.setItem('eskiz-banner-off', '1'); removeBanner(); }
    };
    document.body.appendChild(d);
  }
  const removeBanner = () => { const b = $('#gbanner'); if (b) b.remove(); };
  function showLogin(mode = 'signin', msg = '') { removeBanner(); editor.hidePops(); auth.show(mode, msg); }

  // ─── Акаунт ────────────────────────────────────────────────────────────
  function renderAvatar() {
    const a = $('#ava');
    if (session.user) { a.className = 'ava'; a.textContent = (session.user.email || '?')[0]; }
    else { a.className = 'ava guest'; a.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>'; }
  }
  const IC = {
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 20V9M7 14l5-5 5 5M5 4h14"/></svg>',
    pr: '<svg viewBox="0 0 24 24"><path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><rect x="7" y="14" width="10" height="6" rx="1"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    in: '<svg viewBox="0 0 24 24"><path d="M9 4H5v16h4M14 8l4 4-4 4M18 12H7"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9H4z"/></svg>',
  };
  function renderAccount() {
    const u = session.user;
    const it = (a, ic, t, cls = '') => `<button class="mi ${cls}" data-a="${a}">${IC[ic]}${t}</button>`;
    $('#amenu').innerHTML =
      `<div class="ahead"><b>${u ? esc(u.email) : 'Без акаунта'}</b><span>${esc(STATUS[status] || '')}</span></div>` +
      (!u && backend ? it('login', 'in', 'Увійти або зареєструватися') + '<div class="msep"></div>' : '') +
      it('export', 'dl', 'Завантажити резервну копію') + it('import', 'up', 'Відновити з файлу') + it('print', 'pr', 'Друк або PDF') +
      '<div class="msep"></div>' +
      (u ? it('pass', 'key', 'Змінити пароль') + it('logout', 'out', 'Вийти') + it('delete', 'del', 'Видалити акаунт', 'bad') + '<div class="msep"></div>' : '') +
      `<a class="mi" href="${siteOrigin()}/">${IC.home}Про Ескіз</a>`;
  }
  $('#abtn').onclick = () => { const m = $('#amenu'), open = m.hidden; editor.hidePops(); if (open) { renderAccount(); m.hidden = false; } };
  $('#amenu').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    editor.hidePops();
    const a = b.dataset.a;
    if (a === 'login') showLogin();
    else if (a === 'export') editor.exportJSON();
    else if (a === 'import') $('#ifile').click();
    else if (a === 'print') editor.print();
    else if (a === 'pass') changePassword();
    else if (a === 'logout') logout();
    else if (a === 'delete') deleteAccount();
  });

  $('#ifile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let data;
    try { data = normState(JSON.parse(await f.text())); } catch { return editor.toast('Не вдалося прочитати файл резервної копії'); }
    const n = data.boards.length;
    const r = await editor.dialog({
      title: 'Відновити дошки з файлу',
      body: `<p>У файлі ${n} ${n === 1 ? 'дошка' : n < 5 ? 'дошки' : 'дошок'}. Додати їх до наявних чи замінити всі поточні дошки?</p>`,
      buttons: [{ label: 'Скасувати', value: null }, { label: 'Замінити все', kind: 'bad', value: 'replace' }, { label: 'Додати', kind: 'pri', value: 'add' }],
    });
    if (!r) return;
    const S = session.S, now = Date.now();
    if (r === 'replace') {
      S.boards.forEach((b) => { if (!data.boards.some((d) => d.id === b.id)) S.tomb[b.id] = now; });
      const old = S.boards.map((b) => b.id);
      S.boards = data.boards.map((b) => ({ ...b, t: now }));
      S.current = S.boards[0].id;
      S.log = data.log;
      S.pristine = false;
      editor.load(S, { fitNow: true });
      editor.dirty([...old, ...S.boards.map((b) => b.id)]);
    } else {
      if (S.pristine) { S.boards = []; S.pristine = false; }
      const { boards, added, idMap } = mergeGuestBoards(S.boards, data.boards, now);
      S.boards = boards;
      if (idMap[data.current]) S.current = idMap[data.current];
      else if (added.length) S.current = added[0];
      editor.load(S);
      editor.dirty(added);
    }
    editor.toast('Дошки відновлено');
  });

  async function changePassword(title = 'Новий пароль', intro = '') {
    const r = await editor.dialog({
      title,
      body: intro + '<label class="field"><span>Новий пароль</span><input id="np1" type="password" autocomplete="new-password" minlength="8"></label><label class="field"><span>Повторіть пароль</span><input id="np2" type="password" autocomplete="new-password"></label><p class="err" id="nperr"></p>',
      buttons: [{ label: 'Скасувати', value: null }, { label: 'Зберегти', kind: 'pri', value: 'ok', action: () => {
        const a = $('#np1').value, b = $('#np2').value, err = $('#nperr');
        if (a.length < 8) { err.textContent = 'Щонайменше 8 символів.'; return false; }
        if (a !== b) { err.textContent = 'Паролі не збігаються.'; return false; }
      } }],
    });
    if (r !== 'ok') return;
    try { await backend.updatePassword($('#np1').value); editor.toast('Пароль змінено'); }
    catch (ex) { editor.dialog({ title: 'Пароль не змінено', body: `<p>${esc(backend.humanError(ex))}</p>` }); }
  }

  async function logout() {
    if (sync && sync.hasUnsynced()) {
      try { await sync.flush(); } catch { /* перевіримо нижче */ }
      if (sync.hasUnsynced()) {
        const ok = await editor.dialog({
          title: 'Не всі зміни збережено в хмарі',
          body: '<p>Зараз немає зв’язку з сервером. Якщо вийти, останні зміни залишаться лише на цьому пристрої й з’являться в акаунті, коли ви знову увійдете тут.</p>',
          buttons: [{ label: 'Скасувати', value: false }, { label: 'Вийти все одно', kind: 'bad', value: true }],
        });
        if (!ok) return;
      }
    }
    const unsynced = sync && sync.hasUnsynced();
    const key = session.key;
    await leave();
    if (!unsynced) removeLocal(key);
    session = { user: null, key: null, S: null };
    editor.unload();
    try { await backend.signOut(); } catch { /* сесія все одно локально скинута */ }
    showLogin('signin');
  }

  async function deleteAccount() {
    const r = await editor.dialog({
      title: 'Видалити акаунт назавжди?',
      body: `<p>Буде видалено акаунт <b>${esc(session.user.email)}</b> і всі ваші дошки на всіх пристроях. Скасувати це неможливо. Радимо спершу завантажити резервну копію.</p><label class="field"><span>Щоб підтвердити, введіть слово «видалити»</span><input id="delc" autocomplete="off"></label><p class="err" id="delerr"></p>`,
      buttons: [{ label: 'Скасувати', value: null }, { label: 'Видалити акаунт', kind: 'bad', value: 'yes', action: () => {
        if ($('#delc').value.trim().toLowerCase() !== 'видалити') { $('#delerr').textContent = 'Введіть слово «видалити».'; return false; }
      } }],
    });
    if (r !== 'yes') return;
    const key = session.key;
    try {
      await leave();
      await backend.deleteAccount();
      removeLocal(key);
      session = { user: null, key: null, S: null };
      editor.unload();
      showLogin('signin', 'Акаунт і всі дошки видалено.');
    } catch (ex) {
      editor.dialog({ title: 'Не вдалося видалити акаунт', body: `<p>${esc(backend.humanError(ex))}</p>` });
    }
  }

  const askNewPassword = () => changePassword('Задайте новий пароль', '<p>Ви перейшли за посиланням для відновлення. Введіть новий пароль для акаунта.</p>');

  addEventListener('beforeunload', (e) => {
    flushLocal();
    if (sync && sync.hasUnsynced() && navigator.onLine) { sync.flush(); }
  });

  // ─── Запуск ────────────────────────────────────────────────────────────
  if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_BACKEND !== 'mock') navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (!backend) { await enterGuest(); return; }
  const hashErr = new URLSearchParams(location.hash.slice(1)).get('error_description');
  backend.onAuth((ev, u) => {
    if (ev === 'PASSWORD_RECOVERY') { if (u) enterUser(u).then(askNewPassword); else askNewPassword(); return; }
    if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && u) enterUser(u);
  });
  const u = await backend.getUser();
  if (u) await enterUser(u);
  else if ((getFlag('guest') === '1' || location.hash === '#guest') && !hashErr && !/sign(in|up)/.test(location.hash)) await enterGuest();
  else {
    booting(false);
    showLogin(location.hash.includes('signup') ? 'signup' : 'signin', hashErr ? 'Посилання застаріло або вже використане. Увійдіть ще раз або надішліть нове.' : '');
  }
  if (hashErr) history.replaceState(null, '', location.pathname);
  addEventListener('hashchange', () => {
    if (session.user) return;
    if (location.hash === '#guest') enterGuest();
    else if (/^#sign(in|up)$/.test(location.hash)) showLogin(location.hash === '#signup' ? 'signup' : 'signin');
  });
})();
