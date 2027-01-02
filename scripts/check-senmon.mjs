// 専門塾サイトの点検（docs/hp/SENMON_SEKKEI.md の 2）。使い方：node scripts/check-senmon.mjs
// 学部どうしの同じ文の割合・題名と説明文と見出しの重なり・「大学が運営・監修…」・根拠のいる言葉
import fs from 'fs';
const R = 'preview/frgm5syfp9/', MAX = 35;
const L = fs.readdirSync(R).filter(d => /^hp-(?!an\d$|a$)/.test(d) && fs.existsSync(R + d + '/index.html'));
const read = d => { const s = fs.readFileSync(R + d + '/index.html', 'utf8'), b = s.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '').replace(/<br[^>]*>|<\/?(span|b|em|i|wbr)\b[^>]*>/g, '');
  const T = b.replace(/<head[\s\S]*?<\/head>/, '').replace(/<[^>]+>/g, '\n').split('\n').map(x => x.replace(/\s+/g, '')).filter(x => x.length >= 6), a = T.join(''), G = new Set(); for (let i = 0; i + 8 <= a.length; i++) G.add(a.slice(i, i + 8));
  return { d, G, a, title: (/<title>([^<]*)/.exec(s) || [])[1], desc: (/name="description"[^>]*content="([^"]*)/.exec(s) || [])[1], h1: ((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(b) || [])[1] || '').replace(/<[^>]+>|\s/g, '') }; };
const P = L.map(read), ng = []; if (P.length < 2) { console.log('くらべるサイトがありません'); process.exit(0); }
for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const [x, y] = [P[i], P[j]]; let n = 0; for (const g of x.G) if (y.G.has(g)) n++; const r = Math.round(100 * n / Math.min(x.G.size, y.G.size));
  console.log(`${x.d} と ${y.d}：同じ文 ${r}%`); if (r > MAX) ng.push(`${x.d} と ${y.d}：同じ文が ${r}%（${MAX}% まで）`);
  for (const k of ['title', 'desc', 'h1']) if (x[k] && x[k] === y[k]) ng.push(`${x.d} と ${y.d}：${k} が同じ`); }
for (const x of P) { if (!x.desc) ng.push(x.d + '：説明文（description）が無い'); if (!/運営・監修するものではありません/.test(x.a)) ng.push(x.d + '：「大学が運営・監修するものではありません」が無い');
  const w = x.a.match(/No\.?1|ナンバーワン|日本一|業界初|合格率\d+|必ず合格|絶対合格|合格保証|合格ライン|安全圏/g); if (w) ng.push(x.d + '：根拠か言い直しがいる言葉 ' + [...new Set(w)].join('・')); }
if (ng.length) { console.log('NG ' + ng.length + 'つ\n' + ng.map(x => '  ' + x).join('\n')); process.exit(1); } console.log('専門塾サイト：OK');
