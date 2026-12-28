// 大学・学部別講座の受付のスイッチ：入った（戻った）かを、本番のサイトで確かめる。読むだけ（settings もデータベースも変えない）。2026/12/28
//   node scripts/dai-switch.mjs        … いまの本番。開いているか・講座のページにどう出るか
//   node scripts/dai-switch.mjs renshu … 練習：本番のページに「開いた」という答えを手元で差しこんで、開いた後の見え方だけを確かめる
// 入れる文・戻す文は docs/SYSTEM_MAP.md（2026/12/28「出すのは、塾長の「出して」の一言で一気に」）
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), H = 'https://thinking-online.com', REN = process.argv[2] === 'renshu', bad = [];
const ask = async () => { const r = await fetch(H + '/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"op":"kouza_open"}' }); return r.json(); };
const now = await ask(), on = REN || !!now.open.daigaku;
console.log('本番のサーバー：大学・学部別は ' + (now.open.daigaku ? '【開いている】' : '【閉じている】') + '／ほかの受付中：' + Object.keys(now.open).filter(k => now.open[k] && k !== 'daigaku').join('・') + (REN ? '（練習：開いた事にして見る）' : ''));
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } });
await c.route('**/.netlify/functions/**', async r => { if (r.request().postData() !== '{"op":"kouza_open"}') return r.abort(); return r.fulfill({ json: REN ? { ...now, open: { ...now.open, daigaku: true } } : now }); });   // ほかの受け口は呼ばない
for (const [u, w] of [['/app/ippan/kouza/', '大学・学部別講座'], ['/app/ippan/kouza/?c=daigaku', '学部を選ぶ'], ['/app/ippan/kouza/?c=mhou', '39,800'], ['/app/ippan/hogosha/?c=mhou', '39,800'], ['/app/ippan/kouza/tokushoho.html', '大学・学部別講座']]) {
  const p = await c.newPage(), e = []; p.on('pageerror', x => e.push(x.message)); let t = '';
  try { await p.goto(H + u, { waitUntil: 'load', timeout: 25000 }); for (let i = 0; i < 12; i++) { await p.waitForTimeout(300); t = await p.evaluate(() => document.body.innerText); if (on && t.includes(w)) break; } } catch (x) { e.push(x.message.split('\n')[0]); }
  const see = /学部別|39,800|明治 法学部/.test(t), junbi = u.includes('c=mhou') && u.includes('/kouza/') && /受付準備中|もうすぐ始まります/.test(t), ok = !e.length && t.length > 50 && (on ? see && !junbi : !see); if (!ok) bad.push(u);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/sw' + u.replace(/\W+/g, '-') + '.png', fullPage: true });
  console.log((ok ? 'OK ' : 'NG ') + u + '：' + (see ? '出ている' : '出ていない') + (junbi ? '・「受付準備中」のまま' : '') + (e.length ? '・エラー ' + e.join(' / ').slice(0, 200) : '')); await p.close();
}
await b.close(); console.log(bad.length ? 'NG ' + bad.length : '全部 OK'); process.exit(bad.length ? 1 : 0);
