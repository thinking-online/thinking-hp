process.chdir(__dirname);
const fs = require('fs'), { FONT, info, kiku, esc, b64 } = require('./cov_mod.js'), { chromium } = require('playwright');
const ID = process.argv[2] || 'wsho', UN = { '早稲田大学': 'waseda', '慶應義塾大学': 'keio', '明治大学': 'meiji', '青山学院大学': 'aoyama', '立教大学': 'rikkyo', '中央大学': 'chuo', '法政大学': 'hosei', '関西大学': 'kansai', '関西学院大学': 'kwansei', '同志社大学': 'doshisha', '立命館大学': 'ritsumeikan' }[info(ID, 0).s.uni], C = { waseda: '#7a1029', keio: '#10295c', meiji: '#3b2468', aoyama: '#0b4f3c', rikkyo: '#46176b', chuo: '#8e1428', hosei: '#a8430a', kansai: '#470d4d', kwansei: '#0e3a70', doshisha: '#501a49', ritsumeikan: '#7c0a1f' }[UN], NV = info(ID, 0).s.vols.length, ART = { wsho: 'wsho', mhou: 'mhou', kdai: 'kdai' }[ID] || (UN === 'meiji' && NV === 8 ? 'mhou' : UN + NV);
/* 題の折り方：決めた物が先。無ければ、空白・「・」・「の」で折る */
const TL = { kbun: { 2: ['内容説明'], 3: ['英作文'], 4: ['本番形式', '長文演習A'], 5: ['本番形式', '長文演習B'], 6: ['語彙・構文', '空所補充'] }, ksho: { 1: ['長文A', '経済・経営・社会'], 2: ['長文B', '歴史・科学・文化'], 4: ['中文の空所・', '短文'], 5: ['語形変化・', '名詞化'] },
  mseikei: { 1: ['大問I・II', '長文読解'], 2: ['語形変化・', '日本語説明'], 3: ['和文英訳型', '語句整序'], 4: ['大問III', '会話文・空所補充'] }, msho: { 3: ['大問III・IV', '長文読解'] }, mbun: { 1: ['大問I', '多義語・共通語'], 2: ['大問II', '活用形・派生語'], 3: ['大問III・IV', '長文読解'], 4: ['大問V', '会話文・空所補充'] },
  mkeiei: { 1: ['長文読解'], 2: ['和文英訳', '空所補充'], 3: ['グラフ・図表', '会話文'], 4: ['掲示・Eメール', '会話文'], 5: ['会話文', '発話選択'], 6: ['単語帳'] }, mjoho: { 1: ['長文読解', '内容把握'], 2: ['長文の', '語句空所補充'], 3: ['語形変化'], 4: ['会話文の', '文挿入'] },
  rbun: { 1: ['大問I・II', '長文読解'], 2: ['英文和訳'], 3: ['大問III', '誤り指摘'], 4: ['大問IV', '会話文'], 5: ['大問V', '1語補充'] }, cbun: { 1: ['大問I', '対話文'], 2: ['大問II', '1語補充・整序'], 3: ['大問III', '誤り指摘'], 4: ['大問IV', '長文読解'] },
  chou: { 1: ['大問I', '英文和訳'], 2: ['大問II', '和文英訳'], 3: ['大問III', '共通語補充'], 4: ['大問IV・V', '整序・空所補充'], 5: ['大問VI', '誤り指摘'], 6: ['大問VII・VIII', '長文読解'] }, hteitei: { 1: ['長文読解', '内容一致'], 2: ['長文の', '空所補充・語彙'], 3: ['長文の', '語句整序'], 4: ['会話文・文法・', '段落構成'] },
  kgaku: { 3: ['文法・語法・', '語彙'], 4: ['整序・', '部分英作文'], 5: ['会話文の', '空所補充'] }, dshi: { 1: ['長文読解', '内容一致'], 2: ['語彙', '同義語・慣用表現'], 3: ['空所補充・', '語群整序'], 4: ['英文和訳・', '和文英訳'], 5: ['会話文の', '空所補充'] } }[ID] || {};
