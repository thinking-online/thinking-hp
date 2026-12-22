/* 紹介動画に入れる本物の画面を撮る。node scripts/movie/gamen.mjs 出す所
   見本の画面（?pv=）を使う。見本の参加人数・順位は本当の数字ではないので、消してから撮る */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), R = path.join(path.dirname(new URL(import.meta.url).pathname), '../..'), out = process.argv[2];
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const FIVE = 'mins.push(i < t ? 300 : i === t ? (t ? 300 : 30) : 0)';   // 1日5時間やった人の画面にする
const srv = http.createServer((q, r) => { let f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' });
  if (!e && f.endsWith('ippan/index.html')) { const s = d.toString(), m = s.match(/mins\.push\(i < t \? \[[^\]]*\]\[i\] : i === t \? 22 : 0\)/); if (!m) console.log('見本の時間の行が見つからない'); d = m ? s.replace(m[0], FIVE) : s; } r.end(d); }); }).listen(0);
await new Promise(r => srv.once('listening', r)); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), L = { room1: 'camp&day=0&plan=1', room6: 'camp&day=5&plan=1', room15: 'camp&day=14&plan=1', plan: 'camp&day=5&plan=1&tab=plan', words: 'camp&day=5&plan=1&tab=words', ken: 'camp&day=5&plan=1&tab=rank&rk=pref&ken=広島', ew: 'camp&day=5&plan=1&tab=rank&rk=ew', md: 'camp&day=14&plan=1&tab=md', ms: 'camp&day=5&plan=1&tab=ms' };
await Promise.all(Object.entries(L).map(async ([n, pv]) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); p.on('pageerror', e => console.log(n, e.message));
  await p.goto(`http://localhost:${srv.address().port}/app/ippan/?pv=${pv}`); await p.waitForTimeout(1800);
  await p.evaluate(() => { const w = document.createTreeWalker(document.body, 4); let x; while ((x = w.nextNode())) { x.nodeValue = x.nodeValue.replace(/全国 1,284人の中で、いま 128位|全国 1,284人で競います/, '全国の仲間と、競います').replace(/／?1,284人/, '')
    .replace(/ターゲット1900|ターゲット 1900/g, '英単語帳').replace(/青チャートII・B|青チャートⅡ・B/g, '数学 問題集').replace(/やっておきたい/g, '英語長文').replace(/英語長文500/g, '問題集').replace(/古文単語315/g, '古文単語').replace(/セミナー物理/g, '物理 問題集'); } });
  await p.evaluate(() => document.querySelectorAll('.c-kpi > div').forEach(e => { if (/全国/.test(e.textContent)) e.style.visibility = 'hidden'; if (/人が自習中/.test(e.textContent)) e.style.visibility = 'hidden'; }));
  await p.evaluate(() => document.querySelectorAll('.c-live').forEach(e => { e.style.visibility = 'hidden'; }));
  await p.evaluate(() => [...document.querySelectorAll('button,a,section,div')].filter(e => /印刷する/.test(e.textContent) && /300円/.test(e.textContent) && e.offsetHeight < 200 && e.offsetHeight > 30).forEach(e => { e.style.display = 'none'; }));   // 有料の物（印刷）は出さない
  const bar = await p.$('#campbar:not([hidden])'); if (bar) { await bar.screenshot({ path: `${out}/bar-${n}.png` }); await p.addStyleTag({ content: '#campbar{display:none!important}' }); }
  await p.screenshot({ path: `${out}/${n}.png`, fullPage: true }); await p.close();
}));
await b.close(); srv.close();
