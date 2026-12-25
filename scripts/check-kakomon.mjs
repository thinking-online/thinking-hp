#!/usr/bin/env node
/* 過去問カルテ（/app/kakomon/）の確かめ。ログインのつなぎ（ポータルの通行証 tp.sess）と、つながっていない人の画面を見る。
   大学データ（本物）はリポジトリに無いので、記録・判定の画面はここでは見ない（一式の test/run.mjs と、手元の見本で確かめる）。
   使い方：node scripts/check-kakomon.mjs（SHOTS=フォルダ で画面写真） */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.join(import.meta.dirname, '..'), SHOTS = process.env.SHOTS;
const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; };
const src = fs.readFileSync(path.join(ROOT, 'scripts/check-app.js'), 'utf8'), LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 14, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');
const TYPE = { '.css': 'text/css', '.js': 'text/javascript' }, br = await chromium.launch();

// me：kakomon_me の答え。status：データベースの返事の番号
const page = async ({ w = 390, theme = 'light', sess = true, me = null, status = 200 } = {}) => {
  const p = await br.newPage({ viewport: { width: w, height: 844 }, colorScheme: theme }); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/*', async x => { const u = new URL(x.request().url());
    if (u.host === 'kfjewvmwflpusoofigsj.supabase.co') { p.reqs.push({ path: u.pathname + u.search, h: x.request().headers() }); if (status !== 200) return x.fulfill({ status, body: '{}' }); return x.fulfill({ json: u.pathname.endsWith('/rpc/kakomon_me') ? me : [] }); }
    if (u.host !== 'thinking-online.com') return x.abort();
    if (u.pathname === '/app/') return x.fulfill({ contentType: 'text/html', body: '<title>portal</title>' });
    const f = ROOT + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : ''); fs.existsSync(f) ? x.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }) : x.fulfill({ status: 404, body: '' }); });
  if (sess) await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('tp.sess', JSON.stringify({ token: 'TOKEN', exp: Date.now() + 36e5 })); } });
  await p.goto('https://thinking-online.com/app/kakomon/'); await p.waitForTimeout(700); return p;
};

let p = await page({ sess: false });
ok(/\/app\/\?to=kakomon$/.test(p.url()), '通行証が無い時は、ポータルで入り直す（/app/?to=kakomon）'); ok(!p.reqs.length, '通行証が無い時は、データベースに何も聞かない'); await p.close();

p = await page({ status: 401 });
ok(/\/app\/\?to=kakomon$/.test(p.url()), '通行証が切れていたら（401）、ポータルで入り直す');
ok(await p.evaluate(() => localStorage.getItem('tp.sess')) === null, '切れた通行証は消す'); await p.close();

for (const [w, theme] of [[390, 'light'], [320, 'light'], [390, 'dark']]) {
  p = await page({ w, theme });
  const t = await p.locator('#sc').innerText();
  ok(t.includes('LINEと塾の番号が、まだつながっていません') && !t.includes('確認コード'), w + 'px ' + theme + '：生徒・スタッフでない人には、記録も大学データも出さない（確認コードも出さない）');
  const r = p.reqs.find(x => x.path.includes('/rpc/kakomon_me'));
  ok(r && r.h.authorization === 'Bearer TOKEN' && r.h.apikey && !p.reqs.some(x => x.path.includes('kakomon_data')), w + 'px ' + theme + '：通行証で本人を聞き、大学データは読みに行かない');
  const bad = await p.evaluate(LOOKS, '#fr'); ok(!bad.length, w + 'px ' + theme + '：見た目 ' + bad.join(' / '));
  ok(!p.errs.length, w + 'px ' + theme + '：画面のエラーなし ' + p.errs.join(' / '));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `kakomon-unlinked-${w}-${theme}.png`) });
  await p.close();
}

/* ---------- 新しい見せ方（karte.js・features の karte2）。大学データは、にせの「見本大学」だけ ---------- */
const GR = [['I', 0, '設問1〜6', '空所', 6, 'k', 0], ['I', 1, '設問7〜10', '内容', 4, 'r', 0], ['II', 2, '設問1〜8', '空所', 8, 'k', 0], ['III', 3, '設問1', '要約', 1, 'e', 4]];
const Y1 = { cut: 120, full: 200, s: [{ k: 'en', n: '英語', p: 100, x: 1, d: 1 }, { k: 'ko', n: '国語', p: 50, x: 1 }, { k: 'so', n: '日本史', p: 50, x: 1 }] }, UN = ['見本大学 文学部', '見本大学 経済学部'];
const FDB = { G: {}, U: {}, C: {}, M: {}, P: [], E: [], I: [], L: [], A: {}, N: { 見本大学: { 文学部: [], 経済学部: [] } } };
for (const u of UN) { FDB.U[u] = { 一般選抜: { adj: 0, y: { 2024: Y1, 2025: Y1, 2026: Y1 } } }; for (const y of [2024, 2025, 2026]) FDB.G[u + '|' + y] = GR; }
const rc = (id, u, y, d, q, ko) => ({ id, status: 'final', univ: u, form: '一般選抜', year: y, solved_on: d, answers: { q: { 0: q[0], 1: q[1], 2: q[2], 3: q[3] }, v: { ko, so: 30 } }, layout: {} });
const MINE = [rc(1, UN[0], 2024, '2026-12-05', [2, 1, 3, 0], 25), rc(2, UN[0], 2025, '2026-12-12', [3, 1, 4, 2], 28), rc(3, UN[0], 2026, '2026-12-22', [4, 2, 6, 2], 14), rc(4, UN[1], 2026, '2026-12-20', [6, 4, 8, 4], 45)];
// 合格最低点のデータが無い大学（目安の％と比べる）
const NOCUT = JSON.parse(JSON.stringify(FDB)); for (const u of UN) for (const y of [2024, 2025, 2026]) delete NOCUT.U[u]['一般選抜'].y[y].cut;
const karte = async ({ db = FDB, rows = MINE, w = 390, theme = 'light', role = 'student', stage = 'all', beta = false, ro = false, url = '' } = {}) => {
  const p = await br.newPage({ viewport: { width: w, height: 844 }, colorScheme: theme, reducedMotion: 'reduce' }); p.setDefaultTimeout(6000); p.errs = []; p.sent = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-25T10:00:00+09:00'));
  await p.addInitScript(ro => localStorage.setItem('tp.sess', JSON.stringify({ token: 'T', exp: Date.now() + 36e5, profile: { ro } })), ro);
  await p.route('**/*', x => { const u = new URL(x.request().url()), q = u.pathname + u.search;
    if (u.host === 'kfjewvmwflpusoofigsj.supabase.co') { if (x.request().method() !== 'GET' && !q.includes('/rpc/')) p.sent.push(q);
      return x.fulfill({ json: q.includes('kakomon_me') ? { role, student_id: role === 'staff' ? '' : 'T9001', name: '見本 花子' } : q.includes('features') ? [{ stage }] : q.includes('/students?') ? [{ beta }] : q.includes('kakomon_data') ? [{ body: db }] : q.includes('kakomon_students') ? [{ student_id: 'T9001', name: '見本 花子' }, { student_id: 'T9002', name: '見本 次郎' }] : q.includes('kakomon_profiles') ? [{ student_id: 'T9001', wishes: ['見本大学文学部', '見本大学経済学部'], eiken: [], templates: {} }] : q.includes('kakomon_records') ? rows.map(r => ({ student_id: 'T9001', ...r })) : [] }); }
    if (u.host !== 'thinking-online.com') return x.abort(); const f = ROOT + u.pathname + (u.pathname.endsWith('/') ? 'index.html' : ''); fs.existsSync(f) ? x.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }) : x.fulfill({ status: 404, body: '' }); });
  await p.goto('https://thinking-online.com/app/kakomon/' + url); await p.waitForTimeout(900); return p; };
