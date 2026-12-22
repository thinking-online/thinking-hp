/*
  スタッフ用の確認ページ（app/ui/kakunin.html）の中身。画面を足した・変えたチャットは、ここだけを直す（同じコミットで）。
  決まりは docs/IEBENBU.md の「スタッフ用の確認ページ」。守れているかは node scripts/check-kakunin.js（check-ui からも動く）。

  NEWS … 「いま見てほしい所」。スタッフの目で確かめてほしい変更だけ（余白の直し・中のしくみだけの変更は書かない）
    d  … 日付（日本時間）。3日たつと自動で「前の変更」へ下がる。いま出る物は5つまで（あふれる時は、まとめるか古い行を消す）
    a  … 分野（AREAS の id）  t … 何が変わったか（20字くらい）  c … どこを見てほしいか（1つか2つ）  u … アドレス
    同じ画面をまた変えた時は、行を足さずに、前の行の d・t・c を直す（見た印は自動で外れる）
  AREAS … 分野。増やさない（新しい物も、今ある5つのどれかに入れる）
    main … 代表の画面。1分野3つまで（スタッフが最初に開く物）  more … ほかの見え方（状態ちがい・まれな画面）
    1行の形：[名前, 見どころ, アドレス, 小見出し（more だけ・任意）]
  秘密のリンク・生徒の名前は書かない（公開リポジトリ）。
*/
(function (root) {
  root.KAKUNIN = {
    // 買った講座の中を、買った人と同じ本物の中身で見る（スタッフ用のリンクを開いた端末だけ）。[名前, 中身, 講座の名前]
    REAL: [
      ['古典', '古文法・漢文・イラスト古文単語300', 'kobun'],
      ['数学1A', '9単元・197問', 'sugaku1a'], ['数学2BC', '13単元・203問', 'sugaku2bc'], ['数学3', '3単元・68問', 'sugaku3'],
      ['数学1A（新しい見本：二次関数）', '問題も解説も一から作った26問。指で動かすグラフ・手順ごとに変わる図・王様の案内つき', 'sugaku-orig'],
      ['物理基礎', '9単元・53問', 'butsurik'], ['化学基礎', '4単元・67問', 'kagakuk'], ['生物基礎', '7単元・58問', 'seibutsuk'], ['地学基礎', '13単元・66問', 'chigakuk'],
      ['物理', '22単元・181問', 'butsuri'], ['化学', '16単元・200問', 'kagaku'], ['生物', '17単元・173問', 'seibutsu'],
      ['日本史（新しく作った物）', '37単元・296問。まだ売り出していない', 'nihonshi'],
      ['世界史（新しく作った物）', '36単元・288問。まだ売り出していない', 'sekaishi'],
      ['地理（新しく作った物）', '30単元・240問。まだ売り出していない', 'chiri'],
      ['政治経済（新しく作った物）', '30単元・240問。まだ売り出していない', 'seikei'],
      ['倫理（新しく作った物）', '28単元・224問。まだ売り出していない', 'rinri'],
      ['中1講座（新しく作った物）', '45単元・450問。まだ売り出していない', 'chu1'],
      ['中2講座（新しく作った物）', '45単元・450問。まだ売り出していない', 'chu2'],
      ['中3講座（新しく作った物）', '45単元・450問。まだ売り出していない', 'chu3']
    ],
    NEWS: [
      { d: '2026-12-22', a: 'camp', t: '合宿の画面が、5つのタブになりました', c: '自分のスマホで5つのタブを押して、迷わないか・文字が箱のふちに近すぎたり切れたりしないか', u: '/app/ippan/?pv=camp&day=5&plan=1' },
      { d: '2026-12-22', a: 'camp', t: 'その日の最初に「きのうのがんばり」が出ます', c: '王冠が積もる動きを見て、今日もがんばろうと思えるか', u: '/app/ippan/?pv=camp&day=3&plan=1&kinou=1' },
      { d: '2026-12-22', a: 'plan', t: '本入部の計画ツールと、週の1枚・月の記録ができました', c: '生徒が、刷って部屋に貼りたくなるか', u: '/app/ippan/print.html#t=pv&m=h&k=month&ym=2027-01&state=month' },
      { d: '2026-12-22', a: 'tango', t: '覚えた数が「記憶の階段」になりました', c: '階段の4段と、100語ずつの地図の意味が、見てすぐ分かるか', u: '/app/ippan/?pv=tango' },
      { d: '2026-12-22', a: 'kouza', t: '買った講座が「あなたの講座」に出るようになりました', c: '買った物と、まだの物が見てすぐ分かるか・「つづきから」を押したくなるか', u: '/app/ippan/?pv=camp&day=5&plan=1&tab=plus&own=part' }
    ],
    AREAS: [
      { id: 'camp', name: '冬休み合宿', sub: '申込・自習室・ミッション・ランキング',
        main: [
          ['合宿の画面', '6日目の人。下のタブと「今日・ミッション・メダル」を押す', '/app/ippan/?pv=camp&day=5&plan=1'],
          ['申込フォーム', '4つ入れて押すと、番号が出て合宿の画面へ', '/app/ippan/?pv=apply'],
          ['ランキング', '「個人・都道府県・東西」を切りかえ。名前を押すとくわしく', '/app/ippan/?pv=camp&day=5&tab=rank']
        ],
        more: [
          ['ランキングの東西対決', '赤（東日本）と青（西日本）の王様が鉛筆を交える。勝っている方が押す', '/app/ippan/?pv=camp&day=5&tab=rank&rk=ew', '日にち・人ちがい'],
          ['申し込む前の冬イベ', '申込のカードと「無料で申し込む」', '/app/ippan/?pv=campjoin', '入口'],
          ['きのうのがんばり（お休みした次の日）', '貯めた王冠は残っている', '/app/ippan/?pv=camp&day=4&plan=1&kinou=1', '日にち・人ちがい'],
          ['申込を開ける前の冬イベ', '12/23 を過ぎても、申込がまだの間に見える画面', '/app/ippan/?pv=win&on=1', '入口'],
          ['友だち紹介の入口', '紹介リンクから来た人が見るページ', '/app/ippan/camp/', '入口'],
          ['ミッション', '日ごとに届くカード。ボタンも押せる', '/app/ippan/?pv=camp&day=5&tab=ms', 'タブごと'],
          ['メダルと、シェア用の画像', '取ったメダルを押すと画像が作れる', '/app/ippan/?pv=camp&day=5&tab=md', 'タブごと'],
          ['英単語のタブ', '', '/app/ippan/?pv=camp&day=5&tab=words', 'タブごと'],
          ['計画のタブ（まだの人）', '「計画を立てる」から始まる', '/app/ippan/?pv=camp&day=5&tab=plan', 'タブごと'],
          ['計画のタブ（できた人）', '', '/app/ippan/?pv=camp&day=5&plan=1&tab=plan', 'タブごと'],
          ['＋α強化のタブ', '講座だけ（本入部は 1/7 から出る）', '/app/ippan/?pv=camp&day=5&tab=plus', 'タブごと'],
          ['＋α強化のタブ（1/7 から）', '本入部のカードが出る', '/app/ippan/?pv=camp&day=14&lock=1&tab=plus', 'タブごと'],
          ['始まる前', '', '/app/ippan/?pv=camp&day=-1', '日にち・人ちがい'],
          ['最終日', '15日目のスタンプカード', '/app/ippan/?pv=camp&day=14', '日にち・人ちがい'],
          ['まだ記録がない人', '', '/app/ippan/?pv=camp&day=5&zero=1', '日にち・人ちがい'],
          ['運営の人だけに出る物', '生徒には出ない', '/app/ippan/?pv=camp&day=-1&tester=1', '日にち・人ちがい']
        ] },
      { id: 'plan', name: '計画ツール', sub: '15日間の計画づくり・今日やること・印刷',
        main: [
          ['計画を作る', '何時間 → 休む日 → 教科 → 教材。時間は自動で割り振り', '/app/ippan/?pv=plan'],
          ['できた15日間の計画', '「日ごと／教材ごと」の切りかえ。日を押すと直せる', '/app/ippan/?pv=planv'],
          ['合宿の画面の「今日の計画」', '終わった物に印をつける所', '/app/ippan/?pv=camp&plan=1&day=3']
        ],
        more: [
          ['本入部の計画', '1/7 から。今日やること・やり残し・これまでの計画', '/app/ippan/?pv=hplan', '本入部の計画（1/7 から）'],
          ['本入部：はじめて開いた時', '冬休みの教材を引きついで作れる', '/app/ippan/?pv=hplan&state=none&camp=1', '本入部の計画（1/7 から）'],
          ['本入部：日曜（来週の1枚）', '札を押すと、印刷の画面が開く', '/app/ippan/?pv=hplan&state=sun', '本入部の計画（1/7 から）'],
          ['紙：今週の1枚', '先週できた所と、7日分の予定', '/app/ippan/print.html#t=pv&m=h&k=week&ws=2027-01-18&state=sun', '本入部の計画（1/7 から）'],
          ['1/7 からの計画のタブ（本入部の前）', '「あなたの次の2週間」の見本', '/app/ippan/?pv=camp&plan=1&lock=1&day=14&tab=plan', '本入部の計画（1/7 から）'],
          ['本入部：計画が終わった時', '「つづきの計画を作る」で、次がすぐできる', '/app/ippan/?pv=hplan&state=end&camp=1', '本入部の計画（1/7 から）'],
          ['本入部：ホームの「今日の計画」', '', '/app/ippan/?pv=hplan&at=home', '本入部の計画（1/7 から）'],
          ['本入部：やめた人', '見るだけになる', '/app/ippan/?pv=hplan&state=lock', '本入部の計画（1/7 から）'],
          ['印刷を買う前', '300円。その人の計画の見本つき', '/app/ippan/?pv=planv&print=buy', '印刷（有料）'],
          ['印刷を買ったあと', '1日・期間・15日間から選ぶ', '/app/ippan/?pv=planv&print=paid', '印刷（有料）'],
          ['印刷ページ：15日間', 'A4 縦1枚のカレンダー', '/app/ippan/print.html#t=pv&k=all', '印刷（有料）'],
          ['印刷ページ：期間', '長い時は何枚かに分かれる', '/app/ippan/print.html#t=pv&k=range&a=2&b=10', '印刷（有料）'],
          ['印刷ページ：1日', 'チェック表・時間の線・メモ', '/app/ippan/print.html#t=pv&k=day&a=3&b=3', '印刷（有料）'],
          ['1/7 からの鍵', '本入部していない人の見え方', '/app/ippan/?pv=camp&plan=1&lock=1&day=14', '日にち・人ちがい']
        ] },
      { id: 'tango', name: '英単語帳', sub: '中1〜高3／既卒の6冊・各1000語',
        main: [
          ['英単語帳', 'カード・赤シート・テスト・復習を押してみる', '/app/ippan/?pv=tango'],
          ['高3／既卒の本', 'むずかしい語の意味と例文（自分の学年が高3／既卒の人）', '/app/ippan/?pv=tango&free=h3'],
          ['はじめて開いた人', 'まだ何も覚えていない時', '/app/ippan/?pv=tango&zero=1']
        ],
        more: [
          ['合宿のあと（1か月後もOK がある時）', '階段のいちばん上に語が乗った時の見え方', '/app/ippan/?pv=tango&after=1', '日にち・人ちがい'],
          ['1/7 からの鍵', '本入部していない人の見え方', '/app/ippan/?pv=tango&lock=1', '日にち・人ちがい'],
          ['1/7 から：本入部した人', '6学年の単語帳を全部選べる', '/app/ippan/?pv=tango&honbu=1', '日にち・人ちがい']
        ] },
      { id: 'kouza', name: '有料講座・本入部', sub: '紹介・申込・解約（お金の画面）',
        main: [
          ['講座の一覧', 'ログインなしで開くページ。講座を押すと紹介へ', '/app/ippan/kouza/'],
          ['買った人の画面', '1問解いて答え合わせまで（問題は見本）', '/app/ippan/?pv=room&c=sugaku1a'],
          ['本入部の管理と解約', '勉強した日の本が積み上がる。「やめる」も最後まで押してみる', '/app/ippan/?pv=honbu']
        ],
        more: [
          ['あなたの講座（1つ買った人）', '完成度の輪と「つづきから」', '/app/ippan/?pv=camp&day=5&plan=1&tab=plus&own=one', '買った人'],
          ['あなたの講座（たくさん買った人）', '「ほかの ◯つも見る」で全部出る', '/app/ippan/?pv=camp&day=5&plan=1&tab=plus&own=many', '買った人'],
          ['支払いが終わった直後', '鍵がひらく。押すと動きを飛ばせる', '/app/ippan/?pv=kouza&c=sugaku1a&st=paid&back=1&own=part', '買った人'],
          ['支払いの確かめに時間がかかる時', 'もう一度払わせない言い方か', '/app/ippan/?pv=kouza&c=sugaku1a&st=applied&wait=slow', '買った人'],
          ['ためしに3問（日本史の見本）', '登録なしで解ける。解いて、最後の画面まで', '/app/ippan/?pv=tryv&c=nihonshi&open=1', 'お試し'],
          ['ためしに3語（古文単語。本物）', '登録なしで見られる', '/app/ippan/?try=kobun', 'お試し'],
          ['講座の一覧（案の中身つき）', 'まだ決まっていない中身も「案」の札で出る', '/app/ippan/kouza/?an=1', '講座'],
          ['理科講座の紹介（科目を選ぶ）', '7科目から選ぶ', '/app/ippan/kouza/?c=rika', '講座'],
          ['数学講座の紹介（範囲を選ぶ）', '1A・2BC・3 から選ぶと、入っている単元が出る', '/app/ippan/kouza/?c=sugaku', '講座'],
          ['数学1A の紹介', '', '/app/ippan/kouza/?c=sugaku1a', '講座'],
          ['申込の画面（数学の範囲を選ぶ）', '', '/app/ippan/?pv=kouza&c=sugaku&st=open', '講座'],
          ['申込の画面（数学1A）', '', '/app/ippan/?pv=kouza&c=sugaku1a&st=open', '講座'],
          ['申込の画面（払い終わった）', '「講座をひらく」から中へ', '/app/ippan/?pv=kouza&c=sugaku1a&st=paid', '講座'],
          ['はじめて開いた時', '', '/app/ippan/?pv=room&c=sugaku1a&zero=1', '買った講座の中'],
          ['単元', '題ごとの問題・プリント', '/app/ippan/?pv=room&c=sugaku1a&step=unit', '買った講座の中'],
          ['1問解く', '', '/app/ippan/?pv=room&c=sugaku1a&step=play', '買った講座の中'],
          ['答え合わせ（まちがえた時）', '', '/app/ippan/?pv=room&c=sugaku1a&step=ans', '買った講座の中'],
          ['自分で丸つけする問題', '', '/app/ippan/?pv=room&c=sugaku1a&step=self', '買った講座の中'],
          ['単元の結果', '', '/app/ippan/?pv=room&c=sugaku1a&step=end', '買った講座の中'],
          ['数学の新しい形（問題）', '文字と数式・ヒント・数字のボタン（問題は見本）', '/app/ippan/?pv=room&c=sugaku-orig&step=play', '買った講座の中'],
          ['数学の新しい形（解説）', 'いちばん下に「ここ、まちがいかも？」（全部の講座に付く。中身は見本）', '/app/ippan/?pv=room&c=sugaku-orig&step=ans', '買った講座の中'],
          ['古典の講座', '古文単語帳つき', '/app/ippan/?pv=room&c=kobun', '買った講座の中'],
          ['古文単語帳', '', '/app/ippan/?pv=room&c=kobun&step=words', '買った講座の中'],
          ['古文単語のカード', '絵とコアイメージが出る（中身は見本）', '/app/ippan/?pv=room&c=kobun&step=card&open=1', '買った講座の中'],
          ['古文単語の一覧（赤シート）', '', '/app/ippan/?pv=room&c=kobun&step=list', '買った講座の中'],
          ['家勉部のホームの講座の入口', '', '/app/ippan/?pv=home&kz=1', '講座'],
          ['特定商取引法の表記', '', '/app/ippan/kouza/tokushoho.html', '講座'],
          ['本入部の申込', '月払い 980円・年払い 9,800円を選ぶ', '/app/ippan/?pv=kouza&c=honnyubu&st=open', '本入部'],
          ['本入部の紹介', '', '/app/ippan/kouza/?c=honnyubu&an=1', '本入部'],
          ['本入部の申込（払い終わった）', '', '/app/ippan/?pv=kouza&c=honnyubu&st=paid', '本入部'],
          ['本入部の管理（まだ記録がない人）', '', '/app/ippan/?pv=honbu&zero=1', '本入部'],
          ['やめる理由', '押すとすぐ次へ', '/app/ippan/?pv=honbu&step=reason', '解約の途中'],
          ['理由ごとの一言', '「値段が合わない」を選んだ時', '/app/ippan/?pv=honbu&step=keep&reason=2', '解約の途中'],
          ['最終確認', '使えなくなる物・返金なし・記録は消えない', '/app/ippan/?pv=honbu&step=confirm', '解約の途中'],
          ['手続きが済んだ', 'いつまで使えるか・取り消せる', '/app/ippan/?pv=honbu&step=done&cancel=1', '解約の途中']
        ] },
      { id: 'base', name: '家勉部の入口とホーム', sub: 'はじめて来た人・ホーム・マイページ',
        main: [
          ['ホーム', '合宿に申し込んでいない人のホーム', '/app/ippan/?pv=home'],
          ['はじめての説明', '4枚の絵 → アンケートへ', '/app/ippan/?pv=ob'],
          ['マイページ', '学年・志望校・呼び名を直す所', '/app/ippan/?pv=me']
        ],
        more: [
          ['入口（はじめての人）', '', '/app/ippan/?pv=login', '入口'],
          ['入口（2回目からの人）', '', '/app/ippan/?pv=back', '入口'],
          ['はじめのアンケート', '', '/app/ippan/?pv=q', '入口'],
          ['うまく開けなかった時', '', '/app/ippan/?pv=err', '入口']
        ] }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
