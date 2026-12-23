// 自習室の使える人（冬休みは合宿の人に開放・1/7 からは本入部した人だけ）と、合宿の人数が多い時に記録が欠けないことを、にせのデータベースと Zoom で確かめる。
// 使い方：node scripts/check-hroom.mjs（外には何も送らない）
process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SECRET_KEY = 'x'; process.env.ZOOM_CLIENT_ID = process.env.ZOOM_CLIENT_SECRET = process.env.ZOOM_ACCOUNT_ID = 'x'; process.env.IPPAN_SESSION_SECRET = process.env.PORTAL_SESSION_SECRET = 'x'.repeat(40);
const U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), T = { ippan_members: [], camp_members: [], camp_links: [], honbu_rooms: [], honbu_links: [], kouza_orders: [], zoom_rooms: [{ meeting_id: 11, first_day: '2026-12-01', last_day: '2099-01-01', active: true }], camp_marks: [], word_books: [], settings: [] };
let regs = [], nReg = 0, stops = [], brokenOrders = false, days = {}; const KEY = { camp_links: ['member_id', 'meeting_id'], honbu_links: ['member_id', 'meeting_id'], honbu_rooms: ['member_id'] };
const R = (d, s = 200) => new Response(d == null ? null : JSON.stringify(d), { status: s });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), m = init.method || 'GET', q = u.searchParams, b = init.body && typeof init.body === 'string' && init.body[0] !== 'g' ? JSON.parse(init.body) : null;
  if (u.host === 'zoom.us') return R({ access_token: 't', expires_in: 3600 });
  if (u.host === 'api.zoom.us') {
    if (m === 'POST') { let r = regs.find(x => x.email === b.email && x.meeting === u.pathname.split('/')[3]); if (!r) regs.push(r = { id: 'r' + ++nReg, email: b.email, first_name: b.first_name, last_name: b.last_name, status: 'approved', meeting: u.pathname.split('/')[3] }); return R({ registrant_id: r.id, join_url: 'https://zoom.us/w/' + r.id }); }
    if (m === 'PUT') { stops.push(b.registrants); b.registrants.forEach(x => { regs.find(r => r.id === x.id).status = 'cancelled'; }); return R(null, 204); }
    return R({ registrants: regs.filter(r => r.status === 'approved' && r.meeting === u.pathname.split('/')[3]) });
  }
  const t = u.pathname.replace('/rest/v1/', '');
  if (t === 'rpc/camp_live') return R({ all: 7, camp: 1 }); if (t === 'rpc/camp_days_all') return R(days); if (t === 'rpc/camp_days_of') return R(days[b.p_member] || {});
  if (t.startsWith('rpc/')) return R([]);
  if (t === 'kouza_orders' && brokenOrders) return R({ message: 'x' }, 500);
  const val = v => v === 'null' ? null : v === 'true' ? true : v, rows = (T[t] || []).filter(r => [...q].every(([k, v]) => { const x = /^(eq|is|gte|in|neq)\.(.*)$/.exec(v); if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k) || !x) return true; const c = r[k] === undefined ? null : r[k];
    return x[1] === 'in' ? x[2].slice(1, -1).split(',').includes(String(c)) : x[1] === 'gte' ? String(c) >= x[2] : x[1] === 'is' ? c === val(x[2]) : x[1] === 'neq' ? String(c) !== x[2] : String(c) === x[2]; }));
  if (m === 'GET') { const o = +(q.get('offset') || 0); return R(rows.slice(o, o + Math.min(1000, +(q.get('limit') || 1000)))); }   // 本物と同じ：1回に1000行まで
  if (m === 'PATCH') { rows.forEach(r => Object.assign(r, b)); return R(null, 204); }
  const old = KEY[t] && T[t].find(r => KEY[t].every(k => String(r[k]) === String(b[k]))); if (old) { if (!q.get('on_conflict')) return R({ code: '23505' }, 409); Object.assign(old, b); } else T[t].push({ ...b }); return R([b], 201);
};
const Camp = await import(new URL('../netlify/lib/camp.mjs', import.meta.url).href), H = await import(new URL('../netlify/lib/honbu-room.mjs', import.meta.url).href), Z = await import(new URL('../netlify/lib/zoom.mjs', import.meta.url).href);
let ng = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) { ng++; process.exitCode = 1; } };
const JAN = Date.parse('2027-01-07T00:30:00+09:00'), DEC = Date.parse('2027-01-06T23:30:00+09:00'), hon = (id, o = {}) => T.kouza_orders.push({ id: 'o' + T.kouza_orders.length, member_id: id, kouza: 'honnyubu', status: 'paid', ...o });
// 人：1 合宿だけ／2 合宿＋本入部／3 本入部だけ／4 本入部をやめた人（期間が終わった）／5 確かめる人（合宿）
for (const n of [1, 2, 5]) T.camp_members.push({ member_id: U(n), code: 'W1000' + n, pen_name: 'p' + n, given_name: 'g' + n, level: 10, pref: '東京', created_at: '2026-12-22' });
T.ippan_members.push({ id: U(5), tester: true }, { id: U(1), tester: false }); hon(U(2)); hon(U(3)); hon(U(4), { cancel_state: 'scheduled', cancel_at: '2027-01-06T00:00:00Z' });
regs.push({ id: 'juku', email: 't0001@students.thinking-online.com', first_name: 'T0001', status: 'approved', meeting: '11' }, { id: 'coach', email: 'coach-1@staff.thinking-online.com', status: 'approved', meeting: '11' });
for (const n of [1, 2, 5]) await Camp.ensureLink(await Camp.memberOf(U(n)));
const v3 = await H.view({ id: U(3), nickname: 'ゆい' }, JAN), v4 = await H.view({ id: U(4), nickname: 'や' }, DEC);
ok(/^https:/.test(v3.link) && /^W\d{5} ゆい$/.test(v3.name) && v3.live === 7, '本入部だけの人：専用リンクと番号が出る（' + v3.name + '）'); ok((await H.view({ id: U(3), nickname: 'ゆい' }, JAN)).link === v3.link && T.honbu_rooms.filter(r => r.member_id === U(3)).length === 1, 'もう一度開いても、同じ番号・同じリンク');
const L2 = (await H.view({ id: U(2) }, JAN)); ok(L2.name === 'W10002 g2' && !T.honbu_rooms.some(r => r.member_id === U(2)), '合宿の人が本入部：合宿の番号をそのまま使う');
ok((await H.closeLinks({ now: DEC })).skip === 'winter' && !stops.length, '1/6 まで：だれのリンクも止めない');
brokenOrders = true; let thrown = false; try { await H.closeLinks({ now: JAN }); } catch (e) { thrown = true; } ok(thrown && !stops.length, '本入部の台帳が読めない時：1人も止めない'); brokenOrders = false;
const c = await H.closeLinks({ now: JAN }), st = n => regs.find(r => r.email.startsWith('w1000' + n)).status; ok(c.stopped === 2 && st(1) === 'cancelled' && st(2) === 'approved' && st(5) === 'approved', '1/7 から：合宿だけの人は止まり、本入部した人・確かめる人は使える');
ok(regs.find(r => r.id === 'juku').status === 'approved' && regs.find(r => r.id === 'coach').status === 'approved' && regs.find(r => v3.link.endsWith('/' + r.id)).status === 'approved' && regs.find(r => v4.link.endsWith('/' + r.id)).status === 'cancelled', '塾生・コーチには触らない。やめた人は止まる');
let refuse = false; try { await Z.stopCampers(11, [{ id: 'juku', email: 't0001@students.thinking-online.com' }]); } catch (e) { refuse = true; } ok(refuse, '塾生の登録を渡しても、止めずに断る');
ok((await H.closeLinks({ now: JAN })).stopped === 0, '次の回：同じ人を2回止めない');
hon(U(1)); const v1 = await H.view({ id: U(1) }, JAN); ok(v1.link && regs.find(r => v1.link.endsWith('/' + r.id)).status === 'approved' && v1.name === 'W10001 g1', 'あとから本入部した人：新しいリンクで入れる（番号は同じ）'); ok((await H.closeLinks({ now: JAN })).stopped === 0, 'その後の見回りでも、止まらない');
days[U(3)] = { [Camp.jstDay(JAN)]: 95, '2027-01-06': 800 }; const t3 = await H.view({ id: U(3), nickname: 'ゆい' }, JAN); ok(t3.today === 95 && t3.week === 95 + 720, '今日とこの7日の時間（1日12時間まで）');
// Zoom の人数を増やした時
{ const z = { capacity: 500, was: 100, since: '2026-12-22T09:00:00Z' }, m = t => [{ started_at: t }]; ok(Camp.roomCap(z, m('2026-12-21T23:58:00Z')) === 100 && Camp.roomCap(z, m('2026-12-22T21:00:00Z')) === 500 && Camp.roomCap(z, []) === 500 && Camp.roomCap({ capacity: 100 }, m('2026-12-21T23:58:00Z')) === 100, '人数を増やす前から開いている会議は、開き直されるまで前の人数で数える'); }
// 人数が多い時（2,000人 × 15日）：みんなの記録の計算（camp.mjs の compute）を、別に書いた数え方と比べる
const N = 2000, dy = d => Camp.jstDay(Date.parse(Camp.CAMP.start) + d * 864e5 + 1), rnd = (i, d) => (i * 7919 + d * 104729) % 9 === 0 ? 0 : (i * 31 + d * 97) % 840, PF = ['北海道', '東京', '大阪', '福岡', '沖縄', '海外', '長野'];
const src = { members: Array.from({ length: N }, (_, i) => ({ id: U(10000 + i), pen: 'p' + i, lv: 7 + i % 7, pref: PF[i % 7], ref: i % 50 === 1 ? U(10000) : null })), days: {}, marks: {}, words: {}, live: { all: 300, camp: 280 }, cfg: { split: 22 } };
src.members.forEach((m, i) => { src.days[m.id] = Object.fromEntries(Array.from({ length: 15 }, (_, d) => [dy(d), rnd(i, d)])); src.words[m.id] = i % 100; if (i % 3 === 0) src.marks[m.id] = { decl: { status: 'ok', hours: 60 }, insta: { status: i % 2 ? 'ng' : 'check' } }; });
const b = Camp.compute(src, Date.parse('2027-01-06T12:00:00+09:00')), want = src.members.map((m, i) => { const a = Array.from({ length: 15 }, (_, d) => Math.min(rnd(i, d), 720)), t = a.reduce((x, y) => x + y, 0), refs = i === 0 ? 5 : 0;   // 紹介は40人だが、王冠になるのは5人分まで
 
  const c = [t >= 30, Math.max(...a) >= 180, a.slice(0, 7).reduce((x, y) => x + y, 0) >= 900, a[8] >= 30 && a[9] >= 30, a.slice(12).every(x => x >= 30), i % 100 >= 50, i % 3 === 0, i % 3 === 0 && t >= 1800, i % 6 === 0].filter(Boolean).length;
  return { id: m.id, pref: m.pref, t, crowns: Math.floor(t / 6) + c * 10 + refs * 10 }; });