const tall = async p => { const H = await p.evaluate(() => document.querySelector('#sc').scrollHeight + 200); await p.setViewportSize({ width: p.viewportSize().width, height: H }); await p.waitForTimeout(150); };

p = await karte(); 
// 「あと◯問」の問題を正解に変えて計算し直すと、合格最低点に届く。1問へらすと届かない
const A = await p.evaluate(R => { const r = PK.unpack({ ...R, status: 'final' }, 'x', CFG0), s = KT.make([r], CFG0), a = s.a[0], n0 = s.L[0].v.diff, t = a.pick.reduce((x, l) => x + l.x.g, 0), u = a.pick.slice(0, -1).reduce((x, l) => x + l.x.g, 0); return { n: a.n, d0: n0, all: n0 + t, less: n0 + u }; }, MINE[2]);
ok(A.n > 0 && A.d0 < 0 && A.all >= -.06 && A.less < 0, `「あと${A.n}問」で、ちょうど合格最低点に届く`);
const top = (await p.locator('.kt-say').innerText()).replace(/\s/g, '');
ok(top.includes('あと' + A.n + '問') && top.includes('ボーダーまで'), '生徒の入口：「ボーダーまで あと◯問」が言葉で読める');
ok(!(await p.locator('#sc').innerText()).includes('%'), '生徒の入口に、％を出さない（問・点だけ）');
const gz = await p.evaluate(() => { const b = [...document.querySelectorAll('.kt-now b')].map(x => +x.textContent), c = document.querySelector('.kt-big .kt-ch'), l = parseFloat(c.querySelector('.kt-bo').style.bottom), i = parseFloat(c.querySelector('.now').style.height), R = e => e.getBoundingClientRect(), t = [...document.querySelectorAll('.kt-big .kt-yr, .kt-big .kt-bl')].some(e => [...c.querySelectorAll('i')].some(x => { const a = R(e), q = R(x); return a.left < q.right - 1 && a.right > q.left + 1 && a.top < q.bottom - 1 && a.bottom > q.top + 1; })); return { now: b[0], cut: b[1], h: i / l, t }; });
ok(gz.cut === 120 && Math.abs(gz.h - gz.now / gz.cut) < .02, `柱の高さは、取れた点 ${gz.now} ÷ ボーダー ${gz.cut} のとおり（0から。大げさにしない）`); ok(!gz.t, '柱と文字が重ならない');
await p.close();
await Promise.all([390, 320, 1100].flatMap(w => ['light', 'dark'].flatMap(theme => ['student', 'staff'].map(async role => { const n = `${w}px ${theme} ${role}`, p = await karte({ w, theme, role }); await tall(p);
  let b = await p.evaluate(LOOKS, '#fr'); ok(!b.length, n + '：入口の見た目 ' + b.join(' / ')); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `karte-${role}-${w}-${theme}.png`) });
  await p.click(role === 'staff' ? '.kt-wa button' : '.kt-bt button:nth-child(2)'); await p.waitForTimeout(200); await tall(p); b = await p.evaluate(LOOKS, '#fr'); ok(!b.length && await p.locator('.kt-big').count() === 1, n + '：くわしい画面の見た目 ' + b.join(' / '));
  await p.click('.kt-yr button'); await p.waitForTimeout(150); ok(await p.locator('.kt-big').count() === 1 && await p.locator('details.rec[open]').count() === 1, n + '：あゆみを押すと、その年度の内訳が開く（一覧へ戻らない）');
  if (role === 'staff') ok(!p.sent.length, n + '：スタッフの画面は、何も書きこまない'); ok(!p.errs.length, n + '：エラーなし ' + p.errs.join(' / ')); await p.close(); }))));
