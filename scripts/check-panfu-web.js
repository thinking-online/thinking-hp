#!/usr/bin/env node
// めくるパンフレット（/pamphlet/）の確かめ：スマホ・横向き・PC で、表紙から裏表紙までめくれるか・はみ出し・リンクの場所。node scripts/check-panfu-web.js [写真を置く所]
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'), ROOT = path.join(__dirname, '..'), SH = process.argv[2];
const T = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[p.split('.').pop()] || 'text/plain' }); r.end(d); }); });
srv.listen(0, async () => {
  const b = await chromium.launch(), bad = [], url = 'http://localhost:' + srv.address().port + '/pamphlet/';
  await Promise.all([['sp', 390, 844, 43], ['s320', 320, 568, 43], ['yoko', 844, 390, 22], ['pc', 1440, 900, 22]].map(async ([n, w, h, k]) => {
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
    if (SH) { await p.goto('about:blank'); await p.goto(url + '#p14', { waitUntil: 'networkidle' }); for (const [j, q] of [[5, .22], [6, .5], [7, .75]]) { await p.mouse.move(w * .9, y); await p.mouse.down(); await p.mouse.move(w * (.9 - q * .8), y, { steps: 6 }); await p.screenshot({ path: path.join(SH, n + '-' + j + '.png') }); await p.mouse.move(w * .9, y, { steps: 3 }); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(800); } }
    await p.click('#zo'); await p.waitForTimeout(300); if (SH) await p.screenshot({ path: path.join(SH, n + '-4.png') }); await p.click('#zx');
  }));
  await b.close(); srv.close(); if (bad.length) { console.log('直す所：\n - ' + [...new Set(bad)].join('\n - ')); process.exit(1); } console.log('めくるパンフレット：OK');
});
