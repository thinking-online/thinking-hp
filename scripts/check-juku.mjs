#!/usr/bin/env node
/* 塾生ポータル ⇔ 冬合宿・講座の切りかえ（netlify/lib/juku.mjs・app/ippan/juku.js・portal.html の __FY）を、にせのデータベースと本物の受け口・本番の画面（app/）で通しで確かめる。
   使い方：node scripts/check-juku.mjs（外には何も送らない。画面写真は SHOTS=フォルダ） */
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { spawn } from 'node:child_process';
/* 画面の確かめは7つに分けて同時に流す（ONLY=0〜6 で1つだけ）。受け口の確かめは、どれでも先に通る */
if (!process.env.ONLY) {
  const R = await Promise.all([0, 1, 2, 3, 4, 5, 6].map(i => new Promise(z => { let o = ''; const c = spawn(process.execPath, [import.meta.filename], { env: { ...process.env, ONLY: String(i) } }); c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', x => z([x, o])); })));
  const seen = new Set(); R.forEach(([, o]) => o.split('\n').forEach(l => { if (l && !/^(全部 OK|NG \d+$)/.test(l) && !seen.has(l)) { seen.add(l); console.log(l); } }));
  const n = R.filter(r => r[0]).length; console.log(n ? 'NG（' + n + 'か所の組）' : '全部 OK'); process.exit(n ? 1 : 0);
}
const PART = +process.env.ONLY;
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.resolve(import.meta.dirname, '..');
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SUPABASE_JWT_PRIVATE_KEY: JSON.stringify({ ...kp.privateKey.export({ format: 'jwk' }), kid: 'k1' }), ZOOM_CLIENT_ID: 'x', ZOOM_CLIENT_SECRET: 'x', ZOOM_ACCOUNT_ID: 'x' });
const U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), NOW = Date.now;
const TARO = U(1), HANA = U(2), STAFF = U(9), RO = U(10), ROOMONLY = U(3), SAME = U(4), MERGE = U(5);
const T = { targets: [{ student_id: '00000000-0000-4000-8000-000000000002', university: '早稲田大学商学部', faculty: null }], kouza_irai: [], room_sessions: [], ippan_members: [], camp_members: [], camp_links: [], camp_marks: [], camp_plans: [], word_books: [], word_days: [], word_reviews: [], kouza_orders: [], kouza_answers: [], kouza_days: [], honbu_links: [], honbu_rooms: [], room_meetings: [], print_log: [],
  zoom_rooms: [{ meeting_id: 11, first_day: '2026-12-01', last_day: '2099-01-01', active: true }],
  features: [{ key: 'fuyu', stage: 'beta' }, { key: 'jkouza', stage: 'beta' }, { key: 'nav2', stage: 'all' }, { key: 'kyotsu', stage: 'all' }],
  settings: [{ key: 'camp', value: { open: true, wait: '12/23（水）の夕方ごろ', split: 22 } }, { key: 'kouza_room', value: { open: { sugaku1a: true, kobun: true, nihonshi: true } } }, { key: 'kouza_pay', value: {} }],
  students: [[TARO, '高3', null, true, 'full', '見本 太郎'], [HANA, '高2', 'はなまる', false, 'full', '山本 花'], [ROOMONLY, '高2', 'へや', false, 'room', '自習 子'], [SAME, '高1', 'おなじ', false, 'full', '合宿 一'], [MERGE, '高3', 'まとめ', false, 'full', '結 二']].map(([person_id, grade, pen_name, beta, membership, name]) => ({ person_id, grade, pen_name, beta, membership, room_until: null, pref: person_id === HANA ? '北海道' : null, status: 'enrolled', people: { name, name_kana: null } })) };
for (let i = 0; i < 12; i++) { const id = U(100 + i); T.ippan_members.push({ id, ou_line_id: 'U' + i, person_id: null, tester: false, stopped: false, nickname: '', line_name: '', picture: '', role: '高校生', level: 11, level_year: 2026 }); T.camp_members.push({ member_id: id, code: 'W2000' + (i % 10) + '', pen_name: 'ぺん' + i, level: 11, pref: ['東京', '大阪', '北海道'][i % 3], family_name: i ? '名' : '合宿', given_name: i ? '前' : '一', juku: false, mihon: false, created_at: '2026-12-22T0' + (i % 10), invite: 'ABCDE' + 'FGHJKLMNPQRS'[i] }); }
T.zoom_links = [{ student_id: MERGE, join_url: 'https://zoom.test/merge', zoom_rooms: { active: true, first_day: '2026-12-01', last_day: '2099-01-01' } }];
Object.assign(T.camp_members[2], { family_name: '結', given_name: '二', pen_name: 'まとめ', level: 10 });
const board = { shared: null, people: {} }, bad = [], ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) { bad.push(m); process.exitCode = 1; } }, zoom = [], writes = [];
const JD = { [TARO]: 90 }, DEF = { ippan_members: () => ({ id: crypto.randomUUID(), tester: false, stopped: false, line_name: '', picture: '', target: '', answers: {} }), camp_members: () => ({ juku: false, mihon: false, created_at: new Date().toISOString() }) };
const KEY = { ippan_members: ['ou_line_id'], camp_members: ['member_id'], camp_marks: ['member_id', 'mission'], camp_plans: ['member_id'] };
const J = (d, s = 200) => new Response(d == null ? null : JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });
const jday = () => new Date(NOW() + 9 * 36e5).toISOString().slice(0, 10), days = f => Object.fromEntries(T.camp_members.filter(f).map(m => [m.member_id, { [jday()]: m.juku ? JD[(T.ippan_members.find(i => i.id === m.member_id) || {}).person_id] || 0 : 60 }]));
const RPC = {
  camp_source: () => ({ members: T.camp_members.filter(m => !m.mihon).map(m => ({ id: m.member_id, pen: m.pen_name, lv: m.level, pref: m.pref, ref: null })), days: days(m => !m.mihon), marks: {}, words: {}, live: { all: 31, camp: 9 }, cfg: T.settings[0].value }),
  camp_juku_days: a => days(m => m.juku && m.member_id === a.p_member),
  camp_person_row: a => { const m = T.camp_members.find(x => x.member_id === a.p_member); return { code: m.code, pen: m.pen_name, lv: m.level, pref: m.pref, marks: {}, words: 0, ...(board.people[m.member_id] || {}).body }; },
  camp_board_get: a => { const id = a.p_k ? (Object.entries(board.people).find(([, v]) => v.k === a.p_k) || [])[0] : a.p_member; return { claim: true, shared: board.shared, person: id ? RPC.camp_person_row({ p_member: id }) : null }; },
  camp_board_put: a => { board.shared = a.p_shared; board.people = Object.fromEntries(a.p_people.map(p => [p.id, p])); return 1; }, camp_live: () => ({ all: 31, camp: 9 }), kouza_answer: () => null };
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), m = init.method || 'GET', q = u.searchParams;
  if (/zoom\.us$/.test(u.host)) { zoom.push((init.method || 'GET') + ' ' + u.pathname + ' ' + (init.body || '')); return J({ access_token: 't', expires_in: 3600, registrant_id: 'r', join_url: 'https://zoom.test/x' }); }
  if (u.pathname.includes('/storage/')) { if (u.pathname.includes('/sign/')) return J([]); return u.pathname.endsWith('index.json') ? J({ units: [{ t: '単元のいち', part: '前半', n: 5 }, { t: '単元のに', part: '前半', n: 5 }] }) : J([]); }
  const t = u.pathname.replace('/rest/v1/', ''), b = init.body ? JSON.parse(init.body) : null;
  if (t.startsWith('rpc/')) { const f = RPC[t.slice(4)]; return J(f ? f(b || {}) : []); }
  if (!T[t]) { console.log('知らない表', t); return J([]); }
  const val = v => v === 'null' ? null : v === 'true' ? true : v === 'false' ? false : v;
  const rows = T[t].filter(r => [...q].every(([k, v]) => { const x = /^(eq|is|gte|in|neq|like)\.(.*)$/.exec(v); if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k) || !x) return true; const c = r[k] === undefined ? null : r[k];
    return x[1] === 'in' ? x[2].slice(1, -1).split(',').includes(String(c)) : x[1] === 'like' ? String(c).startsWith(x[2].replace('*', '')) : x[1] === 'gte' ? String(c) >= x[2] : x[1] === 'is' ? c === val(x[2]) : x[1] === 'neq' ? String(c) !== x[2] : String(c) === x[2]; }));
  if (m === 'GET') return J(rows);
  writes.push(t + ' ' + m); if (['students', 'people', 'staff', 'settings', 'features'].includes(t)) bad.push('書きかえてはいけない表 ' + t);
  if (m === 'PATCH') { rows.forEach(r => Object.assign(r, b)); return J(rows); }
  const old = KEY[t] && T[t].find(r => KEY[t].every(k => r[k] === b[k])); if (old) { if (!q.get('on_conflict')) return J({ message: 'duplicate key camp_members_pkey' }, 409); Object.assign(old, b); return J([old], 201); }
  const n = { ...(DEF[t] ? DEF[t]() : {}), ...b }; T[t].push(n); return J([n], 201);
};
const h = (await import('../netlify/functions/ippan.mjs')).default, S = await import('../netlify/lib/session.mjs'), IS = await import('../netlify/lib/ippan-session.mjs'), Kz = await import('../netlify/lib/kouza.mjs');
const call = async (body, tok) => { const r = await h(new Request('https://x.test/', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })); return { s: r.status, d: await r.json() }; };
const tk = (pid, role, ro) => S.issueSession({ pid, role, ro }).token;

