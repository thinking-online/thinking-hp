#!/usr/bin/env node
/*
 * 本番のポータル（app/）に、見本の名前や数字が出ていないかを確かめる。
 *   node scripts/build-app.js && node scripts/check-app.js
 * 本物の記録がまだ何もない生徒としてログインし、5つのタブを全部開いて、画面に見えている文字を調べる。
 * 見本だけの言葉が1つでも見えたら、場所を出して失敗する（commit の前に流す）。
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// 見本にしかない言葉（本物の生徒の画面には出てはいけない）
const DEMO = ['5,046', '2,140', '80%はもうクリア', '関係代名詞 whose', '関係副詞 where', '英作文演習（セット3）', '186.5', 'THINKING全員の自習時間', '朝に1個終わらせた日', '古文の達成率', '名詞の穴', '今月4回質問している', '日曜の小テスト、英文法', 'ゆうき', 'しんかい', 'みお', 'そうた', 'Haru', 'くじら', 'しろくま', 'ちくわ', '既存06', '146人中', '上位21%', '前回から ↑9',
  '連続クリア週', '4週全部クリア', '保護者への連絡', '減らない記録', 'できるようになったこと', '第3回 実力テスト', '補講の案内', 'いま' + '12人'];

/*
 * 見た目の崩れを探す（画面に見えている所だけ）
 *   1. 文字と文字が重なっている（例：近い日付の札が重なって「2/162/21」）
 *   2. 枠（線や背景のある箱）から中身がはみ出している（例：iPhone の日付欄）
 *   3. ずっと動き続けている（飾りの動きは、止まるものだけにする決まり）
 */
const LOOKS = (root) => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight * 3) return null; const c = getComputedStyle(e); if (c.visibility === 'hidden' || +c.opacity === 0) return null;
    // 閉じた一覧（details）の中身は、画面に出ていないので数えない（見出しの summary は数える）
    for (let d = e.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) { const m = d.querySelector(':scope > summary'); if (e !== d && !(m && m.contains(e))) return null; }
    // スクロールする枠の外（見出しの裏へ流れた行など）は、見えていないので数えない
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflowY !== 'visible') { const ar = a.getBoundingClientRect(); if (r.bottom <= ar.top + 1 || r.top >= ar.bottom - 1) return null; } }
    return r; };
  const page = document.querySelector(root || '.page.on'); if (!page) return out;
  // スクロールする枠で切られた後の、見えている部分
  const clipOf = e => { let b = { left: -1e9, right: 1e9, top: -1e9, bottom: 1e9 }; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflowY !== 'visible') { const ar = a.getBoundingClientRect(); b = { left: Math.max(b.left, ar.left), right: Math.min(b.right, ar.right), top: Math.max(b.top, ar.top), bottom: Math.min(b.bottom, ar.bottom) }; } } return b; };
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.split(' ')[0] : '')) + '「' + (e.textContent || '').trim().slice(0, 14) + '」';
  // 1. 文字の重なり：文字を直に持つ要素どうし
  const T = [...page.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())).map(e => { const rg = document.createRange(); rg.selectNodeContents(e); const own = vis(e); const tr = rg.getBoundingClientRect(), clip = own && getComputedStyle(e).overflowX !== 'visible'; const k = clipOf(e), bx = clip ? { left: Math.max(k.left, own.left), right: Math.min(k.right, own.right), top: Math.max(k.top, own.top), bottom: Math.min(k.bottom, own.bottom) } : k;
    const cr = { left: Math.max(tr.left, bx.left), right: Math.min(tr.right, bx.right), top: Math.max(tr.top, bx.top), bottom: Math.min(tr.bottom, bx.bottom) }; cr.width = cr.right - cr.left;
    return { e, r: own && own.width > 2 && own.height > 2 && cr.bottom - cr.top > 0 && cr }; }).filter(x => x.r && x.r.width > 0);   // 読み上げ用の見えない文字（1px）は除く
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
    const a = T[i], b = T[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 2 && h > 3) out.push('文字が重なっている ' + name(a.e) + ' と ' + name(b.e));
  }
  // 2. 枠からのはみ出し
  page.querySelectorAll('*').forEach(e => {
    const r = vis(e); if (!r) return;
    let c = e.parentElement;
    while (c && c !== page) { const s = getComputedStyle(c); if (s.overflowX === 'auto' || s.overflowX === 'scroll') return; if (parseFloat(s.borderRightWidth) > 0 || (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') || s.boxShadow !== 'none') break; c = c.parentElement; }
    if (!c || c === page) return;
    const s = getComputedStyle(c); if (s.overflowX !== 'visible') return;
    const cr = c.getBoundingClientRect(); if (r.right > cr.right + 1.5 || r.left < cr.left - 1.5) out.push('枠からはみ出している ' + name(e) + ' が ' + name(c) + ' から');
  });
  // 3. 短い言葉（見出し・ラベル・数字）が途中で改行されている（「自習した時／間」のような折り返し）
  for (const w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT); w.nextNode();) {
    const n = w.currentNode, t = n.nodeValue.trim(); if (!t || t.length > 9 || !vis(n.parentElement) || n.parentElement.closest('.sr,[data-jw],p,li')) continue;
    const dd = n.parentElement.closest('.yo-tc dd'); if (dd && dd.textContent.trim().length > 30) continue;   // 戦略編の表の長い説明文（p と同じで、行で折り返す物）   // 読み上げ用の見えない文字・文章（行で折り返す物）は除く
    const rg = document.createRange(); rg.selectNodeContents(n);
    const tops = new Set([...rg.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top / 4)));
    if (tops.size > 1) out.push('短い言葉が途中で改行されている ' + name(n.parentElement));
  }
  // 4. 文字が箱からはみ出している（1行のまま、となりへ食いこむ）
  page.querySelectorAll('*').forEach(e => {
    if (!vis(e) || !e.children.length && !(e.textContent || '').trim()) return;
    const c = getComputedStyle(e); if (c.whiteSpace !== 'nowrap' || c.textOverflow === 'ellipsis') return;
    if (e.scrollWidth > e.clientWidth + 1 && c.overflowX === 'visible' && !e.closest('.km-m'))   /* 数式（KaTeX）の中には見えない2pxがある。見えるはみ出しは kouza-room/math/check_math.mjs が調べる */
      out.push('文字が箱からはみ出している ' + name(e));
  });
  // 5. 箱（色や枠のある四角・丸）の中の文字が、上下の真ん中にない（上や下に寄っている）
  page.querySelectorAll('*').forEach(e => {
    const r = vis(e); if (!r || r.height > 72 || r.height < 18) return;
    const c = getComputedStyle(e), boxy = (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || parseFloat(c.borderTopWidth) > 0 || c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0;
    if (!boxy || !(e.textContent || '').trim() || e.querySelector('input,textarea,select')) return;
    if (Math.abs(parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) > 1) return;   // わざと上下の余白を変えている物は除く
    // 角に置いた小さな印（position:absolute）は数えない
    const rs = [];
    for (const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); w.nextNode();) {
      const n = w.currentNode; if (!n.nodeValue.trim()) continue;
      let abs = false; for (let a = n.parentElement; a && a !== e; a = a.parentElement) if (/absolute|fixed/.test(getComputedStyle(a).position)) { abs = true; break; }
      if (abs) continue; const rg = document.createRange(); rg.selectNodeContents(n); rs.push(...[...rg.getClientRects()].filter(x => x.width > 1 && x.height > 1));
    }
    if (!rs.length) return;
    const top = Math.min(...rs.map(x => x.top)), bot = Math.max(...rs.map(x => x.bottom));
    if (bot - top > r.height * .8) return;
    const off = (top + bot) / 2 - (r.top + r.bottom) / 2;
    if (Math.abs(off) > 3) out.push('箱の中の文字が真ん中にない（' + (off < 0 ? '上' : '下') + 'に' + Math.abs(off).toFixed(1) + 'px）' + name(e));
  });
  // 6. 文字が背景にとけて読みにくい（文字の色と、その下の背景の色の差が小さい）
  //    わざと薄くしている物（半透明・押せない・これから先の日など opacity を下げた物）は除く
  const rgb = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const v = m.map(Number); if (/^color\(srgb/.test(c)) { const [r, g, b, a] = v; return [r * 255, g * 255, b * 255].concat(a == null ? [] : [a]); } return v; };   // color-mix は color(srgb 0〜1) で返る
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const bgOf = e => { for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a), c = rgb(s.backgroundColor); if (s.backgroundImage !== 'none') return null; if (c && (c.length < 4 || c[3] > .9)) return c.slice(0, 3); } return [255, 255, 255]; };
  for (const w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT); w.nextNode();) {
    const n = w.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || !vis(e) || e.closest('.sr,[disabled],[aria-disabled="true"]')) continue;
    let faded = false; for (let a = e; a && a !== document.body; a = a.parentElement) if (+getComputedStyle(a).opacity < .95) { faded = true; break; }
    if (faded) continue;
    const fc = rgb(getComputedStyle(e).color), bg = bgOf(e); if (!fc || !bg || (fc[3] != null && fc[3] < .95)) continue;
    const L1 = lum(fc.slice(0, 3)), L2 = lum(bg), cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    if (cr < 3) out.push('文字が読みにくい（色の差 ' + cr.toFixed(1) + '）' + name(e));
  }
  // 7. 動き続けるもの
  page.querySelectorAll('*').forEach(e => { const c = getComputedStyle(e); if (c.animationIterationCount.split(',').some(x => x.trim() === 'infinite') && c.animationName !== 'none' && c.animationPlayState !== 'paused' && vis(e)) out.push('ずっと動いている ' + name(e)); });
  return [...new Set(out)].slice(0, 8);
};

