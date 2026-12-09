// ТИМЧАСОВО (лише бета): перенесення дошок, налаштувань і картинок акаунта з основної бази в базу бети.
// Видалити після перенесення. Ключі — публічні (publishable), доступ обмежують правила RLS: кожен бачить лише своє.
import '../shared/base.css';
import './migrate.css';
import { createClient } from '@supabase/supabase-js';

const PROD = { url: 'https://cccocteqwovrpqglnmtc.supabase.co', key: 'sb_publishable_5HgpUmB3IpeuBGU4BMhUwQ_SfGTwTDW' };
const BETA = { url: 'https://ekrupnwlzezzuqvihpfu.supabase.co', key: 'sb_publishable_f1rXjlhdCRVEA8l-gtFFfg_NFRjakO9' };
const client = (c, name) => createClient(c.url, c.key, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'eskiz-migrate-' + name } });

const $ = (s) => document.querySelector(s);
const log = (text, cls = '') => { const li = document.createElement('li'); li.textContent = text; li.className = cls; $('#log').appendChild(li); return li; };
const must = ({ data, error }) => { if (error) throw error; return data; };

async function run(email, password) {
  const prod = client(PROD, 'prod'), beta = client(BETA, 'beta');
  log('Вхід в основну базу…');
  const pu = must(await prod.auth.signInWithPassword({ email, password })).user;
  log('Вхід у базу бети…');
  const bu = must(await beta.auth.signInWithPassword({ email, password })).user;
  if (pu.id !== bu.id) throw new Error('Акаунти в базах різні — перенесення зупинено.');
  const uid = pu.id;

  // Дошки: копіюємо, якщо на беті такої немає або вона не новіша.
  const src = must(await prod.from('boards').select('*'));
  const have = new Map(must(await beta.from('boards').select('id, client_updated_at')).map((b) => [b.id, b.client_updated_at]));
  const rows = src.filter((b) => !have.has(b.id) || have.get(b.id) <= b.client_updated_at);
  if (rows.length) must(await beta.from('boards').upsert(rows, { onConflict: 'user_id,id' }));
  log(`Дошки: скопійовано ${rows.length} з ${src.length}` + (src.length - rows.length ? ` (${src.length - rows.length} на беті вже новіші)` : ''), 'ok');

  const sp = must(await prod.from('user_settings').select('*'));
  const sb = must(await beta.from('user_settings').select('client_updated_at'));
  if (sp.length && (!sb.length || sb[0].client_updated_at <= sp[0].client_updated_at)) { must(await beta.from('user_settings').upsert(sp, { onConflict: 'user_id' })); log('Налаштування: скопійовано', 'ok'); }
  else log('Налаштування: ' + (sp.length ? 'на беті вже новіші' : 'немає'), 'ok');

  // Картинки: усі файли з папки акаунта.
  const files = must(await prod.storage.from('media').list(uid, { limit: 1000 }));
  const already = new Set(must(await beta.storage.from('media').list(uid, { limit: 1000 })).map((f) => f.name));
  let copied = 0;
  const line = log(`Картинки: 0 з ${files.length}…`);
  for (const f of files) {
    const path = uid + '/' + f.name;
    if (!already.has(f.name)) {
      const blob = must(await prod.storage.from('media').download(path));
      must(await beta.storage.from('media').upload(path, blob, { contentType: blob.type || (f.name.endsWith('.png') ? 'image/png' : 'image/webp'), upsert: false, cacheControl: '31536000' }));
    }
    copied++;
    line.textContent = `Картинки: ${copied} з ${files.length}`;
  }
  line.className = 'ok';
  await prod.auth.signOut({ scope: 'local' });
  await beta.auth.signOut({ scope: 'local' });
  log('Готово ✓ Можна відкривати бету й заходити з тим самим паролем.', 'ok done');
  $('#done').hidden = false;
}

$('#f').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#go').disabled = true;
  $('#log').innerHTML = '';
  try { await run($('#email').value.trim(), $('#pass').value); }
  catch (err) { log('Помилка: ' + (err && err.message ? err.message : err), 'err'); }
  finally { $('#pass').value = ''; $('#go').disabled = false; }
});
