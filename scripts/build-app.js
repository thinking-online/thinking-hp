#!/usr/bin/env node
/*
 * 本番の塾生ポータル（/app/）を、見本（Artifact）からそのまま作る。
 *
 *   元:   preview/frgm5syfp9/_src/portal.html（Claude の Artifact と同じ中身）
 *   出力: app/index.html
 *
 * 見た目と動きは見本のまま。データの所だけを、ログインした生徒の本物のデータに差しかえる。
 * 差しかえる場所は下の PATCHES に全部書いてある（見本が変わって見つからなくなったら、止まって知らせる）。
 * 本物のデータは app/real.js が用意して window.TP に入れる。
 *
 * 使い方: node scripts/build-app.js
 * 見本（_src/portal.html）を直したら、build-preview.js と一緒にこれも実行してから commit する。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'preview', 'frgm5syfp9', '_src', 'portal.html');
const OUT = path.join(ROOT, 'app', 'index.html');

let s = fs.readFileSync(SRC, 'utf8');

function rep(from, to, { count = 1, all = false } = {}) {
  const n = s.split(from).length - 1;
  if (all ? n < 1 : n !== count) throw new Error('見本の中に、差しかえる場所が見つかりません（' + n + '回）：' + String(from).slice(0, 80));
  s = s.split(from).join(to);
}
function repRe(re, to) {
  if (!re.test(s)) throw new Error('見本の中に、差しかえる場所が見つかりません：' + re);
  s = s.replace(re, to);
}

/* ---------- 外枠 ---------- */
// 見本の説明（広い画面で横に出るメモ）は消す
repRe(/<aside class="notes">[\s\S]*?<\/aside>\s*/, '');
// 本物のデータがそろうまで隠す
rep('<div class="stage">', '<div class="stage" id="tpStage" hidden>');
// 見本の本体は、データがそろってから動かす
rep('<script>\n(function(){', '<script>\nwindow.__TP_RUN=function(){');
repRe(/\}\)\(\);\s*<\/script>\s*$/, '};\n</script>\n');

/* ---------- 今週のやること ---------- */
repRe(/const DATES=\[[^\]]*\], DOW=(\[[^\]]*\]), TODAY=\d+;/, 'const DATES=TP.dates, DOW=$1, TODAY=TP.today;');
repRe(/const SUBJ=\[[\s\S]*?\n\];/, 'const SUBJ=TP.subj;');
repRe(/const ABBR=\{[^}]*\};/, 'const ABBR=TP.abbr;');
rep("ma:['数学','var(--s-ma)'],my:", "ma:['数学','var(--s-ma)'],sc:['理科','var(--s-sc)'],my:");
rep('function genreOf(k,raw){', 'function genreOf(k,raw){const g0=TP.genreOf(k,raw);if(g0)return g0;');
// この端末の保存（質問の履歴・相棒の名前など）は、本番では生徒ごとに分ける。
// 見本（/preview）と同じ thinking-online.com の保存場所なので、分けないと見本の中身や、先生の端末で見た別の生徒の分が混ざる
rep("localStorage.getItem('tp.'+k)", "localStorage.getItem('tpa.'+TP.view+'.'+k)");
rep("localStorage.setItem('tp.'+k,", "localStorage.setItem('tpa.'+TP.view+'.'+k,");
rep("let sel=new Set(store.get('sel',DEFAULT_SEL));", 'let sel=new Set(TP.subj.map(s=>s.k));');
rep("let done=new Set(store.get('done',DEFAULT_DONE));", 'let done=new Set(TP.done);');
rep("const save=()=>{store.set('sel',[...sel]);store.set('done',[...done])};", 'const save=()=>TP.save(done);');
rep('const tasksOn=d=>d>5?[]:subs().filter(s=>!s.mine||s.d[d]).map(s=>({key:d+\'-\'+s.k,s,raw:s.d[d]}));', 'const tasksOn=d=>d>5?[]:subs().filter(s=>s.d[d]).map(s=>({key:d+\'-\'+s.k,s,raw:s.d[d]}));');
rep("later=store.get('later_'+DATES[TODAY],[]);", 'later=TP.later.slice();');
rep("store.set('later_'+DATES[TODAY],later);", 'TP.setLater(later);');
// 日曜は残りの日が0日になるので、割り算が壊れないようにする
rep('const daysLeft=6-TODAY;', 'const daysLeft=Math.max(1,6-TODAY);');
rep('remDays=6-TODAY,', 'remDays=Math.max(1,6-TODAY),');
// 小テストの復習（単元の成績から作る分）は、本物の成績が入るまで出さない
rep('function reviewsToday(){return subs()', "function reviewsToday(){if(!TP.on('reviews'))return [];return subs()");

