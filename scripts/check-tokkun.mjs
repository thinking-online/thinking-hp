#!/usr/bin/env node
/* 冬期特訓（/app/tokkun/・受け口 netlify/functions/tokkun.mjs）の確かめ。見せかけのデータベースで、画面から本物の受け口を通して動かす（外には何も送らない）。
   使い方：node scripts/check-tokkun.mjs（SHOTS=フォルダ で画面写真） */
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.join(import.meta.dirname, '..'), SHOTS = process.env.SHOTS;
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SUPABASE_JWT_PRIVATE_KEY: JSON.stringify({ ...kp.privateKey.export({ format: 'jwk' }), kid: 'k1' }) });
const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; }, U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), J = s => Date.parse(s + '+09:00');
const REAL = Date.now.bind(Date); let NOW = J('2026-12-28T19:30:00'), DOWN = false; Date.now = () => NOW;

// 見せかけのデータベース（この画面で使う形だけ）
const D = ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
const T = [['英文法', '関係詞'], ['世界史', 'ティムール朝・サファヴィー朝・オスマン帝国 ＆ インドのイスラーム化・ムガル帝国'], ['古文法', '助動詞｜各論（まし）/各論（らし）/各論（めり）/各論（なり（伝聞・推定））/各論（じ）'], ['英熟語', '標準｜1〜50'], ['数学1A', '条件付き確率']];
let id = 0; const units = [], seed = () => { id = 0; units.length = 0;
  for (const s of [1, 2, 3]) for (let k = 0; k < (s === 2 ? 17 : 20); k++) { const [subject, title] = T[k % 5], n = k % 5 === 1 ? 5 : k % 5 === 3 ? 1 : 2;
    units.push({ id: ++id, student_id: U(s), no: k + 1, day: D[k >> 1], subject, title, mats: Array.from({ length: n }, (_, i) => ({ t: n === 5 ? String(i + 1) : n === 1 ? '範囲のPDF' : ['問題', '解答'][i], u: 'https://x.test/' + i + '.pdf' })), hist: k % 5 === 4 ? [] : [['8/2', 40], ['11/1', 20]], base: k % 5 === 4 ? null : 20, done_at: s === 1 && k < 4 || s === 3 && k < 1 ? '2026-12-27T10:00:00Z' : null }); } };
seed(); const times = [{ student_id: U(1), day: '2026-12-28', minutes: 60 }];
const person = (n, st = 'enrolled') => ({ name: ['', '見本 太郎', '長宗我部 桜子', '見本 花', '見本 次郎'][n], students: [{ grade: '高2', status: st }] });
const mem = [1, 2, 3, 4].map(n => ({ student_id: U(n), people: person(n, n === 4 ? 'left' : 'enrolled') })), writes = [];
const rs = (s, a, b, mt = 'm') => ({ id: rs.i = (rs.i || 0) + 1, student_id: U(s), meeting_uuid: mt, joined_at: new Date(J(a)).toISOString(), left_at: b && new Date(J(b)).toISOString(), source: 'webhook' });
const rooms = [rs(1, '2026-12-25T23:00:00', '2026-12-26T01:00:00'), rs(1, '2026-12-26T00:30:00', '2026-12-26T01:30:00'), rs(1, '2026-12-28T18:00:00', '2026-12-28T19:00:00'), rs(1, '2026-12-28T18:50:00', null, 'live'), rs(3, '2026-12-26T10:00:00', '2026-12-27T01:00:00')];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), n = u.pathname.replace('/rest/v1/', ''), m = init.method || 'GET', q = Object.fromEntries(u.searchParams), eq = (k, r) => !q[k] || (q[k].startsWith('eq.') ? String(r[k]) === q[k].slice(3) : q[k] === 'is.null' ? r[k] == null : q[k].startsWith('in.(') ? q[k].slice(4, -1).split(',').includes(String(r[k])) : true);
  if (DOWN) return new Response('{}', { status: 500 });
  const t = { tokkun_members: mem, tokkun_units: units, tokkun_times: times, room_sessions: rooms, room_meetings: [{ meeting_uuid: 'live' }] }[n]; if (!t) throw new Error('知らない表 ' + n);
  const hit = t.filter(r => ['id', 'student_id', 'done_at'].every(k => eq(k, r)));
  if (m === 'GET') return Response.json(+q.offset ? [] : hit);
  const b = JSON.parse(init.body); writes.push(m + ' ' + n + ' ' + Object.keys(b).join(','));
  if (m === 'PATCH') { hit.forEach(r => Object.assign(r, b)); return Response.json(hit); }
  const old = t.find(r => r.student_id === b.student_id && r.day === b.day); old ? Object.assign(old, b) : t.push(b); return new Response('', { status: 201 });
};
const { issueSession } = await import('../netlify/lib/session.mjs'), H = (await import('../netlify/functions/tokkun.mjs')).default;
const tok = (pid, role, ro) => issueSession({ pid, role, ro }, { now: Math.floor(NOW / 1000) }).token;
const call = async (t, b) => { const r = await H(new Request('https://x.test/', { method: 'POST', headers: t ? { authorization: 'Bearer ' + t } : {}, body: JSON.stringify(b) })); return { s: r.status, d: await r.json() }; };
const A = tok(U(1), 'student'), B = tok(U(2), 'student'), Z = tok(U(9), 'staff'), V = tok(U(8), 'staff', true);

