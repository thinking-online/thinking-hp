#!/usr/bin/env node
// 来年のHPの見本（hp・専門塾3つ）の、間隔・文字・角が決めた段だけでできているかを調べる。段の理由は docs/DESIGN.md「6-2. 来年のHP」。
// 使い方：node scripts/check-hp.js   直す所があれば終了コード1   2026/12/27
const fs = require('fs'), path = require('path');
const S = path.join(__dirname, '..', 'preview', 'frgm5syfp9', '_src');
const SPACE = [0, 1, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 88, 96, 128, 160], FONT = [12, 14, 15.5, 16, 18, 20, 21, 24, 28, 32, 40, 44, 48, 56, 64, 72, 80, 96, 112, 128, 160], RADIUS = [2, 4, 8, 12, 16, 24, 22, 28, 31, 38, 46];
const px = v => [...v.matchAll(/(?<![\w.#])(\d+(?:\.\d+)?)px/g)].map(m => +m[1]);
const outer = v => { let d = 0, o = ''; for (const c of v) { if (c === '(') d++; if (!d) o += c; if (c === ')') d--; } return o; };
let bad = 0;
for (const n of fs.readdirSync(S).filter(n => /^hp(-|$)/.test(n))) {
  const h = fs.readFileSync(path.join(S, n, 'index.html'), 'utf8'), t = (h.match(/<style>[\s\S]*?<\/style>/) || [''])[0] + [...h.matchAll(/ style="([^"]*)"/g)].map(m => m[1]).join(';\n'), e = new Set();
  for (const m of t.matchAll(/(?<![\w-])(?:margin|padding|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left))?:([^;}"]+)/g)) for (const v of px(/calc|max\(|min\(/.test(m[1]) ? outer(m[1]) : m[1])) if (v >= 3 && v <= 170 && !SPACE.includes(v)) e.add('間隔 ' + m[0].trim());
  for (const m of t.matchAll(/(?<![\w-])font(?:-size)?:([^;}"]+)/g)) for (const v of px(m[1])) if (v >= 3 && !FONT.includes(v)) e.add((v < 12 ? '文字が12pxより小さい ' : '文字 ') + m[0].trim());
  for (const m of t.matchAll(/(?<![\w-])border-radius:([^;}"]+)/g)) for (const v of px(m[1])) if (v >= 3 && !RADIUS.includes(v)) e.add('角 ' + m[0].trim());
  console.log(n + '：' + (e.size ? '直す所 ' + e.size : 'OK')); for (const x of e) console.log('  ' + x.slice(0, 110)); bad += e.size;
}
process.exit(bad ? 1 : 0);
