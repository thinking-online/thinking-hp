#!/usr/bin/env node
// めくるパンフレット（/pamphlet/）の確かめ：スマホ・横向き・PC で、表紙から裏表紙までめくれるか・はみ出し・リンクの場所。node scripts/check-panfu-web.js [写真を置く所]
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'), ROOT = path.join(__dirname, '..'), SH = process.argv[2];
const T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[p.split('.').pop()] || 'text/plain' }); r.end(d); }); });
srv.listen(0, async () => {
  const b = await chromium.launch(), bad = [], url = 'http://localhost:' + srv.address().port + '/pamphlet/';
  await Promise.all([['sp', 390, 844, 22], ['s320', 320, 568, 22], ['yoko', 844, 390, 22], ['pc', 1440, 900, 22]].map(async ([n, w, h, k]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900 }), ng = m => bad.push(n + '：' + m); p.on('pageerror', e => ng(e.message)); p.on('response', r => r.status() > 399 && !/favicon/.test(r.url()) && ng(r.status() + ' ' + r.url()));
    const idx = () => p.evaluate(() => +document.getElementById('rg').value), quiet = v => p.waitForFunction(v => +document.getElementById('rg').value === v && !document.getElementById('lf'), v, { timeout: 5000 });
    await p.goto(url, { waitUntil: 'networkidle' }); if (SH) await p.screenshot({ path: path.join(SH, n + '-1.png') });
    // 引いてめくる（途中の姿も撮る）→ もどす → 途中で離すと元のページ
    const y = h / 2, x = w * .8; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - w * .3, y, { steps: 6 }); if (SH) await p.screenshot({ path: path.join(SH, n + '-2.png') }); await p.mouse.move(x - w * .5, y, { steps: 4 }); await p.mouse.up(); await quiet(1).catch(() => ng('引いてもめくれない'));
    await p.keyboard.press('ArrowLeft'); await quiet(0).catch(() => ng('前にもどれない'));
    for (let i = 1; i <= k; i++) { if (i < 4 || i > k - 2) { await p.click('#nx'); await quiet(i).catch(() => ng(i + 'で止まった')); } else await p.evaluate(i => { const r = document.getElementById('rg'); r.value = i; r.oninput(); }, i);
      const o = await p.evaluate(() => { const s = document.getElementById('st').getBoundingClientRect(), o = []; document.querySelectorAll('.pg').forEach(e => { const q = e.getBoundingClientRect(); if (q.top < s.top - 1 || q.bottom > s.bottom + 1) o.push('紙が上下にはみ出し'); if (q.right > innerWidth + 1 && getComputedStyle(document.getElementById('bk')).transform === 'none') o.push('紙が横にはみ出し'); }); document.querySelectorAll('header a,footer button,.nm b,.nm span').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'SPAN') o.push('文字がはみ出し ' + e.textContent); }); return o; }); o.forEach(ng); }
    if (await idx() !== k) ng('裏表紙まで行かない'); if (!(await p.isDisabled('#nx'))) ng('最後でも次へが押せる');
    await p.goto('about:blank'); await p.goto(url + '#p43', { waitUntil: 'networkidle' }); const L = await p.locator('.pg a[href*="liff.line.me"]').count(); if (L !== 1) ng('LINEのリンクが無い'); if (SH) await p.screenshot({ path: path.join(SH, n + '-3.png') });
    if (SH) { await p.goto('about:blank'); await p.goto(url + '#p16', { waitUntil: 'networkidle' }); for (const [j, q] of [[5, .22], [6, .5], [7, .75]]) { await p.mouse.move(w * .9, y); await p.mouse.down(); await p.mouse.move(w * (.9 - q * .8), y, { steps: 6 }); await p.screenshot({ path: path.join(SH, n + '-' + j + '.png') }); await p.mouse.move(w * .9, y, { steps: 3 }); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(800); } }
    // その場で広げる：2回たたく → 動かす → ボタンでもどす → 2本の指で広げる → 次へで元の大きさにもどってめくれる
    const sc = () => p.evaluate(() => { const m = getComputedStyle(document.getElementById('vw')).transform; return m === 'none' ? [1, 0, 0] : m.match(/[-\d.]+/g).map(Number).filter((v, i) => i === 0 || i > 3); }), was = await idx();
    await p.mouse.dblclick(w * .3, y); await p.waitForTimeout(450); const z = await sc(); if (z[0] < 1.9) ng('2回たたいても広がらない'); if (await idx() !== was) ng('2回たたくとめくれてしまう');
    await p.mouse.move(w * .5, y); await p.mouse.down(); await p.mouse.move(w * .5 - 60, y, { steps: 4 }); await p.mouse.up(); if (Math.abs((await sc())[1] - z[1]) < 20) ng('広げた後に動かせない'); if (SH) await p.screenshot({ path: path.join(SH, n + '-4.png') });
    await p.click('#zo'); await p.waitForTimeout(450); if ((await sc())[0] !== 1) ng('もとの大きさにもどらない');
    if (w < 900) { const c = await p.context().newCDPSession(p), T = (type, g) => c.send('Input.dispatchTouchEvent', { type, touchPoints: g ? [{ x: w * .7 - g, y, id: 1 }, { x: w * .7 + g, y, id: 2 }] : [] }); await T('touchStart', 20); for (const g of [30, 45, 60, 75]) await T('touchMove', g); await T('touchEnd'); await p.waitForTimeout(400); const q = (await sc())[0]; if (q < 3 || q > 4.2) ng('2本の指の広がりがちがう ' + q); if (SH) await p.screenshot({ path: path.join(SH, n + '-8.png') }); }
    await p.click('#pv'); await quiet(was - 1).catch(() => ng('広げた後に、めくれない')); if ((await sc())[0] !== 1) ng('めくった後も広がったまま');
  }));
  { const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(url + '#open'); await p.waitForFunction(() => document.getElementById('rg').value === '1' && !document.getElementById('lf'), null, { timeout: 6000 }).catch(() => bad.push('トップから来た時（#open）に、表紙が開かない')); await p.close(); }
  await b.close(); srv.close(); if (bad.length) { console.log('直す所：\n - ' + [...new Set(bad)].join('\n - ')); process.exit(1); } console.log('めくるパンフレット：OK');
});
