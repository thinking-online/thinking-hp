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
 * { op: 'add', day, subject, title, student? } … 自分でやることを足す（今日から2週間先まで・1日20個まで）
 * { op: 'remove', id } … 自分で足したやることを消す（塾が出したやることは消せない）
 *   student は先生が生徒の画面を見ている時だけ（生徒は自分の分だけ）
 * { op: 'notes', items: [...] } … 間違いノート（写真の質問・添削・問題集）をサーバーに残す。本人だけ（先生が生徒の画面を見ている時は送らない）
 *   1回30件まで・1件600KBまで（大きすぎる時は写真を外して残す）。同じ番号（id）は上書き
 */
import { verifySession, mustWrite, AuthError } from '../lib/session.mjs';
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
    mustWrite(who);   // 見るだけのスタッフは、ここで断る（read_only）
    if (['done', 'undo', 'later'].includes(b.op)) return Response.json(await task(who, b));
    if (b.op === 'targets') return Response.json(await targets(who, b));
    if (b.op === 'add') return Response.json(await addMine(who, b));
    if (b.op === 'remove') return Response.json(await removeMine(who, b));
    if (b.op === 'notes') return Response.json(await notes(who, b));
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

// 自分で足すやること：生徒は自分の分だけ。先生は見ている生徒の分（student）
async function addMine(who, b) {
  if (who.role !== 'staff' && who.role !== 'student') throw new AuthError('not_allowed');
  const sid = who.role === 'staff' ? b.student : who.pid;
  if (!UUID.test(sid || '')) throw new AuthError('bad_id');
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const last = new Date(Date.now() + 9 * 3600e3 + 14 * 86400e3).toISOString().slice(0, 10);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : '';
  if (!day || day < today || day > last) return { error: 'bad_day' };
  const title = clean(b.title, 60), subject = clean(b.subject, 12) || '自分で追加';
  if (!title) return { error: 'empty' };
  const n = await db('tasks?select=id&mine=is.true&student_id=eq.' + sid + '&day=eq.' + day);
  if (n.length >= 20) return { error: 'too_many' };
  const rows = await db('tasks', { method: 'POST', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ student_id: sid, day, subject, title, mine: true, sort: 900 + n.length }) });
  const t = rows[0];
  return { task: { id: t.id, day: t.day, subject: t.subject, title: t.title } };
}
async function removeMine(who, { id }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  if (who.role !== 'staff' && who.role !== 'student') throw new AuthError('not_allowed');
  const own = who.role === 'staff' ? '' : '&student_id=eq.' + who.pid;
  const rows = await db('tasks?id=eq.' + id + '&mine=is.true' + own, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  if (!rows.length) throw new AuthError('not_found');
  return { id };
}

/* 間違いノート：画面の履歴をそのまま（item）残す。並べ替え・先生の一覧用に、種類・科目・単元・状態も列に出す */
async function notes(who, b) {
  if (who.role !== 'student') throw new AuthError('not_allowed');
  const now = new Date().toISOString();
  const rows = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map(h => {
    if (!h || typeof h !== 'object') return null;
    const cid = Number(h.id);
    if (!Number.isSafeInteger(cid) || cid < 1.6e12 || cid > Date.now() + 864e5) return null;
    if (!['q', 'ten', 'drill'].includes(h.type)) return null;
    let item = h;
    if (JSON.stringify(item).length > 600e3) item = { ...h, img: '' };
    if (JSON.stringify(item).length > 600e3) return null;
    return { student_id: who.pid, cid, type: h.type, subject: clean(h.subject, 40), unit: clean(h.unit, 120), status: clean(h.status, 10), res: clean(h.res, 60), item, updated_at: now };
  }).filter(Boolean);
  if (rows.length) await db('ask_notes?on_conflict=student_id,cid', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(rows) });
  return { saved: rows.length };
}
