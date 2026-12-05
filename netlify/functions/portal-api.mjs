/**
 * ポータルからの書き込み口 — POST /.netlify/functions/portal-api
 *
 * 読むのはポータルが Supabase から直接（行の守り RLS が見せる範囲を決める）。
 * 書くのはここだけ。通行証（ログインの時に出した JWT）を確かめて、本人の分だけ書きかえる。
 *
 * { op: 'done',  id }  … やることを「終わった」にする
 * { op: 'undo',  id }  … 「終わった」を取り消す
 * { op: 'later', id }  … 「後にする」（今日の最後に回す）
 */
import { verifySession, AuthError } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';

const UUID = /^[0-9a-f-]{36}$/i;

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let who;
  try { who = verifySession(req.headers.get('authorization')); }
  catch (e) { return Response.json({ error: e.code || 'auth' }, { status: 401 }); }
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: 'bad_json' }, { status: 400 }); }
  try {
    if (['done', 'undo', 'later'].includes(b.op)) return Response.json(await task(who, b));
    return Response.json({ error: 'unknown_op' }, { status: 400 });
  } catch (e) {
    if (e instanceof AuthError) return Response.json({ error: e.code }, { status: 403 });
    console.error('portal-api', b.op, e.message);
    return Response.json({ error: 'server' }, { status: 500 });
  }
};

async function task(who, { op, id }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  // 本人のやることだけ（先生はだれの分でも）
  const own = who.role === 'staff' ? '' : '&student_id=eq.' + who.pid;
  if (who.role !== 'staff' && who.role !== 'student') throw new AuthError('not_allowed');
  const patch = op === 'done' ? { done_at: new Date().toISOString() } : op === 'undo' ? { done_at: null } : { later: true };
  const rows = await db('tasks?id=eq.' + id + own, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  if (!rows.length) throw new AuthError('not_found');
  const t = rows[0];
  return { id: t.id, done_at: t.done_at, later: t.later };
}