/* ---------- 受け口 ---------- */
const staff = tk(STAFF, 'staff');
ok((await call({ op: 'juku_door' })).s === 401 && (await call({ op: 'juku_door' }, IS.issueIppanSession(U(100)).token)).s === 401, '通行証なし・家勉部の通行証では入れない');
ok((await call({ op: 'juku_door' }, tk(TARO, 'parent'))).s === 400, '保護者の通行証では入れない');
ok((await call({ op: 'juku_door', as: HANA }, staff)).s === 400 && (await call({ op: 'juku_join', as: HANA, pref: '東京' }, staff)).s === 400 && (await call({ op: 'juku_door' }, staff)).s === 400, '先生：見本のほかの生徒としては入れない');
ok((await call({ op: 'juku_door', as: TARO }, tk(RO, 'staff', true))).s === 400, '見るだけのスタッフは入れない');
ok((await call({ op: 'juku_door', as: TARO }, tk(HANA, 'student'))).d.on === false, '生徒が as を付けても、自分の分だけ（stage が beta の間は、ふつうの塾生には出さない）');
for (const op of ['juku_join', 'juku_open']) ok((await call({ op, pref: '東京' }, tk(HANA, 'student'))).s === 403, 'beta の間：ふつうの塾生の ' + op + ' は断る');
ok(!writes.filter(w => !/camp_board/.test(w)).length, 'ここまで、データベースに何も書いていない');
const before = JSON.stringify((await call({ op: 'camp' }, IS.issueIppanSession(U(100)).token)).d), n0 = T.camp_members.length;
let r = await call({ op: 'juku_door', as: TARO }, staff);
ok(r.d.on && r.d.state === 'new' && r.d.pre.level === 12 && r.d.pre.pen === '' && !('n' in r.d) && !T.ippan_members.some(x => x.person_id), '太郎の入口：学年は入っている・ペンネームは無いので聞く・申し込んだ人数は渡さない・見ただけでは何も作らない');
ok((await call({ op: 'juku_join', as: TARO, pref: '', pen: 'たろ' }, staff)).s === 400, '都道府県が無いと参加できない');
r = await call({ op: 'juku_join', as: TARO, pref: '東京', pen: 'たろ', level: 7 }, staff);
const cm = T.camp_members.find(x => x.juku);
ok(r.d.state === 'in' && cm.mihon && cm.level === 12 && cm.pen_name === 'たろ' && r.d.camp.me.total === 90 && r.d.camp.me.rank === 1 && r.d.camp.n === 13, '参加：学年は塾の記録が正・塾の自習90分がそのまま入る・自分の順位が出る');
ok(!r.d.camp.me.link && r.d.camp.me.juku && r.d.camp.print.paid && r.d.camp.print.free && !zoom.length, '2本目の Zoom のリンクを作らない・印刷は無料');
ok(!/見本|太郎/.test(JSON.stringify(r.d.camp.top) + JSON.stringify(r.d.camp.near)), 'ランキングに本名が出ない');
const im = r.d.session; await call({ op: 'juku_join', as: TARO, pref: '大阪' }, staff); ok(T.camp_members.filter(x => x.juku).length === 1 && T.ippan_members.filter(x => x.person_id === TARO).length === 1, '2回押しても1人のまま');
ok(JSON.stringify((await call({ op: 'camp' }, IS.issueIppanSession(U(100)).token)).d) === before, '合宿生の画面は、待ちの間も太郎が参加する前と同じ');
T.settings[0].value = { open: true, split: 22 }; const rn = NOW(); Date.now = () => rn + 61e3; r = await call({ op: 'camp' }, IS.issueIppanSession(U(100)).token);
ok(r.d.camp.n === 12 && r.d.camp.me.rank === 1 && !JSON.stringify(r.d).includes('たろ') && r.d.camp.prefs.find(p => p.p === '東京').n === 4 && r.d.camp.me.link, '開いた後の合宿生の画面：人数・順位・県に太郎が入らない・リンクは今までどおり'); Date.now = NOW;
const k = r.d.camp.top[0].k; ok((await call({ op: 'camp_person', k }, im)).d.person.pen === r.d.camp.top[0].pen, 'ランキングの人を押すと詳細が出る（太郎から）');
ok((await call({ op: 'camp_apply', pen: 'x' }, im)).s === 403, '塾生の行からは、ふつうの申込はできない');
ok((await call({ op: 'print_token' }, im)).d.token, '印刷ページを開ける（無料）');
r = await call({ op: 'juku_open', as: TARO }, staff); ok(r.d.me.kouza.sugaku1a && !r.d.me.kouza.chu3 && !r.d.me.kouza.daigaku && !r.d.me.kouza.honnyubu, '講座：高3には高校の講座が開く（中学の講座・隠している講座・本入部は開かない）');
ok((await call({ op: 'room', kouza: 'sugaku1a' }, im)).d.room.units.length === 2, '講座の部屋に入れる'); ok((await call({ op: 'room', kouza: 'sugaku1a' }, IS.issueIppanSession(U(100)).token)).s === 400, '払っていない一般の人は、今までどおり講座に入れない');
/* 大学・学部別講座（塾長 2026/12/28：塾生には見せてよい）：在籍の塾生・自習室だけでない・高校生から上・全部の巻がそろって点検ずみの学部だけ */
{ const J = await import('../netlify/lib/juku.mjs'), D = globalThis.DAIGAKU, on = T.settings[1].value.open, full = D.sets.find(x => x.id === 'wsho'), part = D.sets.find(x => x.rooms.length && new Set(x.rooms.flatMap(q => q.vols)).size < x.vols.length), kid = lv => J.gakubu({ pid: HANA, level: lv, full: true });
  ok(!Object.keys(await kid(12)).length, '学部別：点検ずみの印（kouza_room.open）が無い間は、塾生にも出さない'); full.rooms.forEach(q => { on[q.id] = true; }); if (part) part.rooms.forEach(q => { on[q.id] = true; });
  const g = await kid(12); ok(g.wsho === 'juku2' && full.rooms.every(q => g[q.id]) && Object.keys(g).length === full.rooms.length + 1, '学部別：全部そろった学部だけ・作りかけは出さない・志望校の学部は並びが上（juku2）'); ok(!Object.keys(await kid(9)).length && Object.keys(await kid(null)).length, '学部別：中学生には出さない');
  const s2 = { full: false, pid: ROOMONLY, level: 11, beta: true }; ok(!Object.keys(await J.courses(s2)).length, '学部別：自習室だけの人には開かない');
  const kept = Date.now; Date.now = () => Date.parse('2026-12-29T00:00:00Z'); const Room = await import('../netlify/lib/kouza-room.mjs'), kd = { id: U(500), jkouza: await J.gakubu({ full: true, pid: HANA, level: 12 }) }, buy = { id: U(501) }; T.kouza_orders.push({ id: 'z', member_id: U(501), kouza: 'wsho', app_no: 'K999999', status: 'paid', paid_at: '2026-12-28' });
  const tr = async f => { try { await f(); return 'ok'; } catch (e) { return e.code || e.message; } }, rid = full.rooms[0].id, bad3 = D.sets.flatMap(x => x.kaisetsu.filter(q => q[3]).map(q => [x, q]))[0];
  ok(await tr(() => Room.home(kd, rid)) === 'ok' && await tr(() => Room.home(buy, rid)) === 'not_ready' && await tr(() => Room.home({ id: U(100) }, rid)) === 'not_paid', '1/4 の前：塾生は入れる・買った人は 1/4 から・合宿だけの人と家勉部だけの人は入れない');
  ok(!['not_paid', 'not_ready2', 'bad_kouza'].includes(await tr(() => Room.kaisetsu(kd, { kouza: 'wsho', y: '2026' }))) && await tr(() => Room.kaisetsu({ id: U(100) }, { kouza: 'wsho', y: '2026' })) === 'not_paid', '徹底解説：塾生は通る・ほかの人は断る');
  { const [x, q] = bad3, y = q[0] + (q[1] ? '-' + q[1] : ''), k2 = { id: U(500), jkouza: { [x.id]: 'juku' } }; let hit = 0; const f0 = globalThis.fetch; globalThis.fetch = (u, i) => { if (String(u).includes('/sign/')) hit++; return f0(u, i); }; ok(await tr(() => Room.kaisetsu(k2, { kouza: x.id, y })) === 'not_ready' && !hit, '徹底解説：照合中の年度は、塾生に開かない（リンクも作らない）'); globalThis.fetch = f0; }
  Date.now = () => Date.parse('2027-01-05T00:00:00Z'); ok(await tr(() => Room.home(buy, rid)) === 'ok' && await tr(() => Room.home({ id: U(100) }, rid)) === 'not_paid', '1/4 の後：買った人も入れる・ほかの人は入れないまま'); Date.now = kept; T.kouza_orders.pop(); [...full.rooms, ...(part ? part.rooms : [])].forEach(q => { delete on[q.id]; }); }
