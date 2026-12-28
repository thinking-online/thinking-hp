#!/usr/bin/env node
// 来年のHPの見本を作る：hp（メイン）と 学部の専門塾（hp-waseda-shou・hp-meiji-hou・hp-keio-hou）。直すのは preview/frgm5syfp9/_src/<名前>/index.html と img/。
// 画像は埋めこまない（スマホで開くのが遅くなるため。塾長 2026/12/28）。使う画像だけを <名前>/img/ に、中身から作った名前で出す（中身が変われば名前も変わるので、古い絵が残らない）。
// 近づいてから読む：<img loading="lazy"> ＋ 下の NEAR（動かし始めたら、画面6つ分手前で先に読む。着いた時に空白にしない）。
// 使い方：node scripts/build-hp.js   2026/12/27（12/28 画像を分けた）
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..', 'preview', 'frgm5syfp9');
const NEAR = '<script>(function(){if(!("IntersectionObserver" in window))return;var o=new IntersectionObserver(function(L){L.forEach(function(e){if(e.isIntersecting){o.unobserve(e.target);[].forEach.call(e.target.querySelectorAll("img[loading=lazy]"),function(i){i.loading="eager"})}})},{rootMargin:"600% 0px"});addEventListener("scroll",function(){[].forEach.call(document.querySelectorAll("section"),function(s){o.observe(s)})},{once:true,passive:true})})()</script>';
for (const n of ['hp', 'hp-waseda-shou', 'hp-meiji-hou', 'hp-keio-hou']) {
  const S = path.join(R, '_src', n), D = path.join(R, n), done = {}; let kb = 0;
  fs.rmSync(path.join(D, 'img'), { recursive: true, force: true }); fs.mkdirSync(path.join(D, 'img'), { recursive: true });
  const h = fs.readFileSync(path.join(S, 'index.html'), 'utf8').replace(/img\/(\d\d)\.(webp|png|svg)/g, (f, k, e) => {
    if (!done[f]) { const b = fs.readFileSync(path.join(S, f)); done[f] = 'img/' + k + '.' + crypto.createHash('md5').update(b).digest('hex').slice(0, 8) + '.' + e; fs.writeFileSync(path.join(D, done[f]), b); kb += b.length / 1024; }
    return done[f];
  }).replace('</body>', NEAR + '</body>');
  fs.writeFileSync(path.join(D, 'index.html'), h); console.log(n + '：ページ ' + Math.round(h.length / 1024) + 'KB・画像 ' + Object.keys(done).length + '枚 ' + Math.round(kb) + 'KB（近づいた物だけ読む）');
}
