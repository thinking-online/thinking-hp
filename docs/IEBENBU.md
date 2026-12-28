# 家勉部（一般生ポータル /app/ippan/）をさわるAIへの手引き

どのAI（Claude・Codex・Cursor など）も、家勉部をさわる時はこの手引きで進める。
先に読むもの：`AGENTS.md`（AIへの指示の全体・必ず聞くこと）→ `docs/SYSTEM_MAP.md`（しくみの正。家勉部の今の状態と次の仕事は「6. 担当」の表、決めたことは「5.」）→ この手引き。
この手引きは「どこに何があり、どう直し、どう確かめるか」だけを書く。決まりそのもの（色・言葉・決めたこと）は、それぞれの正の文書にある（ここに写さない）。

---

## 1. 家勉部とは

- 一般の人（受験の王様の公式LINEの友だち）のためのポータル。見せる名前は「家勉部」、部長はキャラクターの受験の王様。
- 世界は「一般」（`docs/SYSTEM_MAP.md` の 1.）。ログインは LINE のプロバイダー「受験の王様」のチャネル「受験の王様ポータル」。**塾生ポータルのログインとは別**で、塾生の部品は使わない（借りるのは LINE の IDトークンの確かめだけ）。
- 入り口のリンク：LINE の中は `https://liff.line.me/2013201392-QDD1RK9n`、ブラウザは `https://thinking-online.com/app/ippan/`。

## 2. ファイルの地図

| 何 | ファイル | メモ |
|---|---|---|
| 画面（全部） | `app/ippan/index.html` | 1つのファイルに全部の画面。画面は `<div class="ip-scr" id="s-◯◯">`、`go('◯◯')` で切りかえ。この画面だけの形は `.ip-` で始める |
| 受け口（サーバー） | `netlify/functions/ippan.mjs` | `login`・`me`・`profile`。アンケートの選べる言葉 `ROLES`・`LEVELS`・`ANSWERS`、学年の計算 `nowLevel`（4月1日に自動で上がる） |
| 通行証 | `netlify/lib/ippan-session.mjs` | **ログインのしくみ。変える前に塾長に聞く**（`AGENTS.md` の 2.） |
| 台帳（データベース） | 表 `ippan_members`（`supabase/migrations/0050`〜`0052`） | 1人1行。形の正は `docs/SYSTEM_MAP.md` の 3.「人の台帳」 |
| 色・部品 | `app/ui/thinking-ui.css` の「一般の世界」（`[data-world="ippan"]`）と共通の `t-` 部品 | 見え方は見本帳 `/app/ui/`（`app/ui/index.html`） |
| 見た目の決まり | `docs/DESIGN.md`（特に 6. と 7.） | 色「夜の部室」・帯・書体・アンケートの形 |
| 画面づくりの手順 | `docs/UI_TEBIKI.md` | |
| キャラと絵 | `docs/OUSAMA_CHARA.md` | 絵は `app/img/` に、中身から作った名前（10文字）の webp で入れる |
| 全画面と状態の一覧 | `app/ui/ippan-sekkei.html` の `SCREENS` | 画面を足したらここも |
| 確かめ | `scripts/check-ui.js` | 家勉部は「LINE の中・外 × 390px・320px × 昼・夜」で、入口 → 説明 → アンケート → ホーム → 直す、まで押して調べる |

## 3. 画面の流れ（今）

```
入口（夜の部室の絵・白いロゴ。G01）
  → LINE でログイン（LINE の中ならそのまま）
  → はじめての人：説明4枚 → はじめのアンケート（1問目「どんな方か」で分かれる → 呼び名）→ ホーム
  → 合宿の申込が開いている間（`camp.open`・1/6 まで）、まだ申し込んでいない人：合宿のページだけ → 申込 → 合宿の画面（説明4枚とアンケートは後。決まりは `index.html` の `iriOk`、見本は `?pv=iri`・`&out=1`）
  → 2回目から：その日の最初だけ入口「部室に入る」→ ホーム。同じ日の2回目からは、すぐホーム
開いた時の最初の画面：冬休みの間（〜1/6）は冬イベ、それ以外はホーム（`land()`。check-ui もこれに合わせて確かめる）。
下のタブ（2026/12/17〜）：ホーム・イベント・**冬イベ**（まん中・丸い印）・解説・マイページ（`go()` でタブの画面の時だけ出る。`showTab(名前)`・`data-tab="名前"` のボタンで開く）。本棚は下のタブに出さず、ホームの本棚の「教材一覧を見る」から開く（`TABS` には入っている）
  ホーム：帯（ロゴ・あいさつ・王様）→ 次の予定（イベントのカード・特典の帯）→ 本棚（LINE限定特典。表紙を木の棚に横並び。`BOOKS` が4冊以上になると、ゆっくり横に流れる。表紙を押すと `url` のある本は開き、ない本は本棚へ）→ 冬休みイベント → 過去問の解説 → 受験の王様の SNS
  イベント：受付中のイベント・これから／冬イベ：全国対抗！冬休み追い込み合宿 の紹介（`drawWin()`。紺の1枚の紙面で、箱を重ねない。題「全国対抗！冬休み追い込み合宿」がいちばん上 → 告知動画が音なしで自動で流れる（「音を出す」ボタンつき。最初に画面に触れたら音が出る。触れる前の音つき自動再生はブラウザが止める）→ 参加費 無料／対象 中高生 全学年／自習室 24時間 → 始まるまでの時間 → 勉強会の予約（参加資格とくわしい説明は勉強会で）→ 番号つきの章 01〜06。01〜05（都道府県対抗の地図・東西・個人戦・あなたの勉強時間・学年別 英単語1000語）は「動く見本」に鍵をかけて見せ、押しても揺れるだけで開かない（下に「参加した人だけ、12/23から見られます」）。見本の数字は `W`（drawWin の中）で、1秒ごとに `winAnim()` が動かす（冬イベの画面を開いている間だけ。動きを減らす設定では止まった絵）。06 はミッションと勉強会。動画は `WINTER.video` に YouTube の動画ID か mp4 のURL、`WINTER.poster` は最初の絵）／本棚：特典の本（表紙）／解説：過去問の徹底解説の一覧 `/kaisetsu/` を、そのまま枠（iframe）で開く（初めて押した時に読む）／マイページ：設定・公式LINE・SNS・ログアウト
```

- **ログインせずに画面だけ見る**（確かめ用・データベースを使わない）：`?pv=login`・`back`・`ob`・`q`（`&i=何問目`）・`home`（`&kz=1` で講座の入口も）・`ev`・`shelf`・`kai`・`me`・`err`・`apply`・`campjoin`・`camp`・`kouza`（`&c=講座の名前`）。例：`/app/ippan/?pv=home`
- 端末に残す物の名前は `ip_` で始める（塾生ポータルの物とぶつけない）。`liff.logout` はこのチャネルの分だけ。

## 4. よくある直し方

### イベントを出す・変える（ホームの「次の予定」）
- `app/ippan/index.html` の `EVENTS`（`drawNext` の上）に1つ書く：名前・絵・日にち・時間・場所・回の日時（`slots`）・終わる日時（`end`。過ぎたら自動で消える）・くわしいページ（`page`）・**Lステップの予約リンク（`yoyaku`）**。
- `yoyaku` が空の間は、ボタンは「くわしく見て予約する」でページへ案内する。入れると「無料で予約する」と「くわしく見る」の2つになる。
- 予約・リマインダーは Lステップでする（`docs/SYSTEM_MAP.md` の 5. 2026/12/16）。Lステップの設定は、ブラウザを操作できるAI用の指示書を `docs/` に書いて人に渡す（例：`docs/LSTEP_FUYU2026_CHROME.md`）。
- 絵は 16:9 で `app/img/` へ（名前は中身から作る10文字）。

### 本棚（特典）に本を足す
- `BOOKS` に1つ書く：名前・表紙（`app/img/`。縦長）・札の言葉（例：LIVE参加の特典）・受け取り方の文・どのイベントの特典か（`ev`）。イベントの `perk` に本の `id` を入れると、イベントのカードに「特典」の帯が出る。
- 中身を作った言葉で書かない（受け取り方と、決まっている事実だけ）。
- すぐ読める本は `url`（PDFなど）を書くと「読む」ボタンが出る。表紙が 512×800 と違う縦横なら `ratio: '幅 / 高さ'` を書く（例：勉強法の強化書 597 / 842）。ホームの「本棚の新着」は `BOOKS` のいちばん上。
- イベントの日にちは `slots` から回ごとの札で出る。札の上の言葉は `slotTag`（次の回・終了の時はそちらが出る）。

### 冬休みイベント2026 のカード
- `winterCard`（中身）と `WINTER`（始まり・終わり・参加方法の発表の日時）。終わったら自動で消える。中身の正は `docs/SYSTEM_MAP.md` の 5.（2026/12/16）。