/* ---------- 名前 ---------- */
rep("'、ゆうき';", "(TP.given?'、'+TP.given:'');");

// 見本の生徒の名前（ゆうき）は、ログインした生徒の名前にする。画面の文字は real.js が、スクリプトの中はここで直す
{
  const i = s.indexOf('<script>\nwindow.__TP_RUN');
  s = s.slice(0, i) + s.slice(i).split("'<i class=\"me\">ゆ</i>'").join("'<i class=\"me\">'+esc(TP.given.slice(0,1))+'</i>'").split('ゆうき').join("'+TP.given+'");
}

rep("'+TP.given+' ・ セット3 ・ 1つ終わるごとに□にチェック'", "'+TP.given+' ・ 1つ終わるごとに□にチェック'");

/* ---------- 自習室 ---------- */
rep("let room=store.get('room',{in:false,since:0})", 'let room=TP.room');
rep('const roomMin=()=>(room.last?84:0)+(room.in?Math.floor((Date.now()-room.since)/60000):0);',
  'const roomMin=()=>TP.closedMin+(room.in?Math.floor((Date.now()-room.since)/60000):0);');
rep('const todayMin=room.last?84:roomMin(),wk=WEEK_ROOM', 'const todayMin=roomMin(),wk=WEEK_ROOM');
repRe(/const WEEK_ROOM=\[[^\]]*\];/, 'const WEEK_ROOM=TP.weekRoom;');
repRe(/const ROOM_MIN=\{[^}]*\};/, 'const ROOM_MIN=TP.monthRoom;');
rep('if(room.last)M[10]=84;else if(room.in)M[10]=Math.max(1,roomMin());', 'if(roomMin())M[TP.dom]=Math.max(1,roomMin());');
rep('for(let d=1;d<=28;d++){const v=M[d]', 'for(let i=0;i<TP.firstDow;i++)h+=\'<span class="blank"></span>\';for(let d=1;d<=TP.monthDays;d++){const v=M[d]');
rep("(d===10?' today':'')", "(d===TP.dom?' today':'')");
repRe(/\$\('#roomBtn'\)\.onclick=\(\)=>\{[^\n]*\};\n\$\('#roomLeave'\)\.onclick=\(\)=>\{[^\n]*\};/,
  "$('#roomBtn').onclick=()=>{if(!TP.joinUrl){toast('自習室のリンクは、準備ができたらここから入れます','think');return}TP.openRoom()};TP.onRoom=()=>{room=TP.room;renderRoom();if($(\'#p-more\').classList.contains(\'on\'))renderMore()};");
rep("$('#roomLeave').hidden=!room.in;", "$('#roomLeave').hidden=true;");

// 保護者への連絡（保護者アラート）は、まだ全体に話していないので、本番は alert がオンの時だけ出す
rep('function renderAlert(){', "function renderAlert(){if(!TP.on('alert')){const b=$('#alertBox'),r=$('#alertRec');if(b)b.hidden=true;if(r){r.hidden=true;if(r.previousElementSibling)r.previousElementSibling.hidden=true}return}");
rep('<small id="qcRoomS">入室は21:00まで</small>', '<small id="qcRoomS"></small>');

/* ---------- 過去問ポータル：本物を開く（ログインはポータルから IDトークンを渡す。app-real.js） ---------- */
repRe(/const KAKO_URL=[^;]*;/, "const KAKO_URL='/kakomon-portal/?in=portal';");
/* ---------- 共通テスト講座（/app/kyotsu/。別の通行証。ログインはポータルから IDトークンを渡す）。features の kyotsu がオンの人だけに出す ---------- */
repRe(/const KYOTSU_URL=[^;]*;/, "const KYOTSU_URL='/app/kyotsu/?in=portal';");
rep('<button class="rowi" type="button" id="kyotsuOpen">', '<button class="rowi" type="button" id="kyotsuOpen" data-ft="kyotsu" hidden>');