for (const [o, want, m] of [[{ stage: 'beta' }, 0, 'beta の間、ふつうの生徒は今までの画面'], [{ stage: 'beta', beta: true }, 1, 'beta の間、見本の生徒は新しい画面'], [{ stage: 'off' }, 0, 'off なら今までの画面']]) { p = await karte(o); ok(await p.locator('.kt-say').count() === want && !p.errs.length && (want || (await p.locator('h1').innerText()) === '過去問カルテ'), m); await p.close(); }
p = await karte({ role: 'staff', stage: 'beta', ro: true, url: '?from=admin&s=T9001' });
ok((await p.locator('#pt0').innerText()).includes('管理画面') && (await p.locator('h1').innerText()).includes('見本 花子') && await p.locator('.kt-say').count() > 0, '管理画面から：その生徒のカルテがすぐ開き、戻る所は管理画面');
ok(!(await p.locator('#sw [data-go=setup]').isVisible()), '見るだけのスタッフ（大学生アルバイト）には「配点・基準」を出さない'); await p.close();
p = await karte({ db: NOCUT }); let tx = await p.locator('#sc').innerText(); ok(!tx.includes('ボーダー') && tx.includes('目安の70%'), '合格最低点のデータが無い大学では、「ボーダー」と言い切らない（生徒）'); await p.close();
p = await karte({ db: NOCUT, role: 'staff' }); tx = await p.locator('#sc').innerText(); ok(tx.includes('70%が目安'), '同じ（スタッフの名簿）'); ok(await p.locator('details.kt-ot summary').innerText() === '志望校が未登録の生徒（1人）', '志望校の無い生徒は、最後にたたむ'); await p.close();
p = await karte({ rows: [], role: 'staff' }); ok((await p.locator('.kt-0').innerText()).includes('まだ、だれも') && await p.locator('.kt-gp').count() === 1 && !p.errs.length, '記録が1つも無い時も、名簿として使える'); await p.close();
let b0;
// 先生がポータルで生徒を選んで開いた時（?as=T番号）：その生徒の画面をそのまま見せる。入れても、どこにも残さない
await Promise.all([[390, 'light'], [320, 'dark'], [1100, 'light']].map(async ([w, theme]) => { const n = `先生が生徒の画面を見る ${w}px`, p = await karte({ role: 'staff', url: '?as=T9001', w, theme }); await tall(p);
  ok(await p.locator('.kt-say').count() === 1 && await p.locator('.kt-gp').count() === 0 && (await p.locator('.asv').innerText()).includes('見本 花子さんの画面'), n + '：スタッフの一覧ではなく、生徒の入口が開く');
  let b = await p.evaluate(LOOKS, '#fr'); ok(!b.length, n + '：見た目 ' + b.join(' / '));
  await p.click('.kt-bt button'); await p.waitForTimeout(200); await p.click('#sc .btn:has-text("入力へ進む"), #sc button:has-text("入力へ進む")'); await p.waitForTimeout(300); await tall(p);
  ok(await p.locator('#sc select[data-g]').count() > 0, n + '：生徒の入力画面まで進める'); b = await p.evaluate(LOOKS, '#fr'); ok(!b.length, n + '：入力画面の見た目 ' + b.join(' / '));
  await p.locator('#sc select[data-g]').first().selectOption('3'); await p.locator('#sc button[data-y]').nth(2).click(); await p.locator('#sc button:has-text("途中で保存")').click(); await p.waitForTimeout(300);
  ok(/保存していません/.test(await p.locator('#sc .msg').innerText()) && !/保存しました|保存済み/.test(await p.locator('body').innerText()), n + '：「保存しました」と出さず、保存していないと伝える');
  await p.waitForTimeout(1500); await p.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await p.waitForTimeout(200);
  ok(!p.sent.length && await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('kakomon-pending'))) && !p.errs.length, n + '：入れても送らず、端末にも残さない ' + p.sent.concat(p.errs).join(' / ')); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `karte-as-${w}.png`) }); await p.close(); }));