### 冬休み合宿（2026/12/23〜1/6）
- **合宿生（申し込んだ人）の画面は `app/ippan/camp-shell.js`・`camp-shell.css`**（2026/12/22〜）：下の5つのタブ `#campbar`（自習室 `s-win`・英単語 `s-tango`・ランキング `s-crank`・計画 `s-planv`／まだの人は `s-cplan`・＋α強化 `s-cplus`）、自習室の中の切りかえ（今日・ミッション・メダル）、右上の「メニュー」。タブを開くのは `CampShell.tab('room'|'words'|'rank'|'plan'|'plus')`。`go(名前)` の終わりの `CampShell.onGo` が、画面の名前（表 `OF`）だけを見て、合宿のタブか家勉部のタブかを切りかえる（合宿のタブに画面を足す時は `OF` に1つ足す）。見本は `?pv=camp` に `&tab=words`・`rank`・`plan`・`plus`・`ms`（ミッション）・`md`（メダル）。
- 画面：冬イベのタブ（`drawWin`）。申し込んだ人は `drawCamp` → `CampShell.paint`（自習室）、申し込める人は `campJoin`（申込のカード）→ `openApply`（G36 申込）→ G37（W番号）。点の呼び名は `CAMP_UNIT`。
- サーバー：受け口 `ippan.mjs` の `camp`・`camp_apply`、計算は `netlify/lib/camp.mjs`（人数が多くても止まらない作りは `docs/SYSTEM_MAP.md` の 2026/12/22。見本の満員は `&full=1`。数え方の数字は `CAMP`）、見回りは `netlify/functions/camp-hourly.mjs`。決めたことは `docs/SYSTEM_MAP.md` の 5.（2026/12/21）。
- 全員に開く：settings の `camp.open` を true（それまでは台帳の `tester` の人だけ）。12/23 を過ぎても開いていない間は、「開催中」と出さず「申込はもうすぐ始まります」と出す（`winOn`・`winSoon`。見本は `?pv=home&on=1`・`?pv=win&on=1`）。
- 確かめ：`?pv=apply`・`?pv=campjoin`・`?pv=camp`（`&day=0〜14`・`&zero=1`・`&nolink=1`）。
- 計画ツール（教材ごと。範囲を終える・毎日つづける・1回だけ）：画面は `app/ippan/plan.js`・`plan.css`（作る `s-plan`・15日間の計画 `s-planv`・合宿の画面の「今日の計画」は `IPPlan.section`）。index.html は読みこみと `IPPlan.init`、合宿の画面とのつなぎは `camp-shell.js`。サーバーは `netlify/lib/camp-plan.mjs`（受け口の `plan_save`・`plan_done`）、表は `camp_plans`。確かめ：`?pv=plan`（作る）・`?pv=planv`（できた計画。`&print=buy` で買える前・`&print=paid` で買ったあと）・`?pv=camp&plan=1`（今日の計画。`&lock=1` で 1/7 からの鍵）。
- 計画ツールの作る流れ：はじめに → ①何時間 → ②休む日 → ③どの教科 → ④何を使って（`?pv=plan` で頭から見られる。計画がある人の「作り直す」は①から）。
- 計画ツールの「使い方」：作る画面と15日間の計画の右上のボタンから開く。中身は `plan.js` の `HELP`（質問・答え・行き先・ボタンの文字）に1行足すだけ。生徒から同じ質問が2回来たら、ここに足す。場面の絵は `ART`（作り方は `docs/KEIKAKU_E_CHATGPT.md`）。
- 開いたまま期限（12時間）が切れた時（塾長 2026/12/24）：`index.html` の `again()`（自分でつなぎ直す。戻ってきた時は触る前に・3分に1回まで）と `keep()`・`okuru()`（送れなかった単語・計画の記録を端末の `ip_okuri` に残し、同じ人が入り直した後に1回ずつ送る。足す時は `KEEP`）。ログインの決まり（期限・通行証）は変えていない。確かめ：`node scripts/check-kigen.mjs`。
- 自習室に入れない時（塾長 2026/12/26）：「自習室に入る」（`data-room`）は、LINE の中では外のブラウザで開く（LINE の中の画面では Zoom のアプリが立ち上がらない事がある）。「自習室に入れない時は」のシートは `roomlink.js` の `RoomLink.tasuke`（見本 `?pv=camp&day=2&stuck=1`）。入ろうとした印は `room_tries`（0087）、入れていない人は `room_stuck()`（本人の画面に大きく案内を出す）、リンクの作り直しは op `room_new`（`netlify/lib/room-tasuke.mjs`。10分に1回・1日3回まで。前のリンクは止めない）。入ろうとして10分たっても入れていない人は、塾長の Slack の DM に知らせる（`sagasu()`。LINE の名前・番号・端末。送り先は `SLACK_TETTA_WEBHOOK_URL`）。確かめ：`node scripts/check-tasuke.mjs`。
  - いま困っている人を見る：`select code, tries, dev, last_at, ever from room_stuck(48)`
- 自分専用の自習室リンク（コピー）：`app/ippan/roomlink.js`。合宿の自習室の「自習室に入る」の下と、マイページ（`?pv=me&go=1`）。リンクの行き先は `netlify/functions/room.mjs`。
- 本入部した人の自習室（1/7 から）：`app/ippan/hroom.js`・`netlify/lib/honbu-room.mjs`。見本は `?pv=hplan&at=home`（合宿に申し込んでいない人のホーム）・`?pv=camp&day=14&plan=1&over=1&lock=1&honbu=1`（合宿の人の 1/7 から。`&honbu=1` を外すと、本入部していない人）。確かめは `node scripts/check-hroom.mjs`
- 本入部の計画（1/7 から。`?pv=hplan`・`&state=none`・`new`・`end`・`lock`・`&camp=1`・`&at=home`）：画面は合宿と同じ `plan.js`（`HON` が真の時）。日にちは `START`・`DAYS`（`sync()` が決める）、土日の倍率は `WK`。サーバーは `netlify/lib/honbu-plan.mjs`（表 `honbu_plans`）、確かめは `node scripts/check-honbu-plan.mjs`。合宿の計画と両方に効くので、`plan.js` を直したら `?pv=plan`・`?pv=planv`・`?pv=hplan` の3つを見る。
- 本入部だけの紙：今週の1枚（`print.html` の `k=week`・`ws`＝月曜の日付）・月の記録（`k=month`・`ym`）。数え方は `plan.js` の `mergeLog`・`stat`、記録のもとは `honbu-plan.mjs` の `logOf`（冬休みの計画・前の計画・いまの計画。70日前まで）。「できました」の札は `gives()`（週は日曜と月曜・月は1〜5日。刷ると消える。見本 `?pv=hplan&state=sun`・`&state=month`）。1/7 からの見本は `tease()`（`?pv=camp&plan=1&lock=1&day=14&tab=plan`）。
- 計画ツールの教材の候補（全員に出す）：`app/ippan/plan-books.js` だけを直す（1行の書き方はファイルの頭）。生徒が自分で足した教材はその人だけ（`plan.mine`）。
- 計画の印刷（300円）：買うのは `netlify/lib/camp-print.mjs`（Stripe の知らせは `stripe-kyotsu.mjs` から渡る）、印刷ページは `app/ippan/print.html`（見本は `print.html#t=pv&k=day|range|all`）。スマホは、開いた時にページの中で PDF を作り（`makePdf`・`app/vendor/html2canvas-pro-2.6.9/`）、ボタンで「共有」を開く（印刷・保存・LINE）。パソコンは今までどおり印刷の画面。紙の見た目を変えたら、PDF の方も目で見る（影・`repeating-linear-gradient` の細かい線などは、PDF では写らない・くずれることがある）。支払いリンクは settings の `camp.printUrl`（空なら「準備中」）。
- 学年別 英単語1000語：画面は `tango.js`・`tango.css`（index.html には読みこみだけ。合宿の「英単語」のタブが `Tango.open` を呼ぶ）。単語は `words/<冊>.json`、記録は受け口の `words`・`words_save`（`netlify/lib/words.mjs`）。確かめ：`?pv=tango`（`&free=h1` で自分の学年の冊・`&zero=1`・`&lock=1`・`&cell=マスの番号`・`&after=1` で合宿のあと）。覚えた語の見せ方は「記憶の階段」と「1000語の地図」（段はサーバーの `steps`）。決めたことは `docs/SYSTEM_MAP.md` の 5.（2026/12/21・12/22）。

### 塾生が塾生ポータルから開く合宿・講座（2026/12/23）
- ポータルの側：`preview/frgm5syfp9/_src/portal.html` の `__FY`（入口のカード `#fyCard`・空の幕 `.fy`・講座の行 `#jkzOpen`）。直したら `node scripts/build-app.js` と `node scripts/build-preview.js`。本番の受け口とのつなぎは `scripts/app-real.js` の `TP.fuyu`。
- 合宿の側：`app/ippan/juku.js`・`juku.css`（`?in=portal` の時だけ動く。はじめの1回の確かめ・塾のやること・講座の一覧）。ほかの合宿生とちがう所は `camp-shell.js` の `JK`。**合宿の画面を直す時は、塾生の側も見る。**
- 受け口：`netlify/lib/juku.mjs`。決めたことは `docs/SYSTEM_MAP.md` の 5.（2026/12/23）。
- 見本（ログインなし）：`/preview/frgm5syfp9/portal/?fuyu=1`（はじめの設定と案内をとばす）。確かめ：`node scripts/check-juku.mjs`（にせのデータベースで通し。20秒くらい）。

