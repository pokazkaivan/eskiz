import '@fontsource/onest/400.css';
import '@fontsource/onest/500.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './app.css';
import { seedState, normState, mergeGuestBoards, isEmptyBoard, esc, BOARD_LIMIT, putTrash } from './model.js';
import { loadLocal, saveLocal, removeLocal, keyFor, getFlag, setFlag, flushLocal } from './store.js';
import { createEditor } from './editor.js';
import { createSync } from './sync.js';
import { siteOrigin } from '../shared/hosts.js';
import { createAuthUI } from './auth.js';
import plugins from './plugins/index.js';
import { t, plural, translateDom, currentLang } from './i18n.js';
import { LANGS, setLang, getTheme, setTheme, applyTheme, THEMES, THEME_ICONS } from '../shared/prefs.js';
const limitWarned = new Set(); // дошки, про ліміт яких уже сказали в цій сесії

const $ = (s) => document.querySelector(s);

async function makeBackend() {
  if (import.meta.env.VITE_BACKEND === 'mock') return (await import('./backend/mock.js')).createMockBackend();
  if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) {
    return (await import('./backend/supabase.js')).createSupabaseBackend(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
  }
  return null;
}

const statusText = (s) => (s === 'idle' ? '…' : t('st.' + s));
translateDom();
// На app.<домен> логотип веде на лендінг основного домену.
if (siteOrigin()) document.querySelectorAll('a.abrand').forEach((a) => { a.href = siteOrigin() + (currentLang() === 'uk' ? '/uk/' : '/'); });
applyTheme();

