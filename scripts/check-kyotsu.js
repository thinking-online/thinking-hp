#!/usr/bin/env node
/*
 * 共通テスト講座ポータル（/app/kyotsu/）の画面を、申込 → 入金案内 → 報告（2段階）→ 確認中 → 本編 → スタッフ まで開いて確かめる。
 *   node scripts/check-kyotsu.js
 * サーバー（netlify/functions/kyotsu）と LINE はにせもので置きかえる。見た目の決まりは check-app.js の LOOKS をそのまま使う。
 * 塾生ポータルのログインに触らないこと（liff.logout を呼ばない・塾生ポータルの通行証を使わない）もここで見る。
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';   // 画面の写真を残す場所（なければ撮らない）
const shot = async (q, name, full = true) => { if (SHOTS) await q.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: full }); };
const src = fs.readFileSync(path.join(__dirname, 'check-app.js'), 'utf8');
const LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 'const LOOKS = '.length, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');

const BANK = { bank: '見本銀行', bankCode: '0000', branch: '見本支店', branchCode: '000', type: '普通', number: '0000000', holder: 'ミホン', note: '※振込手数料はご家庭にてご負担をお願いいたします。' };
const CFG = { title: '共通テスト英語リーディング講座', price: 19800, bank: BANK, cardUrl: 'https://buy.stripe.com/test_x', dueDays: 3, perks: [], confirmHours: 24 };
const LESSONS = [...Array(8)].map((_, i) => ({ n: i + 1, video: 'https://utage-system.com/video/x', slides: '/lesson/pdf/kyotsu-q5-slides.pdf', ps: [['2026年本試験', 'ダンス部の衣装', '/lesson/pdf/2026-main-q1.pdf', '/lesson/x.html'], ['2026年追試験', 'ホブストンの校外学習とても長い題名', '/lesson/pdf/a.pdf', '/lesson/x.html'], ['2025年本試験', '熱帯魚の水槽', '/lesson/pdf/b.pdf', '/lesson/x.html']] }));
const MATERIALS = [{ f: 'core.pdf', t: '絶対おさえる 英単語・熟語', d: '5セット以上に出た単語341・熟語84' }, { f: 'freq.pdf', t: '頻出順 英単語・熟語（全部）', d: '10セットに出た語を、出た回数の多い順に' }];
const FREE = { sets: ['2022本', '2022追'], words: [...Array(18)].map((_, i) => ({ id: i + 1, w: 'word' + i, ja: '意味' + i, lv: 2, s: Array(10).fill(1) })), idioms: [{ id: 1, w: 'take part in', ja: '参加する', s: Array(10).fill(1) }], free: true };
const ME0 = { full: false, staff: false, via: 'apply', lineName: 'みほん', picture: '', appNo: null, name: '', kana: '', grade: '', examYear: null, target: '', payer: '', payMethod: null, status: 'none' };
const LIST = [
  { id: '00000000-0000-0000-0000-000000000001', app_no: '48213', name: '見本 花子', kana: 'ミホン ハナコ', grade: '高3', exam_year: 2027, target: '早稲田大学 商学部', payer: '', pay_method: 'bank', status: 'reported', applied_at: '2026-12-13T10:00:00Z', reported_at: '2026-12-14T01:00:00Z', report: { method: 'bank', day: '2026-12-14', payer: '48213 ミホンハナコ' }, staff_memo: '', line_name: 'はなこ', progressAt: null },
  { id: '00000000-0000-0000-0000-000000000002', app_no: '90377', name: '見本 次郎', kana: 'ミホン ジロウ', grade: '高2', exam_year: 2028, target: '', payer: 'ミホン イチロウ', pay_method: 'bank', status: 'applied', applied_at: '2026-12-13T11:00:00Z', reported_at: null, report: {}, staff_memo: '', line_name: 'じろう', progressAt: null },
  { id: '00000000-0000-0000-0000-000000000003', app_no: '13579', name: '見本 三郎', kana: 'ミホン サブロウ', grade: '既卒', exam_year: 2027, target: '', payer: '', pay_method: 'card', status: 'paid', applied_at: '2026-12-13T12:00:00Z', reported_at: '2026-12-13T12:10:00Z', report: { method: 'card' }, paid_at: '2026-12-13T13:00:00Z', staff_memo: '', line_name: 'さぶろう', progressAt: '2026-12-14T00:00:00Z' },
];

(async () => {
  const b = await chromium.launch(), bad = [], errs = [];
  async function open(state, url, opts = {}) {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    q.on('pageerror', e => errs.push(state + '：' + e.message));
    await q.clock.setFixedTime(new Date('2026-12-14T08:30:00+09:00'));
    const log = { logout: 0, ops: [], portal: 0 };
    await q.exposeFunction('__logout', () => { log.logout++; });
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.css') ? 'text/css' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),login(){},logout(){window.__logout()},isInClient:()=>false}' }));
    await q.route('**/.netlify/functions/auth-line', r => { log.portal++; r.fulfill({ json: {} }); });
    let me = Object.assign({}, ME0, opts.me || {});
    await q.route('**/.netlify/functions/kyotsu', r => {
      const body = JSON.parse(r.request().postData() || '{}'); log.ops.push(body);
      const st = () => me.full ? { me, cfg: { title: CFG.title, perks: [] }, lessons: LESSONS, materials: MATERIALS } : { me, cfg: CFG };
      if (body.op === 'login') return r.fulfill({ json: Object.assign({ status: 'ok', session: 'k.s.t', expiresAt: new Date(Date.now() + 3600e3).toISOString(), progress: opts.progress || null }, st()) });
      if (body.op === 'apply') { me = Object.assign({}, me, { appNo: '48213', name: body.name, kana: body.kana, grade: body.grade, examYear: body.exam_year, target: body.target, payer: body.payer, payMethod: body.pay_method, status: 'applied', appliedAt: '2026-12-13T23:30:00Z' }); return r.fulfill({ json: st() }); }
      if (body.op === 'report') { me = Object.assign({}, me, { status: 'reported', reportedAt: '2026-12-13T23:40:00Z', report: { method: body.method, day: body.day, payer: body.payer } }); return r.fulfill({ json: st() }); }
      if (body.op === 'unreport') { me = Object.assign({}, me, { status: 'applied' }); return r.fulfill({ json: st() }); }
      if (body.op === 'me') return r.fulfill({ json: st() });
      if (body.op === 'data') return r.fulfill({ json: FREE });
      if (body.op === 'list' || body.op === 'paid') return r.fulfill({ json: { list: LIST } });
      if (body.op === 'codes') return r.fulfill({ json: { codes: [{ code: 'ABCD2345', memo: '振込名義がちがう人', usedAt: null, off: false }, { code: 'WXYZ6789', memo: '', usedAt: '2026-12-13T00:00:00Z', usedBy: '見本 花子', off: false }] } });
      if (body.op === 'cfg') return r.fulfill({ json: { cfg: CFG } });
      if (body.op === 'save') return r.fulfill({ json: { ok: true, at: new Date().toISOString() } });
      return r.fulfill({ json: {} });
    });
    // PDF を描く部品（pdf.js）：PDFJS に置き場（pdfjs-dist の build）があればそこから。なければネットから
    if (process.env.PDFJS) await q.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(process.env.PDFJS, path.basename(new URL(r.request().url()).pathname))) }));
    await q.route(/fonts\.(googleapis|gstatic)|cloudfront|utage|stripe/, r => r.abort());
    await q.goto(url || 'https://thinking-online.com/app/kyotsu/');
    await q.waitForSelector(opts.wait || '.band', { timeout: 10000 });
    await q.waitForTimeout(300);
    return [q, log];
  }
  async function looks(q, tag, root) {
    for (const vw of [390, 320]) {
      await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150);
      const H = await q.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 600) { await q.evaluate(y => window.scrollTo(0, y), y); await q.waitForTimeout(40); for (const m of await q.evaluate(LOOKS, root || '#app')) bad.push(tag + '（' + vw + 'px）：' + m); }
      await q.evaluate(() => window.scrollTo(0, 0));
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push(tag + '（' + vw + 'px）：横にスクロールできてしまう');
    }
    await q.setViewportSize({ width: 390, height: 844 });
  }
  async function looksIn(q, tag, sel, body) {
    for (const vw of [390, 320]) {
      await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(150);
      const H = await q.evaluate(s => { const e = document.querySelector(s); return e ? e.scrollHeight : 0; }, body);
      for (let y = 0; y < Math.max(H, 1); y += 500) { await q.evaluate(([s, y]) => { const e = document.querySelector(s); if (e) e.scrollTop = y; }, [body, y]); await q.waitForTimeout(40); for (const m of await q.evaluate(LOOKS, sel)) bad.push(tag + '（' + vw + 'px）：' + m); }
    }
    await q.setViewportSize({ width: 390, height: 844 });
  }

  // 1. 申込フォーム → 送る → 入金案内
  {
    const [q, log] = await open('申込', null, { wait: '#fm' });
    await looks(q, '申込フォーム'); await shot(q, '1_申込');
    if (!(await q.isDisabled('#go'))) bad.push('申込フォーム：何も入れていないのに送れる');
    await q.fill('#f-name', '見本 花子'); await q.fill('#f-kana', 'みほん はなこ'); await q.click('#f-target'); await q.click('[data-g="高2"]');
    if ((await q.inputValue('#f-kana')) !== 'ミホン ハナコ') bad.push('申込フォーム：ひらがなのフリガナがカタカナに直らない');
    if (!(await q.$('[data-y="2028"][aria-pressed="true"]'))) bad.push('申込フォーム：高2 で 2028年が選ばれない');
    if (!(await q.isDisabled('#go'))) bad.push('申込フォーム：特商法を読んだ印なしで送れる');
    await q.check('#f-agree');
    if (await q.isDisabled('#go')) bad.push('申込フォーム：全部入れたのに送れない');
    await q.click('#go'); await q.waitForSelector('#payCard');
    const ap = log.ops.find(o => o.op === 'apply');
    if (!ap || ap.exam_year !== 2028 || ap.kana !== 'ミホン ハナコ') bad.push('申込フォーム：送った中身がちがう ' + JSON.stringify(ap));
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['48213', '19,800', '12月17日', 'コピー', '振り込みました', '2028年 共通テスト']) if (!tx.includes(w)) bad.push('入金案内：「' + w + '」が出ていない');
    await looks(q, '入金案内'); await shot(q, '2_入金案内');
    // 振り込みました：1段目は印をつけるまで進めない → 2段目で送る
    await q.click('#repGo'); await q.waitForSelector('.pop.on'); await q.waitForTimeout(300);
    await looksIn(q, '報告1/2', '.pop', '.pop'); await q.check('#r-ok'); await shot(q, '3_報告1', false); await q.uncheck('#r-ok');
    if (!(await q.isDisabled('#r-next'))) bad.push('報告1/2：「もう振り込みました」の印なしで進める');
    if (log.ops.some(o => o.op === 'report')) bad.push('報告：1段目で送ってしまっている');
    await q.check('#r-ok'); await q.click('#r-next'); await q.waitForSelector('#r-send');
    await looksIn(q, '報告2/2', '.pop', '.pop'); await shot(q, '4_報告2', false);
    if (log.ops.some(o => o.op === 'report')) bad.push('報告：2段目の「送る」を押す前に送っている');
    await q.click('#r-send'); await q.waitForSelector('.pulse'); await q.waitForTimeout(400);
    const rp = log.ops.filter(o => o.op === 'report');
    if (rp.length !== 1 || rp[0].payer !== '48213 ミホンハナコ') bad.push('報告：送った中身がちがう ' + JSON.stringify(rp));
    await looks(q, '確認中'); await shot(q, '5_確認中');
    // 体験：絶対語チェック
    await q.click('#tqGo'); await q.waitForSelector('.q .word');
    await looksIn(q, '絶対語チェック', '#trial', 'body'); if (SHOTS) await (await q.$('#trial')).screenshot({ path: path.join(SHOTS, '6_絶対語チェック.png') });
    if (log.logout) bad.push('申込〜報告：liff.logout を呼んでいる（塾生ポータルのログインが消える）');
    if (log.portal) bad.push('申込〜報告：塾生ポータルのログイン（auth-line）を呼んでいる');
    await q.close();
  }
  // 2. 本編（全部ひらいた人）・お祝い・講義・スタッフ
  {
    const [q, log] = await open('本編', null, { me: Object.assign({}, ME0, { full: true, staff: true, via: 'staff', name: '見本 先生', appNo: null }), progress: { lessons: { '1v': 1, '1s': 1, '1p0': 1 }, vocab: { w: { w1: { b: 3 }, w2: { b: 4 } } } } });
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['第1問', '第8問', '単語帳をひらく', 'おわった大問', '覚えた語', '今日の復習', '本番', '絶対おさえる']) if (!tx.includes(w)) bad.push('本編：「' + w + '」が出ていない');
    await looks(q, '本編'); await shot(q, '7_本編');
    await q.click('.lc[data-open="2"]'); await q.waitForSelector('.sheet.on'); await q.waitForTimeout(350);
    await looksIn(q, '講義（第2問）', '.sheet', '.sheet .body'); await shot(q, '8_講義', false);
    // スライド：埋め込みの PDF ではなく、ページを絵にして並べる（LINE の中のブラウザで崩れないように）
    await q.click('.sheet [data-mark="2s"]');
    await q.waitForSelector('.sheet:last-of-type .pv-pg canvas', { timeout: 15000 }).catch(() => bad.push('スライド：ページの絵が出ない'));
    const pv = await q.evaluate(() => { const s = [...document.querySelectorAll('.sheet')].pop(); return { iframe: !!s.querySelector('iframe'), pages: s.querySelectorAll('.pv-pg').length, cnt: (s.querySelector('.pv-cnt') || {}).textContent || '', w: s.querySelector('.pv-pg').getBoundingClientRect().width }; });
    if (pv.iframe) bad.push('スライド：埋め込み（iframe）で開いている');
    if (pv.pages < 2 || !/^1 \/ \d+ ページ$/.test(pv.cnt)) bad.push('スライド：ページ数の表示がおかしい ' + JSON.stringify(pv));
    if (pv.w < 340) bad.push('スライド：ページが画面の幅に広がっていない ' + pv.w);
    await q.waitForTimeout(1200); await shot(q, '8b_スライド', false);
    await looksIn(q, 'スライド', '.sheet:last-of-type', '.sheet:last-of-type .body');
    await q.evaluate(() => { [...document.querySelectorAll('.sheet')].pop().querySelector('.body').scrollTop = 0; }); await q.waitForTimeout(1500);
    if (await q.evaluate(() => !document.querySelector('.sheet:last-of-type .pv-pg canvas'))) bad.push('スライド：上にもどった時にページの絵が描き直されない');
    await q.click('.sheet:last-of-type [data-close]'); await q.waitForTimeout(400);
    await q.click('.sheet .tick[data-k="2v"]'); await q.waitForTimeout(800);
    const sv = log.ops.filter(o => o.op === 'save').pop();
    if (!sv || !sv.lessons || !sv.lessons['2v']) bad.push('講義：「見た」が残らない');
    await q.click('.sheet [data-close]'); await q.waitForTimeout(400);
    await q.click('#staffGo'); await q.waitForSelector('.ap'); await q.waitForTimeout(350);
    const stx = await q.evaluate(() => document.querySelector('.sheet').innerText);
    for (const w of ['48213', '入金を確認した', '48213 ミホンハナコ']) if (!stx.includes(w)) bad.push('スタッフ：「' + w + '」が出ていない');
    await looksIn(q, 'スタッフ（報告あり）', '.sheet', '.sheet .body'); await shot(q, '9_スタッフ', false);
    for (const t of ['applied', 'paid', 'cfg']) {
      await q.click('.sheet .tabs [data-t="' + t + '"]'); await q.waitForTimeout(400);
      await looksIn(q, 'スタッフ（' + t + '）', '.sheet', '.sheet .body');
    }
    if (log.logout) bad.push('本編：liff.logout を呼んでいる');
    await q.close();
  }
  // 3. 入金が確かめられた時：お祝いが1回だけ出る
  {
    const q0 = await b.newPage();
    const [q] = await open('お祝い', null, { me: Object.assign({}, ME0, { full: true, via: 'apply', status: 'paid', appNo: '48213', name: '見本 花子', examYear: 2027 }) });
    await q.close(); await q0.close();
  }
  // 4. 塾生ポータルの中（?in=portal）：LINE を自分で開かず、まずポータルの通行証で入る。もらえない時は、ポータルから IDトークンをもらう
  for (const answers of [true, false]) {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    let liffLoaded = 0, gotLogin = null, gotPortal = null;
    const host = '<iframe id="f" src="/app/kyotsu/?in=portal" style="width:390px;height:800px"></iframe><script>addEventListener("message",e=>{if(!e.data)return;' +
      (answers ? 'if(e.data.type==="ky-need-session")e.source.postMessage({type:"ky-session",token:"portal-sess"},location.origin);' : '') +
      'if(e.data.type==="kp-need-token")e.source.postMessage({type:"kp-token",token:"from-portal"},location.origin)})</script>';
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url());
      if (u.pathname === '/host.html') return r.fulfill({ contentType: 'text/html', body: host });
      let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await q.route('https://static.line-scdn.net/**', r => { liffLoaded++; r.fulfill({ contentType: 'text/javascript', body: '' }); });
    await q.route('**/.netlify/functions/kyotsu', r => { const bd = JSON.parse(r.request().postData()); if (bd.op === 'login') gotLogin = bd.idToken; if (bd.op === 'login_portal') gotPortal = r.request().headers().authorization; r.fulfill({ json: { status: 'ok', session: 's', expiresAt: new Date(Date.now() + 3600e3).toISOString(), me: Object.assign({}, ME0), cfg: CFG } }); });
    await q.goto('https://thinking-online.com/host.html'); await q.waitForTimeout(answers ? 1500 : 6000);
    if (answers && gotPortal !== 'Bearer portal-sess') bad.push('ポータルの中：ポータルの通行証で入っていない');
    if (answers && gotLogin) bad.push('ポータルの中：通行証があるのに LINE のログインも使っている');
    if (!answers && gotLogin !== 'from-portal') bad.push('ポータルの中（通行証なし）：塾生ポータルから IDトークンをもらっていない');
    if (liffLoaded) bad.push('ポータルの中：LINE（LIFF）を自分で読み込んでいる');
    if (answers) {
      // 2回目に開く時：サーバーが遅くても、前の画面をすぐ出す（ログインし直さない）
      let logins = 0; await q.unroute('**/.netlify/functions/kyotsu');
      await q.route('**/.netlify/functions/kyotsu', async r => { const bd = JSON.parse(r.request().postData()); if (/login/.test(bd.op)) logins++; await new Promise(z => setTimeout(z, 3000)); r.fulfill({ json: { me: Object.assign({}, ME0), cfg: CFG, progress: null } }).catch(() => {}); });
      await q.reload(); await q.waitForTimeout(900);
      const fr = q.frames().find(f => f.url().includes('/kyotsu/'));
      const quick = fr ? await fr.evaluate(() => !document.querySelector('.gate') && document.body.innerText.length > 80) : false;
      if (!quick) bad.push('2回目に開く時：前の画面がすぐ出ない');
      if (logins) bad.push('2回目に開く時：ログインし直している');
    }
    await q.close();
  }
  // 5. 特定商取引法に基づく表記
  {
    const q = await b.newPage({ viewport: { width: 390, height: 844 } });
    await q.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); const f = ROOT + u.pathname; r.fulfill({ body: fs.existsSync(f) ? fs.readFileSync(f) : '', contentType: 'text/html' }); });
    await q.goto('https://thinking-online.com/app/kyotsu/tokushoho.html');
    await q.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    for (const vw of [1280, 390, 320]) {
      await q.setViewportSize({ width: vw, height: 900 }); await q.waitForTimeout(100);
      const H = await q.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 700) { await q.evaluate(y => window.scrollTo(0, y), y); await q.waitForTimeout(30); for (const m of await q.evaluate(LOOKS, '.wrap')) bad.push('特商法（' + vw + 'px）：' + m); }
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push('特商法（' + vw + 'px）：横にスクロールできてしまう');
    }
    await q.setViewportSize({ width: 390, height: 900 }); await q.evaluate(() => window.scrollTo(0, 0)); await shot(q, '10_特商法');
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['19,800円（税込）', '期限なし', '振込手数料', 'クーリング・オフ', '返品・キャンセル']) if (!tx.includes(w)) bad.push('特商法：「' + w + '」がない');
    await q.close();
  }
  await b.close();
  if (errs.length) bad.push('エラー：' + errs.join(' / '));
  const uniq = [...new Set(bad)];
  if (uniq.length) { console.error('共通テスト講座の画面に直す所があります\n  ' + uniq.join('\n  ')); process.exit(1); }
  console.log('共通テスト講座：申込・入金案内・報告（2段階）・確認中・本編・スタッフ・特商法の画面はOK（390px・320px）');
})();