### 有料講座（本入部・講座）のページ
- 中身・名前・値段は `app/ippan/kouza.js` の `LIST` だけを直す（一覧・紹介・家勉部の中の申込の画面・ホームの入口が全部ここから出る）。決まった事は `fix`、案は `an` に書く（`an` は `?an=1` の時だけ「案」の札つきで出る）。`open` は受付中かどうか（サーバーの `kouza_pay.live` から自動で入る。手で書かない）。
- 形は `app/ippan/kouza.css`（`.kz-`）。ページは `app/ippan/kouza/index.html`（`?c=講座の名前`）と `tokushoho.html`（値段を変えたら、ここもそろえる）。
- 家勉部の index.html には、読みこみ・ホームの入口（`#hmKouza`）・`?kouza=` の受け取りだけ。申込の画面は `Kouza.open(講座の名前)`。
- 確かめ：`/app/ippan/kouza/?an=1`・`?c=honnyubu&an=1`、家勉部の `?pv=kouza&c=kobun`・`?pv=home&kz=1`。
- 古典・数学・理科の紹介：言葉は `kouza.js` の `LP`（`h` 見出し・`scenes` 画面つきのできること・`who`）、画面の写真は `app/ippan/kouza/shots/`。部屋の見た目を変えた時は `node scripts/kouza-room/shots.mjs KaTeXのdist 仮の置き場` で撮り直して入れかえる（見本問題もこのファイル）。古文単語の2枚はスタッフ用リンクから撮る。
- 紹介ページの「見せる所」（2026/12/22）：`app/ippan/kouza-lp.js`・`kouza-lp.css`（`.kl-`。読みこむのは `kouza/index.html` だけ）。並びは、絵と見出し →「ためしに解く」→ 本物の画面 → こんな方に（声）→ 入試の1問を分ける（基礎だけで強い理由。`kouza-lp.js` の `B`。題名は本物の単元の中の題だけ）→ 場面（`scenes` の `v` が大きな言葉。帯ごとに色が変わる）→ さわれる図 → こう変わる（`dk`）→ 何日目に何をするか（単元と問題の数から自動）→ 単元 → お試し → 保護者の方へ（`oya`。`#oya` で開くとここから。パンフレットの入口 `pamph()` もここと一覧）→ 質問 → 申込。言葉は `kouza.js` の `LP`（`why` 声のあとの1文・`at` 何番目の場面のあとに図を置くか）。**値段は大きく見せない**（塾長：強調すると安っぽく見える）。さわれる図は `kouza-lp.js` の `W`（紹介のために書いた物だけ。有料の問題は使わない）。受付の前は、いちばん目立つボタンが「ためしに3問 解く」、受付が始まると自動で「申し込む」になる。
- めくって読む冊子（2026/12/23。塾長：ページを実際にめくる感じに）：部品は `app/ippan/kouza/mekuri.js`・`.css`（`.mq-`。`Mekuri.open({ name, n, page(i), … })`。中身の取り方は呼ぶ側なので、絵のページの本にも使える）。入口は、ページに `pamphlet/open.js` を読みこみ、リンクに `data-pamphlet="講座の id"` を付けるだけ（上に重ねて開き、とじると元の場所。アドレスは読まない・変えない）。**本番で出すかは `open.js` の `DASU`**（塾長が確認用のページで見てから true に。それまで本番は縦の一覧）。冬休みテキスト（`yomu.js`）も同じ部品で開く（本番で出すかは `yomu.js` の `MEKURU`。それまで本番は横に送る形）。確かめ：`node scripts/check-mekuri.mjs`（本物の指の動き）。
- 電子パンフレット「講座案内」（2026/12/22。塾長：大手塾を超える出来で、保護者の方も納得できる物を）：`app/ippan/kouza/pamphlet/`（16ページ・A4の形。スマホでは縦に並ぶ）。単元・問題の数・値段は `kouza.js` から自動。文は `pamphlet.js`、形は `pamphlet.css`。**講座の数や文を変えたら `node scripts/pamphlet.mjs` で PDF（`iebenbu-kouza.pdf`）も作り直して、一緒にコミットする**（はみ出しとページ数も調べる）。合格実績・点数の約束・値段の強調は書かない。
- **大学・学部別講座（英語・20セット。2026/12/28）**：学部の表は `app/ippan/daigaku.js` の1か所だけ（画面とサーバーの両方が読む）。id・巻の名前・部屋・ひらく日時（`OPEN`＝1/4 0:00）がここにある。申込は学部ごと（`kz-mhou-K…`）、支払いリンクは `daigaku` の1本を共用。
  - **すぐ支払えるか・返事のあとかは、自動で決まる**（2026/12/28）：`daigaku-irai.js` の `NAKAMI` に渡せる本が1冊も無い学部は、「返事のあとの支払い」になる（`soku`。画面とサーバーの両方が同じ物を読む）。本を足せば自動で「すぐ支払い」になる。入っている年度は、学部を選ぶ画面・支払いの画面・保護者のお支払いページに、支払いの前に必ず出る。答えを照合中の本（`NAKAMI` の4つ目が 1）の年度には「答えを確認中」と付く（画面では「照合中」と書かない）。確かめ終わったら 1 を 0 に。
  - **20以外で、徹底解説が少ない所**（2026/12/28 に置き場に入れた分。増えたら `daigaku-irai.js` の年度と一緒にここも直す）
    - 2年度分：関西学院の学部個別日程・傾斜配点（2/3）・（2/4）、英数日程（2/5）、学部個別日程・均等配点（2/6）・（2/7）＝2025・2022／早稲田 教育C方式の複合文化学科・教育学科＝2025・2024／立命館 国際関係IR方式（2/9）＝2025・2024／東京都立＝2026・2025
    - 1年度分：青学 文D方式（論述）＝2026／大阪 前期（外国語学部以外）＝2026
    - 0冊（返事をしてから支払い）：青学 文A方式（2024 は大問1・4・5が届くまで売らない。ほかの年度は解答を確かめるまで渡さない）／青学 文B方式 総合問題（解答を確かめるまで渡さない）
    - 青学 文B・C方式の 2022 も、解答を確かめるまで入れない。学習院の「法コア」の本は法学部だけに出す（文学部 英語英米文化の人には出さない）。塾長の判断 2026/12/28
  - **部屋ができたら**：① `daigaku.js` の `ROOMS` の、その学部の所に1行足す（`['mhou-iikae', '下線部の言い換え', [1]],`）② 置き場に中身を入れて確かめる ③ settings で部屋を開く：`update settings set value = jsonb_set(value, '{open,mhou-iikae}', 'true') where key = 'kouza_room';`。③ を先に済ませても、1/4 0:00 までは買った人に開かない（`kouza.mjs` の `roomOpen`）。もう払った人にも、足した部屋は自動で加わる。
  - **学部ごとの、推測できないアドレス**（塾長 2026/12/28）：`https://thinking-online.com/uni-` ＋ランダム8文字。画面 `uni.js`、サーバー `netlify/lib/uni.mjs`・`netlify/functions/uni.mjs`。**番号と学部の対応は settings の `kouza_uni` だけにある。公開リポジトリ・コミット・報告・チャットに書かない。** 塾長に渡す時は、スタッフ用のリンクを開いた端末で一覧 `/app/ippan/?uni=staff` から（番号・できた巻・コピー）。
    - 見られる人は、部屋に入れる人と同じ（`kouza.mjs` の `haveMap`。スタッフ用のリンクを開いた端末はいつでも）。それ以外の人には学部の名前も出さない。「このページは開けません」の画面には、塾生ポータルの「講座」への案内とボタンを出す（LINE が家勉部とつながっていない塾生のため）。人を足す時は `haveMap`（塾生なら `juku.mjs` の `courses`）の1か所。
    - 開いた後も、家勉部のホームから開いた時も、アドレス欄は番号のまま。**徹底解説の PDF を開いた窓だけは、置き場のアドレスに学部の id が出る**（30分だけの期限つきリンク）。
    - 番号を足す・変える：settings の `kouza_uni.codes` に `{ "番号": "学部の id" }`（8文字。0・o・1・l・i は使わない。ランダムに作る）。確かめ：`node scripts/check-uni.mjs`。
  - **塾生に見せる**（塾長 2026/12/28）：`netlify/lib/juku.mjs` の `gakubu`。全部の巻に部屋があり、その全部に `kouza_room.open` の印が入ると、その学部が塾生ポータルの「講座」に自動で出る（1/4 を待たない）。**印を入れる＝点検ずみ・塾生にすぐ見える、という意味になるので、確かめてから入れる。** 照合中の年度の徹底解説は、塾生には出さない。値段・申込は出さない。確かめ：`node scripts/check-juku.mjs`・`check-daigaku.mjs`。
  - **表紙・大学の絵・画面の見本**：申込前の画面も、買った後と同じ物（`app/img/hyoshi/`・`app/img/uni/`・校色は `thinking-ui.css` の `.gk[data-uni]`、大学と名前の対応は `daigaku.js` の `uni`）。全部の巻がそろった学部が増えた時・学部のホームの形が変わった時は `node scripts/dai-shots.mjs` で写真を撮り直す。
  - **受付のスイッチ**（`kouza_pay.live` の `daigaku`）が入るまで、本番のどこにも出ない（`kouza.js` の `daiOut`）。確認用のページではいつも見える。開け方・閉じ方は `docs/SYSTEM_MAP.md` の 2026/12/28。
  - 画面は `kouza-dai.js`・`kouza-dai.css`（`.kd-`）。12/31・1/4 の言葉は、日付が過ぎると自動で変わる（`when()`）。見本：`/app/ippan/kouza/?c=daigaku`・`?c=mhou`、家勉部の `?pv=kouza&c=mhou&st=open|paid`（`&back=1` で払った直後）・`?pv=home&kz=1&own=dai|daiopen`、保護者 `shiharai/?pv=open&c=mhou`。
  - **徹底解説（過去問の解説 PDF）**：`daigaku.js` の `KAISETSU`（学部 → 年度）。置き場は `kaisetsu/学部の id/年度.pdf`（日程つきは `年度-月日.pdf`）。払った人に 1/4 0:00 から（受け口 `room_kaisetsu`。リンクは30分だけ）。増えたら、置き場に入れてから表に足す。
  - **20セット以外の申し込み**（塾長 2026/12/28：申し込み → 24時間以内に返事 → 支払い）：画面 `kouza-irai.js`、候補の表 `daigaku-irai.js`、サーバー `netlify/lib/irai.mjs`、表 `kouza_irai`（0089）。入口は `?c=daigaku` の下と `/app/ippan/?kouza=irai`。返事は運営の一覧 `/app/ippan/?irai=staff`（スタッフ用のリンクを開いた端末）で入れ、「LINE で送る文をコピー」で本人に送る（自動では送らない）。**徹底解説がある大学・学部は、`daigaku-irai.js` の `watasu`（お渡しする日）が入っていれば、返事を待たずに支払いへ進む。** それ以外は「作れる」と返事した人だけが支払いに進める（講座の名前は `irai`＋受付番号の6けた・支払いリンクは同じ1本）。
    - **売れた学部の中身を渡す**：`daigaku-irai.js` の `NAKAMI` に、その学部の id（表の4つ目。例 `tohoku1`）で1行足す（`kaisetsu`・`rooms`。形は `daigaku.js` と同じ）。徹底解説は `kaisetsu/id/年度.pdf`、部屋は `id-名前`（20文字まで）＋ `kouza_room.open`。同じ大学・学部で払った人の画面に、すぐ出る。
    - **売りすぎを防ぐスイッチ**（settings の `kouza_irai`。無ければ無制限。新しい申し込みだけに効く）：`{"stop": ["tohoku1"]}` その学部だけ・`{"stop": true}` 全部・`{"perDay": 5}` 1日5件まで。超えた分は「返事のあと」になる。
    - **売れた学部の一覧（名前なし。期限の早い順）**：
      ```sql
      select coalesce(i.uni || ' ' || i.fac, o.kouza) as gakubu, count(*) as kensu,
             min(case when i.id is null then '2027-01-04' when i.deliver like '%1週間以内%' then ((o.paid_at at time zone 'Asia/Tokyo')::date + 7)::text else i.deliver end) as kigen
      from kouza_orders o left join kouza_irai i on o.kouza = 'irai' || substr(i.no, 2)
      where o.status = 'paid' and not coalesce(o.test, false) and (i.id is not null or o.kouza in ('wsho','kbun','ksho','mhou','mseikei','msho','mbun','mkeiei','mjoho','mkokusai','azen','rbun','ckyotsu','cbun','chou','hteitei','kdai','kgaku','dshi','rits'))
      group by 1 order by 3, 2 desc;
      ```
    - Slack（売上通知と同じ所・名前は出さない）：申し込み・返事・18時間たっても未返事（`irai-hourly.mjs`。1時間ごと・1件1回）・支払い。
    - 見本：`?pv=irai`（`&step=list`・`&uni=大学名`）・`?pv=iraik`。確かめ：`node scripts/check-oya.mjs`（申し込み → 返事 → 支払い）。
  - 中を見る：スタッフ用リンクで `?look=部屋の id`（① だけで見られる）。確かめ：`node scripts/check-kouza-room.mjs`（お金と部屋）・`node scripts/check-daigaku.mjs`（20学部の画面。1分ほど）。
