/**
 * ポータルからの書き込み口 — POST /.netlify/functions/portal-api
 *
 * 読むのはポータルが Supabase から直接（行の守り RLS が見せる範囲を決める）。
 * 書くのはここだけ。通行証（ログインの時に出した JWT）を確かめて、本人の分だけ書きかえる。
 *
 * { op: 'done',  id }  … やることを「終わった」にする
 * { op: 'undo',  id }  … 「終わった」を取り消す
 * { op: 'later', id }  … 「後にする」（今日の最後に回す）
 * { op: 'targets', list: [{ university, faculty, exam_date }], student? } … 志望校（3つまで・上から第1志望）を置きかえる
 *   student は先生が生徒の画面を見ている時だけ（生徒は自分の分だけ）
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
    if (b.op === 'targets') return Response.json(await targets(who, b));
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

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
async function targets(who, b) {
  if (who.role !== 'staff' && who.role !== 'student') throw new AuthError('not_allowed');
  const sid = who.role === 'staff' ? b.student : who.pid;
  if (!UUID.test(sid || '')) throw new AuthError('bad_id');
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const max = new Date(Date.now() + 4 * 365 * 86400e3).toISOString().slice(0, 10);
  const list = (Array.isArray(b.list) ? b.list : []).slice(0, 3).map((t, i) => {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(t.exam_date || '') && t.exam_date >= today && t.exam_date <= max ? t.exam_date : null;
    return { student_id: sid, rank: i + 1, university: clean(t.university, 60), faculty: clean(t.faculty, 60) || null, exam_date: d, updated_at: new Date().toISOString() };
  }).filter(t => t.university);
  await db('targets?student_id=eq.' + sid, { method: 'DELETE' });
  if (list.length) await db('targets', { method: 'POST', body: JSON.stringify(list.map((t, i) => ({ ...t, rank: i + 1 }))) });
  return { list };
}
