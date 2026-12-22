# Stripe の「テスト環境」に、試すための支払いリンクを1つ作る（塾長か Claude in Chrome むけ。2026/12/23）

保護者のお支払いを、**本物のお金を動かさずに**最後まで試すための準備。やるのは Stripe のテスト環境の中だけ。

## 0. いちばん大事：本番の画面で作らない

- Stripe（https://dashboard.stripe.com/）を開き、左上のアカウント名を押して「**サンドボックス**」か「**テスト環境**」に切りかえる（画面の作りによって、右上の「テスト環境」のスイッチのことがある）。
- **切りかわった印**：画面のいちばん上に「サンドボックス」「テスト環境」「テストデータ」のような帯か札が出る。アドレスに `/test/` が入ることも多い。
- **印が見えない時は、何も作らずに止まる。**
- 本番の商品・値段・リンク・Webhook は、見るだけでもさわらない。

## 1. 商品とリンクを作る

1. テスト環境のまま「支払いリンク」→「新規」→「新しい商品を追加」。
2. 名前 `テスト 古典講座`・値段 `4980` 円・「1回限り」。数量は1のまま（変えられない設定）。
3. 「支払い後」のタブ → 「確認ページを表示しない」→ 次を貼る：
   `https://thinking-online.com/app/ippan/?kouza=kobun&paid=1`
4. 「リンクを作成」→ できたリンクをコピー。
5. **見分け方**：テスト環境のリンクは `https://buy.stripe.com/test_` で始まる。**`test_` が無ければ本番のリンク。使わずに、そのことを伝える。**

## 2. 支払いの知らせ（Webhook）がテスト環境にもあるか見る

1. テスト環境のまま「開発者」→「Webhook」。
2. 宛先に `https://thinking-online.com/.netlify/functions/stripe-kyotsu` があれば、イベントに `checkout.session.completed` が入っているかだけを見て、4. へ。
3. 無ければ「宛先を追加」→ イベントは `checkout.session.completed` と `checkout.session.async_payment_succeeded` の2つ → 宛先は上のアドレス → 作る。
4. その宛先の「署名シークレット」（`whsec_` で始まる）を、**塾長が自分で** Netlify（サイト thinking-hp → Project configuration → Environment variables）の `STRIPE_WEBHOOK_SECRET_TEST` に入れる。もうあれば、同じ値かを見る。
   - **`STRIPE_WEBHOOK_SECRET`（`_TEST` が無い方）は本番の物。さわらない。**
   - Claude in Chrome は、シークレットを表示・コピーしない。ここだけ塾長がする。
   - 入れた値は、次に本番へ出した時（12時ごろ・21時ごろ）から効く。

## 3. 伝えること（チャットに。このリポジトリには書かない）

- `https://buy.stripe.com/test_…` のリンク
- 2. の宛先は「もうあった」か「作った」か・`STRIPE_WEBHOOK_SECRET_TEST` を入れたか
- シークレット（`whsec_…`）は、チャットにも書かない

あとは担当がリンクを設定に入れて、`docs/OYA_SHIHARAI_TAMESHI.md` のとおりに試す。