- 隠す・出す：`LIST` と サーバーの `COURSES` の `hidden: true`（いまは無し）。
- お金：申込と支払いは `netlify/lib/kouza.mjs`（表 `kouza_orders`）。受付を始めるのは settings の `kouza_pay.live` に支払いリンクを入れた時（画面の `open` は書きかえない）。`kouza_pay.pre` は本番のリンクを確かめる人だけに出す段階、`test` はテスト環境のリンク（確かめる人だけ）。確かめは `node scripts/check-kouza.mjs`。決めたことは `docs/SYSTEM_MAP.md` の 5.（2026/12/21）、Stripe に作る手順は `docs/STRIPE_KOUZA_CHROME.md`。
- 保護者の方に送る・保護者のお支払いページ（2026/12/23 塾長）：子どもの申込の画面（`kouza.js` の `oyaHTML`）→ リンク `/app/ippan/shiharai/#申込番号-鍵` → 画面は `app/ippan/shiharai/`（`oya.js`・`oya.css`）、受け口は `netlify/lib/kouza-oya.mjs`（op `oya`・`oya_go`。ログインなし）。払う・ひらくのしくみは今までと同じ（同じ支払いリンク・同じ Webhook）。支払いの URL は、押した時にサーバーがもう一度確かめてから渡す。Stripe の戻り先は子どもの画面なので、払うボタンを押した端末の印 `kz_oya`（3時間）を `index.html` が見て、保護者のページへもどす。見本は `shiharai/?pv=open・going・junbi・wait・slow・thanks・paid・cancel・bad`（`&c=講座`）、子どもの側は `?pv=kouza&…&wait=oya`。**お支払いの前に、保護者の方専用の紹介（LP）を出す**（`oya-lp.js`・`oya-lp.css`。塾長 2026/12/23：ベネフィットがわかりやすく、見せ方にこだわった物に）。並びは、心配ごと → いま・これから（`LP` の `dk`）→ 保護者にうれしい4つ（迷わない・教えなくていい・見守れる・忘れさせない）→ 先に確かめられる → 講座案内 → 質問 → お支払い。教科ごとの言葉は `kouza.js` の `LP` から自動。「いま・これから」は、箱に言葉を並べず、**同じ問題を前にした時のノート**で見せる（`NOTE`。20科目それぞれ、紹介のために書いた問題。講座の中の問題は載せない。直す時は答えを必ず確かめる。塾長 2026/12/23）。書いてよいのは部屋に本当にある物だけ（点数・合格の約束、値段の強調はしない）。同じ紹介を、支払い無しで見せるページが `/app/ippan/hogosha/?c=講座`（講座の紹介ページの「保護者の方へ」と、LINE で送る文から開く）。上の絵は、講座の紹介ページの最初と同じ物（`Kouza.face`。紹介の絵を変えると一緒に変わる）。講座案内は支払いのカードのすぐ上（`pamphlet/?from=oya`。鍵は渡さない）。本入部は講座案内に載っていないので、代わりに使える物の写真（`shots/honnyubu-*.webp`。見本の画面から）を出す。確かめは `node scripts/check-oya.mjs`。塾長の通しの試し方は `docs/OYA_SHIHARAI_TAMESHI.md`。
- 申込の画面の見本：`?pv=kouza&c=講座&st=none/open/applied/paid`（`&test=1` でテスト環境の札）。
- 科目分け：数学・理科は `LIST` の `subs`（`sugaku1a` など）。`Kouza.find('sugaku1a')` で、まとめの講座に名前と単元をかぶせた物が返る。サーバーは `netlify/lib/kouza.mjs` の `COURSES`（`group` … まとめ・`link` … 共用の支払いリンク・`room` … 部屋がある）。

