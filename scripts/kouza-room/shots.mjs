/*
  講座の紹介ページに入れる「実際の画面」を撮る道具。2026/12/22
  部屋（kouza-room.js）の本物の画面に、このファイルの見本問題を入れて撮る。
  ★ 有料の問題・解説は、公開のページに載せない。見本問題は紹介ページのために新しく書いた物だけ。
  使い方：node scripts/kouza-room/shots.mjs KaTeXのdist の場所 仮の置き場 [講座 …]
    → 仮の置き場に 講座-play.webp・-ans・-home・-unit。中身を目で見てから app/ippan/kouza/shots/ に写す
  古文単語のカード・一覧の画面（kobun-card・kobun-list）は、塾オリジナルの本物の単語なので、スタッフ用リンクから撮った物（この道具では作らない）。
*/
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..'), [KX, OUT, ...ONLY] = process.argv.slice(2);
const katex = createRequire(import.meta.url)(path.resolve(KX, 'katex.min.js'));

/* グラフ（放物線など）：f の線と、点を描く */
function graph(f, [x0, x1, y0, y1], pts, dom) {
  const W = 230, H = 170, X = x => (x - x0) / (x1 - x0) * W, Y = y => H - (y - y0) / (y1 - y0) * H, line = (a, b) => { let d = ''; for (let i = 0; i <= 60; i++) { const x = a + (b - a) * i / 60; d += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(f(x)).toFixed(1); } return d; };
  return `<svg class="g" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none"><path d="M0 ${Y(0)}H${W}M${X(0)} 0V${H}" stroke="#333" stroke-width="1.2"/><path d="${line(x0, x1)}" stroke="#9aa3b5" stroke-width="1.6" stroke-dasharray="${dom ? '4 4' : '0'}"/>${dom ? `<path d="${line(...dom)}" stroke="#2b50c8" stroke-width="2.6"/>` : ''}` +
    pts.map(([x, t, dx, dy]) => `<circle cx="${X(x)}" cy="${Y(f(x))}" r="4" fill="#d23c3c"/><text x="${X(x) + dx}" y="${Y(f(x)) + dy}" font-size="13" font-weight="700" fill="#d23c3c">${t}</text>`).join('') + '</svg>';
}
const N = v => ({ v, n: 1 }), C = (v, c) => ({ v: String(v), c });
/* 見本問題：ts … 単元の画面に並べるテーマ・u … 何番目の単元に入れるか・t … テーマ・q 問題・x 解説・b 答え。[[…]] は空欄の枠、$…$ は数式 */
const DEMO = {
  sugaku1a: { ts: ['グラフと頂点', '最大・最小', '二次不等式', '文章題'], u: 2, t: '最大・最小', b: [N('7'), N('3')], q: '関数 $y=x^2-4x+7$ について、$0\\leqq x\\leqq 3$ のときの最大値は [[ア]]、最小値は [[イ]] である。',
    x: '<b>まず平方完成</b>して、軸の位置を確かめよう。$$y=(x-2)^2+3$$軸は $x=2$ で、$0\\leqq x\\leqq 3$ の中にある。' + graph(x => x * x - 4 * x + 7, [-.8, 4.4, -1, 9], [[0, '最大 7', 8, 4], [2, '最小 3', -20, 20]], [0, 3]) + '<b>軸から遠い端</b>で最大になるので、$x=0$ のとき最大値 $7$、$x=2$ のとき最小値 $3$。' },
  sugaku2bc: { ts: ['導関数', '極大・極小', '接線', '方程式への応用'], u: 6, t: '極大・極小', b: [N('3'), N('-1')], q: '関数 $f(x)=x^3-3x+1$ の極大値は [[ア]]、極小値は [[イ]] である。',
    x: '<b>微分して、0になる所</b>を探そう。$$f\'(x)=3x^2-3=3(x+1)(x-1)$$$x=-1$ で増加から減少、$x=1$ で減少から増加に変わる。' + graph(x => x ** 3 - 3 * x + 1, [-2.4, 2.4, -3, 5], [[-1, '極大 3', -18, -10], [1, '極小 −1', -18, 20]]) + '$f(-1)=3$ が極大値、$f(1)=-1$ が極小値。' },
  sugaku3: { ts: ['置換積分', '部分積分', '面積', '体積'], u: 2, t: '部分積分', b: [N('1')], q: '定積分 $\\displaystyle\\int_0^1 xe^x\\,dx$ の値は [[ア]] である。',
    x: '$x$ と $e^x$ の<b>かけ算の積分</b>なので、部分積分を使う。微分して簡単になる $x$ を残そう。$$\\int_0^1 xe^x\\,dx=\\Bigl[xe^x\\Bigr]_0^1-\\int_0^1 e^x\\,dx$$$$=e-\\Bigl[e^x\\Bigr]_0^1=e-(e-1)=1$$<b>ポイント</b>：「微分すると消える方」を、微分する側に選ぶ。' },
  butsurik: { ts: ['力の図示', '運動方程式'], u: 2, t: '運動方程式', b: [C(2, 4)], q: 'なめらかな水平面上の質量 $2.0\\,\\mathrm{kg}$ の物体に、右向きに $10\\,\\mathrm{N}$、左向きに $4.0\\,\\mathrm{N}$ の力を加えた。加速度の大きさは [[ア]] $\\mathrm{m/s^2}$ である。<p>① 2.0　② 3.0　③ 5.0　④ 7.0</p>',
    x: '<b>物体にはたらく力を、まず図にかこう。</b><svg class="g" width="260" height="92" viewBox="0 0 260 92" fill="none"><path d="M10 78H250" stroke="#333" stroke-width="1.4"/><rect x="100" y="40" width="56" height="38" rx="3" fill="#e9edf7" stroke="#333"/><text x="128" y="64" font-size="12" text-anchor="middle" fill="#333">2.0 kg</text><path d="M156 59H232M224 53l8 6-8 6" stroke="#d23c3c" stroke-width="2.4"/><text x="196" y="48" font-size="13" font-weight="700" text-anchor="middle" fill="#d23c3c">10 N</text><path d="M100 59H64M72 53l-8 6 8 6" stroke="#2b50c8" stroke-width="2.4"/><text x="78" y="48" font-size="13" font-weight="700" text-anchor="middle" fill="#2b50c8">4.0 N</text></svg>右向きを正として、運動方程式 $ma=F$ を立てる。$$2.0\\times a=10-4.0$$$$a=3.0\\ \\mathrm{m/s^2}$$' },
  kagakuk: { ts: ['モル質量', '物質量', '化学反応式', '濃度'], u: 1, t: '物質量', b: [C(3, 4)], q: '水 $\\mathrm{H_2O}$ $36\\,\\mathrm{g}$ の物質量は [[ア]] $\\mathrm{mol}$ である。ただし、$\\mathrm{H}=1.0$、$\\mathrm{O}=16$ とする。<p>① 0.50　② 1.0　③ 2.0　④ 4.0</p>',
    x: '<b>まず、モル質量</b>を求めよう。$$1.0\\times2+16=18\\ \\mathrm{g/mol}$$物質量は、質量をモル質量でわれば出る。$$\\frac{36\\ \\mathrm{g}}{18\\ \\mathrm{g/mol}}=2.0\\ \\mathrm{mol}$$<b>ポイント</b>：単位を書きながら計算すると、かけるか、わるかで迷わない。' },
  seibutsuk: { ts: ['DNAの構造', '塩基の割合'], u: 2, t: '塩基の割合', b: [N('20')], q: 'ある2本鎖DNAで、アデニン（A）の割合が全塩基の $30\\%$ であった。グアニン（G）の割合は [[ア]] $\\%$ である。',
    x: '<b>AとT、GとCは、必ず対になる。</b>だから、割合も同じ。<table><tr><th>A</th><th>T</th><th>G</th><th>C</th></tr><tr><td>30%</td><td>30%</td><td class="r">20%</td><td class="r">20%</td></tr></table>AとTを合わせて $60\\%$ なので、残りの $40\\%$ をGとCで半分ずつ。$$(100-30\\times2)\\div2=20\\%$$' },
  chigakuk: { ts: ['P波とS波', '震源までの距離'], u: 2, t: '震源までの距離', b: [C(3, 4)], q: 'P波の速さが $6.0\\,\\mathrm{km/s}$、S波の速さが $3.0\\,\\mathrm{km/s}$ の地域で、初期微動継続時間が10秒であった。震源までの距離は [[ア]] $\\mathrm{km}$ である。<p>① 20　② 30　③ 60　④ 90</p>',
    x: '初期微動継続時間は、<b>P波とS波が届く時間の差</b>。震源までの距離を $d$ とすると、$$\\frac{d}{3.0}-\\frac{d}{6.0}=10$$$$\\frac{d}{6.0}=10\\qquad d=60\\ \\mathrm{km}$$<b>ポイント</b>：公式を忘れても、「おそい方の時間 − 速い方の時間」で式が立つ。' },
  butsuri: { ts: ['角速度', '等速円運動'], u: 6, t: '等速円運動', b: [C(3, 4), C(4, 4)], q: '半径 $0.50\\,\\mathrm{m}$ の円周上を、角速度 $4.0\\,\\mathrm{rad/s}$ で等速円運動する物体がある。<p>(1) 速さは [[ア]] $\\mathrm{m/s}$ である。<br>① 0.13　② 1.0　③ 2.0　④ 8.0</p><p>(2) 加速度の大きさは [[イ]] $\\mathrm{m/s^2}$ である。<br>① 1.0　② 2.0　③ 4.0　④ 8.0</p>',
    x: '<b>(1) 速さは、半径×角速度</b>$$v=r\\omega=0.50\\times4.0=2.0\\ \\mathrm{m/s}$$<b>(2) 加速度は、いつも円の中心を向く</b><svg class="g" width="190" height="140" viewBox="0 0 190 140" fill="none"><circle cx="86" cy="72" r="56" stroke="#9aa3b5" stroke-width="1.6"/><circle cx="86" cy="72" r="2.5" fill="#333"/><circle cx="142" cy="72" r="6" fill="#333"/><path d="M142 66V22M136 30l6-8 6 8" stroke="#2b50c8" stroke-width="2.4"/><text x="154" y="32" font-size="14" font-weight="700" fill="#2b50c8">v</text><path d="M134 72H102M110 66l-8 6 8 6" stroke="#d23c3c" stroke-width="2.4"/><text x="112" y="60" font-size="14" font-weight="700" fill="#d23c3c">a</text></svg>$$a=r\\omega^2=0.50\\times4.0^2=8.0\\ \\mathrm{m/s^2}$$' },
  kagaku: { ts: ['気体の性質', 'ボイルの法則'], u: 5, t: 'ボイルの法則', b: [C(2, 4)], q: '温度を一定に保ち、$1.0\\times10^5\\,\\mathrm{Pa}$ で $3.0\\,\\mathrm{L}$ の気体を $2.0\\times10^5\\,\\mathrm{Pa}$ にすると、体積は [[ア]] $\\mathrm{L}$ になる。<p>① 1.0　② 1.5　③ 3.0　④ 6.0</p>',
    x: '<b>変わらない物は何か</b>を、先に確かめよう。温度と物質量が一定なので、$PV$ も一定（ボイルの法則）。$$P_1V_1=P_2V_2$$$$1.0\\times10^5\\times3.0=2.0\\times10^5\\times V$$$$V=1.5\\ \\mathrm{L}$$<b>確かめ</b>：圧力が2倍だから、体積は半分。計算の前に見当がつく。' },
  seibutsu: { ts: ['転写', '翻訳', '遺伝子の発現の調節'], u: 8, t: '翻訳', b: [N('100')], q: 'あるmRNAで、アミノ酸を指定する部分に300個の塩基が並んでいた。この部分が指定するアミノ酸は [[ア]] 個である。',
    x: '<b>mRNAの塩基は、3つで1組</b>（コドン）。1つのコドンが、1つのアミノ酸を指定する。<svg class="g" width="264" height="92" viewBox="0 0 264 92" fill="none" font-size="14" font-weight="700" text-anchor="middle">' + ['AUG', 'GCU', 'AAA'].map((c, i) => `<rect x="${6 + i * 86}" y="8" width="80" height="30" rx="5" fill="#e9edf7" stroke="#2b50c8"/><text x="${46 + i * 86}" y="28" fill="#2b50c8">${c}</text><path d="M${46 + i * 86} 42v12" stroke="#333" stroke-width="1.6"/><circle cx="${46 + i * 86}" cy="70" r="14" fill="#fbe6e6" stroke="#d23c3c"/><text x="${46 + i * 86}" y="75" fill="#d23c3c">${i + 1}</text>`).join('') + '</svg>$$300\\div3=100$$よって、指定するアミノ酸は100個。' },
  kobun: { ts: ['動詞の活用', '「ぬ」の識別', '助動詞の意味', '敬語'], u: 0, t: '「ぬ」の識別', b: [C(2, 4)], q: '次の下線部の助動詞の意味は [[ア]] である。<p class="ko">春来て、花咲き<u>ぬ</u>。</p><p>① 打消　② 完了　③ 推量　④ 過去</p>',
    x: '「ぬ」を見たら、<b>すぐ上の語の形</b>を確かめよう。<table><tr><th>上の語</th><th>「ぬ」の意味</th></tr><tr><td>未然形</td><td>打消「ず」の連体形</td></tr><tr><td class="r">連用形</td><td class="r">完了「ぬ」の終止形</td></tr></table>「咲き」は、四段活用「咲く」の<b>連用形</b>。文もここで終わっているので、<b>完了</b>とわかる。<p>訳：春が来て、花が咲いた。</p>' },
  // 社会（文字の問題）：s … {誤→正} の文・e 解説・p ここを覚える
  nihonshi: { ts: ['都の移り変わり', '政治の改革'], u: 5, t: '都の移り変わり', b: [C(2, 2)], s: '794年に桓武天皇が都を移した平安京は、いまの{奈良市→京都市}にあった。', e: '奈良市にあったのは、710年に都となった平城京。桓武天皇は、784年にいったん長岡京へ移り、そのあと平安京に都を定めた。', p: '710年 平城京（奈良市）→ 794年 平安京（京都市）' },
  sekaishi: { ts: ['航路の開拓', 'アメリカ大陸'], u: 19, t: '航路の開拓', b: [C(2, 2)], s: '1492年、スペインの援助を受けて大西洋を横断し、カリブ海の島に着いたのは{マゼラン→コロンブス}である。', e: 'マゼランは、1519年に西まわりの航海に出発した人物。本人はフィリピンで亡くなったが、残った船が、はじめて世界一周をなしとげた。', p: 'コロンブス＝1492年・カリブ海、マゼラン隊＝世界一周' },
  chiri: { ts: ['経度と時差', '緯度と季節'], u: 0, t: '経度と時差', b: [C(2, 2)], s: '日本の標準時は、{東経140度→東経135度}の経線を基準に決められている。', e: '経度15度で1時間の差ができるので、135÷15＝9。日本は、本初子午線の標準時より9時間早い。', p: '経度15度＝1時間、東経135度＝＋9時間' },
  seikei: { ts: ['選挙権と被選挙権', '選挙のしくみ'], u: 11, t: '選挙権と被選挙権', b: [C(2, 2)], s: '衆議院議員の選挙に立候補できるのは、満{20歳→25歳}以上の日本国民である。', e: '投票できる年齢（選挙権）は満18歳以上。立候補できる年齢は、衆議院が満25歳以上、参議院と都道府県知事が満30歳以上。', p: '選挙権 18歳／被選挙権 25歳（衆議院）・30歳（参議院・知事）' },
  rinri: { ts: ['近代の哲学', '考えることと存在'], u: 13, t: '近代の哲学', b: [C(2, 2)], s: '「われ思う、ゆえにわれあり」という言葉で知られる哲学者は、{カント→デカルト}である。', e: 'デカルトは、すべてを疑っても、疑っている自分の存在だけは確かだと考えた。カントは、18世紀のドイツの哲学者で、『純粋理性批判』を書いた。', p: 'デカルト＝方法的懐疑・合理論、カント＝批判哲学' },
  // 中学生（文字の問題＋図・ポイント）：fg … 図、k … はじめに読むポイント
  chugaku: { id: 'chu2', ts: ['角の大きさ'], u: 26, lv: '標準', k: '図形の角は、「等しい角」と「180°」をさがします。<br>・三角形の3つの角をたすと180°<br>・二等辺三角形の2つの底角は等しい<br>・まっすぐな線の角は180°', t: '三角形の角', b: [{ v: '70', n: 1, k: '答え', un: '度' }], s: '図の三角形は、AB＝ACの二等辺三角形です。角Bの大きさを求めなさい。',
    fg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 180" font-family="sans-serif" font-size="15" fill="#111a2b"><path d="M150 26L100 163H200Z" fill="none" stroke="#111a2b" stroke-width="2"/><path d="M112 112l12 5M188 112l-12 5" stroke="#111a2b" stroke-width="2"/><path d="M143 45A20 20 0 0 0 157 45" fill="none" stroke="#c43a2b" stroke-width="2"/><text x="145" y="17">A</text><text x="82" y="172">B</text><text x="207" y="172">C</text><text x="137" y="80" font-size="14" fill="#c43a2b">40°</text></svg>',
    e: 'AB＝ACなので、角Bと角Cは同じ大きさ。3つの角をたすと180°だから、角Bと角Cを合わせて 180−40＝140（度）。その半分なので、140÷2＝70（度）。', p: '底角＝（180°−頂角）÷2' },
  // 古典の2枚目（漢文の句法）。id … 部屋の講座の名前
  'kobun-kanbun': { id: 'kobun', ts: ['部分否定', '二重否定', '不可能・禁止'], u: 9, t: '二重否定', b: [C(2, 4)], q: '次の漢文の意味は [[ア]] である。<p class="ko">不可不知。</p><p>① 知ることができない<br>② 知らなければならない<br>③ 知ってはいけない<br>④ 知らなくてもよい</p>',
    x: '「不」が2つあるので、<b>二重否定</b>。下から順に読もう。<table><tr><th>形</th><th>不可不〜</th></tr><tr><td>読み</td><td class="r">〜ざるべからず</td></tr><tr><td>意味</td><td class="r">〜しなければならない</td></tr></table><b>書き下し文</b>：知らざるべからず。<p>「知らない」ことが「できない」＝知らなければならない、と考える。</p>' }
};
const tex = t => t.replace(/\$\$(.+?)\$\$/g, (_, m) => katex.renderToString(m, { displayMode: true })).replace(/\$(.+?)\$/g, (_, m) => katex.renderToString(m)).replace(/\[\[(.)\]\]/g, '<i class="box">$1</i>');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/kx/') ? path.resolve(KX, u.slice(4)) : ROOT + u; if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f += '/index.html'; if (!fs.existsSync(f)) { r.statusCode = 404; return r.end('{}'); } r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Content-Type', T[f.split('.').pop()] || 'application/octet-stream'); r.end(fs.readFileSync(f)); }).listen(0);
const B = 'http://localhost:' + srv.address().port, br = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {}), cx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
async function paper(p, t) {   // 本物の解説の紙と同じ組み方（幅340・明朝15px）
  await p.setContent(`<base href="${B}/kx/"><link rel="stylesheet" href="katex.min.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@400;700&family=Noto+Sans+JP:wght@400;700&display=block"><style>body{margin:0}#p{width:340px;font:15px/1.8 "Noto Serif JP",serif;color:#1b1b1b;padding:1px 0}p{margin:8px 0 0}.box{display:inline-flex;width:62px;height:23px;align-items:center;justify-content:center;border:1px solid #222;font:14px "Noto Sans JP",sans-serif;vertical-align:-5px;margin:0 3px}.g{display:block;margin:10px auto;font-family:"Noto Sans JP",sans-serif}.katex-display{margin:9px 0}.katex{font-size:1.1em}table{border-collapse:collapse;margin:10px auto;font-size:14px;text-align:center}td,th{border:1px solid #bbb;padding:3px 14px}th{background:#f3d98f}.r{color:#c93434;font-weight:700}.ko{font-size:18px;text-align:center;margin:10px 0 4px}</style><div id="p">${tex(t)}</div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  const e = await p.$('#p'), b = await e.boundingBox(); return ['data:image/png;base64,' + (await e.screenshot({ omitBackground: true })).toString('base64'), Math.round(b.height)];
}
fs.mkdirSync(OUT, { recursive: true });
for (const id of ONLY.length ? ONLY : Object.keys(DEMO)) {
  const d = DEMO[id], p = await cx.newPage(), [q, x] = d.s ? [] : [await paper(p, d.q), await paper(p, d.x)], b = d.b.map((z, i) => ({ k: 'アイウ'[i], ...z }));
  if (process.env.TRY) {   // 「1問ためす」の材料：TRY=app/ippan/kouza（try.json と try/講座-q.webp・-x.webp）。見本問題だけ
    const J = path.join(process.env.TRY, 'try.json'), o = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J)) : {}; fs.mkdirSync(path.join(process.env.TRY, 'try'), { recursive: true });
    if (!d.id || d.s) { o[id] = { b, ...(d.s ? { s: d.s, e: d.e, p: d.p, ...(d.fg ? { fg: d.fg } : {}) } : { q: q[1], x: x[1] }) }; fs.writeFileSync(J, JSON.stringify(o)); if (!d.s) for (const [k, v] of [['q', q], ['x', x]]) { const f = path.join(process.env.TRY, 'try', id + '-' + k); fs.writeFileSync(f + '.png', Buffer.from(v[0].split(',')[1], 'base64')); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=86,method=6)', f + '.png', f + '.webp']); fs.unlinkSync(f + '.png'); } }
    await p.close(); console.log('try', id); continue;
  }
  await cx.clearCookies(); const pg = await cx.newPage(); pg.on('pageerror', e => console.log('ERR', id, e.message));
  await pg.addInitScript(o => { window.KouzaDemo = o; }, { u: d.u, ts: d.ts, k: d.k, item: d.s ? { t: d.t, lv: '標準', s: d.s, e: d.e, p: d.p, fg: d.fg, b, alt: '' } : { t: d.t, lv: '基礎', q, x, b, alt: '見本の問題' } });
  const shot = async (step, name, then) => {
    await pg.goto(B + '/app/ippan/?pv=room&c=' + (d.id || id) + '&step=' + step); await pg.waitForSelector('#s-room > *'); if (then) await then(); await pg.evaluate(() => { document.activeElement && document.activeElement.blur(); }); await pg.waitForTimeout(700);
    const f = path.join(OUT, id + '-' + name); await pg.screenshot({ path: f + '.png' });
    execFileSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.resize((600,round(i.height*600/i.width)),3).save(sys.argv[2],quality=82,method=6)', f + '.png', f + '.webp']); fs.unlinkSync(f + '.png');
  };
  const fill = () => pg.evaluate(b => b.forEach((z, i) => { if (z.c) document.querySelector(`.rm-c[data-k="${i}"][data-v="${z.v}"]`).click(); else { const e = document.querySelector(`[data-in="${i}"]`); e.value = z.v; e.dispatchEvent(new Event('input')); } }), b);
  await shot('home', 'home'); await shot('unit', 'unit');
  await shot('play', 'play', fill);
  await shot('play', 'ans', async () => { await fill(); await pg.click('[data-chk]'); await pg.waitForTimeout(900); });
  await p.close(); await pg.close(); console.log(id);
}
await br.close(); srv.close();