// 中でスクロールする画面（ランキング・継続の記録など）は、下まで少しずつ動かして全部を見る
async function looksAll(pg, root, body) {
  const out = [], H = await pg.evaluate(s => { const e = document.querySelector(s); return [e.scrollHeight, e.clientHeight]; }, body);
  for (let y = 0; y < H[0]; y += Math.max(200, H[1] * 0.7)) {
    await pg.evaluate(([s, y]) => { document.querySelector(s).scrollTop = y; }, [body, y]); await pg.waitForTimeout(60);
    out.push(...await pg.evaluate(LOOKS, root));
  }
  await pg.evaluate(s => { document.querySelector(s).scrollTop = 0; }, body);
  return [...new Set(out)];
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-07T08:30:00+09:00'));
  await p.route('https://thinking-online.com/**', r => {
    const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
  });
  await p.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
  await p.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse('2026-12-07T10:00:00+09:00'), profile: { pid: '00000000-0000-0000-0000-0000000000f1', role: 'student', name: '見本 太郎', code: 'T0001', grade: '高3' } } }));
  globalThis.APIREQ = []; await p.route('**/.netlify/functions/portal-api', r => { const b = JSON.parse(r.request().postData() || '{}'); APIREQ.push(b); return r.fulfill({ json: b.op === 'add' ? { task: { id: '11111111-2222-3333-4444-555555555555', day: b.day, subject: b.subject || '自分で追加', title: b.title } } : b.op === 'remove' ? { id: b.id } : {} }); });
  globalThis.AIREQ=[];await p.route(/\/\.netlify\/functions\/ai(\?.*)?$/, r => { if (r.request().method() === 'GET') return r.fulfill({ json: { status: 'done', http: 200, result: { json: { ok: 1 } } } }); const b=JSON.parse(r.request().postData()); AIREQ.push(b); return b.async ? r.fulfill({ status: 202, json: { job: b.job } }) : b.kind==='json' ? r.fulfill({ json: { json: { ok: 1 } } }) : r.fulfill({ contentType: 'text/plain', body: 'おはよ！\n\n今日もいこう' }); });
  // 小テストの範囲（日曜ごと）とランキングの見本。長い範囲名・長いペンネームも入れて、はみ出さないか見る
  const QSCHED = [], QSUB = ['英単語', '英熟語', '英文法', '古文単語', '現代文読解', '世界史'];
  for (let t = Date.parse('2026-08-30'), n = 0; t <= Date.parse('2027-01-31'); t += 7 * 864e5, n++) QSUB.forEach((s, j) => QSCHED.push({ day: new Date(t).toISOString().slice(0, 10), subject: s, range: s === '現代文読解' ? '全範囲' : j === 2 && n % 3 === 0 ? '助動詞｜各論（まし）/各論（らし）/各論（めり）/各論（なり（伝聞・推定））/各論（じ）' : '標準｜' + ((n % 9) * 100 + 1) + '〜' + ((n % 9) * 100 + 100), material: j === 0 ? 'https://utagesystem.example/a.pdf' : j === 5 ? '一問一答 世界史 ターゲット 4000 三訂版' : null }));
  const QRANK2 = { week: '2026-11-29', total: 3, need: 1, prev: null, me: null, top: [{ rk: 1, avg: 100, me: false, pen: 'ひとり', nm: '見本 花子', g: '高2' }] };
  const QRANK = { week: '2026-11-29', total: 35, need: 3, prev: 30, me: { rk: 26, avg: 76.4, c: 9, pen: 'みほん' }, top: [...Array(10)].map((_, i) => ({ rk: i + 1, avg: 100 - i * 1.3, me: false, g: i % 3 ? '高3' : '既卒', pen: i === 2 ? 'ニンバス2000ニンバス2000ニンバス' : 'ペン' + (i + 1) })) };
  await p.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => r.fulfill({ json: r.request().url().includes('/features?') ? [{ key: 'nav2', stage: 'all' }] : r.request().url().includes('/people?') ? [{ name: '見本 太郎' }] : r.request().url().includes('/quiz_scores?') ? [...Array(10)].flatMap((_, i) => ['英単語', '英熟語', '英文法', '古文単語', '現代文読解', '世界史'].map((s, j) => ({ day: '2026-' + String(9 + (i >> 2)).padStart(2, '0') + '-' + String(1 + (i % 4) * 7).padStart(2, '0'), subject: s, pct: (37 * i + 19 * j) % 61 + 40 }))) : r.request().url().includes('/students?') ? [{ grade: '高3', pen_name: 'みほん', sheet_url: 'https://docs.google.com/spreadsheets/d/x' }] : r.request().url().includes('/quiz_schedule?') ? QSCHED : r.request().url().includes('/rpc/quiz_rank') ? (JSON.parse(r.request().postData() || '{}').p_subject ? QRANK2 : QRANK) : r.request().url().includes('/targets?') ? [{ rank: 1, university: '早稲田大学', faculty: '教育学部', exam_date: '2027-02-16' }, { rank: 2, university: '早稲田大学', faculty: '商学部', exam_date: '2027-02-21' }, { rank: 3, university: '東京外国語大学国際社会学部国際社会学科', faculty: '北西ヨーロッパ地域', exam_date: '2027-02-25' }] : r.request().url().includes('/ask_notes?') ? [{ item: { id: 1765500000000, type: 'q', unit: 'サーバーにある質問', subject: '英文法', when: '12/12', res: '確認問題も正解', status: 'done', img: '' } }, { item: { id: 1765410000000, job: 'j1', type: 'q', unit: 'あとで足した質問', subject: '英語', when: '12/11', res: '解説を見た', status: 'yet', img: '' } }] : r.request().url().includes('/buddy_lines?') ? [{ lines: Object.fromEntries(['morning', 'day', 'evening', 'night', 'room', 'done'].map(k => [k, ['夜の分析のひとこと（' + k + '）']])) }] : r.request().url().includes('/chat_messages?') ? [{ role: 'sink', content: 'きのうは古文単語までいけたね\n\n今日もその調子で', created_at: '2026-12-06T12:01:00Z' }, { role: 'student', content: '古文単語おわった', created_at: '2026-12-06T12:00:00Z' }] : [] }));
  await p.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
  // 同じ端末で見本を開いた後でも、見本の質問の履歴が本番の生徒に出ないか
  await p.addInitScript(() => { try { localStorage.setItem('tp.askHist2', JSON.stringify([{ id: 1765400000000, type: 'q', unit: '端末にだけある質問', subject: '英文法', when: '12/11', res: '解説を見た', status: 'yet', img: '' }, { id: 1765410600000, type: 'q', unit: 'あとで足した質問', subject: '英語', when: '12/11', res: '分かった', status: 'done', img: '' }, { id: 9, type: 'q', unit: '見本の端末に残った質問', subject: '英文法', when: '2/9', res: 'x', status: 'yet', img: '' }])); } catch (e) {} });
  await p.goto('https://thinking-online.com/app/');
  await p.waitForSelector('#tpStage:not([hidden])'); await p.waitForTimeout(500);

  const bad = [];
  for (const tab of ['home', 'todo', 'ask', 'room', 'test', 'more']) {
    const t = await p.$('#tabbar [data-go="' + tab + '"]'); if (t) { await t.click(); await p.waitForTimeout(300); }
    const text = await p.evaluate(() => document.querySelector('.page.on').innerText);
    for (const w of DEMO) if (text.includes(w)) bad.push(tab + '：「' + w + '」');
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(tab + '：横にはみ出している');
    for (const m of await p.evaluate(LOOKS)) bad.push(tab + '：' + m);
  }
  // まだ全体に話していない決まり（保護者への連絡・自習室の21:00/22:00）は、本番の生徒には出さない
  for (const tab of ['home', 'room', 'test', 'more']) {
    await p.click('#tabbar [data-go="' + tab + '"]'); await p.waitForTimeout(200);
    const tx = await p.evaluate(() => document.querySelector('.page.on').innerText);
    for (const w of ['保護者へ', '保護者への連絡', '退塾', '21:00', '22:00', '締め切り']) if (tx.includes(w)) bad.push('まだ出さない決まり：' + tab + 'に「' + w + '」');
  }
  // シンクのひとこと（毎晩作っておいたもの）がホームの吹き出しに出るか
  await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(200);
  const said = await p.evaluate(() => document.querySelector('#sBubTx').innerText);
  if (!said.includes('夜の分析のひとこと')) bad.push('シンク：毎晩のひとことが出ていない「' + said + '」');
  if (await p.$('.sbub-talk')) bad.push('シンク：「話しかける」が残っている');
  // 記録：前の小テストの点数が科目ごとに出るか
  await p.click('#tabbar [data-go="test"]'); await p.waitForTimeout(400);
  if (!(await p.evaluate(() => { const q = document.querySelector('#quizReal'); return q && !q.hidden && q.querySelectorAll('.qz-row').length === 6; }))) bad.push('記録：小テストの点数が出ていない');
  if (!(await p.evaluate(() => document.querySelector('#qzChart svg')))) bad.push('記録：小テストの推移のグラフが出ていない');
  // 攻略マップ：範囲ごとのマス・最近6回の表・選んだ範囲の中身
  await p.click('#quizReal [data-qz="map"]'); await p.waitForTimeout(300);
  const mp = await p.evaluate(() => [document.querySelectorAll('#qzMap .ugrid .t').length, document.querySelectorAll('#qzMap .mx tbody tr').length, !!document.querySelector('#qzMap .udetail .dh')]);
  if (!(mp[0] > 3 && mp[1] === 6 && mp[2])) bad.push('記録：攻略マップが出ていない ' + JSON.stringify(mp));
  await p.click('#qzMap [data-qc="英文法"]'); await p.waitForTimeout(200);
  await p.click('#qzMap [data-qt="0"]'); await p.waitForTimeout(200);
  for (const m of await p.evaluate(LOOKS)) bad.push('攻略マップ：' + m);
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('#quizReal').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: process.env.SHOT.replace('.png', '-map.png') }); await p.evaluate(() => document.querySelector('#qzMap .udetail').scrollIntoView({block:'center'})); await p.waitForTimeout(200); await p.screenshot({ path: process.env.SHOT.replace('.png', '-note.png') }); }
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push('攻略マップ：横にはみ出している');
  // ランキング：上位10人と自分の順位
  await p.click('#quizReal [data-qz="rank"]'); await p.waitForTimeout(400);
  const rk = await p.evaluate(() => [document.querySelectorAll('#qzRkList .rowi').length, (document.querySelector('#qzRank .qz-me') || {}).innerText || '']);
  if (!(rk[0] === 10 && rk[1].includes('26'))) bad.push('記録：ランキングが出ていない ' + JSON.stringify(rk));
  // 科目を切りかえても、高さが変わらない（下がガクッと動かない）
  const gap0 = await p.evaluate(() => [document.querySelector('#qzRkGap').innerText, document.querySelector('#qzRkMe').innerText]);
  if (!gap0[0].includes('10位まで') || !gap0[1].includes('26')) bad.push('ランキング：10位までの差・自分の行が出ていない ' + JSON.stringify(gap0));
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('#qzRkMe').scrollIntoView({block:'center'})); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT.replace('.png', '-rkme.png') }); }
  const h0 = await p.evaluate(() => document.querySelector('#qzRkBody').getBoundingClientRect().height);
  await p.click('#qzRank [data-qr="英単語"]'); await p.waitForTimeout(400);
  const h1 = await p.evaluate(() => [document.querySelector('#qzRkBody').getBoundingClientRect().height, document.querySelector('#qzRkBig').innerText]);
  if (Math.abs(h0 - h1[0]) > 1 || !h1[1].includes('対象外')) bad.push('ランキング：科目で高さが変わる ' + h0 + ' → ' + JSON.stringify(h1));
  const nm = await p.evaluate(() => document.querySelector('#qzRkList .rowi').innerText);
  if (!(nm.includes('見本 花子') && nm.includes('ひとり'))) bad.push('ランキング：先生が見る時に本名が出ていない ' + nm);
  if (process.env.SHOT) await (await p.$('#quizReal')).screenshot({ path: process.env.SHOT.replace('.png', '-rank2.png') });
  await p.click('#qzRank [data-qr=""]'); await p.waitForTimeout(300);
  for (const m of await p.evaluate(LOOKS)) bad.push('ランキング：' + m);
  if (process.env.SHOT) await (await p.$('#quizReal')).screenshot({ path: process.env.SHOT.replace('.png', '-rank.png') });
  await p.click('#quizReal [data-qz="sum"]'); await p.waitForTimeout(200);
  if (process.env.SHOT) await (await p.$('#quizReal')).screenshot({ path: process.env.SHOT.replace('.png', '-quiz.png') });
  await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(200);
  // 吹き出しを押すと次のひとことへ。吹き出しそのものが動き続けたり、裏返ったりしない
  await p.evaluate(() => document.querySelector('#sBubTx').click()); await p.waitForTimeout(700);
  const bubAnim = await p.evaluate(() => { const e = document.querySelector('.sbub-in'), c = getComputedStyle(e); return c.animationName + ' ' + c.transform; });
  if (bubAnim !== 'none none') bad.push('シンク：吹き出しを押すとおかしな動き（' + bubAnim + '）');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('#sheetGo').scrollIntoView({block:'center'})); await p.waitForTimeout(150); await p.screenshot({ path: process.env.SHOT.replace('.png', '-links.png') }); }
  // 日本語の文は、言葉の途中で折り返さない（<wbr> が入っている）
  if (!(await p.evaluate(() => [...document.querySelectorAll('.qz-note')].some(e => e.innerHTML.includes('<wbr>'))))) bad.push('文の折り返し：<wbr> が入っていない');
  if (await p.evaluate(() => document.querySelector('#sheetGo').hidden)) bad.push('ホーム：THINKINGシートへのリンクが出ていない');
  if (!(await p.$('#qzRank [data-qg="高3"]'))) bad.push('ランキング：学年でしぼれない');
  // やること：自分で足して、消せるか（長い文でもはみ出さない）
  await p.click('#tabbar [data-go="todo"]'); await p.waitForTimeout(300);
  if (await p.$('#myGo')) {
    await p.click('#myGo'); await p.waitForTimeout(200);
    await p.fill('#myT', '英単語ターゲット1900の1〜100をもう1周して、間違えた単語だけノートにまとめる');
    const chip = await p.$('#myF [data-mys]'); if (chip) await chip.click();
    for (const m of await p.evaluate(LOOKS)) bad.push('やることを足す：' + m);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push('やることを足す：横にはみ出している');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-add.png') });
    await p.click('#myOk'); await p.waitForTimeout(500);
    const add = APIREQ.find(x => x.op === 'add');
    if (!add || !/^\d{4}-\d{2}-\d{2}$/.test(add.day)) bad.push('やること：足した物がサーバーに届いていない ' + JSON.stringify(add));
    const row = await p.$('#todoList .myrow');
    if (!row) bad.push('やること：足した物が一覧に出ていない');
    else {
      for (const m of await p.evaluate(LOOKS)) bad.push('自分で追加：' + m);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-mine.png') });
      await p.click('#todoList .mydel'); await p.waitForTimeout(150); await p.click('#todoList .mydel'); await p.waitForTimeout(400);
      if (!APIREQ.some(x => x.op === 'remove') || await p.$('#todoList .myrow')) bad.push('やること：自分で足した物を消せない');
    }
  } else if (await p.evaluate(() => TP.today <= 5)) bad.push('やること：「やることを足す」がない');
  await p.click('.page.on .askbtn'); await p.waitForTimeout(300);
  if (await p.evaluate(() => document.querySelector('#askHist').innerText.includes('見本の端末に残った質問'))) bad.push('聞く：端末に残った別の質問の履歴が、間違いノートに出ている');
  // 間違いノートはサーバー（ask_notes）にも残す：サーバーの分も端末の分も出る。端末にだけあった分はサーバーに送る（見本の分・サーバーにある分は送らない）
  { const ht = await p.evaluate(() => document.querySelector('#askHist').innerText);
    if (!ht.includes('サーバーにある質問') || !ht.includes('端末にだけある質問')) bad.push('聞く：間違いノートにサーバーの分と端末の分が両方出ていない');
    await p.waitForTimeout(1600);
    const sent = APIREQ.filter(x => x.op === 'notes').flatMap(x => x.items.map(h => h.id));
    if (!sent.includes(1765400000000)) bad.push('聞く：端末にだけあった質問をサーバーに送っていない');
    if (ht.split('あとで足した質問').length !== 2) bad.push('聞く：あとで足した質問が、端末の分と2つに分かれている');
    if (!sent.includes(1765410000000) || sent.includes(1765410600000)) bad.push('聞く：あとで足した質問に、端末の分（分かった）をそろえて送っていない ' + JSON.stringify(sent));
    if (sent.includes(9) || sent.includes(1765500000000)) bad.push('聞く：見本の分・サーバーにある分まで送っている ' + JSON.stringify(sent)); }
  // 聞く：写真の問題を AI に送れるか
  await p.click('#sheet .x, #sheetX').catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(400);
  await p.evaluate(() => { const sh = document.querySelector('#sheet'); if (sh && !sh.hidden && typeof closeChat === 'function') closeChat(); });
  if (await p.$('.page.on .askbtn')) await p.click('.page.on .askbtn'); await p.waitForTimeout(300);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  await p.setInputFiles('#askLib', { name: 'q.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(500);
  await p.click('#askGo'); await p.waitForTimeout(2500);
  const ak = AIREQ.filter(x => x.kind === 'json' && x.images && x.images.length);
  if (!ak.length) bad.push('聞く：写真が AI に届いていない ' + JSON.stringify(AIREQ.map(x => [x.kind, (x.images || []).length])));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-ask.png') });
  // 先生（見るだけのスタッフ）：生徒の切りかえ（名前・ふりがなで探せる）と、書きかえが送られないこと
  {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    q.on('pageerror', e => errs.push('先生：' + e.message));
    await q.clock.setFixedTime(new Date('2026-12-07T08:30:00+09:00'));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
    await q.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse('2026-12-07T10:00:00+09:00'), profile: { pid: '00000000-0000-0000-0000-0000000000a1', role: 'staff', ro: true, name: '見本 先生' } } }));
    const sent = []; await q.route('**/.netlify/functions/portal-api', r => { sent.push(r.request().postData()); r.fulfill({ status: 403, json: { error: 'read_only' } }); });
    const NM = [['山田 太郎', 'やまだ たろう', '高3'], ['山本 花', 'やまもと はな', '高3'], ['佐藤 一', 'さとう はじめ', '高2'], ['長谷川 ありさ', 'はせがわ ありさ', '既卒'], ['鈴木 二郎', 'すずき じろう', '高1'], ['田中 三奈子ジェニファー', 'たなか みなこじぇにふぁー', 'その他']];
    const ST = [...Array(30)].map((_, i) => { const n = NM[i % NM.length]; return { person_id: '00000000-0000-0000-0000-' + String(1000 + i).padStart(12, '0'), code: 'T' + (1001 + i), grade: n[2], pen_name: i % 4 ? 'ペン' + i : null, beta: i === 0, people: { name: n[0] + (i >= NM.length ? i : ''), name_kana: n[1] } }; });
    let PRES = { n: 7, names: ['ニンバス2000とながいペンネーム', 'なつ☺︎', 'Haru'], coach: true, today: 12 };
    let ROOMS = [{ joined_at: '2027-02-02T22:00:00Z', left_at: '2027-02-02T23:24:00Z' }];
    await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => { const u = r.request().url(); r.fulfill({ json: u.includes('/rpc/room_now') ? PRES : u.includes('/zoom_links?') ? [{ join_url: 'https://example.com/zoom-test', zoom_rooms: null }] : u.includes('/room_sessions?select=joined_at,left_at&') ? ROOMS : u.includes('/students?select=person_id') ? ST : u.includes('/people?') ? [{ name: '山田 太郎' }] : u.includes('/students?') ? [{ grade: '高3', pen_name: 'ペン', beta: u.includes(ST[0].person_id) }] : u.includes('/features?') ? [{ key: 'lv', stage: 'beta' }, { key: 'streak', stage: 'beta' }, { key: 'record', stage: 'beta' }, { key: 'nav2', stage: 'all' }, { key: 'habit', stage: 'off' }, { key: 'alert', stage: 'beta' }, { key: 'roomrule', stage: 'beta' }, { key: 'people', stage: 'all' }, { key: 'kyotsu', stage: 'all' }] : [] }); });
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
    await q.goto('https://thinking-online.com/app/');
    await q.waitForSelector('#tpStage:not([hidden])'); await q.waitForTimeout(500);
    const bar = await q.evaluate(() => { const e = document.querySelector('.asbar'); return e ? e.innerText : ''; });
    if (!bar.includes('見るだけ') || !bar.includes('T')) bad.push('先生：表示中の生徒の欄が出ていない ' + bar);
    for (const m of await q.evaluate(LOOKS)) bad.push('先生のホーム：' + m);
    // 見本の生徒：ふつうは今のポータル（今日の日付・塾生に出している物だけ）。「先の見本」を選ぶと 2/3 の日付と、まだ出していない機能（塾長 2026/12/28）
    const sakiGo = async () => { await q.click('.asbar .as-who'); await q.waitForSelector('.stpk.on'); await q.waitForTimeout(250); await Promise.all([q.waitForNavigation(), q.click('.stpk [data-saki]')]); await q.waitForSelector('#tpStage:not([hidden])'); await q.waitForTimeout(500); };
    const now0 = await q.evaluate(() => { const d = new Date(Date.now() + 9 * 3600e3), t = d.toISOString().slice(0, 10); return [TP.week[TP.today] === t && t < '2027-02-01', TP.on('lv'), TP.on('nav2'), document.querySelector('#lvCard').hidden, document.querySelector('.asbar').innerText.includes('今の画面'), document.querySelector('.asbar').innerText.includes('2/3')]; });
    if (now0.join() !== 'true,false,true,true,true,false') bad.push('見本の生徒：今のポータル（塾生と同じ画面）になっていない ' + now0.join());
    for (const vw of [390, 320]) {
      await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS)) bad.push('見本の生徒・今のポータル（' + vw + 'px）：' + m);
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ima' + vw + '.png') });
      await q.click('.asbar .as-who'); await q.waitForSelector('.stpk.on'); await q.waitForTimeout(350);
      const two = await q.evaluate(() => [...document.querySelectorAll('.stpk-g')][0].querySelectorAll('.stpk-r').length + '/' + document.querySelectorAll('.stpk .stpk-r.cur').length);
      if (two !== '2/1') bad.push('見本の生徒：選ぶ画面に2つの見方が出ていない ' + two);
      for (const m of await q.evaluate(LOOKS)) bad.push('生徒を選ぶ・見本の2行（' + vw + 'px）：' + m);
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-erabu' + vw + '.png') });
      await q.click('.stpk-x'); await q.waitForTimeout(300);
    }
    await q.setViewportSize({ width: 390, height: 844 });
    await sakiGo();
    // 先の見本：beta の機能が出て、off の機能は出ない
    const ft = await q.evaluate(() => [!document.querySelector('#lvCard').hidden, !document.querySelector('#stkHome').hidden, TP.on('habit'), document.querySelector('.asbar').innerText.includes('先の見本'), !document.querySelector('#kyotsuOpen').hidden && document.querySelector('#kyotsuOpen').getBoundingClientRect().height > 0]);
    if (ft.join() !== 'true,true,false,true,true') bad.push('最新版：見本の生徒に機能が出ていない ' + ft.join());
    // 共通テスト講座（ポータルの中の iframe）に通行証を渡せる。見本の生徒は日付をずらしているが、期限は本当の時計で見る
    const kyTok = await q.evaluate(() => new Promise(ok => { addEventListener('message', e => { if (e.data && e.data.type === 'ky-session') ok(e.data.token); }); postMessage({ type: 'ky-need-session' }, location.origin); setTimeout(() => ok(null), 2000); }));
    if (kyTok !== 'h.b.s') bad.push('共通テスト講座：見本の生徒を表示中に、ポータルの通行証を渡せない ' + kyTok);
    // 新しいメニュー：ホーム／やること／テスト／自習室／マイページ、聞くは右上
    const tabs = await q.evaluate(() => [...document.querySelectorAll('#tabbar button')].map(b => b.innerText.trim()).join('/'));
    if (tabs !== 'ホーム/やること/テスト/自習室/マイページ') bad.push('新しいメニュー：並びが違う ' + tabs);
    for (const [tab, nm] of [['test', 'テスト'], ['room', '自習室'], ['more', 'マイページ'], ['todo', 'やること'], ['home', 'ホーム']]) {
      await q.click('#tabbar [data-go="' + tab + '"]'); await q.waitForTimeout(250);
      const st = await q.evaluate(() => { const pg = document.querySelector('.page.on'); return [pg.querySelectorAll('.askbtn').length, pg.querySelector('h1') ? pg.querySelector('h1').innerText : '']; });
      if (st[0] !== 1) bad.push('新しいメニュー：' + nm + 'に「聞く」がない');
      for (const m of await q.evaluate(LOOKS)) bad.push('新しいメニュー・' + nm + '：' + m);
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-n2' + tab + '.png') });
    }
    // 一度抜けた後も、自習室にもう一度入れる（何度も出入りするので）
    await q.click('#tabbar [data-go="room"]'); await q.waitForTimeout(250);
    const rb = await q.evaluate(() => { const b = document.querySelector('#roomBtn'); return [b.hidden, b.innerText.trim(), document.querySelector('#roomState').innerText]; });
    if (!(await q.evaluate(() => !document.querySelector('#roomCard .rrule').hidden))) bad.push('最新版：見本の生徒に自習室の決まりが出ていない');
    if (rb[0] || rb[1] !== 'もう一度入る') bad.push('自習室：抜けた後に入り直すボタンが出ていない ' + rb.join('/'));
    for (const m of await q.evaluate(LOOKS)) bad.push('自習室（抜けた後）：' + m);
    // 開き直さなくても新しくなる：もう一度入った記録が届いたら「更新」で入室中・合計に変わる（抜けた知らせが無い前の回は、次に入った時刻で終わり）
    ROOMS = [{ joined_at: '2027-02-02T23:20:00Z', left_at: null }, { joined_at: '2027-02-02T22:00:00Z', left_at: null }];
    await q.click('.rsync button'); await q.waitForTimeout(400);
    const rs = await q.evaluate(() => [document.querySelector('#roomState').innerText, document.querySelector('#roomBtn').innerText.trim(), document.querySelector('#roomClock').innerText, document.querySelector('.rsync span').innerText]);
    if (!rs[0].includes('入室中・今日の合計') || rs[1] !== 'Zoomを開き直す' || !/^1時間3\d分\d\d秒$/.test(rs[2].replace(/\s/g, '')) || !rs[3].includes('時点の記録')) bad.push('自習室：更新しても入室中・合計にならない ' + rs.join('/'));
    for (const m of await q.evaluate(LOOKS)) bad.push('自習室（更新後）：' + m);
    // 今日の入室の記録：開くと、入った・抜けた時刻と合計（抜けた知らせが無い前の回は、次に入った時刻で終わり）
    await q.click('#roomLogBtn'); await q.waitForTimeout(200);
    const lg = await q.evaluate(() => document.querySelector('#roomLogBox').innerText);
    for (const w of ['7:00 〜 8:20', '1時間20分', '8:20 〜', '入室中', '今日の合計', '1時間30分']) if (!lg.includes(w)) bad.push('今日の入室の記録：「' + w + '」が無い ' + lg.replace(/\n/g, ' / '));
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS)) bad.push('今日の入室の記録（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    if (process.env.SHOT) { await q.evaluate(() => document.querySelector('#roomLogBox').scrollIntoView({ block: 'center' })); await q.screenshot({ path: process.env.SHOT.replace('.png', '-rlog.png') }); }
    await q.click('#tabbar [data-go="home"]'); await q.waitForTimeout(250);
    // いま自習室にいる人：人数・ペンネーム（名前のない人は点）・コーチ在室／自分だけ／狭い画面
    await q.click('#tabbar [data-go="room"]'); await q.waitForTimeout(250);
    for (const [pr, want] of [[PRES, ['8', '人が自習中', 'コーチ在室', 'と一緒']], [{ n: 0, names: [], coach: false, today: 3 }, ['1', 'あなただけ']]]) {
      PRES = pr; await q.click('.rsync button'); await q.waitForTimeout(400);
      const pt = await q.evaluate(() => [document.querySelector('#presTx').innerText, document.querySelectorAll('#faces i').length]);
      for (const w of want) if (!pt[0].includes(w)) bad.push('いま自習中：「' + w + '」が出ていない ' + pt.join('/'));
      for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS)) bad.push('いま自習中（' + vw + 'px）：' + m); }
      if (process.env.SHOT) { await q.evaluate(() => document.querySelector('#presTx').scrollIntoView({ block: 'center' })); await q.screenshot({ path: process.env.SHOT.replace('.png', '-pres' + pr.n + '.png') }); }
      await q.setViewportSize({ width: 390, height: 844 });
    }
    // 入っていない時：だれもいない → 今日来た人数
    ROOMS = [{ joined_at: '2027-02-02T22:00:00Z', left_at: '2027-02-02T23:24:00Z' }]; PRES = { n: 0, names: [], coach: false, today: 3 };
    await q.click('.rsync button'); await q.waitForTimeout(400);
    const p0 = await q.evaluate(() => document.querySelector('#presTx').innerText);
    if (!p0.includes('だれもいません') || !p0.includes('3人が来ました')) bad.push('いま自習中：だれもいない時の文が違う ' + p0);
    for (const m of await q.evaluate(LOOKS)) bad.push('いま自習中（0人）：' + m);
    await q.click('#tabbar [data-go="home"]'); await q.waitForTimeout(250);
    // 先生が見本でない生徒の画面で「入る」を押しても、その生徒として入らない
    await q.click('.asbar .as-nav[data-d="1"]'); await q.waitForSelector('#tpStage:not([hidden])'); await q.waitForTimeout(500);
    await q.click('#tabbar [data-go="room"]'); await q.waitForTimeout(250);
    // ホームの上の「入る」：先生の画面では、入らずに自習室の画面でわけを見せる
    await q.click('#tabbar [data-go="home"]'); await q.waitForTimeout(200); const u1 = q.url(); await q.click('#rmGo'); await q.waitForTimeout(300);
    if (q.url() !== u1 || !(await q.evaluate(() => document.querySelector('#p-room').classList.contains('on') && document.querySelector('#roomCap').innerText.includes('先生の画面からは入れません')))) bad.push('ホームの「入る」：先生の画面で、入れないわけが出ない');
    const u0 = q.url(); await q.click('#roomBtn'); await q.waitForTimeout(300);
    const gd = await q.evaluate(() => document.querySelector('#roomCap').innerText);
    if (q.url() !== u0 || !gd.includes('先生の画面からは入れません')) bad.push('先生：生徒の画面から自習室に入れてしまう ' + gd);
    await q.click('#tabbar [data-go="home"]'); await q.waitForTimeout(250);
    await q.click('.asbar .as-nav[data-d="-1"]'); await q.waitForSelector('#tpStage:not([hidden])'); await q.waitForTimeout(500);
    if (await q.evaluate(() => document.querySelector('.asbar').innerText.includes('2/3'))) bad.push('見本の生徒：となりの生徒から戻った時に、今のポータルにならない');
    await sakiGo();
    const fk = await q.evaluate(() => [TP.week[0], TP.today, document.querySelector('.asbar').innerText.includes('2/3（水）')]);
    if (fk.join() !== '2027-02-01,2,true') bad.push('見本の生徒：2/3（水）の画面になっていない ' + fk.join());
    for (const w of [390, 320]) {
      await q.setViewportSize({ width: w, height: 844 });
      await q.click('#tabbar [data-go="more"]'); await q.waitForTimeout(200);
      await q.click('#lvCard'); await q.waitForTimeout(400);
      if (!(await q.evaluate(() => !document.querySelector('#rkv').hidden))) { bad.push('レベルとランキング：開かない（' + w + 'px）'); if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-lverr.png') }); continue; }
      for (const md of ['month', 'total']) {
        await q.click('#rkBody [data-rm="' + md + '"]'); await q.waitForTimeout(150);
        const rows = await q.$$eval('#rkBody .rk-row', a => a.length);
        if (rows > 11) bad.push('ランキング（' + md + '）：全員が出ている ' + rows + '人');
        for (const sel of ['#rkBody .rk-row', '#rkBody .rk-row.me']) {
          if (!(await q.$(sel))) continue;
          await q.click(sel); await q.waitForTimeout(150);
          for (const m of await looksAll(q, '#rkv', '#rkBody')) bad.push('レベルとランキング（' + w + 'px・' + md + '）：' + m);
          if (process.env.SHOT && w === 320 && md === 'total') await q.screenshot({ path: process.env.SHOT.replace('.png', '-lv320.png') });
          await q.click(sel); await q.waitForTimeout(100);
        }
      }
      await q.click('#rkX'); await q.waitForTimeout(300);
      // 継続の記録（見本の生徒は演出のボタンも）
      await q.click('#tabbar [data-go="more"]'); await q.waitForTimeout(200);
      if (!(await q.evaluate(() => !!document.querySelector('#p-more #stkHome') && !document.querySelector('#p-home #stkHome')))) bad.push('継続の記録：マイページに無い');
      await q.click('#stkHome'); await q.waitForTimeout(400);
      for (const m of await looksAll(q, '#stk', '#stkBody')) bad.push('継続の記録（' + w + 'px）：' + m);
      if (!(await q.$('#skDemo1'))) bad.push('継続の記録：見本の生徒に演出のボタンがない');
      else if (w === 390) {
        await q.click('#skDemo1'); await q.waitForTimeout(3200);
        const cel = await q.evaluate(() => [!document.querySelector('#stkC').hidden, document.querySelector('#stkT1').innerText]);
        if (!cel[0] || !cel[1]) bad.push('継続の記録：80%クリアの演出が出ない ' + cel.join());
        if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-cele.png') });
        await q.click('#stkGo'); await q.waitForTimeout(400);
      }
      if (process.env.SHOT) { if (w === 390) await q.screenshot({ path: process.env.SHOT.replace('.png', '-stktop.png') }); await q.evaluate(() => document.querySelector('#stkBody').scrollTop = 300); await q.waitForTimeout(100); await q.screenshot({ path: process.env.SHOT.replace('.png', '-stk' + w + '.png') }); }
      await q.click('#stkX'); await q.waitForTimeout(300);
    }
    await q.setViewportSize({ width: 390, height: 844 });
    await q.click('#tabbar [data-go="room"]'); await q.waitForTimeout(200);
    await q.click('#p-room .askbtn'); await q.waitForTimeout(250);
    const onAsk = await q.evaluate(() => document.querySelector('#p-ask').classList.contains('on'));
    await q.click('#p-ask .askback'); await q.waitForTimeout(250);
    const back = await q.evaluate(() => document.querySelector('#p-room').classList.contains('on'));
    if (!onAsk || !back) bad.push('新しいメニュー：聞く→戻るで元の画面に戻らない ' + onAsk + ' ' + back);
    await q.click('#tabbar [data-go="home"]'); await q.waitForTimeout(200);
    await q.click('.asbar .as-who'); await q.waitForTimeout(300);
    await q.fill('.stpk input', 'ヤマモト'); await q.waitForTimeout(150);
    const found = await q.evaluate(() => [...document.querySelectorAll('.stpk-list .stpk-r')].map(e => e.innerText.split('\n')[0]));
    if (!found.length || !found.every(x => x.startsWith('山本'))) bad.push('先生：カタカナのふりがなで探せない ' + JSON.stringify(found));
    await q.fill('.stpk input', 't1003'); await q.waitForTimeout(150);
    if ((await q.$$('.stpk-list .stpk-r')).length !== 1) bad.push('先生：番号で探せない');
    await q.fill('.stpk input', ''); await q.click('.stpk [data-g="高3"]'); await q.waitForTimeout(150);
    const g3 = await q.evaluate(() => [...document.querySelectorAll('.stpk-list .stpk-r .m')].every(e => e.innerText.startsWith('高3')));
    if (!g3) bad.push('先生：学年でしぼれない');
    await q.click('.stpk [data-g=""]'); await q.waitForTimeout(150);
    for (const m of await q.evaluate(LOOKS)) bad.push('生徒を選ぶ：' + m);
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-pick.png') });
    await q.click('.stpk-x'); await q.waitForTimeout(300);
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-staff.png') });
    if (process.env.SHOT2) { await q.click('#tabbar [data-go="test"]'); await q.waitForTimeout(600); const H = await q.evaluate(() => document.querySelector('#p-test').scrollHeight); await q.setViewportSize({ width: 390, height: Math.min(H + 100, 6000) }); await q.waitForTimeout(300); await q.screenshot({ path: process.env.SHOT2, fullPage: true }); await q.setViewportSize({ width: 390, height: 844 }); await q.click('#tabbar [data-go="home"]'); }
    const ro = await q.evaluate(() => TP.addMine({ day: TP.week[0], subject: '', title: 'x' }).then(() => 'saved', e => e.code));
    if (ro !== 'read_only' || sent.length) bad.push('先生：見るだけなのに書きかえが送られる ' + ro + ' ' + sent.length);
    await q.close();
  }
  // 小テストの結果を入れる（本番の生徒）：12/13 より前は出ない。12/13（日）からは受講科目だけ並び、ほかの科目は足せる。送ると「送信済み」
  for (const [when, open] of [['2026-12-07T08:30:00+09:00', false], ['2026-12-14T19:00:00+09:00', 'late'], ['2026-12-13T15:00:00+09:00', true]]) {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    q.on('pageerror', e => errs.push('小テスト入力：' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
    await q.clock.setFixedTime(new Date(when));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
    await q.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse(when) + 3600e3, profile: { pid: '00000000-0000-0000-0000-0000000000f2', role: 'student', name: '山田 太郎', code: 'T1001', grade: '高3' } } }));
    const QS = []; let SENT = null;
    await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => { const u = r.request().url();
      if (u.includes('/rpc/quiz_submit')) { SENT = JSON.parse(r.request().postData()); const rows = Object.entries(SENT.p_scores).filter(x => x[1] != null).map(([s, v]) => ({ day: SENT.p_day, subject: s, pct: v })); return r.fulfill({ json: { saved: rows.length, rows } }); }
      r.fulfill({ json: u.includes('/features?') ? [{ key: 'nav2', stage: 'all' }, { key: 'quizform', stage: 'all' }] : u.includes('/people?') ? [{ name: '山田 太郎' }] : u.includes('/students?') ? [{ grade: '高3', pen_name: 'ペン', subjects: ['英単語', '英文法', '古文単語', '数学1A'] }] : u.includes('/quiz_scores?') ? [{ day: '2026-12-06', subject: '英単語', pct: 72 }, { day: '2026-12-06', subject: '数学1A', pct: 64 }] : u.includes('/quiz_schedule?') ? [{ day: '2026-12-13', subject: '英単語', range: '標準｜1001〜1100' }] : u.includes('/room_sessions?') ? [{ joined_at: '2026-12-13T04:00:00Z', left_at: '2026-12-13T05:30:00Z', source: 'report' }].concat(u.includes('source=neq.legacy') ? [] : [{ joined_at: '2026-12-01T10:00:00Z', left_at: null, source: 'legacy' }]) : [] }); });
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
    await q.goto('https://thinking-online.com/app/');
    try { await q.waitForSelector('#tpStage:not([hidden])', { timeout: 8000 }); } catch (e) { bad.push('小テスト入力：' + when.slice(0, 10) + ' 開けない ' + (await q.evaluate(() => document.body.innerText.slice(0, 200)))); await q.close(); continue; }
    await q.waitForTimeout(600);
    await q.click('#tabbar [data-go="test"]'); await q.waitForTimeout(300);
    if (open === 'late') {
      const lt = await q.evaluate(() => [document.querySelector('#qinReal').hidden, document.querySelector('#qinLate').hidden, document.querySelector('#qinLate').innerText]);
      if (!lt[0] || lt[1] || !lt[2].includes('あとから受けた人へ') || !lt[2].includes('12/19（土） 23:59 まで')) bad.push('小テスト入力：月曜に、あとから入れる入口が小さく出ていない ' + lt.join(' / ').replace(/\n/g, ' '));
      for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS)) bad.push('あとから入れる入口（' + vw + 'px）：' + m); }
      if (process.env.SHOT) { await q.setViewportSize({ width: 390, height: 844 }); await q.evaluate(() => document.querySelector('#qinLate').scrollIntoView({ block: 'center' })); await q.screenshot({ path: process.env.SHOT.replace('.png', '-qlate.png') }); }
      await q.click('#qinLate'); await q.waitForTimeout(300);
      if (await q.evaluate(() => document.querySelector('#qin').hidden)) bad.push('小テスト入力：あとから入れる入口から開かない');
      await q.close(); continue;
    }
    const vis = await q.evaluate(() => !document.querySelector('#qinReal').hidden);
    if (vis !== open) { bad.push('小テスト入力：' + when.slice(0, 10) + ' に入力ボタンが' + (open ? '出ていない' : '出ている')); await q.close(); continue; }
    if (!open) { await q.close(); continue; }
    // マイページ：自習室の時間（12/7からの記録）と来た日（前の仕組みの日も）に、今日の分が入っている
    await q.click('#tabbar [data-go="more"]'); await q.waitForTimeout(300);
    const lg = await q.evaluate(() => [document.querySelector('#lgRoom').innerText, document.querySelector('#lgDays').innerText]);
    if (lg.join() !== '1時間30分,1') bad.push('マイページ：自習室の時間・来た日が違う ' + lg.join());
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS)) bad.push('マイページ（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    await q.click('#tabbar [data-go="test"]'); await q.waitForTimeout(300);
    const bt = await q.evaluate(() => document.querySelector('#qinReal').innerText);
    if (!bt.includes('12/13（日）の小テスト') || !bt.includes('まだ入れていません')) bad.push('小テスト入力：ボタンの文字が違う ' + bt);
    for (const m of await q.evaluate(LOOKS)) bad.push('小テスト入力ボタン：' + m);
    await q.click('#qinReal'); await q.waitForTimeout(400);
    const rows = await q.$$eval('#qinBody .qrow .qnm b', a => a.map(e => e.innerText));
    if (rows.join() !== '英単語,英文法,古文単語,数学1A') bad.push('小テスト入力：受講科目だけになっていない ' + rows.join());
    const chips0 = await q.evaluate(() => document.querySelector('#qinChips').hidden);
    if (!chips0) bad.push('小テスト入力：ほかの科目がはじめから出ている');
    await q.click('#qinMore'); await q.waitForTimeout(150);
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await looksAll(q, '#qin', '#qinBody')) bad.push('小テスト入力（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-qin.png') });
    await q.click('#qinChips [data-qadd="世界史"]'); await q.waitForTimeout(150);
    for (const [k, v] of [['英単語', '85'], ['英文法', '９０'], ['数学1A', '70'], ['世界史', '66']]) await q.fill('#qinBody [data-qk="' + k + '"]', v);
    await q.click('#qinBody [data-qskip="古文単語"]'); await q.waitForTimeout(100);
    await q.click('#qinNext'); await q.waitForTimeout(200);
    const ok = await q.evaluate(() => document.querySelector('#qinBody').innerText);
    if (!ok.includes('受けた 4科目') || !ok.includes('77.8%')) bad.push('小テスト入力：確認画面の平均が違う ' + ok.replace(/\n/g, ' / '));
    for (const m of await looksAll(q, '#qin', '#qinBody')) bad.push('小テスト入力（確認）：' + m);
    await q.click('#qinSend'); await q.waitForTimeout(500);
    const want = { 英単語: 85, 英文法: 90, 古文単語: null, 数学1A: 70, 世界史: 66 };
    if (!SENT || SENT.p_day !== '2026-12-13' || JSON.stringify(SENT.p_scores) !== JSON.stringify(want)) bad.push('小テスト入力：送った中身が違う ' + JSON.stringify(SENT));
    const dn = await q.evaluate(() => [document.querySelector('#qinBody').innerText, document.querySelector('#qinRSt').innerText]);
    if (!dn[0].includes('送信しました') || !dn[0].includes('12/19（土） 23:59 まで') || !dn[1].includes('送信済み')) bad.push('小テスト入力：送った後の表示が違う ' + dn.join(' / ').replace(/\n/g, ' '));
    for (const m of await looksAll(q, '#qin', '#qinBody')) bad.push('小テスト入力（送信後）：' + m);
    // 直す：送った数字が入った状態で開く
    await q.click('#qinFix'); await q.waitForTimeout(200);
    const again = await q.evaluate(() => [document.querySelector('[data-qk="英単語"]').value, !!document.querySelector('[data-qk="世界史"]'), document.querySelector('[data-row="古文単語"]').classList.contains('off')]);
    if (again.join() !== '85,true,true') bad.push('小テスト入力：直す時に送った数字が入っていない ' + again.join());
    await q.close();
  }

  // 自習室だけ使う人（招待リンクから登録）：タブは自習室とマイページだけ。開くと自習室から
  {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    q.on('pageerror', e => errs.push('自習室のみ：' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
    await q.clock.setFixedTime(new Date('2026-12-08T19:00:00+09:00'));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
    await q.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse('2026-12-08T20:00:00+09:00'), profile: { pid: '00000000-0000-0000-0000-0000000000f3', role: 'student', name: '野村 葵', code: 'T1050', grade: '未設定', member: 'room', until: '2027-03-31' } } }));
    let PEN = null; await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => { const u = r.request().url();
      if (u.includes('/rpc/set_my_pen')) { PEN = JSON.parse(r.request().postData()).p_pen; return r.fulfill({ json: PEN }); }
      r.fulfill({ json: u.includes('/features?') ? [{ key: 'nav2', stage: 'all' }] : u.includes('/people?') ? [{ name: '野村 葵' }] : u.includes('/students?') ? [{ grade: '未設定', pen_name: null, membership: 'room', room_until: '2027-03-31', enrolled_at: '2026-12-07T03:00:00Z' }] : u.includes('/rpc/my_study_room') ? [{ join_url: 'https://example.com/zoom-room' }] : u.includes('/room_sessions?') ? [{ joined_at: '2026-12-07T10:00:00Z', left_at: '2026-12-07T10:40:00Z', source: 'report' }, { joined_at: '2026-12-08T01:00:00Z', left_at: '2026-12-08T02:35:00Z', source: 'report' }] : [] }); });
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
    await q.goto('https://thinking-online.com/app/'); await q.waitForTimeout(1500);
    // はじめての設定：相棒の名前 → ペンネーム（データベースに保存）→ 準備ができました
    if (await q.evaluate(() => document.querySelector('#fs').hidden)) bad.push('自習室のみ：はじめての設定が出ない');
    else {
      await q.click('#fsNext'); await q.waitForTimeout(200);
      for (const m of await q.evaluate(LOOKS, '#fs')) bad.push('自習室のみ ペンネーム：' + m);
      await q.fill('#fsPenI', 'あおい'); await q.click('#fsNext'); await q.waitForTimeout(150);
      // 確認の画面に、見本の学年（高2など）が出ていないか（本人は「未設定」）
      const fc = await q.evaluate(() => document.querySelector('#fsBody').innerText);
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ro-pen.png') });
      if (/高[123]|既卒/.test(fc)) bad.push('自習室のみ：ペンネームの確認に、本人と違う学年が出ている ' + fc.replace(/\n/g, ' '));
      await q.click('#fsOk'); await q.waitForTimeout(400);
      const fe = await q.evaluate(() => document.querySelector('#fsBody').innerText);
      if (PEN !== 'あおい' || !fe.includes('自習室で待っています')) bad.push('自習室のみ：ペンネームの保存か最後の画面が違う ' + PEN + ' ' + fe.replace(/\n/g, ' '));
      await q.click('#fsEnd'); await q.waitForTimeout(400);
    }
    const st = await q.evaluate(() => ({ tabs: [...document.querySelectorAll('#tabbar button')].filter(b => b.offsetParent).map(b => b.innerText.trim()), page: (document.querySelector('.page.on') || {}).id }));
    { const fc = await q.evaluate(() => { const c = document.querySelector('#p-room #fyCard'); return !!c; }); if (!fc) bad.push('自習室のみ：冬合宿のカードが自習室の画面に無い（ホームに残ると見えない）'); }
    if (st.tabs.join() !== '自習室,マイページ' || st.page !== 'p-room') bad.push('自習室のみ：タブか最初の画面が違う ' + JSON.stringify(st));
    await q.waitForSelector('#stkGo.on', { timeout: 8000 }).catch(() => {});
    const rs = await q.evaluate(() => [document.querySelector('#rStk').innerText.replace(/\s+/g, ' '), document.querySelector('#rBudT').innerText, !document.querySelector('#stkC').hidden]);
    if (!rs[0].includes('2 日連続') || !rs[0].includes('今日はクリア') || !rs[1] || !rs[2]) bad.push('自習室のみ：継続のカード・吹き出し・お祝いが違う ' + JSON.stringify(rs));
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ro-cele.png') });
    await q.click('#stkGo'); await q.waitForTimeout(400);
    await q.click('#rStk'); await q.waitForTimeout(400);
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await looksAll(q, '#stk', '#stkBody')) bad.push('自習室のみ 継続の画面（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ro-stk.png') });
    await q.click('#stkX'); await q.waitForTimeout(400);
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await looksAll(q, '#p-room', '#scr')) bad.push('自習室のみ 自習室（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ro-room.png') });
    await q.click('#tabbar [data-go="more"]'); await q.waitForTimeout(400);
    const mp = await q.evaluate(() => [...document.querySelectorAll('#p-more .legacy, #p-more .group, #lvCard')].filter(e => e.offsetParent).map(e => e.className).join('|') + ' / ' + document.querySelector('#lgNote').innerText);
    if (mp !== 'legacy / 自習室は 3/31（水） まで使えます。自習室の時間と日数は、使い始めた日から数えています。') bad.push('自習室のみ：マイページが違う ' + mp);
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150); for (const m of await looksAll(q, '#p-more', '#scr')) bad.push('自習室のみ マイページ（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 390, height: 844 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-ro-more.png') });
    await q.close();
  }
  // 先生用の管理画面（PC・別ページ）：見本のデータで6つの画面と生徒の詳細を開き、見た目を調べる
  {
    const NM = ['青木 葵', '石田 蓮', '上野 結衣', '江藤 湊', '大西 陽菜', '加藤 悠真', '木村 さくら', '久保 大和', '小林 美咲', '佐藤 颯太', '鈴木 心春', '高橋 陸'];
    const id = i => '00000000-0000-0000-0000-0000000001' + String(i).padStart(2, '0');
    const SUB = ['英単語', '英熟語', '英文法', '古文単語', '古文法', '現代文読解', '数学1A', '世界史'];
    const AD = {
      now: '2026-12-07T05:00:00Z', quiz_open: 'all', open_meetings: ['m1'],
      students: NM.map((n, i) => ({ id: id(i), code: 'T' + (1001 + i), name: n, kana: null, grade: i % 4 ? '高3' : '高2', track: i % 3 ? '文系' : '理系', status: 'enrolled', course: '通常', subjects: SUB.slice(0, 4 + i % 5), pen: 'ペン' + i, beta: false, start: '2026-04-01', enrolled: '2026-04-01', end: null, plan: null, pay: null, sheet: 'https://docs.google.com/spreadsheets/d/x', line: i % 5 > 0, targets: [{ u: '早稲田大学', f: '教育学部', d: '2027-02-16' }], last_room: i % 4 ? '2026-12-07T01:00:00Z' : null, last_quiz: i % 6 ? '2026-12-06' : '2026-11-22' })),
      quiz: NM.flatMap((n, i) => ['2026-11-22', '2026-11-29', '2026-12-06'].flatMap((d, k) => (i % 6 === 0 && k) ? [] : SUB.slice(0, 4 + i % 5).map((s, j) => [id(i), d, s, (31 * i + 17 * j + 23 * k) % 71 + 30, 'legacy']))),
      room: [[id(1), '2026-12-07T00:10:00Z', '2026-12-07T01:40:00Z', '石田'], [id(2), '2026-12-07T02:00:00Z', null, 'うえの'], [id(5), '2026-12-07T01:30:00Z', '2026-12-07T04:05:00Z', '加藤'], [null, '2026-12-07T00:00:00Z', '2026-12-07T00:05:00Z', 'THINKINGコーチ'], [null, '2026-12-07T01:00:00Z', '2026-12-07T02:00:00Z', 'THINKINGコーチ'], [null, '2026-12-07T01:30:00Z', '2026-12-07T02:30:00Z', 'THINKINGコーチ 加藤'], [null, '2026-12-07T04:30:00Z', null, 'THINKINGコーチ'], [null, '2026-12-07T04:40:00Z', '2026-12-07T04:40:00Z', 'THINKINGコーチ'], [null, '2026-12-07T03:00:00Z', null, 'iPhone']],
      tasks: NM.map((n, i) => [id(i), '2026-12-07', 9, (i * 3) % 10]),
      manager: true, money: true,
      invites: [{ token: 'tok0000000000000000000a', name: '森 ひかり', grade: '高2', memo: '映像プラン', until: '2027-03-31', created: '2026-12-06T03:00:00Z', expires: '2026-12-20T03:00:00Z' }]
    };
    // 自習室だけ使う人（招待リンクから登録）：1人は期限が近い、1人は無期限
    AD.students.push({ id: id(50), code: 'T1050', name: '野村 葵', grade: '未設定', status: 'enrolled', member: 'room', until: '2026-12-10', memo: '映像プランの人。12月だけ特別にOK', line: true, enrolled: '2026-12-01T03:00:00Z', last_room: '2026-12-07T02:00:00Z', targets: [] },
      { id: id(51), code: 'T1051', name: '原 悠', grade: '高1', status: 'enrolled', member: 'room', until: null, memo: null, line: true, enrolled: '2026-12-02T03:00:00Z', last_room: null, targets: [] });
    AD.room.push([id(50), '2026-12-07T03:10:00Z', null, '野村']);
    // ポータルを開いた記録（今日は5人、1人は3回）
    AD.seen_since = '2026-12-07'; AD.seen = [1, 2, 5, 7, 50].map((i, k) => [id(i), '2026-12-07', '2026-12-06T' + (21 + k % 3) + ':1' + k + ':00Z', '2026-12-07T04:00:00Z', k === 1 ? 3 : 1]);
    AD.students.forEach(x => { const v = AD.seen.find(r => r[0] === x.id); x.last_seen = v ? v[3] : null; });
    // 契約・入金（塾長・先生だけ）
    const MST = AD.students.filter(x => x.status === 'enrolled' && x.member !== 'room');
    const MONEY = { now: '2026-12-07T05:00:00Z', students: MST.map((x, i) => ({ id: x.id, code: x.code, name: x.name, kana: 'みほん' + i, grade: x.grade, track: '文系', status: 'enrolled', member: x.member, start: '2026-04-01', end: null, enrolled: '2026-04-01T00:00:00Z', left: null, course: '既存(文系)', beta: false,
      c: i === 0 ? {} : i === 1 ? { method: 'bank', cycle: 'lump', amount: 680000, paid_through: '2027-02-01', payer: 'ﾐﾎﾝ ｲﾁﾛｳ', payer_key: 'ミホンイチロウ' } : { method: i % 3 ? 'bank' : 'card', cycle: 'monthly', amount: 58080 + i * 1000, payer: 'ﾐﾎﾝ ' + 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ'[i % 20] + 'ﾛｳ', payer_key: 'ミホン' + 'アイウエオカキクケコサシスセソタチツテト'[i % 20] + 'ロウ', memo: i === 2 ? 'Lab＋Boost 平日夜のプラン。兄弟割あり。長いメモでも表からはみ出さないか確かめる' : null } })),
      payments: MST.slice(2, 8).map(x => [x.id, '2026-12-01', 'paid', 58080, 'bank', '2026-11-25', null]), deposits: [{ id: 'd1', on: '2026-11-26', name: 'ﾐﾎﾝ ｳﾛｳ', key: 'ミホンウロウ', amount: 61080, sid: null, month: null, status: 'new' }, { id: 'd2', on: '2026-11-27', name: 'ﾅｿﾞﾉ ﾋﾄ', key: 'ナゾノヒト', amount: 1200, sid: null, month: null, status: 'new' }], nudges: [] };
    const MCALL = [];
    const q = await b.newPage({ viewport: { width: 1440, height: 900 } });
    q.on('pageerror', e => errs.push('管理画面：' + e.message));
    await q.clock.setFixedTime(new Date('2026-12-07T14:00:00+09:00'));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
    await q.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse('2026-12-07T15:00:00+09:00'), profile: { pid: '00000000-0000-0000-0000-0000000000a1', role: 'staff', name: '見本 先生' } } }));
    const COACHES = [{ pid: 'p1', name: '伊藤 環来', key: 'c0ffee0000000000000000a1', login: true, ready: true, last_in: '2026-12-07T01:00:00Z', week_min: 95 }, { pid: 'p2', name: 'ながい名前の大学生 アルバイトさん', key: 'c0ffee0000000000000000b2', login: false, ready: false, last_in: null, week_min: 0 }];
    let INV = null; await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => { const u = r.request().url(); if (u.includes('/rpc/admin_invite_create')) { INV = JSON.parse(r.request().postData()); return r.fulfill({ json: { token: 'tok1111111111111111111b', expires_at: '2026-12-21T05:00:00Z' } }); } if (u.includes('/rpc/admin_money')) return r.fulfill({ json: MONEY }); { const mm = /\/rpc\/(admin_nudge|admin_bank_add|admin_bank_assign|admin_set_contract|admin_set_payment|admin_set_student)/.exec(u); if (mm) { const bd = JSON.parse(r.request().postData() || '{}'); MCALL.push([mm[1], bd]); if (mm[1] === 'admin_bank_assign') { const d = MONEY.deposits.find(x => x.id === bd.p_id); d.status = bd.p_student ? 'matched' : 'ignored'; d.sid = bd.p_student; if (bd.p_student) MONEY.payments.push([bd.p_student, bd.p_month, 'paid', d.amount, 'bank', d.on, null]); } return r.fulfill({ json: mm[1] === 'admin_bank_add' ? { added: bd.p_rows.length } : mm[1] === 'admin_set_contract' ? bd.p : {} }); } } if (u.includes('/rpc/admin_relink_create')) { MCALL.push(['admin_relink_create', JSON.parse(r.request().postData() || '{}')]); return r.fulfill({ json: { token: 'rl00000000000000000000000000000000000001', expires_at: '2026-12-21T05:00:00Z' } }); } if (u.includes('/rpc/admin_room_key')) { MCALL.push(['admin_room_key', JSON.parse(r.request().postData() || '{}')]); return r.fulfill({ json: 'abcdef0123456789abcdef01' }); } if (u.includes('/rpc/admin_coaches')) return r.fulfill({ json: COACHES }); { const cm = /\/rpc\/(admin_coach_add|admin_coach_set)/.exec(u); if (cm) { const bd = JSON.parse(r.request().postData() || '{}'); MCALL.push([cm[1], bd]); if (cm[1] === 'admin_coach_add') COACHES.push({ pid: 'p9', name: bd.p_name, key: 'c0ffee0000000000000000e9', login: false, ready: false, last_in: null, week_min: 0 }); return r.fulfill({ json: {} }); } } if (u.includes('/ask_notes?')) { MCALL.push(['ask_notes', u]); return r.fulfill({ json: u.includes('select=item') ? [{ item: { id: 1796608800000, type: 'q', unit: '関係詞の文の見分け方がとても長い単元名のばあいの見本', subject: '英文法', res: '確認問題を間違えた', status: 'yet', img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }] : [{ student_id: id(1), cid: 1796608800000, type: 'q', subject: '英文法', unit: '関係詞の文の見分け方がとても長い単元名のばあいの見本', status: 'yet', res: '確認問題を間違えた' }, { student_id: id(2), cid: 1796436000000, type: 'ten', subject: '添削', unit: '英作文演習', status: 'done', res: '14/20点' }, { student_id: id(1), cid: 1796422380000, type: 'q', subject: '数学1A', unit: '二次関数', status: 'done', res: '確認問題も正解' }] }); } if (u.includes('/rpc/my_coach_link')) return r.fulfill({ json: 'https://us06web.zoom.us/w/123?tk=abc' }); r.fulfill({ json: u.includes('/rpc/admin_overview') ? AD : {} }); });
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
    await q.goto('https://thinking-online.com/app/admin/'); await q.waitForTimeout(800);
    { await q.evaluate(() => { location.hash = 'jotai'; }); await q.waitForTimeout(700); const jo = await q.evaluate(() => [document.querySelector('.side [aria-current=page]').textContent, document.querySelectorAll('button.jc').length, document.querySelectorAll('.jp svg').length, document.querySelectorAll('button.jc:first-of-type .jb i').length]), n = AD.students.filter(x => !x.beta && x.member !== 'room').length;
      if (!jo[0].includes('生徒の状態') || jo[1] !== n || jo[2] !== n || !jo[3]) bad.push('管理画面：「生徒の状態」で、塾生の数だけ人の形と1人ずつの絵が並ぶ形になっていない ' + jo.join('／') + '（塾生 ' + n + '人）');
      await q.click('button.jc'); await q.waitForTimeout(200); if (!(await q.evaluate(() => document.body.innerText)).includes('さんのカルテを開く')) bad.push('管理画面：生徒の状態の絵を押しても、くわしい画面（過去問カルテの入口つき）が開かない');
      await q.click('#dwX'); await q.evaluate(() => { location.hash = 'today'; }); await q.waitForTimeout(300); }
    const t0 = await q.evaluate(() => document.body.innerText);
    if (!t0.includes('いま自習室') || !t0.includes('石田 蓮')) bad.push('管理画面：今日の画面が出ていない ' + t0.slice(0, 120).replace(/\n/g, ' '));
    if (!t0.includes('コーチとして自習室に入る')) bad.push('管理画面：コーチの専用リンクの入口が出ていない');
    if (!t0.includes('今日のポータル') || !t0.includes('まだ開いていない') || !/開いた\s*5人/.test(t0)) bad.push('管理画面：今日のポータル（開いた・まだ）が出ていない');
    if (/\d時間|\d分/.test(t0) === false) bad.push('管理画面：自習の長さが「○時間○分」になっていない');
    for (const v of ['jotai', 'today', 'students', 'quiz', 'room', 'tasks', 'ask', 'money']) {
      await q.evaluate(v => { location.hash = v; }, v); await q.waitForTimeout(250);
      for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, 'body')) bad.push('管理画面 ' + v + '（' + vw + 'px）：' + m); }
      await q.setViewportSize({ width: 1440, height: 900 });
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-' + v + '.png'), fullPage: true });
    }
    // 冬合宿（受け口 admin-fuyu）：1日目・途中・終わったあと、参加0人、読めない時
    { let FY = null, FC = 0;
      const mk = (today, joined) => ({ now: '2026-12-07T05:00:00Z', today, days: 15, start: '2026-12-23T00:00:00+09:00', n: 1234, live: { all: 108, camp: 40 },
        people: AD.students.filter(x => !x.beta).map((x, i) => { const mins = Array.from({ length: 15 }, (_, d) => d > today || (i + d) % 4 === 0 ? 0 : (i * 97 + d * 53) % 721), total = mins.reduce((a, v) => a + v, 0), on = i < joined;
          return on ? { id: x.id, in: '2026-12-23T05:00:00Z', mins, total, rank: 3 + i * 11, crowns: Math.floor(total / 6) + 20, study: 1, bonus: 20, streak: i % 9, medals: 3, pen: i ? 'ペン' + i : 'ながいペンネーム十二文字', pref: i % 2 ? '神奈川' : '海外' } : { id: x.id, in: null, mins, total }; }),
        top: Array.from({ length: 10 }, (_, i) => ({ r: i + 1, pen: i === 1 ? 'ながいペンネーム十二文字' : '全国' + i, lv: 7 + i % 7, crowns: 1500 - i * 40, min: 9000 - i * 300, sid: i === 1 ? AD.students[0].id : null })),
        prefs: today ? ['東京', '神奈川', '鹿児島', '愛知', '大阪'].map((p, i) => ({ p, r: i + 1, n: 200 - i, avg: 812.4 - i })) : [], ew: { e: { n: 617, avg: 812.4 }, w: { n: 617, avg: 799.1 }, split: 22, fixed: !!today, eastLast: '静岡' } });
      await q.route('**/.netlify/functions/admin-fuyu', r => { FC++; return FY ? r.fulfill({ json: FY }) : r.fulfill({ status: 500, json: {} }); });
      const txt = () => q.evaluate(() => document.querySelector('#v-fuyu').innerText), again = async () => { await q.click('#reload'); await q.waitForTimeout(400); };
      await q.evaluate(() => { location.hash = 'fuyu'; }); await q.waitForTimeout(400);
      if (!(await txt()).includes('読み込めませんでした')) bad.push('管理画面 冬合宿：読めない時の案内が出ない');
      const all = AD.students.filter(x => !x.beta).length;
      for (const [k, t, j] of [['1日目', 0, 5], ['参加0人', 0, 0], ['10日目', 9, 9], ['終わった後', 15, all]]) {
        FY = mk(t, j); await again(); const a = await txt();
        if (!new RegExp('合宿に参加した塾生\\s*' + j + '\\s*/ ' + all + '人').test(a)) bad.push('管理画面 冬合宿 ' + k + '：参加の人数がちがう ' + a.slice(0, 80).replace(/\n/g, ' '));
        if ((t < 15 && j < all) !== a.includes('まだ参加していない塾生')) bad.push('管理画面 冬合宿 ' + k + '：まだの人の一覧がおかしい');
        for (const f of ['in', 'zero', 'out', 'all']) {
          await q.click('#v-fuyu [data-ff="' + f + '"]'); await q.waitForTimeout(60);
          const n = await q.evaluate(() => [document.querySelectorAll('#v-fuyu .card tr[data-sid] .fheat').length, +document.querySelector('#v-fuyu .chip.on em').textContent.replace('人', '')]);
          if (n[0] !== n[1]) bad.push('管理画面 冬合宿 ' + k + '：「' + f + '」の行の数がちがう ' + n);
          for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(100); for (const m of await q.evaluate(LOOKS, 'body')) bad.push('管理画面 冬合宿 ' + k + ' ' + f + '（' + vw + 'px）：' + m);
            if (process.env.SHOT && f === 'all' && (t === 0 && j || t === 9)) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-fuyu-' + t + '-' + vw + '.png'), fullPage: true }); }
          await q.setViewportSize({ width: 1440, height: 900 });
        }
      }
      await q.click('#v-fuyu tr[data-sid]'); await q.waitForTimeout(200);
      if (await q.evaluate(() => document.querySelector('#dw').hidden)) bad.push('管理画面 冬合宿：行を押しても生徒の詳細が開かない');
      await q.click('#dwX'); if (FC > 12) bad.push('管理画面 冬合宿：受け口を呼びすぎ ' + FC); }
    // 質問：ポータルの写真の質問・添削（ask_notes）の一覧と、写真を開く
    { await q.evaluate(() => { location.hash = 'ask'; }); await q.waitForTimeout(400);
      const ta = await q.evaluate(() => document.querySelector('#v-ask').innerText);
      if (!/この7日の質問\s*2\s*件/.test(ta) || !/この7日に聞いた生徒\s*1\s*人/.test(ta)) bad.push('管理画面：質問の数（この7日）がちがう ' + ta.slice(0, 120).replace(/\n/g, ' '));
      for (const w of ['この7日の質問', 'この30日に聞いた生徒', 'まだ分かっていない', '関係詞の文の見分け方', '確認問題を間違えた', '添削']) if (!ta.includes(w)) bad.push('管理画面：質問の画面に「' + w + '」が出ていない');
      await q.click('#v-ask [data-note]'); await q.waitForSelector('#dwp img'); await q.waitForTimeout(200);
      for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 質問の写真（' + vw + 'px）：' + m); }
      await q.setViewportSize({ width: 1440, height: 900 });
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-ask-photo.png') });
      await q.click('#dwX'); await q.waitForTimeout(200);
      await q.click('#v-ask [data-f="yet"]'); await q.waitForTimeout(150);
      if ((await q.$$('#v-ask tbody tr')).length !== 1) bad.push('管理画面：質問の「まだ分かっていない」で絞れない'); }
    // 契約・入金：KPI・銀行明細の照合・まとめて入金
    { await q.evaluate(() => { location.hash = 'money'; }); await q.waitForTimeout(300);
      const tm = await q.evaluate(() => document.querySelector('#v-money').innerText);
      if (!tm.includes('入金を追いかける') || !tm.includes('まだ連絡していない') || !tm.includes('だれの入金か確かめる') || !tm.includes('これからの予定') || !tm.includes('ﾐﾎﾝ ｳﾛｳ') || !tm.includes('カード自動')) bad.push('管理画面：契約・入金の画面が違う ' + tm.slice(0, 200).replace(/\n/g, ' '));
      if (!tm.includes('名字と金額が同じ') && !tm.includes('契約の名義と同じ')) bad.push('管理画面：入金の名義から生徒を出せていない');
      await q.click('#mChase [data-nudge]'); await q.waitForTimeout(200);
      if (!MCALL.find(x => x[0] === 'admin_nudge') || !(await q.evaluate(() => document.querySelector('#mChase').innerText)).includes('連絡した')) bad.push('管理画面：「連絡した」が残らない');
      await q.click('#bkTog'); await q.waitForTimeout(100);
      await q.fill('#bkTx', '2026/11/28\tﾌﾘｺﾐ ﾐﾎﾝ ｴﾛｳ\t62,080\n合計\t\t62,080'); await q.click('#bkRead'); await q.waitForTimeout(300);
      const add = MCALL.find(x => x[0] === 'admin_bank_add');
      if (!add || add[1].p_rows.length !== 1 || add[1].p_rows[0].amount !== 62080 || add[1].p_rows[0].key !== 'ミホンエロウ' || add[1].p_rows[0].on !== '2026-11-28') bad.push('管理画面：銀行の明細の読み取りが違う ' + JSON.stringify(add && add[1]));
      await q.click('#bkAll'); await q.waitForTimeout(400);
      const as = MCALL.filter(x => x[0] === 'admin_bank_assign');
      if (as.length !== 1 || as[0][1].p_id !== 'd1' || !['2026-11-01', '2026-12-01', '2027-01-01'].includes(as[0][1].p_month)) bad.push('管理画面：まとめて入金が違う ' + JSON.stringify(as));
      for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.evaluate(() => scrollTo(0, 0)); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, 'body')) bad.push('管理画面 入金のあと（' + vw + 'px）：' + m); }
      await q.setViewportSize({ width: 1440, height: 900 });
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-money2.png'), fullPage: true });
      // 生徒の詳細：契約を直す・月の入金を押す・情報を直す
      await q.click('#v-money tr[data-sid="' + MST[3].id + '"]'); await q.waitForTimeout(400);
      if (!(await q.$('#ctSave'))) bad.push('管理画面：生徒の詳細に契約の欄がない');
      else {
        await q.fill('#ctAmt', '¥60,000'); await q.fill('#ctPay', 'みほん　たろう'); await q.click('#ctSave'); await q.waitForTimeout(300);
        const sc = MCALL.find(x => x[0] === 'admin_set_contract');
        if (!sc || sc[1].p.amount !== '60000' || sc[1].p.payer_key !== 'ミホンタロウ') bad.push('管理画面：契約の保存が違う ' + JSON.stringify(sc && sc[1]));
        await q.click('#ctBox .mcell[data-m="2027-01-01"]'); await q.waitForTimeout(300);
        const sp = MCALL.find(x => x[0] === 'admin_set_payment');
        if (!sp || sp[1].p_status !== 'paid' || sp[1].p_month !== '2027-01-01') bad.push('管理画面：月の入金の切りかえが違う ' + JSON.stringify(sp && sp[1]));
        // 自習室の決まったリンク：押すと出る（生徒として入るリンク）
        await q.click('#rkShow'); await q.waitForTimeout(250);
        if (!(await q.evaluate(() => (document.querySelector('#rkBox input') || {}).value || '')).endsWith('/room/abcdef0123456789abcdef01') || !MCALL.some(x => x[0] === 'admin_room_key' && !x[1].p_new)) bad.push('管理画面：生徒の自習室の決まったリンクが出ない');
        // LINE のつなぎ直しリンク：押すと出る
        await q.click('#rlMake'); await q.waitForTimeout(250);
        if (!(await q.evaluate(() => (document.querySelector('#rlBox input') || {}).value || '')).endsWith('/app/?relink=rl00000000000000000000000000000000000001') || !MCALL.some(x => x[0] === 'admin_relink_create')) bad.push('管理画面：LINEのつなぎ直しリンクが出ない');
        await q.click('.ifd summary'); await q.waitForTimeout(150); await q.evaluate(() => { document.querySelector('#dwp').scrollTop = 0; });
        for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 契約の詳細（' + vw + 'px）：' + m); }
        await q.setViewportSize({ width: 1440, height: 900 });
        if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-ct.png') });
        await q.fill('#ifGrade', '').catch(() => {}); await q.selectOption('#ifGrade', '高3'); await q.click('#ifSave'); await q.waitForTimeout(300);
        const ss = MCALL.find(x => x[0] === 'admin_set_student');
        if (!ss || ss[1].p.grade !== '高3') bad.push('管理画面：生徒の情報の保存が違う ' + JSON.stringify(ss && ss[1]));
      }
      await q.click('#dwX').catch(() => {}); await q.waitForTimeout(150);
    }
    // 表を横に動かしても、1列目（生徒の名前）は左に残る
    for (const v of ['students', 'quiz', 'tasks']) {
      await q.evaluate(v => { location.hash = v; }, v); await q.setViewportSize({ width: 390, height: 900 }); await q.waitForTimeout(250);
      const st = await q.evaluate(() => { const w = [...document.querySelectorAll('.view:not([hidden]) .tw, main .tw')].find(x => x.offsetParent && x.scrollWidth > x.clientWidth + 20); if (!w) return 'none'; const c = w.querySelector('tbody td'); const x0 = c.getBoundingClientRect().left; w.scrollLeft = 400; w.dispatchEvent(new Event('scroll')); const x1 = c.getBoundingClientRect().left; return Math.abs(x1 - x0) < 2 ? 'ok' : 'moved ' + x0 + '→' + x1; });
      if (st !== 'ok') bad.push('管理画面 ' + v + '：横に動かすと名前の列が消える（' + st + '）');
      if (process.env.SHOT && v === 'students') { await q.waitForTimeout(150); await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-sticky.png') }); }
    }
    await q.setViewportSize({ width: 1440, height: 900 });
    // 自習室：コーチが2つのアカウントで重なって入っても、コーチは1行・時間は重なりを数えない（5分＋1時間30分）
    await q.evaluate(() => { location.hash = 'room'; }); await q.waitForTimeout(250);
    const co = await q.evaluate(() => [...document.querySelectorAll('#v-room .tl .nm')].filter(e => e.innerText.includes('コーチ')).map(e => e.innerText.replace(/\n/g, ' ') + '｜' + e.nextElementSibling.nextElementSibling.innerText));
    if (co.length !== 1 || !/2時間5分/.test(co[0] || '')) bad.push('管理画面：コーチの入室が1行にまとまっていない ' + JSON.stringify(co));
    // あとで同じ名前の人が入って0秒で抜けても、先に入ったコーチは「在室」のまま
    if (!t0.includes('コーチ在室')) bad.push('管理画面：THINKINGコーチが入っているのに「コーチ在室」になっていない');
    if (process.env.SHOT) { await q.evaluate(() => scrollTo(0, 0)); await q.screenshot({ path: process.env.SHOT.replace('.png', '-room.png') }); }
    if (await q.evaluate(() => document.querySelector('#v-room').firstElementChild.id !== 'coCard')) bad.push('管理画面：コーチの専用リンクが自習室のいちばん上にない');
    // どの画面でも、上の見出し（今日・生徒…）がつぶれていない（ほかの部品と class 名がかぶると起きる）
    for (const v of ['jotai', 'today', 'students', 'quiz', 'room', 'tasks', 'ask', 'money']) {
      await q.evaluate(v => { location.hash = v; }, v); await q.waitForTimeout(200);
      const hb = await q.evaluate(() => { const b = document.querySelector('.main > .bar'), h = b.querySelector('h1'); return [b.getBoundingClientRect().height, h.getBoundingClientRect().height, getComputedStyle(b).overflow]; });
      if (hb[0] < hb[1] || hb[2] === 'hidden') bad.push('管理画面（' + v + '）：上の見出しがつぶれている ' + JSON.stringify(hb));
    }
    await q.evaluate(() => { location.hash = 'room'; }); await q.waitForTimeout(250);
    // コーチの専用リンク：一覧・送る文・足す・外す（2回押し）
    if (await q.evaluate(() => !!document.querySelector('#coBody') || !document.querySelector('#coTog').innerText.includes('2人'))) bad.push('管理画面：コーチの専用リンクが最初から開いている／人数がない');
    for (const vw of [1440, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#coCard')) bad.push('管理画面 コーチの専用リンク・閉（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 1440, height: 900 });
    await q.click('#coTog'); await q.waitForTimeout(200);
    const cx = await q.evaluate(() => (document.querySelector('#coCard') || {}).innerText || '');
    if (!cx.includes('/coach/c0ffee0000000000000000a1') && !(await q.evaluate(() => [...document.querySelectorAll('#coCard input')].some(i => i.value.endsWith('/coach/c0ffee0000000000000000a1'))))) bad.push('管理画面：コーチの専用リンクが出ていない ' + cx.slice(0, 120).replace(/\n/g, ' '));
    if (!cx.includes('最後に入った：今日 10:00') || !cx.includes('最後に入った：まだ')) bad.push('管理画面：コーチの最後に入った時が出ていない');
    for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#coCard')) bad.push('管理画面 コーチの専用リンク（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 1440, height: 900 });
    await q.fill('#coName', '新井 太一'); await q.click('#coAdd'); await q.waitForTimeout(300);
    if (!MCALL.some(m => m[0] === 'admin_coach_add' && m[1].p_name === '新井 太一') || !(await q.evaluate(() => document.querySelector('#coCard').innerText.includes('新井 太一')))) bad.push('管理画面：コーチを足せない');
    await q.click('#coCard [data-cst="p2"]'); await q.waitForTimeout(100);
    if (MCALL.some(m => m[0] === 'admin_coach_set')) bad.push('管理画面：コーチを外すのが1回押しで動いてしまう');
    await q.click('#coCard [data-cst="p2"]'); await q.waitForTimeout(300);
    if (!MCALL.some(m => m[0] === 'admin_coach_set' && m[1].p_pid === 'p2' && m[1].p_action === 'stop')) bad.push('管理画面：コーチを外せない');
    await q.evaluate(() => { location.hash = 'students'; }); await q.waitForTimeout(250);
    // 生徒を探す：日本語の変換中は入力欄が入れかわらない／決まったら絞りこむ／空白なしでも見つかる
    {
      const r = await q.evaluate(async () => {
        const w = ms => new Promise(f => setTimeout(f, ms)), rows = () => document.querySelectorAll('#v-students tr[data-sid]').length;
        const i0 = document.querySelector('#stq'), n0 = rows(); i0.focus();
        i0.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        i0.value = 'いしだ'; i0.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, data: 'いしだ' })); await w(100);
        const same = document.querySelector('#stq') === i0 && rows() === n0;
        i0.value = '石田蓮'; i0.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true })); i0.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '石田蓮' })); await w(150);
        const hit = [...document.querySelectorAll('#v-students tr[data-sid]')].map(e => e.innerText.split('\n')[0]), focus = document.activeElement && document.activeElement.id;
        const i1 = document.querySelector('#stq'); i1.value = ''; i1.dispatchEvent(new InputEvent('input', { bubbles: true })); await w(150);
        return { same, hit, focus, back: rows() === n0 };
      });
      if (!r.same) bad.push('管理画面：生徒を探す欄が、変換中に作り直されている');
      if (r.hit.length !== 1 || !r.hit[0].includes('石田') || r.focus !== 'stq' || !r.back) bad.push('管理画面：生徒を探すのがおかしい ' + JSON.stringify(r));
    }
    // 生徒：自習室のみ・招待中の切りかえ、招待を作る、自習室のみの人の詳細
    const t1 = await q.evaluate(() => document.querySelector('#v-today').innerText);
    if (!t1.includes('自習室の期限 12/10（あと3日）')) bad.push('管理画面：自習室の期限が近い人が「気にかけたい」に出ていない');
    for (const k of ['room', 'inv']) {
      await q.click('#v-students [data-k="' + k + '"]'); await q.waitForTimeout(200);
      const tx = await q.evaluate(() => document.querySelector('#v-students').innerText);
      if (k === 'room' && (!tx.includes('野村 葵') || !tx.includes('12/10まで・あと3日') || !tx.includes('無期限'))) bad.push('管理画面：自習室のみの一覧が違う ' + tx.slice(0, 200).replace(/\n/g, ' '));
      if (k === 'inv' && !tx.includes('森 ひかり')) bad.push('管理画面：招待中の一覧が違う');
      for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, 'body')) bad.push('管理画面 生徒・' + k + '（' + vw + 'px）：' + m); }
      await q.setViewportSize({ width: 1440, height: 900 });
    }
    await q.click('#invNew'); await q.waitForTimeout(200);
    for (const vw of [1440, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 招待（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 1440, height: 900 });
    await q.click('#invGo'); await q.waitForTimeout(100);
    if (!(await q.evaluate(() => document.querySelector('#invMsg').innerText)).includes('名前を入れて')) bad.push('管理画面：名前なしで招待を作れてしまう');
    await q.fill('#invName', '小川 りん'); await q.selectOption('#invGrade', '高2'); await q.fill('#invMemo', '特別に'); await q.fill('#invUntil', '2027-03-31');
    await q.click('#invGo'); await q.waitForTimeout(300);
    const iu = await q.evaluate(() => (document.querySelector('#invUrl') || {}).value);
    if (!INV || INV.p_name !== '小川 りん' || INV.p_until !== '2027-03-31' || iu !== 'https://thinking-online.com/app/?join=tok1111111111111111111b') bad.push('管理画面：招待リンクの作成が違う ' + JSON.stringify(INV) + ' ' + iu);
    for (const vw of [1440, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 招待リンク（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 1440, height: 900 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-inv.png') });
    await q.click('#dwX'); await q.waitForTimeout(150);
    await q.click('#v-students [data-k="room"]'); await q.waitForTimeout(200);
    await q.click('#v-students tr[data-sid]'); await q.waitForTimeout(250);
    const mb = await q.evaluate(() => document.querySelector('#dwp').innerText);
    if (!mb.includes('自習室の利用') || !mb.includes('利用を止める')) bad.push('管理画面：自習室のみの人の詳細が違う');
    for (const vw of [1440, 320]) { await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(150); for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 自習室のみの詳細（' + vw + 'px）：' + m); }
    await q.setViewportSize({ width: 1440, height: 900 });
    if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-adm-mb.png') });
    await q.click('#dwX'); await q.waitForTimeout(150);
    await q.click('#v-students [data-k="full"]'); await q.waitForTimeout(200);
    const row = await q.$('tr[data-sid]:visible'); if (!row) bad.push('管理画面：生徒の行がない'); else { await row.click(); await q.waitForTimeout(300); if (await q.evaluate(() => document.querySelector('#dw').hidden)) bad.push('管理画面：生徒の詳細が開かない'); else for (const m of await q.evaluate(LOOKS, '#dwp')) bad.push('管理画面 生徒の詳細：' + m); }
    // 見るだけのスタッフ（大学生スタッフ）：契約・入金の画面、プラン・支払い・メモは出ない
    // 先生だけど、契約・入金は見られない人（中村さん・中山さんの形）：お金の入口とプラン・支払いは出ないが、生徒の情報は直せる
    AD.money = false; AD.students.forEach(x => { delete x.plan; delete x.pay; });
    await q.evaluate(() => { location.hash = 'students'; }); await q.reload(); await q.waitForTimeout(800);
    const tv = await q.evaluate(() => ({ money: !!document.querySelector('.side [data-v="money"]:not([hidden])'), head: [...document.querySelectorAll('#v-students th')].map(t => t.innerText).join(',') }));
    if (tv.money || /プラン|支払い/.test(tv.head)) bad.push('管理画面（先生・お金なし）：契約・お金が見えている ' + JSON.stringify(tv));
    { const r3 = await q.$('#v-students tr[data-sid]:visible'); if (r3) { await r3.click(); await q.waitForTimeout(300); const dt = await q.evaluate(() => ({ t: document.querySelector('#dwp').innerText, ct: !!document.querySelector('#ctBox'), inf: !!document.querySelector('#ifSave') })); if (dt.ct || /プラン|支払い方法/.test(dt.t)) bad.push('管理画面（先生・お金なし）：生徒の詳細に契約・入金が出ている'); if (!dt.inf) bad.push('管理画面（先生・お金なし）：生徒の情報を直す欄がない'); await q.click('#dwX').catch(() => {}); } }
    AD.manager = false; AD.invites = []; AD.students.forEach(x => { delete x.plan; delete x.pay; delete x.end; delete x.memo; });
    await q.evaluate(() => { location.hash = 'students'; }); await q.reload(); await q.waitForTimeout(800);
    const vw0 = await q.evaluate(() => ({ money: !!document.querySelector('.side [data-v="money"]:not([hidden])'), head: [...document.querySelectorAll('#v-students th')].map(t => t.innerText).join(',') }));
    if (vw0.money || /プラン|支払い/.test(vw0.head)) bad.push('管理画面（見るだけ）：契約・お金が見えている ' + JSON.stringify(vw0));
    await q.evaluate(() => { location.hash = 'room'; }); await q.waitForTimeout(300);
    if (await q.evaluate(() => !!document.querySelector('#coCard'))) bad.push('管理画面（見るだけ）：コーチの専用リンクが見えている');
    await q.evaluate(() => { location.hash = 'students'; }); await q.waitForTimeout(300);
    const r2 = await q.$('tr[data-sid]:visible'); if (r2) { await r2.click(); await q.waitForTimeout(300); const dt = await q.evaluate(() => document.querySelector('#dwp').innerText); if (/プラン|支払い方法/.test(dt)) bad.push('管理画面（見るだけ）：生徒の詳細にプラン・支払いが出ている'); }
    await q.close();
  }
  // このポータルの使い方（見本）：はじめての設定のあとに1回出る → 6枚 → はじめる → マイページの行からいつでも
  {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    q.on('pageerror', e => errs.push('使い方：' + e.message));
    await q.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); });
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs|unpkg|supabase/, r => r.abort());
    await q.addInitScript(() => { try { localStorage.setItem('tp.setup1', '1'); } catch (e) {} });
    await q.goto('https://thinking-online.com/preview/frgm5syfp9/portal/');
    const shown = await q.waitForSelector('#tut.on', { timeout: 6000 }).then(() => true, () => false);
    if (!shown) bad.push('使い方：はじめて開いた時に出ない');
    else {
      await q.waitForTimeout(500);
      for (const m of await looksAll(q, '#tut', '#tutBody')) bad.push('使い方の表紙：' + m);
      if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-tut0.png') });
      const before = await q.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'tp.tut1').sort().map(k => [k, localStorage.getItem(k)])));
      await q.click('#tutNext');
      const tour = await q.waitForSelector('#tour:not([hidden])', { timeout: 3000 }).then(() => true, () => false);
      if (!tour) bad.push('使い方：「見てみる」で本物の画面の案内が始まらない');
      else {
        const pages = [];
        for (let i = 0; i < 7; i++) {
          await q.waitForTimeout(i === 0 ? 8200 : 4600);   // 指の丸が押し終わるまで（1枚目は、自動で次へ進まないことも確かめる）
          if (i === 0 && !/^1 \//.test(await q.textContent('#tourK'))) bad.push('使い方：「次へ」を押していないのに、次の画面へ進んだ');
          pages.push(await q.evaluate(() => (document.querySelector('.page.on') || {}).id));
          if (i === 5 && !(await q.evaluate(() => !document.querySelector('#vw').hidden))) bad.push('使い方：過去問ポータルが開かない');
          if (i === 6 && !(await q.evaluate(() => document.querySelector('#vw').hidden))) bad.push('使い方：過去問ポータルが閉じないまま次へ進んだ');
          for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(250); for (const m of await q.evaluate(LOOKS, '#tourCard')) bad.push('使い方 ' + (i + 1) + '/7（' + vw + 'px）：' + m); }
          await q.setViewportSize({ width: 390, height: 844 }); await q.waitForTimeout(300);
          if (process.env.SHOT) await q.screenshot({ path: process.env.SHOT.replace('.png', '-tut' + (i + 1) + '.png') });
          if (i < 6) await q.click('#tourNext');
        }
        if (pages.join(',') !== 'p-home,p-todo,p-test,p-room,p-ask,p-home,p-more') bad.push('使い方：案内の画面の順番がちがう（' + pages.join(',') + '）');
        await q.click('#tourNext'); await q.waitForTimeout(300);
        if (!(await q.evaluate(() => document.querySelector('#tour').hidden && document.querySelector('#p-home').classList.contains('on')))) bad.push('使い方：「はじめる」でホームに戻らない');
        const after = await q.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k !== 'tp.tut1').sort().map(k => [k, localStorage.getItem(k)])));
        if (before !== after) { const B = new Map(JSON.parse(before)), A = new Map(JSON.parse(after)); bad.push('使い方：案内を見ただけで記録が変わった（' + [...new Set([...B.keys(), ...A.keys()])].filter(k => B.get(k) !== A.get(k)).join('・') + '）'); }
        if (await q.evaluate(() => document.querySelectorAll('.task.tour-fake').length)) bad.push('使い方：見本のチェックが残っている');
      }
      if (!(await q.evaluate(() => localStorage.getItem('tp.tut1')))) bad.push('使い方：見たことが残らない');
      await q.evaluate(() => { document.querySelector('#tabbar [data-go="more"]').click(); const r = document.querySelector('#tutRow'); r.scrollIntoView(); r.click(); }); await q.waitForSelector('#tut.on', { timeout: 3000 }).catch(() => bad.push('使い方：マイページの行から開けない'));
    }
    await q.close();
  }
  // LINE のつなぎ直しリンク（/app/?relink=…）：つながった時・使えない時の画面（スマホと狭い画面）
  for (const [st, want] of [['ok', 'LINEをつなぎ直しました'], ['used', 'すでに使われています'], ['taken', 'ほかの人として登録']]) {
    const q = await b.newPage({ viewport: { width: 390, height: 760 } });
    q.on('pageerror', e => errs.push('つなぎ直し：' + e.message));
    await q.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
    let sent = null; await q.route('**/.netlify/functions/line-relink', r => { sent = JSON.parse(r.request().postData()); r.fulfill({ json: { status: st, name: '見本 太郎' } }); });
    await q.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.now() + 3600e3, profile: { pid: 'p', role: 'student', name: '見本 太郎', code: 'T0001', grade: '高3' } } }));
    await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => r.fulfill({ json: [] }));
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs|unpkg/, r => r.abort());
    await q.goto('https://thinking-online.com/app/?relink=rl00000000000000000000000000000000000001'); await q.waitForTimeout(900);
    const tx = await q.evaluate(() => document.body.innerText);
    if (!sent || sent.relink !== 'rl00000000000000000000000000000000000001' || !tx.includes(want)) bad.push('つなぎ直し（' + st + '）：画面が違う ' + tx.replace(/\s+/g, ' ').slice(0, 120));
    for (const vw of [390, 320]) { await q.setViewportSize({ width: vw, height: 760 }); await q.waitForTimeout(100); for (const m of await q.evaluate(LOOKS, 'body')) bad.push('つなぎ直し（' + st + '・' + vw + 'px）：' + m); }
    if (st === 'ok') { await q.waitForTimeout(2200); if (q.url().includes('relink=') || (await q.evaluate(() => document.body.innerText)).includes('つなぎ直しました')) bad.push('つなぎ直し：つないだあと、ポータルに進まない'); }
    await q.close();
  }
  // 過去問解説の一覧は2つ（「過去問の棚」。形は kaisetsu/tana.css・動きは kaisetsu/tana.js で共通）：noteに貼る独立したページ（/kaisetsu/・白）と、HPの「過去問解説」タブ（/products・黒と金）。
  // 大学を横に送る・大学の画面・本・リクエストの用紙を、広い画面・スマホ・狭い画面で見る
  for (const [PG, NM] of [['kaisetsu/', '徹底解説の一覧（/kaisetsu/）'], ['products.html', '過去問解説（/products）']]) {
    const q = await b.newPage({ viewport: { width: 1280, height: 844 } });
    q.on('pageerror', e => errs.push(NM + '：' + e.message));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'text/html' });
    });
    await q.route(/script\.google|fonts\.(googleapis|gstatic)|unpkg\.com/, r => r.abort());   // HP のメニュー・フッター（React）は、ほかの検査で見ている
    const look = async (what, sel = 'body') => {   // 今の画面を3つの幅で、下まで見る
      for (const vw of [1280, 390, 320]) {
        await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(200);
        const seen = new Set(), H = sel === 'body' ? await q.evaluate(() => document.body.scrollHeight) : 1;
        for (let y = 0; y < H; y += 600) { if (sel === 'body') await q.evaluate(y => scrollTo(0, y), y); await q.waitForTimeout(40); for (const m of await q.evaluate(LOOKS, sel)) seen.add(m); }
        if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) seen.add('横にスクロールできてしまう');
        for (const m of seen) bad.push(NM + '（' + what + '・' + vw + 'px）：' + m);
      }
      await q.evaluate(() => scrollTo(0, 0));
    };
    const open = async h => { await q.goto('about:blank'); await q.goto('https://thinking-online.com/' + PG + '?mock=' + h); await q.waitForTimeout(500); await q.addStyleTag({ content: '#tana .nav{position:static!important}*{animation:none!important;transition:none!important}.nofab #tana .fab{display:none}' }); await q.evaluate(() => document.body.classList.add('nofab')); };   // いつも見えるリクエストのボタンは、上に浮く物なので別に見る
    const U = encodeURIComponent;
    await open('plan');
    // 止まっている所（見出し・国公立・リクエスト）は下まで、場面は別に1段ずつ見る
    await q.addStyleTag({ content: '.chk #tana .pin,.chk #tana .us{display:none}' }); await q.evaluate(() => document.body.classList.add('chk')); await look('大学の一覧'); await q.evaluate(() => document.body.classList.remove('chk'));
    if ((await q.$$('.bx[data-uni]')).length < 30) bad.push(NM + '：大学の絵が出ない');
    // 絵は切らない（16:9 のまま。塾長 2026/12/25）
    if (await q.evaluate(() => [...document.querySelectorAll('.art')].some(e => { const r = e.getBoundingClientRect(); return r.width && Math.abs(r.width / r.height - 16 / 9) > .03; }))) bad.push(NM + '：大学の絵の縦横の形が変わっている');
    await q.setViewportSize({ width: 390, height: 844 });
    // 強みの場面：下へ動かすと、段ごとに文と紙が変わる。どの段も3つの幅で見る
    const at = (sel, i) => q.evaluate(([sel, i]) => { const s = document.querySelector(sel), H = s.querySelector('.hold'), n = +getComputedStyle(s).getPropertyValue('--n'); scrollTo({ top: s.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(H).top) + (s.offsetHeight - H.offsetHeight) / n * (i + .2), behavior: 'instant' }); }, [sel, i]);
    const seenC = new Set(), stages = [['#how', 5, '強みの場面']];
    for (const [vw, vh] of [[1280, 800], [390, 844], [320, 568]]) {
      await q.setViewportSize({ width: vw, height: vh });
      for (const [sel, n, nm] of stages) {
        const N = Math.min(n, await q.evaluate(sel => +getComputedStyle(document.querySelector(sel)).getPropertyValue('--n'), sel));
        for (let i = 0; i < N; i++) {
          await at(sel, i); await q.waitForTimeout(i ? 420 : 900);   // 1段目は、前の場面から離れた所へ飛ぶので長めに待つ
          if (await q.evaluate(i => document.querySelector('#pg').getAttribute('data-s') !== String(i) || document.querySelector('#pg').getBoundingClientRect().bottom > innerHeight, i)) bad.push(NM + '（' + nm + i + '・' + vw + 'px）：段が進まない・紙が画面からはみ出す');
          for (const m of await q.evaluate(LOOKS, sel + ' .hold')) if (!/重なっている/.test(m)) bad.push(NM + '（' + nm + i + '・' + vw + 'px）：' + m);
        }
      }
    }
    // 私立：1校が1枚の面。次の大学は、指と同じ速さで上に重なる（前の作りは絵が指の約4倍で飛び、はらうと目が回った。塾長 2026/12/25）
    await q.evaluate(() => document.body.classList.remove('nofab'));
    for (const [vw, vh] of [[1280, 800], [390, 844], [390, 660], [320, 568]]) {
      await q.setViewportSize({ width: vw, height: vh }); await q.waitForTimeout(200);
      const go = (i, d) => q.evaluate(([i, d]) => { const s = document.querySelector('#us'), H = s.querySelector('.cd').offsetHeight, T = parseFloat(getComputedStyle(s.querySelector('.nmb')).top); scrollTo({ top: s.getBoundingClientRect().top + scrollY - T + i * H + d, behavior: 'instant' }); }, [i, d]);
      const N = await q.evaluate(() => document.querySelectorAll('#us .cd').length), y = i => q.evaluate(i => document.querySelector('#us .cd[data-i="' + i + '"]').getBoundingClientRect().top, i);
      for (let i = 0; i < N; i++) {
        await go(i, 0); await q.waitForTimeout(120); const nm = NM + '（私立の' + (i + 1) + '枚目・' + vw + '×' + vh + '）：';
        const r = await q.evaluate(i => { const c = document.querySelector('#us .cd[data-i="' + i + '"]'), b = c.querySelector('.see').getBoundingClientRect(), f = document.querySelector('#fab').getBoundingClientRect(), a = c.querySelector('.art').getBoundingClientRect(), z = document.querySelector('#us .nmb').getBoundingClientRect(); return { c: getComputedStyle(c).backgroundColor, see: b.bottom <= innerHeight && b.top > 0, hit: f.width && b.right > f.left && b.bottom > f.top && b.left < f.right && b.top < f.bottom, art: a.top >= z.bottom - 1, on: (document.querySelector('#us .nm .on') || {}).textContent, u: c.querySelector('.see').getAttribute('data-uni') }; }, i);
        seenC.add(r.c); if (!r.see) bad.push(nm + '「大学を見る」が画面に入らない'); if (r.hit) bad.push(nm + 'リクエストのボタンが「大学を見る」に重なる'); if (!r.art) bad.push(nm + '大学の絵が上の帯に隠れる'); if (!r.u.startsWith(r.on)) bad.push(nm + '上の大学名の印が合っていない（' + r.on + '）');
        for (const m of await q.evaluate(LOOKS, '#us .cd[data-i="' + i + '"]')) bad.push(nm + m);
      }
      await go(1, 60); const a = await y(2); await go(1, 160); const b2 = await y(2); if (Math.abs(a - b2 - 100) > 1) bad.push(NM + '（' + vw + 'px）：次の大学が、指と違う速さで動く（100px 動かして ' + (a - b2).toFixed(0) + 'px）');
    }
    await q.setViewportSize({ width: 390, height: 844 }); await q.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await q.waitForTimeout(200);
    // リクエストは、いちばん下まで行かなくても送れる（塾長 2026/12/25）
    if (await q.evaluate(() => { const f = document.querySelector('#fab'), r = f.getBoundingClientRect(); return getComputedStyle(f).visibility !== 'visible' || r.bottom > innerHeight; })) bad.push(NM + '：ページの上で、リクエストのボタンが見えない');
    await q.evaluate(() => document.querySelector('.more').scrollIntoView({ behavior: 'instant' })); await q.waitForTimeout(300); if (await q.evaluate(() => getComputedStyle(document.querySelector('#fab')).visibility) === 'visible') bad.push(NM + '：下のリクエスト欄で、同じボタンが2つ並ぶ');
    await q.evaluate(() => document.body.classList.add('nofab'));
    if (seenC.size < 5) bad.push(NM + '：下へ動かしても、面の色が大学ごとに変わらない');
    for (const u of ['同志社大学', '早稲田大学', '東北大学', '慶應義塾大学']) { await open('plan#/u/' + U(u)); if (!(await q.$('.sh .sp'))) bad.push(NM + '：' + u + 'の本が出ない'); await look(u); }
    // 年度が10年分・12年分に増えても、本が棚からはみ出さない・となりの学部に重ならない（塾長 2026/12/27）
    await open('plan#/u/' + U('慶應義塾大学'));
    for (const vw of [1440, 1280, 980, 768, 390, 320]) {
      await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150);
      const r = await q.evaluate(() => { let out = 0; for (const s of document.querySelectorAll('.sh .bk')) { const a = s.getBoundingClientRect(); for (const b of s.querySelectorAll('.sp:not(.lean)')) { const x = b.getBoundingClientRect(); if (x.right > a.right + 1 || x.left < a.left - 1) out++; } } return { out, max: Math.max(...[...document.querySelectorAll('.sh')].map(s => s.querySelectorAll('.sp').length)) }; });
      if (r.max < 12) bad.push(NM + '：年度が多い時の見本がない'); if (r.out) bad.push(NM + '（' + vw + 'px）：年度が多いと、本が棚からはみ出す（' + r.out + '冊）');
    }
    await open('plan#/u/' + U('早稲田大学'));
    await q.click('.sp:not(.plan)'); await q.waitForTimeout(200);
    if (!/^https:\/\/note\.com\//.test(await q.getAttribute('#sheet a.go', 'href') || '')) bad.push(NM + '：読める本から note に行けない');
    await look('読める本', '#sheet'); const y0 = await q.innerText('#shT'); await q.keyboard.press('ArrowRight'); await q.waitForTimeout(200);
    if ((await q.innerText('#shT')) === y0) bad.push(NM + '：本を送っても、年度が変わらない');
    await q.keyboard.press('Escape'); await q.waitForTimeout(600);
    await q.click('.sp.plan'); await q.waitForTimeout(200); if (!(await q.$('#sheet a.go.ln')) || !(await q.$('#sheet [data-rq]'))) bad.push(NM + '：公開予定の本に、LINE とリクエストの入口がない');
    await look('公開予定の本', '#sheet'); await q.click('#sheet [data-rq]'); await q.waitForTimeout(500); await look('リクエストの用紙', '#sheet');
    await q.click('#sheet [type=submit]'); if (!/学年/.test(await q.innerText('#er'))) bad.push(NM + '：学年を選ばずに送れてしまう');
    await q.check('#sheet input[value="高3"]'); await q.check('#sheet input[value="etc"]'); await q.click('#sheet [type=submit]'); if (!/ほかの年度/.test(await q.innerText('#er'))) bad.push(NM + '：「ほかの年度」を選んで、書かずに送れてしまう'); await q.fill('#rY', '2012〜2016年度'); if (!/お知らせはできません/.test(await q.innerText('#rLh')) || !(await q.$('#sheet .fh a[href*="li"]'))) bad.push(NM + '：LINEの名前の説明か、公式LINEの追加の入口がない'); await q.fill('#rL', 'たろう'); await look('ほかの年度を書く', '#sheet'); await q.click('#sheet [type=submit]'); await q.waitForTimeout(600);
    if (!/1024/.test(await q.innerText('#sheet')) || !/oaMessage/.test(await q.getAttribute('#sheet a.go', 'href') || '')) bad.push(NM + '：リクエストを送っても、受付番号と LINE のボタンが出ない');
    { const t = await q.innerText('#ms'), h = decodeURIComponent(await q.getAttribute('#sheet a.go', 'href')); if (!/受付番号：1024/.test(t) || !/2012〜2016年度/.test(t) || !/学年：高3/.test(t) || !/LINEの名前：たろう/.test(t) || !h.includes(t.trim())) bad.push(NM + '：見せている文と、LINE に入る文が違う・足りない'); }
    await look('リクエストの受付', '#sheet');
    // ひとっ飛び：検索欄の下のボタン・大学名の一覧・まとまりの言葉や略した呼び方での検索（塾長 2026/12/25）
    await open('plan'); await q.setViewportSize({ width: 390, height: 844 });
    for (const [k, sel] of [['国公立', '.grp'], ['関関同立', '#us .nmb']]) {
      await q.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await q.click('#jp button:has-text("' + k + '")'); await q.waitForTimeout(900);
      const r = await q.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(); return [b.top, document.querySelector('#navIn .on').textContent]; }, sel);
      if (r[0] < -60 || r[0] > 200 || r[1] !== k) bad.push(NM + '：「' + k + '」のボタンで、そこへ飛べない（' + r + '）');
    }
    await q.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (const [w, u, min] of [['国公立', '千葉大学', 20], ['阪大', '大阪大学', 1], ['東北大', '東北大学', 1]]) {
      await q.fill('#q', w); await q.waitForTimeout(400); const t = await q.innerText('#list');
      if (!t.includes(u.replace(/大学$/, '')) || (min > 1 && ((await q.$$('#list .bx')).length < min || /早稲田/.test(t)))) bad.push(NM + '：「' + w + '」でさがせない');
      if (w === '国公立') await look('国公立でさがす');
    }
    await q.fill('#q', ''); await q.waitForTimeout(400); await q.click('#jp [data-pick]'); await q.waitForTimeout(400); await look('大学名の一覧', '#sheet');
    if ((await q.$$('#sheet .pu')).length < 30) bad.push(NM + '：大学名の一覧に、大学がそろっていない');
    await q.fill('#pq', '千葉'); await q.keyboard.press('Enter'); await q.waitForTimeout(700);
    if (decodeURIComponent(new URL(q.url()).hash) !== '#/u/千葉大学' || !(await q.$('.sh .sp'))) bad.push(NM + '：大学名の一覧から、大学のページへ移れない');
    await q.click('.oth'); await q.waitForTimeout(400); if (!(await q.$('#sheet .pu[aria-current]'))) bad.push(NM + '：大学のページから、ほかの大学をさがせない');
    for (const [h, w] of [['fail', '取れない時'], ['empty', 'まだない時']]) { await open(h); await q.addStyleTag({ content: '#tana .pin{display:none!important}' }); await look(w); }
    await q.close();
  }
  // 過去問ポータル（/kakomon-portal/?preview=1 の見本）：問題集の表紙（大学の写真＋紺の札）、徹底解説の年度、徹底解説だけの問題集。下へ動かすと上の帯に今の問題集
  {
    const q = await b.newPage({ viewport: { width: 1280, height: 900 } });
    q.on('pageerror', e => errs.push('過去問ポータル：' + e.message));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'text/html' });
    });
    await q.route(/script\.google|fonts\.(googleapis|gstatic)|static\.line|liff/, r => r.abort());
    // 大学の一覧・大学のページ・検索（塾長 2026/12/25：開いてすぐ見つかる・年度を1回押すだけで開く）
    {
      const go = async (h, r) => { await q.goto('about:blank'); await q.goto('https://thinking-online.com/kakomon-portal/?preview=1' + (r ? '&role=' + r : '') + '#/' + h); await q.waitForTimeout(400); };
      const see = async what => { for (const vw of [1280, 390, 320]) {
        await q.setViewportSize({ width: vw, height: 844 }); await q.evaluate(() => { document.querySelector('#find').style.position = document.querySelector('.top').style.position = 'static'; }); await q.waitForTimeout(150);
        const seen = new Set(), H = await q.evaluate(() => document.body.scrollHeight); for (let y = 0; y < H; y += 700) { await q.evaluate(y => scrollTo(0, y), y); await q.waitForTimeout(30); for (const m of await q.evaluate(LOOKS, 'body')) seen.add(m); }
        if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) seen.add('横にスクロールできてしまう');
        for (const m of seen) bad.push('過去問ポータル（' + what + '・' + vw + 'px）：' + m);
      } await q.setViewportSize({ width: 390, height: 844 }); await q.evaluate(() => { document.querySelector('#find').style.position = document.querySelector('.top').style.position = ''; scrollTo(0, 0); }); };
      await go(''); await see('大学の一覧');
      if (await q.evaluate(() => document.querySelector('#q').getBoundingClientRect().top > 200)) bad.push('過去問ポータル：開いた時に、検索が上に見えない');
      if ((await q.$$('.tl')).length < 35) bad.push('過去問ポータル：大学の一覧に、大学がそろっていない');
      if (await q.evaluate(() => [...document.querySelectorAll('.pic')].some(e => { const r = e.getBoundingClientRect(); return r.width && Math.abs(r.width / r.height - 16 / 9) > .03; }))) bad.push('過去問ポータル：大学の絵の縦横の形が変わっている');
      // グループを押すと、その大学だけになる。次に開いた時も同じグループ。押す所が動かない（塾長 2026/12/25：動きより、探しやすさ）
      for (const [g, u] of [['国公立', '千葉大学'], ['早慶', '慶應義塾大学']]) { await go(''); await q.click('.gt button:has-text("' + g + '")'); await q.waitForTimeout(150); const n = await q.$$eval('.grp h2', a => a.map(e => e.textContent)); if (n.length !== 1 || !n[0].startsWith(g) || !(await q.$('.tl[data-uni="' + u + '"]'))) bad.push('過去問ポータル：「' + g + '」で、その大学だけにならない'); await see('大学の一覧・' + g); }
      await go(''); if ((await q.$$('.grp')).length !== 1) bad.push('過去問ポータル：選んだグループを、次に開いた時に覚えていない');
      if (/translate:/.test(fs.readFileSync(ROOT + '/kakomon-portal/index.html', 'utf8'))) bad.push('過去問ポータル：本や札が動く見た目が残っている');
      await q.click('.gt button:has-text("すべて")'); await q.evaluate(() => scrollTo(0, 1500)); await q.waitForTimeout(150); const y0 = await q.evaluate(() => scrollY); await q.click('.tl[data-uni="千葉大学"]'); await q.waitForTimeout(300);
      if (!(await q.$('.shf .sp'))) bad.push('過去問ポータル：前期だけの大学を押しても、年度の本が出ない');
      await q.goBack(); await q.waitForTimeout(300); if (y0 < 500 || Math.abs(await q.evaluate(() => scrollY) - y0) > 4) bad.push('過去問ポータル：大学のページから戻ると、一覧の同じ所に戻らない');
      await go('u/' + encodeURIComponent('明治大学')); await see('大学のページ');
      // 大学 → 学部 → 年度の3段。学部を押すと、その学部だけのページ（塾長 2026/12/25）
      if ((await q.$$('.fbk')).length !== 3 || await q.$('.sp')) bad.push('過去問ポータル：大学のページに、学部の本だけが並んでいない');
      await q.click('.fbk:has-text("法学部")'); await q.waitForTimeout(300); if (!/#\/b\/b0003$/.test(q.url()) || (await q.innerText('.bc-n')).trim() !== '法学部') bad.push('過去問ポータル：学部を押しても、その学部のページへ行かない'); await see('学部のページ');
      await q.click('.sp:has-text("2025")'); await q.waitForTimeout(300); if (await q.evaluate(() => document.querySelector('#viewer').hidden)) bad.push('過去問ポータル：年度を押しても、解説が開かない');
      await go(''); for (const [w, u, y] of [['早稲田政経 2024', '政治経済学部', '2024'], ['明治 商', '商学部', ''], ['阪大', '大阪大学', ''], ['国公立', '千葉', '']]) { await q.fill('#q', w); await q.waitForTimeout(250); const t = await q.innerText('#app'); if (!t.includes(u) || (y && (await q.innerText('.sp.hit b')).trim() !== y)) bad.push('過去問ポータル：「' + w + '」でさがせない'); }
      await q.fill('#q', '明治'); await q.waitForTimeout(250); await see('検索の結果'); await q.fill('#q', 'ああああ'); await q.waitForTimeout(250); await see('見つからない時');
      // 本棚：年度の背表紙と、大問別問題集の表紙。問題集の箱から、問題集の棚へ
      await go(''); await q.fill('#q', '早稲田'); await q.waitForTimeout(250); if ((await q.$$('.fbk')).length < 5) bad.push('過去問ポータル：大学だけでさがした時に、学部の本が並ばない'); await see('検索・大学だけ'); await q.fill('#q', '明治 法'); await q.waitForTimeout(250); await q.click('.shf .bxs'); await q.waitForTimeout(300); if (!/#\/b\/b0003\/mon$/.test(q.url()) || await q.evaluate(() => { const t = document.querySelector('#sec-m').getBoundingClientRect().top; return t < 0 || t > 400; })) bad.push('過去問ポータル：問題集の箱から、問題集の棚へ移れない');
      await q.click('.cvs .ck'); await q.waitForTimeout(150); if (!(await q.$('.cvs .ck.on')) || !(await q.$('#prog-m .bar'))) bad.push('過去問ポータル：「やった」が付かない・進み具合が出ない');
      await see('問題集のページ'); if (await q.evaluate(() => [...document.querySelectorAll('.bo')].some(e => e.scrollHeight > e.clientHeight + 1))) bad.push('過去問ポータル：問題集の名前が表紙からはみ出す');
      await go('u/' + encodeURIComponent('明治大学'), 'guest'); await see('未購入者の大学のページ'); await go('b/b0003', 'guest'); await see('未購入者の学部のページ'); if (await q.$('.sp:not([disabled])')) bad.push('過去問ポータル：未購入者に、年度のボタンが押せる');
    }
    const PV = { 'b/b0003/kaisetsu': '明治 法学部の徹底解説', 'b/b0013': '徹底解説だけの問題集', 'b/b0011': '対策問題集' };
    for (const h of Object.keys(PV)) {
      await q.setViewportSize({ width: 1280, height: 844 });
      await q.goto('https://thinking-online.com/kakomon-portal/?preview=1#/' + h); await q.waitForTimeout(500);
      if (!(await q.$('#bcard .bc-n'))) bad.push('過去問ポータル（' + PV[h] + '）：問題集の表紙が出ない');
      if (h !== 'b/b0011' && (await q.$$('.shf .sp')).length < 2) bad.push('過去問ポータル（' + PV[h] + '）：徹底解説の年度が出ない');
      for (const vw of [390, 320]) {
        await q.setViewportSize({ width: vw, height: 844 }); await q.evaluate(() => scrollTo(0, document.body.scrollHeight)); await q.waitForTimeout(300);
        const w = await q.evaluate(() => { const e = document.querySelector('#where'); return e && e.classList.contains('on') ? { t: e.innerText, over: e.scrollWidth > e.clientWidth + 1 } : null; });
        if (!w && await q.evaluate(() => document.querySelector('#bcard').getBoundingClientRect().bottom > 40)) continue;   // 短いページは、見出しがずっと見えている
        if (!w) bad.push('過去問ポータル（' + PV[h] + '・' + vw + 'px）：下へ動かしても、上の帯に問題集の名前が出ない');
        else if (w.over) bad.push('過去問ポータル（' + PV[h] + '・' + vw + 'px）：上の帯の名前がはみ出す');
        for (const m of await q.evaluate(LOOKS, '#where')) bad.push('過去問ポータル（' + PV[h] + '・上の帯・' + vw + 'px）：' + m);
      }
      await q.evaluate(() => { scrollTo(0, 0); document.querySelector('.top').style.position = 'static'; });
      for (const vw of [1280, 390, 320]) {
        await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150);
        const seen = new Set();
        for (const m of await q.evaluate(LOOKS, '#bcard')) seen.add(m);
        if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) seen.add('横にスクロールできてしまう');
        for (const m of seen) bad.push('過去問ポータル（' + PV[h] + '・表紙・' + vw + 'px）：' + m);
      }
    }
    await q.close();
  }
  // タスクボードの入口（/app/tasks/）：LINE でログインして、タスクボード専用の通行証を、別のアドレスにある画面へ渡すだけ。
  // 画面そのものは別のリポジトリ（thinking-online/taskboard）にあり、そちらの check.js が調べる。ここに塾生ポータルの通行証を渡す道が無いことも見る
  {
    const NOW = '2026-12-08T10:00:00+09:00', BOARD = 'https://thinking-taskboard.netlify.app/', TID = '00000000-0000-4000-8000-000000000007';
    const OK = { status: 'ok', session: 'h.b.s', expiresAt: Date.parse(NOW) + 12 * 3600e3, profile: { id: 'rui', name: 'るい', role: 'taskboard' } };
    const open = async (mode, url, tag) => {
      const q = await b.newPage({ viewport: { width: 390, height: 844 } }); q.on('pageerror', e => errs.push(tag + '：' + e.message));
      await q.clock.setFixedTime(new Date(NOW));
      await q.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); });
      await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){}}' }));
      const st = { auth: [], portal: 0, data: 0, board: [] };
      await q.route('**/.netlify/functions/taskboard-auth', r => { st.auth.push(JSON.parse(r.request().postData())); mode === 'error' ? r.fulfill({ status: 500, json: { status: 'error' } }) : r.fulfill({ json: mode === 'ok' ? OK : { status: mode } }); });
      await q.route('**/.netlify/functions/auth-line', r => { st.portal++; r.fulfill({ json: { status: 'new' } }); });
      await q.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => { st.data++; r.fulfill({ status: 403, json: {} }); });
      await q.route(BOARD + '**', r => { st.board.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<title>board</title><p>タスクボードの画面（見本）</p>' }); });
      await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
      await q.addInitScript(() => { try { if (location.hostname === 'thinking-online.com' && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('tp.sess', JSON.stringify({ token: 'PORTAL.SECRET.TOKEN', exp: Date.now() + 3600e3, profile: { pid: 'x', role: 'staff', name: '見本 先生' } })); } } catch (e) {} });   // 塾生ポータルにログイン済みの塾長でも
      await q.goto(url); await q.waitForTimeout(900);
      return [q, st];
    };
    {   // 名簿にいる人：招待の合言葉を受け口へ送り、通行証と「開こうとしていたタスク」だけを、画面のアドレスへ渡す
      const [q, st] = await open('ok', 'https://thinking-online.com/app/tasks/?invite=' + 'a'.repeat(64) + '#task-' + TID, 'タスクボードの入口');
      const u = q.url(), m = /^https:\/\/thinking-taskboard\.netlify\.app\/#s=([A-Za-z0-9_-]+)&task=([0-9a-f-]+)$/.exec(u);
      if (!st.auth.length || st.auth[0].invite !== 'a'.repeat(64)) bad.push('タスクボードの入口：招待の合言葉をログインの受け口に送っていない');
      if (!m) bad.push('タスクボードの入口：ログインの後、画面のアドレスへ送っていない（' + u.slice(0, 90) + '）');
      else { const v = JSON.parse(Buffer.from(m[1], 'base64url').toString()); if (v.token !== 'h.b.s' || v.exp !== OK.expiresAt || v.profile.id !== 'rui' || m[2] !== TID) bad.push('タスクボードの入口：渡した通行証・タスクが違う ' + JSON.stringify(v)); }
      if (/PORTAL|invite|aaaa/.test(u)) bad.push('タスクボードの入口：画面のアドレスに、塾生ポータルの通行証や招待の合言葉が混ざっている');
      if (st.board.some(x => /[?]|PORTAL/.test(x))) bad.push('タスクボードの入口：画面のサーバーに、余計な中身を送っている ' + st.board[0].slice(0, 90));
      if (st.portal) bad.push('タスクボードの入口：塾生ポータルのログイン（auth-line）を呼んでいる');
      if (st.data) bad.push('タスクボードの入口：データベースを読もうとしている');
      await q.close();
    }
    for (const [mode, word] of [['new', '招待リンク'], ['used', '使用済み'], ['error', 'ログインできませんでした']]) {   // 入れない時：その場で理由を出す。画面のアドレスへは送らない
      const tag = 'タスクボードの入口（' + mode + '）', [q, st] = await open(mode, 'https://thinking-online.com/app/tasks/', tag);
      const tx = await q.evaluate(() => document.body.innerText);
      if (!q.url().startsWith('https://thinking-online.com/app/tasks/') || st.board.length) bad.push(tag + '：入れない人を、画面のアドレスへ送っている');
      if (!tx.includes(word)) bad.push(tag + '：断りの画面が出ていない ' + tx.slice(0, 80).replace(/\n/g, ' '));
      for (const vw of [1440, 390, 320]) { await q.setViewportSize({ width: vw, height: 800 }); await q.waitForTimeout(150); for (const msg of await q.evaluate(LOOKS, '#gate')) bad.push(tag + '（' + vw + 'px）：' + msg); if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(tag + '（' + vw + 'px）：横にスクロールできてしまう'); }
      await q.close();
    }
    {   // LINE のログインの後、LINE は /app/?liff.state=/tasks/… に戻してくる。塾生ポータルを開かず、入口へ送り返して、そのまま画面へ進む
      const [q, st] = await open('ok', 'https://thinking-online.com/app/?liff.state=' + encodeURIComponent('/tasks/?invite=' + 'b'.repeat(64)) + '&code=c&state=s&liffClientId=2010454771', 'タスクボードの入口（LINEからの戻り）');
      if (!q.url().startsWith(BOARD + '#s=')) bad.push('タスクボード：LINE のログインから戻った時に、タスクボードへ進まない（' + q.url().slice(0, 90) + '）');
      if (!st.auth.length || st.auth[0].invite !== 'b'.repeat(64)) bad.push('タスクボード：LINE のログインから戻った時に、招待の合言葉が届いていない');
      if (st.portal) bad.push('タスクボード：LINE のログインから戻った時に、塾生ポータルのログインを呼んでいる');
      await q.close();
    }
  }
  await b.close();
  if (errs.length) bad.push('エラー：' + errs.join(' / '));
  if (bad.length) { console.error('本番に見本が出ています\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('本番のポータル：見本の名前・数字は出ていません（5つのタブ）／シンクは AI の口につながっています');
})();
