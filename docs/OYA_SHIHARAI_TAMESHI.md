# 保護者のお支払いの通しを試す（塾長むけ。2026/12/23）

本物のお金を動かさずに、「子どもが送る → 保護者が払う → 子どもの講座がひらく」を最後まで見る手順。

## 先に要る物

1. **本番に出ていること**（Stripe の支払いの後にもどる先が thinking-online.com のため。確認用のページだと、最後のお礼の画面だけ出ない）。
2. **テスト環境の支払いリンクと、テスト環境の知らせ（Webhook）**。作り方は `docs/STRIPE_TEST_LINK.md`。リンクは担当が settings の `kouza_pay.test` に入れる（`live`・`pre`・`cancel` は変えない）。

## 試す

1. 塾長の LINE（確かめる人）で家勉部を開き、古典の申込の画面へ。「テスト環境（本物のお金は動きません）」の札が出ているのを確かめる。**札が「本番の支払い・本物のお金が動きます」の時は、払わない。**
2. 「保護者の方に送る」→「LINEで送る」で、自分の別のスマホ（または家族）に送る。
3. 送った先で開く。LINE のログインなしで、講座・値段・申込番号が出る。
4. 「カードで支払う」→ カード番号 `4242 4242 4242 4242`・期限は先の月・CVC は何でも3けた。
5. 「お支払いできました」が出る（数秒かかることがある）。
6. 塾長のスマホの家勉部で、古典がひらいている。Slack の売上通知に「テスト環境・売上に数えない」「保護者のお支払いページから」と出る。
7. もう一度、送ったリンクを開く →「お支払いは済んでいます」。払うボタンは無い。

8. もう1回払う試し：4. の支払いの画面を、払う前に2つのタブで開いておき、両方で払う → Slack に「2回払いの可能性」（テスト）と出て、講座はそのまま。

## 終わったら（担当がやる）

- 消すのではなく「申込だけ」の状態にもどす。**確かめる人の、テストの支払いの行だけ**を直す（本物の支払いは `test = false` なので当たらない）。

```sql
update kouza_orders o set status = 'applied', yen = null, pay_method = null, test = false, stripe_session = null, stripe_link = null,
  stripe_sub = null, stripe_customer = null, plan = null, paid_at = null, oya_at = null, go_at = null, go_by = null, updated_at = now()
from ippan_members m where m.id = o.member_id and m.tester and o.test and o.status = 'paid' returning o.app_no, o.kouza;
```

- settings の `kouza_pay.test` から、試したリンクを外す（`live`・`pre`・`cancel` はそのまま）。
- Stripe のテスト環境の商品とリンクは、残しておいてよい（本物のお金は動かない）。
