// Локальне збереження стану в браузері (працює офлайн). Окремий ключ для гостя й для кожного акаунта.
import { normState } from './model.js';

const PREFIX = 'eskiz:v2:';
export const keyFor = (user) => (user ? 'u:' + user.id : 'guest');

export function loadLocal(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? normState(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

let t = 0, pendingWrite = null;
export function saveLocal(key, state, now = false) {
  pendingWrite = () => {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(state));
    } catch (e) {
      console.warn('Ескіз: не вдалося зберегти локально', e);
    }
  };
  clearTimeout(t);
  if (now) { pendingWrite(); pendingWrite = null; } else t = setTimeout(() => { pendingWrite && pendingWrite(); pendingWrite = null; }, 250);
}
export function flushLocal() { clearTimeout(t); if (pendingWrite) { pendingWrite(); pendingWrite = null; } }

export function removeLocal(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* */ }
}

export function getFlag(name) { try { return localStorage.getItem(PREFIX + 'flag:' + name); } catch { return null; } }
export function setFlag(name, v) { try { v == null ? localStorage.removeItem(PREFIX + 'flag:' + name) : localStorage.setItem(PREFIX + 'flag:' + name, v); } catch { /* */ } }

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLocal);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushLocal());
}