ok(JSON.stringify(await Kz.haveMap({ id: U(100) })) === '{}', '一般の人の me.kouza は変わらない');
const T0 = T.students[0]; T0.status = 'left'; ok((await call({ op: 'me' }, im)).s === 401, '退塾したら、残った通行証でも入れない'); T0.status = 'enrolled';
Date.now = () => rn + 200e3; T.features[0].stage = 'all'; r = await call({ op: 'juku_join', pref: '沖縄', pen: 'かえたい' }, tk(HANA, 'student')); ok(r.d.state === 'in' && r.d.camp.me.pen === 'はなまる' && r.d.camp.n === 13 && !T.camp_members.find(x => x.pen_name === 'はなまる').mihon, '全員に出した後：塾生は本物のランキングに入る・ペンネームは塾の記録が正');
ok(r.d.camp.me.pref === '北海道', '都道府県は塾の記録が正');
{ const J = await import('../netlify/lib/juku.mjs'), HI = 'kobun,sugaku1a,sugaku2bc,sugaku3,butsurik,kagakuk,seibutsuk,chigakuk,butsuri,kagaku,seibutsu,nihonshi,sekaishi,chiri,seikei,rinri'; ok(J.forLevel(7).join() === 'chu1' && J.forLevel(9).join() === 'chu3' && [10, 12, 13, null].every(l => J.forLevel(l).join() === HI), '講座は学年に合う物だけ（中学生はその学年の1つ・高校生と既卒は高校の16）');
  JD[HANA] = 300; Date.now = () => rn + 270e3; await call({ op: 'camp' }, IS.issueIppanSession(U(100)).token); const o = await call({ op: 'camp' }, IS.issueIppanSession(U(100)).token), me = o.d.camp.top.find(x => x.pen === 'はなまる'), other = o.d.camp.top.find(x => x.pen === 'ぺん1'), tok = IS.issueIppanSession(U(100)).token;
  const a = (await call({ op: 'camp_person', k: me.k }, tok)).d.person, b2 = (await call({ op: 'camp_person', k: other.k }, tok)).d.person;
  ok(Object.keys(me).join() === Object.keys(other).join() && Object.keys(a).join() === Object.keys(b2).join() && !/juku|mihon|T\d{4}|W\d{5}|塾生/.test(JSON.stringify([o.d.camp.top, o.d.camp.near, o.d.camp.prefs, o.d.camp.ew, a])), 'ほかの人に返すデータでは、塾生と合宿生の見分けがつかない（順位・人の詳細・県・東西）');
  r = await call({ op: 'juku_door' }, tk(ROOMONLY, 'student')); ok(r.d.state === 'new' && r.d.pre.pref === '' && (await call({ op: 'juku_open' }, tk(ROOMONLY, 'student'))).s === 403, '自習室だけの人：合宿は足りない物だけ聞く・講座は開かない'); }
