#!/bin/bash
# 使い方: bash tools/testpart_any.sh <年度フォルダ（絶対パス）> N  → <年度フォルダ>/work/test_N/ に1大問だけの試し刷り（PDF・ページ画像・検査結果）。中身は <年度フォルダ>/content/parts/partN.py
set -e
D=$1; N=$2; T=$D/work/test_$N; rm -rf "$T"; mkdir -p "$T/data"
cat > "$T/data/test-part$N.py" <<PY
import sys
sys.path.insert(0, "$D/content/parts")
import importlib
PART = importlib.import_module("part$N").PART
BOOK = {"id": "test-part$N", "univ": "テスト大学", "faculty": "テスト", "year": 2026, "subject": "英語",
  "cover_color": "#1d3a6f", "cover_sub": "", "footer_note": "",
  "howto": ["テスト"], "overview": {"lead": "テスト", "exam_line": "テスト", "structure_head": ["大問"], "structure_cls": [""],
  "structure": [["$N"]], "time_plan": [], "diff_points": [], "notes": []},
  "parts": [PART],
  "summary": {"lead": "テスト", "total_points": "—", "answer_notes": [], "review_lead": "テスト",
   "miss_types": [{"key": k, "name": k, "lack": k, "action": k} for k in "ABCDEFGH"], "closing": []},
  "sources": [], "copyright": ["テスト"]}
PY
cd "$(dirname "$0")/.."
python3 build.py test-part$N --content-dir "$T" --out "$T/test.pdf" --png "$T/png" 2>&1 | tail -40
