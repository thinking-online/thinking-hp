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

// ポータルのメニュー：入口はスタッフにだけ出す（生徒には features の kakomon がオンの時だけ）
const real = fs.readFileSync(path.join(ROOT, 'scripts/app-real.js'), 'utf8'), idx = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
ok(/id="kakomonOpen" hidden/.test(idx), 'ポータルの入口「過去問カルテ」は、はじめは隠れている');
ok(/p\.role === 'staff' \|\| window\.TP\.on\('kakomon'\)/.test(real), '入口を出すのは、スタッフか、features の kakomon がオンの時だけ');
// 公開リポジトリに、大学データや一式のテストを置いていない
ok(!fs.existsSync(path.join(ROOT, 'app/kakomon/data.js')) && !fs.readdirSync(path.join(ROOT, 'app/kakomon')).some(f => /\.sql$|golden|data/.test(f)), '大学データ・SQL・検算の元を置いていない');
await br.close();
