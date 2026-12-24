/**
 * 冬期特訓（12/26〜1/7）の受け口 — POST /.netlify/functions/tokkun（画面は /app/tokkun/）
 *
 * ポータルの通行証（verifySession）を確かめて、本人の分だけを読み書きする。先生はどの生徒でも読める（見るだけのスタッフは書けない）。
 * { op: 'get',  student? }            … その生徒の単元・時間（student は先生だけ）
 * { op: 'done' | 'undo', id }         … 復習完成・取り消す
 * { op: 'time', day, min }            … Zoom自習室のほかに勉強した分（その日の合計を置きかえる。足し算ではないので、2回送っても増えない）
 * { op: 'all' }                       … 先生：全員の進み
 * 単元は塾長が決めた物。ここから足す・変える・消すことはできない。
 * Zoom自習室の時間：自習室の記録（room_sessions）から。重なりは1回だけ・日本時間の日ごと・1日12時間まで（合宿と同じ決まり）。
 */
import { verifySession, mustWrite, AuthError } from '../lib/session.mjs';
import { db, dbAll } from '../lib/db.mjs';

export const START = '2026-12-26', END = '2027-01-07', DAYS = 13;
const T0 = Date.parse(START + 'T00:00:00+09:00'), DAY = 86400e3, CAP = 720;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10), idx = d => Math.round((Date.parse(d + 'T00:00:00+09:00') - T0) / DAY);
const one = v => (Array.isArray(v) ? v[0] : v) || {};

/** 自習室の記録（1人分の行） → 日ごとの分 */
export function zoomMinutes(rows, open, now = Date.now()) {
  const iv = rows.map(r => {
    const a = Date.parse(r.joined_at), b = r.left_at ? Date.parse(r.left_at) : open.has(r.meeting_uuid) && a > now - 16 * 3600e3 ? now : a;
    return [Math.max(a, T0), Math.min(b, now, T0 + DAYS * DAY)];
  }).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const m = []; for (const [a, b] of iv) { const l = m[m.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else m.push([a, b]); }
  const out = new Array(DAYS).fill(0);
  for (const [a, b] of m) for (let i = Math.floor((a - T0) / DAY); i < DAYS && T0 + i * DAY < b; i++) out[i] += Math.min(b, T0 + (i + 1) * DAY) - Math.max(a, T0 + i * DAY);
  return out.map(v => Math.min(Math.round(v / 60e3), CAP));
}
async function rooms(ids) {
  if (!ids.length || Date.now() < T0) return () => new Array(DAYS).fill(0);
  const q = 'in.(' + ids.join(',') + ')';
  const [rows, meets] = await Promise.all([
    dbAll('room_sessions?select=id,student_id,meeting_uuid,joined_at,left_at&student_id=' + q + '&source=in.(webhook,report)&joined_at=gt.' + encodeURIComponent(new Date(T0 - DAY).toISOString()) + '&joined_at=lt.' + encodeURIComponent(new Date(T0 + DAYS * DAY).toISOString()) + '&order=id'),
    db('room_meetings?select=meeting_uuid&ended_at=is.null'),
  ]);
  const open = new Set((meets || []).map(m => m.meeting_uuid));
  return id => zoomMinutes(rows.filter(r => r.student_id === id), open);
}
const mineOf = rows => { const a = new Array(DAYS).fill(0); for (const r of rows || []) { const i = idx(r.day); if (i >= 0 && i < DAYS) a[i] = r.minutes; } return a; };

async function get(who, sid) {
  const [m, units, times, room] = await Promise.all([
    db('tokkun_members?select=student_id,people(name,students!students_person_id_fkey(grade,status))&student_id=eq.' + sid),
    db('tokkun_units?select=id,no,day,subject,title,mats,hist,base,done_at&student_id=eq.' + sid + '&order=no'),
    db('tokkun_times?select=day,minutes&student_id=eq.' + sid),
    rooms([sid]),
  ]);
  const p = one(m && m[0] && m[0].people), s = one(p.students);
  if (!m || !m[0] || s.status !== 'enrolled') return { none: true };
  return { today: jst(Date.now()), start: START, end: END, name: p.name, staff: who.role === 'staff', ro: who.role === 'staff' && !!who.ro,
    units: units.map(u => ({ id: u.id, i: idx(u.day), s: u.subject, n: u.title, m: u.mats, h: u.hist, b: u.base, done: !!u.done_at })), zoom: room(sid), mine: mineOf(times) };
}

async function mark(who, { op, id }) {
  if (!Number.isSafeInteger(id)) throw new AuthError('bad_id');
  const own = who.role === 'staff' ? '' : '&student_id=eq.' + who.pid;
  const r = await db('tokkun_units?id=eq.' + id + own + (op === 'done' ? '&done_at=is.null' : ''), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ done_at: op === 'done' ? new Date().toISOString() : null }) });
  if (!r.length && !(op === 'done' && (await db('tokkun_units?select=id&id=eq.' + id + own)).length)) throw new AuthError('not_found');
  return { ok: true };
}
async function time(who, { day, min }) {
  if (who.role !== 'student') throw new AuthError('not_allowed');   // 時間は本人だけ
  const t = Date.now(), i = /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? idx(day) : -1;
  if (!(i >= 0 && i < DAYS) || (day !== jst(t) && day !== jst(t - DAY))) return { error: 'bad_day' };   // 今日ときのうだけ
  if (!Number.isInteger(min) || min < 0 || min > 900) return { error: 'bad_min' };
  if (!(await db('tokkun_members?select=student_id&student_id=eq.' + who.pid)).length) throw new AuthError('not_found');
  await db('tokkun_times?on_conflict=student_id,day', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ student_id: who.pid, day, minutes: min, updated_at: new Date().toISOString() }) });
  return { ok: true };
}