(async () => {
  const backend = await makeBackend();
  let session = { user: null, key: null, S: null }, sync = null, status = 'idle';

  const persist = () => session.key && saveLocal(session.key, session.S);
  const editor = createEditor({
    onChange: (ids) => (sync ? sync.markDirty(ids) : persist()),
    onPersist: persist,
    onIdle: () => sync && sync.resume(),
  });
  editor.backend = backend;
  const setUser = (u) => { editor.user = u; editor.emit('user', u); };
  for (const p of plugins) { try { p.setup(editor); } catch (e) { console.error('Плагін', p.id, e); } }

  function setStatus(s) {
    status = s;
    const el = $('#sync');
    el.dataset.s = s;
    el.title = statusText(s);
    el.setAttribute('aria-label', statusText(s));
    if (!$('#amenu').hidden) renderAccount();
  }
  $('#sync').onclick = () => editor.toast(statusText(status));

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
    setUser(null);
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
    booting(true, t('boot.sync'));
    setFlag('guest', null);
    // Листи (вхід, відновлення пароля) приходитимуть мовою, якою людина користується застосунком.
    if (backend.setLang && u.lang !== currentLang()) backend.setLang(currentLang()).catch(() => {});
    const key = keyFor(u), had = loadLocal(key);
    session = { user: u, key, S: had || seedState() };
    setUser(u);
    editor.load(session.S, { fitNow: !had });
    renderAvatar();
    sync = createSync({
      backend,
      getState: () => session.S,
      isBusy: editor.isBusy,
      onApplied: (ids) => editor.remoteApplied(ids),
      onStatus: setStatus,
      persist,
      onLimit: (b) => { if (!limitWarned.has(b.id)) { limitWarned.add(b.id); editor.toast(t('board.limit.cloud', { name: b.name })); } },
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
      title: t('import.q'),
      body: `<p>${t('import.body', { n, boards: plural(n, 'n.boards'), list: list.slice(0, 3).map((b) => '«' + esc(b.name) + '»').join(', ') + (n > 3 ? '…' : '') })}</p>`,
      buttons: [{ label: t('import.no'), value: 'no' }, { label: t('import.yes'), kind: 'pri', value: 'yes' }],
    });
    if (r !== 'yes') { setFlag('guest-declined:' + u.id, '1'); return; }
    const S = session.S;
    if (S.pristine) { S.boards = []; S.pristine = false; }
    const { boards, added, idMap, skipped } = mergeGuestBoards(S.boards, list, Date.now(), BOARD_LIMIT);
    S.boards = boards;
    for (const k in guest.log) S.log[k] = Math.max(S.log[k] || 0, guest.log[k]);
    if (idMap[guest.current]) S.current = idMap[guest.current];
    else if (added.length) S.current = added[0];
    saveLocal('guest-backup', guest, true);
    removeLocal('guest');
    sync.markDirty(added);
    editor.load(S);
    editor.toast(skipped ? t('board.limit.skipped', { n: skipped }) : t(added.length ? 'import.done' : 'import.same'));
  }

  // ─── Банер для гостя ───────────────────────────────────────────────────
  function guestBanner() {
    removeBanner();
    if (!backend || sessionStorage.getItem('eskiz-banner-off')) return;
    const d = document.createElement('div');
    d.className = 'banner ui'; d.id = 'gbanner';
    d.innerHTML = `<span>${t('banner.text')}</span><button class="btn pri" data-a="in">${t('banner.in')}</button><button class="tb" data-a="x" aria-label="${t('close')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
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
      `<div class="ahead"><b>${u ? esc(u.email) : t('acc.guest')}</b><span>${esc(statusText(status))}</span></div>` +
      (!u && backend ? it('login', 'in', t('acc.login')) + '<div class="msep"></div>' : '') +
      prefsRows() + '<div class="msep"></div>' +
      it('export', 'dl', t('acc.export')) + it('import', 'up', t('acc.import')) + it('print', 'pr', t('acc.print')) +
      '<div class="msep"></div>' +
      (u ? it('pass', 'key', t('acc.pass')) + it('logout', 'out', t('acc.logout')) + it('delete', 'del', t('acc.delete'), 'bad') + '<div class="msep"></div>' : '') +
      `<a class="mi" href="${siteOrigin()}${currentLang() === 'uk' ? '/uk/' : '/'}">${IC.home}${t('acc.about')}</a>`;
  }
  // ─── Мова й тема ───────────────────────────────────────────────────────
  const LANG_NAMES = { en: 'English', uk: 'Українська' };
  function prefsRows() {
    const th = getTheme(), lg = currentLang();
    return `<div class="mrow2"><span>${t('acc.theme')}</span><div class="seg" role="radiogroup" aria-label="${t('acc.theme')}">${THEMES.map((x) =>
      `<button type="button" role="radio" aria-checked="${x === th}" class="${x === th ? 'on' : ''}" data-theme="${x}" title="${t('theme.' + x)}" aria-label="${t('theme.' + x)}">${THEME_ICONS[x]}</button>`).join('')}</div></div>` +
      `<div class="mrow2"><span>${t('acc.lang')}</span><div class="seg txt" role="radiogroup" aria-label="${t('acc.lang')}">${LANGS.map((x) =>
      `<button type="button" role="radio" aria-checked="${x === lg}" class="${x === lg ? 'on' : ''}" data-lang="${x}" lang="${x}" title="${LANG_NAMES[x]}">${x === 'uk' ? 'УК' : 'EN'}</button>`).join('')}</div></div>`;
  }
  function chooseTheme(x) {
    setTheme(x);
    if (session.S && session.S.prefs.theme !== x) { session.S.prefs.theme = x; editor.dirty([]); }
  }
  async function chooseLang(x) {
    if (x === currentLang()) return;
    setLang(x);
    if (session.user && backend.setLang) { try { await backend.setLang(x); } catch { /* мова листів оновиться наступного разу */ } }
    flushLocal();
    location.reload();
  }
  // Тема з акаунта (обрана на іншому пристрої) має перевагу над локальною.
  editor.on('render', () => {
    const x = session.S && session.S.prefs.theme;
    if (THEMES.includes(x) && x !== getTheme()) setTheme(x);
  });

  $('#abtn').onclick = () => { const m = $('#amenu'), open = m.hidden; editor.hidePops(); if (open) { renderAccount(); m.hidden = false; } };
  $('#amenu').addEventListener('click', async (e) => {
    const th = e.target.closest('button[data-theme]');
    if (th) { chooseTheme(th.dataset.theme); renderAccount(); return; }
    const lg = e.target.closest('button[data-lang]');
    if (lg) { chooseLang(lg.dataset.lang); return; }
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
    try { data = normState(JSON.parse(await f.text())); } catch { return editor.toast(t('restore.bad')); }
    const n = data.boards.length;
    const r = await editor.dialog({
      title: t('restore.q'),
      body: `<p>${t('restore.body', { n, boards: plural(n, 'n.boards') })}</p>`,
      buttons: [{ label: t('cancel'), value: null }, { label: t('restore.replace'), kind: 'bad', value: 'replace' }, { label: t('restore.add'), kind: 'pri', value: 'add' }],
    });
    if (!r) return;
    const S = session.S, now = Date.now();
    let cut = 0;
    if (r === 'replace') {
      const keep = data.boards.slice(0, BOARD_LIMIT);
      cut = data.boards.length - keep.length;
      // Замінені дошки — у кошик: їх можна відновити протягом 30 днів.
      S.boards.forEach((b) => { if (!keep.some((d) => d.id === b.id)) { putTrash(S, b, now); S.tomb[b.id] = now; } });
      const old = S.boards.map((b) => b.id);
      S.boards = keep.map((b) => ({ ...b, t: now }));
      S.current = S.boards[0].id;
      S.log = data.log;
      S.pristine = false;
      editor.load(S, { fitNow: true });
      editor.dirty([...old, ...S.boards.map((b) => b.id)]);
    } else {
      if (S.pristine) { S.boards = []; S.pristine = false; }
      const { boards, added, idMap, skipped } = mergeGuestBoards(S.boards, data.boards, now, BOARD_LIMIT);
      cut = skipped;
      S.boards = boards;
      if (idMap[data.current]) S.current = idMap[data.current];
      else if (added.length) S.current = added[0];
      editor.load(S);
      editor.dirty(added);
    }
    editor.toast(cut ? t('board.limit.skipped', { n: cut }) : t('restore.done'));
  });

  async function changePassword(title = t('pass.title'), intro = '') {
    const r = await editor.dialog({
      title,
      body: intro + `<label class="field"><span>${t('pass.new')}</span><input id="np1" type="password" autocomplete="new-password" minlength="8"></label><label class="field"><span>${t('pass.repeat')}</span><input id="np2" type="password" autocomplete="new-password"></label><p class="err" id="nperr"></p>`,
      buttons: [{ label: t('cancel'), value: null }, { label: t('save'), kind: 'pri', value: 'ok', action: () => {
        const a = $('#np1').value, b = $('#np2').value, err = $('#nperr');
        if (a.length < 8) { err.textContent = t('pass.min'); return false; }
        if (a !== b) { err.textContent = t('pass.mismatch'); return false; }
      } }],
    });
    if (r !== 'ok') return;
    try { await backend.updatePassword($('#np1').value); editor.toast(t('pass.done')); }
    catch (ex) { editor.dialog({ title: t('pass.fail'), body: `<p>${esc(backend.humanError(ex))}</p>` }); }
  }

  async function logout() {
    if (sync && sync.hasUnsynced()) {
      try { await sync.flush(); } catch { /* перевіримо нижче */ }
      if (sync.hasUnsynced()) {
        const ok = await editor.dialog({
          title: t('logout.q'),
          body: `<p>${t('logout.body')}</p>`,
          buttons: [{ label: t('cancel'), value: false }, { label: t('logout.anyway'), kind: 'bad', value: true }],
        });
        if (!ok) return;
      }
    }
    const unsynced = sync && sync.hasUnsynced();
    const key = session.key;
    await leave();
    if (!unsynced) removeLocal(key);
    session = { user: null, key: null, S: null };
    editor.unload(); setUser(null);
    try { await backend.signOut(); } catch { /* сесія все одно локально скинута */ }
    showLogin('signin');
  }

  async function deleteAccount() {
    const r = await editor.dialog({
      title: t('delacc.q'),
      body: `<p>${t('delacc.body', { email: esc(session.user.email) })}</p><label class="field"><span>${t('delacc.label')}</span><input id="delc" autocomplete="off"></label><p class="err" id="delerr"></p>`,
      buttons: [{ label: t('cancel'), value: null }, { label: t('delacc.btn'), kind: 'bad', value: 'yes', action: () => {
        if ($('#delc').value.trim().toLowerCase() !== t('delacc.word')) { $('#delerr').textContent = t('delacc.err'); return false; }
      } }],
    });
    if (r !== 'yes') return;
    const key = session.key;
    try {
      await leave();
      await backend.deleteAccount();
      removeLocal(key);
      session = { user: null, key: null, S: null };
      editor.unload(); setUser(null);
      showLogin('signin', t('delacc.done'));
    } catch (ex) {
      editor.dialog({ title: t('delacc.fail'), body: `<p>${esc(backend.humanError(ex))}</p>` });
    }
  }

  const askNewPassword = () => changePassword(t('pass.recover.title'), `<p>${t('pass.recover.body')}</p>`);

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
    showLogin(location.hash.includes('signup') ? 'signup' : 'signin', hashErr ? t('link.expired') : '');
  }
  if (hashErr) history.replaceState(null, '', location.pathname);
  addEventListener('hashchange', () => {
    if (session.user) return;
    if (location.hash === '#guest') enterGuest();
    else if (/^#sign(in|up)$/.test(location.hash)) showLogin(location.hash === '#signup' ? 'signup' : 'signin');
  });
})();