/* ---------- 受け口 ---------- */
ok((await call(null, { op: 'get' })).s === 401, '通行証が無いと断る'); ok((await call(tok(U(5), 'parent'), { op: 'get' })).s === 403, '保護者は断る');
let r = await call(A, { op: 'get', student: U(2) }); ok(r.d.name === '見本 太郎' && r.d.units.length === 20, '生徒は、ほかの人を指定しても自分の分だけ');
ok(r.d.zoom[0] === 90 && r.d.zoom[2] === 90, 'Zoomの時間：始まる前は入れない・重なりは1回・入室中は今まで（' + r.d.zoom.slice(0, 3) + '）'); ok(r.d.mine[2] === 60, '自分で足した時間');
ok((await call(tok(U(6), 'student'), { op: 'get' })).d.none && (await call(tok(U(4), 'student'), { op: 'get' })).d.none, '参加していない人・退塾した人には出さない'); ok((await call(A, { op: 'all' })).s === 403, '生徒は全員の進みを読めない');
ok((await call(B, { op: 'done', id: 5 })).s === 403 && !units[4].done_at, 'ほかの人の単元は変えられない'); ok((await call(V, { op: 'done', id: 5 })).s === 403 && !units[4].done_at, '見るだけのスタッフは変えられない');
ok((await call(A, { op: 'done', id: 5 })).s === 200 && units[4].done_at, '復習完成'); const w1 = units[4].done_at; NOW += 6e4; await call(A, { op: 'done', id: 5 }); ok(units[4].done_at === w1, '2回押しても、完成の時刻は変わらない'); await call(A, { op: 'undo', id: 5 }); ok(!units[4].done_at, '取り消し');
ok((await call(A, { op: 'time', day: '2026-12-26', min: 30 })).d.error === 'bad_day' && (await call(A, { op: 'time', day: '2026-12-29', min: 30 })).d.error === 'bad_day', '時間は今日ときのうだけ'); ok((await call(A, { op: 'time', day: '2026-12-28', min: 901 })).d.error === 'bad_min' && (await call(Z, { op: 'time', day: '2026-12-28', min: 1 })).s === 403, '時間の上限・先生は入れない');
await call(A, { op: 'time', day: '2026-12-27', min: 45 }); await call(A, { op: 'time', day: '2026-12-27', min: 45 }); ok(times.filter(t => t.day === '2026-12-27').length === 1 && times.find(t => t.day === '2026-12-27').minutes === 45, '同じ時間を2回送っても増えない');
r = await call(Z, { op: 'all' }); ok(r.d.people.length === 3 && !JSON.stringify(r.d).includes('次郎'), '先生：在籍の参加者だけ'); ok(r.d.people[0].d[0].join() === '2,2' && r.d.people[1].d[11].join() === '0,1' && r.d.people[2].zoom[0] === 720, '先生：日ごとの数・1日12時間まで');
ok(writes.every(w => /^(PATCH tokkun_units done_at|POST tokkun_times student_id,day,minutes,updated_at)$/.test(w)), '書きかえるのは完成の印と時間だけ（単元は変えない）');

/* ---------- 画面 ---------- */
const src = fs.readFileSync(path.join(ROOT, 'scripts/check-app.js'), 'utf8'), LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 14, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' }, br = await chromium.launch();
const page = async (w, theme, token, role, q = '') => {
  const p = await br.newPage({ viewport: { width: w, height: 844 }, colorScheme: theme, reducedMotion: 'reduce' }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.setFixedTime(NOW);
  await p.route('**/*', async x => { const u = new URL(x.request().url());
    if (u.pathname === '/.netlify/functions/tokkun') { const a = await H(new Request(u, { method: 'POST', headers: { authorization: x.request().headers().authorization }, body: x.request().postData() })); return x.fulfill({ status: a.status, json: await a.json() }); }
    if (u.host !== 'thinking-online.com') return x.abort(); if (u.pathname === '/app/') return x.fulfill({ contentType: 'text/html', body: '<title>portal</title>' });
    const f = ROOT + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : ''); fs.existsSync(f) ? x.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }) : x.fulfill({ status: 404, body: '' }); });
  if (token) await p.addInitScript(([t, e, r]) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('tp.sess', JSON.stringify({ token: t, exp: e, profile: { role: r } })); } }, [token, NOW + 36e5, role]);
  await p.goto('https://thinking-online.com/app/tokkun/' + q); await p.waitForTimeout(500); return p;
};
const looks = async (p, name) => { await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));   // 閉じた一覧の中身も見る
  const h = await p.evaluate(() => document.body.scrollHeight), v = p.viewportSize(), out = new Set(), wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) out.add('横にはみ出している ' + wide + 'px'); await p.setViewportSize({ width: v.width, height: Math.max(h, 844) }); (await p.evaluate(LOOKS, '#app')).forEach(x => out.add(x)); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); await p.setViewportSize(v);
  p.errs.forEach(e => out.add('エラー ' + e)); if (out.size) ok(false, name + '：' + [...out].slice(0, 5).join('／')); return !out.size; };
