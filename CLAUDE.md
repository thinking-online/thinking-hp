# Claude へ

AIへの指示の正は `AGENTS.md`（どのAIでも同じ前提で作業できるように、2026/12/16 にそちらへ移した）。**まず下の `AGENTS.md` を読み、そのとおりに進める。** 決まりを足す・変える時も `AGENTS.md` を直す（ここに同じ文を書かない）。

@AGENTS.md

## Claude だけの話

- 画面を作る・直す時のスキル `thinking-ui` は、`docs/UI_TEBIKI.md` を読ませるだけのもの。手順の正は `docs/UI_TEBIKI.md`。
- `.claude/settings.json` の許可（main への push など）は、`AGENTS.md` の「2. 進め方」の歯止めの範囲で使う。設定で許されていても、`AGENTS.md` で「聞く」としている物は聞く。
- モデルの目安（`docs/SYSTEM_MAP.md` の 6.）：仕組みを決める・こだわった画面・ログイン・お金・データを消す所は Opus、手順が決まった作業と予定のタスクは Sonnet、ちょっと調べるだけは Haiku。
- Claude in Chrome（ブラウザの中の Claude）に渡す指示書は、`docs/` や `tettei-kaisetsu/tools/briefs/` に置く（例：`docs/LSTEP_YOYAKU_CHOSA_CHROME.md`）。
