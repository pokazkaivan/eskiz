// Адаптер Supabase: авторизація за email, таблиці boards / user_settings, realtime.
import { createClient } from '@supabase/supabase-js';
import { appBase } from '../../shared/hosts.js';

import { humanError } from './errors.js';
import { currentLang } from '../i18n.js';
export { humanError };

const rowToBoard = (r) => ({ id: r.id, name: r.name, position: r.position, data: r.data || {}, deleted: !!r.deleted, ts: Number(r.client_updated_at) || 0, deletedAt: r.deleted_at ? Date.parse(r.deleted_at) : null });
const userOf = (s) => (s && s.user ? { id: s.user.id, email: s.user.email, lang: (s.user.user_metadata || {}).lang || null } : null);

export function createSupabaseBackend(url, key) {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const redirect = () => location.origin + appBase();
  const check = ({ error, data }) => { if (error) throw error; return data; };
  async function removeAllMedia(uid) {
    for (let i = 0; i < 50; i++) {
      const { data, error } = await sb.storage.from('media').list(uid, { limit: 1000 });
      if (error || !data || !data.length) return;
      const { error: e2 } = await sb.storage.from('media').remove(data.map((f) => uid + '/' + f.name));
      if (e2) throw e2;
    }
  }

  return {
    kind: 'supabase',
    humanError,
    async getUser() {
      const { data } = await sb.auth.getSession();
      return userOf(data.session);
    },
    onAuth(cb) {
      const { data } = sb.auth.onAuthStateChange((ev, session) => cb(ev, userOf(session)));
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password) {
      const d = check(await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect(), data: { lang: currentLang() } } }));
      // Supabase не розкриває, чи пошта вже зайнята: повертає користувача без identities.
      if (d.user && Array.isArray(d.user.identities) && d.user.identities.length === 0) throw new Error('User already registered');
      return { needsConfirm: !d.session };
    },
    async signIn(email, password) { check(await sb.auth.signInWithPassword({ email, password })); },
    async magicLink(email) { check(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect(), shouldCreateUser: true, data: { lang: currentLang() } } })); },
    async resetPassword(email) { check(await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect() })); },
    async updatePassword(password) { check(await sb.auth.updateUser({ password })); },
    /** Мова листів (підтвердження, вхід, відновлення) — зберігається в профілі користувача. */
    async setLang(lang) { check(await sb.auth.updateUser({ data: { lang } })); },
    async signOut() { await sb.auth.signOut(); },
    async deleteAccount() {
      // Спершу файли медіа (Storage API), потім сам акаунт. Якщо бакета немає — просто йдемо далі.
      const { data } = await sb.auth.getUser();
      if (data && data.user) await removeAllMedia(data.user.id);
      check(await sb.rpc('delete_account'));
      await sb.auth.signOut({ scope: 'local' });
    },
    /** Медіа-стікери: приватний бакет media, шлях {user_id}/{файл}. */
    media: {
      async upload(path, blob) { const { error } = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: '31536000' }); if (error && !/exists|Duplicate/i.test(error.message)) throw error; },
      async download(path) { const { data, error } = await sb.storage.from('media').download(path); if (error) throw error; return data; },
      /** Усі файли в теці користувача: [{ name, created }]. */
      async list(prefix) {
        const out = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await sb.storage.from('media').list(prefix, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
          if (error) throw error;
          for (const f of data || []) if (f.id) out.push({ name: f.name, created: Date.parse(f.created_at) || 0 });
          if (!data || data.length < 1000) return out;
        }
      },
      async remove(paths) {
        for (let i = 0; i < paths.length; i += 100) { const { error } = await sb.storage.from('media').remove(paths.slice(i, i + 100)); if (error) throw error; }
      },
      /** Позначки «без посилань із …»: Map(шлях → мс). */
      async orphans() { return new Map(check(await sb.from('media_orphans').select('path,since')).map((r) => [r.path, Date.parse(r.since)])); },
      async markOrphans(list) { if (list.length) check(await sb.from('media_orphans').upsert(list.map((x) => ({ path: x.path, since: new Date(x.since).toISOString() })), { onConflict: 'user_id,path' })); },
      async unmarkOrphans(paths) { for (let i = 0; i < paths.length; i += 100) check(await sb.from('media_orphans').delete().in('path', paths.slice(i, i + 100))); },
    },

    async listBoards() {
      const rows = check(await sb.from('boards').select('id,name,position,data,deleted,client_updated_at,deleted_at').order('position'));
      return rows.map(rowToBoard);
    },
    async getBoard(id) {
      const rows = check(await sb.from('boards').select('id,name,position,data,deleted,client_updated_at,deleted_at').eq('id', id).limit(1));
      return rows[0] ? rowToBoard(rows[0]) : null;
    },
    async saveBoard(b) {
      return !!check(await sb.rpc('save_board', { p_id: b.id, p_name: b.name, p_position: b.position, p_data: b.data, p_ts: b.ts, p_deleted: !!b.deleted }));
    },
    async getSettings() {
      const rows = check(await sb.from('user_settings').select('prefs,log,client_updated_at').limit(1));
      return rows[0] ? { prefs: rows[0].prefs, log: rows[0].log, ts: Number(rows[0].client_updated_at) || 0 } : null;
    },
    async saveSettings(s) {
      return !!check(await sb.rpc('save_settings', { p_prefs: s.prefs, p_log: s.log, p_ts: s.ts }));
    },
    subscribe(userId, { onBoard, onSettings, onStatus }) {
      const ch = sb.channel('eskiz-' + userId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'boards', filter: 'user_id=eq.' + userId }, (p) => {
          if (p.new && p.new.id) onBoard(rowToBoard(p.new));
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_settings', filter: 'user_id=eq.' + userId }, (p) => {
          if (p.new) onSettings({ prefs: p.new.prefs, log: p.new.log, ts: Number(p.new.client_updated_at) || 0 });
        })
        .subscribe((status) => onStatus(status === 'SUBSCRIBED' ? 'live' : status === 'CLOSED' ? 'closed' : 'error'));
      return () => sb.removeChannel(ch);
    },
  };
}
