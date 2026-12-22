# 冬休み合宿の紹介動画（横長 16:9・約61秒）

塾長 2026/12/22：参加すると自分がどう変わるか（ベネフィット）で押す。YouTube の比率。

- 絵：`gassyuku.html`（`R(t)` が t 秒の1枚をかく。王様・名物・色は家勉部の画面と同じ部品）
- 音：`oto.py`（曲と効果音を全部計算で作る。128 BPM・1小節1.875秒。場面の始まりは絵の `AT` と同じ小節）
- 作り方：
  0. `node scripts/movie/gamen.mjs 出す所/scr`（家勉部の本物の画面を撮る。見本の人数・市販の本の名前・有料の物は消してある）
  1. `SCR=出す所/scr node scripts/movie/shot.mjs 出す所/f`（1枚ずつ書き出す。`--at 3.2,10` で、その秒だけ見る）
  2. `python3 scripts/movie/oto.py 出す所/oto.wav`
  3. `ffmpeg -framerate 30 -i 出す所/f/%05d.jpg -i 出す所/oto.wav -af "volume=-2.3dB,alimiter=limit=0.8:level=disabled" -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -shortest 出す所/gassyuku.mp4`
- 書いてよいのは本当のことだけ（「2年前は421人超」は前からの告知動画にある数字。いまの参加人数は、見本の数字を使わない）。
- 有料講座のことは入れない（塾長）。
- 流れ：冬休みは15日 → 1日5時間なら75時間の差 → 題 → 本物の画面で：家でもだらけない・何をやるか止まらない・英単語1,000語・県の対決で続く・東西・全部残る → 15日でここまで変わる → 1/7 の朝、差がついているのはどっち？ → これ全部、参加費0円 → 申込
