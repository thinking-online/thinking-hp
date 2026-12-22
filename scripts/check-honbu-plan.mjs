#!/usr/bin/env node
/* 本入部の計画（netlify/lib/honbu-plan.mjs）の確かめ。にせのデータベースで動かす（本物には触らない）： node scripts/check-honbu-plan.mjs */
process.env.SUPABASE_URL = 'http://db'; process.env.SUPABASE_SECRET_KEY = 'x';
let rows = [], camp = [];
globalThis.fetch = async (u, o = {}) => {
  const url = decodeURIComponent(String(u)), m = o.method || 'GET', b = o.body ? JSON.parse(o.body) : null; let out = [];
  if (/camp_plans/.test(url)) out = camp;
  else if (m === 'GET') out = [...rows].sort((a, c) => a.start_date < c.start_date ? 1 : -1);
  else if (m === 'POST') { rows = rows.filter(r => r.start_date !== b.start_date).concat(b); }
  else { const r = rows.find(x => url.includes('start_date=eq.' + x.start_date)); Object.assign(r, b); out = [r]; }
  return new Response(JSON.stringify(out), { status: 200 });
};
const H = await import('../netlify/lib/honbu-plan.mjs'), C = await import('../netlify/lib/camp-plan.mjs');
let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log((c ? 'OK ' : 'NG ') + t); };
const no = async (f, code, t) => { try { await f(); ok(false, t); } catch (e) { ok(e.code === code, t + '（' + e.code + '）'); } };
const mk = (n, x = {}) => ({ goal: 30, wd: 60, we: 120, off: [], mats: [{ id: 'a', k: 'en', name: '単語', how: 'range', unit: 'w', from: 1, to: n, min: 60, a: 0, b: n - 1 }], days: Array.from({ length: n }, (_, i) => [{ id: 'a', min: 60, from: i + 1, to: i + 1 }]), ...x });
const T = s => Date.parse(s + '+09:00'), t0 = T('2027-01-07T10:00:00');
await no(() => H.save('m', { start: '2027-01-07', days: 14, plan: mk(14) }, false, true, t0), 'locked', '本入部していない人は作れない');
await no(() => H.save('m', { start: '2027-01-05', days: 14, plan: mk(14) }, true, true, T('2027-01-05T10:00:00')), 'camp', '合宿生は、1/6 までは合宿の計画だけ');
for (const d of [2, 36, 7.5]) await no(() => H.save('m', { start: '2027-01-07', days: d, plan: mk(14) }, true, true, t0), 'bad_input', d + '日の計画は断る');
for (const s of ['2027-01-20', '2027-01-04', '2027-02-30', 'x']) await no(() => H.save('m', { start: s, days: 14, plan: mk(14) }, true, true, t0), 'bad_input', '始まりの日 ' + s + ' は断る');
await no(() => H.save('m', { start: '2027-01-07', days: 14, plan: mk(14, { wd: 0 }) }, true, true, t0), 'bad_input', '平日の時間が無い計画は断る');
let v = await H.save('m', { start: '2027-01-07', days: 14, plan: mk(14) }, true, true, t0);
ok(v.cur.days === 14 && v.cur.plan.days.length === 14 && v.cur.plan.we === 120 && !v.cur.locked, '14日の計画を作れる（平日・土日の時間も残る）');
let c = await H.setDone('m', { start: '2027-01-07', day: 0, k: 'a', on: true }, true, t0); ok(c.done[0][0] === 'a', '今日の「やった」を付けられる');
await no(() => H.setDone('m', { start: '2027-01-07', day: 1, k: 'a', on: true }, true, t0), 'bad_input', 'あしたの「やった」は付けられない');
await no(() => H.setDone('m', { start: '2027-01-07', day: 0, k: 'a', on: true }, false, t0), 'locked', 'やめた人は印を付けられない');
v = await H.save('m', { start: '2027-01-07', days: 14, plan: mk(14) }, true, true, T('2027-01-10T10:00:00')); ok(v.cur.done[0], '直しても「やった」の印は残る');
v = await H.save('m', { start: '2027-01-12', days: 35, plan: mk(35) }, true, true, T('2027-01-12T10:00:00'));
ok(v.cur.start === '2027-01-12' && v.past.length === 1 && v.past[0].days === 5 && v.past[0].ok === 1 && v.past[0].n === 5, '次の計画を作ると、前の計画は「これまで」に残る（次が始まるまでの5日分）');
await no(() => H.save('m', { start: '2027-01-11', days: 14, plan: mk(14) }, true, true, T('2027-01-12T10:00:00')), 'bad_input', 'いまの計画より前には作れない');
const V = await H.view('m', true, T('2027-01-13T10:00:00'));
ok(V.log.length === 5 && V.log[0].d === '2027-01-07' && V.log[0].x[0].o === 1 && V.log[1].x[0].o === 0 && V.log[0].x[0].n === '単語', '記録：前の計画の分だけが、次の計画が始まるまでの日で入る');
camp = [{ plan: { ...mk(15), days: Array.from({ length: 15 }, () => [{ id: 'a', min: 30 }]) }, done: { 0: ['a'] } }];
const W = await H.view('m', true, T('2027-01-13T10:00:00'));
ok(W.log.length === 20 && W.log[0].d === '2026-12-23' && W.log[0].x[0].o === 1, '記録：冬休みの計画の15日分も入る');
ok((await H.view('m', true, T('2027-03-20T10:00:00'))).log.every(r => r.d >= '2027-01-09'), '記録：70日より前は送らない');
camp = [];
ok((await H.view('m', false)).cur.locked === true, 'やめた人は、見えるが直せない');
ok(C.cleanPlan(mk(15, { goal: 50 })).days.length === 15 && !('wd' in C.cleanPlan(mk(15, { goal: 50 }))), '合宿の計画の形は変わっていない（15日・平日の時間なし）');
console.log(ng ? '本入部の計画：直す所が ' + ng + 'こあります' : '本入部の計画：OK'); process.exit(ng ? 1 : 0);
