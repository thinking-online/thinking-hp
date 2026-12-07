# 見本ページの元ファイル

ここにある `*.html` が、塾生ポータルまわりのデモ（Claude の Artifact と同じ中身）の正本です。
公開URL: `https://thinking-online.com/preview/frgm5syfp9/`（リンクを知っている人だけ・noindex）

## デモを直したら必ずやること

1. このフォルダの該当ファイルを直す（Artifact を更新した時も、同じ中身をここに入れる）
2. `node scripts/build-preview.js` を実行（`preview/frgm5syfp9/<名前>/index.html` と目次が作り直される）
3. portal.html を直した時は `node scripts/build-app.js` も実行（本番のポータル `app/index.html` が、見本と同じ見た目で作り直される。データの差しかえ場所は scripts/build-app.js に書いてある）
   そのあと `node scripts/check-app.js` で、本番に見本の名前や数字が出ていないかを確かめる（出ていたら失敗する。見本だけの物は、本番では隠すか、本物のデータがない時の案内に差しかえる）
   work.html を直した時は `node scripts/build-work.js` も実行（本番の依頼ボード `app/work/index.html` が作り直される。見本のデータは自動で外れる）。そのあと同じく `node scripts/check-app.js`
4. 変更をまとめて commit・push。main に入ると Netlify が自動で公開する

| ファイル | 中身 |
|---|---|
| portal.html | 塾生ポータル |
| parent.html | 保護者ページ |
| join.html | 入塾の手続き |
| menu.html | LINEのメニュー |
| admin.html | 管理画面 |
| work.html | 依頼ボード（スタッフ→塾長の依頼と、今日やること） |
| system.html | 仕組み図 |
