/* 共通テスト講座の「見本（ログインなし）」の中身。/app/kyotsu/?demo=seminar（セミナー後）・?demo=full（購入後）で読む。
   幹部が最新の画面をログインなしで確かめるため。サーバーには何も送らない・記録もしない。
   本物の動画・PDF・問題文・口座・合言葉はここに書かない（公開リポジトリ）。単語と言い換えの問題は見本用に作ったもの。 */
(function () {
  'use strict';
  var WORDS = [['achieve', '達成する'], ['available', '利用できる'], ['benefit', '利益・恩恵'], ['community', '地域社会'], ['consider', 'よく考える'], ['decrease', '減る'], ['detail', '細部'], ['effect', '効果・影響'], ['environment', '環境'], ['improve', '改善する'],
    ['include', '含む'], ['increase', '増える'], ['local', '地元の'], ['material', '材料'], ['method', '方法'], ['opportunity', '機会'], ['participate', '参加する'], ['prefer', '〜の方を好む'], ['provide', '提供する'], ['purpose', '目的'],
    ['receive', '受け取る'], ['reduce', '減らす'], ['require', '必要とする'], ['research', '研究'], ['result', '結果'], ['similar', '似ている'], ['suggest', '提案する'], ['survey', '調査'], ['various', 'さまざまな'], ['volunteer', 'ボランティア']];
  var IDIOMS = [['take part in', '参加する'], ['according to', '〜によると'], ['instead of', '〜の代わりに'], ['be likely to', '〜しそうだ'], ['as a result', 'その結果']];
  var SETS = ['2022本試', '2022追試', '2023本試', '2023追試', '2024本試', '2024追試', '2025本試', '2025追試', '2026本試', '2026追試'];
  function sets(i) { var s = []; for (var k = 0; k < 10; k++) s.push((i * 7 + k * 3) % 4 ? 1 : 0); s[i % 10] = 1; return s; }
  var DATA = {
    sets: SETS,
    base: SETS.map(function () { return 50; }),   // 見本：どの回も、基本の語で 50語分は読める（単語帳のホームの「読める割合」に使う）
    tot: SETS.map(function () { return 80; }),
    words: WORDS.map(function (x, i) { return { id: i + 1, w: x[0], ja: x[1], lv: i < 12 ? 1 : 2, n: 10 - (i % 7), s: sets(i) }; }),
    idioms: IDIOMS.map(function (x, i) { return { id: i + 1, w: x[0], ja: x[1], s: sets(i + 3) }; })
  };
  var IIKAE = {
    v: 1,
    types: ['同じ意味の別の語', '品詞を変える', 'まとめる', '具体にする', '否定・反対の語で裏返す', '視点・主語を入れ替える', '構文を言い換える', '数・グラフ・時間を言い換える', '因果を言い換える', '要約する'].map(function (t, i) { return { n: i + 1, t: t, s: '見本の説明', ex: 'buy → purchase', look: '見本：本文と選択肢で、同じ事実かを見る' }; }),
    traps: { A: { t: '字面がそのまま', d: '見本' }, B: { t: '言い過ぎ', d: '見本' }, C: { t: '一部だけ正しい', d: '見本' }, D: { t: '因果・順番が逆', d: '見本' }, E: { t: '主語・時・数のずれ', d: '見本' }, F: { t: '本文に書いていない', d: '見本' } },
    items: [
      { id: 'd1', ty: 1, k: 'judge', p: 'Many students bought the new textbook before the class started.', o: 'Lots of students purchased the new textbook before the class began.', a: 0, pr: [['bought', 'purchased', '同じ意味の別の語'], ['started', 'began', '同じ意味の別の語']], why: '見本の解説：bought → purchased、started → began。同じ事実なので一致。' },
      { id: 'd2', ty: 8, k: 'pair', p: 'The number of visitors doubled from 100 to 200 this year.', u: 'doubled', q: '下線部と同じ意味は？', c: ['became twice as many', 'became half as many', 'stayed the same', 'fell by 100'], a: 0, ex: ['2倍になった', '半分は逆', '変わらないは×', '減ったは逆'], why: '見本の解説：100 → 200 は2倍。' },
      { id: 'd3', ty: 9, k: 'trap', ask: 'D', p: 'Because it rained heavily, the festival was moved to the gym.', c: ['It rained because the festival was moved to the gym.', 'The festival is always held in the gym.', 'The festival was moved to the park.', 'The festival was the largest in Japan.'], tl: ['D', 'B', 'E', 'F'], ex: ['原因と結果が逆', '言い過ぎ', '場所のずれ', '書いていない'] },
      { id: 'd4', ty: 10, k: 'mini', p: 'Our school started a recycling project last spring. At first, only a few students joined. After the student council made posters, the number of members grew quickly. Now the project collects about twice as many bottles as before.', q: 'Which best describes the project?', c: ['It grew after the posters were made.', 'It was started by a famous company.', 'It has always had many members.', 'It collects fewer bottles than before.'], a: 0, tl: [null, 'F', 'B', 'D'], ev: ['After the student council made posters, the number of members grew quickly'], pr: [['the number of members grew quickly', 'It grew', 'まとめる']], ex: ['本文の流れと一致', '書いていない', '最初は少なかった', '2倍に増えた'], why: '見本の解説：ポスターのあとで増えた、を「It grew after…」とまとめている。' }
    ]
  };
  var TOPICS = [['お知らせ・掲示', 'イベントの案内', '部活のポスター'], ['広告・レビュー', 'アプリの口コミ', 'お店の比較'], ['ブログ・体験', '留学の日記', '旅行の記録'], ['メール・資料', '学校行事の相談', '図書館の案内'], ['物語', '祖父の時計', '小さな店の話'], ['論説・記事', '睡眠と学習', '食品ロス'], ['論説・記事', '色と気分', '都市の緑'], ['説明文・グラフ', '発明の歴史', 'エネルギーの変化']];
  var YRS = ['2026年本試験', '2026年追試験', '2025年本試験'];
  var LESSONS = TOPICS.map(function (t, i) { return { n: i + 1, video: '', slides: '', ps: YRS.map(function (y, j) { return [y, '（見本）' + t[j], '', '']; }) }; });
  var MATERIALS = [{ f: 'demo1', t: '絶対おさえる 英単語・熟語', d: '5セット以上に出た単語341・熟語84' }, { f: 'demo2', t: '頻出順 英単語・熟語（全部）', d: '10セットに出た語を、出た回数の多い順に' }];
  function vocabProg() { var w = {}, t = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); for (var i = 1; i <= 14; i++) w[i] = { b: i < 9 ? 3 + (i % 3) : 1, d: t, f: t }; return { w: w, i: {} }; }
  function tst(name, d, p, f, b) { return { name: name, d: d, s: p.map(function (x, i) { var o = { p: x, f: f[i] }; if (b[i]) o.b = b[i]; return o; }), t: null }; }
  var SENRYAKU = { goal: 80, per: 60, u: 1, tests: [
    tst('2025年度 本試験', '2026-12-06', [6, 10, 9, 9, 10, 6, 8, 3], [6, 12, 9, 12, 13, 9, 14, 13], [0, 0, 0, 0, 3, 3, 2, 4]),
    tst('2026年度 本試験', '2026-12-12', [6, 12, 9, 9, 13, 6, 3, 0], [6, 12, 9, 9, 13, 9, 12, 13], [0, 0, 0, 3, 3, 3, 4, 4])
  ], sum: { top: [8, 7], gap: 22, cur: 58 } };
  window.KY_DEMO = function (mode, today) {
    var early = '2026-12-20', late = today > early;
    var cfg = { title: '【超直前】共通テスト英語 可視化講座', price: late ? 29800 : 19800, early: early, priceLate: 29800, late: late, dueDays: 3, confirmHours: 24, cardUrl: '',
      bank: { bank: '見本銀行', bankCode: '0000', branch: '見本支店', branchCode: '000', type: '普通', number: '0000000', holder: 'ミホン' },
      perkLock: true,
      perks: [{ t: '共通テスト特化の英単語帳', d: '10セット・頻出順。本試験・追試験に出た語を、出た回数の多い順に', f: 'perk1.pdf' }, { t: '可視化リーディング「言い換え」の型', d: '思考・トレーニングBook', f: 'perk2.pdf' }, { t: '可視化シート', d: '大問別の得点分析', f: 'perk3.pdf' }],
      trust: [{ t: '受講生との対談動画', url: 'https://www.youtube.com/playlist?list=PLe1Lus8pQKOSWIKGd1VlF3q12vdsXAxm3' }, { t: '英語講座の手書き感想集', url: 'https://assaaa-blog.com/post_lp/tsakansou/' }, { t: 'テレビで紹介されました', url: 'https://powered-by-tv.com/' }, { t: '英語講座の取材記事', url: 'https://r25.jp/companies/all-day-thinking/interview/970960432984489985' }, { t: 'THINKING のホームページ', url: 'https://thinking-online.com/' }] };
    var full = mode === 'full';
    var me = full ? { full: true, staff: false, via: 'apply', lineName: 'みほん', picture: '', name: '見本 花子', examYear: 2027, appNo: '00000', status: 'paid' }
      : { full: false, staff: false, via: 'apply', lineName: 'みほん', picture: '', appNo: null, status: 'none' };
    if (full) cfg = { title: cfg.title, perks: cfg.perks, trust: cfg.trust };
    var progress = full ? { lessons: { '1v': 1, '1s': 1, '1p0': 1, '1p1': 1, '1p2': 1, '2v': 1, '2s': 1, '2p0': 1 }, vocab: vocabProg(), tools: { senryaku: SENRYAKU } } : null;
    function S() { return { me: me, cfg: cfg }; }
    var ops = {
      me: S, save: function () { return { ok: true, at: new Date().toISOString() }; },
      apply: function (b) { me = Object.assign({}, me, { appNo: '00000', name: b.name, kana: b.kana, grade: b.grade, examYear: b.exam_year, target: b.target, payer: b.payer, payMethod: b.pay_method, status: 'applied', appliedAt: new Date().toISOString() }); return S(); },
      report: function (b) { me = Object.assign({}, me, { status: 'reported', reportedAt: new Date().toISOString(), report: { method: b.method, day: b.day, payer: b.payer } }); return S(); },
      unreport: function () { me = Object.assign({}, me, { status: 'applied' }); return S(); },
      perk_pass: function (b) { if (!String(b.pass || '').trim()) { var e = new Error('wrong_pass'); e.code = 'wrong_pass'; throw e; } cfg = Object.assign({}, cfg, { perkLock: false }); return S(); },
      redeem: function () { var e = new Error('code_none'); e.code = 'code_none'; throw e; },
      data: function () { return JSON.parse(JSON.stringify(DATA)); },
      asset: function () { return JSON.parse(JSON.stringify(IIKAE)); },
      pdf: function () { return {}; }
    };
    return { me: me, cfg: cfg, lessons: full ? LESSONS : [], materials: full ? MATERIALS : [], progress: progress, ops: ops };
  };
})();