async function all() {
  const [m, units, times] = await Promise.all([
    db('tokkun_members?select=student_id,people(name,students!students_person_id_fkey(grade,status))&order=student_id'),
    dbAll('tokkun_units?select=id,student_id,day,done_at&order=id'),
    dbAll('tokkun_times?select=student_id,day,minutes&order=student_id,day'),
  ]);
  const on = m.filter(x => one(one(x.people).students).status === 'enrolled'), ids = on.map(x => x.student_id), room = await rooms(ids);
  return { today: jst(Date.now()), now: new Date(Date.now()).toISOString(), start: START, end: END, people: on.map(x => {
    const u = units.filter(y => y.student_id === x.student_id), d = Array.from({ length: DAYS }, () => [0, 0]);
    let last = null;
    for (const y of u) { const c = d[idx(y.day)]; if (!c) continue; c[1]++; if (y.done_at) { c[0]++; if (!last || y.done_at > last) last = y.done_at; } }
    return { id: x.student_id, name: one(x.people).name, grade: one(one(x.people).students).grade, d, last, zoom: room(x.student_id), mine: mineOf(times.filter(y => y.student_id === x.student_id)) };
  }) };
}

export default async req => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const out = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
  let who, b;
  try { who = verifySession(req.headers.get('authorization')); } catch (e) { return out({ error: e.code || 'auth' }, 401); }
  try { b = await req.json(); } catch { return out({ error: 'bad_json' }, 400); }
  try {
    if (who.role !== 'student' && who.role !== 'staff') throw new AuthError('no_role');
    if (b.op === 'get') { const sid = who.role === 'staff' ? b.student : who.pid; if (!UUID.test(sid || '')) throw new AuthError('bad_id'); return out(await get(who, sid)); }
    if (b.op === 'all') { if (who.role !== 'staff') throw new AuthError('no_role'); return out(await all()); }
    mustWrite(who);
    if (b.op === 'done' || b.op === 'undo') return out(await mark(who, b));
    if (b.op === 'time') return out(await time(who, b));
    return out({ error: 'unknown_op' }, 400);
  } catch (e) {
    if (e instanceof AuthError) return out({ error: e.code }, 403);
    console.error('tokkun', b && b.op, e.message);
    return out({ error: 'server' }, 500);
  }
};
