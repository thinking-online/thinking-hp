# 年度記事（note）の道具（v2・中身・ID なし）

形と決まりは `../briefs/NOTE_TEMPLATE.md`（v2。私立の版と国公立の版）、確かめ方は `../briefs/NOTE_REVIEW_BRIEF.md`、note に入れるのは `../briefs/NOTE_PUBLISH_CHROME.md`。
作業フォルダ（scratchpad）で動かす。設定ファイル・出力には Drive のリンクが入るので、リポジトリに入れない。

| 道具 | 何をする |
|---|---|
| `mknote.py` | 解説データ（BOOK：data の .py と parts フォルダ）と記事の設定（article.json）から、無料部分 `free.html`・有料部分 `paid.html`（Google ドキュメントに上げる版。黄色い行＝note で作る目印、画像の次の行＝キャプション）、画像の中身 `cards.json`、検査 `check.txt`（無料部分の字数・ハッシュタグの数・禁止の言葉）を作る。問数・答え・目安時間・採点の要素はデータから入れる |
| `mknote.py` の国公立の版（2026-12-23 に足した所） | 採点基準（rubric）の無い設問＝選択は、大問ごとに続く分を1つの囲みにまとめ、短い選択肢の語句も出す。「問1」「(1)」の番号をそのまま見せる。失点の型に、その年度で当てはまる設問（データの miss_types）を付ける。冒頭の「よくある質問◯個」と実際の数を照らす |
| `noteimg.py`（kind `stack`＝年度ごとの積み上げの帯。まとめ記事用） | `cards.json` の画像を、決まった見た目（名札・透かし・丸ゴシック・2倍）で PNG にする。短い言葉の途中改行・はみ出しを数え、0件でなければ止まる |
| `mksample.py` | 本の PDF から、サンプルPDF（6〜10ページ。各ページの下に「サンプル（全◯ページ中…）」）を作る。リンクは作らない。となりの設問の採点チェックが同じページに写る時は `--mask 22:0.064:0.364`（ページ:上からの割合）で消す。白い所の文は4つめに書くと変えられる（空なら文なし） |

## 使い方

```
python3 mknote.py <data.py> <parts> article.json out/
python3 noteimg.py out/cards.json out/img --font-dir <M PLUS Rounded 1c の ttf があるフォルダ>
```

- Python の playwright が要る（`pip install playwright`。ブラウザは入っている物を使う。場所が違う時は環境変数 CHROMIUM_PATH）。
- フォント：M PLUS Rounded 1c の Medium・Bold・ExtraBold（Google Fonts。OFL）。リポジトリには入れない。Drive の「99_作業用バックアップ」に同じ名前の ttf 3つと OFL.txt がある（無い環境では、名前で探してそれを使う）。
- `summary` は文の並び（リスト）にもできる（1段落250字まで）。`answers_group: true` で、国公立の解答例の一覧が、選択・正誤の設問は組（Question 1 など）ごとに1行、採点基準のある設問は1問ずつの囲みになる。
- まとめる時（`answers_group`・`answers_compact`）は、設問の種類（type）の名前に数を入れない。例えば「空所補充（6つ）」の問1 と問2・問3 をまとめると、「（6つ）」が全部に付いて見える。データ側（原稿用の写し）で数を外す。
- 「答案例を段階で」に英語の答案の訳を付ける時は、訳と採点の説明を別の行にする。画像（`grades` の `why`）は `"訳：…\n採点：…"`、本文（`quotes`）は `"部分点（3点）：英文\n訳：…\n採点：…"` と、JSON の改行（`\n`）で区切る。つながっていると check.txt に「見る」が出る。訳の無い答案は今までどおり。
- 冊子（試験）が学部で2つある大学（例：教育学部の冊子と、経法・医の冊子）は `part_labels: true`：大問の名前がデータの `label`（「経法・医 大問1」）になり、選択・空所は大問ごとに1行にまとまる。目安時間の図は `f07_bars`（`[[冊子の名前, [分, …], [短い名前, …]], …]`）と `f07_caption`。
- 3題から1題を選ぶ英作文のように、データの問数と本番の設問数が違う年度は、`n_questions` にデータの数、`n_label` に「全28問」を書く。
- 部品（part1.py など）の名前は年度で同じ。何年度分かを続けて調べる時は、年度ごとに別の python で読み込む（同じ python だと前の年度の中身が返る）。
- `paid` に足せる物：`diff_quote`（「直し方：」を囲みにする）・`diff_card`（P03 の文を短く書く）・`review_order`（この年度の復習の順番）・`miss_examples`（失点の型ごとの設問の例）。
- Drive に画像・PDF を上げる時は、Google の形式への変換を必ず止める（`disableConversionToGoogleType`。止めないと文書に変わる。2026-12-23）。原稿の html だけは変換する。
- 書き出したら、画像は必ず目で見る（とくに解答一覧・目安時間の図）。
- F08〜F10（書いた人・合格者の声・手書きの感想）は全記事で共通の画像。公開中の年度記事の画像フォルダから写す（作らない）。
- 解説PDFのページの画像は、`pdftotext` で設問のページを探し、`pdftoppm -r 220` で書き出して、必要な所を切り取る（PIL）。cards.json の `shot` に画像の場所を書く。

