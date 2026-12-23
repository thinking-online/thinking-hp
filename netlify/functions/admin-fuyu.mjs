/**
 * 管理画面の「冬合宿」— POST /.netlify/functions/admin-fuyu（読むだけ。何も書きかえない）
 *
 * 塾生が冬休み（12/23〜1/6）にどれだけ勉強しているか・合宿に参加しているかを、先生に見せる。
 * - 順位・王冠・時間は、生徒の画面と同じ計算（camp_source ＋ Camp.compute）。ここで別の数え方をしない。
 * - まだ参加していない塾生の時間も、同じ決まり（重なりは二重に数えない・日本時間の日ごと・1日12時間まで）で出す。参加すると、この時間がそのまま合宿に入る。
 * - 塾生ではない合宿の人は、ペンネームだけ（本名・W番号は返さない）。
 */
import { verifySession, AuthError } from '../lib/session.mjs';
import { db, dbAll, rpc } from '../lib/db.mjs';
import * as Camp from '../lib/camp.mjs';

const C = Camp.CAMP, T0 = Date.parse(C.start), DAY = 86400e3, one = v => (Array.isArray(v) ? v[0] : v) || {};

/** 自習室の記録（1人分の行） → 日ごとの分。camp_juku_days と同じ数え方 */
export function dayMinutes(rows, open, now = Date.now()) {
  const iv = rows.map(r => {
    const a = Date.parse(r.joined_at), b = r.left_at ? Date.parse(r.left_at) : open.has(r.meeting_uuid) && a > now - 16 * 3600e3 ? now : a;
    return [Math.max(a, T0), Math.min(b, now, Date.parse(C.end))];
  }).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const m = []; for (const [a, b] of iv) { const l = m[m.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else m.push([a, b]); }
  const out = new Array(C.days).fill(0);
  for (const [a, b] of m) for (let i = Math.floor((a - T0) / DAY); i < C.days && T0 + i * DAY < b; i++) out[i] += Math.min(b, T0 + (i + 1) * DAY) - Math.max(a, T0 + i * DAY);
  return out.map(v => Math.min(Math.round(v / 60e3), C.capMin));
}

let cache = null;
async function look() {
  if (cache && Date.now() - cache.at < 20e3) return cache.v;   // 何人かの先生が同時に開いても、計算は20秒に1回
  const now = Date.now();
  const [src, mine, studs, rows, meets] = await Promise.all([
    rpc('camp_source', { p_from: C.start, p_to: C.end }),
    dbAll('camp_members?select=member_id,created_at,ippan_members!inner(person_id)&juku=is.true&mihon=is.false&order=member_id'),
    dbAll('students?select=person_id&status=eq.enrolled&beta=is.false&order=person_id'),
    dbAll('room_sessions?select=id,student_id,meeting_uuid,joined_at,left_at&student_id=not.is.null&source=in.(webhook,report)&joined_at=gt.' + encodeURIComponent(new Date(T0 - DAY).toISOString()) + '&joined_at=lt.' + encodeURIComponent(new Date(Date.parse(C.end)).toISOString()) + '&order=id'),
    db('room_meetings?select=meeting_uuid&ended_at=is.null'),
  ]);
  if (!src || !Array.isArray(src.members)) throw new Error('camp_source');
  const b = Camp.compute(src, now), full = new Map(b.full.map(p => [p.id, p]));
  const who = new Map(mine.map(m => [m.member_id, { id: one(m.ippan_members).person_id, at: m.created_at }]));
  const open = new Set((meets || []).map(m => m.meeting_uuid)), by = new Map();
  for (const r of rows) (by.get(r.student_id) || by.set(r.student_id, []).get(r.student_id)).push(r);
  const inn = new Map([...who].filter(([k, w]) => w.id && full.has(k)).map(([k, w]) => [w.id, { p: full.get(k), at: w.at }]));
  const people = studs.map(({ person_id: id }) => {
    const x = inn.get(id);
    if (!x) { const mins = dayMinutes(by.get(id) || [], open, now); return { id, in: null, mins, total: mins.reduce((a, v) => a + v, 0) }; }
    const p = x.p;
    return { id, in: x.at, mins: p.mins, total: p.total, rank: p.rank, crowns: p.crowns, study: p.study, bonus: p.bonus, streak: p.streak, medals: p.medals.length, pen: p.pen, pref: p.pref };
  });
  const s = b.shared;
  const v = { now: new Date(now).toISOString(), today: Camp.dayIndex(now), days: C.days, start: C.start, n: s.n, live: s.live, people,
    top: b.full.slice(0, 10).map(p => ({ r: p.rank, pen: p.pen, lv: p.lv, crowns: p.crowns, min: p.total, sid: (who.get(p.id) || {}).id || null })),
    prefs: s.prefs.filter(p => p.r).sort((x, y) => x.r - y.r).slice(0, 5).map(p => ({ p: p.p, r: p.r, n: p.n, avg: p.avg })), ew: s.ew };
  cache = { at: Date.now(), v };
  return v;
}

export default async req => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const out = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
  try {
    if (verifySession(req.headers.get('authorization')).role !== 'staff') return out({ error: 'no_role' }, 403);
    return out(await look());
  } catch (e) {
    if (e instanceof AuthError) return out({ error: e.code }, 401);
    console.error('admin-fuyu', e.message);
    return out({ error: 'server' }, 500);
  }
};
