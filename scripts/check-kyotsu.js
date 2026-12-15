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
/* 言い換えトレーニングの問題：本物は公開リポジトリに置かない（kyotsu_assets）。ふだんは形を確かめる見本の4問。
   本物で全部の問題を確かめる時は IIKAE_BANK=（問題の JSON のファイル）node scripts/check-kyotsu.js */
const IIKAE = process.env.IIKAE_BANK ? JSON.parse(fs.readFileSync(process.env.IIKAE_BANK, 'utf8')) : {
  v: 1,
  types: ['同じ意味の別の語', '品詞を変える', 'まとめる', '具体にする', '否定・反対の語で裏返す', '視点・主語を入れ替える', '構文を言い換える', '数・グラフ・時間を言い換える', '因果を言い換える', '要約する'].map((t, i) => ({ n: i + 1, t, s: '見本', ex: 'sample → example', look: '見本の見る所' })),
  traps: { A: { t: '字面がそのまま', d: '見本' }, B: { t: '言い過ぎ', d: '見本' }, C: { t: '一部だけ正しい', d: '見本' }, D: { t: '因果・順番が逆', d: '見本' }, E: { t: '主語・時・数のずれ', d: '見本' }, F: { t: '本文に書いていない', d: '見本' } },
  items: [
    { id: 's1', ty: 1, k: 'judge', p: 'The sample sentence was written for the layout check only.', o: 'The sample sentence was made just for checking the layout.', a: 0, pr: [['written', 'made', '見本'], ['only', 'just', '見本']], why: '見本の解説。根拠 → 言い換え → 同じ事実か、の順に書く。' },
    { id: 's2', ty: 8, k: 'pair', p: 'The number of sample questions doubled from two to four this week.', u: 'doubled', q: '下線部と同じ意味は？', c: ['became twice as many', 'became half as many', 'stayed the same', 'fell by two'], a: 0, ex: ['見本', '見本', '見本', '見本'], why: '見本の解説。' },
    { id: 's3', ty: 9, k: 'trap', ask: 'D', p: 'Because the sample was short, the check finished quickly in the morning.', c: ['The sample was short because the check finished quickly.', 'Every check always finishes in one second.', 'The check finished quickly in the evening.', 'The sample was written by a famous writer.'], tl: ['D', 'B', 'E', 'F'], ex: ['見本', '見本', '見本', '見本'] },
    { id: 's4', ty: 10, k: 'mini', p: 'This is a longer sample passage for the layout check. It has several sentences so that the screen can be checked from top to bottom on a narrow phone. The last sentence says that the check is only an example and has no real question in it.', q: 'Which best describes this passage?', c: ['It is an example used to check how the screen looks.', 'It is a real question from the exam.', 'It has only one sentence in it.', 'It was written by a student last year.'], a: 0, tl: [null, 'A', 'E', 'F'], ev: ['the check is only an example'], pr: [['the check is only an example', 'It is an example used to check', '見本']], ex: ['見本', '見本', '見本', '見本'], why: '見本の解説。' },
  ],
};
const ME0 = { full: false, staff: false, via: 'apply', lineName: 'みほん', picture: '', appNo: null, name: '', kana: '', grade: '', examYear: null, target: '', payer: '', payMethod: null, status: 'none' };
// 先生が見る「生徒ごとの進み具合」と、その生徒の画面（見るだけ）
const LEARNERS = [
  { id: '00000000-0000-0000-0000-0000000000a1', name: '見本 花子', lineName: 'はなこ', via: 'apply', status: 'paid', grade: '高3', at: '2026-12-14T00:10:00Z', seenAt: '2026-12-14T00:10:00Z', steps: 12, stepsAll: 40, lessonsDone: 2, lessonsAll: 8, words: 152, wordsToday: 24, iikae: 30, iikaeToday: 10, tests: 1, todayClear: true, todayPlan: true, streak: 4 },
  { id: '00000000-0000-0000-0000-0000000000a2', name: 'とても長い名前の見本 生徒さんです', lineName: 'ながい', via: 'student', status: 'none', grade: '既卒', at: '2026-12-10T00:10:00Z', seenAt: null, steps: 40, stepsAll: 40, lessonsDone: 8, lessonsAll: 8, words: 425, wordsToday: 0, iikae: 0, iikaeToday: 0, tests: 0, todayClear: false, todayPlan: false, streak: 0 },
  { id: '00000000-0000-0000-0000-0000000000a3', name: '', lineName: 'さぶ', via: 'apply', status: 'paid', grade: '', at: null, seenAt: null, steps: 0, stepsAll: 40, lessonsDone: 0, lessonsAll: 8, words: 0, wordsToday: 0, iikae: 0, iikaeToday: 0, tests: 0, todayClear: false, todayPlan: true, streak: 0 }
];
const VIEW_ME = { full: true, staff: false, via: 'apply', lineName: 'はなこ', picture: '', appNo: '48213', name: '見本 花子', examYear: 2027, status: 'paid' };
const VIEW_PROGRESS = { lessons: { '1v': 1, '1s': 1, '1p0': 1, '1p1': 1, '1p2': 1, '2v': 1, '2s': 1, '2p0': 1, '2p1': 1, '2p2': 1, '3v': 1 }, vocab: { u: 5, w: { w1: { b: 3 }, w2: { b: 4 }, w3: { b: 5 } } }, tools: {} };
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
    if (!opts.guide) await q.addInitScript(() => { try { localStorage.setItem('ky_guide', '1'); } catch (e) {} });   // 使い方の案内は 2. だけで見る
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
      let C = opts.cfg || CFG; const st = () => me.full ? { me, cfg: { title: C.title, perks: C.perks, trust: C.trust }, lessons: LESSONS, materials: MATERIALS } : { me, cfg: C };
      if (body.op === 'login') return r.fulfill({ json: Object.assign({ status: 'ok', session: 'k.s.t', expiresAt: new Date(Date.now() + 3600e3).toISOString(), progress: opts.progress || null }, st()) });
      if (body.op === 'apply') { me = Object.assign({}, me, { appNo: '48213', name: body.name, kana: body.kana, grade: body.grade, examYear: body.exam_year, target: body.target, payer: body.payer, payMethod: body.pay_method, status: 'applied', appliedAt: '2026-12-13T23:30:00Z' }); return r.fulfill({ json: st() }); }
      if (body.op === 'report') { me = Object.assign({}, me, { status: 'reported', reportedAt: '2026-12-13T23:40:00Z', report: { method: body.method, day: body.day, payer: body.payer } }); return r.fulfill({ json: st() }); }
      if (body.op === 'unreport') { me = Object.assign({}, me, { status: 'applied' }); return r.fulfill({ json: st() }); }
      if (body.op === 'me') return r.fulfill({ json: st() });
      if (body.op === 'pay_link') return r.fulfill({ json: { n: me.appNo, k: 'AbCdEfGhIjKlMnOpQrStUv' } });
      if (body.op === 'pay' || body.op === 'pay_report') {
        if (body.k !== 'AbCdEfGhIjKlMnOpQrStUv') return r.fulfill({ status: 400, json: { error: 'bad_link' } });
        if (body.op === 'pay_report') log.pay = Object.assign({}, log.pay || opts.pay, { status: 'reported', report: { method: body.method, day: body.day, payer: body.payer } });
        return r.fulfill({ json: log.pay || opts.pay });
      }
      if (body.op === 'data') return r.fulfill({ json: FREE });
      if (body.op === 'perk_pass') { if (body.pass !== 'かしか') return r.fulfill({ status: 400, json: { error: 'wrong_pass' } }); C = Object.assign({}, C, { perkLock: false }); return r.fulfill({ json: st() }); }
      if (body.op === 'pdf') return r.fulfill({ json: { url: '/lesson/pdf/kyotsu-q5-slides.pdf' } });
      if (body.op === 'asset') return me.full && body.name === 'iikae' ? r.fulfill({ json: IIKAE }) : r.fulfill({ status: 403, json: { error: 'not_allowed' } });
      if (body.op === 'list' || body.op === 'paid') return r.fulfill({ json: { list: LIST } });
      if (body.op === 'codes') return r.fulfill({ json: { codes: [{ code: 'ABCD2345', memo: '振込名義がちがう人', usedAt: null, off: false }, { code: 'WXYZ6789', memo: '', usedAt: '2026-12-13T00:00:00Z', usedBy: '見本 花子', off: false }] } });
      if (body.op === 'cfg') return r.fulfill({ json: { cfg: opts.staffCfg || CFG, wired: { slack: true, stripe: false } } });
      if (body.op === 'save') return r.fulfill({ json: { ok: true, at: new Date().toISOString() } });
      if (body.op === 'learners') return r.fulfill({ json: { list: LEARNERS, today: '2026-12-14' } });
      if (body.op === 'view') return r.fulfill({ json: { me: VIEW_ME, cfg: { title: CFG.title, perks: [], trust: [] }, lessons: LESSONS, materials: MATERIALS, progress: VIEW_PROGRESS, view: { id: body.id } } });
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

  // 0. セミナー後：お礼・特典・信頼材料・早い値段 → 申込 → 入金案内（特典はそのまま見られる）
  {
    const C2 = Object.assign({}, CFG, { title: '【超直前】共通テスト英語 可視化講座', early: '2026-12-20', priceLate: 29800, late: false,
      perks: [{ t: '【LIVE特典①】共通テスト特化の英単語帳（10セット・頻出順）', d: '10セットに出た語を、出た回数の多い順に', f: 'perk1.pdf' }, { t: '【LIVE特典②】可視化リーディング「言い換え」の型', d: '思考・トレーニングBook', f: 'perk2.pdf' }, { t: '【LIVE特典③】可視化シート（大問別 得点分析）', d: '', f: '' }],
      perkLock: true, trust: [{ t: '受講生との対談動画', url: 'https://www.youtube.com/x' }, { t: '英語講座の手書き感想集', url: 'https://example.com/a' }, { t: 'TVで紹介されました', url: 'https://example.com/b' }] });
    const [q, log] = await open('セミナー後', null, { wait: '.wz', cfg: C2 });
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['LIVE、おつかれさま', 'STEP 1 / 3', 'LIVE特典①', 'LIVE特典③', '合言葉', '次へ：残り1ヶ月の攻略法を見る', '残り33日']) if (!tx.includes(w)) bad.push('セミナー後 STEP1：「' + w + '」が出ていない');
    if (tx.includes('申込フォーム')) bad.push('セミナー後 STEP1：申込フォームまで一度に出ている');
    await looks(q, 'セミナー後'); await shot(q, '0_セミナー後');
    if (await q.$('[data-perk]')) bad.push('セミナー後：合言葉の前に特典が開ける');
    await q.fill('#ppIn', 'まちがい'); await q.click('#ppGo'); await q.waitForSelector('#ppErr:not([hidden])');
    await looks(q, 'セミナー後（合言葉ちがい）');
    await q.fill('#ppIn', 'かしか'); await q.click('#ppGo'); await q.waitForSelector('[data-perk="perk1.pdf"]');
    if (!(await q.evaluate(() => document.body.innerText.includes('準備中')))) bad.push('セミナー後：PDF のない特典に「準備中」が出ていない');
    if (await q.$('#ppForm')) bad.push('セミナー後：合言葉が合っても入れる欄が残っている');
    await looks(q, 'セミナー後（特典が開いた）'); await shot(q, '0_セミナー後_開いた');
    await q.click('[data-perk="perk1.pdf"]'); await q.waitForSelector('.sheet.on'); await q.waitForTimeout(500);
    if (!log.ops.some(o => o.op === 'pdf' && o.f === 'perk1.pdf')) bad.push('セミナー後：特典を押しても PDF を取りに行かない');
    await q.click('.sheet [data-close]'); await q.waitForTimeout(400);
    await q.click('[data-ws="1"] [data-go="2"]'); await q.waitForSelector('[data-ws="2"]:not([hidden])');
    const tx2 = await q.evaluate(() => document.body.innerText);
    for (const w of ['STEP 2 / 3', '講座の進め方', '大問別 戦略ツール', '受講生との対談動画', '19,800', '29,800', 'あと6日', '12月21日', '次へ：講座を申し込む', '残り1ヶ月の攻略法']) if (!tx2.includes(w)) bad.push('セミナー後 STEP2：「' + w + '」が出ていない');
    if (tx2.includes('LIVE特典①')) bad.push('セミナー後 STEP2：特典の画面が残っている');
    for (const w of ['毎日が、こう変わります', '直前の50点台から', '特別価格の終わりまで', '勉強会に参加した方の特別価格']) if (!tx2.includes(w)) bad.push('セミナー後 STEP2：「' + w + '」が出ていない');
    if (!(await q.evaluate(() => { const b = document.getElementById('wsbar'); return b && !b.hidden && /\d+日 \d\d:\d\d:\d\d/.test(b.innerText); }))) bad.push('セミナー後 STEP2：下の「講座を申し込む」とカウントダウンが出ていない');
    if (!(await q.evaluate(() => /^\d+$/.test((document.querySelector('[data-kcd="d"]') || {}).textContent || '')))) bad.push('セミナー後 STEP2：カウントダウンの数字が入っていない');
    await q.evaluate(() => document.getElementById('toForm').scrollIntoView()); await q.waitForTimeout(400);
    if (await q.evaluate(() => !document.getElementById('wsbar').hidden)) bad.push('セミナー後 STEP2：下の「次へ」が見えているのに、下のバーが消えない');
    await q.evaluate(() => scrollTo(0, 0));
    await q.evaluate(() => { document.getElementById('wsbar').style.display = 'none'; });   // 画面の下に止まるバー：重なりの確かめからは外す
    await looks(q, 'セミナー後 STEP2'); await shot(q, '0_セミナー後_講座');
    await q.evaluate(() => { document.getElementById('wsbar').style.display = ''; });
    await q.click('#toForm'); await q.waitForSelector('#fm');
    if (!(await q.evaluate(() => document.body.innerText.includes('STEP 3 / 3')))) bad.push('セミナー後 STEP3：見出しが出ていない');
    await looks(q, 'セミナー後 STEP3'); await shot(q, '0_セミナー後_申込');
    await q.fill('#f-name', '見本 花子'); await q.fill('#f-kana', 'ミホン ハナコ'); await q.click('[data-g="高3"]');
    await q.click('#go'); await q.waitForSelector('#payCard');
    const t2 = await q.evaluate(() => document.body.innerText);
    for (const w of ['LIVE特典①', '受講生との対談動画', 'ご相談ください', '申込番号を、LINEのトークに送っていただけると助かります']) if (!t2.includes(w)) bad.push('セミナー後の入金案内：「' + w + '」が出ていない');
    if (!t2.includes('お支払いの期限 12月20日')) bad.push('セミナー後の入金案内：期限が早い値段の最後の日になっていない');
    await looks(q, 'セミナー後の入金案内'); await shot(q, '0_セミナー後_入金案内');
    await q.close();
  }

  // 0b. スタッフの「お客さんの見え方（見本）」：お礼の画面が出て、申込はサーバーに送らない
  {
    const SC = Object.assign({}, CFG, { title: '【超直前】共通テスト英語 可視化講座', early: '2026-12-20', priceLate: 29800, perkPass: 'サクラ',
      perks: [{ t: '共通テスト特化の英単語帳', d: '10セット・頻出順', f: 'perk1.pdf' }], trust: [{ t: '受講生との対談動画', url: 'https://www.youtube.com/x' }] });
    const [q, log] = await open('見本', 'https://thinking-online.com/app/kyotsu/#preview', { wait: '.wz', staffCfg: SC, me: Object.assign({}, ME0, { full: true, staff: true, via: 'staff', name: '見本 先生' }) });
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['LIVE、おつかれさま', 'お客さんの見え方', '合言葉']) if (!tx.includes(w)) bad.push('見本：「' + w + '」が出ていない');
    await looks(q, '見本');
    await q.fill('#ppIn', 'さくら'); await q.click('#ppGo'); await q.waitForSelector('[data-perk="perk1.pdf"]');
    await q.click('.wz [data-go="3"]'); await q.waitForSelector('#fm');
    { const t3 = await q.evaluate(() => document.body.innerText); for (const w of ['STEP 3 / 3', '共通テスト講座を申し込む', 'この下が申込フォームです', '申し込む']) if (!t3.includes(w)) bad.push('セミナー後 STEP3：「' + w + '」が出ていない'); await looks(q, 'セミナー後 STEP3'); await shot(q, '0c_STEP3'); }
    await q.fill('#f-name', '見本 花子'); await q.fill('#f-kana', 'ミホン ハナコ'); await q.click('[data-g="高3"]');
    await q.click('#go'); await q.waitForSelector('#payCard');
    if (log.ops.some(o => ['apply', 'perk_pass', 'report'].includes(o.op))) bad.push('見本：申込や合言葉をサーバーに送ってしまっている');
    if (!(await q.evaluate(() => document.body.innerText.includes('00000')))) bad.push('見本：申込のあと見本の申込番号が出ていない');
    await looks(q, '見本の入金案内'); await shot(q, '0b_見本');
    await q.close();
  }

  // 1. 申込フォーム → 送る → 入金案内
  {
    const [q, log] = await open('申込', null, { wait: '.wz' });
    await q.click('.wz [data-go="3"]'); await q.waitForSelector('#fm');
    await looks(q, '申込フォーム'); await shot(q, '1_申込');
    if (!(await q.isDisabled('#go'))) bad.push('申込フォーム：何も入れていないのに送れる');
    await q.fill('#f-name', '見本 花子'); await q.fill('#f-kana', 'みほん はなこ'); await q.click('#f-target'); await q.click('[data-g="高2"]');
    if ((await q.inputValue('#f-kana')) !== 'ミホン ハナコ') bad.push('申込フォーム：ひらがなのフリガナがカタカナに直らない');
    if (!(await q.$('[data-y="2028"][aria-pressed="true"]'))) bad.push('申込フォーム：高2 で 2028年が選ばれない');
    if (!(await q.evaluate(() => [...document.querySelectorAll('#fm a')].some(a => a.getAttribute('href') === '/app/kyotsu/tokushoho.html')))) bad.push('申込フォーム：特商法の表記へのリンクがない');
    if (await q.isDisabled('#go')) bad.push('申込フォーム：全部入れたのに送れない');
    await q.click('#go'); await q.waitForSelector('#payCard');
    const ap = log.ops.find(o => o.op === 'apply');
    if (!ap || ap.exam_year !== 2028 || ap.kana !== 'ミホン ハナコ') bad.push('申込フォーム：送った中身がちがう ' + JSON.stringify(ap));
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['48213', '19,800', '12月17日', 'コピー', '振り込みました', '2028年 共通テスト']) if (!tx.includes(w)) bad.push('入金案内：「' + w + '」が出ていない');
    await looks(q, '入金案内'); await shot(q, '2_入金案内');
    // 保護者の方に送る：リンク（申込番号＋鍵）を作って、文を見せる。LINE で送る・コピー
    if (!tx.includes('保護者の方に送る')) bad.push('入金案内：「保護者の方に送る」が出ていない');
    await q.click('#parentGo'); await q.waitForSelector('.sheet.on #psText'); await q.waitForTimeout(350);
    { const pt = await q.textContent('#psText'); if (!pt.includes('/app/kyotsu/pay.html?n=48213&k=AbCdEfGhIjKlMnOpQrStUv') || !pt.includes('申込番号 48213')) bad.push('保護者の方に送る：文にリンクがない ' + pt); }
    await looksIn(q, '保護者の方に送る', '.sheet.on', '.sheet.on .body'); await shot(q, '2b_保護者に送る', false);
    await q.click('.sheet.on [data-close]'); await q.waitForTimeout(400);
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
    const [q, log] = await open('本編', null, { me: Object.assign({}, ME0, { full: true, staff: true, via: 'staff', name: '見本 先生', appNo: null }), guide: true, progress: { lessons: { '1v': 1, '1s': 1, '1p0': 1 }, vocab: { w: { w1: { b: 3 }, w2: { b: 4 } } } } });
    // はじめて開いた時：使い方の案内が出る。本物の画面を光らせて「次へ」で進む（8つ）。自動では進まない。
    // 途中で第1問のページを開いて見せるが、チェック（見た・解いた）は押さず、記録をサーバーに送らない。2回目からは出ない。右上の「使い方」でまた見られる
    await q.waitForSelector('.ktour', { timeout: 3000 }).catch(() => bad.push('本編：はじめて開いた時に使い方の案内が出ない'));
    const N = await q.evaluate(() => document.querySelectorAll('.ktour .seg i').length);
    if (N !== 8) bad.push('使い方：画面の数が8つでない ' + N);
    const saves0 = log.ops.filter(o => o.op === 'save').length;
    for (let i = 0; i < N; i++) {
      await q.waitForTimeout(i === 0 ? 2600 : 1700);
      const k = await q.evaluate(() => (document.querySelector('.ktour .tx small') || {}).textContent || '');
      if (!k.includes((i + 1) + ' / ' + N)) bad.push('使い方：' + (i + 1) + '番目の画面になっていない（自動で進んだ？）「' + k + '」');
      const h = await q.evaluate(() => { const e = document.querySelector('.ktour .hole'), c = document.querySelector('.ktour .kc'); const r = e.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top, bot: r.bottom, ct: cr.top, cb: cr.bottom, vh: innerHeight }; });
      if (h.w < 20 || h.h < 20) bad.push('使い方 ' + (i + 1) + '：光らせる所が見つからない');
      else if (h.bot < 0 || h.top > h.vh) bad.push('使い方 ' + (i + 1) + '：光らせた所が画面の外');
      if (h.cb > h.vh + 1 || h.ct < -1) bad.push('使い方 ' + (i + 1) + '：説明のカードが画面からはみ出す');
      const sh = await q.evaluate(() => !!document.querySelector('.sheet.on'));
      if ((i === 4) !== sh) bad.push('使い方 ' + (i + 1) + '：第1問のページが' + (sh ? '開いたまま' : '開いていない'));
      await looksIn(q, '使い方 ' + (i + 1) + '/' + N, '.ktour .kc', '.ktour .kc');
      if ([0, 3, 4, 7].includes(i)) await shot(q, '7a_使い方' + (i + 1), false);
      await q.click('.ktour .knx'); await q.waitForTimeout(150);
    }
    await q.waitForTimeout(400);
    if (await q.$('.ktour')) bad.push('使い方：「はじめる」で閉じない');
    if (await q.$('.sheet')) bad.push('使い方：終わっても第1問のページが残っている');
    if (log.ops.filter(o => o.op === 'save').length !== saves0) bad.push('使い方：見せただけなのに記録をサーバーに送った ' + JSON.stringify(log.ops.filter(o => o.op === 'save').slice(saves0)).slice(0,300));
    if (!(await q.evaluate(() => localStorage.getItem('ky_guide')))) bad.push('使い方：見たことが残らない（毎回出てしまう）');
    await q.click('#howGo'); await q.waitForSelector('.ktour'); await q.waitForTimeout(300);
    await q.click('.ktour .knx'); await q.waitForTimeout(200); await q.click('.ktour .kpv'); await q.waitForTimeout(200);
    if (!(await q.evaluate(() => document.querySelector('.ktour .tx small').textContent.includes('1 /')))) bad.push('使い方：「もどる」で前の画面にもどらない');
    await q.click('.ktour .x'); await q.waitForTimeout(300);
    if (await q.$('.ktour')) bad.push('使い方：「とばす」で閉じない');
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['第1問', '第8問', 'の課題', '上から順に', 'クリア', '今日の復習', '大問ごとの講義', '毎日つかう道具', '単語帳をひらく', 'おわった大問', '覚えた語', '本番', '絶対おさえる', '使い方']) if (!tx.includes(w)) bad.push('本編：「' + w + '」が出ていない');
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
    // 生徒ごとの進み具合 → 生徒の画面（見るだけ）。先生の端末の記録（ky_vocab_v1）とまざらず、記録をサーバーに送らない
    await q.click('.sheet [data-close]'); await q.waitForTimeout(400);
    await q.evaluate(() => localStorage.setItem('ky_vocab_v1', JSON.stringify({ u: 9e12, w: Object.fromEntries([...Array(300)].map((_, i) => ['x' + i, { b: 4 }])) })));
    await q.click('#learnGo'); await q.waitForSelector('.lr'); await q.waitForTimeout(350);
    const ltx = await q.evaluate(() => document.querySelector('.sheet').innerText);
    for (const w of ['3人', '使える人', '今日課題クリア', '見本 花子', '講座のみ', '塾生', 'おわった大問', '覚えた語', '課題の連続', 'なまえ未登録', '最後に学習 今日']) if (!ltx.replace(/\s/g, '').includes(w.replace(/\s/g, ''))) bad.push('生徒の進み具合：「' + w + '」が出ていない');
    await looksIn(q, '生徒の進み具合', '.sheet', '.sheet .body'); await shot(q, '9b_生徒の進み具合', false);
    for (const [g, n] of [['buy', 2], ['student', 1], ['all', 3], ['buy', 2]]) {
      await q.click('.sheet [data-g="' + g + '"]'); await q.waitForTimeout(200);
      const c = await q.evaluate(() => document.querySelectorAll('.lr').length);
      if (c !== n) bad.push('生徒の進み具合：「' + g + '」でしぼると ' + c + '人（' + n + '人のはず）');
      if (g === 'student') await looksIn(q, '生徒の進み具合（塾生だけ）', '.sheet', '.sheet .body');
    }
    await q.fill('#lq', '花子'); await q.waitForTimeout(200);
    if (await q.evaluate(() => document.querySelectorAll('.lr').length) !== 1) bad.push('生徒の進み具合：名前でさがせない');
    const before = log.ops.length;
    await q.click('.lr'); await q.waitForSelector('#pvbar', { timeout: 10000 }); await q.waitForTimeout(600);
    const vtx = await q.evaluate(() => document.body.innerText);
    for (const w of ['見本 花子 さんの画面（見るだけ）', '見本 花子 さんの', '一覧にもどる']) if (!vtx.includes(w)) bad.push('生徒の画面：「' + w + '」が出ていない');
    const vc = await q.evaluate(() => { const e = [...document.querySelectorAll('.pl')].find(x => x.textContent.includes('覚えた語')); return e ? e.textContent : ''; });
    if (!/3\/425語/.test(vc)) bad.push('生徒の画面：覚えた語が生徒の数になっていない（先生の端末の記録がまざった？）' + vc);
    if (!/2\/8問/.test(vtx.replace(/\s/g, ''))) bad.push('生徒の画面：おわった大問が生徒の数になっていない');
    if (await q.evaluate(() => !!document.querySelector('#staffGo'))) bad.push('生徒の画面：スタッフのボタンが出ている');
    await looks(q, '生徒の画面（見るだけ）'); await shot(q, '9c_生徒の画面');
    await q.click('.lsn, .lc'); await q.waitForSelector('.sheet .tick'); await q.click('.sheet .tick'); await q.waitForTimeout(800);
    await q.click('.sheet [data-close]'); await q.waitForTimeout(400);
    await q.click('#vocabGo'); await q.waitForTimeout(2500);
    const sent = log.ops.slice(before).filter(o => !['view', 'data', 'asset', 'pdf', 'login', 'login_portal', 'me'].includes(o.op));
    if (sent.length) bad.push('生徒の画面：見るだけなのにサーバーに送った ' + JSON.stringify(sent.map(o => o.op)));
    const mine = await q.evaluate(() => JSON.parse(localStorage.getItem('ky_vocab_v1') || '{}'));
    if (!mine.w || Object.keys(mine.w).length !== 300) bad.push('生徒の画面：先生の端末の単語の記録が書きかわった');
    await q.click('.sheet [data-close]').catch(() => {}); await q.waitForTimeout(400);
    await q.click('#pvbar button'); await q.waitForSelector('.lr', { timeout: 10000 }).catch(() => bad.push('生徒の画面：「一覧にもどる」で一覧にもどらない'));
    if (await q.evaluate(() => (document.querySelector('.sheet [aria-pressed="true"][data-g]') || {}).dataset?.g) !== 'buy') bad.push('生徒の進み具合：もどった時に、しぼり方（講座のみ）が消えている');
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
    for (const w of ['19,800円（税込）', '期限なし', '振込手数料', '返品・キャンセル', '朝倉 徹大', '武蔵野市', 'お問い合わせ']) if (!tx.includes(w)) bad.push('特商法：「' + w + '」がない');
    await q.close();
  }
  // 6. 言い換えトレーニング（本編のトップ → トレーニング → iframe の中）
  {
    const [q, log] = await open('言い換え', null, { me: Object.assign({}, ME0, { full: true, via: 'student', name: '見本 花子' }) });
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['トレーニング', '言い換えトレーニング']) if (!tx.includes(w)) bad.push('本編：「' + w + '」が出ていない');
    await q.click('[data-tool="iikae"]'); await q.waitForSelector('.sheet.on iframe'); await q.waitForTimeout(350);
    const fr = q.frames().find(f => /iikae\.html/.test(f.url()));
    if (!fr) bad.push('言い換え：iframe がひらかない');
    else {
      await fr.waitForSelector('.trio', { timeout: 8000 });
      async function lk(tag) {
        for (const vw of [390, 320, 1280]) {
          await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(120);
          const H = await fr.evaluate(() => document.documentElement.scrollHeight);
          for (let y = 0; y < H; y += 600) { await fr.evaluate(y => window.scrollTo(0, y), y); await fr.waitForTimeout(30); for (const m of await fr.evaluate(LOOKS, '#ph')) bad.push('言い換え・' + tag + '（' + vw + 'px）：' + m); }
          if (await fr.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push('言い換え・' + tag + '（' + vw + 'px）：横にスクロールできてしまう');
          await fr.evaluate(() => window.scrollTo(0, 0));
        }
        await q.setViewportSize({ width: 390, height: 844 }); await q.waitForTimeout(80);
      }
      const ht = await fr.evaluate(() => document.body.innerText);
      for (const w of ['今日のぶん', '復習', '新しい問題', '型ごとの正答率', 'かかったワナ', '解いた問題', '正答率']) if (!ht.includes(w)) bad.push('言い換え・トップ：「' + w + '」が出ていない');
      await lk('トップ'); await shot(q, '11_言い換え_トップ', false);
      await fr.click('#ref'); await fr.waitForSelector('.ref'); await lk('型とワナの一覧'); await fr.click('#back'); await fr.waitForSelector('.trio');
      // 今日のぶん：1問目はわざとまちがえる（最後にもう一度出る・あした出る）、あとは正解
      const kinds = new Set(), seen = new Set(), ALL = !!process.env.IIKAE_BANK;
      let n = 0, wrongOnce = false;
      async function solve() {   // .fin（結果）が出るまで解く。1問目だけ、わざとまちがえる
        for (let k = 0; k < 400; k++) {
          if (await fr.$('.fin')) return;
          await fr.waitForSelector('.opt:not([disabled])'); n++;
          const info = await fr.evaluate(() => ({ t: document.querySelector('.tag.fm').textContent, id: document.querySelector('[data-q]').dataset.q }));
          kinds.add(info.t); seen.add(info.id);
          if (n <= 4 || ALL) await lk('問題（' + info.id + '）');
          const it = IIKAE.items.find(x => x.id === info.id), right = it.k === 'trap' ? it.tl.indexOf(it.ask) : it.a;
          const c = wrongOnce ? right : (right + 1) % (it.k === 'judge' ? 2 : 4); wrongOnce = true;
          await fr.click('.opt[data-c="' + c + '"]');
          await fr.waitForSelector('#nx');
          const mk = await fr.evaluate(() => ({ r: [...document.querySelectorAll('.opt.r')].map(e => +e.dataset.c), w: [...document.querySelectorAll('.opt.w')].map(e => +e.dataset.c) }));
          if (mk.r.length !== 1 || mk.r[0] !== right || (c !== right) !== (mk.w.length === 1)) bad.push('言い換え：答え合わせの色がちがう ' + info.id);
          if (n <= 4 || ALL) { await lk('答え合わせ（' + info.id + '）'); if (n <= 4) await shot(q, '12_言い換え_答え' + n, false); }
          const at = await fr.evaluate(() => document.querySelector('#after').innerText);
          if (!at.includes('根拠から答えへ')) bad.push('言い換え・答え合わせ：「根拠から答えへ」が出ていない ' + info.id);
          if (await fr.evaluate(() => document.querySelectorAll('#after .oi').length) !== (it.k === 'judge' ? 0 : 4)) bad.push('言い換え・答え合わせ：全部の選択肢の解説が出ていない ' + info.id);
          await fr.click('#nx');
        }
      }
      await fr.click('#go'); await solve();
      await fr.waitForSelector('.fin'); await lk('結果'); await shot(q, '13_言い換え_結果', false);
      await q.waitForTimeout(1800);   // 講座ポータルへの保存は少しまとめてから
      const sv = log.ops.filter(o => o.op === 'save' && o.tools).pop();
      if (!sv || !sv.tools.iikae || !Object.keys(sv.tools.iikae.r || {}).length) bad.push('言い換え：記録が講座ポータルに残らない');
      else if (Object.keys(sv.tools).length !== 1) bad.push('言い換え：ほかのトレーニングの記録まで送っている');
      const r = sv && sv.tools.iikae.r, first = r && r[Object.keys(r).find(k => r[k].b === 0)];
      if (!first || !first.d) bad.push('言い換え：まちがえた問題が復習に入らない');
      await fr.click('#hm'); await fr.waitForSelector('.trio');
      if (!(await fr.$('#wrong'))) bad.push('言い換え：「まちがえた問題だけ解く」が出ない');
      await lk('トップ（解いた後）'); await shot(q, '14_言い換え_トップ後', false);
      if (ALL) {   // 本物の問題：型ごとの練習で、全部の問題を1回ずつ開いて確かめる
        for (let t = 1; t <= IIKAE.types.length; t++) { await fr.click('[data-ty="' + t + '"]'); await solve(); await fr.click('#hm'); await fr.waitForSelector('.trio'); }
        if (seen.size !== IIKAE.items.length) bad.push('言い換え：開けなかった問題がある（' + seen.size + '/' + IIKAE.items.length + '）');
      }
      for (const k of ['同じ事実？', '言い換えの対', 'ワナを当てる', '共テ形式']) if (!kinds.has(k)) bad.push('言い換え：「' + k + '」の問題が出ていない');
      // 本編のトップに戻ると、数が出る
      await q.click('.sheet [data-close]'); await q.waitForTimeout(450);
      const t2 = await q.evaluate(() => document.querySelector('[data-tool="iikae"]').innerText);
      if (!/問中 \d+問 解いた/.test(t2)) bad.push('本編：言い換えトレーニングの数が出ない ' + t2);
      await looks(q, '本編（トレーニングの行）');
    }
    await q.close();
    // 講座の外から直接ひらいた時は、中身を出さない
    const q2 = await b.newPage({ viewport: { width: 390, height: 844 } });
    await q2.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); const f = ROOT + u.pathname; r.fulfill({ body: fs.existsSync(f) ? fs.readFileSync(f) : '', contentType: 'text/html' }); });
    await q2.goto('https://thinking-online.com/app/kyotsu/iikae.html'); await q2.waitForTimeout(300);
    if (!(await q2.evaluate(() => document.body.innerText)).includes('講座のページ')) bad.push('言い換え：講座の外から開いた時の案内が出ない');
    const page = fs.readFileSync(path.join(ROOT, 'app/kyotsu/iikae.html'), 'utf8');
    if (IIKAE.items.some(x => page.includes(x.p.slice(0, 40)))) bad.push('言い換え：画面のファイル（公開）に問題の英文が入っている');
    await q2.close();
  }
  // 7. 大問別 戦略ツール（本編のトップ → トレーニング → iframe の中）。冊子（特典③ 第7章）の3人と答えがそろうか
  {
    const [q, log] = await open('戦略', null, { me: Object.assign({}, ME0, { full: true, via: 'student', name: '見本 花子', examYear: 2027 }) });
    await q.click('[data-tool="senryaku"]'); await q.waitForSelector('.sheet.on iframe'); await q.waitForTimeout(350);
    const fr = q.frames().find(f => /senryaku\.html/.test(f.url()));
    if (!fr) bad.push('戦略：iframe がひらかない');
    else {
      await fr.waitForSelector('#add', { timeout: 8000 });
      async function lk(tag) {
        for (const vw of [390, 320, 1280]) {
          await q.setViewportSize({ width: vw, height: 844 }); await q.waitForTimeout(120);
          const H = await fr.evaluate(() => document.documentElement.scrollHeight);
          for (let y = 0; y < H; y += 600) { await fr.evaluate(y => window.scrollTo(0, y), y); await fr.waitForTimeout(30); for (const m of await fr.evaluate(LOOKS, '#ph')) bad.push('戦略・' + tag + '（' + vw + 'px）：' + m); }
          if (await fr.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad.push('戦略・' + tag + '（' + vw + 'px）：横にスクロールできてしまう');
          await fr.evaluate(() => window.scrollTo(0, 0));
        }
        await q.setViewportSize({ width: 390, height: 844 }); await q.waitForTimeout(80);
      }
      await lk('はじめ'); await shot(q, '15_戦略_はじめ', false);
      // 3人（RULES.md 8）：大問ごとの印と点 → 1回分の入力（80分の点・無制限の点・うち印B）
      const PT = [6, 12, 9, 12, 16, 12, 16, 17];
      const P3 = {
        ハル: { goal: 80, mk: { 4: { B: 3 }, 5: { B: 3 }, 6: { C: 3, B: 3 }, 7: { C: 9, B: 4 }, 8: { C: 13, B: 4 } }, cur: 58, unl: 83, main: 'C', ratio: 0.7, dir: 'speed', pick: [[8, 14.6, 16.2, 13], [7, 12.2, 12.2, 9]], third: [6, 4.9, 5.4] },
        ソラ: { goal: 78, mk: { 1: { B: 2 }, 2: { B: 3 }, 3: { B: 3 }, 4: { A: 3 }, 5: { B: 6 }, 6: { B: 3 }, 7: { B: 3, C: 3 }, 8: { B: 8, C: 3 } }, cur: 63, unl: 69, main: 'B', ratio: 0.91, dir: 'read', pick: [[8, 8.5, 9.4, 7], [7, 5.4, 5.4, 4], [5, 4.8, 4.8, 4]] },
        ミオ: { goal: 62, mk: { 1: { B: 2 }, 2: { B: 6 }, 3: { B: 3, A: 3 }, 4: { B: 3, A: 3 }, 5: { A: 6, B: 3 }, 6: { A: 6 }, 7: { A: 6, C: 3 }, 8: { A: 9 } }, cur: 47, unl: 50, main: 'A', ratio: 0.94, dir: 'read', pick: [[7, 6.0, 6.0, 6], [2, 5.8, 4.8, 4], [5, 5.4, 5.4, 5]] },
      };
      const testOf = (x, name) => ({ name, d: '2026-12-14', s: PT.map((pt, i) => { const m = Object.assign({ A: 0, B: 0, C: 0 }, x.mk[i + 1]); const p = pt - m.A - m.B - m.C; return { p, f: p + m.C, b: m.B }; }) });
      for (const [who, x] of Object.entries(P3)) {
        const R = await fr.evaluate(([t, g]) => { const R = window.SENRYAKU.analyse([t], g); return { cur: R.cur, unl: R.unl, main: R.main, ratio: R.ratio, dir: R.dir, gap: R.gap, stage: R.stage, pick: R.pick.map(r => [r.n, r.atk, r.back, r.gain]), cands: R.cands.map(r => [r.n, r.atk, r.back]) }; }, [testOf(x, who), x.goal]);
        const want = { cur: x.cur, unl: x.unl, main: [x.main], ratio: x.ratio, dir: x.dir, gap: x.goal - x.cur, stage: null, pick: x.pick };
        for (const k of Object.keys(want)) if (JSON.stringify(R[k]) !== JSON.stringify(want[k])) bad.push('戦略・' + who + 'さん：' + k + ' が冊子とちがう ' + JSON.stringify(R[k]) + ' ≠ ' + JSON.stringify(want[k]));
        if (x.third && JSON.stringify(R.cands[2]) !== JSON.stringify(x.third)) bad.push('戦略・' + who + 'さん：3位の攻めポイントが冊子とちがう ' + JSON.stringify(R.cands[2]));
      }
      // 2段の目標：ミオさんの目標を 80点にすると、3つ足しても届かない → まずの目標 ＝ 47 ＋ 16（16.2 の小数切り捨て）
      const st2 = await fr.evaluate(t => { const R = window.SENRYAKU.analyse([t], 80); return { stage: R.stage, gain: R.pick.map(r => r.gain) }; }, testOf(P3.ミオ, 'ミオ'));
      if (!st2.stage || st2.stage.goal !== 63 || st2.gain.reduce((a, b) => a + b, 0) !== 16) bad.push('戦略：2段の目標がちがう ' + JSON.stringify(st2));
      // 画面から入れる：ハルさん（目標80）
      async function fill(x, name, times) {
        await fr.click('#add'); await fr.waitForSelector('#nm');
        await fr.fill('#nm', name);
        if (await fr.$('#gl')) await fr.fill('#gl', String(x.goal));
        await fr.click('#next');
        const t = testOf(x, name);
        for (let i = 0; i < 8; i++) {
          const s = t.s[i];
          await fr.waitForSelector('[data-dm="' + i + '"]');
          await fr.fill('#p', String(s.p));
          if (s.f !== s.p) await fr.fill('#f', String(s.f));
          if (s.b) await fr.fill('#b', String(s.b));
          if (times) await fr.fill('#tm', String(times[i]));
          if (i === 7 && !times) { await lk('入力（第8問）'); await shot(q, '17_戦略_入力', false); }
          if (await fr.isDisabled('#next')) { console.log('DIAG', i, await fr.evaluate(() => [...document.querySelectorAll('#p,#f,#b,#tm')].map(e => e.id + '=' + e.value + (e.closest('[hidden]') ? '(隠)' : '')).join(' ') + ' / ' + document.getElementById('out').textContent)); bad.push('戦略・入力：第' + (i + 1) + '問を入れたのに次へ進めない ' + (await fr.textContent('#out')) + ' ' + JSON.stringify(await fr.evaluate(() => ['p', 'f', 'b', 'tm'].map(k => document.getElementById(k).value + (document.getElementById(k).closest('[hidden]') ? '(隠)' : ''))))); return; }
          await fr.click('#next');
        }
        await fr.waitForSelector('#ok');
      }
      await fr.click('#add'); await fr.waitForSelector('#nm');
      await lk('入力（はじめ）'); await shot(q, '16a_戦略_入力はじめ', false);
      await fr.click('#next'); await fr.waitForSelector('[data-dm="0"]');
      if (!(await fr.isDisabled('#next'))) bad.push('戦略・入力：何も入れていないのに次へ進める');
      await fr.fill('#p', '9');   // 配点6点の大問に9点
      if (!(await fr.$('#box-p.bad'))) bad.push('戦略・入力：配点より大きい点が赤くならない');
      if (!(await fr.isDisabled('#next'))) bad.push('戦略・入力：まちがった点で次へ進める');
      await lk('入力（まちがい）'); await shot(q, '16_戦略_入力まちがい', false);
      await fr.evaluate(() => { window.confirm = () => true; }); await fr.click('#back');   // 入れかけの点数を残さずにやめる
      await fr.waitForSelector('#add');
      await fill(P3.ハル, '2026年度 本試験');
      if (await fr.isDisabled('#ok')) bad.push('戦略・入力：全部入れたのに入れられない ' + (await fr.textContent('#why')));
      await lk('確かめる（ハルさん）'); await shot(q, '17b_戦略_確かめる', false);
      await fr.click('#ok'); await fr.waitForSelector('#done'); await fr.waitForTimeout(1300);
      const td = await fr.evaluate(() => document.body.innerText);
      for (const w of ['入れました', '第8問', '次にやることは', '講義を見直して', 'くわしい戦略を見る']) if (!td.includes(w)) bad.push('戦略・入れたあと：「' + w + '」が出ていない');
      await lk('入れたあと（ハルさん）'); await shot(q, '17c_戦略_次にやること', false);
      await fr.click('[data-nx="0"]');
      const two = await q.waitForFunction(() => document.querySelectorAll('.sheet').length >= 2, null, { timeout: 3000 }).then(() => true, () => false);
      if (!two) bad.push('戦略・入れたあと：「第8問をひらく」で講義の画面が開かない');
      else { await q.waitForTimeout(400); await q.evaluate(() => { const a = document.querySelectorAll('.sheet'); a[a.length - 1].querySelector('[data-close]').click(); }); await q.waitForTimeout(450); }
      await fr.click('#detail');

      await fr.waitForSelector('#rows'); await fr.waitForTimeout(1300);
      const tx = await fr.evaluate(() => document.body.innerText);
      for (const w of ['攻める大問', '第8問', '+13', '+9', '取り返す点', '攻めポイント 14.6', '主な型', '時間がなかった', '0.70', '間に合わせる力から', '守る', '本番の時間割', '打ち切り', '6：2：2', '80分の通し', '目標まで', '22']) if (!tx.includes(w)) bad.push('戦略・結果：「' + w + '」が出ていない');
      if (await fr.$('#stage')) bad.push('戦略・結果：ハルさんで2段の目標が出ている');
      await lk('結果（ハルさん）'); await shot(q, '18_戦略_結果', true);
      // 2回目（時間つき）：ぶれ と 時間の直し
      const H2 = { goal: 80, mk: { 3: { B: 3 }, 4: { B: 3 }, 5: { A: 3, B: 3 }, 6: { B: 6, A: 3 }, 7: { C: 6, B: 4 }, 8: { C: 9, B: 4 } } };
      await fill(H2, '2025年度 本試験', [3, 6, 6, 7, 17, 19, 14, 8]);
      await fr.click('#ok'); await fr.waitForSelector('#done'); await fr.click('#detail'); await fr.waitForSelector('#rows'); await fr.waitForTimeout(1300);
      const tx2 = await fr.evaluate(() => document.body.innerText);
      for (const w of ['直近2回の平均', 'ぶれ', '長くかかっています']) if (!tx2.includes(w)) bad.push('戦略・2回目：「' + w + '」が出ていない');
      // 目標を上げて2段の目標を出す
      await fr.fill('#goal', '99'); await fr.press('#goal', 'Tab'); await fr.waitForSelector('#stage');
      await lk('結果（2回・2段の目標）'); await shot(q, '19_戦略_2回', true);
      await q.waitForTimeout(1500);
      const sv = log.ops.filter(o => o.op === 'save' && o.tools).pop();
      if (!sv || !sv.tools.senryaku || (sv.tools.senryaku.tests || []).length !== 2) bad.push('戦略：記録が講座ポータルに残らない');
      else if (Object.keys(sv.tools).length !== 1) bad.push('戦略：ほかのトレーニングの記録まで送っている');
      else if (sv.tools.senryaku.goal !== 99 || !sv.tools.senryaku.sum || !sv.tools.senryaku.sum.top.length) bad.push('戦略：目標や要約が残らない ' + JSON.stringify(sv.tools.senryaku.sum));
      await q.click('.sheet [data-close]'); await q.waitForTimeout(450);
      const t2 = await q.evaluate(() => document.querySelector('[data-tool="senryaku"]').innerText);
      if (!/攻める順 第\d問→第\d問/.test(t2)) bad.push('本編：戦略ツールの行に攻める順が出ない ' + t2);
      await looks(q, '本編（戦略ツールの行）');
    }
    await q.close();
    const q2 = await b.newPage({ viewport: { width: 390, height: 844 } });
    await q2.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); const f = ROOT + u.pathname; r.fulfill({ body: fs.existsSync(f) ? fs.readFileSync(f) : '', contentType: 'text/html' }); });
    await q2.goto('https://thinking-online.com/app/kyotsu/senryaku.html'); await q2.waitForTimeout(300);
    if (!(await q2.evaluate(() => document.body.innerText)).includes('講座のページ')) bad.push('戦略：講座の外から開いた時の案内が出ない');
    await q2.close();
    // 講座を買っていない人（申込だけ）：入口が出ない・ページを直に開いても使えない
    const [q3] = await open('戦略（未購入）', null, { wait: '#payCard', me: Object.assign({}, ME0, { status: 'applied', appNo: '48213', name: '見本 花子', kana: 'ミホン ハナコ', grade: '高3', examYear: 2027, payMethod: 'bank', appliedAt: '2026-12-13T23:30:00Z' }) });
    if (await q3.$('[data-tool]')) bad.push('未購入：トレーニングの入口が出ている');
    await q3.evaluate(() => { const f = document.createElement('iframe'); f.id = 'tf'; f.src = '/app/kyotsu/senryaku.html'; document.body.appendChild(f); });
    await q3.waitForTimeout(800);
    const tf = q3.frames().find(f => /senryaku\.html/.test(f.url()));
    if (!tf || !(await tf.evaluate(() => document.body.innerText)).includes('講座が開いてから')) bad.push('未購入：戦略ツールが使えてしまう');
    await q3.close();
  }
  // D. 幹部が見る見本（ログインなし）：?demo=seminar・?demo=full。サーバーに何も送らない・LINE のログインに行かない
  for (const mode of ['seminar', 'full']) {
    const [q, log] = await open('見本ログインなし ' + mode, 'https://thinking-online.com/app/kyotsu/?demo=' + mode, { wait: mode === 'seminar' ? '.wz' : '.todaycard' });
    const tx = await q.evaluate(() => document.body.innerText);
    for (const w of ['見本（ログインなし）', 'セミナー後', '購入後'].concat(mode === 'seminar' ? ['LIVE、おつかれさま', '合言葉'] : ['今日はこの3つ', '大問ごとの講義', '（見本）'])) if (!tx.includes(w)) bad.push('見本ログインなし ' + mode + '：「' + w + '」が出ていない');
    await looks(q, '見本ログインなし ' + mode); await shot(q, 'D_見本_' + mode);
    if (mode === 'full') {
      await q.click('[data-tool="senryaku"]'); await q.waitForSelector('.sheet.on iframe'); const fr = q.frames().find(f => f.url().includes('senryaku'));
      if (!fr || !(await fr.waitForSelector('#rows', { timeout: 5000 }).then(() => true, () => false))) bad.push('見本ログインなし：戦略ツールに見本の記録が出ない');
      await q.waitForTimeout(1300); await shot(q, 'D_見本_戦略', false);
      await q.click('.sheet [data-close]'); await q.waitForTimeout(400);
      await q.click('#vocabGo'); await q.waitForSelector('.sheet.on iframe'); await q.waitForTimeout(1500);
      const vf = q.frames().find(f => f.url().includes('vocab'));
      const vt = vf ? await vf.evaluate(() => document.body.innerText) : '';
      if (!vf || /読み込めません|表示できません|読み込んでいます/.test(vt) || !vt.includes('覚えた')) bad.push('見本ログインなし：単語帳が開かない（' + vt.slice(0, 60).replace(/\s+/g, ' ') + '）');
      await shot(q, 'D_見本_単語帳', false);
    } else {
      await q.fill('#ppIn', 'なんでも'); await q.click('#ppGo'); await q.waitForSelector('[data-perk]');
      await q.click('.wz [data-go="3"]'); await q.fill('#f-name', '見本 花子'); await q.fill('#f-kana', 'ミホン ハナコ'); await q.click('[data-g="高3"]'); await q.click('#go'); await q.waitForSelector('#payCard');
      const t3 = await q.evaluate(() => document.body.innerText);
      if (!t3.includes('00000') || !t3.includes('見本銀行')) bad.push('見本ログインなし：申込のあとの見本の入金案内が出ない');
    }
    if (log.ops.length || log.portal) bad.push('見本ログインなし ' + mode + '：サーバーに送っている ' + JSON.stringify(log.ops.map(o => o.op)));
    await q.close();
  }
  // 保護者の方のお支払いページ（ログインなし・鍵つきリンク）：入金前・報告ずみ・入金済み・鍵ちがい、昼と夜
  {
    const P = { title: '【超直前】共通テスト英語 可視化講座', appNo: '48213', name: '見本 花子', grade: '高3', payer: 'ミホン イチロウ', status: 'applied', report: null, price: 24800, late: true, cardUrl: 'https://buy.stripe.com/test_x', bank: BANK, confirmHours: 24 };
    const U = 'https://thinking-online.com/app/kyotsu/pay.html?n=48213&k=AbCdEfGhIjKlMnOpQrStUv';
    for (const scheme of ['light', 'dark']) {
      const [q, log] = await open('保護者ページ ' + scheme, U, { wait: '#price', pay: P });
      await q.emulateMedia({ colorScheme: scheme }); await q.waitForTimeout(100);
      const tx = await q.evaluate(() => document.body.innerText);
      for (const w of ['見本 花子 さん', '申込番号', '48213', '24,800', 'お支払い金額', '振込名義', '48213 ミホンイチロウ', '振り込みました']) if (!tx.includes(w)) bad.push('保護者ページ：「' + w + '」が出ていない');
      await looks(q, '保護者ページ 振込 ' + scheme, '.t-wrap'); await shot(q, 'P_保護者_振込_' + scheme);
      await q.click('#tabs [data-m="card"]'); await q.waitForSelector('#cardGo');
      if ((await q.getAttribute('#cardGo', 'href')) !== 'https://buy.stripe.com/test_x?client_reference_id=48213') bad.push('保護者ページ：カードのリンクに申込番号が入っていない');
      await looks(q, '保護者ページ カード ' + scheme, '.t-wrap'); await shot(q, 'P_保護者_カード_' + scheme);
      if (scheme === 'light') {
        await q.click('#tabs [data-m="bank"]'); await q.click('#repGo'); await q.waitForSelector('#sheet.on #r-send'); await q.waitForTimeout(400);
        await looksIn(q, '保護者ページ お知らせ', '#sheet', '#sheet'); await shot(q, 'P_保護者_お知らせ', false);
        if (log.ops.some(o => o.op === 'pay_report')) bad.push('保護者ページ：「送る」の前に送っている');
        await q.click('#r-send'); await q.waitForSelector('.t-note b'); await q.waitForTimeout(300);
        const rp = log.ops.filter(o => o.op === 'pay_report');
        if (rp.length !== 1 || rp[0].payer !== '48213 ミホンイチロウ' || rp[0].n !== '48213') bad.push('保護者ページ：お知らせの中身がちがう ' + JSON.stringify(rp));
        if (!(await q.evaluate(() => document.body.innerText)).includes('ご連絡をいただいています')) bad.push('保護者ページ：お知らせのあとに「ご連絡をいただいています」が出ない');
        await looks(q, '保護者ページ 報告ずみ', '.t-wrap'); await shot(q, 'P_保護者_報告ずみ');
      }
      if (log.logout || log.portal) bad.push('保護者ページ：ログインにさわっている');
      await q.close();
    }
    { const [q] = await open('保護者ページ 入金済み', U, { wait: '.t-note.good', pay: Object.assign({}, P, { status: 'paid' }) });
      if (await q.$('#cardGo, #repGo')) bad.push('保護者ページ：入金済みなのに支払いボタンが出ている');
      await looks(q, '保護者ページ 入金済み', '.t-wrap'); await shot(q, 'P_保護者_入金済み'); await q.close(); }
    { const [q] = await open('保護者ページ 鍵ちがい', U.replace('AbCd', 'XXXX'), { wait: '.t-empty', pay: P });
      const tx = await q.evaluate(() => document.body.innerText);
      if (!tx.includes('このリンクは使えません') || tx.includes('見本 花子')) bad.push('保護者ページ：鍵がちがうのに中身が出る／案内が出ない');
      await q.close(); }
  }
  await b.close();
  if (errs.length) bad.push('エラー：' + errs.join(' / '));
  const uniq = [...new Set(bad)];
  if (uniq.length) { console.error('共通テスト講座の画面に直す所があります\n  ' + uniq.join('\n  ')); process.exit(1); }
  console.log('共通テスト講座：申込・入金案内・報告（2段階）・確認中・本編・スタッフ・特商法・言い換えトレーニング・大問別 戦略ツールの画面はOK（390px・320px）');
})();
