// 家勉部を開いたまま、ログインの期限（12時間）が切れた時：画面が自分でつなぎ直し、単語・計画の記録が消えないかを、にせの LINE と受け口で確かめる。
// 使い方：node scripts/check-kigen.mjs（外には何も送らない）
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const R = path.resolve(import.meta.dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp' };
const s = http.createServer((q, r) => { let p = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }); r.end(d || ''); }); }); await new Promise(f => s.listen(0, f));
const H = 'http://localhost:' + s.address().port, b = await chromium.launch(); let ng = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) ng++; };
const LIFF = `window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,login(){},getDecodedIDToken:()=>({exp:9e9}),getIDToken:()=>'t',isInClient:()=>true,getFriendship:()=>Promise.resolve({friendFlag:true})};`;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), tok = (who, n) => b64({ alg: 'x' }) + '.' + b64({ sub: who, n }) + '.s' + n;
async function user() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), S = { live: null, n: 0, who: 'a', log: [], logins: 0, loads: 0, down: false };
  p.on('pageerror', e => ok(false, 'エラー ' + e.message)); p.on('load', () => S.loads++);
  await p.route(u => !u.href.startsWith(H), r => r.request().url().includes('line-scdn') ? r.fulfill({ contentType: 'text/javascript', body: LIFF }) : r.abort());
  await p.route('**/.netlify/functions/ippan', async r => {
    const q = JSON.parse(r.request().postData() || '{}'), J = (j, status = 200) => r.fulfill({ status, json: j }), a = (r.request().headers().authorization || '').slice(7);
    const me = { nickname: 'みほん', lineName: '', grade: '高2', role: '高校生', level: 11, target: '', onboarded: true, juku: false, camp: { can: false, open: false, joined: false }, kouza: {} };
    if (q.op === 'login') { S.logins++; S.live = tok(S.who, ++S.n); return J({ status: 'ok', session: S.live, expiresAt: Date.now() + 12 * 3600e3, me }); }
    if (q.op === 'camp_open') return J({ open: false }); if (q.op === 'kouza_open') return J({ open: {}, room: {} });
    if (a !== S.live) { S.log.push({ op: q.op, ng: 401 }); return J({ status: 'error', error: 'expired' }, 401); }
    if (S.down && q.op !== 'me') return J({ error: 'server' }, 500);
    S.log.push(q); return J(q.op === 'me' ? { me } : { words: { books: {}, today: { learned: 0 } }, plan: {}, camp: null });
  });
  await p.goto(H + '/app/ippan/'); const ready = () => p.waitForFunction(() => { const e = document.querySelector('.ip-scr.on'); return window.IPB && IPB.st.me && e && e.id !== 's-load'; }, null, { timeout: 15000 }); await ready();
  const api = (op, body) => p.evaluate(([o, x]) => IPB.api(o, x).then(() => 'ok', e => e.message + (e.kept ? '+残した' : '')), [op, body]), q = () => p.evaluate(() => (JSON.parse(localStorage.getItem('ip_okuri') || '[]')).length);
  const back = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))), old = () => p.evaluate(() => { const x = JSON.parse(localStorage.ip_session); x.exp = Date.now() - 1000; localStorage.ip_session = JSON.stringify(x); });
  const reload = async n => { for (let i = 0; i < 60 && S.logins < n; i++) await p.waitForTimeout(100); await ready(); await p.waitForTimeout(400); };
  return { p, S, api, q, back, old, reload, ready };
}
const one = f => f.catch(e => ok(false, 'とちゅうで止まった：' + e.message.slice(0, 200)));
await Promise.all([
  one((async () => { const u = await user(); ok(u.S.logins === 1, 'ふつうに開く：LINE で1回だけ入る'); await u.back(); await u.p.waitForTimeout(1200); ok(u.S.loads === 1, '期限の前に戻ってきた時：何も起きない');
    await u.old(); u.S.live = 'x'; await u.back(); await u.reload(2); ok(u.S.logins === 2 && !u.S.log.some(x => x.ng), '期限が切れてから戻ってきた時：触る前に、自分でつなぎ直す（失敗の通信は0）'); ok(await u.api('words') === 'ok', 'つなぎ直した後：そのまま使える'); })()),
  one((async () => { const u = await user(); u.S.live = 'x'; const w = { book: 'h2', changes: [[3, '2']], tested: 10, correct: 9 }; ok(await u.api('words_save', w) === 'relogin+残した' && await u.q() === 1, 'テストの終わりに期限が切れた時：記録を端末に残す'); await u.p.waitForTimeout(1200); ok(u.S.loads === 1, 'その時は、テストの結果の画面を消さない');
    await u.api('plan_done', { day: 1, k: 'a', on: true }); await u.api('words'); await u.reload(2); await u.p.waitForTimeout(300); const L = u.S.log.filter(x => /_save|_done/.test(x.op) && !x.ng); ok(L.length === 2 && L[0].op === 'words_save' && L[0].tested === 10 && L[0].changes[0][0] === 3 && L[1].op === 'plan_done' && await u.q() === 0, '次の操作でつなぎ直し、残した記録を順に1回ずつ送る'); await u.p.reload(); await u.ready(); await u.p.waitForTimeout(400); ok(u.S.log.filter(x => x.op === 'words_save' && !x.ng).length === 1, '開き直しても、同じ記録を2回送らない'); })()),
  one((async () => { const u = await user(); u.S.live = 'x'; await u.api('plan_save', { plan: { v: 2 } }); await u.reload(2); ok(u.S.log.some(x => x.op === 'plan_save' && !x.ng), '計画を作った時に切れた：残して、すぐつなぎ直して送る'); })()),
  one((async () => { const u = await user(); u.S.live = 'x'; await u.api('words_save', { book: 'h2', changes: [] , tested: 1 }); u.S.who = 'b'; await u.api('words'); await u.reload(2); ok(!u.S.log.some(x => x.op === 'words_save' && !x.ng) && await u.q() === 1, '同じスマホで別の人が入った時：前の人の記録を送らない（残しておく）'); })()),
  one((async () => { const u = await user(); u.S.live = 'x'; await u.api('words_save', { book: 'h2', changes: [], tested: 1 }); u.S.down = true; await u.api('words'); await u.reload(2); ok(await u.q() === 1, 'サーバーが不調な時：記録を消さずに、次に開くまで残す'); u.S.live = 'y'; await u.api('words'); await u.p.waitForTimeout(1500); ok(u.S.loads === 2, 'つなぎ直しは3分に1回まで（ぐるぐる回らない）'); })()),
  one((async () => { const u = await user(); const t = tok('a', 99); u.S.live = t; await u.p.evaluate(x => { localStorage.ip_session = JSON.stringify({ token: x, exp: Date.now() + 9e6 }); }, t); ok(await u.api('words') === 'ok' && u.S.loads === 1, '別の画面でもう入り直していた時：読み直さずに続ける'); })()),
]);
await b.close(); s.close(); console.log(ng ? 'NG ' + ng : '全部 OK'); process.exitCode = ng ? 1 : 0;
