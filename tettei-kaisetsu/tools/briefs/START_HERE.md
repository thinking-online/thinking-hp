# はじめに読む地図（徹底解説シリーズ・note・過去問ポータル）

Claude Code の新しいセッションでも、新しいスタッフでも、**この文書 → 仕事に合う手順書** の順に読めば、同じ考え方・同じ決まりで作業できるようにするための地図。
ここには決まりそのものは書かない（正は各手順書。KEEP_CONSISTENT.md の「正は1か所」）。

## 1. 何を作っているか

THINKING（学部別・逆算個別戦略塾。運営：受験の王様）の「THINKING 学部別徹底解説シリーズ」。大学・学部・年度ごとの英語の過去問を全問解説した PDF を、note で売る。

売り方は3段（くわしくは NAYAMI_BRIEF.md の 0）：

```
悩み記事（無料・入口）→ 学部のまとめ記事（無料・案内）→ 年度別の徹底解説（有料）
                                                └→ 公式LINE（塾の相談）
```

- 悩み記事は、**売れた実績のある年度記事を深掘りする所から先に作る**（売れる記事をもっと売る。NAYAMI_BRIEF.md の 1-0）。

## 2. いつも守ること（どの仕事でも）

- 返事・文書は日本語で。リポジトリは公開なので、ID・URL・PDF・有料記事の文・合言葉は書かない（CLAUDE.md）。
- 情報は「正」の1か所だけを直し、写している所は連動表で同じ日に直す（KEEP_CONSISTENT.md）。
- 推測の数字を書かない。大学の数字（要項）と THINKING の目安・推定を書き分ける。
- 解説は答えありきにしない。「解いた」と書かない（WRITER_BRIEF.md・QA_BRIEF.md の 9）。
- ファイルは消さない（古い物は「旧_」を付けて 99_作業用バックアップへ）。
- note の「公開」「更新する」、main への反映、外に出る操作は、塾長が決める。
- 何かが進んだら、その日のうちに DB の行（状態・メモ）を直す（CLAUDE.md）。
- 使用量（トークン）をむだにしない。読む量を減らし、数える仕事はスクリプトに、子チャットは1本ずつ。仕事の終わりに「もっといいやり方」を1つ考えて残す（EFFICIENCY_BRIEF.md）。

## 3. データの置き場（【過去問ポータル】DB のタブ）

| タブ | 中身 | 主に使う手順書 |
|---|---|---|
| 作るリスト（国公立も） | どの大学・学部・方式を何年分作るか | INTAKE_BRIEF.md |
| 受け取り箱の記録 | 届いた問題・解答の PDF | INTAKE_BRIEF.md |
| 徹底解説 | 1年度1行：状態・解説PDF・note 原稿・URL・メモ（唯一の最新情報） | INTAKE_BRIEF.md ほか全部 |
| 答えの確認・赤本チェック | 正解の照合 | ANSWER_POLICY.md・INTAKE_BRIEF.md |
| 入試の基本情報 | 試験日・試験時間・配点（要項）＝入試の数字の正 | YOUKOU_BRIEF.md・KIHON_SYNC_BRIEF.md |
| まとめ記事 | 1学部1行 | MATOME_BRIEF.md |
| 悩み記事 | 1記事1行 | NAYAMI_BRIEF.md |
| 売上・売上まとめ | note の売れた件数（自動） | 手で書かない |
| スタッフの作業 | 入れ直してほしい物（保留の行）・大学ごとの進み具合・区分ごと年度ごとの状態（色は5色：赤＝集める、黄＝保留、青＝制作中〔1_〜3_〕、紫＝完成〔4_〕、緑＝販売中。試験なしは灰色。全部数式。2026-12-22 から） | 手で書かない。直すのは作るリスト・徹底解説タブ |
| 解答の確認待ち | 解答なしで先に作った本の一覧（徹底解説タブの X列が「【解答未照合】」で始まる行。全部数式。2026-12-25 から） | 手で書かない。直すのは徹底解説タブの X列（ANSWER_POLICY.md の3） |
| 設定 | 紹介動画・対談動画の URL と説明文 | NOTE_PUBLISH_CHROME.md |

