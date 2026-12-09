// Синхронізація стану з сервером.
// Принципи: локальна копія завжди робоча (офлайн), зміни ставляться в чергу (state.pending),
// сервер приймає лише новіші версії (save_board повертає false, якщо його версія новіша),
// чужі зміни для дошки, яку ви саме редагуєте, відкладаються до кінця жесту/редагування.
import { normBoard, normLog, normPrefs, boardData, isEmptyBoard, putTrash, dropTrash, trashUntil } from './model.js';
import { t as tr } from './i18n.js';

export function createSync({ backend, getState, isBusy, onApplied, onStatus, persist, onLimit = () => {} }) {
  let user = null, unsub = null, timer = 0, pushing = false, again = false, backoff = 0, retryT = 0;
  let status = 'idle', live = false, lastSettings = '';
  const deferred = new Map();
  const S = () => getState();
  const setStatus = (s) => { if (s !== status) { status = s; onStatus(s); } };
  const settingsKey = () => JSON.stringify([S().prefs, S().log]);

  const pendingSet = () => new Set(S().pending);
  // Лічильник змін кожної дошки: зміна, зроблена поки попередня версія летить на сервер,
  // не має загубитися, коли відповідь прийде (тоді дошка лишається в черзі).
  const gen = new Map();
  function addPending(ids) {
    const p = pendingSet();
    ids.forEach((id) => { p.add(id); gen.set(id, (gen.get(id) || 0) + 1); });
    S().pending = [...p];
  }
  function dropPending(id) { S().pending = S().pending.filter((x) => x !== id); }

  function markDirty(ids = []) {
    const st = S();
    addPending(ids);
    const k = settingsKey();
    if (k !== lastSettings) { lastSettings = k; st.spending = true; st.mt = Date.now(); }
    persist();
    schedule(700);
  }

  function schedule(ms) {
    if (!user) return;
    clearTimeout(timer);
    timer = setTimeout(push, ms);
  }

  const isNetwork = (e) => /fetch|network|offline|load failed|timeout/i.test(String(e && e.message || e));

  async function push() {
    if (!user) return;
    if (pushing) { again = true; return; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { setStatus('offline'); return; }
    pushing = true;
    setStatus('saving');
    try {
      const st = S();
      for (const id of [...st.pending]) {
        const g = gen.get(id);
        const i = st.boards.findIndex((b) => b.id === id);
        const b = st.boards[i];
        let ok;
        if (b) {
          try { ok = await backend.saveBoard({ id, name: b.name, position: i, data: boardData(b), ts: b.t || Date.now(), deleted: false }); }
          catch (e) {
            // Ліміт дощок на сервері (наприклад, дві офлайн-сесії створили по дошці): лишаємо дошку локально.
            if (/board_limit/.test(String(e && (e.message || e.hint) || e))) { dropPending(id); onLimit(b); persist(); continue; }
            throw e;
          }
        }
        if (!b && st.tomb[id]) {
          // Вміст видаленої дошки лишається на сервері, поки вона в кошику; «назавжди» — порожні дані.
          const tr = (st.trash || []).find((e) => e.board.id === id);
          ok = await backend.saveBoard({ id, name: tr ? tr.board.name : 'deleted', position: 0, data: tr ? boardData(tr.board) : {}, ts: st.tomb[id], deleted: true });
        }
        else if (!b) { dropPending(id); continue; }
        if (!ok) {
          // На сервері новіша версія — беремо її.
          const r = await backend.getBoard(id);
          dropPending(id);
          if (r) applyRow(r, true);
        } else if (gen.get(id) !== g) {
          again = true; // поки зберігали, дошку змінили — відправимо ще раз
        } else {
          dropPending(id);
          if (!b) delete st.tomb[id];
        }
        persist();
      }
      if (st.spending) {
        const ok = await backend.saveSettings({ prefs: st.prefs, log: st.log, ts: st.mt || Date.now() });
        st.spending = false;
        if (!ok) { const r = await backend.getSettings(); if (r) applySettings(r, true); }
        persist();
      }
      backoff = 0;
      setStatus(S().pending.length || S().spending ? 'saving' : live ? 'synced' : 'saved');
    } catch (e) {
      setStatus(isNetwork(e) ? 'offline' : 'error');
      backoff = Math.min(30000, backoff ? backoff * 2 : 2000);
      clearTimeout(retryT);
      retryT = setTimeout(() => push(), backoff);
    } finally {
      pushing = false;
      if (again) { again = false; schedule(300); }
    }
  }

  /** Застосувати рядок з сервера. force — навіть якщо дошка в черзі (сервер відхилив нашу версію). */
  function applyRow(r, force = false) {
    const st = S();
    if (!r || typeof r.id !== 'string') return false;
    if (!force && st.pending.includes(r.id)) return false;
    if (isBusy(r.id)) { deferred.set(r.id, r); return false; }
    const i = st.boards.findIndex((b) => b.id === r.id);
    const l = st.boards[i];
    if (r.deleted) {
      // Кошик: видалена дошка з вмістом — у кошик (на всіх пристроях), без вмісту — остаточно.
      if (force || (!(st.tomb[r.id] > r.ts) && !(l && (l.t || 0) > r.ts))) {
        const nb = normBoard({ id: r.id, name: r.name, ts: r.ts, data: r.data });
        if (r.deletedAt && !isEmptyBoard(nb) && Date.now() < trashUntil({ at: r.deletedAt })) putTrash(st, nb, r.deletedAt);
        else dropTrash(st, r.id);
      }
      if (l && (force || (l.t || 0) <= r.ts)) {
        st.tomb[r.id] = Math.max(st.tomb[r.id] || 0, r.ts);
        st.boards.splice(i, 1);
        if (!st.boards.length) st.boards.push(normBoard({ name: tr('board.n', { n: 1 }) }));
        if (st.current === r.id) st.current = st.boards[0].id;
        onApplied([r.id], { removed: true });
        return true;
      }
      return false;
    }
    if (st.tomb[r.id] && st.tomb[r.id] >= r.ts && !force) return false;
    if (l && !force && (l.t || 0) >= r.ts) return false;
    const nb = normBoard({ id: r.id, name: r.name, ts: r.ts, data: r.data });
    if (l) { nb.view = l.view; st.boards[i] = nb; } else st.boards.push(nb);
    delete st.tomb[r.id];
    dropTrash(st, r.id); // відновили на іншому пристрої
    onApplied([r.id], { added: !l });
    return true;
  }

  function applySettings(r, force = false) {
    const st = S();
    if (!r || (!force && (st.spending || (st.mt || 0) >= r.ts))) return false;
    st.prefs = normPrefs(r.prefs);
    st.log = normLog(r.log);
    st.mt = r.ts;
    lastSettings = settingsKey();
    onApplied([], { settings: true });
    return true;
  }

  async function pull() {
    const [rows, settings] = await Promise.all([backend.listBoards(), backend.getSettings()]);
    const st = S();
    const live = rows.filter((r) => !r.deleted);
    if (st.pristine && live.length) {
      // Демо-дошку, яку ніхто не редагував, замінюємо дошками з акаунта.
      st.boards = [];
      st.pending = [];
      st.pristine = false;
    }
    const onServer = new Set(rows.map((r) => r.id));
    for (const r of rows) applyRow(r);
    // Локальні дошки, яких немає на сервері (створені офлайн або до входу), — відправити.
    const extra = st.boards.filter((b) => !onServer.has(b.id) && !(st.pristine && (b.t || 0) === 0)).map((b) => b.id);
    if (extra.length) addPending(extra);
    // Порядок як на сервері.
    const pos = new Map(rows.map((r) => [r.id, r.position]));
    st.boards.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));
    if (!st.boards.length) st.boards.push(normBoard({ name: tr('board.n', { n: 1 }) }));
    if (!st.boards.some((b) => b.id === st.current)) st.current = st.boards[0].id;
    if (settings) applySettings(settings);
    else if (!st.pristine) st.spending = true;
    lastSettings = settingsKey();
    persist();
    onApplied(null, { full: true });
  }

  async function start(u) {
    user = u;
    lastSettings = settingsKey();
    setStatus('connecting');
    try {
      await pull();
    } catch (e) {
      setStatus(isNetwork(e) ? 'offline' : 'error');
    }
    unsub = backend.subscribe(u.id, {
      onBoard: (r) => applyRow(r),
      onSettings: (r) => applySettings(r),
      onStatus: async (s) => {
        const wasLive = live;
        live = s === 'live';
        if (live && !wasLive && status !== 'connecting') {
          try { await pull(); } catch { /* наступна спроба при наступному з’єднанні */ }
          schedule(100);
        }
        if (!live && status === 'synced') setStatus('saved');
        if (live && status === 'saved') setStatus('synced');
      },
    });
    schedule(50);
  }

  async function stop({ flushFirst = true } = {}) {
    if (flushFirst && user) { clearTimeout(timer); await push(); }
    clearTimeout(timer); clearTimeout(retryT);
    if (unsub) unsub();
    unsub = null; user = null; live = false;
    setStatus('idle');
  }

  /** Викликається редактором, коли жест/редагування закінчилось. */
  function resume() {
    if (!deferred.size) return;
    const rows = [...deferred.values()];
    deferred.clear();
    rows.forEach((r) => applyRow(r));
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => schedule(100));
    window.addEventListener('offline', () => user && setStatus('offline'));
  }

  return {
    start, stop, markDirty, resume, pull,
    flush: () => { clearTimeout(timer); return push(); },
    get status() { return status; },
    get active() { return !!user; },
    hasUnsynced: () => S().pending.length > 0 || !!S().spending,
  };
}
