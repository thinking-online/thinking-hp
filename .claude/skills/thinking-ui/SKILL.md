---
name: thinking-ui
description: THINKING の画面（塾生ポータル・共通テスト講座・一般生ポータル・保護者ページ・管理画面・申込ページなど）を新しく作る、または見た目を直す時に使う。色・部品・言葉づかいの正（docs/DESIGN.md・app/ui/thinking-ui.css・見本帳 /app/ui/）を読み、決まりどおりに作って、自動チェックまで通す手順。
---

# THINKING の画面づくり

## 1. 作る前に読む（毎回）
1. `docs/DESIGN.md`（見た目の決まり。特に 0 と 3）
2. `app/ui/index.html`（見本帳。使える部品と、その書き方の見本）
3. `app/ui/thinking-ui.css`（色の名前と部品）
4. ログイン・人のつなぎ方に関わるなら `docs/SYSTEM_MAP.md`
5. UI Pocket（MCP）で、同じ種類の画面を3〜5個探して見比べる。取るのは置き方・流れ・情報の量だけ。見た目は `t-` の部品で作り、よそのロゴ・絵・文言は写さない。UI Pocket の道具がそのチャットに無い時は、その旨を塾長に一言伝えてから進める。

## 2. 作り方
- 新しい画面は `<link rel="stylesheet" href="/app/ui/thinking-ui.css">` と `<body class="t-body">`、中身は `t-wrap` に入れて `t-` の部品で組む。
- 色は `var(--名前)` だけ。`#xxxxxx`・`rgb()` を書かない。
- 足りない部品は `thinking-ui.css` と見本帳 `app/ui/index.html` に足してから使う（同じコミット）。
- 今ある `/app/`・`/app/kyotsu/` を直す時は、その画面の CSS の書き方に合わせる（色の名前は同じ）。見た目を変えずに部品へ寄せる時は、前後の画面写真を並べて比べる。
- 数字には名前と単位。短い言葉は折らない（`t-nw`）。保護者・購入者・入塾前の人にはていねい語。「＊」を使わない。

## 3. 確かめる（出す前に必ず）
1. `node scripts/check-ui.js 新しい画面.html` … 見本帳の崩れと、色の直書きを調べる。新しい画面は `scripts/check-ui.js` の `SCREENS` に足す。
2. その画面の LOOKS（`scripts/check-app.js` の LOOKS）を 390px と 320px で流す。新しい画面・重ねて開く画面（下から出る画面など）は、確かめる所を check スクリプトに足す。スクロールする画面は looksAll で下まで。
3. 生徒（またはその画面の人）がやる操作を全部やってみる：空っぽ・長い名前・学年ちがい・昼と夜。
4. 画面写真（`SHOTS=フォルダ`）を自分の目で見る。箱の中の文字が真ん中か、変な改行がないか。
5. デモ（`preview/frgm5syfp9/_src/`）がある画面は、元ファイルも直して `node scripts/build-preview.js`。

## 4. 書き残す
- 見た目の決まりを足した・変えた時は `docs/DESIGN.md` の「7. 決めたこと」に日付つきで足す（同じコミット）。
- 仕組みに関わる時は `docs/SYSTEM_MAP.md` も。