## 4. 仕事ごとに読む手順書

| やりたいこと | 読む順 |
|---|---|
| 届いた問題・解答をシートに入れる（過去問シートを埋める） | INTAKE_BRIEF.md → ANSWER_POLICY.md |
| 入試要項を集めて数字を確定する | YOUKOU_BRIEF.md（Chrome に頼む時は YOUKOU_CHROME.md をそのまま貼る） |
| 確定した数字を公開中の記事にそろえる | KIHON_SYNC_BRIEF.md → NOTE_UPDATE_CHROME.md |
| 年度の解説 PDF を作る | WRITER_BRIEF.md（明治は WRITER_BRIEF_MEIJI.md も。記述が中心の本〔国公立など〕は WRITER_BRIEF_KIJUTSU.md も）→ SOLVER_BRIEF.md → QA_BRIEF.md → DELIVERY_POLICY.md |
| 年度の note 記事を作る（私立・国公立とも。v2） | NOTE_TEMPLATE.md（国公立は「国公立（記述中心）の版」も）→ 道具 tools/note/ → NOTE_REVIEW_BRIEF.md → NOTE_PUBLISH_CHROME.md |
| note 原稿を子チャットに頼む（共通の進め方） | NOTE_CHILD_BRIEF.md |
| 学部のまとめ記事を作る | MATOME_BRIEF.md → NOTE_MATOME_CHROME.md |
| 悩み記事を作る | NAYAMI_BRIEF.md（→ NOTE_TEMPLATE.md・MATOME_BRIEF.md の該当の所） |
| 公開中の記事を直す（Chrome） | まず NOTE_DIFF_UPDATE.md（直す前に note反映版を残す・道具 notediff.py の変更票で「差分」か「まるごと」かを決める）→ 差分なら NOTE_CHROME_SCRIPTS.md の「差分で直す」、まるごとなら NOTE_UPDATE_CHROME.md の 8.3b |
| 決まり・道具を新しく作る、数字・状態を変える | KEEP_CONSISTENT.md（先に） |
| 子チャットを動かす・大きい仕事を始める・やり方を良くする | EFFICIENCY_BRIEF.md（先に） |
| 本を作る子チャットに頼む（共通の進め方） | CHILD_BRIEF.md |

（`Chrome` が付く手順書は、Claude in Chrome に貼って使う指示書。Claude Code はそれを作って渡す。）

## 5. 複数人で同時に進める時

- **1行を2人で触らない**：作業を始める前に、その行の担当（悩み記事タブは J列、ほかのタブはメモの末尾に「◯◯が作業中（日付）」）を書く。終わったら状態を進める。
- **状態の列を見れば、次にやることが分かる** ようにする（途中で止めたら、どこまでやったかをメモに1行）。
- **書く係と確かめる係を分ける**：同じセッションで書いて同じセッションで合格にしない。確かめる係は原稿と根拠だけを見る。
- **同じ種類の作業はまとめて**：Chrome への依頼は、1本ずつでなく一覧にして1回で（KEEP_CONSISTENT.md の 5）。
- 迷った所は推測で進めず、メモに書いて塾長に聞く。

## 6. Claude Code への頼み方（例）

- 「START_HERE.md を読んでから、INTAKE_BRIEF.md の手順で、受け取り箱の新しい分を徹底解説タブに入れて」
- 「START_HERE.md と NAYAMI_BRIEF.md を読んで、悩み記事タブの ◯行目を『3 原稿』まで進めて」
- 「START_HERE.md と NAYAMI_BRIEF.md の 8 で、悩み記事タブ ◯行目の原稿を確かめて（書いた人とは別のセッション）」
