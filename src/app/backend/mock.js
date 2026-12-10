// Мок-бекенд для e2e-тестів. Потрапляє в збірку лише з VITE_BACKEND=mock.
// Сервер імітує тестовий раннер через window.__mock (expose_function у Playwright),
// тож кілька браузерних контекстів («пристроїв») ділять одне сховище.
const M = () => window.__mock;
const call = async (op, args) => {
  if (M().offline && (await M().offline())) throw new Error('Failed to fetch');
  const r = JSON.parse(await M().call(op, JSON.stringify(args || {})));
  if (r && r.error) throw new Error(r.error);
  return r && r.ok;
};
import { humanError } from './errors.js';

export function createMockBackend() {
  let user = null;
  const listeners = new Set();
  const KEY = 'mock-session';
  try { user = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { user = null; }
  const setUser = (u, ev) => {
    user = u;
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* */ }
    listeners.forEach((f) => f(ev, u));
  };
  const auth = (op, a) => call(op, { ...a, uid: user && user.id });
  return {
    kind: 'mock',
    humanError,
    async getUser() { return user; },
    onAuth(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signUp(email, password) { const r = await call('signUp', { email, password }); return { needsConfirm: !r.confirmed }; },
    async signIn(email, password) { setUser(await call('signIn', { email, password }), 'SIGNED_IN'); },
    async magicLink(email) { await call('magicLink', { email }); },
    async resetPassword(email) { await call('resetPassword', { email }); },
    async updatePassword(password) { await auth('updatePassword', { password }); },
    async setLang() { /* мок: мова листів не потрібна */ },
    async signOut() { setUser(null, 'SIGNED_OUT'); },
    async deleteAccount() { await auth('deleteAccount'); setUser(null, 'SIGNED_OUT'); },
    // Медіа в моку: спільне сховище раннера (кілька «пристроїв»), вміст — data URL.
    media: {
      async upload(path, blob) { const u = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); await call('mediaPut', { path, u, uid: user && user.id }); },
      async download(path) { const u = await call('mediaGet', { path, uid: user && user.id }); if (!u) throw new Error('not found'); return (await fetch(u)).blob(); },
      list: (prefix) => call('mediaList', { prefix, uid: user && user.id }),
      remove: (paths) => call('mediaRemove', { paths, uid: user && user.id }),
      async orphans() { return new Map(await call('orphans', { uid: user && user.id })); },
      markOrphans: (list) => call('markOrphans', { list, uid: user && user.id }),
      unmarkOrphans: (paths) => call('unmarkOrphans', { paths, uid: user && user.id }),
    },
    listBoards: () => auth('listBoards'),
    getBoard: (id) => auth('getBoard', { id }),
    saveBoard: (b) => auth('saveBoard', { b }),
    getSettings: () => auth('getSettings'),
    saveSettings: (s) => auth('saveSettings', { s }),
    subscribe(userId, { onBoard, onSettings, onStatus }) {
      let since = 0, alive = true;
      const tick = async () => {
        if (!alive) return;
        try {
          if (M().offline && (await M().offline())) { onStatus('error'); return; }
          const ev = JSON.parse(await M().call('events', JSON.stringify({ uid: userId, since })));
          onStatus('live');
          for (const e of ev.ok) { since = Math.max(since, e.seq); e.kind === 'board' ? onBoard(e.row) : onSettings(e.row); }
        } catch { onStatus('error'); }
      };
      const t = setInterval(tick, 250);
      tick();
      return () => { alive = false; clearInterval(t); };
    },
  };
}