const DAYS = { mae: '2026-12-25T10:00:00', futsu: '2026-12-28T19:30:00', yasumi: '2027-01-01T10:00:00', test: '2027-01-07T10:00:00', ato: '2027-01-09T10:00:00' }; let good = 0, n = 0;
for (const [k, w] of Object.entries(DAYS)) { NOW = J(w);
  const jobs = []; for (const wd of [390, 320]) for (const th of ['light', 'dark']) for (const [who, t, ro, q] of [['taro', tok(U(1), 'student'), 'student', ''], ['sakura', tok(U(2), 'student'), 'student', ''], ['sensei', tok(U(9), 'staff'), 'staff', '']]) jobs.push(async () => { const p = await page(wd, th, t, ro, q); n++; if (await looks(p, k + '-' + who + '-' + wd + '-' + th)) good++; await p.close(); });
  await Promise.all(jobs.map(j => j())); }
ok(good === n, '見た目：始まる前・ふつうの日・休み・テストの日・終わった後 × 生徒2人と先生 × 390/320px × 昼夜（' + good + ' / ' + n + '）');
NOW = J('2026-12-28T19:30:00'); { const p = await page(1200, 'light', tok(U(9), 'staff'), 'staff'); await looks(p, 'sensei-pc'); const tx = await p.innerText('#app'); ok(/長宗我部 桜子\s*4単元おくれ・3日間、勉強の記録なし/.test(tx) && /予定どおり/.test(tx), '先生：声をかける人と理由' + (process.exitCode ? tx.slice(0, 200) : ''));
  await p.click('[data-l]'); await p.waitForTimeout(400); const v = await p.inputValue('#lt'); ok(/^長宗我部さん/.test(v) && /4こ分うしろ/.test(v), '先生：LINEの文（送らない・コピーだけ）'); await p.close(); }
{ const p = await page(390, 'light', tok(U(1), 'student'), 'student'), c = () => p.innerText('.bn .c b'), w8 = () => p.waitForTimeout(450);
  ok(await c() === '4' && /関係詞|条件付き/.test(await p.innerText('.now-u h2')), '生徒：今日の1つ目が出る'); ok(/まだ受けていません/.test(await p.innerText('.now-u')), '生徒：受けていない範囲は、点数を出さない');
  await p.click('[data-done]'); await w8(); ok(await c() === '5' && units[4].done_at, '生徒：復習完成が保存される'); await p.click('#un'); await w8(); ok(await c() === '4' && !units[4].done_at, '生徒：すぐ取り消せる');
  await p.click('[data-done]'); await w8(); await p.click('[data-done]'); await w8(); ok(/今日の2つ、完成！/.test(await p.innerText('#app')), '生徒：2つ終わったら、できたの画面'); await p.click('.clear [data-o]'); await w8(); ok(/12\/29の分/.test(await p.innerText('.now-u')), '生徒：次の日の分を先にできる');
  await p.click('[data-o]'); await w8(); await p.click('[data-undo]'); await w8(); ok(await c() === '5', '生徒：終わった単元を開いて取り消せる');
  await p.click('#add'); await w8(); ok(!(await p.locator('#ts.on').count()), '時間を足す画面に、お知らせが重ならない'); await p.click('[data-m="30"]'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'jikan.png') }); await p.click('#ok'); await w8(); ok(times.find(t => t.day === '2026-12-28').minutes === 90 && /それ以外\s*1時間30分/.test(await p.innerText('#app')), '生徒：時間を足せる');
  DOWN = true; const b4 = await c(); await p.click('[data-done]'); await w8(); ok(await c() === b4 && /保存できませんでした/.test(await p.innerText('#ts')), '電波が切れた時は、元に戻して知らせる'); DOWN = false; ok(!p.errs.length, 'エラーなし ' + p.errs); await p.close(); }
{ const p = await page(390, 'light', null); ok(p.url() === 'https://thinking-online.com/app/?to=tokkun', '通行証が無い時は、ポータルに行って入り直す'); await p.goto('https://thinking-online.com/app/tokkun/'); await p.waitForTimeout(300); ok(/開けませんでした/.test(await p.innerText('#app')), '行ったり来たりをくり返さない'); await p.close(); }
{ const p = await page(390, 'light', tok(U(6), 'student'), 'student'); ok(/参加する人だけ/.test(await p.innerText('#app')), '参加していない生徒には中を見せない'); await p.close(); }
await br.close(); Date.now = REAL; console.log(process.exitCode ? 'NGあり' : '冬期特訓：全部OK');
