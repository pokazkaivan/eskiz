// Сервер у пам'яті з тією ж логікою, що й SQL-функції save_board / save_settings (новіша версія перемагає).
export function createServer() {
  const boards = new Map(); // uid -> Map(id -> row)
  const settings = new Map();
  const subs = new Set();
  let offline = false;
  const guard = () => { if (offline) throw new Error('Failed to fetch'); };
  const emit = (uid, kind, row) => subs.forEach((s) => s.uid === uid && (kind === 'board' ? s.onBoard(structuredClone(row)) : s.onSettings(structuredClone(row))));
  const userBoards = (uid) => boards.get(uid) || (boards.set(uid, new Map()), boards.get(uid));
  return {
    boards, settings,
    setOffline(v) { offline = v; subs.forEach((s) => s.onStatus(v ? 'error' : 'live')); },
    backendFor(uid) {
      return {
        async listBoards() { guard(); return [...userBoards(uid).values()].map((r) => structuredClone(r)).sort((a, b) => a.position - b.position); },
        async getBoard(id) { guard(); const r = userBoards(uid).get(id); return r ? structuredClone(r) : null; },
        async saveBoard(b) {
          guard();
          const m = userBoards(uid), cur = m.get(b.id);
          if (cur && cur.ts > b.ts) return false;
          const prev = m.get(b.id); // deletedAt — як deleted_at у базі
          const deletedAt = b.deleted ? (prev && prev.deleted && prev.deletedAt) || Date.now() : null;
          const row = structuredClone({ id: b.id, name: b.name, position: b.position, data: b.data, deleted: !!b.deleted, ts: b.ts, deletedAt });
          m.set(b.id, row);
          emit(uid, 'board', row);
          return true;
        },
        async getSettings() { guard(); const s = settings.get(uid); return s ? structuredClone(s) : null; },
        async saveSettings(s) {
          guard();
          const cur = settings.get(uid);
          if (cur && cur.ts > s.ts) return false;
          settings.set(uid, structuredClone(s));
          emit(uid, 'settings', s);
          return true;
        },
        subscribe(id, h) { const s = { uid: id, ...h }; subs.add(s); h.onStatus(offline ? 'error' : 'live'); return () => subs.delete(s); },
      };
    },
  };
}
