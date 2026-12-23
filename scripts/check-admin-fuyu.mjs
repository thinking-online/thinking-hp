#!/usr/bin/env node
/* 管理画面の「冬合宿」の受け口（netlify/functions/admin-fuyu.mjs）：先生だけが読める・時間の数え方・何も書きかえない・塾生でない人の台帳の番号を返さない。
   使い方：node scripts/check-admin-fuyu.mjs（外には何も送らない。画面は scripts/check-app.js が見る） */
import crypto from 'node:crypto';
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SUPABASE_JWT_PRIVATE_KEY: JSON.stringify({ ...kp.privateKey.export({ format: 'jwk' }), kid: 'k1' }) });
const U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), J = s => s + '+09:00', ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; };
Date.now = () => Date.parse(J('2026-12-25T12:00:00'));
const S = (id, a, b, mt = 'x') => ({ id, student_id: U(2), meeting_uuid: mt, joined_at: J(a), left_at: b && J(b) });
const writes = [], T = {
  camp_members: [{ member_id: U(101), created_at: J('2026-12-23T14:00:00'), ippan_members: { person_id: U(1) } }], students: [{ person_id: U(1) }, { person_id: U(2) }], room_meetings: [{ meeting_uuid: 'open' }],
  room_sessions: [S(1, '2026-12-22T23:00:00', '2026-12-23T01:00:00'), S(2, '2026-12-23T00:30:00', '2026-12-23T01:30:00'), S(3, '2026-12-23T23:00:00', '2026-12-24T14:00:00'), S(4, '2026-12-25T11:00:00', null, 'open'), S(5, '2026-12-25T09:00:00', null, 'closed')],
};
globalThis.fetch = async (url, init = {}) => {
  const n = new URL(url).pathname.replace('/rest/v1/', ''), m = init.method || 'GET';
  if (n === 'rpc/camp_source') return Response.json({ members: [{ id: U(101), pen: 'はな', lv: 12, pref: '東京' }, { id: U(102), pen: 'そと', lv: 11, pref: '大阪' }], days: { [U(101)]: { '2026-12-23': 120 }, [U(102)]: { '2026-12-23': 60 } }, live: { all: 5, camp: 1 }, cfg: {} });
  if (m !== 'GET') writes.push(m + ' ' + n);
  return Response.json(T[n] || []);
};
const { issueSession } = await import('../netlify/lib/session.mjs'), M = await import('../netlify/functions/admin-fuyu.mjs');
const go = role => M.default(new Request('https://x.test/', { method: 'POST', headers: role ? { authorization: 'Bearer ' + issueSession({ pid: U(9), role }).token } : {} }));
ok((await go()).status === 401, '通行証が無いと断る'); ok((await go('student')).status === 403, '生徒は断る'); ok((await go('parent')).status === 403, '保護者は断る');
const r = await go('staff'), d = await r.json(), a = d.people.find(p => p.id === U(1)), b = d.people.find(p => p.id === U(2));
ok(r.status === 200 && d.n === 2 && d.today === 2, '先生は読める');
ok(a.in && a.total === 120 && a.rank === 1 && a.pen === 'はな', '参加した塾生：生徒の画面と同じ計算');
ok(!b.in && b.mins[0] === 90 + 60, '始まる前の分は入れない・重なりは1回だけ・日をまたぐと分ける'); ok(b.mins[1] === 720, '1日12時間まで');
ok(b.mins[2] === 60, '入室中は今まで・会議が終わって抜けた時刻の無い回は数えない');
ok(d.top[0].sid === U(1) && d.top[1].sid === null && !JSON.stringify(d).includes(U(102)) && !JSON.stringify(d).includes(U(101)), '塾生でない人はペンネームだけ');
ok(!writes.length, '何も書きかえない');
