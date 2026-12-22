#!/usr/bin/env node
/*
 * 学年別 英単語1000語：元の表（app/ippan/words/src/<冊>.tsv）から、画面が読むファイル（app/ippan/words/<冊>.json）を作り、確かめる。
 *
 *   node scripts/build-words.js            ある冊をぜんぶ作る（無い冊は飛ばす）
 *   node scripts/build-words.js h2 h3      その冊だけ
 *   node scripts/build-words.js --check    作らずに確かめるだけ
 *
 * 元の表は1行1語・タブ区切り：英語 / 品詞 / 意味 / 例文 / 例文の訳。並びの順が語の番号（出したあとは並びを変えない。
 * 印（word_books.marks）が番号で持っているため）。決まりは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語1000語」）。
 * 覚え方の解説（任意）は app/ippan/words/src/<冊>.tips.tsv（1行1語「英語<TAB>解説」。英語が合う行だけ、6つ目に入る）。
 * 確かめること：ちょうど1000語・冊の中と6冊の間で重なりなし・品詞の形・意味の長さ・例文に見出し語が入っているか。
 */
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'app/ippan/words');
const BOOKS = { c1: '中1', c2: '中2', c3: '中3', h1: '高1', h2: '高2', h3: '高3・既卒' };
const POS = ['名', '動', '形', '副', '前', '接', '代', '助', '冠', '間', '数'];
const args = process.argv.slice(2), checkOnly = args.includes('--check');
const want = args.filter(a => BOOKS[a]);

function read(b) {
  const f = path.join(DIR, 'src', b + '.tsv');
  if (!fs.existsSync(f)) return null;
  return fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t').map(x => x.trim()));
}
// 例文の中に見出し語（活用形も）があるか
function hasWord(ex, en) {
  const e = ex.toLowerCase(), w = en.toLowerCase();
  if (e.includes(w)) return true;
  const stems = [w.replace(/e$/, ''), w.replace(/y$/, 'i'), w.replace(/(.)$/, '$1$1'), w.slice(0, Math.max(3, w.length - 2))];
  const irr = { be: /\b(am|is|are|was|were|been|being)\b/, go: /\b(went|gone)\b/, have: /\b(has|had)\b/, do: /\b(does|did|done)\b/ };
  if (irr[w] && irr[w].test(e)) return true;
  return stems.some(s => s.length >= 3 && e.includes(s));
}

const tipKey = en => en === 'May' ? 'May' : en.toLowerCase();   // 5月の May と助動詞の may の解説を混ぜない
const bad = [], warn = [], seen = new Map(), all = {};
for (const b of Object.keys(BOOKS)) {
  const rows = read(b); if (!rows) continue;
  all[b] = rows;
  const mine = !want.length || want.includes(b), bad0 = bad.length, warn0 = warn.length;
  if (rows.length !== 1000) bad.push(b + '：' + rows.length + '語（1000語にする）');
  rows.forEach((r, i) => {
    const at = b + ' ' + (i + 1) + '行目 ' + (r[0] || '');
    if (r.length !== 5 || r.some(x => !x)) { bad.push(at + '：5つの列がそろっていない'); return; }
    const [en, pos, ja, ex, exj] = r;
    if (!/^[A-Za-z][A-Za-z'\-]*$/.test(en)) bad.push(at + '：見出しは英語1語');
    if (!pos.split('・').every(p => POS.includes(p)) || pos.split('・').length > 2) bad.push(at + '：品詞の形 ' + pos);
    if (ja.length > 16) warn.push(at + '：意味が長い（' + ja.length + '字）' + ja);
    if (!/[.?!]["']?$/.test(ex)) bad.push(at + '：例文の終わりに . ? ! がない');
    if (!hasWord(ex, en)) warn.push(at + '：例文に見出し語が見つからない ' + ex);
    if (/[A-Za-z]{3,}/.test(exj)) warn.push(at + '：訳に英語が残っている');
    const k = en === 'May' ? 'May（5月）' : en.toLowerCase();   // 5月の May だけは、助動詞の may と重なってよい（塾長 2026/12/22）
    if (seen.has(k)) bad.push(at + '：' + seen.get(k) + ' と重なっている'); else seen.set(k, b + ' ' + (i + 1) + '行目');
  });
  if (!mine) { bad.length = bad0; warn.length = warn0; }   // 指定した冊だけを調べる（重なりは、前の冊と比べる）
}
for (const b of (want.length ? want : Object.keys(all))) {
  if (!all[b]) { bad.push(b + '：元の表（src/' + b + '.tsv）がない'); continue; }
  if (checkOnly) continue;
  const tf = path.join(DIR, 'src', b + '.tips.tsv'), tips = new Map();
  if (fs.existsSync(tf)) for (const l of fs.readFileSync(tf, 'utf8').split(/\r?\n/)) { const [en, t] = l.split('\t'); if (en && t && t.trim()) tips.set(tipKey(en.trim()), t.trim()); }
  const out = { book: b, name: BOOKS[b], v: 1, words: all[b].map(r => tips.has(tipKey(r[0])) ? r.concat(tips.get(tipKey(r[0]))) : r) };
  if (tips.size) console.log(' ' + b + '：覚え方の解説 ' + out.words.filter(r => r[5]).length + '語');
  fs.writeFileSync(path.join(DIR, b + '.json'), JSON.stringify(out).replace(/\],\[/g, '],\n['));
}
warn.slice(0, 40).forEach(w => console.log(' (注意) ' + w));
if (warn.length > 40) console.log(' (注意) ほか ' + (warn.length - 40) + '件');
if (bad.length) { console.log('英単語：直す所があります'); bad.slice(0, 60).forEach(x => console.log(' - ' + x)); if (bad.length > 60) console.log(' - ほか ' + (bad.length - 60) + '件'); process.exit(1); }
console.log('英単語：OK（' + Object.keys(all).map(b => b + ' ' + all[b].length + '語').join('・') + '）' + (checkOnly ? '' : ' → json を作った'));
