# 塾生ポータルのデータベース（Supabase）

- プロジェクト：thinking-portal（東京）`https://kfjewvmwflpusoofigsj.supabase.co`
- 正しいデータはここだけ。シートは「見るための書き出し」
- 表の変更は `migrations/` に番号順の SQL を足して、上から順に流す（流した SQL は書き換えない）
- このフォルダは Web に出さない（netlify.toml で 404）。鍵や合言葉はここに書かない

## 表の一覧

| 表 | 中身 |
|---|---|
| people | 生徒・保護者・先生。LINEでログインした人がだれかは line_user_id で決まる |
| students | 生徒。番号（T1001〜）は申込の時に自動で振られる。在籍の状態・プラン・払い方・開始日 |
| guardians | 保護者と生徒のつながり |
| staff | 先生（owner / teacher） |
| targets | 志望校（第1志望〜） |
| applications | 入塾の申込。先生の3つの確認（内容・振込・王様LINEの印） |
| stripe_customers | 生徒と Stripe のお客さまの対応（カード番号は持たない） |
| invoices | 請求と入金（入塾金・まとめ払い・月払い・返金） |
| tasks | 毎日のやること |
| submissions | 提出と小テストの点数 |
| zoom_rooms / zoom_links | 自習室の会議と、生徒ごとの専用リンク |
| room_sessions | 自習室の出入り（入った瞬間は Zoom の知らせ、会議の後はレポートで確定） |
| room_meetings | 自習室の会議の回（1日1回）。レポートで確定したかどうか |
| chat_messages | シンクとの会話（本人と先生だけ。保護者は見られない） |
| audit_log | お金や在籍を変えた記録（消さない） |
| settings | 設定 |
| ippan_members | 一般生ポータル（/app/ippan/）の人の台帳。1人1行で、世界ごとの番号を列で持つ（形の正は `docs/SYSTEM_MAP.md` の 3.）。読み書きは `netlify/functions/ippan.mjs` だけ。0050・0051（はじめのアンケートの答え `answers`）・0052（どんな人か `role`・4月1日に自動で上がる学年 `level`・`level_year`）・0054（確かめる人の印 `tester`） |
| camp_members・camp_links | 冬休み合宿（2026/12/23〜1/6）の申込（W番号・ペンネーム・学年・都道府県・名前とふりがな）と、合宿生の自習室の専用リンク。時間は `room_sessions` から `camp_days()` で数える（塾生の表・関数は変えていない）。読み書きは `netlify/functions/ippan.mjs`（`netlify/lib/camp.mjs`）だけ。0054 |
| camp_members.juku・mihon | 塾生ポータルから参加した塾生（juku）と、本物のランキングに数えない見本（mihon）。塾生の時間は `camp_juku_days()` が `room_sessions.student_id` から数える。読み書きは `netlify/lib/juku.mjs`・`camp.mjs`。0079 |
- 冬期特訓（0084）：`tokkun_members`（参加する生徒）・`tokkun_units`（単元・教材・復習完成・修了テスト）・`tokkun_times`（自分で入れた勉強時間）。読み書きは受け口 `netlify/functions/tokkun.mjs` だけ。
- 自習室の名前（0083）：`zoom_links`・`camp_links`・`honbu_links` に `zname`（いま Zoom に登録してある名前）・`reg_email`・`old_regs`、直す人の一覧 `zoom_name_todo()`。中身は `netlify/lib/zoom-names.mjs`
| camp_plans | 冬休み合宿の計画ツール（1人1行）。plan（目標の時間・休む日・教科と教材・15日分の予定）と done（今日やることの「やった」の印）。形の確かめは `netlify/lib/camp-plan.mjs`、読み書きは `netlify/functions/ippan.mjs` だけ。0055 |
| camp_marks（と camp_members の invite・ref_by） | 冬休み合宿のミッションの記録（宣言・Instagram の自己申告・課題・感想。status は ok・check（確かめ待ち）・ng（取り消し）・wip）と、友だち紹介のコード・だれの紹介か。計算は `netlify/lib/camp-mission.mjs`。0057 |
| camp_members.print_paid_at・print_stripe | 冬休み合宿の計画の印刷（300円）を買った時と、その Stripe の支払いの番号。書くのは Stripe の知らせの受け口（`stripe-kyotsu.mjs` → `netlify/lib/camp-print.mjs`）だけ。0058 |
| kouza_orders | 家勉部の有料講座（本入部・大学・学部別・古典・数学・理科）の申込と支払い（1人1講座1行。申込番号 K＋6けた・状態・金額・払い方・テストか・Stripe の番号・払った日時）。Slack の売上報告もここから数える。支払いリンクは settings の `kouza_pay`。読み書きは `netlify/lib/kouza.mjs`（`ippan.mjs`・`stripe-kyotsu.mjs` から）だけ。お金の記録なので人の行を消しても消えない。0059、本入部の毎月払いの番号 `stripe_sub` は 0060、払い方の種類 `plan`（month・year）は 0061、本入部の解約（理由・終わる日など）は 0063・0064 |
| kouza_answers | 家勉部の有料講座の部屋の記録（1問1行。初回の○×・いま・できるようになったか。イラスト古文単語は `unit = 100`）。読み書きは `netlify/lib/kouza-room.mjs` だけ。中身は非公開バケット `kouza`（`0065_kouza_room.sql`） |
| kouza_audit | 本入部の解約の監査ログ（いつ・どの申込・何をした・結果）。カード・メール・名前は入れない。書くのは `netlify/lib/honbu.mjs`・`kouza.mjs` だけ。0064 |
| tb_people / tb_tasks / tb_events | 社内のタスクボード（/app/tasks/）。塾生ポータルとは別の話。ログインも別（`netlify/functions/taskboard-auth.mjs`）で、この通行証では上の表は読めない。0038 |

