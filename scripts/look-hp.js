#!/usr/bin/env node
// HPの見本を、いろいろな画面で撮って確かめる。はみ出しと、iPhoneの画面の伸び縮み（svh/lvh）のまねも見る。
// 使い方：node scripts/look-hp.js hp <画像を置くフォルダ>   先に node scripts/build-hp.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const [, , n, out] = process.argv, D = path.join(__dirname, '..', 'preview/frgm5syfp9', n), f = path.join(D, 'index.html'); fs.mkdirSync(out, { recursive: true });
  // 画像を別ファイルにしたので、本番と同じように http で開く（file:// だと冒頭の写真の動きが止まる）
  const V = fs.readFileSync(f, 'utf8').replace(/([\d.]+)svh/g, (m, x) => x * 6.64 + 'px').replace(/([\d.]+)lvh/g, (m, x) => x * 7.6 + 'px'), T = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', html: 'text/html' };
  const sv = require('http').createServer((q, r) => { const u = q.url.split(/[?#]/)[0].slice(1) || 'index.html', g = path.join(D, u); if (u === 'iphone.html') { r.setHeader('content-type', 'text/html'); return r.end(V); } if (!g.startsWith(D) || !fs.existsSync(g)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[g.split('.').pop()] || 'text/plain'); r.end(fs.readFileSync(g)); });
  await new Promise(k => sv.listen(0, k)); const U = 'http://localhost:' + sv.address().port + '/';
  const b = await chromium.launch(), go = (p, y) => p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
  // 1. 幅ごと：最初の画面と、少し送った所。横はみ出しとエラー
  await Promise.all([[320, 568], [390, 664], [390, 844], [768, 1024], [1280, 720], [1440, 900], [2000, 996]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 900 ? 2 : 1 }), er = []; p.on('pageerror', e => er.push(e.message));
    await p.goto(U); await p.waitForTimeout(2600);
    for (const [i, k] of [0, .2, .4, .7, 1].entries()) { await go(p, h * k); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${w}x${h}_${i}.png` }); }
    console.log(w + 'x' + h, '横はみ出し', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'エラー', er.length, er[0] || '');
  }));
  // 2. iPhoneのまね：下のバーが縮むと、画面が 664 → 760 に伸びる
  const p = await b.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2 }); await p.goto(U + 'iphone.html'); await p.waitForTimeout(2600); await p.setViewportSize({ width: 390, height: 760 });
  for (const [i, y] of [60, 240, 360, 430, 620].entries()) { await go(p, y); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/iphone_${i}.png` }); }
  await b.close(); sv.close();
})();