## article.json の中身（書く係が書く）

| キー | 中身 |
|---|---|
| kind | `shiritsu`（マーク中心）か `kokkouritsu`（記述中心） |
| univ・faculty・year・n_questions | 大学・学部か日程・年度・問数（データの問数と違うと止まる） |
| title・hashtags | NOTE_TEMPLATE の形。ハッシュタグは8〜10個・大事な順 |
| pdf_folder_url・sample_url | K列・R列のリンク（空なら原稿に仮置きの目印が入る） |
| answers_skip | 無料の解答一覧に出さない大問の名前の並び（書き取りの練習文など、先に見せない方がよい物。空なら全部出す） |
| sample_omit | サンプルPDFで白くした所の名前（例：「差がつく所」の表）。書くと「（…は省いています）」がサンプルの案内に付く |
| matome_label・matome_ref・magazine_ref・magazine_text | まとめ記事の題とカードの URL（公開前は「［URL：まとめ記事タブ ◯◯ の M列］」）、マガジン（あれば） |
| summary | 本文の最初の段落（答えを先に。名前の紐づけの1文は道具が足す） |
| free_items・paid_items・f01_free・f01_paid・paid_toc | 冒頭の囲み・F01・F11 の項目 |
| box_paid | 冒頭の囲みの「有料部分でわかること」を短く書く時（無ければ paid_items と同じ） |
| n_label | 資料がなくて扱わない大問がある年度だけ（例「大問VII以外の45問」）。見出し・画像の「全◯問」の代わりに出る |
| ans_heading | 解答一覧の見出しだけ `n_label` と違う書き方にしたい時（答えは全問載せるが、英文が非公開で解説しない設問がある年度。例「全37問」） |
| who_for | だれ向けかの1段落 |
| showcase | 1問まるごと：lead・F02 の中身（f02_card）・手順（steps：[段の名前, 中身]）・sections（h・p・ul・img）・解説PDFの見本の画像（pdf_images・extra_cards） |
| kijutsu | 私立の記事で、答えが文の設問（例 `I-(a)`）。解答一覧では「記述（解答例は有料部分の解説PDF）」になる |
| answers_compact（任意・国公立） | true にすると、解答例の一覧で、続く選択の小問（問1(1)(2)…・問4①②…）を1行にまとめる（「(1)」だけの空所が続く大問は10個ずつ）。`answers_group` とは一緒に使わない |
| f07_rename（任意） | 目安時間の図の名前の置きかえ（例 `["問題", "大問"]`。`f07_desc` のキーは置きかえた後の名前） |
| ans_over | 解答一覧で、記号・語がうまく取れない設問だけ、出す文字を指定する（例 `{"III-4": "march"}`） |
| showcase の h2・steps_ul、paid の miss_lead（任意） | 1問まるごとの見出し（設問と「解答例・採点基準」を入れる）・手順の要点の箇条書き（画像 F03 と同じ中身を文字でも）・失点の型の前置き |
| answers_lead・check_para・basic_data | 解答一覧の説明・正解の確かめ方・基本データ（数字ごとに出どころ） |
| f07_desc・f07_short | 目安時間の図の説明と、帯の中の短い名前（time_plan の順） |
| parts_text・time_note | 大問ごとの見出しと1〜2文 |
| faq・faq_other・series_extra | よくある質問（シリーズの Q は道具が最後に足す） |
| post_replace | [[正規表現, 置きかえ], …]。書き出した原稿と画像の中身に、最後にかける置きかえ（例：「英語」を「英語（Reading）」に） |
| faq_cards | {質問の文: [note の番号か URL（未定は空）, 場所の名前]}。その質問の答えの下に、ほかの記事のカードを1つ置く（例：別の時限の科目の記事） |
| paid.rubric_over | 採点の要素の一覧で、本の中の「下の表」などを指す言葉を記事用に書き直す（例 `{"II-3-1": "① …（5点）"}`。設問の何番目の要素か） |
| paid.p03_items | P03（差がつく設問の一覧）の行を短く書く時だけ（無ければ大問の見出しと設問から作る） |
| last_line | 有料ラインの直前の1行 |
| matome_text | まとめ記事のカードの前の1文（日程が単位の国公立は「◯◯大学 前期 英語のまとめ記事…」。無ければ「学部のまとめ記事…」） |
| answer_mark・answer_mark_note | 解答例の一覧で答えに付ける印と、その説明（手元に無い資料で決まる設問など。例 `{"I/Question 1(D)": "※"}`） |
| basic_groups | 基本データの下の短い箇条書き（学部・学類ごとの英語の配点など。`[{h, items}]`、1項目40字まで） |
| time_unit | `%` にすると、目安時間の図を「試験時間全体を100とした割合」で出す（試験時間が確かめられていない年度） |
| paid | 有料部分：pdf_lead・howto（P01）・points30・parts（大問ごとの lead と diffs）・rubric_list（国公立は true：採点の要素の一覧をデータから出す）・check |