### 講座の部屋（買った人が中で進める画面。2026/12/22）
- 画面：`app/ippan/kouza-room.js`（`KouzaRoom.open('sugaku1a')`・`s-room`）、形：`kouza-room.css`（`.rm-`）。講座のホーム → 単元 → 1問ずつ → 結果 → やり直し。古典だけイラスト古文単語300（カード・赤シートの一覧）。
- サーバー：`netlify/lib/kouza-room.mjs`（`ippan.mjs` の op `room`・`room_unit`・`room_words`・`room_pdf`・`room_save`）。入れるのは、その講座を払い終わった人と、確かめる人（`tester`）だけ。**本入部の状態は見ない**（買った講座はずっと見られる）。
- 開く・閉じる：settings の `kouza_room` の `{ "open": { "sugaku1a": true } }`。入れるまでは、買った人には「準備中」。
- 見本（ログインなし・中身は見本の問題）：`?pv=room&c=sugaku1a&step=home|unit|play|ans|self|end`、古典は `&c=kobun&step=words|card|list`（`&open=1` で意味を開く・`&zero=1` ではじめての人）。
- 全部のプリントを見る（スタッフだけ）：確認ページの「プリントを開く」。講座ごとに全単元を1冊にまとめた PDF（置き場の `_kakunin/`）。**プリントを直した時は `python3 scripts/kouza-room/matome.py 講座…` で作り直す**（自動では変わらない）。買った人には出ない。1つだけ送る時のリンク：スタッフ用リンクのうしろに `&c=講座`（中に入る）・`&q=講座`（問題）・`&a=講座`（解答）・`&w=kobun`（単語300）。
- 本物の中身を見る：スタッフは確認ページの「買った人の画面（本物）」（ログインなし）。確かめる人は、本番に出た後に家勉部のホームの「講座の中身を見る」か `/app/ippan/?room=sugaku1a`（LINE ログインが要るので、確認用のページでは使えない）。
- 中身の置き場：Supabase の非公開バケット `kouza`。`講座/index.json`（単元）・`講座/単元の番号/unit.json`（1問ごとの答え）・`1q.webp`（問題）・`1x.webp`（解説）・`q.pdf`・`a.pdf`、古典は `words.json`・`w/番号.webp`・`words.pdf`。
- 中身の作り方（`scripts/kouza-room/`。もとの PDF の一覧・できた物は、公開リポジトリに入れない）：`reflow.py`（A4 の解説 PDF を、1問ずつ・スマホの幅で読める大きさに組み直す）→ `print_pdf.py`（下の帯を消して「THINKING｜単元の名前｜ページ」に）→ `kobun_words.py`・`words_pdf.js`（古文単語）→ `upload.py`。Python は `pymupdf`・`opencv-python-headless` を使う。
- 答え方：選択肢は押す・数字は打つ → 自動で○×。文字で答える問題は、答えを見てから自分で○×。
- 進み具合：記録は `S.home.my[単元][問題] = [初回, いま, 段, つぎの日]`。段の決まりは画面の `upd()` とサーバーの `kouza_answer`（`0069_kouza_steps.sql`）の2か所（変えたら両方と check-kouza-room の見本も）。階段・記録の形は `tango.css` の `.tg-` をそのまま使う（英単語帳を直すと、ここも変わる）。見本：`?pv=room&prog=zero|half|near|full`・`&step=end&fin=1`（単元の完成）。
- 文字の問題（社会）：`unit.json` の1問は `s`（文。誤りは `{誤→正}`）・`cs`（4択）・`b`・`e`（解説）・`p`（ここを覚える）。答えた後、文の中に「どこがどう違うか」を出す。プリントは `scripts/kouza-room/text_pdf.mjs`。見本：`?pv=room&c=nihonshi&text=1`。中学生の講座は、これに本文（`ps`）・図（`fg`＝SVG）・数字の打ちこみ・分数（`[[1/2]]`）・傍線（`__語__`）と、単元のはじめのポイント（`index.json` の `k`）が加わる。見本：`&text=1&mix=1`。
- 中学生の講座（`band: 'chu'`）の部屋だけ：1日3教科の「今日のカード」（`dayHTML`）・きほん5問の区切り（`KH`・`based`・`goChu`）。単元の区分（`part`）が「1日目」…になっている。
- 買った講座の見せ方：`kouza.js` の `mineHTML`・`other`・`unlockHTML`・`Kouza.load`。見本：`?pv=camp&day=5&plan=1&tab=plus&own=none|one|part|all|many`（`&ready=0` 部屋が準備中・`&prog=0` 読みこみ中）、`?pv=kouza&c=sugaku1a&st=paid&back=1`（払い終わった直後）・`&st=applied&wait=check|slow`。
- お試し：`kouza.js` の `TRY`（出す講座と数）・`tryHTML`、`kouza-room.js` の `tryOpen`・`tryEnd`・`tryMerge`、サーバー `trial`・`trialLog`。問題を変える時は、置き場の `講座/try.json`（`{ q: [[単元0から, 問1から], …] }`・古文単語は `{ w: [番号, …] }`）。見本：`?pv=tryv&c=nihonshi|kobun`（`&step=end`・`&open=1`）。
- 講座の一覧の出し分け（中学生／高校生から上／まだ分からない人）：`kouza.js` の `band()`・`groups()`。
- 戦略編（大学・学部別の Vol.0。2026/12/28）：部屋の id が `-senryaku` で終わる物だけ、もくじと「読む章」の画面 `app/ippan/kouza-yomi.js`・`kouza-yomi.css`（`.yo-`）になる。「読んだ」が記録に残るだけで、復習・正答率は出ない。作り方は `scripts/kouza-room/EIGO_GUIDE.md`。
- 数学の問題（文字と数式。2026/12/22 から、講座 `sugaku1a`・`sugaku2bc`・`sugaku3` の本物の中身。原稿は置き場の `sugaku-orig`・`sugaku2bc-orig`・`sugaku3-orig` の `_src.json`）：1問の画面は `app/ippan/kouza-math.js`・`kouza-math.css`（`.km-`・図は `.kf-`）。`unit.json` の1問に `m` があると、部屋の `play()` がこちらへ渡す。数式は KaTeX（`app/vendor/katex-0.16.22/`。自分のサイトに置いた物）。書き方・作り方・確かめ方は `scripts/kouza-room/SUGAKU_GUIDE.md`。見本：`?pv=room&c=sugaku1a&step=play|ans`（問題は画面用の見本）。`sugaku-orig` は売る講座の表（`COURSES`）に無く、入れるのは確かめる人とスタッフの確認だけ。図は `math_fig.py`（グラフ・数直線）・`math_fig2.py`（図形・ベン図・樹形図・箱ひげ図・ヒストグラム・散布図）が式から描く。書き方の見本は `math/zu_mihon.py`。確かめは `check_math.mjs`（見た目・全コマ）と `check_tosu.mjs`（始めから終わりまで通す）。単元をまとめるのは `math_join.py`。王様の新しい絵の指示書は `docs/SUGAKU_E_CHATGPT.md`。
- 理科の問題（2026/12/22 から、講座 `butsurik`・`kagakuk`・`seibutsuk`・`chigakuk`・`butsuri`・`kagaku`・`seibutsu` の本物の中身。原稿は置き場の `科目-orig/_src.json`、先生に見てほしい所は `butsurik-orig/_sensei.json`）：画面は数学と同じ `kouza-math.js`。図の色と線は `kouza-math.css` の `.kr-`、答えの箱は小数も打てる（`d`）。紹介の写真とお試しの確かめは、数学と同じ `math/math_shots.mjs`。書き方・作り方・確かめ方は `scripts/kouza-room/RIKA_GUIDE.md`。
- 古文法・漢文の問題（縦書きの文字。2026/12/22 に一から作った15単元・150問。部屋は `kobun`、原稿は置き場の `kobun-orig/_genkou/`）：`m.koten` が 1 の問題は `app/ippan/kouza-koten.js`・`kouza-koten.css`（`.kt-`。箱と見出しは `kouza-math.css` の `.km-`）が受け持つ。単元の `k` が `{ s, b }` の形なら「はじめに、ここだけ見る」の図になる。書き方・作り方・確かめ方は `scripts/kouza-room/KOTEN_GUIDE.md`。見本：`?pv=room&c=kobun&step=unit|play|ans`（`&q=1` で漢文の形。文は組み方の見本）。
- **まちがいの知らせ（全部の講座。塾長 2026/12/22）**：解説の下の「ここ、まちがいかも？」（`app/ippan/kouza-naoshi.js`・`.css`）→ `room_naoshi`（`netlify/lib/kouza-naoshi.mjs`）→ `kouza_reports`（0074）→ Slack の売上通知と同じ場所に「講座・単元・問の番号・種類・その人が入れた答え」。名前は出さない。お試しには出ない。
  - **来たら、その日のうちに**：①その問題を自分で解き直す（知らせが正しいとは限らない）②原稿を直す（バケット `kouza` の `講座/_src.json`。リポジトリには入れない）③`math_build.py` → `check_math.mjs` → `math_pdf.mjs`（理科は `rika_build.py`）④`upload.py` で入れる。**画面には10分以内に出る（本番に出し直さなくてよい）**⑤`kouza_reports` の `status` を `fixed`（直した）か `ok`（まちがいではなかった）、`done_at` を今にする ⑥同じまちがいが、ほかの問題に無いか見る。
  - **塾長への知らせ**：朝8時すぎと夜9時すぎに、片づいていない物がある時だけ塾長の LINE へ（`netlify/functions/naoshi-line.mjs`。送り方は見回りと同じ `health.mjs` の notify。生徒には送らない）。
  - **一覧**：`/app/ippan/?naoshi=1`（塾長の LINE）・`?naoshi=staff`（スタッフ用のリンクを開いた端末。確認ページからも開ける）。画面は `app/ippan/naoshi-kanri.js`、見本は `?pv=naoshi`（`&zero=1` で空）。「問題を見る」でその問題へまっすぐ。「Claude に直してもらう文をコピー」で、残り全部を1つの依頼文にできる。
  - 残っている知らせ：`select id,kouza,unit+1 as tan,q,kind,note,mine,created_at from kouza_reports where status='new' order by created_at`