## 見られる範囲（行の守り・RLS）

すべての表でオン。書き込みはサーバーだけ。ログインした人の鍵（JWT）の `pid` と `app_role` で決まる。

| | 自分の記録 | 子どもの記録 | シンクとの会話 | お金 | 全員の記録 |
|---|---|---|---|---|---|
| 生徒 | 見られる | － | 自分の分 | 見られない | 見られない |
| 保護者 | － | 見られる | 見られない | 子どもの分 | 見られない |
| 先生 | － | － | 全員 | 全員 | 見られる |

先生かどうかは鍵の中の名乗りだけでなく staff の表でも確かめる（生徒が先生を名乗っても何も見えない）。

## 自習室（Zoom）の自動の動き（0004）

- Zoom の知らせ → `netlify/functions/zoom-webhook.mjs` → `zoom_joined` / `zoom_left` / `zoom_started` / `zoom_ended`
- 1時間ごとの見回り → `netlify/functions/studyroom-hourly.mjs`（中身は `netlify/lib/studyroom.mjs`）
  - 会議が終わって30分たったら、Zoom のレポートで出入りを確定（`zoom_finalize`）
  - 最終日が過ぎた会議を片づけ、期限の7日前に次の会議を作る
  - 在籍の生徒と登録をそろえる（入塾 → 登録してリンクを保存、退塾 → 外す）
- 生徒のリンクは `my_study_room()` で読む（本人だけ）
- スイッチ：`settings` の `zoom.enabled`。切り替えの日まで `false`（何もしない）

## タスクボード（0038）の運用

社内のタスク管理（`/app/tasks/`）。塾生ポータルとは別の話で、ログインも通行証も別。

- 場所が2つに分かれている（画面を直す人に、塾生ポータルの通行証や合言葉が届かないようにするため）
  - 入口（ログインだけ）：このリポジトリの `app/tasks/index.html`。LINE でログイン → `taskboard-auth` → タスクボード専用の通行証を、画面のアドレスへ渡す
  - 画面：別のリポジトリ `thinking-online/taskboard`（非公開）→ Netlify の `thinking-taskboard`（`thinking-taskboard.netlify.app`）。このサイトには環境変数（合言葉）を入れない
  - 画面のアドレスを変える時は、`app/tasks/index.html` の BOARD と、`slack-notify.mjs` の BOARD_ORIGIN と、画面側の check.js を一緒に直す
  - 画面のリポジトリに人を招く時は、組織のメンバーにせず、そのリポジトリだけの外部協力者（Outside collaborator）にする

- 入れる人：`tb_people` にいて、LINE が結びついている人だけ。塾の「スタッフ」の登録は関係ない
- はじめての人：招待リンク（`/app/tasks/?invite=合言葉`）を LINE で開くと、その LINE が結びつく。1人1本・1回だけ
  - リンクの一覧： `select name, 'https://thinking-online.com/app/tasks/?invite=' || invite from tb_people where line_user_id is null order by sort;`
  - 作り直す（機種変更・間違えて別の LINE で開いた時）： `update tb_people set line_user_id = null, invite = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where id = 'kanna';`
- 外す：その人の `line_user_id` を null にする（すぐ入れなくなる。タスクと記録は残る）
- 足す：`tb_people` に1行足す（id・name・sort。Slack にいる人は slack_id も）。ページの色は、画面のリポジトリ（taskboard）の `index.html` の COLORS
- 毎日のルーティン（0047）：`tb_routines`（だれの・やること・やる曜日・目安の時間）と `tb_routine_checks`（その日に「やった」印）。やらなかった日は何も残らない
- ルーティンのリンクと並び順（0049）：`tb_routines.link`（作業する場所。http(s) で始まる物だけ）と `ord`（つかんで並べた順。`taskboard_routine_order` が本人か管理者の時だけ書く）
  - 本人は自分の分だけ見られて、印を付けられるのも本人だけ。`tb_people.admin` が true の人（塾長）は、全員の分を見られて、登録・直すこともできる
  - 管理者を変える： `update tb_people set admin = true where id = 'rui';`
- Slack：Netlify の環境変数 `SLACK_WEBHOOK_URL`（投稿専用・1チャンネル）。変えた後は公開し直す。URL はリポジトリに書かない
