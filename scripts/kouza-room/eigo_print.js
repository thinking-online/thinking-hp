/*
  英語の講座の「印刷して解く」PDF（問題 q.pdf・解答解説 a.pdf）を、画面と同じ unit.json から作る。2026/12/27 作。
  使い方：node eigo_print.js 講座のフォルダ（index.json と 単元/unit.json がある所） 講座の名前
  もとの本のページを切り出すと、あとで直した問題と食い違うので、必ずここで作る。★中身（問題・解説）はこのファイルに書かない
*/
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [dir, name] = process.argv.slice(2), idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json')));
const esc = t => String(t == null ? '' : t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const CSS = `@page{size:A4;margin:14mm 14mm 15mm}*{box-sizing:border-box}body{margin:0;font:10pt/1.65 "Noto Sans CJK JP",sans-serif;color:#1b2430}
h1{font-size:15pt;line-height:1.35;margin:0 0 1mm}.sub{color:#4d5a68;font-size:9pt;margin:0 0 5mm;padding-bottom:3mm;border-bottom:1.5pt solid #1f3a5f}
article{margin:0 0 7mm}h2{font-size:11.5pt;margin:0 0 2mm;color:#1f3a5f;break-after:avoid}h3{font-size:9.5pt;margin:3mm 0 1mm;break-after:avoid}
article.k{break-inside:avoid}article.m{break-before:page}article.m.f{break-before:auto}
.d{display:grid;grid-template-columns:max-content 1fr;gap:.6mm 3mm;font-family:"Noto Serif","Noto Serif CJK JP",serif;margin:0}.d dt{font-weight:700}.d dd{margin:0}
.sc{font-style:italic;font-family:"Noto Serif","Noto Serif CJK JP",serif;margin:0 0 1.5mm}u{text-underline-offset:2px}.nw{white-space:nowrap}
.o{display:grid;grid-template-columns:repeat(5,1fr);gap:.6mm 3mm;margin:1mm 0 0;font-family:"Noto Serif","Noto Serif CJK JP",serif}.o.w{grid-template-columns:1fr 1fr}
.a{display:flex;flex-wrap:wrap;gap:2mm 6mm;margin:2.5mm 0 0}.a span{white-space:nowrap}.a i{display:inline-block;width:14mm;border-bottom:.7pt solid #1b2430}.a i.l{width:120mm}
.r{margin:0 0 1.6mm;break-inside:avoid}.r b.v{color:#a3341f}.n{margin:0 0 .6mm;font-size:9pt;color:#36424f;break-inside:avoid}.ja{font-size:9.2pt;margin:0}p{margin:0}`;
const talk = m => (m.sc ? `<p class="sc">${esc(m.sc)}</p>` : '') + '<dl class="d">' + m.d.map(([a, b]) => {
  let t = esc(b).replace(/\( ([^()]{1,3}) \)|【 X 】/g, x => `<span class="nw">${x.replace(/ /g, '&nbsp;')}</span>`);
  for (const r of m.q) if (r.k === 'U') { const k = (r.n ? `(${r.n})` : '') + esc(r.u); t = t.replace(k, () => (r.n ? `(${r.n})` : '') + `<u>${esc(r.u)}</u>`); }
  return `<dt>${esc(a)}</dt><dd>${t}</dd>`; }).join('') + '</dl>';
const opts = o => { const v = Object.entries(o), w = v.some(x => x[1].length > 13); return `<div class="o${w ? ' w' : ''}">` + v.map(([k, x]) => `<span>${k}. ${esc(x)}</span>`).join('') + '</div>'; };
const ja = t => (Array.isArray(t) ? t : String(t).split(/(?<=[。！？」]) (?=[A-Z] )/)).map(l => `<p class="ja">${esc(l)}</p>`).join('');
const lab = r => r.l ? r.l + '　' : '';
const line = r => r.k === 'G' ? `<h3>${lab(r)}空所に入るものを1つずつ選びなさい（同じ記号は1回だけ）。</h3>${opts(r.o)}<div class="a">${r.b.map(b => `<span>( ${b[0]} ) <i></i></span>`).join('')}</div>`
  : r.k === 'U' ? `<h3>${lab(r)}下線部${r.n ? `(${r.n})` : ''}に意味がいちばん近いものを選びなさい。</h3>${opts(r.o)}<div class="a"><span>答え <i></i></span></div>`
  : `<h3>${lab(r)}【 X 】に入るように並べ替えなさい（${esc(r.n)}）。${r.gv ? `${r.at ? r.at + '番目の語は ' : '与えられた語 '}${esc(r.gv)}` : ''}</h3><p>〔 ${r.g.map(esc).join(' / ')} 〕</p><div class="a"><span>答え <i class="l"></i></span></div>`;
const why = r => r.k === 'G' ? (r.l ? `<h3>${r.l}</h3>` : '') + r.b.map(b => `<div class="r"><b>( ${b[0]} )</b> <b class="v">${b[1]}. ${esc(r.o[b[1]])}</b>　${b[3] ? `<b>${esc(b[3])}</b> ` : ''}${esc(b[2])}</div>`).join('') + '<h3>ほかの選択肢</h3>' + Object.entries(r.w).map(([k, v]) => `<div class="n">${k}. ${esc(r.o[k])}　${esc(v[1])}</div>`).join('')
  : r.k === 'U' ? `<div class="r" style="margin-top:2.5mm">${r.l ? `<b>${r.l}${r.n ? ` (${r.n})` : ''}</b> ` : ''}<b class="v">${r.v}. ${esc(r.o[r.v])}</b>　${r.hd ? `<b>${esc(r.hd)}</b> ` : ''}${esc(r.x)}</div>` + Object.entries(r.w).map(([k, v]) => `<div class="n">${k}. ${esc(r.o[k])}　${esc(v[1])}</div>`).join('')
  : `<div class="r">${r.l ? `<b>${r.l}</b> ` : ''}<b class="v">${esc(r.v)}</b></div>` + r.ex.map(([a, b]) => `<div class="n"><b>${a}</b>　${[].concat(b).map(esc).join('<br>')}</div>`).join('');
const wd = w => !w || !w.length ? '' : '<h3>語句</h3>' + [].concat(w).map(x => `<div class="n">${esc(Array.isArray(x) ? x.join(' ') : x)}</div>`).join('');
/* 長文（m.p がある物）：本文 → 設問、解答は 1問ずつの理由 → 整理 → 訳 */
const mark = t => esc(t).replace(/⟦(.+?)\|(.+?)⟧/g, '<span class="nw">($1)</span><u>$2</u>').replace(/\( ([^()]{1,2}) \)|【 \S+ 】/g, x => `<span class="nw">${x.replace(/ /g, '&nbsp;')}</span>`);
const text = m => { let n = 0; return '<div class="tx">' + m.p.map(p => typeof p === 'string' ? `<div><small>${m.p.length > 1 ? ++n : ''}</small><p>${mark(p)}</p></div>` : `<h4>${esc(p.h || p.j)}</h4>`).join('') + '</div>'; };
const num = r => r.k === 'S' && r.n ? '' : r.n ? (/^\d+$/.test(r.n) && r.kind !== 'word' ? r.n + '.' : `(${r.n})`) : '';
const combos = r => (r.hs ? '<div class="o w">' + Object.entries(r.hs).map(([k, x]) => `<span>${k}　${esc(x)}</span>`).join('') + '</div>' : '') + `<div class="cb"><div><b></b>${r.c.map(x => `<b>${x}</b>`).join('')}</div>${Object.entries(r.o).map(([k, v]) => `<div><b>(${k})</b>${v.map(x => `<span>${x}</span>`).join('')}</div>`).join('')}</div>`;
const nline = (r, i, a) => `<div class="nq">${r.l && (!i || a[i - 1].l !== r.l) ? `<b class="l">${r.l}</b>` : ''}<p><b>${num(r)}</b> ${esc((r.s || r.i).replace('順に押す', '順に書く'))}${r.k === 'T' ? '　<span class="nw">( T ・ F )</span>' : ''}</p>` + (r.k === 'M' ? opts(r.o) : r.k === 'C' ? combos(r) : r.k === 'S' ? `<p>${esc(r.nt || '')}${r.at && !r.sh ? `${r.at}番目の語は ${esc(r.gv)}` : ''}　〔 ${r.g.map(esc).join(' / ')} 〕</p><div class="a"><span>答え <i class="l"></i></span></div>` : r.k === 'W' ? `<div class="a"><span>${esc(r.gv || '答え')} <i class="l"></i></span></div>` : r.k === 'F' ? `<div class="a">${r.b.map((_, j) => `<span>(${j + 1}) <i style="width:24mm"></i></span>`).join('')}</div>` : '') + '</div>';
const nwhy = r => `<div class="r nr">${r.l ? `<b>${r.l}</b> ` : ''}<b>${num(r)}</b> <b class="v">${r.k === 'M' ? `(${r.v}) ${esc(r.o[r.v])}` : r.k === 'C' ? `(${r.v}) ${r.o[r.v].map((x, i) => r.c[i] + x).join(' ')}` : (r.k === 'S' && r.n ? `【${esc(r.n)}】 ` : '') + esc(r.v)}</b>${r.x ? `<br>${esc(r.x)}` : ''}</div>` + Object.entries(r.w || {}).map(([k, v]) => `<div class="n">(${k}) ${esc(r.o[k])}　<b>【${esc(v[0])}】</b>${esc(v[1])}</div>`).join('') + (r.ng ? `<div class="n"><b>迷いやすい組</b>　${esc(r.ng)}</div>` : '') + (r.ex || []).map(([a, b]) => `<div class="n"><b>${a}</b>　${[].concat(b).map(esc).join('<br>')}</div>`).join('');
const tab = (h, a) => a && a.length ? `<h3>${h}</h3>` + a.map(([k, v]) => `<div class="n"><b>${esc(k)}</b>　${esc(v)}</div>`).join('') : '';
const nend = m => tab('人物・数字の整理', m.sr) + tab('本文の流れ', m.fl) + (m.sa ? `<h3>この題で身につけること</h3><p class="n">${esc(m.sa)}</p>` : '') + (m.mt ? `<h3>このドリルのまとめ</h3><p class="n">${esc(m.mt)}</p>` : '') + (m.ja.some(Boolean) ? '<h3>訳</h3>' : '') + m.ja.filter(Boolean).map(l => `<p class="ja">${esc(l)}</p>`).join('') + tab('重要な語句', m.wd) + (m.bg ? `<h3>背景知識</h3><p class="n">${esc(m.bg)}</p>` : '');
const NCSS = `.tx{font-family:"Noto Serif","Noto Serif CJK JP",serif;font-size:10.2pt;line-height:1.7}.tx div{display:grid;grid-template-columns:6mm 1fr;margin:0 0 1.6mm}.tx small{color:#4d5a68;font-size:7.5pt;padding-top:.8mm}.tx h4{margin:3mm 0 1mm 6mm;font-size:10.5pt;break-after:avoid}
.nq{margin:3mm 0 0;break-inside:avoid}.nq .l{display:block;color:#1f3a5f;font-size:9pt}.nq p{font-family:"Noto Serif","Noto Serif CJK JP",serif}.nq .o.w{grid-template-columns:1fr 1fr}.cb{display:grid;grid-template-columns:repeat(3,max-content);gap:.5mm 12mm;margin-top:1.5mm}.cb div{display:grid;grid-template-columns:9mm repeat(5,8mm);text-align:center}.cb div:first-child{grid-column:1/-1}.nr{margin-top:3mm}`;
/* 単語帳（m.v がある物）：問題＝語と例文だけ（意味を書きこむ）、解答＝意味・言い換え・語法・訳 */
const words = (L, k) => '<table class="wt"><tbody>' + L.map(({ m: { v } }) => `<tr><td class="no">${v.n}</td><td class="w">${esc(v.w)}<small>${esc(v.pos)}</small></td>` + (k === 'q' ? `<td class="bl"></td><td class="e">${v.s.map(x => `<p>${esc(x.e)}</p>`).join('')}</td>`
  : `<td class="mn">${v.s.map((x, i) => `<p><b>${v.s.length > 1 ? i + 1 + ' ' : ''}${esc(x.m)}</b><i>${esc(x.y)}</i></p>`).join('')}${v.x ? `<small>${esc(v.x)}</small>` : ''}</td><td class="e">${v.s.map(x => `<p>${esc(x.e)}<span>${esc(x.j)}</span></p>`).join('')}</td>`) + '</tr>').join('') + '</tbody></table>';
const WCSS = `.wt{width:100%;border-collapse:collapse;font-size:8.6pt;line-height:1.45}.wt tr{break-inside:avoid}.wt td{padding:1.5mm 2mm;border-bottom:.5pt solid #c4ccd4;vertical-align:top}.wt .no{width:9mm;color:#4d5a68;font-size:7.5pt;padding-left:0}.wt .w{width:38mm;font-weight:700;font-size:9.6pt}.wt small{display:block;font-weight:400;font-size:7.4pt;color:#4d5a68}.wt .bl{width:52mm}.wt .mn{width:52mm}.wt i{display:block;font-style:normal;color:#a3341f}.wt .e span{display:block;color:#4d5a68;font-size:7.8pt}.wt p+p{margin-top:1mm}`;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); let n = 0;
  for (let u = +(process.env.FROM || 0); u < idx.units.length; u += +(process.env.STEP || 1)) {   // 多い時は FROM=0〜3 STEP=4 で4つ同時に
    const U = idx.units[u], L = JSON.parse(fs.readFileSync(path.join(dir, String(u), 'unit.json')));
    for (const k of 'qa') {
      const body = L[0].m.v ? words(L, k) : L.map((it, i) => { const m = it.m, big = !!m.go || !!(m.p && m.p.length > 2);
        return `<article class="${big ? 'm' + (i ? '' : ' f') : k === 'q' ? 'k' : ''}"><h2>問題 ${i + 1}　${esc(it.t)}${m.go ? `（目安 ${m.min}分・目標 ${m.go}問正解）` : ''}</h2>` + (m.p ? (k === 'q' ? text(m) + m.q.map(nline).join('') : m.q.map(nwhy).join('') + nend(m)) : k === 'q' ? talk(m) + m.q.map(line).join('')
          : m.q.map(why).join('') + (m.fl ? `<h3>話の流れ</h3><p class="n">${esc(m.fl)}</p>` : '') + (m.sa ? `<h3>差がつく所</h3><p class="n">${esc(m.sa)}</p>` : '') + '<h3>訳</h3>' + ja(m.ja) + wd(m.wd)) + '</article>'; }).join('');
      await pg.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8"><style>${CSS}${NCSS}${WCSS}</style><h1>${esc(U.t)}</h1><p class="sub">${esc(name)}　${k === 'q' ? '問題' : L[0].m.v ? '意味と例文の訳' : '解答・解説'}</p>${k === 'q' && U.k ? `<p class="n" style="margin:0 0 5mm;break-inside:auto">${esc(U.k).replace(/&lt;br&gt;/g, '<br>')}</p>` : ''}${body}`);
      await pg.pdf({ path: path.join(dir, String(u), k + '.pdf'), format: 'A4', preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="width:100%;text-align:center;font-size:8px;color:#4d5a68"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' }); n++;
    }
  }
  await b.close(); console.log('PDF', n, '個');
})();