const HH = Camp.CAMP.helper, inJ = want.filter(w => w.pref !== '海外'), mean = inJ.reduce((a, w) => a + w.crowns, 0) / inJ.length, fair = x => Math.round((x.reduce((a, w) => a + w.crowns, 0) + HH * mean) / (x.length + HH) * 10) / 10;   // どの県にも、全国平均の助っ人が HH 人
const by = new Map(b.full.map(p => [p.id, p])), avg = x => Math.round(x.reduce((a, w) => a + w.crowns, 0) / x.length * 10) / 10, sorted = want.map(w => w.crowns).sort((x, y) => y - x);
ok(b.shared.n === N && want.every(w => by.get(w.id).total === w.t && by.get(w.id).crowns === w.crowns), '2,000人×15日：全員の時間と王冠が、別に数えた値と一致');
ok(want.every(w => by.get(w.id).rank === sorted.indexOf(w.crowns) + 1), '順位も全員一致（同じ王冠は同じ順位）');
ok(PF.filter(p => p !== '海外').every(p => { const x = b.shared.prefs.find(y => y.p === p), w = want.filter(y => y.pref === p); return x.n === w.length && x.avg === fair(w); }) && b.shared.ew.e.avg === avg(want.filter(w => ['北海道', '東京', '長野'].includes(w.pref))) && b.shared.ew.w.avg === avg(want.filter(w => ['大阪', '福岡', '沖縄'].includes(w.pref))), '都道府県・東西の平均も一致（海外は入らない）');
{ const mk = L => Camp.compute({ members: L.map(([pref], i) => ({ id: U(50000 + i), pen: 'x' + i, lv: 11, pref, ref: null })), days: Object.fromEntries(L.map(([, m], i) => [U(50000 + i), { [dy(0)]: m }])), marks: {}, words: {}, live: {}, cfg: { split: 22 } }, Date.parse('2026-12-23T20:00:00+09:00')).shared.prefs, g = (P, p) => P.find(x => x.p === p);
  const base = [...Array(10).fill(['東京', 300]), ['青森', 300], ['秋田', 0], ['大阪', 120], ['大阪', 120]], P = mk(base), Q = mk(base.map(([p, m], i) => i === 12 ? [p, 240] : [p, m]));
  ok(g(P, '青森').r && !g(P, '秋田').r && !g(P, '高知').r, '県の対決：1人の県から参加できる・だれも勉強していない県は順位が付かない'); ok(g(Q, '大阪').avg > g(P, '大阪').avg, '県の対決：県のだれかが勉強すれば、県の数字は必ず上がる'); ok(g(P, '東京').avg > g(P, '大阪').avg && g(P, '東京').r === 1, '県の対決：同じ1人あたりなら、大人数でがんばった県が上'); }
{ const st = n => Camp.personStats(Array(15).fill(0), 5, { refs: n }); ok(st(3).bonus === 30 && st(5).bonus === 50 && st(20).bonus === 50 && st(20).medals.includes('r10') && st(5).medals.includes('r5') && !st(4).medals.includes('r5'), '友だち紹介：王冠は5人分まで・5人と10人でメダル'); }
const shown = JSON.stringify(b.shared); ok(!/W\d{5}|00000000-/.test(shown + JSON.stringify(b.people.map(p => p.body))), 'みんなに見せる所に、番号や台帳の番号が入っていない');
console.log(ng ? 'NG ' + ng : '全部 OK');