/* ---------- 過去問カルテ（/app/kakomon/。ポータルの通行証をそのまま使う）。今はスタッフだけ（features の kakomon を all にすると生徒にも出る。app-real.js） ---------- */
rep('<button class="rowi" type="button" id="kyotsuOpen" data-ft="kyotsu" hidden>', '<button class="rowi" type="button" id="kakomonOpen" hidden><span class="tx"><b>過去問カルテ</b><small>過去問の点数を記録して、合格最低点との差を見る</small></span><svg class="chev" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg></button><button class="rowi" type="button" id="kyotsuOpen" data-ft="kyotsu" hidden>');
rep('<button class="rowi" type="button" id="jkzOpen">', '<button class="rowi" type="button" id="jkzOpen" data-ft="jkouza" hidden>');   // 講座（塾生に開いている物だけ。app/ippan/juku.js）

/* ---------- 印刷：「印刷する」で印刷の画面を出す（LINE の中では印刷できないので、端末のブラウザで開く） ---------- */
rep("$('#prSave').onclick=savePDF;", "$('#prSave').onclick=()=>TP.print(prKind,prMono);window.__TP_PAGES=(k,m)=>prPages(k,m);");
rep('<button class="btn" type="button" id="prSave">PDFを保存する</button>', '<button class="btn" type="button" id="prSave">印刷する</button>');

/* ---------- まだ本物のデータが無い所は、見本の数字を出さない ---------- */
// 次の小テスト：日付と残りの日数は app-real.js が日割りから入れる
rep('<small>2/14（日）・<span id="qcSubj">7</span>科目</small></span><span class="val">あと<span class="num">4</span>日</span>',
  '<small><span id="qtDay"></span>・<span id="qcSubj">7</span>科目</small></span><span class="val" id="qtVal">あと<span class="num" id="qtLeft"></span>日</span>');
rep('<button class="rowi" type="button" data-go="test"><span class="tx"><b>次の小テスト</b>', '<button class="rowi" type="button" data-go="test" id="qtRow" hidden><span class="tx"><b>次の小テスト</b>');
// 月の振り返り・継続の記録・ほかの人の自習中は、記録がたまるまで出さない
rep('h.hidden=mrSeen.includes(m.id);', "h.hidden=!TP.on('mr')||mrSeen.includes(m.id);");
rep('<button class="rowi stkrow" type="button" id="stkHome">', '<button class="rowi stkrow" type="button" id="stkHome" data-ft="streak" hidden>');
rep('<div class="rpeople">', '<div class="rpeople" data-ft="people" hidden>');
// レベルとランキングはまだ見本だけ（XP の記録ができるまで本番では出さない）
rep('<button class="lvc" type="button" id="lvCard"', '<button class="lvc" type="button" id="lvCard" data-ft="lv" hidden');
rep("function taskXp(on){if(typeof ME==='undefined')return 0;", "function taskXp(on){if(!TP.on('lv')||typeof ME==='undefined')return 0;");
// 最新版の機能（見本の生徒だけに先に出す。features の表で切りかえる。TP.on は app-real.js）
rep("if(window.TP&&TP.real){$('#habitGo').hidden=true}", "if(!TP.on('habit')){$('#habitGo').hidden=true}");
rep("if(window.TP&&TP.real){$('#teamSec').hidden=true;$('#teamCard').hidden=true;", "if(!TP.on('team')){$('#teamSec').hidden=true;$('#teamCard').hidden=true}if(window.TP&&TP.real){");
rep("if(!store.get('setup1',0)&&!(window.TP&&TP.real))setTimeout(openFs,600)", "if(!store.get('setup1',0)&&TP.on('setup'))setTimeout(openFs,600)");

/* ---------- 間違いノート：サーバー（ask_notes）にも残す（app-real.js の notesSetup）。先生が生徒の画面を見ている時はサーバーの分を見るだけ ---------- */
rep("var askHistory=store.get('askHist2',null),", "var askHistory=TP.notesRO||TP.notes?TP.notes:store.get('askHist2',null),");
rep("function saveHist(){askHistory=(askHistory||[]).slice(0,40);store.set('askHist2',askHistory)}",
  "function saveHist(){askHistory=(askHistory||[]).slice(0,40);if(TP.notesRO)return;store.set('askHist2',askHistory);if(TP.saveNotes)TP.saveNotes(askHistory)}");