- 確かめ：`node scripts/check-kouza-room.mjs`（入れる人・記録・科目分け・支払い。外に何も送らない）と `check-ui.js` の `room&…`。
- 本入部の管理と解約：`app/ippan/honbu.js`（入口はマイページの `#meHonbu`）。理由ごとの一言は `KEEP`。見本は `?pv=honbu&step=home|reason|keep|confirm|done`（`&reason=0〜5`・`&cancel=1`・`&zero=1`・`&plan=year`）。
- ミッション・メダル・メダルの画像：`app/ippan/camp-mission.js`・`camp-mission.css`（`window.CampM`。`camp-shell.js` が呼ぶ）。数え方は `netlify/lib/camp-mission.mjs`（ミッションの id は両方でそろえる）。題と説明は js の `MS`、日程と数え方は mjs の `MISSIONS`。確かめ：`?pv=camp&day=-1&tester=1`（始まる前・運営の確かめ）。
- 友だち紹介の入口：`app/ippan/camp/index.html`（LINE に出る絵と題だけのページ。開くと `/app/ippan/?ref=…` へ進む）。絵を変える時は og:image のアドレスを変える（LINE は同じアドレスの絵をしばらく覚えている）。

### 大学・学部別講座の、買った後の画面（2026/12/28）
- 画面は `app/ippan/gakubu.js`、形は `app/ippan/gakubu.css`（`.gk`）、色は `app/ui/thinking-ui.css` の「大学・学部別講座」。学部別の部屋（`daigaku.js` にある id）の時だけ `#s-room` に `.gk` が付く。ほかの講座には効かない。
- 入口：`KouzaRoom.open('wsho')`（学部の id）で学部のホーム。部屋の id なら、その1冊のホーム。どちらももどると学部のホーム → 家勉部のホーム。
- 見本（ログインなし・単元と進み具合は見本）：`?pv=room&c=wsho`（20学部とも。`&prog=zero` ではじめての人）。本物の中身：スタッフ用リンクを開いた端末で `?look=wsho`。
- **部屋を足す係へ**：今までどおり `daigaku.js` の `ROOMS` に1行足すだけで、ホームの本・今日やること・柱に出る。まだの巻は「準備中」と出る。
- 模試ができた学部は、`gakubu.js` の `HON` に大問（番号・名前・分・どの巻が何問）を足すと、柱が「本番の大問」になる（無い間は、巻ごとの柱）。試験日・時間は【過去問ポータル】DB「入試の基本情報」の「確認済み」の行だけ。日が複数ある学部は `ds`（本人が選ぶ。その端末に残る）。
- 「1週間前」の柱は、その端末に1日1回残した数とくらべる（別の端末では、その端末で開いた日から）。
- 1冊・単元・紙で解く・終わり の画面は `app/ippan/gakubu-tan.js`（形は `gakubu-tan.css`）。`kouza-room.js` が、学部別の部屋の時だけ呼ぶ（`tan()`・`tanR()`）。採点と記録は `kouza-room.js` の `mark` のまま。1問の画面は `kouza-eigo.js` のままで、描いた後に `dress`・`after`・`solve` が見せ方だけを直す。総合模試（`kouza-moshi.js`）と戦略編（`kouza-yomi.js`）の単元の画面は、まだ前の形。
  - 「何問・約何分」は `app/ippan/gakubu-su.js`（手で直さない）。**部屋の単元や問題の数を変えたら `node scripts/kouza-room/su.mjs フォルダ` で作り直す**（単元の数が合わない部屋は、自動で「何問」だけになる）。めやすの分は、中身に「目安の分」があればそれ、無ければ 選ぶ問い30秒・並べかえと書く問い1分・自己採点3分＋本文100語で40秒（仮の決め方）。
  - 答案用紙の番号は `gakubu-tan.js` の `cell` ＝ 印刷の `eigo_print.js` の `cell`。片方を変えたら、もう片方も。
  - 1冊まとめて印刷：置き場の `部屋/hon巻-q.pdf`・`-a.pdf`。サーバー（`netlify/lib/kouza-room.mjs` の `hons`）が、ある物だけを画面に知らせる。無い部屋には、ボタンが出ない（置いてから10分以内に出る）。
  - 解きかけの答えと「紙で解いている途中」は、その端末だけ（`gk_wip`）。ほかの端末には移らない。
- 過去問の棚：表は `daigaku.js` の `KAISETSU`。大問の始まりのページは `app/ippan/gakubu-pages.js`（`scripts/kouza-room/kaisetsu_pages.py` が PDF のしおりから作る。本を足した・差しかえた時は作り直す。題名は書かない）。表に無い本は1ページ目から開く。「開いた」印はその端末だけ。
- 部屋の外の学部のカード（「あなたの講座」の大きいカードと行・払った後の入口）も `gakubu.js` の `Gakubu.card`・`row`・`gate`（形は `gakubu.css` の `.gk-own`・`.gk-ownr`・`.gk-gate`）。`kouza.js` の `ownBig`・`ownRow` と `kouza-dai.js` の `got` が呼ぶ。学部別でない講座は '' が返り、元のカードになる。
- 1/4 より前：払った人には「待っている間」の画面（ひらく日・始める順番・入っている物）。見本は `&mae=1`。払ったかどうかはサーバーに聞いて決める（`room_kaisetsu` の `not_ready`）。
- 長文：答え合わせの後は、シートをやめて1問ずつ読む画面になる（`Gakubu.after()`）。本文に引いた線は、その問題を解いている間だけ残る。
- 大学の絵は `app/img/uni/`（過去問ポータルの絵から、大学名と校章のような印を消した物）。**買った人の画面だけで使う**。広告・申込のページに使う時は、先に塾長に聞く。
- 確かめ：`node scripts/check-gakubu.mjs`（30秒）。

### 合宿のミッションを足す（塾長の方針：これからも足していく）
1. `netlify/lib/camp-mission.mjs` の `MISSIONS` に1行（`id`・届く日 `day`（0＝12/23）・数え方 `kind`・締め切りがあれば `until`）。自動で数える物は `missionStates` に1行、自分で報告する物は `submit` に1つ。
2. `app/ippan/camp-mission.js` の `MS`（題と説明）・`ORDER`（並び＝番号）・`MD`（メダルの名前）・`headline`（メダルの画像の言葉）に同じ `id` で1行ずつ。報告の画面が要る物は `action` と `openText`。
3. 見本（`CampM.pv` の `day`）にも足して、`?pv=camp&day=◯` で届いた日の見え方を確かめる。`node scripts/check-ui.js`。
4. `docs/SYSTEM_MAP.md` の 5. のミッションの表に1行。メダルの数は自動で増える（東西のメダル対決にも入る）。
- 届いたミッションを後から消す・数え方を変えると、もう取った人のメダルや王冠が変わる。変える時は塾長に聞く。

### セミナーのお知らせ（合宿の画面に出すポップ。2026/12/28）
- 自習室を開いた時に1回だけ下から出る画面（サムネ・1文・ボタン1つ。画像が無い時は、日時・題名・1〜2文・「無料」・ボタン。「最後に講座のご案内があります」は書かない：塾長 2026/12/28）。閉じると、下のタブの上に細い帯だけ残る。始まる5分前から帯とボタンが「参加する」になり、終わると自動で全部消える。きのうのがんばりやほかのシートとは重ねない（閉じてから出す）。開いたままの人に後から届いた時は、帯だけ。
- 作り：`app/ippan/seminar.js`・`seminar.css`（`camp-shell.js` の `semi()` が呼ぶ。こわれても合宿の画面はそのまま）。学年で1件を選ぶのは `netlify/lib/seminar.mjs`（受け口の `campView`）。入口の URL は、始まる5分前から終わりまでの間しか画面に渡さない。
- 中身は settings の `camp` の `semi`（本番に出し直さずに直せる。1分ほどで反映、開いたままの人は自習室・ランキングで2分ほど）。**書くのは塾長の OK の後。ほかの設定を消さないように `jsonb_set` で1つだけ足す。URL はリポジトリに書かない。**
  - 「今夜 参加する」（始まる5分前より前。`stamp` のある形だけ）：押すと「参加の予定にしました」に変わり、帯が「◯:◯から 参加予定」になる。押した人だけ、5分前から大きい画面がもう1回出る。印は端末だけ（`ip_semi_yotei`。サーバーには送らない）
  - `on`：`true`＝出す・`"tester"`＝確かめる人だけ・`false`＝出さない（鍵ごと消すより `false` にする。開いたままの画面からもすぐ消える）
  - **塾生には出さない**（塾長 2026/12/28）。塾生ポータルから開いた人も、家勉部のLINEから入った塾生（台帳に `person_id` がある人）も、受け口が何も渡さない（URL も）。設定では変えられない
  - `list`：`id`（英数字。変えると、見た人にももう一度出る）・`lv`（学年の番号の並び。7〜9＝中1〜中3、10〜12＝高1〜高3、13＝既卒）・`title`（40字まで。「、」の後ろで折る）・`lead`（120字まで）・`start`・`end`（`+09:00` つき。`end` は消える時刻なので、少し長めに）・`url`（https だけ。無い間は「参加する」を出さない）・`img`（いちばん上の大きい画像。`/app/img/◯.webp` だけ。4:5・800×1000。題名と日時は画像に入れる。無い時・読めない時は文字の形）・`icon`（帯の小さい画像。正方形112px）・`stamp`（赤いななめの帯の言葉。8字まで。「緊急開催決定！」。`img` もある時だけ。書くと、残り時間・呼びかけの形になり、`lead` は出ない）・`sub`（黄色い札。14字まで）・`call`（呼びかけ。14字まで）