const lines = c => { if (TL[c.v]) return TL[c.v]; if (c.t === 's') return ['戦略編']; if (c.t === 't') return ['単語帳']; const n = c.name.replace(/（.*?）/g, ''); if (n.length <= 7) return [n]; return / /.test(n) ? n.split(' ') : /・/.test(n) ? n.split(/(?<=・)/) : n.split(/(?<=の)/); };
const LOGO = (f, r) => `<svg class="lg" viewBox="0 -2 667.5 104"><g fill="${f}"><path d="M0 0H59L48 20H47V100H24V20H0Z"/><path d="M58 0H76L65 20H47Z" fill="${r}"/><path d="M0 0H23V39H61V0H84V100H61V59H23V100H0Z" transform="translate(83 0)"/><path d="M0 0H23V100H0Z" transform="translate(184 0)"/><path d="M0 0H21L64 61V0H86V100H65L22 39V100H0Z" transform="translate(224 0)"/><path d="M0 0H23V43L58 0H85L46 46L87 100H59L31 62L23 71V100H0Z" transform="translate(327 0)"/><path d="M0 0H23V100H0Z" transform="translate(426 0)"/><path d="M0 0H21L64 61V0H86V100H65L22 39V100H0Z" transform="translate(466 0)"/><path d="M98.479 28.9A51.5 51.5 0 1 0 102.451 42.5H51.5V57.5H81.579A31 31 0 1 1 74.21 28.9Z" transform="translate(564 0)"/><circle cx="615.5" cy="50" r="13.5" fill="${r}"/></g></svg>`;
const page = (v, m) => {
  const c = info(ID, v), k = kiku(c), s = m === 's', ink = s ? (v * 9 / (NV - 1) <= 5.3 ? '#fff' : '#2a1720') : '#20222a', num = s ? ink : C, L = lines(c), fz = Math.min(35, 92 / Math.max(...L.map(x => [...x].length)) / .3528 / 1.03), N = c.s.vols.length;
  return `<div class="pg ${m}" style="--k:${ink};--n:${num}"><img src="data:image/jpeg;base64,${b64('best/' + ART + '-' + m + v + '.jpg')}">
<div class="uni"${(c.s.uni + c.dep).length > 13 ? ' style="font-size:15pt"' : ''}>${c.s.uni === '関西大学' ? '関西大学 全学日程' : c.s.id === 'rits' ? '立命館大学 全日程' : c.s.uni + ' ' + c.dep}</div><div class="en">英語 学部別問題集</div><div class="no"><small>Vol.</small><b${v === 1 ? ' style="left:0"' : ''}>${v}</b></div><div class="tb"><div class="ti" style="font-size:${fz}pt;line-height:${fz * .4}mm">${L.map(esc).join('<br>')}</div>
<div class="kk"${(k && !k.length) || !c.h.q ? ' style="display:none"' : ''}><span>効く大問</span><b>${k ? k.join('・') : 'すべて'}</b></div></div>${m === 'a' ? '<div class="an">解答・解説</div>' : ''}
<div class="bd">${s ? '' : '<div class="nm"><div>名前</div><div>使い始めた日<em>月　　　日</em></div></div>'}<div class="ft">${LOGO(s ? '#fff' : '#20222a', s ? '#fff' : '#d3122f')}<span>志望校へ、直行。</span><i>大学が運営・監修するものではありません</i><b>Vol.${v}<small>全${N}巻</small></b></div></div></div>`;
};
const CSS = `*{box-sizing:border-box;margin:0;padding:0}@page{size:210mm 297mm;margin:0}html{-webkit-print-color-adjust:exact}body{font-family:U}i,em{font-style:normal}@media screen{.pg{margin-bottom:12mm}}
.pg{position:relative;width:210mm;height:297mm;background:#fff;overflow:hidden;break-after:page}.pg>*{position:absolute}img{left:0;top:0;width:210mm;height:271mm}
.uni{left:20mm;top:19mm;font:900 20pt/8mm Z;color:var(--k);letter-spacing:.04em;white-space:nowrap}.en{left:20mm;top:28.5mm;font:700 10pt/5mm Z;color:var(--k);letter-spacing:.08em}
.no{left:20mm;top:41mm;height:46mm;color:var(--n);white-space:nowrap}.no small{position:absolute;left:0;top:0;font:600 20pt/8mm S}.no b{position:absolute;left:-2.4mm;top:9.5mm;font:800 138pt/37mm I;letter-spacing:-.05em}
.tb{left:20mm;top:95mm}.ti{font-family:Z;font-weight:900;color:var(--k);white-space:nowrap;letter-spacing:.02em}.kk{margin-top:2.2mm;height:8mm;display:flex;gap:3mm;align-items:baseline;color:var(--k);font-size:10pt;white-space:nowrap}.kk b{font:700 15.5pt S,Z;color:var(--n)}
.an{right:20mm;top:18mm;width:60mm;height:16mm;background:${C};color:#fff;font:900 23pt/16mm Z;text-align:center;letter-spacing:.08em}
.bd{left:0;top:271mm;width:210mm;height:26mm;background:${C};color:#fff}.p .bd,.a .bd{background:#fff;color:#20222a;border-top:.9mm solid ${C}}
.ft{position:absolute;left:20mm;right:20mm;top:8.5mm;height:9mm;display:flex;align-items:center;white-space:nowrap}.lg{height:7mm;width:44.9mm}.ft span{font:900 11pt/9mm Z;margin-left:7mm;letter-spacing:.06em}.ft i{margin-left:auto;font-size:8pt;opacity:.92}.ft b{font:800 16pt/9mm I;margin-left:7mm}.ft b small{font:700 8.5pt/9mm Z;margin-left:2mm}
.p .ft,.a .ft{top:15.4mm;height:6mm}.p .lg,.a .lg{height:4.6mm;width:29.5mm}.p .ft span,.a .ft span{font-size:9pt;margin-left:5mm}.p .ft b,.a .ft b{font-size:12pt;color:${C}}
.nm{position:absolute;left:20mm;right:20mm;top:2mm;display:grid;grid-template-columns:108mm 54mm;gap:8mm}.nm div{height:11mm;border-bottom:.5pt solid #20222a;font-size:7.5pt;line-height:4mm;position:relative}.nm em{position:absolute;right:1mm;bottom:1mm;font-size:9pt}`;
(async () => {
  const b = await chromium.launch(), V = [...Array(NV).keys()];
  await Promise.all(['s', 'p', 'a'].map(async m => {
    const pg = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.6 });
    await pg.setContent(`<html lang=ja><meta charset=utf-8><style>${FONT}${CSS}</style>` + V.map(v => page(v, m)).join(''));
    await pg.evaluate(() => document.fonts.ready);
    const e = await pg.$$('.pg');
    for (const v of V) await e[v].screenshot({ path: `best/${ID}-c${m}${v}.png` });
    console.log(ID, m, await pg.$$eval('.uni,.ti', a => a.filter(e => e.getBoundingClientRect().right > e.closest('.pg').getBoundingClientRect().left + 460).map(e => e.textContent)));
    await pg.pdf({ path: `best/${ID}-${m}.pdf`, preferCSSPageSize: true, printBackground: true });
  }));
  await b.close();
})();
