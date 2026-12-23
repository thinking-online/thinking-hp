# まとめ記事の道具（中身・ID なし）

手順と採点は `../briefs/MATOME_BRIEF.md`、note に入れる指示書は `../briefs/NOTE_MATOME_CHROME.md`。
作業フォルダ（free_doc.html と img/ がある所）にコピーして、その中で動かす。

| 道具 | 何をする |
|---|---|
| `shot2.js` | img/ の画像（HTML から書き出す前の形）で、短い言葉の途中改行・はみ出し・重なり・箱の余白8px未満・列のずれを数える。0件にしてから確認（FINAL_CHECK）に回す |
| `check_doc.py` | free_doc.html の、文字だけが続く区間の字数・コードブロックの1行の長さ（半角32字以内）・年度の記事へのリンクの数・禁止の言葉・FAQ の数・字数を調べる |
| `finalize.py` | 本文の【画像: …】の順に M 番号をふり直す |
| `matodoc.py` | 型v2 の原稿（黄色い目印入り）と画像の中身 cards.json を、部品（p・quote・code・img・faq）から作る。文字だけの区間・コードの幅・禁止の言葉・字数も調べる。画像は `../note/noteimg.py` |
| `make_note_doc.py` | Google ドキュメントに上げる版（黄色い目印入り）を作る。引用・コードは HTML のままだと、ドキュメントにした時に消えるため |

画像の作り方（見た目・名札・透かし）は、年度別の記事 v5 の作り方に合わせる。