- 見本：`?pv=camp&day=5&semi=19`（中1〜高2）・`&semi=21`（高3・既卒）＋`&semit=before|soon|live|end`・`&semiurl=0`（入口がまだ無い時）・`&semilv=7|10|12|13`（学年ごとの文）・`&semiimg=0`（画像なしの形）。確かめ：`node scripts/check-seminar.mjs`。
- **1人ずつの入口と参加の記録**（塾長 2026/12/28）：画面の「いますぐ入る」は、Zoom の URL ではなく自分専用のリンク `/live/<room_key>`（`netlify/functions/live.mjs`）。押した人を `semi_log`（0090）に残してから Zoom へ飛ばす。Zoom の名前入りのリンク（`invite_links`。「W番号 ペンネーム」）が作れればそれ、だめなら共通の URL で必ず入れる。Zoom に入った・出た時刻も、Zoom の知らせ（`zoom-webhook`）からセミナーの会議の分だけ `semi_log` に残る（LINE から入った人は Zoom の名前で）。作りは `netlify/lib/semi-log.mjs`、確かめは `node scripts/check-live.mjs`。急いで元に戻す時は、settings の `camp.semi.jibun` を `false` にすると、共通の URL をそのまま渡す。

### きのうのがんばり（合宿生。2026/12/22）
- 合宿生が、その日の最初に自習室を開いた時に1回だけ、画面いっぱいに出る（12/24 から。1/7 は最終日の分）。きのうの勉強した時間 → 王冠が降って積もる → スタンプ → 次のメダルまでの線 → 「今日もはじめる」。お休みの日は責めず、貯めた王冠が残っている絵で今日にさそう。
- 作り：`app/ippan/kinou.js`・`kinou.css`。`camp-shell.js` の自習室を描いた後に `Kinou.maybe(X)`。出した日は端末に残す（`ip_kinou`。別のスマホで開けば、そこでも1回出る）。言葉は `words()`。
- 王冠の数は「勉強した時間の分」だけ（ミッションの分は入れない）。絵は60個まで、数字は本当の数。
- 見本：`?pv=camp&day=3&plan=1&kinou=1`（がんばった日）・`&day=4`（お休みの日）。`&kinou=2` は動きの終わりの形。

### 申込だけ先に受ける（塾長 2026/12/22）

- settings の `camp.wait` に「12/23（水）の朝」のような文字を入れて `camp.open` を true にすると、**申込はできるが、合宿の中身には入れない**。申し込んだ人には「申込、完了！」の画面だけが出る（`drawWait()` → `app/ippan/machi.js`・`machi.css`。県の王様（後ろに、ぼかした県の形）と参加証 → いつ入れるか → 冬休みテキスト → 最初にやる3つ → 準備 → 友だち1人で王冠10個（紹介で申し込んだ人数も出る。`me.camp.refs`）。見本 `?pv=matu`（`&text=1` テキストが読める形・`&refs=2` 紹介した人がいる形・`&pref=県`）・申込の画面から `?pv=matu&step=apply`）。
- **冬休みテキスト（ポータルの中だけで読む本。塾長 2026/12/22：リンクが広まらないように）**：settings の `camp.text` を `true` にすると、本番に出し直さなくても、申し込んだ人の「申込、完了！」の画面と本棚に「読む」が出る（1分ほどで反映。開いたままの人は2分ほど）。合宿の画面が開いた後も、本棚から読める。申し込んでいない人には渡さない。直す時は、ほかの設定を消さないように1つだけ足す（`jsonb_set`）。Drive などの外のリンクを入れても、画面には渡さない。
  - 作り：画面は `app/ippan/yomu.js`・`yomu.css`（めくる・もくじ・大きく・前に読んだ所から）、受け口は op `yomu`（`netlify/lib/yomu.mjs`）。中身は非公開バケット `kouza` の `_yomu/fuyu-text-2026/001.webp`〜`112.webp`（1ページ1枚・1080×1688）。渡すのは30分だけのリンク。
  - 中身を直す時：同じ名前で入れかえるだけ（本番に出し直さなくてよい）。ページの数・もくじ・押せる所を変えたら `yomu.js` の `B` と `yomu.mjs` の `BOOKS`。本の原稿・PDF・ページの絵は、公開リポジトリに入れない。
  - 画面写真（スクショ）は、しくみでは止められない。見本：`?pv=matu&text=1&yomu=1`（中身の代わりに表紙の絵）。
- **1人だけ先に入れて確かめる時**：settings の `camp_early` に台帳の番号（`ippan_members.id`）の並びを入れる。待ちを飛ばすだけで、ほかはふつうの合宿生とまったく同じ画面（`tester` のような帯や確かめ用のボタンは出ない。塾長 2026/12/23）。番号はリポジトリに書かない。全員に開けたら空にする。
- `wait` を消すと、そのまま合宿の画面になる（開いたままの人も2分くらいで自動。値は受け口で1分ためている）。確かめる人（`tester`）には、いつも中身が見える。その間も Zoom の専用リンクは5分ごとの見回りが先に作っておく。
- 確かめ：`node scripts/check-machi.mjs`。

### ご当地の王様（都道府県の対決。塾長 2026/12/22）

- 県の名物を頭にのせた王様。1人あたりの王冠1個＝名物10cm。**順位の決め方・点の付き方は `camp.mjs` のまま**で、見せ方だけ。自分の県・次に追う県・「みんなであと約◯時間で抜ける」・自分が育てた分・表彰台・順位表・地図の順。
- 作り：`app/ippan/gotochi.js`・`gotochi.css`・絵は `app/img/ken/`。`Gotochi.view`（中身）・`after`（前に見た時より順位が上がっていたら、抜いた県を追いこす演出を1回。端末の `ip_ken`）・`card`（自習室の「今日」に出す1行）。
- 見本：`?pv=camp&day=5&tab=rank&rk=pref&ken=広島`（`ken` は県の名前）。演出は `&ken=福井&up=7`（`up` は前の順位。福井が見本の1位）。人数が足りない県は `&ken=青森`。

### 合宿のくわしい紹介（申し込む前の人が見る「冬イベ」の中身。塾長 2026/12/22）

- 流れ：動画 → 悩み → 申込 → 「合宿6日目の、君の1日」（7:30 → 22:00 の空の色の帯と、本物の画面の写真）→ 県の王様をえらぶ → **その県が7位から1位へ**（画面が止まり、スクロールで抜いていく。1位で金色）→ 東西 → 15日目の姿 → 0円 → よくある質問 → 申込。
- 作り：`app/ippan/shoukai.js`・`shoukai.css`。`drawWin`（index.html）が使う。絵と動画（約1分・3.3MB）は `app/img/shoukai/`。動画は `scripts/movie/` で作った物を軽くした物。
- 申し込んだ人数は出さない。代わりに「友だちも呼んで、めざせ500人超え！」（塾長 2026/12/22）。
- 動き：全部スクロールに合わせて1回だけ（見出しがせり上がる・時計が進む・数字が数えられる・名物の帯が流れる）。`prefers-reduced-motion` の人には終わりの形を出す。勝手に動きつづける物は入れない。
- 書くのは本当のことだけ。画面の写真の数字は見本（ページの下に書いてある）。画面を大きく変えたら、写真を撮り直す。1/7 からの話・有料の講座の話は書かない。
- 見本：`?pv=iri`（申込が開いている時）・`?pv=campjoin`・`?pv=win`。

### 個人のランキング（王冠の塔）

- 集めた王冠が増えるほど、王様の頭に王冠が積み上がる（1段目は王冠1個、2段目は10個…15段目は1,600個。段の表は `dan.js` の `AT`）。胸は学年。**都道府県は出さない**（塾長 2026/12/21 の決まりのまま）。
- 作り：`app/ippan/dan.js`・`dan.css`。`Dan.view`（自分と、すぐ上の人・あと自習何分で抜けるか・表彰台・一覧）・`Dan.card`（名前を押した時の詳細の上）・`Dan.after`（前に見た時より順位が上がっていたら、王冠が落ちて積まれる演出を1回。端末の `ip_dan`）。
- 見本：`?pv=camp&day=5&tab=rank`、演出 `?pv=camp&day=12&tab=rank&rup=196`、始める前 `?pv=camp&zero=1&tab=rank`。

### 東西対決の絵（赤と青の王様。塾長 2026/12/22）

- **左が西日本（青）・右が東日本（赤）**。地図と同じ向き（塾長）。絵・メーター・数字・人数、どれもこの並びにする。色は紹介動画と同じ。東西のメーター（`.w-tug-bar`）のすぐ上に `Tozai.html(東の割合 0〜100)` を置くだけ。勝っている方が踏みこんで押す。
- 作り：`app/ippan/tozai.js`・`tozai.css`。使う所：ランキングの「東西」（`camp-shell.js`。見本 `?pv=camp&day=5&tab=rank&rk=ew`）と、冬イベの紹介の「02 東西対決」（`drawWin()`。見える所まで来たら動く）。動きは開いた時に1回で止まる。絵の元は `docs/chara/tozai-red.png`・`tozai-blue.png`（指示書は `docs/OUSAMA_CHARA.md` の N）。

