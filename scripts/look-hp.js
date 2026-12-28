#!/usr/bin/env node
// HPの見本を、いろいろな画面で撮って確かめる。はみ出しと、iPhoneの画面の伸び縮み（svh/lvh）のまねも見る。
// 使い方：node scripts/look-hp.js hp <画像を置くフォルダ>   先に node scripts/build-hp.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const [, , n, out] = process.argv, f = path.join(__dirname, '..', 'preview/frgm5syfp9', n, 'index.html'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), go = (p, y) => p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
  // 1. 幅ごと：最初の画面と、少し送った所。横はみ出しとエラー
  await Promise.all([[320, 568], [390, 664], [390, 844], [768, 1024], [1280, 720], [1440, 900], [2000, 996]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 900 ? 2 : 1 }), er = []; p.on('pageerror', e => er.push(e.message));
    await p.goto('file://' + f); await p.waitForTimeout(2600);
    for (const [i, k] of [0, .2, .4, .7, 1].entries()) { await go(p, h * k); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${w}x${h}_${i}.png` }); }
    console.log(w + 'x' + h, '横はみ出し', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'エラー', er.length, er[0] || '');
  }));
  // 2. iPhoneのまね：下のバーが縮むと、画面が 664 → 760 に伸びる
  const t = path.join(out, 'iphone.html'); fs.writeFileSync(t, fs.readFileSync(f, 'utf8').replace(/([\d.]+)svh/g, (m, x) => x * 6.64 + 'px').replace(/([\d.]+)lvh/g, (m, x) => x * 7.6 + 'px'));
  const p = await b.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2 }); await p.goto('file://' + path.resolve(t)); await p.waitForTimeout(2600); await p.setViewportSize({ width: 390, height: 760 });
  for (const [i, y] of [60, 240, 360, 430, 620].entries()) { await go(p, y); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/iphone_${i}.png` }); }
  await b.close(); fs.unlinkSync(t);
})();
