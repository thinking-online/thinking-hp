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
rep("ma:['数学','var(--s-ma)']};", "ma:['数学','var(--s-ma)'],sc:['理科','var(--s-sc)']};");
rep('function genreOf(k,raw){', 'function genreOf(k,raw){const g0=TP.genreOf(k,raw);if(g0)return g0;');
rep("let sel=new Set(store.get('sel',DEFAULT_SEL));", 'let sel=new Set(TP.subj.map(s=>s.k));');
rep("let done=new Set(store.get('done',DEFAULT_DONE));", 'let done=new Set(TP.done);');
rep("const save=()=>{store.set('sel',[...sel]);store.set('done',[...done])};", 'const save=()=>TP.save(done);');
rep('const tasksOn=d=>d>5?[]:subs().map(s=>({key:d+\'-\'+s.k,s,raw:s.d[d]}));', 'const tasksOn=d=>d>5?[]:subs().filter(s=>s.d[d]).map(s=>({key:d+\'-\'+s.k,s,raw:s.d[d]}));');
rep("later=store.get('later_'+DATES[TODAY],[]);", 'later=TP.later.slice();');
rep("store.set('later_'+DATES[TODAY],later);", 'TP.setLater(later);');
// 日曜は残りの日が0日になるので、割り算が壊れないようにする
rep('const daysLeft=6-TODAY;', 'const daysLeft=Math.max(1,6-TODAY);');
rep('remDays=6-TODAY,', 'remDays=Math.max(1,6-TODAY),');
// 小テストの復習（単元の成績から作る分）は、本物の成績が入るまで出さない
rep('function reviewsToday(){return subs()', 'function reviewsToday(){if(TP.real)return [];return subs()');

/* ---------- 名前 ---------- */
rep("'、ゆうき';", "(TP.given?'、'+TP.given:'');");

// 見本の生徒の名前（ゆうき）は、ログインした生徒の名前にする。画面の文字は real.js が、スクリプトの中はここで直す
{
  const i = s.indexOf('<script>\nwindow.__TP_RUN');
  s = s.slice(0, i) + s.slice(i).split("'<i class=\"me\">ゆ</i>'").join("'<i class=\"me\">'+esc(TP.given.slice(0,1))+'</i>'").split('ゆうき').join("'+TP.given+'");
}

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
  "$('#roomBtn').onclick=()=>{if(!TP.joinUrl){toast('自習室のリンクは、準備ができたらここから入れます','think');return}TP.openRoom()};");
rep("$('#roomLeave').hidden=!room.in;", "$('#roomLeave').hidden=true;");

/* ---------- 入口（ログインの確認）と本物のデータ ---------- */
const gate = fs.readFileSync(path.join(__dirname, 'app-gate.html'), 'utf8');
rep('<div class="stage" id="tpStage" hidden>', gate + '\n<div class="stage" id="tpStage" hidden>');
s = s.replace(/<\/script>\s*$/, '</script>\n<script src="real.js"></script>\n');

const head = '<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' +
  '<meta name="robots" content="noindex,nofollow">\n' +
  '<style>html{-webkit-text-size-adjust:100%}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n';
const [beforeStyle, rest] = [s.slice(0, s.indexOf('<style>')), s.slice(s.indexOf('<style>'))];
const styleEnd = rest.indexOf('</style>') + '</style>'.length;
const out = head + beforeStyle.replace(/<meta name="claude:[^>]*>\s*/, '') + rest.slice(0, styleEnd) + '\n</head>\n<body>\n' + rest.slice(styleEnd) + '</body>\n</html>\n';

// 見本の名前が残っていないか
const left = (out.match(/ゆうき/g) || []).length;
fs.writeFileSync(OUT, out);
console.log('本番のポータルを作りました: app/index.html（見本の名前が残っている所 ' + left + '）');
