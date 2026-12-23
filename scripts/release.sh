#!/usr/bin/env bash
# 本番（thinking-online.com）に出す：release ブランチを main に合わせる。
#
#   bash scripts/release.sh
#
# 使うのは2つの時だけ（docs/SYSTEM_MAP.md の「本番への出し方」）：
#   1. 1日2回（12時ごろ・21時ごろ）の予定のタスク
#   2. 急ぎの直し（サイトが出ない・ログインできない）
# Netlify は本番に出すたびに15クレジット。main への push は確認用のページ（無料）にしか出ない。
#
# やること：main に新しいものが無ければ何もしない（0クレジット）。
#           あれば check-ui を流し、通ったら release を main に早送りで合わせる（force はしない）。
set -euo pipefail
cd "$(dirname "$0")/.."

git fetch -q origin main release
M=$(git rev-parse origin/main)
R=$(git rev-parse origin/release)

if [ "$M" = "$R" ]; then
  echo "本番は main と同じです。出すものはありません（0クレジット）。"
  exit 0
fi
if ! git merge-base --is-ancestor "$R" "$M"; then
  echo "止めました：release に main に無い変更があります（release に直接 push された？）。塾長に知らせて、直し方を決めてください。"
  exit 2
fi

echo "本番に出す変更："
git log --oneline "$R..$M"

# 確かめ（main の中身で）
WT=$(mktemp -d)
git worktree add -q --detach "$WT" "$M"
trap 'git worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT
# 4つ（390・320 × 昼・夜）に分けて同時に流す（中身は同じ。2026/12/23）。1つでもだめなら出さない
PIDS=(); for p in 390-light 390-dark 320-light 320-dark; do ( cd "$WT" && ONLY=$p node scripts/check-ui.js > "$WT/.ui-$p.log" 2>&1 ) & PIDS+=($!); done
NG=0; for i in "${PIDS[@]}"; do wait "$i" || NG=1; done
if [ "$NG" = 1 ]; then cat "$WT"/.ui-*.log; echo "止めました：check-ui で直す所が見つかりました。本番には出していません。"; exit 1; fi
tail -n 1 "$WT/.ui-390-light.log"

git push -q origin "$M:refs/heads/release"
echo "出しました：release を ${M:0:8} に合わせました（本番の出し直しが1回、15クレジット）。"
