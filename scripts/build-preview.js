#!/usr/bin/env node
/*
 * 塾生ポータルまわりの「見本ページ」を作る。
 *   元ファイル: preview/<鍵>/_src/*.html （Claude の Artifact と同じ中身。<head>なしの断片）
 *   出力:       preview/<鍵>/<名前>/index.html と preview/<鍵>/index.html（目次）
 * 使い方: node scripts/build-preview.js
 * デモを直したら _src を更新して、これを実行してから commit する。
 */
const fs = require('fs');
const path = require('path');

const KEY = 'frgm5syfp9';
const ROOT = path.join(__dirname, '..', 'preview', KEY);
const SRC = path.join(ROOT, '_src');

// 目次に並べる順番と説明（ファイルが無いものは飛ばす）
const PAGES = [
  ['portal', '塾生ポータル', '生徒がLINEから開く画面。今日のやること、聞く、自習室、記録、継続の記録。', 'スマホで見る'],
  ['parent', '保護者ページ', '週間・月間のレポート、いまの様子、これまでの記録。', 'スマホで見る'],
  ['join', '入塾の手続き', '王様LINEの申込リンクから、申込・支払い・在籍まで。', 'スマホでもパソコンでも'],
  ['menu', 'LINEのメニュー', '塾生LINEの下に出るメニューと、自動の返信のルール。', 'スマホでもパソコンでも'],
  ['admin', '管理画面', '先生用。今日やること、生徒、お金、アラート、連絡。', 'パソコン向け'],
  ['system', '仕組み図', '誰が何を押すと、裏で何が動くか。', 'パソコン向け'],
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function stamp() {
  const d = new Date(Date.now() + 9 * 3600 * 1000); // 日本時間
  const p = n => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日 ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
}

// Artifact の公開時に付く外枠と同じものを付ける
function wrap(body, title) {
  return '<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
    '<meta name="robots" content="noindex,nofollow">\n' +
    '<title>' + esc(title) + '（見本）</title>\n' +
    '<style>html{-webkit-text-size-adjust:100%}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n' +
    '</head>\n<body>\n' + body.replace(/<title>[\s\S]*?<\/title>\s*/i, '') + '\n</body>\n</html>\n';
}

const built = [];
for (const [name, label, desc, where] of PAGES) {
  const f = path.join(SRC, name + '.html');
  if (!fs.existsSync(f)) continue;
  const src = fs.readFileSync(f, 'utf8');
  const out = path.join(ROOT, name);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), wrap(src, label));
  built.push({ name, label, desc, where, kb: Math.round(Buffer.byteLength(src) / 1024) });
}

const now = stamp();
const index = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>THINKING 見本ページ</title>
<style>
:root{--bg:#eef1f5;--surface:#fff;--ink:#111a2b;--ink2:#3d4a5c;--muted:#5d6979;--line:#d5dbe3;--accent:#2d5bd2;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#0b1018;--surface:#151d2a;--ink:#e8edf5;--ink2:#c2ccda;--muted:#8d99ab;--line:#2c3749;--accent:#7ea0f0}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Hiragino Sans","Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif;font-size:15px;line-height:1.7;padding:28px max(16px,env(safe-area-inset-right,0px)) 48px max(16px,env(safe-area-inset-left,0px))}
.wrap{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
h1{font-size:24px;line-height:1.4;margin:0}
p{margin:0}
.lead{color:var(--ink2);font-size:14px}
.list{display:flex;flex-direction:column;gap:10px}
.list a{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;align-items:center;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 16px;color:var(--ink);text-decoration:none}
.list a:hover{border-color:var(--accent)}
.list b{font-size:16px}
.list small{grid-column:1;color:var(--ink2);font-size:13px}
.list em{grid-column:2;grid-row:1/3;font-style:normal;font-size:12px;color:var(--muted);white-space:nowrap}
@media (max-width:480px){.list a{grid-template-columns:minmax(0,1fr)}.list em{grid-column:1;grid-row:auto}}
.note{background:var(--surface);border-radius:14px;padding:14px 16px;font-size:13.5px;color:var(--ink2);display:flex;flex-direction:column;gap:6px}
.note b{color:var(--ink)}
.upd{font-size:12.5px;color:var(--muted)}
</style>
</head>
<body>
<div class="wrap">
  <h1>THINKING 見本ページ</h1>
  <p class="lead">塾生ポータルまわりの、いちばん新しい見本です。画面を直すたびに、ここも自動で新しくなります。名前や数字はすべて見本で、ボタンを押しても実際には何も送られません。</p>
  <p class="upd">最終更新 ${now}</p>
  <div class="list">
${built.map(b => `    <a href="./${b.name}/"><b>${esc(b.label)}</b><small>${esc(b.desc)}</small><em>${esc(b.where)}</em></a>`).join('\n')}
  </div>
  <h2 style="font-size:17px;margin:8px 0 0">共通テスト講座</h2>
  <div class="list">
    <a href="/app/kyotsu/?demo=seminar"><b>セミナー後の画面</b><small>LIVEのあと王様LINEから開く画面。特典・残り1ヶ月の攻略法・申込。</small><em>スマホで見る</em></a>
    <a href="/app/kyotsu/?demo=full"><b>購入後の講座ポータル</b><small>申込・入金のあと生徒が使う画面。講義・大問別 戦略ツール・単語帳・言い換え。</small><em>スマホで見る</em></a>
  </div>
  <div class="note">
    <b>直してほしい所の伝え方</b>
    <p>気になった画面のスクショを撮って、Claude に「ここをこうしたい」と一言そえて送ってください。どのページのどこかが分かれば、言葉はざっくりで大丈夫です。</p>
  </div>
  <div class="note">
    <b>このページについて</b>
    <p>このリンクを知っている人だけが開けます。検索には出ません。AIに聞く・読み上げなど一部の機能は、見本では決まった答えが出ます。</p>
  </div>
</div>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'index.html'), index);
console.log('見本ページを作りました: /preview/' + KEY + '/ （' + built.map(b => b.name).join(', ') + '）');
