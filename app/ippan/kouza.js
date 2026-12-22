/*
  家勉部の有料講座（本入部・古典・数学・理科。大学・学部別は中身ができるまで hidden）。2026/12/21 作。
  使う所は2つ：
    1. 講座のページ /app/ippan/kouza/（ログインなしで開ける。?c=講座の名前 で紹介、無ければ一覧。広めるためのアドレス）
    2. 家勉部 /app/ippan/ の中（ホームの入口・申込の画面 s-kouza）。index.html は読みこみと入口だけ
  申込の入口：/app/ippan/?kouza=講座の名前（ログイン → 申込の画面）。家勉部の中からは Kouza.open('講座の名前')。
  講座の名前（id）：honnyubu（本入部）・daigaku（大学・学部別）・kobun（古典）・sugaku（数学）・rika（理科）
  数学・理科は科目ごと（subs：sugaku1a・sugaku2bc・sugaku3・butsurik・kagakuk・seibutsuk・chigakuk・butsuri・kagaku・seibutsu）に、それぞれ 4,980円。申込も部屋も科目ごと
  買った人の部屋は kouza-room.js（Kouza.enter('sugaku1a')）。c.ready … settings の kouza_room.open で部屋を開いた講座
  お金は案A（2026/12/21）：申込と支払いはサーバーの netlify/lib/kouza.mjs。open（受付中）は settings の kouza_pay.live に支払いリンクがある講座で、
  講座のページはサーバー（op: kouza_open）から読んで描き直す。ここの open: false は読みこむ前の初めの値。
  中身の文で決まっていない物は an に書く（案）。ふだんは出さず、?an=1 の時だけ「案」の札つきで出す（まだ全体に伝えていない決まりは画面に出さない）。
  決まったら an から外へ出す（fix に書く）。
  色は var(--名前) だけ。この画面だけの形は kouza.css の .kz-。
*/
(function () {
  'use strict';

  var PORTAL = '/app/ippan/';
  var PAGE = '/app/ippan/kouza/';

  /* ---------- 講座 ----------
     fix … 決まっていること（画面にいつも出す）。an … 案（?an=1 の時だけ出す）
     color … 札の点の色。kind … bu（本入部）・kouza（講座） */
  var ALL = [   // hidden … まだ出さない講座（一覧・紹介・申込・家勉部のどこにも出ない）
    {
      id: 'honnyubu', art: '/app/img/0de897c24f.webp', item: '/app/img/7118335062.webp', g: '部', en: 'MEMBERSHIP', kind: 'bu', tag: '家勉部', name: '本入部', color: 'var(--yellow)', price: 980, year: 9800, open: false,   // year … 年払いの値段（2026/12/21 塾長）
      fix: { unit: '月' },
      an: {
        one: '仮入部の、その先へ。合宿でためた記録の続きと、毎日の自習室',
        who: ['冬休み合宿でためた王冠・メダルの続きを使いたい方', '家だと集中が続かず、だれかと一緒に勉強したい方', '毎日の勉強時間を、記録として積み上げたい方'],
        gain: [
          { t: '合宿の記録が、そのまま続く', d: '1/7 から、ためた王冠・メダル・スタンプの続きを使えます' },
          { t: '勉強の計画を、ずっと続けられる', d: '1週間からテストの日まで。終わったら、つづきが自動で入ります' },
          { t: '24時間、仲間のいる自習室', d: 'Zoom の自習室に、全国の部員がいつでもいます' },
          { t: '毎月、順位とメダルで残る', d: '勉強時間が、個人・都道府県・東西の順位になります' }
        ],
        compare: [   // 仮入部（無料）と本入部のちがい。[何が, 仮入部, 本入部]。true＝使える・false＝使えない・文字＝そのまま
          ['毎日のメニュー（単語・言い換え）', true, true],
          ['イベント・勉強会', true, true],
          ['LINE限定の特典（本棚）', true, true],
          ['合宿の記録（1/7 から）', '鍵', true],
          ['英単語帳 6冊全部（1/7 から）', false, true],
          ['勉強の計画づくり（1/7 から）', false, true],
          ['計画の印刷（何回でも・1/7 から）', false, true],
          ['24時間の自習室', false, true],
          ['月ごとのランキング・メダル', false, true],
          ['部員だけのLIVE', false, true]
        ],
        inside: [
          { i: 'lock', t: '合宿の記録', d: '王冠・メダル・スタンプの続き（1/7 から）' },
          { i: 'doc', t: '英単語帳 6冊・6,000語', d: '中1から高3・既卒まで。復習の日も自動で出ます' },
          { i: 'chart', t: '勉強の計画と印刷', d: '平日・土日の時間に合わせて、毎日の範囲まで' },
          { i: 'room', t: '自習室の専用リンク', d: '入った時間が、自動で記録されます' },
          { i: 'medal', t: '月ごとのランキング・メダル', d: '個人・都道府県・東西' },
          { i: 'live', t: '部員だけのLIVE', d: '部長の王様が、勉強の進め方を話します' }
        ],
        faq: [
          { q: '本入部しないと、合宿の記録は消えますか？', a: '消えません。1/7 からは鍵がかかりますが、本入部をすると、そのまま続きから使えます。' },
          { q: 'やめたい時は、どうすればいいですか？', a: 'マイページから、いつでもやめられます。払った期間の終わりまでは、そのまま使えます（例：月払いで1月7日に始めて、1月17日にやめたら、2月7日まで）。' },
          { q: 'THINKING の塾生も、本入部が必要ですか？', a: '塾生の方は、本入部しなくても使えます。' }
        ]
      }
    },
    {
      id: 'daigaku', hidden: true, art: '/app/img/5a594d48d9.webp', item: '/app/img/2f14a40571.webp', g: '志', en: 'BY UNIVERSITY', kind: 'kouza', tag: '大学・学部別', name: '大学・学部別講座', color: 'var(--s-en)', price: 39800, open: false,
      fix: {},
      an: {
        title: '志望校別 攻略講座',
        one: '志望する大学・学部の出題に合わせて、本番で点を取り切るところまで仕上げる',
        who: ['志望する大学・学部が決まっている方', '過去問を解いても、点が安定しない方', '残りの時間で、何をどこまでやるか決めたい方'],
        gain: [
          { t: '出題の全体像が見える', d: '大問ごとの形・配点・よく出るテーマを1枚に整理します' },
          { t: '大問ごとの「解く手順」', d: '根拠の英文から正解に行き着く筋を、毎回同じ手順で' },
          { t: '本番の時間配分が決まる', d: '大問ごとの目安の時間を決め、過去問で体に入れます' }
        ],
        inside: [
          { i: 'chart', t: '出題分析', d: '大問の形・配点・よく出るテーマ（動画とまとめ）' },
          { i: 'video', t: '大問別の解き方講義', d: '大問ごとの手順を、実際の問題で（動画）' },
          { i: 'doc', t: '過去問の徹底解説', d: '年度別の解答と、根拠の示し方（PDF）' },
          { i: 'clock', t: '本番形式の演習', d: '本番と同じ時間で解いて、ふり返る' }
        ],
        faq: [
          { q: 'どの大学・学部がありますか？', a: '受付の前に、対応する大学・学部の一覧をこのページに出します。' },
          { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
          { q: '英語以外の科目もありますか？', a: 'この講座は英語です。古典・数学・理科は、それぞれの講座があります。' }
        ]
      }
    },
    {
      id: 'kobun', art: '/app/img/a5bf87f1c5.webp', item: '/app/img/258080cf39.webp', g: '古', en: 'CLASSICS', kind: 'kouza', tag: '古典', name: '古典講座', color: 'var(--s-ja)', price: 4980, open: false,
      fix: {}, room: true, words: 300,
      units: [['古文', [['古文法 1〜50', 50], ['古文法 51〜100', 50]]], ['漢文', [['基礎知識', 4], ['返り点', 5], ['置字', 2], ['再読文字', 11], ['使役形', 7], ['受身形', 3], ['比較・選択形', 6], ['否定形', 14], ['疑問・反語形', 14], ['詠嘆形', 3], ['限定・累加形', 8], ['抑揚形', 1], ['願望・仮定形', 9], ['倒置形', 2], ['その他の句形', 5], ['形式', 10], ['押韻', 10], ['人称', 38], ['用言', 22], ['副詞', 44], ['慣用表現', 11]]]],
      an: {
        title: '古典 読解の型',
        one: '古文法100問と漢文の句形、塾オリジナルのイラスト古文単語300語で、古典の基礎を固める',
        who: ['単語や文法を覚えたのに、本文が読めない方', '漢文に、時間をかけられない方', '共通テストの古典で、点を落としている方'],
        gain: [
          { t: '覚える物がしぼれる', d: '入試に出る単語・文法・句法を、優先する順に' },
          { t: '主語を見失わない', d: '主語の見分け方と読む順番を、毎回同じ型で' },
          { t: '設問を根拠で選べる', d: '傍線部・内容一致を、本文の根拠から選ぶ' }
        ],
        inside: [
          { i: 'pen', t: '古文法 100問', d: '用言・助動詞・助詞・敬語・識別を、1問ずつ' },
          { i: 'pen', t: '漢文 句形と重要語', d: '返り点から句形・漢詩・重要語まで、21の単元で' },
          { i: 'doc', t: 'イラスト古文単語 300語', d: '塾オリジナルの絵と「コアイメージ」で、丸暗記しないで覚える' },
          { i: 'doc', t: '全部の問題に解説', d: 'どう考えるかを、図と式で確かめられます' },
          { i: 'check', t: '×だけをやり直す', d: '初回の結果を残して、×だった問題だけを、○になるまで' },
          { i: 'doc', t: '印刷用のプリント', d: '問題と、解答・解説の PDF。紙で解きたい時に' }
        ],
        faq: [
          { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
          { q: 'いつまで見られますか？', a: '期限はありません。ずっと見られます。' },
          { q: '何年生向けですか？', a: '高1から既卒生まで使えます。' }
        ]
      }
    },
    {
      id: 'sugaku', art: '/app/img/6ed6f66dcf.webp', item: '/app/img/1a881e056a.webp', g: '数', en: 'MATHEMATICS', kind: 'kouza', tag: '数学', name: '数学講座', color: 'var(--s-ma)', price: 4980, open: false,
      fix: {}, room: true,
      subs: [   // 科目ごとに、それぞれ 4,980円（塾長 2026/12/21）。単元 … [分け方, [[単元, 問題の数], …]]
        { id: 'sugaku1a', name: '数学1A', units: [['数学1', [['数と式', 38], ['集合と論理', 14], ['二次関数', 39], ['三角比', 25], ['データの分析', 10]]], ['数学A', [['場合の数', 21], ['確率', 15], ['図形の性質', 15], ['数学と人間の活動（整数）', 20]]]] },
        { id: 'sugaku2bc', name: '数学2BC', units: [['数学2', [['式と証明', 14], ['複素数と方程式', 14], ['図形と方程式', 22], ['軌跡と領域', 10], ['三角関数', 18], ['指数・対数関数', 23], ['微分（数Ⅱ）', 17], ['積分（数Ⅱ）', 10]]], ['数学B', [['数列', 4], ['統計的な推測', 21]]], ['数学C', [['ベクトル', 29], ['平面上の曲線', 12], ['複素数平面', 9]]]] },
        { id: 'sugaku3', name: '数学3', units: [['数学3', [['関数と極限', 21], ['微分（数Ⅲ）', 25], ['積分（数Ⅲ）', 22]]]] }
      ],
      an: {
        title: '数学 解法の型',
        one: '単元ごとに1問ずつ。基礎の問題を、全部○になるまで仕上げる',
        who: ['解説を読めばわかるのに、自分では解けない方', '定期テストはできるのに、模試で点が取れない方', '共通テストの数学で、時間が足りない方'],
        gain: [
          { t: '最初の一手が出る', d: '問題文のどこを見て、何から始めるか' },
          { t: '典型問題を型で整理', d: 'よく出る形を、考え方ごとにまとめる' },
          { t: '時間内に解き切る', d: '共通テストの時間配分と、見直しの順番' }
        ],
        inside: [
          { i: 'pen', t: '1問ずつ解いて、その場で答え合わせ', d: 'スマホの幅に組み直した問題。答えを入れると、すぐに○×がわかります' },
          { i: 'doc', t: '全部の問題に解説', d: 'どう考えるかを、図と式で確かめられます' },
          { i: 'check', t: '×だけをやり直す', d: '初回の結果を残して、×だった問題だけを、○になるまで' },
          { i: 'doc', t: '印刷用のプリント', d: '問題と、解答・解説の PDF。紙で解きたい時に' }
        ],
        faq: [
          { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
          { q: 'いつまで見られますか？', a: '期限はありません。ずっと見られます。' },
          { q: 'どの範囲ですか？', a: '数学1A・数学2BC・数学3 に分かれています。必要な範囲だけを選べます。' },
          { q: '2つ以上の範囲を申し込めますか？', a: '申し込めます。範囲ごとに、それぞれお申込みください。' }
        ]
      }
    },
    {
      id: 'rika', art: '/app/img/3f5dfd88a5.webp', item: '/app/img/a237482cd4.webp', g: '理', en: 'SCIENCE', kind: 'kouza', tag: '理科', name: '理科講座', color: 'var(--s-sc)', price: 4980, open: false,
      fix: {}, room: true,
      subs: [   // 科目ごとに、それぞれ 4,980円（塾長 2026/12/21）。単元 … [分け方, [[単元, 問題の数], …]]
        { id: 'butsurik', name: '物理基礎', units: [['物理基礎', [['速度と加速度', 4], ['力のつりあい', 8], ['運動の法則', 8], ['仕事とエネルギー', 6], ['熱とエネルギー', 8], ['波の性質', 7], ['音波', 5], ['直流回路', 6], ['交流回路', 1]]]] },
        { id: 'kagakuk', name: '化学基礎', units: [['化学基礎', [['物質の構成と結合', 17], ['物質量と化学反応式', 20], ['酸と塩基', 15], ['酸化還元反応', 15]]]] },
        { id: 'seibutsuk', name: '生物基礎', units: [['生物基礎', [['生物の多様性と共通性', 11], ['代謝と酵素のはたらき', 4], ['DNAの構造と複製', 10], ['遺伝情報の発現', 5], ['体内環境の維持', 17], ['個体群と生物群集', 5], ['生態系と生物多様性', 6]]]] },
        { id: 'chigakuk', name: '地学基礎', units: [['地学基礎', [['地球の概観', 7], ['プレートの運動', 3], ['地震', 7], ['火山', 6], ['地層と化石', 6], ['地球と生物の変遷', 7], ['地球のエネルギー収支', 13], ['海洋の運動と構造', 3], ['大気と海洋の相互作用', 1], ['日本の天気', 4], ['宇宙', 1], ['太陽系と地球の誕生', 6], ['人間がもたらす地球環境の変化', 2]]]] },
        { id: 'butsuri', name: '物理', units: [['物理', [['速度と加速度', 8], ['力のつりあい', 8], ['運動の法則', 8], ['剛体のつりあい', 7], ['仕事とエネルギー', 6], ['力積と運動量', 9], ['円運動', 9], ['単振動', 5], ['万有引力', 5], ['熱とエネルギー', 8], ['気体分子の運動と気体の法則', 13], ['波の性質', 12], ['音波', 10], ['光波', 11], ['電場と電位', 4], ['コンデンサー', 8], ['直流回路', 11], ['電流と磁場', 7], ['電磁誘導', 9], ['交流回路', 7], ['電子と光', 8], ['原子と原子核', 8]]]] },
        { id: 'kagaku', name: '化学', units: [['化学', [['物質の構成と結合', 21], ['物質量と化学反応式', 20], ['酸と塩基', 15], ['酸化還元反応', 21], ['物質の状態変化', 4], ['気体', 9], ['溶液', 10], ['化学反応とエネルギー', 8], ['化学反応の速さと平衡', 12], ['非金属元素', 9], ['金属元素', 22], ['有機化学の基礎', 8], ['脂肪族化合物', 16], ['芳香族化合物', 13], ['天然高分子化合物', 8], ['合成高分子化合物', 4]]]] },
        { id: 'seibutsu', name: '生物', units: [['生物', [['生命の起源と進化', 16], ['生物の多様性と系統', 6], ['生物の多様性と共通性', 15], ['生命現象とタンパク質', 4], ['代謝と酵素のはたらき', 8], ['異化', 7], ['同化', 7], ['DNAの構造と複製', 12], ['遺伝情報の発現', 13], ['生殖', 3], ['発生', 12], ['バイオテクノロジー', 7], ['体内環境の維持', 17], ['動物の反応と行動', 16], ['植物の環境応答', 13], ['個体群と生物群集', 5], ['生態系と生物多様性', 12]]]] }
      ],
      an: {
        title: '理科 理解の型',
        one: '単元ごとに1問ずつ。用語としくみを、解きながら覚える',
        who: ['用語は覚えたのに、問題になると解けない方', '計算問題に苦手意識がある方', '共通テストの理科を、短い時間で仕上げたい方'],
        gain: [
          { t: 'しくみがわかる', d: '図と例で、なぜそうなるかを理解する' },
          { t: '計算を同じ手順で', d: 'よく出る計算を、毎回同じ型で解く' },
          { t: 'グラフ・実験が読める', d: '共通テストの資料の読み取り方' }
        ],
        inside: [
          { i: 'pen', t: '1問ずつ解いて、その場で答え合わせ', d: 'スマホの幅に組み直した問題。答えを入れると、すぐに○×がわかります' },
          { i: 'doc', t: '全部の問題に解説', d: 'どう考えるかを、図と式で確かめられます' },
          { i: 'check', t: '×だけをやり直す', d: '初回の結果を残して、×だった問題だけを、○になるまで' },
          { i: 'doc', t: '印刷用のプリント', d: '問題と、解答・解説の PDF。紙で解きたい時に' }
        ],
        faq: [
          { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
          { q: 'いつまで見られますか？', a: '期限はありません。ずっと見られます。' },
          { q: 'どの科目ですか？', a: '物理基礎・化学基礎・生物基礎・地学基礎・物理・化学・生物です。必要な科目だけを選べます。' }
        ]
      }
    },
    {   // 中学生：学年ごとに1つ（塾長 2026/12/22：1学年 4,980円・3学年セット 9,800円・1日3教科30問で15日）。まだ出さない（hidden）。出すと、中学生の人にだけ先に見える（groups）
      id: 'chugaku', band: 'chu', hidden: true, art: '/app/img/0e4ba75e37.webp', item: '/app/img/bead024a44.webp', g: '中', en: 'JUNIOR HIGH', kind: 'kouza', tag: '中学生', name: '中学生講座', color: 'var(--wood)', price: 4980, open: false,
      fix: {}, room: true,
      subs: [
        { id: 'chu1', name: '中1講座', lv: 7, units: [['1日目', [['英語：be動詞と一般動詞', 10], ['数学：正の数・負の数のたし算とひき算', 10], ['国語：漢字の読み', 10]]], ['2日目', [['理科：植物のつくりと分類', 10], ['社会：世界の姿と緯度・経度（地理）', 10], ['英語：否定文と疑問文', 10]]], ['3日目', [['数学：かけ算・わり算と四則の計算', 10], ['国語：漢字の書き（同じ読みの漢字の使い分け）', 10], ['理科：動物の分類', 10]]], ['4日目', [['社会：世界の気候と暮らし（地理）', 10], ['英語：複数形と代名詞', 10], ['数学：文字と式', 10]]], ['5日目', [['国語：文の組み立て（主語・述語・修飾語・文節）', 10], ['理科：物質の性質と密度', 10], ['社会：アジア州とヨーロッパ州（地理）', 10]]], ['6日目', [['英語：疑問詞', 10], ['数学：一次方程式', 10], ['国語：品詞の見分け方', 10]]], ['7日目', [['理科：気体と水溶液', 10], ['社会：アフリカ州・南北アメリカ州・オセアニア州（地理）', 10], ['英語：三人称単数のs', 10]]], ['8日目', [['数学：方程式の文章題', 10], ['国語：指示する語と接続する語', 10], ['理科：状態変化と蒸留', 10]]], ['9日目', [['社会：文明のおこりと縄文〜古墳時代（歴史）', 10], ['英語：現在進行形とcan', 10], ['数学：比例と反比例', 10]]], ['10日目', [['国語：説明文を読む①', 10], ['理科：光・音・力', 10], ['社会：飛鳥〜平安時代（歴史）', 10]]], ['11日目', [['英語：過去形', 10], ['数学：平面図形と空間図形', 10], ['国語：物語を読む①', 10]]], ['12日目', [['理科：火山・地震・地層', 10], ['社会：鎌倉・室町時代（歴史）', 10]]]] },
        { id: 'chu2', name: '中2講座', lv: 8, units: [['1日目', [['英語：be動詞の過去と過去進行形', 10], ['数学：式の計算', 10], ['国語：熟語の組み立てと四字熟語', 10]]], ['2日目', [['理科：物質の分解と化学式', 10], ['社会：日本の姿と時差（地理）', 10], ['英語：未来の文', 10]]], ['3日目', [['数学：連立方程式', 10], ['国語：ことわざ・慣用句・故事成語', 10], ['理科：化学変化と質量', 10]]], ['4日目', [['社会：日本の地形と気候（地理）', 10], ['英語：助動詞', 10], ['数学：連立方程式の文章題', 10]]], ['5日目', [['国語：動詞の活用', 10], ['理科：細胞と、植物のはたらき', 10], ['社会：日本の人口・資源・産業（地理）', 10]]], ['6日目', [['英語：不定詞', 10], ['数学：一次関数の式とグラフ', 10], ['国語：助詞と助動詞', 10]]], ['7日目', [['理科：消化・呼吸・血液', 10], ['社会：九州〜近畿地方（地理）', 10], ['英語：動名詞', 10]]], ['8日目', [['数学：一次関数の利用', 10], ['国語：敬語', 10], ['理科：電流と回路', 10]]], ['9日目', [['社会：中部〜北海道地方（地理）', 10], ['英語：There is と接続詞', 10], ['数学：平行線と角・多角形', 10]]], ['10日目', [['国語：説明文を読む②', 10], ['理科：電力と磁界', 10], ['社会：世界の動きと戦国・安土桃山時代（歴史）', 10]]], ['11日目', [['英語：比較', 10], ['数学：合同と、三角形・四角形', 10], ['国語：物語を読む②', 10]]], ['12日目', [['理科：気象の観測と雲のでき方', 10], ['社会：江戸時代（歴史）', 10], ['英語：受け身とまとめの長文', 10]]], ['13日目', [['数学：確率と箱ひげ図', 10], ['国語：古文に親しむ', 10], ['理科：前線と日本の天気', 10]]], ['14日目', [['社会：開国と明治維新（歴史）', 10]]]] },
        { id: 'chu3', name: '中3講座', lv: 9, units: [] }
      ],
      set: { id: 'chuset', name: '中学 3学年セット', d: '中1・中2・中3の3つ分', price: 9800, room: false },
      an: { faq: [
        { q: '1日にどのくらい、かかりますか？', a: '1日3教科・30問で、30分ほどが目安です。前半の5問ずつ（15問）だけでも、その日は達成になります。' },
        { q: '15日で終わらなくても大丈夫ですか？', a: '大丈夫です。「1日目」は日付ではなく順番なので、いつ始めても、何日休んでも、続きの日から進められます。1日に2日ぶん進めることもできます。期限もありません。' },
        { q: 'ほかの学年の講座も使えますか？', a: '使えます。前の学年の復習や、次の学年の先取りに。3学年まとめたセットもあります。' },
        { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
        { q: 'いつまで見られますか？', a: '期限はありません。ずっと見られます。' }
      ] }
    },
    {   // 社会：まだ出さない（hidden）。5科目とも部屋はできていて、確かめる人とスタッフだけが入れる。値段は1科目 4,980円で決定（塾長 2026/12/22）。支払いリンクと売り出す日が決まってから出す
      id: 'shakai', hidden: true, art: '/app/img/0e10c0847b.webp', item: '/app/img/bf1d961606.webp', g: '社', en: 'SOCIAL STUDIES', kind: 'kouza', tag: '社会', name: '社会講座', color: 'var(--s-so, var(--wood))', price: 4980, open: false,
      fix: {}, room: true,
      subs: [
        { id: 'nihonshi', name: '日本史', kv: '/app/img/52aec9e68a.webp', units: [['原始・古代', [['旧石器時代と縄文時代', 8], ['弥生時代と小国の分立', 8], ['ヤマト政権と古墳文化', 8], ['飛鳥の政治と文化', 8], ['律令制度と奈良時代の政治', 8], ['天平文化と平安時代の初め', 8], ['摂関政治と国風文化', 8]]], ['中世', [['院政と平氏の政権', 8], ['鎌倉幕府の成立と執権政治', 8], ['モンゴル襲来と鎌倉時代の社会', 8], ['鎌倉文化', 8], ['建武の新政と室町幕府', 8], ['室町時代の対外関係', 8], ['惣村・一揆と応仁の乱', 8], ['室町文化', 8], ['戦国大名と都市', 8]]], ['近世', [['織豊政権と桃山文化', 8], ['江戸幕府の成立と支配のしくみ', 8], ['江戸時代初期の外交', 8], ['文治政治と元禄文化', 8], ['江戸時代の産業と交通', 8], ['幕政の改革', 8], ['江戸時代後期の学問と文化', 8]]], ['近代', [['開国と幕府の滅亡', 8], ['明治維新と諸改革', 8], ['自由民権運動と憲法', 8], ['条約改正と日清戦争', 8], ['日露戦争と国際関係', 8], ['産業革命と社会運動', 8], ['明治の文化', 8], ['大正政変と第一次世界大戦', 8], ['政党政治の発展と大正文化', 8], ['恐慌と満洲事変', 8], ['日中戦争と太平洋戦争', 8]]], ['現代', [['占領と戦後の改革', 8], ['国際社会への復帰と高度経済成長', 8], ['現代の日本', 8]]]] },
        { id: 'sekaishi', name: '世界史', kv: '/app/img/9b7a221d97.webp', units: [['古代の世界', [['古代オリエントと地中海東岸', 8], ['古代ギリシア', 8], ['ヘレニズムと古代ローマ', 8], ['キリスト教の成立とローマ帝国の変化', 8], ['古代インドと東南アジアの国々', 8], ['中国文明と秦・漢', 8], ['魏晋南北朝と隋・唐', 8], ['内陸アジアと東アジアの国々', 8]]], ['中世の世界', [['イスラーム教の成立と発展', 8], ['イスラーム諸王朝の展開', 8], ['西ヨーロッパ世界の成立', 8], ['封建社会と教会の力', 8], ['十字軍と都市の発展', 8], ['ビザンツ帝国と東ヨーロッパ', 8], ['百年戦争と王権の伸び', 8], ['宋と北方の諸民族', 8], ['モンゴル帝国と元', 8]]], ['近世の世界', [['明と清', 8], ['オスマン帝国・サファヴィー朝・ムガル帝国', 8], ['大航海時代', 8], ['ルネサンスと宗教改革', 8], ['主権国家と絶対王政', 8], ['17〜18世紀のヨーロッパの文化と革命', 8]]], ['近代の世界', [['産業革命とアメリカの独立', 8], ['フランス革命とナポレオン', 8], ['ウィーン体制と1848年の革命', 8], ['イタリア・ドイツの統一とロシア', 8], ['アメリカ合衆国の発展と19世紀の文化', 8], ['アジア諸地域の動揺と植民地化', 8], ['清の動揺と辛亥革命', 8], ['帝国主義と世界の分割', 8]]], ['現代の世界', [['第一次世界大戦とロシア革命', 8], ['ヴェルサイユ体制と戦間期の世界', 8], ['世界恐慌とファシズム・第二次世界大戦', 8], ['冷戦と第三世界', 8], ['冷戦の終わりと現在の世界', 8]]]] },
        { id: 'chiri', name: '地理', kv: '/app/img/80e906d6ec.webp', units: [['地図と自然環境', [['地球の姿と時差', 8], ['地図と地理情報システム', 8], ['大地形とプレート', 8], ['山地と平野の地形', 8], ['海岸・氷河・乾燥・カルストの地形', 8], ['気温・降水と大気の大循環', 8], ['ケッペンの気候区分', 8], ['熱帯と乾燥帯のくらし', 8], ['温帯・亜寒帯・寒帯のくらし', 8], ['海流と陸水・土壌と植生', 8], ['日本の自然と災害', 8]]], ['産業と資源', [['農業の成り立ちと分類', 8], ['世界の主な農産物', 8], ['林業と水産業・食料問題', 8], ['エネルギー資源と鉱産資源', 8], ['工業の立地と発展', 8], ['世界の工業地域', 8], ['交通・通信と貿易', 8], ['第3次産業と観光', 8]]], ['人口・都市・文化', [['人口と人口問題', 8], ['村落と都市の成り立ち', 8], ['都市問題と都市計画', 8], ['民族・言語・宗教', 8], ['国家と国際機構・民族問題', 8]]], ['世界の地域', [['東アジア・東南アジア', 8], ['南アジア・西アジア・中央アジア', 8], ['アフリカ', 8], ['ヨーロッパ・ロシア', 8], ['アングロアメリカ・ラテンアメリカ', 8], ['オセアニアと日本', 8]]]] },
        { id: 'seikei', name: '政治経済', kv: '/app/img/65be545452.webp', units: [['民主政治の基本', [['民主政治の原理と社会契約説', 8], ['人権の歴史', 8], ['世界の主な政治体制', 8], ['日本国憲法の成立と基本原理', 8], ['平和主義と安全保障', 8], ['平等権と自由権', 8], ['社会権・参政権・請求権と新しい人権', 8]]], ['日本の政治のしくみ', [['国会', 8], ['内閣と行政', 8], ['裁判所と司法制度', 8], ['地方自治', 8], ['選挙と政党', 8], ['世論・圧力団体と政治参加', 8]]], ['現代の経済', [['経済思想と資本主義の歩み', 8], ['市場のしくみと価格', 8], ['市場の失敗と独占禁止', 8], ['企業と株式会社', 8], ['国民所得と経済成長', 8], ['物価と景気変動', 8], ['金融のしくみと日本銀行', 8], ['財政のしくみと租税', 8], ['戦後の日本経済の歩み', 8]]], ['国民の福祉とくらし', [['中小企業と農業', 8], ['消費者問題と公害・環境', 8], ['労働問題と労働三法', 8], ['社会保障制度', 8]]], ['国際政治と国際経済', [['国際社会と国際連合', 8], ['冷戦と軍縮・地域紛争', 8], ['貿易と国際収支・為替相場', 8], ['国際経済体制と地域統合・南北問題', 8]]]] },
        { id: 'rinri', name: '倫理', kv: '/app/img/9cca2d3577.webp', units: [['青年期と人間', [['青年期の課題と自己形成', 8], ['欲求と防衛機制・心の働き', 8]]], ['源流思想', [['古代ギリシアの自然哲学とソフィスト', 8], ['ソクラテスとプラトン', 8], ['アリストテレスとヘレニズムの思想', 8], ['ユダヤ教とキリスト教', 8], ['キリスト教の展開', 8], ['イスラーム教', 8], ['古代インドの思想と仏教の成立', 8], ['仏教の展開', 8], ['儒家の思想', 8], ['道家と諸子百家・朱子学と陽明学', 8]]], ['西洋の近代と現代の思想', [['ルネサンスと宗教改革・モラリスト', 8], ['経験論と合理論', 8], ['社会契約説', 8], ['カントの思想', 8], ['ヘーゲルと功利主義', 8], ['社会主義とプラグマティズム', 8], ['実存主義', 8], ['現代の思想1（無意識・構造主義・言語）', 8], ['現代の思想2（フランクフルト学派・公共性・正義）', 8]]], ['日本の思想', [['古代の日本人の心と聖徳太子・平安仏教', 8], ['鎌倉仏教', 8], ['江戸時代の儒学', 8], ['国学と町人・農民の思想', 8], ['幕末から明治の思想', 8], ['近代の日本の思想', 8]]], ['現代の課題', [['生命倫理・環境倫理・情報社会', 8]]]] }
      ],
      an: { faq: [
        { q: 'いつから見られますか？', a: 'お支払いが済むと、すぐに家勉部の中で開けます。' },
        { q: 'いつまで見られますか？', a: '期限はありません。本入部をしていなくても、ずっと見られます。' },
        { q: '2つ以上の科目を申し込めますか？', a: '申し込めます。科目ごとに、それぞれお申込みください。' }
      ] }
    }
  ];
  var LIST = ALL.filter(function (c) { return !c.hidden; });   // 画面に出す講座

  /* ---------- 紹介のページ（古典・数学・理科）の言葉と画面 ----------
     画面は /app/ippan/kouza/shots/ の写真：本物の部屋に、紹介のために書いた見本問題を入れて撮った物（scripts/kouza-room/shots.mjs）。
     有料の問題・解説は載せない（古文単語の2枚だけは、塾オリジナルの本物の単語）。
     ★ 書いてよいのは、部屋に本当にある物だけ（中身にない「時間配分」「記述対策」などは書かない）。問題はどれも「基礎」 */
  function shotsOf(c) { return (c.group || c.id) === 'chugaku' ? 'chugaku' : c.group || c.id === 'kobun' ? c.id : { sugaku: 'sugaku1a', rika: 'kagaku', shakai: 'nihonshi' }[c.id]; }
  var LEVEL = { q: 'どのくらいの難しさですか？', a: '基礎の問題です。教科書の内容を、自分の力で解けるようにするための講座で、難問や過去問の演習は入っていません。' };
  var SCENE = {
    play: { s: 'play', t: ['拡大しなくていい。', 'スマホで、そのまま解ける'], d: 'A4の問題を、1問ずつスマホの幅に組み直しました。文字も図も、読める大きさのまま。電車の中でも、開いたらすぐ1問です。' },
    ans: { s: 'ans', t: ['答えたその場で、', '「なぜ」がわかる'], d: '全部の問題に解説つき。どこから考え始めるかを、図と式で確かめられます。わからないまま次へ進むことが、なくなります。' },
    unit: { s: 'unit', t: ['やり直すのは、', '×だけでいい'], d: '初回の結果が、1問ずつ残ります。できなかった問題だけを、できるまで。全部できると、単元に王冠がつきます。' },
    home: { s: 'home', t: ['がんばった分が、', '完成度で見える'], d: '「あと1問で完成」まで、ひと目でわかります。忘れかけたころに「今日の復習」が届くので、解いた問題が、ずっと身につきます。' }
  };
  var LP = {
    kobun: {
      kv: '/app/img/963ab58226.webp', h: ['単語も文法も句法も、', 'これ1つで'], lead: '塾オリジナルのイラスト古文単語、古文法、漢文の句法。古典の基礎を、スマホで最後まで進められます。', cover: '単語も、文法も、漢文の句法も。古典の基礎をこれ1つで',
      set: [['古文単語', 300, '語', '絵とコアイメージで'], ['古文法', 100, '問', '助動詞・敬語・識別まで'], ['漢文', 229, '問', '句法と重要語']], front: 'kobun-card',
      who: ['単語の訳を丸暗記して、すぐ忘れてしまう方', '助動詞や識別が、あいまいなままの方', '漢文を、何から始めればいいかわからない方'],
      scenes: [{ img: 'kobun-card', t: ['丸暗記をやめて、', '絵で覚える'], d: '1つの単語に、1枚の絵と「コアイメージ」。意味がいくつあっても、もとの感覚が1つわかれば思い出せます。くわしい解説と、解説動画つき。', k: '古文単語 300語' }, { s: 'ans', k: '古文法 100問', t: ['「なんとなく」をやめて、', '文法で見分ける'], d: '用言の活用から、助動詞・助詞・敬語・識別まで。答えたその場で、どこを見て判断するかを表で確かめられます。' }, { img: 'kobun-kanbun-ans', k: '漢文 229問', t: ['句法がわかると、', '漢文は読める'], d: '返り点と再読文字から、使役・受身・否定・反語まで。形と読みと意味を、1問ずつ身につけます。重要語も入っています。' }, { img: 'kobun-list', k: '古文単語', t: ['赤シートで、', 'すきま時間に確かめる'], d: '意味をかくして、25語ずつ。押した所だけが開くので、覚えたかどうかがすぐわかります。' }, SCENE.unit, SCENE.home]
    },
    sugaku: {
      kv: '/app/img/20ad90c553.webp', h: ['「読めばわかる」を、', '「自分で解ける」に'], lead: '基礎の問題を、1問ずつ。図と式の解説で考え方を確かめて、×だけをもう一度。全部○になるまで、順番に進められます。', cover: '「読めばわかる」を、「自分で解ける」に',
      who: ['解説を読めばわかるのに、自分では解けない方', '基礎の抜けている単元を、まとめてうめたい方', '問題集が、いつも途中で止まってしまう方'], scenes: [SCENE.play, SCENE.ans, SCENE.unit, SCENE.home], faq: LEVEL
    },
    rika: {
      kv: '/app/img/7cfef9fad5.webp', h: ['用語を覚えて、', '終わりにしない理科'], lead: '用語も計算も、1問ずつ解きながら。「なぜそうなるか」まで解説で確かめて、×だけをもう一度解きます。', cover: '用語も計算も、「なぜ」から解けるようになる',
      who: ['用語は覚えたのに、問題になると解けない方', '計算で、どの式を使うか迷ってしまう方', '基礎を、短い時間でひと通り確かめたい方'], scenes: [SCENE.play, SCENE.ans, SCENE.unit, SCENE.home], faq: LEVEL
    }
  };
  LP.shakai = {
    kv: '/app/img/b5e8cc9641.webp', h: ['「なんとなく○」を、', '「ここが違う」に'], lead: 'まぎらわしい文の、どこが誤りかを見ぬく力をつけます。1問ごとに、正しい語・理由・覚える形まで、その場でわかります。', cover: 'どこが誤りかを、理由ごと見ぬけるようになる',
    who: ['用語は見たことがあるのに、正誤問題でまちがえる方', '似た人名や用語が、ごちゃごちゃになる方', '共通テストの社会を、すきま時間で固めたい方'],
    scenes: [
      { s: 'play', t: ['読んで、選ぶだけ。', '数分でも進む'], d: '教科書の大事な所を、まぎらわしい文にして出題します。○か×か、4つから1つか。移動中や寝る前の、短い時間に向いています。' },
      { s: 'ans', t: ['どこが違うかが、', '文の中に出る'], d: '誤りの語に線が引かれ、すぐ横に正しい語。なぜ違うのか、何とまぎらわしいのかまで解説します。最後に「ここを覚える」を1行で。' }, SCENE.unit, SCENE.home],
    faq: { q: 'どのくらいの難しさですか？', a: '教科書の基本から、共通テストの正誤問題で問われる所までです。土台を固めるための講座なので、資料や地図の読み取り、記述・論述の対策は入っていません。' }
  };
  LP.chugaku = {
    kv: '/app/img/5a2aaabde0.webp', h: ['1日30分、15日で、', '5教科をひと回り'], lead: '1日3教科・10問ずつ。その学年の大事な所を、読んで、解いて、その場でなおします。15日は目安です。いつ始めても、途中で休んでも、続きから進められます。', cover: '1日3教科・30分。15日で、その学年の大事な所をひと回り',
    who: ['何から復習すればいいか、わからない方', '問題集を買っても、続いたことがない方', '受験の前に、基礎をひと通り確かめたい方'],
    scenes: [
      { s: 'home', t: ['今日やる3教科が、', '開けばわかる'], d: '計画を立てなくても大丈夫。その日の3教科が並びます。前半の5問ずつだけでも、その日は達成。休んだ日があっても、そのまま続きから始められます。' },
      { s: 'unit', t: ['はじめに、', 'ここだけ読む'], d: 'その単元で使うことを、短くまとめました。先に読んでから解くので、忘れている所があっても始められます。' },
      { s: 'play', t: ['1教科、10問。', '図も文章もスマホで'], d: '前半は基本、後半は定期テスト、最後の1問は力だめし。やさしい問題から始まるので、手が止まりにくくなっています。' },
      { s: 'ans', t: ['まちがえた理由が、', 'その場でわかる'], d: 'どこから考えるか、ほかの答えはなぜちがうのかまで、1問ずつ解説します。最後に「ここを覚える」を1行で。' }],
    faq: { q: '中3の講座だけで、受験の対策になりますか？', a: '中3で習う内容の基礎と、入試の基本の問題までです。中1・中2の内容もあわせて確かめたい方は、3学年セットをおすすめします。志望校の過去問の演習は入っていません。' }
  };
  var SCENE_ART = { nayami: '/app/img/0b6137891b.webp', kansei: '/app/img/4e12d660b3.webp', list: '/app/img/943d31c3b4.webp' };
  function kvHTML(src, cls) { return '<div class="kz-kv' + (cls ? ' ' + cls : '') + '"><img src="' + src + '" width="1080" height="700" alt=""' + (cls === 'in' ? ' loading="lazy"' : '') + '></div>'; }
  function lpOf(c) { return LP[c.group || c.id]; }
  function phone(name, alt, cls) { return '<span class="kz-ph' + (cls ? ' ' + cls : '') + '"><img src="' + PAGE + 'shots/' + name + '.webp" width="600" height="1298" alt="' + esc(alt) + '"' + (cls === 'hero' || cls === 'back' ? '' : ' loading="lazy"') + '></span>'; }

  /* ---------- 小さな道具 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function yen(n) { return Number(n).toLocaleString('ja-JP'); }
  function find(id) {   // 科目（数学1A など）は、まとめの講座（数学）に名前と単元をかぶせて返す
    for (var i = 0; i < ALL.length; i++) {
      var c = ALL[i]; if (c.id === id) return c;
      if (c.set && c.set.id === id) { var t = {}, z; for (z in c) t[z] = c[z]; for (z in c.set) t[z] = c.set[z]; t.group = c.id; t.subs = null; t.set = null; t.units = null; t.members = c.subs; t.open = !!c.setOpen; return t; }   // 3学年セット
      for (var j = 0; j < (c.subs || []).length; j++) if (c.subs[j].id === id) { var o = {}, k; for (k in c) o[k] = c[k]; for (k in c.subs[j]) o[k] = c.subs[j][k]; o.group = c.id; o.subs = null; o.set = null; o.an = {}; for (k in c.an) if (k !== 'title') o.an[k] = c.an[k]; return o; }
    }
    return null;
  }
  function has(have, c) { return !!(have && (have[c.id] || (c.subs || []).some(function (x) { return have[x.id]; }))); }   // 払い済みか（まとめの講座は、どれか1科目でも）
  function qn(c) { return (c.units || []).reduce(function (n, g) { return g[1].reduce(function (m, u) { return m + u[1]; }, n); }, 0); }
  function un(c) { return (c.units || []).reduce(function (n, g) { return n + g[1].length; }, 0); }
  function pageUrl(c, an) { return PAGE + (c ? '?c=' + c.id + (an ? '&an=1' : '') : (an ? '?an=1' : '')); }
  function applyUrl(c) { return PORTAL + '?kouza=' + c.id; }
  // 決まっていればそれ、案を見る時だけ案（出す物が無ければ空）
  var READY = ['one', 'inside', 'faq'];   // 部屋を開いた講座（c.ready）では、案ではなく本当の中身として出す所
  function val(c, k, an) { return c.fix[k] != null ? { v: c.fix[k], an: false } : c.ready && READY.indexOf(k) >= 0 && c.an[k] != null ? { v: c.an[k], an: false } : an && c.an[k] != null ? { v: c.an[k], an: true } : null; }
  var AN = '<span class="t-badge gold kz-an">案</span>';
  /* 絵（docs/OUSAMA_CHARA.md の J.）：art は王様＋持ち物（紹介・申込の見出し）、item は持ち物だけ（表紙・小さな印）。無い時は大きな字（data-g） */
  var DONE_ART = '/app/img/962a635b18.webp';   // 本入部が済んだ（部員証を下げて喜ぶ王様）
  function thumb(c, sm) { return '<span class="kz-thumb' + (sm ? ' sm' : '') + (c.item ? ' has-art' : '') + '" data-g="' + c.g + '" style="--kz-c:' + c.color + '" aria-hidden="true">' + (c.item ? '<img src="' + c.item + '" alt="" loading="lazy">' : '') + '</span>'; }
  function heroArt(c, src, item) { src = src || c.art; return src ? '<div class="kz-stage' + (item ? ' item' : '') + '" style="--kz-c:' + c.color + '"><img class="' + (item ? '' : 't-ou ') + 'kz-stage-art" src="' + src + '" alt=""></div>' : ''; }
  // 講座の名前：案の名前（an.title）は ?an=1 の時だけ。ふだんは決まっている名前
  function nm(c, an) { return an && c.an.title ? esc(c.an.title) : esc(c.name); }
  function nmAn(c, an) { return an && c.an.title ? AN : ''; }

  var ICON = {
    video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    room: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    medal: '<circle cx="12" cy="14" r="6"/><path d="M8.5 9L6 3h4l2 4 2-4h4l-2.5 6"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 16.2a6 6 0 0 0 0-8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 19.1a10 10 0 0 0 0-14.2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>'
  };
  function ic(name, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[name] + '</svg>'; }

  /* 値段（数字と単位は baseline でそろえる。箱の側は center） */
  function priceHTML(c, an, size) {
    var u = val(c, 'unit', an);
    return '<span class="kz-price' + (size ? ' ' + size : '') + '"><b class="t-num">' + yen(c.price) + '</b><span class="u">円' + (u ? '<em>／' + esc(u.v) + '</em>' : '') + '</span><small>税込</small></span>';
  }
  function stateHTML(c, have) { return has(have, c) ? '<span class="kz-st on"><i></i>' + (c.subs ? '申込ずみの科目あり' : '申込ずみ') + '</span>' : c.open ? '<span class="kz-st on"><i></i>受付中</span>' : '<span class="kz-st"><i></i>受付準備中</span>'; }
  function eyebrow(t, c) { return t ? '<p class="kz-eye"' + (c ? ' style="--kz-c:' + c.color + '"' : '') + '><i></i>' + t + '</p>' : ''; }
  // 章の見出し（冬イベと同じ：番号・英字・見出し）
  function chap(no, en, t, an) { return '<header class="kz-ch"><h2>' + esc(t) + (an ? AN : '') + '</h2></header>'; }   // 番号・英字は出さない（2026/12/21：テンプレートに見えるため）
  function topbar(href, label, isBtn) {
    return '<div class="kz-top">' + (isBtn ? '<button class="kz-back" type="button" data-kz-home>' : '<a class="kz-back" href="' + href + '">') + ic('back') + esc(label) + (isBtn ? '</button>' : '</a>') +
      '<img class="kz-logo" src="/app/img/854d3e1439.webp" alt="家勉部"></div>';
  }

  /* 本入部の案内は 1/7 から（塾長 2026/12/22：合宿のあいだは「このあとお金がかかる」と思わせず、どんどんやってもらう。続けたい人には、終わってから）。
     それまでは一覧・＋α強化・英単語・マイページ・メニューのどこにも出さない。見本は &lock=1 で 1/7 からの形。もう本入部した人の管理は、いつも出す */
  var BU_FROM = Date.parse('2027-01-07T00:00:00+09:00');   // camp.mjs の CAMP.end と同じ日
  function buShow() { var q = new URLSearchParams(location.search); return Date.now() >= BU_FROM || (!!q.get('pv') && q.get('lock') === '1'); }

  /* ---------- 一覧 ---------- */
  function listHTML(an) {
    var h = topbar(PORTAL, '家勉部');
    h += kvHTML(SCENE_ART.list) + '<section class="kz-hero kz-list-h">' +
      '<h1><span>どれから始める？</span><span>家勉部の講座</span></h1>' +
      '<p class="kz-lead">部室での毎日に、もう一歩。<br>' + (an || buShow() ? '本入部と、教科ごとの講座。' : '教科ごとの講座。') + '</p></section>';
    if (an) h += anNote();
    return h + itemsHTML(an) + footHTML(an);
  }
  /* 学年で出し分け（塾長 2026/12/22）：中学生まで（保護者はお子さまの学年）＝中学生の講座が先・高校の講座は「高校生になったら」の下。
     高校生から上＝中学生の講座は出さない。まだ分からない人（ログイン前）＝高校の講座の下に「中学生の方へ」。家勉部で1回分かったら、その端末に覚えて講座のページでも使う */
  function band() {
    var me = Kouza.me || null, b = '';
    if (me && (me.role || me.level)) { b = me.level ? (me.level <= 9 ? 'chu' : 'kou') : me.role === '中学生' || me.role === '小学生' ? 'chu' : me.role === '保護者' || me.role === 'その他' ? '' : 'kou'; try { localStorage.setItem('kz_band', b); } catch (e) {} return b; }
    try { b = localStorage.getItem('kz_band') || ''; } catch (e) {}
    return b;
  }
  function groups() {   // [{ t: 見出し, d: 一言, L: 講座 }]
    var ks = LIST.filter(function (c) { return c.kind === 'kouza'; }), J = ks.filter(function (c) { return c.band === 'chu'; }), H = ks.filter(function (c) { return c.band !== 'chu'; }), b = band(), g;
    if (b === 'chu') g = [{ t: '中学生の講座', L: J }, { t: '高校生になったら', d: '高校の勉強が始まったら、ここから追加できます', L: H }];
    else g = [{ t: '教科の講座', L: H }].concat(b === 'kou' ? [] : [{ t: '中学生の方へ', L: J }]);
    return g.filter(function (x) { return x.L.length; });
  }
  function itemsHTML(an, have) {   // 本入部のカードと講座の一覧（講座のページと、合宿の「＋α強化」のタブの両方で使う）。have … 払い済みの講座 { honnyubu: true, … }（本入部のカードを出さない・「申込ずみ」の札）
    have = have || {};
    var bu = LIST.filter(function (c) { return c.kind === 'bu'; })[0];
    var h = '';
    // 本入部（クリーム色の1枚）
    var one = val(bu, 'one', an);
    if (!have.honnyubu && (an || buShow())) h += '<a class="kz-member" href="' + pageUrl(bu, an) + '">' +
      (bu.item ? '<img class="kz-member-art" src="' + bu.item + '" alt="">' : '') +
      '<span class="kz-member-k">部員証</span>' +
      '<span class="kz-member-t">家勉部 <b>' + esc(bu.name) + '</b></span>' +
      (one ? '<span class="kz-member-d">' + esc(one.v) + (one.an ? AN : '') + '</span>' : '') +
      '<span class="kz-member-f">' + priceHTML(bu, an) + '<span class="kz-go t-nw">くわしく見る' + ic('chev') + '</span></span></a>';
    // 講座：1つずつ大きな表紙。右下に、本物の画面をのぞかせる
    groups().forEach(function (g) {
    h += chap('', '', g.t) + (g.d ? '<p class="kz-band-d">' + g.d + '</p>' : '') + '<div class="kz-covers">';
    g.L.forEach(function (c) {
      var p = LP[c.id];
      h += '<a class="kz-cover" href="' + pageUrl(c, an) + '" style="--kz-c:' + c.color + '">' + phone(p.front || shotsOf(c) + '-ans', c.name + 'の画面', 'peek') +
        '<span class="kz-cover-m"><span class="kz-cover-tag"><i></i>' + esc(c.tag) + '</span><span class="kz-cover-t">' + esc(c.name) + '</span><span class="kz-cover-d">' + esc(p.cover) + '</span></span>' +
        '<span class="kz-cover-s">' + (c.subs ? c.subs.map(function (x) { return x.name; }) : c.chips || ['古文単語', '古文法', '漢文の句法']).map(function (x) { return '<i>' + esc(x) + '</i>'; }).join('') + '</span>' +
        '<span class="kz-cover-f">' + priceHTML(c, an) + stateHTML(c, have) + '</span></a>';
    });
    h += '</div>';
    });
    if (!LIST.some(function (c) { return c.open; })) h += '<p class="kz-tail">お申込みの受付は準備中です。始まったら、公式LINEでお知らせします</p>';
    return h;
  }

  /* ---------- 講座の紹介 ---------- */
  /* 紹介のページ（古典・数学・理科）：見出しと本物の画面 → できること（画面つき） → 科目・単元 → こんな方に → 質問 → 申込 */
  function goBtn(c, cls) { return c.subs && c.open ? '<a class="t-btn' + cls + '" href="#kzSubs">' + (c.id === 'sugaku' ? '範囲' : c.set ? '学年' : '科目') + 'を選ぶ</a>' : c.open ? '<a class="t-btn' + cls + '" href="' + applyUrl(c) + '">申し込む</a>' : '<button class="t-btn' + cls + '" type="button" disabled>受付準備中</button>'; }
  function lpHTML(c, an) {
    var p = lpOf(c), sh = shotsOf(c), one = c.subs ? '1' + (c.id === 'sugaku' ? '範囲' : c.set ? '学年' : '科目') : '受講料';
    var faq = c.an.faq.filter(function (x) { return !(c.open && !c.ready && /^いつから/.test(x.q)); });   // 受付中でも部屋がまだの時は「すぐに開けます」と書かない
    if (p.faq) faq = [p.faq].concat(faq);
    var h = c.group ? topbar(pageUrl(find(c.group), an), find(c.group).name) : topbar(pageUrl(null, an), '講座の一覧');
    h += (c.kv || p.kv ? kvHTML(c.kv || p.kv) : '') + '<section class="kz-lp-h" style="--kz-c:' + c.color + '">' + '<p class="kz-lp-n">' + nm(c, an) + nmAn(c, an) + '</p><h1>' + p.h.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</h1><p class="kz-lead">' + esc(p.lead) + '</p>' +
      '<div class="kz-duo">' + phone(sh + '-home', c.name + 'のホームの画面', 'back') + phone(p.front || sh + '-ans', '問題を解いて、解説を読む画面', 'hero') + '</div></section><p class="kz-shot-n">実際の画面です。問題は、紹介のための見本です</p>';
    h += '<dl class="kz-facts"><div><dt>' + one + '</dt><dd>' + priceHTML(c, an, 'sm') + '</dd></div><div><dt>支払い</dt><dd>1回だけ</dd></div><div><dt>見られる期間</dt><dd>ずっと</dd></div></dl>';
    if (p.set) h += '<ul class="kz-set">' + p.set.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span class="n"><strong class="t-num">' + x[1] + '</strong>' + x[2] + '</span><small>' + esc(x[3]) + '</small></li>'; }).join('') + '</ul>';
    if (c.open) h += '<div class="kz-lp-go">' + goBtn(c, '') + '</div>';
    h += '<section class="kz-sec">' + chap('', '', 'この講座でできること') + '<div class="kz-scenes">' + p.scenes.map(function (x) {
      return '<article class="kz-scene">' + (x.k ? '<em class="kz-scene-k">' + esc(x.k) + '</em>' : '') + '<h3>' + x.t.map(function (y) { return '<span>' + esc(y) + '</span>'; }).join('') + '</h3><p>' + esc(x.d) + '</p>' + phone(x.img || sh + '-' + x.s, x.t.join('') + 'の画面', x.s === 'play' ? 'short' : '') + '</article>';
    }).join('') + '</div><p class="kz-print">' + ic('doc') + '<span><b>紙で解きたい日は、プリントで</b>問題と、解答・解説を、単元ごとに印刷できます</span></p></section>';
    if (c.subs) h += subsHTML(c, an);
    if (c.units) h += unitsHTML(c, an);
    h += '<section class="kz-sec">' + chap('', '', 'こんな方に') + kvHTML(SCENE_ART.nayami, 'in') + '<ul class="kz-who">' + p.who.map(function (x) { return '<li>' + ic('check') + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul></section>';
    h += '<section class="kz-sec">' + chap('', '', 'よくある質問') + faqHTML(faq) + '</section>';
    h += kvHTML(SCENE_ART.kansei, 'in end') + '<div class="kz-close"><p class="k">' + (c.subs ? one + 'の受講料' : '受講料') + '</p><p class="h">' + nm(c, an) + '</p>' + priceHTML(c, an, 'lg') + goBtn(c, '') +
      '<small>' + (c.open ? '家勉部にログインして、お申込みへ進みます' : '受付が始まったら、公式LINEでお知らせします') + '</small>' +
      '<ul class="kz-trust"><li>' + ic('check') + '<span>支払いは1回だけ。月々の支払いはありません</span></li><li>' + ic('check') + '<span>期限なし。買った講座は、ずっと見られます</span></li>' + (buShow() ? '<li>' + ic('check') + '<span>本入部をしていなくても使えます</span></li>' : '') + '</ul></div>' + footHTML(an);
    return h + '<div class="kz-bar"><div class="kz-bar-in"><div class="kz-bar-p"><span>' + nm(c, an) + '</span>' + priceHTML(c, an, 'sm') + '</div>' + goBtn(c, ' go') + '</div></div>';
  }
  function faqHTML(L) {
    return '<div class="kz-faq">' + L.map(function (x) { return '<details><summary><span class="kz-q t-num">Q</span><span>' + esc(x.q) + '</span>' + ic('chev', 'kz-fq-c') + '</summary><p>' + esc(x.a) + '</p></details>'; }).join('') + '</div>';
  }
  function detailHTML(c, an) {
    if (lpOf(c)) return lpHTML(c, an);
    var one = val(c, 'one', an), who = val(c, 'who', an), gain = val(c, 'gain', an), inside = val(c, 'inside', an), faq = val(c, 'faq', an), cmp = val(c, 'compare', an);
    var t = val(c, 'teacher', an), start = val(c, 'start', an), unit = val(c, 'unit', an);
    var bu = c.kind === 'bu', n = 0, no = function () { n++; return ('0' + n).slice(-2); };
    var h = c.group ? topbar(pageUrl(find(c.group), an), find(c.group).name) : topbar(pageUrl(null, an), '講座の一覧');
    h += heroArt(c) + '<section class="kz-hero kz-hero-c' + (c.art ? ' has-art' : '') + '" style="--kz-c:' + c.color + '" data-g="' + c.g + '">' +
      eyebrow(bu ? '' : esc(c.tag), c) +
      '<h1>' + (bu ? '<span>家勉部</span>' : '') + '<span>' + nm(c, an) + '</span></h1>' + (nmAn(c, an) ? '<p class="kz-sub">' + AN + '決まっている名前：' + esc(c.name) + '</p>' : '') +
      (one ? '<p class="kz-lead">' + esc(one.v) + (one.an ? AN : '') + '</p>' : '') + '</section>';
    if (an) h += anNote();
    // 事実の帯（細い線で区切る）
    h += '<dl class="kz-facts">' +
      '<div><dt>' + (bu ? '部費' : '受講料') + '</dt><dd>' + priceHTML(c, an, 'sm') + '</dd></div>' +
      '<div><dt>受け方</dt><dd>家勉部の中で</dd></div>' +
      '<div><dt>受付</dt><dd>' + (c.open ? '受付中' : '準備中') + '</dd></div></dl>';

    if (c.subs) h += subsHTML(c, an);
    if (c.units && (an || c.ready)) h += unitsHTML(c, an);
    if (!an && !one && !who && !gain && !inside) {
      h += '<div class="kz-wait">' + (c.art ? '<i class="kz-wait-ic">' + ic('doc') + '</i>' : '<img class="t-ou" src="/app/img/aad78bcbbc.webp" alt="">') + '<div><b>' + (c.open ? 'くわしい内容は、このページでお知らせします' : 'くわしい内容は、受付の前にお知らせします') + '</b><span>' + (c.open ? '中身は、できた物から家勉部の中に入ります' : '決まったら、公式LINEとこのページでお知らせします') + '</span></div></div>';
    }
    if (who) h += '<section class="kz-sec">' + chap(no(), 'FOR YOU', 'こんな方に', who.an) +
      '<ul class="kz-who">' + who.v.map(function (x) { return '<li>' + ic('check') + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul></section>';
    if (gain) h += '<section class="kz-sec">' + chap(no(), 'GOALS', bu ? '本入部でできること' : 'できるようになること', gain.an) +
      '<ol class="kz-gain">' + gain.v.map(function (x, i) { return '<li><b class="t-num">' + (i + 1) + '</b><div><strong>' + esc(x.t) + '</strong><span>' + esc(x.d) + '</span></div></li>'; }).join('') + '</ol></section>';
    if (cmp) h += '<section class="kz-sec">' + chap(no(), 'COMPARE', '仮入部と本入部', cmp.an) +
      '<div class="kz-cmp" role="table"><div class="kz-cmp-h" role="row"><span role="columnheader"></span><span role="columnheader">仮入部<small>無料</small></span><span role="columnheader" class="b">本入部<small>' + yen(c.price) + '円' + (unit ? '／' + esc(unit.v) : '') + '</small></span></div>' +
      cmp.v.map(function (r) { return '<div class="kz-cmp-r" role="row"><span role="cell">' + esc(r[0]) + '</span>' + cell(r[1], '') + cell(r[2], 'b') + '</div>'; }).join('') + '</div></section>';
    if (inside) h += '<section class="kz-sec">' + chap(no(), 'CONTENTS', bu ? '本入部で使えるもの' : '講座の中身', inside.an) +
      '<ol class="kz-toc">' + inside.v.map(function (x, i) {
        return '<li><span class="kz-ic">' + ic(x.i) + '</span><div><strong>' + esc(x.t) + '</strong><span>' + esc(x.d) + '</span></div>' + (c.room ? '' : '<em class="t-nw">準備中</em>') + '</li>';
      }).join('') + '</ol>' + (c.room ? '' : '<p class="kz-help">中身は、できた物から順に入ります</p>') + '</section>';
    if (t || start) h += '<section class="kz-sec">' + chap(no(), 'INFO', '講師・開講', (t && t.an) || (start && start.an)) + '<dl class="kz-info">' +
      (t ? '<div><dt>講師</dt><dd>' + esc(t.v) + '</dd></div>' : '') + (start ? '<div><dt>開講</dt><dd>' + esc(start.v) + '</dd></div>' : '') + '</dl></section>';
    if (faq) h += '<section class="kz-sec">' + chap(no(), 'FAQ', 'よくある質問', faq.an) + faqHTML(faq.v) + '</section>';
    // 終わりの申込（クリーム色の1枚）
    h += '<div class="kz-close"><p class="k">' + (bu ? '部費' : '受講料') + '</p><p class="h">' + nm(c, an) + '</p>' + priceHTML(c, an, 'lg') +
      (c.year && c.yearOpen ? '<p class="kz-year">年払いなら <b class="t-num">' + yen(c.year) + '</b>円／年<em class="t-nw">' + yen(c.price * 12 - c.year) + '円おトク</em></p>' : '') +
      (c.subs && c.open ? '<a class="t-btn" href="#kzSubs">科目を選ぶ</a>' : c.open ? '<a class="t-btn" href="' + applyUrl(c) + '">' + (bu ? '本入部する' : '申し込む') + '</a>' : '<button class="t-btn" type="button" disabled>受付準備中</button>') +
      '<small>' + (c.open ? '家勉部にログインして、お申込みへ進みます' : '受付が始まったら、公式LINEでお知らせします') + '</small></div>';
    h += footHTML(an);
    // 下に固定の申込（値段と押す所）
    h += '<div class="kz-bar"><div class="kz-bar-in"><div class="kz-bar-p"><span>' + nm(c, an) + '</span>' + priceHTML(c, an, 'sm') + '</div>' +
      (c.subs && c.open ? '<a class="t-btn go" href="#kzSubs">科目を選ぶ</a>' : c.open ? '<a class="t-btn go" href="' + applyUrl(c) + '">' + (bu ? '本入部する' : '申し込む') + '</a>' : '<button class="t-btn go" type="button" disabled>受付準備中</button>') +
      '</div></div>';
    return h;
  }
  /* 科目を選ぶ（数学・理科）：href … 紹介のページ、または申込の画面（家勉部の中では data-kz-sub） */
  function subsHTML(c, an, inApp, have) {
    return '<section class="kz-sec" id="kzSubs">' + chap('', '', c.id === 'sugaku' ? '範囲を選ぶ' : c.set ? '学年を選ぶ' : '科目を選ぶ') + '<div class="kz-subs">' + c.subs.map(function (x) {
      var got = have && have[x.id], mine = x.lv && Kouza.me && Kouza.me.level === x.lv, m = '<span class="kz-sub-m"><b>' + esc(x.name) + (mine ? '<em class="kz-mine-g">あなたの学年</em>' : '') + '</b><span>' + (got ? '申込ずみ・ずっと見られます' : un(x) + '単元・' + qn(x) + '問') + '</span></span>' + (got ? '<span class="kz-sub-go">ひらく</span>' : priceHTML(c, an, 'sm')) + '<span class="kz-chev">' + ic('chev') + '</span>';
      return inApp ? '<button type="button" class="kz-subc" data-kz-sub="' + x.id + '">' + m + '</button>' : '<a class="kz-subc" href="' + pageUrl(find(x.id), an) + '">' + m + '</a>';
    }).join('') + setHTML(c, an, inApp, have) + '</div><p class="kz-help">値段は、それぞれ1つ分です' + (c.set ? '。セットは、3つを別々に買うより' + yen(c.price * c.subs.length - c.set.price) + '円安くなります' : '') + '</p></section>';
  }
  function setHTML(c, an, inApp, have) {   // 3学年セット（中学生）
    if (!c.set) return ''; var x = find(c.set.id), got = have && have[x.id];
    var m = '<span class="kz-sub-m"><b>' + esc(x.name) + '</b><span>' + (got ? '申込ずみ・ずっと見られます' : esc(c.set.d)) + '</span></span>' + (got ? '<span class="kz-sub-go">ひらく</span>' : priceHTML(x, an, 'sm')) + '<span class="kz-chev">' + ic('chev') + '</span>';
    return inApp ? '<button type="button" class="kz-subc set" data-kz-sub="' + x.id + '">' + m + '</button>' : x.open ? '<a class="kz-subc set" href="' + applyUrl(x) + '">' + m + '</a>' : '<div class="kz-subc set">' + m + '</div>';
  }
  function unitsHTML(c, an) {
    return '<section class="kz-sec">' + chap('', '', '入っている単元') + '<p class="kz-uh"><b class="t-num">' + un(c) + '</b>単元・<b class="t-num">' + qn(c) + '</b>問' + (c.words ? '＋イラスト古文単語 <b class="t-num">' + c.words + '</b>語' : '') + '</p>' + c.units.map(function (g) {
      return '<details class="kz-units"' + (g === c.units[0] && g[1].length <= 10 ? ' open' : '') + '><summary><span>' + esc(g[0]) + '</span>' + ic('chev', 'kz-fq-c') + '</summary><ul>' + g[1].map(function (u) { return '<li><span>' + esc(u[0]) + '</span><span class="t-nw"><span class="t-num">' + u[1] + '</span>問</span></li>'; }).join('') + '</ul></details>';
    }).join('') + '</section>';
  }
  function cell(v, cls) {
    var x = v === true ? '<span class="ok">' + ic('check') + '<b class="t-sr">使える</b></span>' : v === false ? '<span class="no">—<b class="t-sr">使えない</b></span>' : '<span class="tx">' + esc(v) + '</span>';
    return '<span role="cell"' + (cls ? ' class="' + cls + '"' : '') + '>' + x + '</span>';
  }
  function anNote() {
    var q = new URLSearchParams(location.search); q.delete('an'); var s = q.toString();
    return '<p class="kz-annote"><b>案を表示中</b>「案」の札の所は、まだ決まっていない中身です。<a href="' + location.pathname + (s ? '?' + s : '') + '">ふだんの見え方</a></p>';
  }
  function footHTML(an) {
    return '<nav class="kz-foot"><a href="' + PAGE + 'tokushoho.html' + (an ? '?an=1' : '') + '">特定商取引法に基づく表記</a><a href="' + PORTAL + '">家勉部へもどる</a></nav>';
  }

  /* ---------- 家勉部の中：申込の画面（s-kouza） ----------
     いまは「受付準備中」。お金の作り方が決まったら、ここに支払いの流れを足す */
  /* 本入部の払い方（月払い・年払い）。年払いは2か月分おトク */
  function plansHTML(plans, sel) {
    var m = plans.filter(function (p) { return p.plan === 'month'; })[0];
    return '<div class="kz-plans" role="radiogroup" aria-label="払い方">' + plans.map(function (p) {
      var y = p.plan === 'year', save = y && m ? m.price * 12 - p.price : 0;
      return '<button type="button" role="radio" class="kz-plan' + (p.plan === sel ? ' on' : '') + '" aria-checked="' + (p.plan === sel) + '" data-kz-plan="' + p.plan + '">' +
        (save ? '<span class="kz-plan-top">いちばんおトク</span>' : '') +
        '<span class="kz-plan-l">' + esc(p.label) + '</span>' +
        '<span class="kz-price"><b class="t-num">' + yen(p.price) + '</b><span class="u">円<em>／' + (y ? '年' : '月') + '</em></span></span>' +
        (save ? '<span class="kz-plan-d save t-nw">' + yen(save) + '円おトク</span>' : '<span class="kz-plan-d t-nw">毎月払う</span>') +
        '<i class="kz-plan-r" aria-hidden="true"></i></button>';
    }).join('') + '</div>';
  }
  /* 支払いの前の安心（塾長 2026/12/22）：Stripe が何の会社か・カード番号がどこへ行くか・本入部は、選んだ払い方の日付の例 */
  function trustHTML(bu, plan) {
    var li = function (t) { return '<li>' + ic('check') + '<span>' + t + '</span></li>'; };
    return '<div class="kz-safe"><div class="kz-safe-h">' + ic('lock') + '<div><b>カード払いは「Stripe」が代行します</b><span>Stripe（ストライプ）は、世界中の会社やお店が使っている、ネットのカード払い専門の会社です</span></div></div><ul>' +
      li('カード番号は Stripe に直接送られます。<b>家勉部には見えず、残りません</b>') +
      li('ボタンを押すと、Stripe の支払い画面に移ります') +
      li('払い終わると、自動で' + (bu ? '本入部になります' : '講座が開きます')) + '</ul></div>' + (bu ? exampleHTML(plan === 'year') : '');
  }
  function exampleHTML(yr) {   // 例の日付：今日はじめて、少し後にやめた時（日本時間。31日などは、次の月の最後の日に合わせる＝Stripe と同じ）
    var n = new Date(Date.now() + 9 * 3600e3), Y = n.getUTCFullYear(), M = n.getUTCMonth(), D = n.getUTCDate();
    var add = function (m, d) { var t = new Date(Date.UTC(Y, M + m, 1)), last = new Date(Date.UTC(Y, M + m + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(D, last)); return new Date(t.getTime() + (d || 0) * 864e5); };
    var f = function (t) { return (yr ? t.getUTCFullYear() + '年' : '') + (t.getUTCMonth() + 1) + '月' + t.getUTCDate() + '日'; };
    var a = f(add(0)), b = f(yr ? add(3) : add(0, 10)), e = f(add(yr ? 12 : 1));
    return '<div class="kz-exm' + (yr ? ' yr' : '') + '"><p class="kz-exm-h">' + (yr ? '年払い' : '月払い') + 'の例<span>途中でやめても、払った分は最後まで使えます</span></p>' +
      '<ol><li><b>' + a + '</b><span>本入部（' + (yr ? '9,800円' : '980円') + '）</span></li><li><b>' + b + '</b><span>やめる手続きをする</span></li><li class="e"><b>' + e + '</b><span><strong>この日まで使えます</strong>次の支払いはありません</span></li></ol>' +
      '<p class="kz-exm-n">やめるまでは、' + (yr ? '1年' : '1か月') + 'ごとに自動で更新されます。途中でやめた時の返金はありません。やめる手続きは、マイページから自分でできます</p></div>';
  }
  function applyHTML(c, v, st, sel) {
    var bu = c.kind === 'bu', paid = v && v.status === 'paid', applied = v && v.status === 'applied';
    var h = topbar('', 'もどる', true) +
      heroArt(c, paid && bu ? DONE_ART : c.art) + '<section class="kz-hero kz-hero-c' + (c.art ? ' has-art' : '') + '" style="--kz-c:' + c.color + '" data-g="' + c.g + '">' + eyebrow(bu ? '' : esc(c.tag), c) +
      '<h1><span>' + (paid ? (bu ? '本入部しています' : 'お申込み済み') : bu ? '本入部の申込' : c.subs ? (c.id === 'sugaku' ? '範囲を選ぶ' : c.set ? '学年を選ぶ' : '科目を選ぶ') : 'お申込み') + '</span></h1>' + (bu ? '' : '<p class="kz-lead">' + esc(c.name) + '</p>') + '</section>';
    if (c.subs && st !== 'check') return h + subsHTML(c, false, true, Kouza.have) + '<div class="kz-after"><button class="t-btn ghost" type="button" data-kz-home>' + ((Kouza.ctx && Kouza.ctx.homeLabel && Kouza.ctx.homeLabel()) || 'ホームへもどる') + '</button></div>';
    h += '<div class="kz-close">';
    if (v && v.test) h += '<p class="kz-test">テスト環境（確かめる人だけ・本物のお金は動きません）</p>';
    else if (v && v.pre) h += '<p class="kz-test">確かめる人だけに出しています（本番の支払い・本物のお金が動きます）</p>';
    if (paid) {
      h += '<span class="kz-done">' + ic('check') + '</span><p class="h">お支払いを確かめました</p>' +
        (v.appNo ? '<dl class="kz-no"><dt>申込番号</dt><dd class="t-num">' + esc(v.appNo) + '</dd></dl>' : '') +
        (c.members ? (c.members[0].ready || v.pv ? c.members.map(function (x) { return '<button class="t-btn" type="button" data-kz-sub="' + x.id + '">' + esc(x.name) + 'をひらく</button>'; }).join('') + '<small>3つとも、ずっと見られます</small>' : '<small>講座の中身は、いま準備中です。開いたら、公式LINEでお知らせします。買った講座は、ずっと見られます</small>') : c.ready || (v.pv && c.room) ? '<button class="t-btn" type="button" data-kz-room>講座をひらく</button><small>この講座は、ずっと見られます</small>' : '<small>' + (bu ? '本入部の中身は、家勉部のあちこちで開いていきます' : '講座の中身は、いま準備中です。開いたら、公式LINEでお知らせします。買った講座は、ずっと見られます') + '</small>');
    } else if (st === 'check') {
      h += '<p class="k">少しお待ちください</p><p class="h">お支払いを確かめています</p>' +
        '<small>ふつうは数秒で開きます。この画面のままお待ちください</small>';
    } else {
      var many = v && v.plans && v.plans.length > 1;
      if (many) h += '<p class="k">払い方をえらんでください</p>' + plansHTML(v.plans, sel);
      else if (v && v.plans && v.plans.length === 1 && v.plans[0].plan === 'year') h += '<p class="k">部費（年払い）</p><span class="kz-price lg"><b class="t-num">' + yen(v.plans[0].price) + '</b><span class="u">円<em>／年</em></span><small>税込</small></span>';
      else h += '<p class="k">' + (bu ? '部費' : '受講料') + '</p>' + priceHTML(c, false, 'lg');
      if (!v || st === 'load') h += '<button class="t-btn" type="button" disabled>確かめています…</button>';
      else if (!v.open) h += '<div class="kz-wait in"><img class="t-ou" src="/app/img/aad78bcbbc.webp" alt=""><div><b>受付は、もうすぐ始まります</b><span>始まったら公式LINEでお知らせします。この画面から、そのまま申し込めます</span></div></div>' +
        '<button class="t-btn" type="button" disabled>受付準備中</button>';
      else {
        if (applied && v.appNo) h += '<dl class="kz-no"><dt>申込番号</dt><dd class="t-num">' + esc(v.appNo) + '</dd></dl>';
        var sp = many ? v.plans.filter(function (p) { return p.plan === sel; })[0] : null;
        h += '<button class="t-btn" type="button" data-kz-pay>' + ic('card') + (sp ? '<span>' + esc(sp.label) + '<span class="t-num"> ' + yen(sp.price) + '</span>円で' + (bu ? '本入部する' : '申し込む') + '</span>' : '<span>カードで支払う</span>') + '</button>' + trustHTML(bu, sp ? sp.plan : (v.plans && v.plans[0] ? v.plans[0].plan : 'month'));
      }
      if (st === 'err') h += '<p class="kz-err">うまく進めませんでした。通信を確かめて、もう一度押してください</p>';
    }
    h += '</div>';
    h += '<div class="kz-after">' + (paid ? '' : '<a class="t-btn line" href="' + pageUrl(c.members ? find(c.group) : c) + '">' + esc(c.name) + 'の紹介を見る</a>') +
      '<button class="t-btn ghost" type="button" data-kz-home>' + ((Kouza.ctx && Kouza.ctx.homeLabel && Kouza.ctx.homeLabel()) || 'ホームへもどる') + '</button></div>';
    if (!paid && v && v.open) h += '<p class="kz-tail"><a href="' + PAGE + 'tokushoho.html">特定商取引法に基づく表記</a></p>';
    return h;
  }

  /* ---------- 家勉部のホームの入口 ----------
     受付中の講座があれば全員に、無ければ確かめる人（台帳の tester。塾長の LINE）にだけ出す */
  function mineHTML(have) {   // 買った講座（本入部の状態に関係なく、いつも出す）
    var L = []; ALL.forEach(function (c) { if (c.kind !== 'bu') (c.subs || [c]).forEach(function (x) { if (have && have[x.id]) L.push(find(x.id)); }); });
    if (!L.length) return '';
    return '<h2 class="t-sec"><span>あなたの講座</span></h2><div class="t-list">' + L.map(function (c) {
      return '<button type="button" class="t-row kz-mine" data-kz-mine="' + c.id + '" style="--kz-c:' + c.color + '">' + thumb(c, true) + '<div class="t-main"><div class="t-title">' + esc(c.name) + '</div><div class="t-meta">' + (c.units && c.ready ? un(c) + '単元・' + qn(c) + '問' : c.ready ? 'ひらく' : '準備中') + '</div></div><div class="t-end"><span class="kz-chev">' + ic('chev') + '</span></div></button>';
    }).join('') + '</div>';
  }
  function testHTML(me) {   // 確かめる人だけ：全部の部屋に、買わなくても入れる（中身の確かめ用）
    if (!(me && me.tester) || !window.KouzaRoom) return '';
    return '<details class="kz-test-rooms"><summary>講座の中身を見る<span class="t-badge gold">確かめる人だけ</span></summary><div class="kz-test-g">' + ALL.reduce(function (a, c) { return c.room ? a.concat((c.subs || [c]).filter(function (x) { return x.units && x.units.length; })) : a; }, []).map(function (x) { return '<button type="button" class="t-btn ghost sm" data-kz-test="' + x.id + '">' + esc(x.name) + '</button>'; }).join('') + '</div></details>';
  }
  function mineOn(el) {
    el.querySelectorAll('[data-kz-test]').forEach(function (b) { b.onclick = function () { KouzaRoom.open(b.dataset.kzTest); }; });
    el.querySelectorAll('[data-kz-mine]').forEach(function (b) { b.onclick = function () { Kouza.enter(b.dataset.kzMine); }; }); }
  function homeHTML(me, force) {
    if (!(force || (me && me.tester) || LIST.some(function (c) { return c.open; }))) return mineHTML(me && me.kouza);   // 受付中の講座があれば全員に
    var an = !LIST.some(function (c) { return c.open; });   // 受付前は、確かめる人に案つきで見せる
    return mineHTML(me && me.kouza) + testHTML(me) + '<h2 class="t-sec"><span>講座' + (an ? '<span class="t-badge gold ip-sec-badge">確かめる人だけ</span>' : '') + '</span><a class="t-more" href="' + pageUrl(null, an) + '">すべて見る</a></h2>' +
      [{ L: LIST.filter(function (c) { return c.kind === 'bu' && (an || buShow()); }) }].concat(groups()).reduce(function (a, g, i, all) {   // 見出しは、中学生の人だけ（講座が2つの組に分かれる時）
        var b = band() === 'chu' && g.t; if (!g.L.length) return a;
        return a + (b ? '<p class="kz-band-t">' + g.t + '</p>' : '') + '<div class="t-list">' + g.L.map(row).join('') + '</div>';
      }, '');
    function row(c) {
        return '<a class="t-row" href="' + pageUrl(c, an) + '" style="--kz-c:' + c.color + '">' + thumb(c, true) + '<div class="t-main"><div class="t-title">' + esc(c.name) + '</div><div class="t-meta"><span class="t-num">' + yen(c.price) + '</span>円・' + (c.open ? '受付中' : '受付準備中') + '</div></div><div class="t-end"><span class="kz-chev">' + ic('chev') + '</span></div></a>';
    }
  }

  /* ---------- 外から使う所 ---------- */
  var Kouza = {
    list: LIST, buShow: buShow, find: find, pageUrl: pageUrl, applyUrl: applyUrl, thumb: thumb,
    groups: groups, me: null, ctx: null,   // 家勉部の index.html が入れる { go(name), home(), api(op, body), paid(講座), pv（見本の時だけ） }
    home: function (el, me, force) {   // 家勉部のホームの入口。受付中かはサーバーから1回だけ読む
      if (!el) return;
      Kouza.have = (me && me.kouza) || {}; Kouza.me = me;
      el.innerHTML = homeHTML(me, force); mineOn(el);
      if (!Kouza._openP) Kouza._openP = openFetch().catch(function () {});
      Kouza._openP.then(function () { el.innerHTML = homeHTML(me, force); mineOn(el); });
    },
    shelf: function (el, have) {   // 合宿の「＋α強化」のタブ（camp-shell.js）：本入部のカードと講座の一覧
      if (have) Kouza.have = have; if (window.IPB && IPB.st && IPB.st.me) Kouza.me = IPB.st.me;
      var draw = function () { el.innerHTML = mineHTML(have) + itemsHTML(false, have) + '<nav class="kz-foot"><a href="' + PAGE + 'tokushoho.html">特定商取引法に基づく表記</a></nav>'; mineOn(el); };
      draw();
      if (!Kouza._openP) Kouza._openP = openFetch().catch(function () {});
      Kouza._openP.then(draw);
    },
    /* 買った講座を開く：部屋が開いていれば部屋、まだなら「準備中」の画面（申込の画面が出す） */
    enter: function (id) { var c = find(id); if (c && c.ready && window.KouzaRoom && KouzaRoom.open(id)) return true; return Kouza.open(id); },
    /* 家勉部の中で申込の画面を開く（本入部は Kouza.open('honnyubu')）。paid=true は Stripe から戻ってきた時 */
    open: function (id, paid) {
      var c = find(id), X = Kouza.ctx; if (!c || c.hidden || !X) return false;
      var s = document.getElementById('s-kouza');
      if (!s) { s = document.createElement('div'); s.className = 't-wrap ip-scr kz kz-paper'; s.id = 's-kouza'; var tb = document.getElementById('tabbar'); document.body.insertBefore(s, tb || null); }
      var v = null, tries = 0, token = {}, sel = 'year';   // 本入部は年払いを先に選んでおく
      Kouza._t = token;
      function draw(st) {
        if (Kouza._t !== token) return;
        if (v && v.plans && !v.plans.some(function (p) { return p.plan === sel; })) sel = v.plans.length ? v.plans[0].plan : sel;
        s.innerHTML = applyHTML(c, v, st, sel);
        s.querySelectorAll('[data-kz-plan]').forEach(function (b) { b.onclick = function () { sel = b.dataset.kzPlan; draw(st === 'err' ? '' : st); }; });
        s.querySelectorAll('[data-kz-sub]').forEach(function (b) { b.onclick = function () { var id = b.dataset.kzSub; if (Kouza.have && Kouza.have[id]) Kouza.enter(id); else Kouza.open(id); }; });
        s.querySelectorAll('[data-kz-room]').forEach(function (b) { b.onclick = function () { Kouza._t = null; KouzaRoom.open(c.id); }; });
        s.querySelectorAll('[data-kz-home]').forEach(function (b) { b.onclick = function () { Kouza._t = null; X.home(); }; });
        var pay = s.querySelector('[data-kz-pay]');
        if (pay) pay.onclick = function () {
          pay.disabled = true; pay.lastChild.textContent = 'ひらいています…';   // ボタンの最後の span の文字
          X.api('kouza_apply', { kouza: c.id }).then(function (r) {
            v = r.kouza;
            var p = v.plans ? v.plans.filter(function (x) { return x.plan === sel; })[0] : null, url = p ? p.cardUrl : v.cardUrl;
            if (url) location.href = url; else draw('err');
          }).catch(function () { draw('err'); });
        };
      }
      function load(st) {
        if (!X.api) { draw(); return; }   // 見本（?pv=）は読みこまない
        X.api('kouza', { kouza: c.id }).then(function (r) {
          v = r.kouza;
          if (v.choose) { c = find(id); return draw(''); }   // 数学・理科：まだどの科目も申し込んでいない
          if (c.subs && v.id !== c.id) c = find(v.id) || c;  // 支払いから戻った時：いちばん新しい申込の科目
          if (v.status === 'paid') { if (X.paid) X.paid(c.id); return draw(); }
          if (st === 'check' && ++tries < 20) { draw('check'); return setTimeout(function () { load('check'); }, 3000); }   // 1分まで待つ
          draw();
        }).catch(function () { draw('err'); });
      }
      if (X.pv) { v = X.pv(c); v.pv = true; draw(); } else if (c.subs && !paid) draw(); else { draw(paid ? 'check' : 'load'); load(paid ? 'check' : ''); }
      X.go('kouza');
      return true;
    },
    /* 講座のページ：受付中かをサーバーから読んで描き直す */
    _open: function (map, rooms) { LIST.forEach(function (c) { c.open = !!(map && map[c.id]); c.ready = !!(rooms && (c.subs ? c.subs.every(function (x) { return rooms[x.id]; }) : rooms[c.id])); (c.subs || []).forEach(function (x) { x.ready = !!(rooms && rooms[x.id]); }); if (c.set) c.setOpen = !!(map && map[c.set.id]); if (c.year) c.yearOpen = !!(map && map[c.id + '_year']); }); }
  };
  function openFetch() {   // 受付中の講座（ログインなし）
    return fetch('/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'kouza_open' }) })
      .then(function (r) { return r.json(); }).then(function (d) { if (d && d.open) Kouza._open(d.open, d.room); return d; });
  }
  window.Kouza = Kouza;

  /* ---------- 講座のページ（/app/ippan/kouza/）なら、そこに描く ---------- */
  var root = document.getElementById('kz');
  if (root) {
    var q = new URLSearchParams(location.search), an = q.get('an') === '1', get = function () { var x = find(q.get('c')); if (x && x.members) x = find(x.group); return x && x.hidden ? null : x; }, c = get();
    root.innerHTML = c ? detailHTML(c, an) : listHTML(an);
    root.classList.toggle('has-bar', !!c);
    document.title = c ? c.name + '｜家勉部' : '講座｜家勉部';
    fetch('/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'kouza_open' }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.open || !(d.room && Object.keys(d.room).length) && !LIST.some(function (x) { return !!d.open[x.id] !== !!x.open || (x.year && !!d.open[x.id + '_year'] !== !!x.yearOpen); })) return;
        Kouza._open(d.open, d.room); c = get(); root.innerHTML = c ? detailHTML(c, an) : listHTML(an);   // 受付中が変わった時だけ描き直す
      }).catch(function () {});
  }
})();
