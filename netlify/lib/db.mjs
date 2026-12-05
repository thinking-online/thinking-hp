/**
 * データベース（Supabase）にサーバーから読み書きする部品
 * サーバー用の鍵（SUPABASE_SECRET_KEY）を使うので、行の守り（RLS）は効かない。サーバーの中だけで使う。
 */
const env = k => (globalThis.process && process.env[k]) || '';

export async function db(path, init = {}) {
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: env('SUPABASE_SECRET_KEY'), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const text = await r.text();
  const d = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error('db ' + path.split('?')[0] + ' ' + r.status + ' ' + text.slice(0, 300));
  return d;
}

/** データベースの関数を呼ぶ */
export const rpc = (name, args = {}) => db('rpc/' + name, { method: 'POST', body: JSON.stringify(args) });

/** settings の値（なければ fallback） */
export async function setting(key, fallback = null) {
  const rows = await db('settings?select=value&key=eq.' + encodeURIComponent(key));
  return rows && rows[0] ? rows[0].value : fallback;
}