r = await call({ op: 'juku_join', pref: '北海道' }, tk(SAME, 'student')); ok(r.s === 400 && r.d.error === 'same_name', '自分の LINE で申し込んだ人と同じ名前の塾生は、2人目を作らずに止める');
{ const id = T.camp_members[2].member_id, n = T.camp_members.length, z = zoom.length; T.camp_marks.push({ member_id: id, mission: 'decl', status: 'ok', value: { hours: 40 } }); T.camp_links.push({ member_id: id, meeting_id: 11, registrant_id: 'oldreg', join_url: 'x', revoked_at: null }); const wc = T.camp_members[2].code.toLowerCase(); T.room_sessions.push({ id: 1, student_id: null, display_name: T.camp_members[2].code + ' まとめ' }, { id: 2, student_id: null, display_name: T.camp_members[3].code + ' ほか' });
  r = await call({ op: 'juku_join', pref: '沖縄' }, tk(MERGE, 'student')); const m = T.camp_members[2];
  ok(r.d.state === 'in' && T.camp_members.length === n && m.juku && m.level === 12 && T.ippan_members.find(x => x.id === id).person_id === MERGE && !T.ippan_members.some(x => x.ou_line_id === 'juku:' + MERGE) && T.camp_marks.length === 1, 'LINE でも申し込んでいた塾生（名前もペンネームも同じ）：増やさず、記録を引きついで塾生の方にまとめる');
  ok(T.room_sessions[0].student_id === MERGE && T.room_sessions[1].student_id === null, 'まとめた時：W番号で入った時間を、本人の塾生の記録につなぐ（ほかの人の分は触らない）');
  const st = zoom.slice(z).filter(x => /^PUT .*registrants\/status/.test(x)); ok(st.length === 1 && st[0].includes('oldreg') && st[0].includes(wc + '@camp.') && T.camp_links.find(l => l.member_id === id).revoked_at, 'まとめた後：前のW番号のリンクだけを止める（塾の記録とずれないように）'); const z2 = zoom.length;
  await call({ op: 'juku_door' }, tk(MERGE, 'student')); ok(zoom.length === z2, '2回目からは、Zoom に何もしない');
  r = await call({ op: 'camp' }, IS.issueIppanSession(id).token); ok(r.d.camp.me.link === 'https://zoom.test/merge' && zoom.length === z2, 'まとめた後：家勉部の側から開いても、塾のリンクが出る'); T.camp_members = T.camp_members.filter(x => x.member_id !== id); }
{ const v = T.settings[0].value; T.settings[0].value = { open: true, wait: '12/23（水）の夕方ごろ', split: 22 }; const back = Date.now; Date.now = () => rn + 335e3;
  r = await call({ op: 'juku_door' }, tk(HANA, 'student')); ok(r.d.state === 'in' && r.d.me.camp.joined && r.d.camp.me, '合宿がまだ「待ち」の間も、塾生は入れる'); r = await call({ op: 'me' }, IS.issueIppanSession(U(100)).token); ok(!r.d.me.camp.joined && r.d.me.camp.wait, '合宿生は、今までどおり待ちの画面'); T.settings[0].value = v; Date.now = back; }
