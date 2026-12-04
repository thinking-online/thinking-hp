# 共テR 可視化リーディング ポータル — 合言葉ゲート 運用手順

対象：note で販売する「共通テスト英語R 可視化リーディング」ポータル（購入者専用）
仕組み：Netlify Edge Function（portal-gate.js）。合言葉を1回入れると、その端末は180日間そのまま開ける。
このファイルに合言葉や秘密の文字列は書かない（リポジトリの中身は Web に公開されるため）。

## 守っている範囲

- https://thinking-online.com/lesson/kashika/ （note 購入者用の入口）とその配下すべて
  - /lesson/kashika/thinking_kyotsu_…（解説）、/lesson/kashika/pdf/…（PDF）は、
    netlify.toml の rewrite で元の /lesson/ のファイルをそのまま返している（ファイルの複製なし）
  - /lesson/kashika/index.html は購入者用ポータル。lesson/kyotsu-reading.html を直したら、
    リンクを /lesson/kashika/ 配下に向けた形でこのファイルも作り直す

塾生用の https://thinking-online.com/lesson/kyotsu-reading と、解説・PDF の元URLは合言葉なし（今までどおり）。
動画（UTAGE）はサイトの外なので、このゲートの対象外。

## 1. 有効化（初回だけ）

1. Netlify → 対象サイト → Site configuration → Environment variables → Add a variable
2. 次の2つを追加する（Scopes：All、Deploy contexts：All）
   - PORTAL_PASSCODES ：合言葉（note 記事に書くもの）
   - PORTAL_SECRET ：32文字以上のランダムな文字列。誰にも渡さない。note にも書かない
3. Deploys → Trigger deploy → Deploy site
4. 下の「動作確認」を行う

環境変数が2つ揃うまで、ゲートは動かない（＝今までどおり公開）。
元に戻したいときは、この2つを削除して再デプロイするだけ。

## 2. 動作確認（有効化のあと・合言葉を変えたあと）

シークレットウィンドウで順に開く。

1. /lesson/kashika/ → 合言葉ページが出る
2. わざと違う合言葉 → 赤いエラーが出る
3. 正しい合言葉 → ポータルが開く
4. 同じウィンドウでポータルから解説ページ1本と問題PDF → 入力なしで開く（URL は /lesson/kashika/… のまま）
5. 別のシークレットウィンドウで、その PDF の URL を直接開く → 合言葉ページが出る（直リンク保護）
6. /lesson/kyotsu-reading（塾生用）→ 合言葉なしで開く（巻き込んでいない）
7. iPhone の note アプリ → 記事のリンク → 合言葉 → ポータル → PDF、まで実機で1回

## 3. 合言葉の差し替え（又貸しが疑われるとき）

1. Netlify の環境変数 PORTAL_PASSCODES を新しい合言葉に書き換える（古いものは消す）
2. Trigger deploy → Deploy site
3. note 記事の有料部分の合言葉を、新しいものに書き換える
4. 動作確認の 1〜3 を行う

これで、古い合言葉で入っていた端末は全部その場で締め出され、画面に
「合言葉が更新されました。note の記事を読み直してください」と出る。
買った人は記事を読み直せば新しい合言葉が見られる。買っていない人は見られない。

2つ並行して使いたいとき（例：古い合言葉を1週間だけ生かす）は、カンマ区切りで
「新しい合言葉,古い合言葉」と書く。期限が来たら古い方を消して再デプロイ。

合言葉の作り方：英数字12文字以上のランダム。l と 1、O と 0 のような紛らわしい文字は避ける。
購入者側の入力は、前後の空白・全角半角・大文字小文字を自動でそろえるので、打ち間違いの問い合わせは少ない。

## 4. 又貸しの見つけ方（任意・推奨）

portal-gate-log.gs をスプレッドシートの Apps Script に貼り、ウェブアプリとして公開して、
その URL を Netlify の環境変数 PORTAL_LOG_URL に、合図の文字列を PORTAL_LOG_TOKEN に入れる（手順はファイル冒頭）。

すると、合言葉が通るたびに「記録」タブに1行、「日別」タブに日ごとの件数が出る。
「日別」の D 列に note の販売数を手で入れておき、
アクティベーション数が販売数の累計を大きく超えて増え続けるなら、合言葉が出回っている → 3. の差し替え。

目安：1人が使う端末は1〜2台（スマホ＋PC）。販売数の2倍を超えたら疑う。

## 5. 購入者からの問い合わせ

- 「開けない」→ 合言葉を note の記事からコピーし直してもらう。それでも駄目なら、別のブラウザ（Safari か Chrome）で開いてもらう
- 「PDF が開かない」→ 一度ポータルを開いて合言葉を入れてから、PDF を開いてもらう（同じ端末・同じブラウザなら入力なしで開く）
- 「急に合言葉を聞かれるようになった」→ 180日が経ったか、合言葉が差し替えられたか。記事を読み直して再入力
- 「動画が見られない」→ ゲートの問題ではない。UTAGE 側の確認

## 6. 塾生・プロジェクト参加者

塾生は今までどおり /lesson/kyotsu-reading を使う。合言葉は不要。案内も不要。

## ファイル

- portal-gate.js ：Edge Function 本体（netlify.toml の [[edge_functions]] で /lesson/* に割り当て）
- portal-gate-log.gs ：アクティベーション記録用の GAS（任意）
- netlify.toml ：/lesson/kyotsu-reading の拡張子なし URL もここで定義
