/* 講座の中身を、オリジナルに差しかえる道具（手順は SASHIKAE.md）。
   使い方：node scripts/kouza-room/sashikae.mjs 講座 出す所/講座 [--kaku]
   出す所の中身（index.json・番号/unit.json・q.pdf・a.pdf・try.json）がそろっているかを確かめ、紹介の単元・問題数（kouza.js の units）とお試しの数（TRY）を合わせる。
   --kaku を付けた時だけ kouza.js を書きかえる。置き場・データベース・お金の設定には触らない。足りない物が1つでもあれば、書かずに止まる */
import fs from 'node:fs';
const [id, dir, kaku] = process.argv.slice(2), JS = new URL('../../app/ippan/kouza.js', import.meta.url);
if (!id || !dir) { console.log('使い方：node scripts/kouza-room/sashikae.mjs 講座 出す所/講座 [--kaku]'); process.exit(1); }
const { COURSES } = await import(new URL('../../netlify/lib/kouza.mjs', import.meta.url).href);
const ng = [], has = f => fs.existsSync(dir + '/' + f), read = f => { try { return JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8')); } catch (e) { ng.push(f + ' が読めない'); return null; } };
if (!COURSES[id] || !COURSES[id].room) ng.push('売る講座の名前でない：' + id);
const ix = read('index.json') || { units: [] }, words = (ix.words | 0), tr = read('try.json');
if (!ix.units.length) ng.push('単元が無い');
ix.units.forEach((u, i) => {
  if (!u.t || !u.part) ng.push(i + '：単元の名前（t）か分け方（part）が無い');
  const q = read(i + '/unit.json'); if (q && q.length !== u.n) ng.push(u.t + '：一覧は ' + u.n + '問、中身は ' + q.length + '問');
  (q || []).forEach((x, k) => { if (!(x.b || []).length) ng.push(u.t + ' 問' + (k + 1) + '：答えの欄が無い'); for (const y of ['q', 'x', 'a']) if (x[y] && !has(i + '/' + (k + 1) + y + '.webp')) ng.push(u.t + ' 問' + (k + 1) + '：絵 ' + y + ' が無い'); });
  for (const k of ['q', 'a']) if (!has(i + '/' + k + '.pdf')) ng.push(u.t + '：プリント ' + k + '.pdf が無い');
});
if (id === 'kobun' && (!ix.wimg || !ix.video)) ng.push('古典：index.json に wimg（単語の絵）と video（授業動画）が無い。無いと、部屋に絵と動画が出ない');
if (id === 'kobun' && (words !== 300 || !has('words.json'))) ng.push('古典：イラスト古文単語300語（index.json の words と words.json）が無い。入れかえで消さない');
const n = !tr ? 0 : tr.w ? tr.w.length : tr.q ? tr.q.length : 0;
if (tr && !n) ng.push('try.json が見本（s）のまま。本物の問題から [単元, 問] で3問えらぶ');
if (tr && tr.q) tr.q.forEach(([u, q]) => { if (!ix.units[u] || q < 1 || q > ix.units[u].n) ng.push('try.json：無い問題 ' + u + '-' + q); });
if (ng.length) { console.log('NG（書きかえていません）\n - ' + ng.join('\n - ')); process.exit(1); }

const js = fs.readFileSync(JS, 'utf8'), at = js.indexOf("id: '" + id + "'"), st = js.indexOf('units: [', at) + 7;
let z = st, d = 0, q = false; do { const c = js[z++]; if (c === "'" && js[z - 2] !== '\\') q = !q; else if (!q) d += c === '[' ? 1 : c === ']' ? -1 : 0; } while (d);
const G = []; for (const u of ix.units) { let g = G.find(x => x[0] === u.part); if (!g) G.push(g = [u.part, []]); g[1].push([u.t, u.n]); }
const lit = v => Array.isArray(v) ? '[' + v.map(lit).join(', ') + ']' : typeof v === 'number' ? v : "'" + String(v).replace(/<[^>]+>/g, '').replace(/[\\']/g, '\\$&') + "'";
let out = js.slice(0, st) + lit(G) + js.slice(z); const re = new RegExp('(var TRY = \\{[^\\n]*?\\b' + id + ': )\\d+');
if (at < 0 || st < at || !re.test(out)) { console.log('NG kouza.js の ' + id + ' の場所が見つからない'); process.exit(1); }
out = out.replace(re, '$1' + n);
const cnt = L => L.reduce((a, g) => [a[0] + g[1].length, a[1] + g[1].reduce((m, u) => m + u[1], 0)], [0, 0]), old = new Function('return ' + js.slice(st, z))();
console.log('OK ' + COURSES[id].name + '：' + cnt(old).join('単元・') + '問 → ' + cnt(G).join('単元・') + '問、お試し ' + n + (tr.w ? '語' : '問'));
if (kaku === '--kaku') { fs.writeFileSync(JS, out); console.log('kouza.js を書きかえました。続きは SASHIKAE.md の4から'); } else console.log('まだ書いていません（書く時は --kaku）');