T.camp_members = T.camp_members.filter(m => !m.juku); T.features[0].stage = 'beta'; Date.now = () => rn + 400e3; await call({ op: 'juku_door', as: TARO }, staff); Date.now = NOW;

/* ---------- 画面（本番の app/ と、見本のポータル） ---------- */
const b = await chromium.launch(), SH = process.env.SHOTS, MIME = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const LOOKS = eval('(' + /const LOOKS = (\(root\) => \{[\s\S]*?\n\});/.exec(fs.readFileSync(ROOT + '/scripts/check-app.js', 'utf8'))[1] + ')');
const open = async ({ w = 390, dark, beta = true, off, rm, slow, role = 'staff', intro } = {}) => {
  const c = await b.newContext({ viewport: { width: w, height: w === 320 ? 568 : 844 }, deviceScaleFactor: SH ? 2 : 1, colorScheme: dark ? 'dark' : 'light', reducedMotion: rm ? 'reduce' : 'no-preference', timezoneId: 'Asia/Tokyo' }), p = await c.newPage(), log = { ops: [], errs: [] };
  await p.addInitScript(() => Object.defineProperty(window, 'Kinou', { get: () => undefined, set() {} }));   // 「きのうのがんばり」（2日目から、その日の最初に出る）はここでは出さない。確かめる所は別（kinou.js の見本）
  if (!intro) await p.addInitScript(k => { try { localStorage.setItem('tpa.' + k + '.fyIntro', '1'); } catch (e) {} }, role === 'staff' ? TARO : HANA);   // はじめの演出は PART 6 で見る
  p.on('pageerror', e => log.errs.push(e.message));
  await p.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'thinking-online.com' && !u.pathname.startsWith('/.netlify')) { let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 404, body: '' }); }
    if (u.pathname.endsWith('/auth-line')) return r.fulfill({ json: { status: 'ok', session: role === 'staff' ? staff : tk(HANA, 'student'), expiresAt: NOW() + 36e5, profile: role === 'staff' ? { pid: STAFF, role: 'staff', name: '先生' } : { pid: HANA, role: 'student', name: '山本 花', grade: '高2' } } });
    if (u.pathname.endsWith('/functions/ippan')) { const bd = JSON.parse(r.request().postData()); log.ops.push(bd.op); return new Promise(z => setTimeout(z, slow || 0)).then(() => call(bd, (r.request().headers().authorization || '').slice(7))).then(x => r.fulfill({ status: x.s, json: x.d })); }
    if (u.pathname.startsWith('/.netlify')) return r.fulfill({ json: {} });
    if (u.host.includes('line-scdn')) return r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,isInClient:()=>true,openWindow:o=>{(top.__win=top.__win||[]).push(o.url)},getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' });
    if (u.host.includes('supabase.co')) { const q = u.href; return r.fulfill({ json: q.includes('/features?') ? T.features.map(f => ({ ...f, stage: off && /fuyu|jkouza/.test(f.key) ? 'off' : f.stage })) : q.includes('/students?select=person_id') ? [{ person_id: TARO, code: 'T0001', grade: '高3', pen_name: null, beta, people: { name: '見本 太郎', name_kana: '' } }] : q.includes('/people?') ? [{ name: '見本 太郎' }] : q.includes('/students?') ? [{ grade: '高3', pen_name: null, beta: role === 'staff' && beta }] : q.includes('/zoom_links?') ? [{ join_url: 'https://zoom.test/juku', zoom_rooms: null }]
      : q.includes('/tasks?select=id,day') ? ['英単語', '古文単語', '日本史'].map((s, i) => ({ id: U(500 + i), day: role === 'staff' ? '2027-02-03' : jday(), subject: s, title: s + ' 1〜100', detail: '', genre: null, sort: i, done_at: null, later: false, mine: false })) : [] }); }
    return r.abort();
  });
  return { p, c, log };
};
const go = async p => { await p.goto('https://thinking-online.com/app/'); await p.waitForSelector('#tpStage:not([hidden])'); await p.waitForTimeout(700); };
const shot = (p, n) => SH ? p.screenshot({ path: SH + '/' + n + '.png' }) : null;
const looks = async (f, m, root) => { await f.addStyleTag({ content: '.cs-seg,.jj-foot{position:static!important}' });   // 上にとまる帯は、下を流れる文字と重なるのが正しい
  const H = await f.evaluate(() => (document.scrollingElement || document.body).scrollHeight); for (let y = 0; y < Math.min(H, 9000); y += 500) { await f.evaluate(v => scrollTo(0, v), y); await f.waitForTimeout(40); for (const x of await f.evaluate(LOOKS, root)) ok(false, m + '：' + x); } await f.evaluate(() => scrollTo(0, 0)); };
