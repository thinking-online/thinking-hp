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

/** 全部の行を読む。1回に返るのは1000行までなので、つづきを読み足す。path に、並びが必ず1つに決まる order を付ける（付けないと、同じ行が2回来たり抜けたりする） */
export async function dbAll(path) {
  if (!/[?&]order=/.test(path)) throw new Error('dbAll：order が要る ' + path.split('?')[0]);
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = (await db(path + '&limit=1000&offset=' + from)) || [];
    out.push(...r);
    if (r.length < 1000) return out;
  }
}

/** データベースの関数を呼ぶ */
export const rpc = (name, args = {}) => db('rpc/' + name, { method: 'POST', body: JSON.stringify(args) });

/** settings の値（なければ fallback） */
export async function setting(key, fallback = null) {
  const rows = await db('settings?select=value&key=eq.' + encodeURIComponent(key));
  return rows && rows[0] ? rows[0].value : fallback;
}
