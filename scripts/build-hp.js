#!/usr/bin/env node
// 来年のHPの見本（preview/frgm5syfp9/hp/）を作る。直すのは _src/hp/index.html と _src/hp/img/。画像を1つのファイルに入れて出す。
// 使い方：node scripts/build-hp.js   2026/12/27
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'preview', 'frgm5syfp9'), S = path.join(R, '_src', 'hp'), T = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' };
const h = fs.readFileSync(path.join(S, 'index.html'), 'utf8').replace(/img\/\d\d\.(webp|png|svg)/g, (f, e) => 'data:' + T[e] + ';base64,' + fs.readFileSync(path.join(S, f)).toString('base64'));
fs.mkdirSync(path.join(R, 'hp'), { recursive: true }); fs.writeFileSync(path.join(R, 'hp', 'index.html'), h); console.log('hp/index.html', Math.round(h.length / 1024) + 'KB');