const kid = p => p.frames().find(f => /in=portal/.test(f.url())), up = p => p.waitForSelector('#fy.up', { state: 'attached', timeout: 9000 });
if (PART === 4) for (const o of [{ off: true }, { role: 'student' }, { beta: false }]) { const { p, log } = await open(o); await go(p); ok(await p.evaluate(() => document.querySelector('#fyCard').hidden && document.querySelector('#jkzOpen').hidden && document.querySelector('#fy').hidden) && !log.ops.length && !log.errs.length, '出さない人（' + JSON.stringify(o) + '）：入口も講座も出ない・受け口も呼ばない'); await p.context().close(); }
for (const o of [[{ w: 390 }], [{ w: 320 }], [{ w: 390, dark: 1 }], [{ w: 320, dark: 1, rm: 1 }]][PART] || []) {
  T.camp_members = T.camp_members.filter(m => !m.juku); const nm = o.w + (o.dark ? '夜' : '昼') + (o.rm ? '・動きなし' : ''), id = o.w + (o.dark ? 'd' : 'l'), { p, log } = await open(o); await go(p);
  ok(await p.isVisible('#fyCard') && await p.isVisible('#jkzOpen'), nm + '：太郎に入口と講座が出る'); for (const m of await p.evaluate(LOOKS)) ok(false, nm + ' ホーム（はじめて）：' + m); await shot(p, id + '-1home-new');
  await p.click('#fyCard'); await up(p); let f = kid(p); await p.waitForTimeout(350); ok(await f.isVisible('#s-jjoin.on') && await f.getAttribute('#jkGo', 'data-left') === '1', nm + '：はじめの1回の確かめ'); await looks(f, nm + ' 確かめ', '#s-jjoin'); await shot(p, id + '-2join');
  await f.selectOption('#jkPref', '東京'); await f.fill('#jkPen', 'とても長いペンネーム２'); await f.click('#jkGo'); await f.waitForSelector('#s-win.on'); await f.waitForTimeout(900);
  const tx = await f.evaluate(() => document.body.innerText); ok(/とても長いペンネーム２・高3・東京/.test(tx) && !/W\d{5}/.test(tx) && !/家勉部/.test(tx), nm + '：合宿の自習室（W番号・家勉部の名前は出ない）'); ok(/のこり\s*3\s*こ/.test(tx) && await f.textContent('.jk-bd') === '3', nm + '：塾のやることの残りが見える');
  await looks(f, nm + ' 自習室', '#s-win'); ok(await f.evaluate(() => [...document.querySelectorAll('#campbar button span')].every(e => e.scrollWidth <= e.parentElement.clientWidth + 1)), nm + '：下のタブの文字がはみ出さない'); ok(await f.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('#campbar [data-ct="exit"] > span')); const x = g.getBoundingClientRect(); return innerWidth - x.right >= 7; }), nm + '：「通常メニュー」の右に余白がある'); await shot(p, id + '-3camp');
  await f.click('[data-jkroom]'); await p.waitForTimeout(150); ok((await p.evaluate(() => (window.__win || []).join())) === 'https://zoom.test/juku', nm + '：自習室は、いつもの塾のリンクで入る');
  for (const t of ['words', 'rank', 'plan']) { await f.click('#campbar [data-ct="' + t + '"]'); await f.waitForTimeout(500); await shot(p, id + '-4' + t); } ok(!/家勉部/.test(await f.evaluate(() => document.querySelector('.ip-scr.on').innerText)), nm + '：計画に家勉部の名前が出ない');
  await f.click('.ip-scr.on [data-csmenu]'); await f.waitForTimeout(350); await shot(p, id + '-5menu'); await f.click('[data-cstab="plus"]'); await f.waitForTimeout(500); ok(await f.isVisible('#s-jkz.on') && !/円|申込|申し込/.test(await f.evaluate(() => document.querySelector('#s-jkz').innerText)), nm + '：講座に値段・申込が出ない'); await f.click('#s-jkz [data-x]');
  const t0 = NOW(); await f.click('#campbar [data-ct="exit"]'); await p.waitForSelector('#fy', { state: 'hidden' }); ok(NOW() - t0 < 1000, nm + '：帰りは1秒以内（' + (NOW() - t0) + 'ms）'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => { const r = document.querySelector('#fyCard').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), nm + '：帰ると、押した入口が見える所に、そのまま戻る'); ok(/位/.test(await p.innerText('#fyCard')), nm + '：入口に本当の順位が出る'); for (const m of await p.evaluate(LOOKS)) ok(false, nm + ' ホーム（参加ずみ）：' + m); await shot(p, id + '-6home');
  const n1 = log.ops.length, t1 = NOW(); await p.click('#fyCard'); await up(p); ok(NOW() - t1 < 1000, nm + '：2回目の行きも1秒以内（' + (NOW() - t1) + 'ms）'); await p.goBack(); await p.waitForSelector('#fy', { state: 'hidden' }); ok(/\/app\/$/.test(p.url()), nm + '：LINE の「もどる」で、ポータルに帰る');
  await p.click('#fyCard'); await up(p); f = kid(p); await f.click('[data-jktodo]'); await p.waitForSelector('#fy', { state: 'hidden' }); ok(await p.isVisible('#p-todo.on'), nm + '：「塾の今日のやること」から、やることの画面へ');
  await p.click('#tabbar [data-go="home"]'); await p.click('#fyCard'); await up(p); await p.reload(); await up(p); ok(await kid(p).isVisible('#s-win.on'), nm + '：開き直すと、前にいた合宿の側から'); await kid(p).click('#campbar [data-ct="exit"]'); await p.waitForSelector('#fy', { state: 'hidden' }); await p.reload(); await p.waitForTimeout(1200); ok(!(await p.isVisible('#fy')), nm + '：通常の側で閉じたら、次も通常の側から');
  ok(await p.evaluate(() => !Object.keys(localStorage).some(x => /^ip_(session|day|dan|ctab)/.test(x))), nm + '：先生の端末の、家勉部のログイン・記録に触らない');
  await p.click('#jkzOpen'); await p.waitForTimeout(1200); f = p.frames().find(x => /at=kouza/.test(x.url())); ok(await f.isVisible('#s-jkz.on'), nm + '：ポータルのメニューから講座'); await looks(f, nm + ' 講座', '#s-jkz'); await shot(p, id + '-7kouza');
  await f.click('[data-kz-mine="sugaku1a"]'); await f.waitForSelector('#s-room.on .rm-top'); await f.waitForTimeout(400); ok(/単元のいち/.test(await f.innerText('#s-room')), nm + '：講座の部屋が開く'); await f.click('#s-room [data-back]'); await f.waitForTimeout(300); ok(await f.isVisible('#s-jkz.on'), nm + '：部屋から講座の一覧へもどる');
  ok(!log.errs.length, nm + '：エラーなし ' + log.errs.join(' / ')); await p.context().close();
}
if (PART === 5) { const { p } = await open({ slow: 1500 }); await go(p); await p.waitForTimeout(1500); await p.click('#fyCard'); await p.waitForTimeout(250); await shot(p, '390l-8curtain0'); await p.waitForTimeout(600); ok(await p.isVisible('#fySky') && /冬休み合宿/.test(await p.innerText('#fySky')), '遅い時：白い画面でなく、空の幕が出ている'); await shot(p, '390l-8curtain'); await p.context().close(); }
if (PART === 5) { const { p, log } = await open({}); await p.goto('https://thinking-online.com/app/ippan/?in=portal'); await p.waitForTimeout(600); ok(new URL(p.url()).pathname === '/app/', '合宿の画面のアドレスを直に開いたら、ポータルへ'); await p.context().close(); }
if (PART === 5) { const { p, log } = await open({}); await p.goto('https://thinking-online.com/preview/frgm5syfp9/portal/?fuyu=1'); await up(p); ok(await p.evaluate(() => document.querySelector('#fs').hidden && document.querySelector('#tour').hidden && document.querySelector('#tut').hidden), '見本 ?fuyu=1：はじめの設定と案内がかぶらない'); const f = kid(p); await f.click('.jo-x'); await f.waitForSelector('#jkOp', { state: 'detached' }); await f.selectOption('#jkPref', '東京'); await f.click('#jkGo'); await f.waitForSelector('#s-win.on'); await f.waitForTimeout(700); await shot(p, 'mihon-camp'); await f.click('#campbar [data-ct="exit"]'); await p.waitForSelector('#fy', { state: 'hidden' }); await shot(p, 'mihon-home'); await p.click('#jkzOpen', { force: true }); await p.waitForTimeout(1300); await shot(p, 'mihon-kouza'); ok(!log.errs.length && !log.ops.length, '見本のポータルでも、ログイン・データベースなしで行き来できる ' + log.errs.join(' / ')); await p.context().close(); }
if (PART === 6) {
  await Promise.all([{ w: 390 }, { w: 320, dark: 1 }, { w: 390, rm: 1 }].map(async o => { const nm = '演出 ' + o.w + (o.dark ? '夜' : '昼') + (o.rm ? '・動きなし' : ''), { p, log } = await open({ ...o, intro: 1 });
    await p.goto('https://thinking-online.com/app/'); await up(p); const f = kid(p), t0 = NOW(); ok(await f.isVisible('#jkOp'), nm + '：開いたら、演出から始まる'); const seen = [];
    if (o.rm) { await f.waitForTimeout(400); seen.push(await f.evaluate(() => [...document.querySelectorAll('.jo section')].map(x => getComputedStyle(x).display !== 'none').join())); ok(seen[0] === 'false,false,true', nm + '：動かさず、最後の1枚だけ'); }
    else for (const [t, n] of [[1500, 0], [3000, 1], [5400, 2]]) { await f.waitForTimeout(Math.max(0, t - (NOW() - t0))); ok(await f.evaluate(n => { const L = [...document.querySelectorAll('.jo section')]; return getComputedStyle(L[n]).visibility === 'visible' && L.every((x, i) => i <= n || getComputedStyle(x).visibility === 'hidden'); }, n), nm + '：場面' + (n + 1) + 'が見えている'); if (!o.dark || 1) await shot(p, 'op-' + o.w + '-' + n); }
    ok(await f.evaluate(() => [...document.querySelectorAll('.jo h2 span, .jo-1 p span')].every(e => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return !r.width || r.left >= 4 && r.right <= innerWidth - 4; })), nm + '：大きな文字が、画面からはみ出さない');
    await f.waitForSelector('#jkOp', { state: 'detached' }); ok(await f.isVisible('#s-jjoin.on') && NOW() - t0 < 9000, nm + '：そのまま参加の画面へ'); await f.click('#jkGo'); ok(await f.evaluate(() => document.activeElement.id === 'jkPref'), nm + '：まだの時にボタンを押すと、県をえらぶ欄へ'); await f.selectOption('#jkPref', '広島'); await f.waitForTimeout(300); ok(/広島代表/.test(await f.innerText('#jjDai')) && await f.isVisible('#jjK image[href*="hiroshima"]'), nm + '：県を選ぶと、その県の王様になる'); await f.click('#s-jjoin [data-x]'); await p.waitForSelector('#fy', { state: 'hidden' });
    ok(await p.isVisible('#fyDemo'), nm + '：先生には、もう一度見るボタン'); for (const m of await p.evaluate(LOOKS)) ok(false, nm + ' ホーム：' + m); await p.reload(); await p.waitForTimeout(1800); ok(!(await p.isVisible('#fy')) && await p.isVisible('#fyCard'), nm + '：2回目からは出ない');
    await p.click('#fyDemo'); await up(p); const g = kid(p); await g.waitForSelector('#jkOp'); const t1 = NOW(); await g.click('.jo-x'); await g.waitForSelector('#jkOp', { state: 'detached' }); ok(NOW() - t1 < 1500, nm + '：押すと、すぐ次へ'); await g.click('#s-jjoin [data-x]'); await p.waitForSelector('#fy', { state: 'hidden' }); await p.click('#fyDemo'); await g.waitForSelector('#jkOp'); ok(true, nm + '：先生は何度でも見られる'); ok(!log.errs.length, nm + '：エラーなし ' + log.errs.join()); await p.context().close(); }));
  T.features[0].stage = 'all'; Date.now = () => rn + 480e3;
  { const { p } = await open({ role: 'student', intro: 1 }); await p.goto('https://thinking-online.com/app/'); await up(p); ok(await kid(p).isVisible('#jkOp') && !(await p.isVisible('#fyDemo')), '全員に出した後：まだの塾生に1回出る・先生用のボタンは出ない'); await kid(p).click('.jo-x'); await kid(p).waitForSelector('#jkOp', { state: 'detached' }); ok(/北海道代表で、参加する/.test(await kid(p).innerText('#jkGo')), '名簿に都道府県がある塾生は、はじめから県の王様が出て、押すだけ'); await kid(p).click('#jkGo'); await kid(p).waitForSelector('#s-win.on'); await p.context().close(); }
  { const { p } = await open({ role: 'student', intro: 1 }); await p.goto('https://thinking-online.com/app/'); await p.waitForTimeout(2600); ok(!(await p.isVisible('#fy')) && await p.isVisible('#fyCard'), '参加ずみの塾生には、演出を出さない'); await p.context().close(); }
  { const { p, log } = await open({ intro: 1 }); await p.goto('https://thinking-online.com/preview/frgm5syfp9/portal/?fuyu=1'); await up(p); ok(await kid(p).isVisible('#jkOp') && !log.errs.length, '見本のポータルでも、演出から始まる'); await p.context().close(); }
}
await b.close(); console.log(bad.length ? 'NG ' + bad.length : '全部 OK'); process.exit(bad.length ? 1 : 0);