### 積み上げた本の山（2026/12/22）
- 勉強した日が1冊の本になり、長く勉強した日ほど厚い本が、最初の日から順に積み重なって、王様がてっぺんに持ち上がる。合計の時間も1冊ごとに増える（塾長：ここまで頑張ったんだな、が目でわかるように）。見える所まで来たら1回・「もう一度 積み上げる」で何度でも。
- 作り：`app/ippan/tsumi.js`・`tsumi.css`（`Tsumi.html({mins, start})`・`Tsumi.play(場所, 名前)`）。使う所：本入部の管理（`honbu.js`。見本 `?pv=honbu`）と、合宿が終わった後の自習室（`camp-shell.js`。見本 `?pv=camp&day=14&plan=1&lock=1` は 1/7 から）。18冊をこえる時は、何日かで1冊にまとめる。

### 見え方の切りかえ（塾長の LINE だけ。2026/12/22）
- 確かめる人（台帳の `tester`）が家勉部を開くと、いちばん上に「**いまの画面**（自分の本物）／**生徒の見本**」が出る。見本は「だれの画面を見る？」から選ぶ（申込の前・開けた後・はじめての日・6日目・最終日・1/7 から）。ふつうの生徒には出ない。
- 作り：`app/ippan/mikata.js`・`mikata.css`。見本は `?pv=…&mikata=1` を開くだけ（ログインもデータベースも使わない）。見本を足す・変える時は `SCENES` に1行。
- いまの画面の時は、切りかえの下の「講座の中身（買った人が見る本物）」から、全部の講座の部屋へまっすぐ入れる。
- 見本の中では、本物のログインを消さない（ログアウトを押しても・受け口に断られても）。

### スタッフ用の確認ページ（画面を変えたら、毎回ここも）
- 共有するアドレス：`https://main--thinking-hp.netlify.app/app/ui/kakunin.html`（いつも main の最新）。見せ方は `app/ui/kakunin.html`、**中身は `app/ui/kakunin-data.js`。直すのは中身だけ**（画面を変えたコミットと同じコミットで）。
- ねらい（塾長 2026/12/22）：項目が増えても「どれを見ればいいの？」にならない。だから、最初に見える量を増やさない。
- **見た目や使い方が変わった時** → `NEWS` に1行（何が変わったか・**どこを見てほしいか**）。同じ画面の行がもうあれば、足さずに直す。余白の直し・中のしくみだけの変更は書かない。3日で自動で下がり、いま出るのは5つまで。
- **画面や見本（`?pv=`）を足した時** → 分野（5つ・増やさない）の `more` に1行。スタッフが最初に開くべき物だけ `main`（3つまで。入れたら、かわりに1つを `more` へ）。
- **画面をなくした時** → その行を消す。
- **買った人の画面（本物の中身）**：塾長が送る「スタッフ用リンク」（`kakunin.html#k=合いことば`）を一度開いた端末だけ、下の方に講座が並ぶ（`/app/ippan/?look=sugaku1a`。ログインなし・見るだけ・記録は残らない）。合いことばはどこにも書かない。サーバーには settings の `kouza_room.staffHash` に sha256 だけを置く。広まった・スタッフがやめた時は、新しい合いことばの sha256 に替えると、前のリンクは全部使えなくなる。講座を足したら `kakunin-data.js` の `REAL` に1つ。
- 確かめ：`node scripts/check-kakunin.js`（10秒くらい。量の決まり・載せ忘れ・開かないリンク・見た目）。`check-ui.js` からも動くので、守れていないと本番に出ない。

### 準備中の物
- 解説のタブは `/kaisetsu/` をそのまま開く（一覧の中身を直す時は `kaisetsu/index.html` と【過去問ポータル】DB。家勉部の側は何もしない）。「家勉部の紹介」「毎日の1問」の準備中の行は、2026/12/17 に解説のタブから外した（できたらホームかマイページに入口を作る）。

### はじめのアンケートの問いを足す・変える
1. `app/ippan/index.html` の `Q`（問いと選ぶ言葉）と `BR`（どんな方か → 聞くこと）を直す。
2. **同じ言葉を** `netlify/functions/ippan.mjs` の `ANSWERS`（学年なら `LEVELS`）にも入れる。サーバーは、ここに無い言葉を捨てる。
3. 答えは台帳の `answers`（jsonb）に入るので、問いを足すだけならデータベースは変えなくてよい。
4. `scripts/check-ui.js` の、はじめのアンケートを押していく所（「どんな方か → 高校生の分かれ道」）も合わせる。
5. 1画面1問、1つ選ぶ問いは押したらすぐ次へ。問いの文は短く（320px で「か？」だけが次の行に落ちない長さ）。

### 新しい画面を足す
1. `<div class="ip-scr" id="s-新しい名前">` を足し、`go('新しい名前')` で開く。`?pv=` でも開けるようにする。
2. 部品は `t-` だけ。足りない部品は `thinking-ui.css` と見本帳に足してから使う。色は `var(--名前)` だけ。
3. `scripts/check-ui.js` に、その画面の確かめ（`glook`）を足す。`app/ui/ippan-sekkei.html` の `SCREENS` にも足す。

### 色・文字を変える
- `thinking-ui.css` の「一般の世界」だけを直す（塾生ポータルの色は変えない）。決めたことは `docs/DESIGN.md` の 7. に日付つきで。

### 台帳に列を足す
- `supabase/migrations/` に次の番号で `add column if not exists` の SQL を書く（足すだけ。消す・名前を変えるは塾長に聞く）。
- Supabase の道具がつながっていないAIは、データベースには入れずに「この SQL をデータベースに入れる必要がある」と塾長に伝える。**入れる前に、その列を使うサーバーのコードを本番に出さない**（無い列を書くと保存が止まる）。
- `supabase/README.md` の表と `docs/SYSTEM_MAP.md` の 3. も直す。

## 5. 確かめ方

```
bash scripts/check-ui-all.sh
```

- 中身は `check-ui.js`（390・320 × 昼・夜の4つを同時に流す）と `check-yohaku.js`（文字が箱のふちに近すぎないか。余白の決まりは `docs/DESIGN.md` の 7. の 2026/12/22）。1つだけ流す時は `ONLY=320-dark node scripts/check-ui.js`・`ONLY=room node scripts/check-yohaku.js 390`。画面を足したら `check-yohaku.js` の `P` にも1行。

- 見本帳・家勉部（LINE の中・外 × 390px・320px × 昼・夜）・ほかの見本を、本物のブラウザ（Chromium）で開いて、文字の重なり・はみ出し・真ん中・色の差・押した後の流れ・サーバーに送った中身まで調べる。最後に「見た目の正：OK」と出れば通り。
- サーバーの計算は、本物の `ippan.mjs` をそのまま使って確かめている（保存した学年が正しく出るか）。
- 画面写真を残す時：`SHOTS=写真を置くフォルダ node scripts/check-ui.js`。390px と 320px、昼と夜を目で見る（箱の中の文字が真ん中か、変な改行がないか）。
- 動かすには Node と Playwright（Chromium）が要る。無い環境では、先に入れる：
  ```
  npm install --no-save playwright
  npx playwright install --with-deps chromium
  ```
  入れられない時は「確かめていない」と伝える。通ったことにしない。
- **LINE ログインは本番のアドレスでしか通らない。** ログインの確かめは、本番に出たあと塾長の LINE で。確かめ用のページ（main--thinking-hp.netlify.app）ではログインできない。

## 6. 出し方

- main に入ったものは、確認用のページ（main--thinking-hp.netlify.app）に出る。本番（thinking-online.com）には、1日2回の予定のタスクが `scripts/release.sh` で出す（`AGENTS.md` の 2.）。
- Codex など、プルリクエストを作るAIは、プルリクエストの説明に「何を・なぜ・どう確かめたか（check-ui の結果）・データベースに入れる SQL があるか」を書く。塾長が GitHub でマージすると main に入る。
- コミット・プルリクエストに、鍵・Zoom の URL・生徒の名前を書かない（公開リポジトリ）。

## 7. このAIではできないこと（人に頼む）

| こと | 頼む相手・方法 |
|---|---|
| LINE ログインのチャネルの設定（公開・LIFF） | 塾長が LINE Developers で |
| Lステップ（予約・リマインダー・リッチメニュー・メッセージ） | ブラウザを操作できるAIに指示書を渡す（`docs/`）。友だちに送るのは塾長 |
| データベースに SQL を入れる（道具が無い時） | 塾長（または Supabase がつながったAI） |
| 本番でのログインの確かめ | 塾長の LINE で |

## 8. 塾長がAIに頼む時の書き方（例）

```
家勉部のホームの「次の予定」に、1/10（土）20時の「共テ直前の英語LIVE」を出して。
予約リンクは Lステップの ◯◯（あとで渡す）。絵はこの画像。くわしいページは /letter/◯◯/。
docs/IEBENBU.md の「イベントを出す・変える」のとおりにして、check-ui を通して、main に出して。
```

```
家勉部のはじめのアンケートで、高校生に「部活をしているか（している・していない・引退した）」も聞きたい。
docs/IEBENBU.md の「はじめのアンケートの問いを足す」のとおりにして。
```