見本：中央大学 法学部 2026（私立）と奈良女子大学 前期 2026（国公立）の article.json は、DB「徹底解説」タブのその行の Q列に置き場所を書いてある（Drive の作業フォルダ）。

## retro_v2.py（公開中の記事を v2 に作り直す）

NOTE_TEMPLATE.md「さかのぼりの直し」の道具。

```
python3 retro_v2.py 無料部分.html 有料部分.html patch.json 出力フォルダ      # 年度記事
python3 retro_v2.py --matome まとめ記事.html patch.json 出力フォルダ         # まとめ記事
```

入力の html は DB の文書の HTML 書き出し。出力は新しい原稿（free.html・paid.html／matome.html）、直す所の一覧（changes.md）、検査（check.txt）。patch.json に書く物は retro_v2.py の頭の説明を見る。F07a は cards.json（kind: textbox）を作って noteimg.py で。

## notediff.py（公開中の記事を「変わった所だけ」直す変更票）

NOTE_DIFF_UPDATE.md の道具。note に今入っている版（note反映版）と直した後の原稿を比べ、変わった所だけを並べた変更票（票.md）と、Chrome のコードが読む ops.json を出す。変わった物が全体の25%以下・まとまりが15か所以下なら「差分で直す」、それより多ければ「まるごと入れかえる（8.3b）」と判定する。

```
python3 notediff.py note反映版_無料.html 今の無料.html 出力フォルダ note反映版_有料.html 今の有料.html
```

## 任意のキー（2026-12-24 追加）
- `f06_cap`：解答一覧のキャプション（全問マークの年度など、「記述」の説明がいらない時）。`p04_sub`：失点の型の画像の副題。
- noteimg の `timebars`（年度ごとの帯を縦に並べる）・`cover`（仮の見出し画像 1280×670）・steps の `nonum`・table の `mid`（文字を上下の真ん中に）。まとめ記事は `../matome/matodoc.py` が使う。
- 原稿を Drive に文字で入れる時は、`<p style=…>` の目印を `<i>`＋`<style>i{background:#fff2a8;font-style:normal}</style>` にし、`</p>` を省いても同じ見た目になる（文字数が減る）。
- `q_label`：「設問」と書くと、番号だけの設問を「大問1 設問3」と呼び、①②…の空所は1行にまとまる（`answers_group` と一緒に）。`part_answers`：解説を作れない大問（放送文が手元に無いリスニングなど）の、大学公表の答えだけを一覧に出す（`{"4": "大問4（選択）：1 b ／ …"}`）。
- 問題が手元に無く、設問が0問の大問（データの `omitted`）は、解答一覧で「掲載なし（扱わない）」と出る（空の囲みにしない。2026-12-24）。
- `f07_sub`：目安時間の図（timebars）の副題（冊子ごとに試験時間が違う大学。無ければ「合計90分」の文）。
- noteimg：行末に1〜2字だけ残さない（text-wrap: pretty）・行の頭に「ー」を置かない（line-break: strict）を入れた（2026-12-24）。
- mksample：下の「サンプル（…）」の表示が消えるページが出ることがあった（元のページに重ねていたため）。写してから重ねる形に直し、表示が無いページがあれば止まるようにした（2026-12-24）。それより前に作ったサンプルPDFは、全ページに表示があるか確かめる。
- mksample：目次のリンクの飛び先が本編のページを指していて、開いても見えない本編のページ（有料の解説）がサンプルPDFの中に残っていた。リンクを消してから作り、隠れたページが1枚でもあれば止まる形に直した（2026-12-24）。それより前の版で作ったサンプルPDFは使わず、作り直す。
- `time_values`：目安時間のデータが「約4割」「残り」のように書いてある年度に、図に使う数を time_plan の順に書く（例 `[40, 40, 15, 5]`。`time_unit: "%"` と一緒に）。