/* ---------- 入口（ログインの確認）と本物のデータ ---------- */
const gate = fs.readFileSync(path.join(__dirname, 'app-gate.html'), 'utf8');
rep('<div class="stage" id="tpStage" hidden>', gate + '\n<div class="stage" id="tpStage" hidden>');


const head = '<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
  '<meta name="robots" content="noindex,nofollow">\n' +
  '<style>html{-webkit-text-size-adjust:100%}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n';
const [beforeStyle, rest] = [s.slice(0, s.indexOf('<style>')), s.slice(s.indexOf('<style>'))];
const styleEnd = rest.indexOf('</style>') + '</style>'.length;
const out = head + beforeStyle.replace(/<meta name="claude:[^>]*>\s*/, '') + rest.slice(0, styleEnd) + '\n</head>\n<body>\n' + rest.slice(styleEnd) + '</body>\n</html>\n';

/* ---------- 軽くする ----------
 * 毎日開くので、2回目からはほぼ何も読み直さないようにする。
 *   - 絵（シンク）は別のファイルにして、端末にためる（中身が変わると名前も変わる）
 *   - 見た目（CSS）と動き（JS）も、名前に中身の印を付けた別ファイルにして、端末にためる
 *   - 毎回確かめるのは、小さな index.html だけ
 *   - フォント（月の振り返りなどで使う）は、画面を出すのを待たせない
 */
const crypto = require('crypto');
const APP = path.dirname(OUT);
const hash = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10);
for (const f of fs.readdirSync(APP)) if (/^p-[0-9a-f]{10}\.(css|js)$/.test(f)) fs.unlinkSync(path.join(APP, f));
const IMG = path.join(APP, 'img');
fs.mkdirSync(IMG, { recursive: true });   // 消さない（app/img には共通テスト講座・家勉部などほかの画面の絵もある）
let html = out.replace(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g, (m, b64) => {
  const buf = Buffer.from(b64, 'base64'), name = hash(buf) + '.webp';
  fs.writeFileSync(path.join(IMG, name), buf);
  return 'img/' + name;
});
if (/data:image/.test(html)) throw new Error('webp 以外の埋め込み画像があります');
function split(re, ext, tag) {
  const m = html.match(re); if (!m) throw new Error(ext + ' が見つかりません');
  const body = m[1], name = 'p-' + hash(body) + '.' + ext;
  fs.writeFileSync(path.join(APP, name), body);
  html = html.replace(m[0], () => tag(name));
}
split(/<style>\n(\/\* Type:[\s\S]*?)<\/style>/, 'css', n => '<link rel="stylesheet" href="' + n + '">');
split(/<script>\n(window\.__TP_RUN=[\s\S]*?)<\/script>/, 'js', n => '<script src="' + n + '" defer></script>');
const real = fs.readFileSync(path.join(__dirname, 'app-real.js'), 'utf8'), rname = 'p-' + hash(real) + '.js';
fs.writeFileSync(path.join(APP, rname), real);
html = html.replace(/<\/body>/, '<script src="' + rname + '" defer></script>\n</body>');
html = html.replace(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com[^"]+)">/, '<link rel="stylesheet" href="$1" media="print" onload="this.media=\'all\'">');
// 先につないでおく（LINE・データベース）
html = html.replace('<meta name="robots" content="noindex,nofollow">', '<meta name="robots" content="noindex,nofollow">\n<link rel="preconnect" href="https://kfjewvmwflpusoofigsj.supabase.co" crossorigin>\n<link rel="preconnect" href="https://static.line-scdn.net">');

const left = (html.match(/ゆうき/g) || []).length;
fs.writeFileSync(OUT, html);
const kb = f => Math.round(fs.statSync(path.join(APP, f)).size / 1024) + 'KB';
console.log('本番のポータルを作りました: app/index.html ' + kb('index.html') + '（見本の名前が残っている所 ' + left + '）');
console.log('  ' + fs.readdirSync(APP).filter(f => f.startsWith('p-')).map(f => f + ' ' + kb(f)).join(' / ') + ' / 絵 ' + fs.readdirSync(IMG).length + '枚');
