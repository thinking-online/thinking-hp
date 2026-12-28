#!/usr/bin/env node
// 来年のHPの見本を作る：hp（メイン）と 学部の専門塾（hp-waseda-shou・hp-meiji-hou・hp-keio-hou）。直すのは preview/frgm5syfp9/_src/<名前>/index.html と img/。画像を1つのファイルに入れて出す。
// 使い方：node scripts/build-hp.js   2026/12/27
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'preview', 'frgm5syfp9'), T = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' };
// hp-an1・hp-an2＝締めを選ぶための見本。元は hp の中の <!--an1-->〜<!--/an1-->（an0＝今の締め）。決まったら印ごと片づける
for (const n of ['hp', 'hp-an1', 'hp-an2', 'hp-waseda-shou', 'hp-meiji-hou', 'hp-keio-hou']) {
  const an = (n.match(/^hp-an(\d)$/) || [0, '0'])[1], S = path.join(R, '_src', n.replace(/-an\d$/, ''));
  const h = fs.readFileSync(path.join(S, 'index.html'), 'utf8').replace(/<!--an(\d)-->([\s\S]*?)<!--\/an\1-->/g, (m, k, x) => k === an ? x : '').replace(/img\/\d\d\.(webp|png|svg)/g, (f, e) => 'data:' + T[e] + ';base64,' + fs.readFileSync(path.join(S, f)).toString('base64'));
  fs.mkdirSync(path.join(R, n), { recursive: true }); fs.writeFileSync(path.join(R, n, 'index.html'), h); console.log(n + '/index.html', Math.round(h.length / 1024) + 'KB');
}
