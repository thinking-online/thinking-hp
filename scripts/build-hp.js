#!/usr/bin/env node
// 来年のHPの見本を作る：hp（メイン）と 学部の専門塾（hp-waseda-shou・hp-meiji-hou・hp-keio-hou）。直すのは preview/frgm5syfp9/_src/<名前>/index.html と img/。画像を1つのファイルに入れて出す。
// 使い方：node scripts/build-hp.js   2026/12/27
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'preview', 'frgm5syfp9'), T = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' };
for (const n of ['hp', 'hp-a', 'hp-b', 'hp-c', 'hp-waseda-shou', 'hp-meiji-hou', 'hp-keio-hou']) {
  const S = path.join(R, '_src', n);
  const h = fs.readFileSync(path.join(S, 'index.html'), 'utf8').replace(/img\/\d\d\.(webp|png|svg)/g, (f, e) => 'data:' + T[e] + ';base64,' + fs.readFileSync(path.join(S, f)).toString('base64'));
  fs.mkdirSync(path.join(R, n), { recursive: true }); fs.writeFileSync(path.join(R, n, 'index.html'), h); console.log(n + '/index.html', Math.round(h.length / 1024) + 'KB');
}
