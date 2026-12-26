# 売上通知をスレッドで見せるための設定（塾長むけ。2026/12/23）

売上通知（Slack の「arc_売上通知」）を、**チャンネルには2〜3行・くわしい物はスレッド**にするための設定。1回だけ、5分くらい。
この設定が無い間も、通知は今までどおり届く（くわしい物は、下の灰色の枠に入る）。

**鍵（xoxb- で始まる文字）は、チャット・文書・コミットのどこにも貼らない。入れるのは Netlify だけ。**

## 1. Slack で「投稿する鍵」を作る
1. パソコンで https://api.slack.com/apps を開く →「Create New App」→「From scratch」。名前は「売上通知」、ワークスペースは塾の物を選ぶ。
2. 左の「OAuth & Permissions」→「Bot Token Scopes」→「Add an OAuth Scope」で `chat:write` を足す（月のグラフの画像のために `files:write` も足す）。
3. 同じ画面の上の「Install to Workspace」→「許可する」。出てきた「Bot User OAuth Token」（`xoxb-…`）をコピーする。
4. Slack の「arc_売上通知」で `/invite @売上通知` と送る（入っていないと投稿できない）。
5. チャンネルの名前を押す → いちばん下の「チャンネルID」（`C…`）をコピーする。

## 2. Netlify に入れる
1. Netlify → thinking-hp → Project configuration → Environment variables。
2. `SLACK_SALES_BOT_TOKEN` に鍵（`xoxb-…`）、`SLACK_SALES_CHANNEL` にチャンネルID を入れる。前からある `SLACK_SALES_WEBHOOK_URL` は消さない（鍵がだめな時の逃げ道）。
3. note の通知もつなぐ時は、`NOTE_SALES_KEY` も足す（自分で決めた、英数字32文字くらいの長い合いことば。同じ物を、受験の王様の GAS のスクリプト プロパティにも入れる）。
4. 次に本番に出した時から効く。

## 3. 確かめる
次に売れた時、チャンネルに2〜3行、「1件の返信」の中にくわしい内訳が出れば終わり。

## 塾長の DM に送る鍵（自習室に入れない人の知らせ。2026/12/26）

売上通知とは別の物。1回だけ、塾長がする（3分ほど）。

1. https://api.slack.com/apps を開き、売上通知に使っているアプリを押す。
2. 左の「Incoming Webhooks」→ いちばん下の「Add New Webhook」。
3. 「どこに投稿しますか」で、**自分の名前（自分あての DM）** をえらんで「許可する」。
4. できた URL（`https://hooks.slack.com/services/…`）をコピーする。**チャットやメモにはらない。**
5. Netlify → thinking-hp → Site configuration → Environment variables → 「Add a variable」。名前 `SLACK_TETTA_WEBHOOK_URL`、値に 4 の URL。
6. 次に本番へ出した時から届く（入れただけでは変わらない）。