p = await karte({ role: 'staff', url: '?as=T9999' }); ok(await p.locator('.kt-gp').count() > 0 && await p.locator('.asv').count() === 0, '名簿に無い番号なら、今までのスタッフの画面'); await p.close();
p = await karte({ url: '?as=T9002' }); ok(await p.locator('.asv').count() === 0 && await p.evaluate(() => KK.me?.id ?? 'T9001') === 'T9001', '生徒が ?as を付けても、自分の画面のまま'); await p.close();
p = await karte({ rows: [] }); ok((await p.locator('.kt-say').innerText()).includes('まだ記録がありません') && await p.locator('.kt-big.em').count() === 1 && !p.errs.length, '記録がまだ無い生徒の入口'); b0 = await p.evaluate(LOOKS, '#fr'); ok(!b0.length, '同じ：見た目 ' + b0.join(' / ')); await p.close();
const adm = fs.readFileSync(path.join(ROOT, 'app/admin/index.html'), 'utf8'); ok(adm.includes('/app/kakomon/?from=admin"') && adm.includes('/app/kakomon/?from=admin&s='), '管理画面のメニューと、生徒のくわしい画面に入口がある');

// ポータルのメニュー：入口はスタッフにだけ出す（生徒には features の kakomon がオンの時だけ）
const real = fs.readFileSync(path.join(ROOT, 'scripts/app-real.js'), 'utf8'), idx = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
ok(/id="kakomonOpen" hidden/.test(idx), 'ポータルの入口「過去問カルテ」は、はじめは隠れている');
ok(/p\.role === 'staff' \|\| window\.TP\.on\('kakomon'\)/.test(real), '入口を出すのは、スタッフか、features の kakomon がオンの時だけ');
// 公開リポジトリに、大学データや一式のテストを置いていない
ok(!fs.existsSync(path.join(ROOT, 'app/kakomon/data.js')) && !fs.readdirSync(path.join(ROOT, 'app/kakomon')).some(f => /\.sql$|golden|data/.test(f)), '大学データ・SQL・検算の元を置いていない');
await br.close();
