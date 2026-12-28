/* 過去問の棚：/kaisetsu/ と /products の動き（共通）。ページごとの違いは #tana の data-* だけ
   data-src＝このページの場所（リクエストの「どこから来たか」）・data-ld＝構造化データの名札 */
"use strict";
var TANA = document.getElementById("tana");
document.getElementById("rest").innerHTML = `
  <!-- 強みの場面：下へ動かすと、1枚の解説が組み上がっていく（英文は読まなくてよい。このページのために書いた見本） -->
  <section class="pin how" id="how" aria-label="解説の中身" style="--n:5"><div class="hold"><div class="wrap">
    <div class="cap" id="cap">
      <p class="c on"><span class="nw">間違えた問題の</span><span class="nw">ページを開くと、</span></p>
      <p class="c"><span class="nw">正解の根拠になる</span><span class="nw">一文に、線が引いて</span><span class="nw">あります。</span></p>
      <p class="c"><span class="nw">選んだ答えが違う</span><span class="nw">理由も、1つずつ</span><span class="nw">書いてあります。</span></p>
      <p class="c"><span class="nw">長文は、段落ごとの</span><span class="nw">全訳つき。</span><span class="nw">読めなかった所に</span><span class="nw">すぐ戻れます。</span></p>
      <p class="c"><span class="nw">記述は、採点基準で</span><span class="nw">自分で点を</span><span class="nw">つけられます。</span></p>
    </div>
    <div class="pg" id="pg" data-s="0" aria-hidden="true">
      <div class="pt1"><p class="en" lang="en">When the library began lending tools as well as books, its managers expected only a few neighbours to borrow a drill. Instead, the tool shelf was empty by noon. <i>What surprised them most was that people came back to teach one another.</i></p>
        <p class="ja">図書館が本だけでなく工具も貸し始めた時、職員は、借りに来るのは数人だろうと思っていた。ところが、棚は昼には空になった。いちばん驚いたのは、人々が教え合うために戻ってきたことだった。</p></div>
      <ul class="os">
        <li><b>ア</b><span>借りる人が、ほとんどいなかった</span><em>本文と逆</em></li>
        <li class="ng"><b>イ</b><span>工具が、昼になくなった</span><em>「いちばん」ではない</em></li>
        <li class="ok"><b>ウ</b><span>借りた人どうしが、教え合った</span><em>根拠は最後の文</em></li>
        <li><b>エ</b><span>本を借りる人が、減った</span><em>書かれていない</em></li>
      </ul>
      <div class="ru"><p>あなたの答案</p><p class="an">教え合うために、戻ってきたこと。</p>
        <ul><li><span>「教え合う」が書けている</span><b>2点</b></li><li><span>「戻ってきた」が書けている</span><b>2点</b></li><li class="z"><span>「だれが」が書けている</span><b>0点</b></li></ul><p class="tt"><span>合計</span><b><span class="num">4</span>点</b><small>6点満点</small></p></div>
      <svg class="pen x" viewBox="0 0 48 48"><path d="M9 9c9 9 19 20 30 30"/><path d="M39 8C30 18 18 30 9 40"/></svg><svg class="pen o" viewBox="0 0 48 48"><path d="M27 6C14 3 5 13 6 25s11 19 22 16 16-14 13-24S30 5 21 8"/></svg>
      <small class="mi">見本</small>
    </div>
  </div></div></section>
  <nav class="nav" id="nav" aria-label="大学のグループ" hidden><div class="wrap"><div id="navIn"></div><button type="button" class="pkb" data-pick aria-label="大学名からさがす"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg><span>さがす</span></button></div></nav>
  <div id="list"><div class="wrap sk" aria-label="一覧を読み込んでいます"><i></i><i></i></div></div>
  <div class="wrap"><section class="more">
    <h2><span class="nw">作ってほしい過去問を</span><span class="nw">送れます。</span></h2>
    <p>大学・学部・年度を選んで送ると、THINKINGの作成リストに入ります。一覧にない年度や、細かい希望も書けます。公開したら、公式LINEでお知らせします。</p>
    <button type="button" class="go" data-rq>リクエストする</button>
    <a class="lk" id="moreLine" href="#" target="_blank" rel="noopener">急ぎの時・質問は、公式LINEへ</a>
    <details><summary>正解の確かめ方<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><p>解答は、大学の公式解答、または市販の解答・ほかの答えと照合し、ずれがないかを確認しています。年度によって扱う大問が一部だけの時は、その年度の本に範囲を書いています。</p></details>
  </section></div>
<button type="button" class="fab" id="fab" data-rq><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/></svg><span><i>過去問を</i>リクエスト</span></button>
<div class="veil" id="veil" hidden></div>
<section class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="shT" tabindex="-1" hidden></section>`;
/* 過去問ポータルと同じ Apps Script のウェブアプリ（kakomon-portal/index.html の GAS_URL と同じ）。action=kaisetsu はログイン不要 */
var GAS_URL = "https://script.google.com/macros/s/AKfycbwkVjlCL1Q2-0qiLBuR1KSqdubXRdZUFpMydthQCcfkYoCvOhjFqauTKQcu-Bx4Xb8M/exec";
/* この一覧ページ専用の LINE 導線（塾長指定・2026-12-08）。サイト共通の data/line-url.js は使わない */
var LINE = "https://liff.line.me/1656043253-rkMxPZMQ/landing?follow=%40499yrupi&lp=mnIK5V&liff_id=1656043253-rkMxPZMQ";
var CACHE_KEY = "kz.list.v1";
var MOCK = (location.search.match(/[?&]mock=([^&]*)/) || [])[1] || "";
/* 大学の画像（kakomon-portal/img/uni/ のものをそのまま使う） */
var UNI_IMG = {
  "早稲田大学": "waseda", "慶應義塾大学": "keio", "明治大学": "meiji", "青山学院大学": "aoyama", "立教大学": "rikkyo",
  "中央大学": "chuo", "法政大学": "hosei", "学習院大学": "gakushuin",
  "関西大学": "kansai", "関西学院大学": "kwansei", "同志社大学": "doshisha",
  "立命館大学": "ritsumeikan", "日本大学": "nihon", "東洋大学": "toyo", "駒澤大学": "komazawa", "専修大学": "senshu",
  "京都産業大学": "kyosan", "近畿大学": "kindai", "甲南大学": "konan", "龍谷大学": "ryukoku",
  "中京大学": "chukyo2", "北九州市立大学": "kitakyushu",
  "東北大学": "tohoku", "名古屋大学": "nagoya", "九州大学": "kyushu", "北海道大学": "hokkaido", "一橋大学": "hitotsubashi",
  "神戸大学": "kobe", "東京外国語大学": "tufs", "お茶の水女子大学": "ochanomizu", "筑波大学": "tsukuba", "横浜国立大学": "ynu",
  "千葉大学": "chiba", "岡山大学": "okayama", "広島大学": "hiroshima", "熊本大学": "kumamoto", "新潟大学": "niigata",
  "埼玉大学": "saitama", "信州大学": "shinshu", "静岡大学": "shizuoka", "東京学芸大学": "gakugei", "奈良女子大学": "narajoshi",
  "東京都立大学": "tmu", "横浜市立大学": "ycu", "大阪公立大学": "omu", "名古屋市立大学": "ncu", "京都府立大学": "kpu",
  "金沢大学": "kanazawa", "大阪大学": "osaka",
  "文教大学": "bunkyo", "福岡大学": "fukuoka", "実践女子大学": "jissen", "十文字学園女子大学": "jumonji"
};
/* 校色：大学の絵の大学名の文字から取った色（白い文字が読める濃さ） */
var UNI_COL = {"早稲田大学": "#79021e", "慶應義塾大学": "#0a2a63", "明治大学": "#310d6f", "青山学院大学": "#044e33", "立教大学": "#450f65", "中央大学": "#a01a2d", "法政大学": "#b4500f", "学習院大学": "#2c566f", "関西大学": "#3e0245", "関西学院大学": "#023d72", "同志社大学": "#501845", "立命館大学": "#85021b", "日本大学": "#ae0337", "東洋大学": "#061f5a", "駒澤大学": "#430559", "専修大学": "#034e35", "京都産業大学": "#022956", "近畿大学": "#03405a", "甲南大学": "#7c0620", "龍谷大学": "#870808", "中京大学": "#9f1b1e", "北九州市立大学": "#0f5163", "東北大学": "#41205a", "名古屋大学": "#0f4d34", "九州大学": "#6d1431", "北海道大学": "#1c6332", "一橋大学": "#7a1526", "神戸大学": "#7c2a1d", "東京外国語大学": "#a01f5b", "お茶の水女子大学": "#852068", "筑波大学": "#482273", "横浜国立大学": "#123e8b", "千葉大学": "#85184e", "岡山大学": "#0a5aa2", "広島大学": "#0d5937", "熊本大学": "#4b1c61", "新潟大学": "#057049", "埼玉大学": "#397a1b", "信州大学": "#11514a", "静岡大学": "#0f529d", "東京学芸大学": "#316920", "奈良女子大学": "#6d2559", "東京都立大学": "#2d4f9d", "横浜市立大学": "#42700f", "大阪公立大学": "#7a5b10", "名古屋市立大学": "#8a1429", "京都府立大学": "#284f30", "金沢大学": "#1f3351", "大阪大学": "#1b3c8c"};
var UNI_KOKU = ["北海道大学", "東北大学", "名古屋大学", "大阪大学", "神戸大学", "九州大学", "東京大学", "京都大学", "東京科学大学", "一橋大学", "東京外国語大学", "お茶の水女子大学", "筑波大学", "横浜国立大学", "千葉大学",
  "東京学芸大学", "東京都立大学", "横浜市立大学", "埼玉大学", "新潟大学", "信州大学", "静岡大学", "金沢大学", "名古屋市立大学", "京都府立大学", "大阪公立大学", "奈良女子大学", "岡山大学", "広島大学", "熊本大学", "北九州市立大学"];
var UNI_ORDER = Object.keys(UNI_IMG).filter(function (u) { return UNI_KOKU.indexOf(u) < 0; }).concat(UNI_KOKU);
var GROUPS = [
  ["早慶上理", ["早稲田大学", "慶應義塾大学", "上智大学", "東京理科大学"]],
  ["GMARCH", ["明治大学", "青山学院大学", "立教大学", "中央大学", "法政大学", "学習院大学"]],
  ["関関同立", ["関西大学", "関西学院大学", "同志社大学", "立命館大学"]],
  ["日東駒専", ["日本大学", "東洋大学", "駒澤大学", "専修大学"]],
  ["産近甲龍", ["京都産業大学", "近畿大学", "甲南大学", "龍谷大学"]],
  ["国公立", UNI_KOKU]
];
var ALIAS = [["早大", "早稲田"], ["明大", "明治"], ["慶応", "慶應"], ["政経", "政治経済"], ["関学", "関西学院"], ["同大", "同志社"], ["立命", "立命館"]];

/* 略した呼び方。1語まるごと同じ時だけ読みかえる（「東北大学」の中の「北大」などを間違えない） */
var NICK = {"北大": "北海道大学", "東北大": "東北大学", "名大": "名古屋大学", "阪大": "大阪大学", "神大": "神戸大学", "九大": "九州大学", "東大": "東京大学", "京大": "京都大学", "科学大": "東京科学大学", "東工大": "東京科学大学", "外大": "東京外国語大学", "東外大": "東京外国語大学", "東京外大": "東京外国語大学", "お茶大": "お茶の水女子大学", "横国": "横浜国立大学", "横市": "横浜市立大学", "学芸大": "東京学芸大学", "都立大": "東京都立大学", "名市大": "名古屋市立大学", "府大": "京都府立大学", "京都府大": "京都府立大学", "公立大": "大阪公立大学", "大公大": "大阪公立大学", "阪公大": "大阪公立大学", "奈良女": "奈良女子大学", "岡大": "岡山大学", "広大": "広島大学", "熊大": "熊本大学", "千葉大": "千葉大学", "埼大": "埼玉大学", "北九大": "北九州市立大学", "慶大": "慶應義塾大学", "青学": "青山学院大学", "学習院": "学習院大学", "関大": "関西大学", "中大": "中央大学", "法大": "法政大学"};
/* 国公立の地方（大学名の一覧で使う） */
var AREA = [["北海道・東北", ["北海道大学", "東北大学"]], ["関東", ["東京大学", "東京科学大学", "一橋大学", "東京外国語大学", "お茶の水女子大学", "東京学芸大学", "東京都立大学", "筑波大学", "千葉大学", "埼玉大学", "横浜国立大学", "横浜市立大学"]],
  ["中部", ["名古屋大学", "名古屋市立大学", "静岡大学", "信州大学", "新潟大学", "金沢大学"]], ["関西", ["京都大学", "大阪大学", "神戸大学", "大阪公立大学", "京都府立大学", "奈良女子大学"]], ["中国・九州", ["岡山大学", "広島大学", "九州大学", "熊本大学", "北九州市立大学"]]];
/* 「国公立」「GMARCH」などのまとまりの言葉なら、その大学かどうかを返す関数。ほかの言葉は null */
function inGroup(w) {
  var x = norm(w).replace(/大学$/, "");
  if (/^(国公立|国立|公立)$/.test(x)) return function (u) { return groupOf(u) === "国公立"; };
  if (x === "私立" || x === "私大") return function (u) { return groupOf(u) !== "国公立"; };
  if (x === "march") x = "gmarch"; if (x === "早慶") x = "早慶上理";
  return GROUPS.some(function (g) { return norm(g[0]) === x; }) ? function (u) { return norm(groupOf(u)) === x; } : null;
}
var S = { items: [], plan: [], all: [], uni: "", fac: "", q: "", ready: false };
/* すぐ移る（HP の CSS は scroll-behavior:smooth なので、auto だとゆっくり動いてしまう） */
function jump(y) { window.scrollTo({ top: y, behavior: "instant" }); }
var TOP = parseFloat(getComputedStyle(TANA).getPropertyValue("--top")) || 0;   // 上に留まる HP のメニューの高さ
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function norm(s) { return String(s || "").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/[\s・,、。.\-‐_/()（）「」【】]/g, ""); }
function okUrl(u) { return /^https:\/\/note\.com\/[A-Za-z0-9_\-]+\/n\/[A-Za-z0-9]+\/?$/.test(String(u || "")); }
function load() { try { var v = JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); return v && v.items ? v : null; } catch (e) { return null; } }
function save(v) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch (e) {} }
function groupOf(u) { for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i][1].indexOf(u) >= 0) return GROUPS[i][0]; return "その他"; }
// 「明治」「早大」「慶応」のような書き方を、正式な大学名にそろえる（決められない時はそのまま返す）
function fullUni(w, us) {
  var x = norm(w), same = function (y) { return us.filter(function (u) { return norm(u).replace(/大学$/, "") === y; })[0]; };
  x = norm(NICK[x] || NICK[x.replace(/大学$/, "大")] || x).replace(/大学$/, "");
  ALIAS.forEach(function (a) { if (x === norm(a[0]) || x === norm(a[0]) + "大") x = norm(a[1]); });
  var y = x.replace(/大$/, ""), h = us.filter(function (u) { return norm(u).indexOf(y) === 0; });
  return same(x) || same(y) || (y.length > 1 && h.length === 1 ? h[0] : w);
}
function col(u) { return UNI_COL[u] || "#15201c"; }
function pub(a) { return a.filter(function (x) { return !x.plan; }); }
function pln(a) { return a.filter(function (x) { return x.plan; }); }
function fname(f) { return String(f).replace(/^前期(?!日程)/, "前期日程"); }
/* 長い名前は「・」のあとと「（」の前だけで折り返す（言葉の途中で切らない） */
function fhtml(f) { return fname(f).split(/(?=（)/).map(function (p) { return p.split(/(?<=・)/).map(function (w) { return '<span class="nw">' + esc(w) + "</span>"; }).join("<wbr>"); }).join("<wbr>"); }
function n(v) { return '<span class="num">' + v + "</span>"; }
function subj(it) { return it.s || it.k || "英語"; }

/* ---------- 見た目の確認用（?mock=1）。本番では使わない ---------- */
function mockItems() {
  var T = function (u, f, s, y, extra) { return "【" + u + " " + f + " " + s + " " + y + "】過去問 " + extra + "の解答・解説と傾向【受験の王様・THINKING】"; };
  var top = "https://note.com/king_of_juken";   // 記事がまだない行は note のトップへ（見本だけ）
  var out = [{ u: "早稲田大学", f: "商学部", y: 2026, k: "英語", s: "英語", q: 69, url: "https://note.com/king_of_juken/n/n98503d135585", n: T("早稲田大学", "商学部", "英語", 2026, "全69問") }];
  [[2025, 63], [2024, 71], [2023, 64], [2022, 59]].forEach(function (a) { out.push({ u: "早稲田大学", f: "商学部", y: a[0], k: "英語", s: "英語", q: a[1], url: top, n: T("早稲田大学", "商学部", "英語", a[0], "全" + a[1] + "問") }); });
  [[2026, 9], [2025, 9], [2024, 9], [2023, 13]].forEach(function (a) { out.push({ u: "早稲田大学", f: "政治経済学部", y: a[0], k: "総合問題", s: "英語", sc: "大問II・III", q: a[1], url: top, n: T("早稲田大学", "政治経済学部", "英語", a[0], "大問II・III 全" + a[1] + "問") }); });
  out.push({ u: "早稲田大学", f: "社会科学部", y: 2023, k: "英語", s: "英語", q: 42, url: top, n: T("早稲田大学", "社会科学部", "英語", 2023, "全42問") });
  [[2026, 32], [2025, 27], [2024, 29], [2023, 24], [2022, 27]].forEach(function (a) { out.push({ u: "明治大学", f: "法学部", y: a[0], k: "英語", s: "英語", q: a[1], url: top, n: T("明治大学", "法学部", "英語", a[0], "全" + a[1] + "問") }); });
  [["政治経済学部", 66], ["商学部", 43], ["文学部", 45], ["情報コミュニケーション学部", 25], ["経営学部", 50], ["国際日本学部", 52]].forEach(function (a) { out.push({ u: "明治大学", f: a[0], y: 2026, k: "英語", s: "英語", q: a[1], url: top, n: T("明治大学", a[0], "英語", 2026, "全" + a[1] + "問") }); });
  return out;
}

/* 公開予定の見本：1 は少しだけ、plan は長い名前・国公立まで全部 */
function mockPlan() {
  var out = [], add = function (u, f, ys, k) { ys.forEach(function (y) { out.push({ u: u, f: f, y: y, k: k || "英語" }); }); };
  add("早稲田大学", "国際教養学部（Reading）", [2026, 2025]); add("早稲田大学", "商学部", [2021]); add("慶應義塾大学", "文学部", [2021]);
  if (MOCK !== "plan") return out;
  ["文学部", "経済学部", "法学部", "商学部", "総合政策学部", "環境情報学部"].forEach(function (f, i) { add("慶應義塾大学", f, (i ? [2026, 2025, 2024, 2023, 2022, 2021] : [2026, 2025, 2024, 2023, 2022]).concat([2020, 2019, 2018, 2017], i === 1 ? [2016, 2015] : [])); });   // 年度が多い時の見本（10年分・12年分）
  ["神・商・心理・グローバル地域文化", "政策・文化情報・スポーツ健康科学", "社会"].forEach(function (f) { add("同志社大学", f, [2026, 2025, 2024, 2023]); });
  ["学部個別日程・傾斜配点（2月3日）", "全学部日程（2月1日）", "国際学部（英・英型）"].forEach(function (f) { add("関西学院大学", f, [2025, 2022]); });
  add("立命館大学", "全学統一方式・文理共通（2月2日）", [2025]); add("学習院大学", "法コア・文プラス（英語英米文化）", [2025, 2024]);
  add("青山学院大学", "国際政治経済学部", [2026], "論述・総合問題"); add("大阪大学", "前期", [2026]); add("大阪大学", "前期（外国語学部）", [2025, 2024]);
  UNI_KOKU.forEach(function (u) { if (UNI_IMG[u] && u !== "大阪大学") add(u, "前期", [2026, 2025, 2024, 2023, 2022]); });
  return out;
}


/* ---------- 一覧を取る：前回の一覧ですぐ描き、裏で最新を取る ---------- */
function start() {
  if (MOCK) {
    $("mock").innerHTML = '<div class="mock">見本データで表示中（本番では出ません）</div>';
    if (MOCK === "loading") return;
    if (MOCK === "fail") return showError();
    if (MOCK === "empty") return setItems([]);
    return setItems(mockItems(), mockPlan());
  }
  var c = load(); if (c) setItems(c.items, c.plan);
  var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
  fetch(GAS_URL + "?action=kaisetsu", ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); return r.json(); }).then(function (res) {
    if (!res || res.status !== "ok" || !Array.isArray(res.items)) throw new Error("bad");
    save({ items: res.items, plan: res.plan || [], at: Date.now() });
    if (!c || JSON.stringify([c.items, c.plan || []]) !== JSON.stringify([res.items, res.plan || []])) setItems(res.items, res.plan);
  }).catch(function () { if (!c) showError(); });
}
function setItems(items, plan) {
  // note の記事URLの行だけ「読める」に出す。公開予定（plan）は、もう読める年度と同じものを除く
  S.items = (items || []).filter(function (it) { return it && it.u && it.y && (okUrl(it.url) || !!MOCK); });
  var key = function (it) { return [it.u, it.f, it.y, it.k].join("|"); }, have = {};
  S.items.forEach(function (it) { have[key(it)] = 1; });
  S.plan = (Array.isArray(plan) ? plan : []).filter(function (it) { return it && it.u && it.f && it.y && !have[key(it)]; }).map(function (it) { return { u: String(it.u), f: String(it.f), y: +it.y, k: it.k, plan: true }; });
  S.all = S.items.concat(S.plan); S.ready = true;
  $("stats").innerHTML = S.all.length ? '<span class="nw">いま読める' + n(S.items.length) + "年度分</span>" + (S.plan.length ? '<span class="nw">、公開予定' + n(S.plan.length) + "年度分</span>" : "") : "";
  render(); ld(); heroBooks();
}
/* 広い画面のはじめ：いま読める本から、校色のちがう3冊を立てる */
function heroBooks() {
  var a = ["明治大学", "早稲田大学", "中央大学"].map(function (u) { return S.items.filter(function (it) { return it.u === u && fname(it.f).length < 8; })[0]; }).filter(Boolean);
  $("hb").innerHTML = a.length > 2 ? a.map(function (it) { return cover(it).replace('class="b3', 'style="--c:' + col(it.u) + '" class="b3'); }).join("") : "";
}
/* 検索・AI向け：いま読める note の記事を ItemList の目印にして head に足す（見本の時は足さない） */
function ld() {
  if (MOCK) return;
  var el = $("ld-items"), l = S.items; if (!l.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("script"); el.type = "application/ld+json"; el.id = "ld-items"; document.head.appendChild(el); }
  el.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", "@id": TANA.getAttribute("data-ld"), "name": "THINKING 学部別徹底解説シリーズ（note の記事）", "numberOfItems": l.length,
    "itemListElement": l.map(function (it, i) { return { "@type": "ListItem", "position": i + 1, "url": it.url, "name": it.n || (it.u + " " + it.f + " " + subj(it) + " " + it.y) }; }) });
}

/* ---------- まとめ方：大学 → 学部 → 年度（新しい順）。読める学部が先 ---------- */
function unis(list) {
  var m = {}, o = [];
  list.forEach(function (it) {
    var g = m[it.u]; if (!g) { g = m[it.u] = { u: it.u, f: {}, fo: [], n: 0, p: 0 }; o.push(it.u); }
    var f = it.f || "全学部"; if (!g.f[f]) { g.f[f] = []; g.fo.push(f); }
    g.f[f].push(it); if (it.plan) g.p++; else g.n++;
  });
  o.sort(function (a, b) { var x = UNI_ORDER.indexOf(a), y = UNI_ORDER.indexOf(b); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y) || a.localeCompare(b, "ja"); });
  return o.map(function (u) {
    var g = m[u], has = function (f) { return pub(g.f[f]).length > 0; };
    g.fo = g.fo.filter(has).concat(g.fo.filter(function (f) { return !has(f); }));
    g.fo.forEach(function (f) { g.f[f].sort(function (a, b) { return b.y - a.y || String(subj(a)).localeCompare(subj(b), "ja"); }); });
    return g;
  });
}
function art(u, big, vt) {
  var s = UNI_IMG[u]; if (!s) return '<span class="art"></span>';
  var p = "/kakomon-portal/img/uni/" + s;
  return '<span class="art"' + (vt ? ' style="view-transition-name:uni"' : "") + '><img src="' + p + '-640.webp"' + (big ? ' srcset="' + p + "-640.webp 640w, " + p + '-1280.webp 1280w" sizes="(min-width:1160px) 1096px, 100vw"' : ' loading="lazy"') + ' alt="" width="640" height="360" decoding="async" onerror="this.remove()"></span>';
}
function short(u) { return u.replace(/大学$/, ""); }
/* 学部名は途中で切らない：入るだけ書いて、残りは「ほか◯つ」 */
function facs(g) {
  var o = [], len = 0; g.fo.every(function (f, i) { var x = fname(f); if (i && len + x.length > 38) return false; o.push('<span class="nw">' + esc(x) + "</span>"); len += x.length + 1; return true; });
  return o.join("、<wbr>") + (o.length < g.fo.length ? ' <span class="nw">ほか' + (g.fo.length - o.length) + "つ</span>" : "");
}
function panel(g) {
  return '<div class="ct">' + (g.n ? "<span>いま読める" + n(g.n) + "年度分</span>" : "") + (g.p ? "<span>公開予定" + n(g.p) + "年度分</span>" : "") + '</div><p class="fc">' + facs(g) + "</p>";
}
function bx(g, big) { return '<button type="button" class="bx" data-uni="' + esc(g.u) + '" aria-label="' + esc(g.u + "を見る。" + (g.n ? "いま読める " + g.n + "年度分。" : "") + (g.p ? "公開予定 " + g.p + "年度分。" : "")) + '">' + art(g.u, big) + (big ? "" : '<span class="t"><b>' + esc(g.u) + "</b>" + (g.n ? "いま読める" + n(g.n) + "年度分 " : "") + (g.p ? "公開予定" + n(g.p) + "年度分" : "") + "</span>") + "</button>"; }

/* ---------- 下へ動かすと進む場面 ----------
 * 位置は、画面の動きに少し遅れてなめらかに追いつく。段と段のあいだで手を止めたら、近い方へ自分で落ち着く（途中の形で止まらない） */
var calm = matchMedia("(prefers-reduced-motion:reduce)").matches, pins = [];
function pin(sec, n, draw) {
  var P = { sec: sec, n: n, v: -1, t: 0, raf: 0, idle: 0 };
  var top = function () { return sec.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(sec.querySelector(".hold")).top); };
  var step = function () { return (sec.offsetHeight - sec.querySelector(".hold").offsetHeight) / n; };
  var run = function () { P.raf = 0; var d = P.t - P.v; P.v = calm || Math.abs(d) < .002 ? P.t : P.v + d * .17; draw(P.v); if (P.v !== P.t) P.raf = requestAnimationFrame(run); };
  var kick = function () { if (!P.raf) P.raf = requestAnimationFrame(run); };
  P.on = function () {
    var r = sec.getBoundingClientRect(); if (!r.height || step() <= 0 || r.bottom < -400 || r.top > innerHeight + 400) return;   // 隠れている・遠い時は動かさない
    var x = Math.max(0, Math.min(n - 1, (window.scrollY - top()) / step() - .12)), i = Math.floor(x), f = Math.max(0, Math.min(1, (x - i - .34) / .44));
    P.t = calm ? Math.round(x) : i + f * f * (3 - 2 * f); kick();
    clearTimeout(P.idle); P.idle = setTimeout(function () { P.t = Math.round(P.t); kick(); }, 130);
  };
  P.go = function (i) { var y = top() + step() * (i + .2); window.scrollTo({ top: y, behavior: calm || Math.abs(i - P.v) > 1.5 || Math.abs(y - window.scrollY) > innerHeight * 1.6 ? "instant" : "smooth" }); };
  P.set = function (i) { P.v = P.t = i; draw(i); };
  P.top = top; P.set(0); pins.push(P); P.on(); return P;
}
window.addEventListener("scroll", function () { pins.forEach(function (p) { p.on(); }); }, { passive: true });
window.addEventListener("resize", function (e) { pins.forEach(function (p) { p.on(e); }); });
/* 強みの場面 */
function drawHow(v) {
  var k = String(Math.round(v)), pg = $("pg"); if (pg.getAttribute("data-s") === k && $("cap").children[k].classList.contains("on")) return;
  pg.setAttribute("data-s", k); Array.prototype.forEach.call($("cap").children, function (c, i) { c.classList.toggle("on", i === +k); c.classList.toggle("gone", i < +k); });
}
/* 私立：1校が1枚。次の大学は、指とまったく同じ速さで上に重なる（JS は位置を動かさない。下になる面を暗くするのと、上の大学名の印だけ） */
var US = null, holding = false;
["touchstart", "touchend", "touchcancel"].forEach(function (k) { window.addEventListener(k, function (e) { holding = e.touches.length > 0; if (!holding) pins.forEach(function (p) { if (p === US) p.on(); }); }, { passive: true }); });
function scene(us, gs) {
  var sec = $("us"), nm = sec.querySelector(".nm"), cs = sec.querySelectorAll(".cd"), now = -1, grp = null, raf = 0, U = { sec: sec, v: 0 };
  var H = function () { return cs[0].offsetHeight || 1; };
  U.top = function () { return sec.getBoundingClientRect().top + window.scrollY - TOP - $("nav").offsetHeight; };
  U.at = function (i) { return U.top() + i * H(); };
  U.go = function (i) { var y = U.at(i); window.scrollTo({ top: y, behavior: calm || Math.abs(y - window.scrollY) > H() * 1.5 ? "instant" : "smooth" }); };
  /* どの面も同じ高さ（いちばん長い大学に合わせる）。そろっていないと、下の面が下からはみ出す */
  var fit = function () { sec.style.removeProperty("--ph"); var m = 0; sec.querySelectorAll(".in2").forEach(function (x) { m = Math.max(m, x.firstChild.offsetHeight); }); if (m) sec.style.setProperty("--ph", Math.ceil(m) + "px"); };
  var draw = function () {
    raf = 0; var r = sec.getBoundingClientRect(); if (!r.height || r.bottom < -200 || r.top > innerHeight + 200) return;
    var v = U.v = Math.max(0, Math.min(us.length - 1, (window.scrollY - U.top()) / H()));
    if (!calm) cs.forEach(function (c, k) { c.style.setProperty("--d", Math.max(0, Math.min(1, v - k)).toFixed(3)); });
    var j = Math.round(v); if (r.bottom > 160 + TOP && r.top < innerHeight / 2) tab(gs.indexOf(groupOf(us[j].u)));   // 通り過ぎた時・まだ来ていない時は、上の印を変えない
    if (j === now) return; now = j; var k = groupOf(us[j].u);
    if (k !== grp) { grp = k; nm.innerHTML = us.map(function (x, m) { return groupOf(x.u) === k ? '<button type="button" data-to="' + m + '">' + esc(short(x.u)) + "</button>" : ""; }).join(""); nm.scrollLeft = 0; }
    nm.querySelectorAll("button").forEach(function (b) { var on = +b.getAttribute("data-to") === j; b.classList.toggle("on", on); if (on) { b.setAttribute("aria-current", "true"); if (nm.scrollWidth > nm.clientWidth) nm.scrollTo({ left: b.offsetLeft - nm.offsetLeft - 80, behavior: calm ? "instant" : "smooth" }); } else b.removeAttribute("aria-current"); });
  };
  /* 指を離して、動きが止まった後に、面が途中なら近い方へ静かにそろえる（指で動かす画面だけ。触っている間・流れている間は何もしない） */
  var idle = 0, home = 0, touch = matchMedia("(hover:none) and (pointer:coarse)").matches && !calm;
  var rest = function () {
    if (US !== U || !sec.isConnected || holding || document.body.style.overflow === "hidden") return;
    var x = (window.scrollY - U.top()) / H(), to = Math.round(x); if (Math.abs(x - to) * H() < 3) { home = to; return; }
    if (x <= 0 || x >= us.length - 1) return;
    if (Math.abs(x - home) < 1) to = x - home > .18 ? Math.ceil(x) : x - home < -.18 ? Math.floor(x) : home;   // 少しでも動かしたら、その向きへ進む
    window.scrollTo({ top: U.at(to), behavior: "smooth" });
  };
  U.on = function (e) { if (e && e.type === "resize") fit(); if (!raf) raf = requestAnimationFrame(draw); if (touch) { clearTimeout(idle); idle = setTimeout(rest, 150); } };
  sec.addEventListener("focusin", function (e) { var c = e.target.closest(".cd"); if (c && e.target.matches(":focus-visible") && +c.getAttribute("data-i") !== Math.round(U.v)) U.go(+c.getAttribute("data-i")); });   // キーボードで進んだ時に、下に隠れた面へ行かない
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (US === U) U.on({ type: "resize" }); });
  fit(); US = U; pins.push(U); draw();
}
function tab(i) { if (i < 0) return; document.querySelectorAll("#navIn button").forEach(function (b, k) { var on = k === i; if (on && !b.classList.contains("on")) { var w = $("navIn"); w.scrollTo({ left: b.offsetLeft - 40, behavior: "smooth" }); } b.classList.toggle("on", on); }); }

/* 本の高さ＝その年度の問題数（多い年度ほど背が高い）。公開予定は同じ高さ。棚に空きがある時は、最後の1冊が立てかかる */
function spine(it, i, ix, last) {
  var h = it.plan ? 138 : 132 + Math.min(34, Math.max(0, Math.round(((it.q || 40) - 10) * .5)));
  var lab = it.u + " " + fname(it.f) + " " + it.y + "年度 " + subj(it) + (it.plan ? "（公開予定）" : it.q ? "（全" + it.q + "問）" : "");
  return '<button type="button" class="sp' + (it.plan ? " plan" : "") + (last ? " lean" : "") + '" style="--h:' + h + "px;--i:" + i + '" data-ix="' + ix + '" aria-haspopup="dialog" aria-label="' + esc(lab) + '"><span class="y">' + esc(it.y) + '</span><span class="v">' + (it.plan ? "公開予定" : esc(subj(it).length > 5 ? "英語" : subj(it))) + '</span><span class="q">' + (it.plan ? "" : it.q ? n(it.q) + "問" : "") + "</span></button>";
}
/* 1段に5冊まで。6冊目からは下の段へ（年度が増えても、となりの学部に重ならない・本が細くならない） */
var TIER = 5;
function tiers(a) { var out = []; for (var i = 0; i < a.length; i += TIER) out.push(a.slice(i, i + TIER)); return out; }
function shelf(g, f, withUni) {
  var a = g.f[f], sj = []; a.forEach(function (it) { if (sj.indexOf(subj(it)) < 0) sj.push(subj(it)); });
  return '<section class="sh" style="--c:' + col(g.u) + '" data-f="' + esc(f) + '"><h3><span>' + fhtml(f) + '</span></h3>' + (withUni || sj.join() !== "英語" ? '<p class="sj">' + (withUni ? esc(g.u) + "　" : "") + "科目：" + esc(sj.join("・")) + "</p>" : "") + tiers(a).map(function (t) { return '<div class="bk' + (pub(t).length ? "" : " low") + '">' + t.map(function (it, i) { return spine(it, i, S.all.indexOf(it), t.length > 1 && t.length < 5 && i === t.length - 1); }).join("") + "</div>"; }).join("") + "</section>";
}

/* ---------- 描く ---------- */
function route() { var m = location.hash.match(/^#\/u\/([^\/]+)(?:\/(.+))?$/); try { return m ? { u: decodeURIComponent(m[1]), f: m[2] ? decodeURIComponent(m[2]) : "" } : { u: "", f: "" }; } catch (e) { return { u: "", f: "" }; } }
var KEY = '<div class="key"><span><i></i>いま読める</span><span class="h"><i></i>公開予定</span></div>';
function render() {
  if (!S.ready) return;
  var all = unis(S.all), g = !S.q && all.filter(function (x) { return x.u === S.uni; })[0];
  $("hero").hidden = !!g; $("how").hidden = !!g || !!S.q; if (g || S.q) pins = pins.filter(function (p) { return p.sec.id === "how"; }); $("nav").hidden = !!g || !!S.q || !all.length;
  if (!all.length) { $("list").innerHTML = '<div class="wrap msg"><b>いま読める年度を準備しています</b><p>公開したら、ここに並びます。</p></div>'; return; }
  if (g) { drawUni(g); return boxed(); }
  if (S.q) { drawHits(); return boxed(); }
  var gs = GROUPS.map(function (x) { return x[0]; }).concat("その他").filter(function (k) { return all.some(function (x) { return groupOf(x.u) === k; }); });
  $("jp").innerHTML = gs.map(function (k, i) { return k === "その他" ? "" : '<button type="button" data-g="' + i + '">' + esc(k) + "</button>"; }).join("") + '<button type="button" data-pick>大学名の一覧</button>';
  $("navIn").innerHTML = gs.map(function (k, i) { return '<button type="button" data-g="' + i + '"' + (i ? "" : ' class="on"') + ">" + esc(k) + "</button>"; }).join("");
  // 私立は「下へ動かすと進む場面」に1校ずつ。9校以上あるグループ（国公立）は、そのまま並べる
  var big = [], out = ""; gs.forEach(function (k) { var us = all.filter(function (x) { return groupOf(x.u) === k; }); if (us.length < 9) big = big.concat(us); });
  if (big.length) out = '</div><section class="us" id="us" style="--n:' + big.length + '"><div class="nmb"><div class="nm"></div></div>' + big.map(function (g, i) {
    return '<i class="sn" style="--i:' + i + '"></i><article class="cd" data-i="' + i + '" style="--c:' + col(g.u) + '"><div class="in2"><div class="in3"><div class="deck">' + bx(g, true) + '</div><div class="pt">' + panel(g) + '</div><button type="button" class="see" data-uni="' + esc(g.u) + '">' + esc(g.u) + "を見る</button></div></div></article>";
  }).join("") + '</section><div class="wrap">';
  $("list").innerHTML = ('<div class="wrap">' + out + gs.map(function (k, i) {
    var us = all.filter(function (x) { return groupOf(x.u) === k; }); if (us.length < 9) return "";
    return '<section class="grp" id="g' + i + '"><div class="grp-h"><h2>' + esc(k) + "</h2><span>" + n(us.length) + '大学</span></div><div class="gd">' + us.map(function (g) { return bx(g); }).join("") + "</div></section>";
  }).join("") + "</div>").replace('<div class="wrap"></div>', "");
  pins = pins.filter(function (p) { return p.sec.id === "how"; }); GS = gs; BIG = big; US = null; if (big.length) scene(big, gs);
  spy();
}
function boxed() { var l = $("list"), w = document.createElement("div"); w.className = "wrap"; while (l.firstChild) w.appendChild(l.firstChild); l.appendChild(w); }
function drawUni(g) {
  $("list").innerHTML = '<div class="bk2"><button type="button" class="back" data-back><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>大学の一覧</button><button type="button" class="back oth" data-pick><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>ほかの大学をさがす</button></div>'
    + '<div class="uh" style="--c:' + col(g.u) + '">' + (UNI_IMG[g.u] ? '<h2 class="sr">' + esc(g.u) + "</h2>" + art(g.u, true, true) : "<h2>" + esc(g.u) + "</h2>")
    + '<div class="bar">' + (g.n ? '<span class="nw">いま読める' + n(g.n) + "年度分</span>" : "") + (g.p ? '<span class="nw">公開予定' + n(g.p) + "年度分</span>" : "") + (g.fo.length > 1 ? '<ul class="fi">' + g.fo.map(function (f) { return '<li><button type="button" data-tof="' + esc(f) + '">' + fhtml(f) + "</button></li>"; }).join("") + "</ul>" : "") + "</div></div>" + (g.n && g.p ? KEY.replace('class="key"', 'class="key" style="--c:' + col(g.u) + '"') : "")
    + '<div class="shelves">' + g.fo.map(function (f) { return shelf(g, f); }).join("") + '</div><button type="button" class="lk" data-rq><span class="nw">' + esc(g.u) + 'の、ほかの</span><wbr><span class="nw">学部・年度をリクエストする</span></button>';
  rise();
}
function hit(it) {
  var hay = norm([it.u, fname(it.f), it.y + "年度", subj(it), it.k, it.sc, it.n].join(" "));
  return S.q.split(/\s+/).filter(Boolean).every(function (w) { var g = inGroup(w); if (g) return g(it.u); var x = norm(NICK[norm(w)] || NICK[norm(w).replace(/大学$/, "大")] || w); ALIAS.forEach(function (a) { if (x.indexOf(norm(a[1])) < 0) x = x.replace(norm(a[0]), norm(a[1])); }); return hay.indexOf(x) >= 0 || hay.indexOf(x.replace(/大学$/, "")) >= 0; });
}
function drawHits() {
  var gs = unis(S.all.filter(hit));
  if (!gs.length) { $("list").innerHTML = '<div class="msg"><b>「' + esc(S.q) + "」は見つかりませんでした</b><p>大学名だけでもさがせます。まだない大学・学部は、リクエストできます。</p><button type=\"button\" class=\"go\" style=\"width:100%\" data-rq>これをリクエストする</button></div>"; return; }
  // 「国公立」などのまとまりだけなら、大学の絵で並べる
  if (S.q.split(/\s+/).filter(Boolean).every(inGroup)) { var only = {}; gs.forEach(function (g) { only[g.u] = 1; }); $("list").innerHTML = '<div class="grp-h"><h2>' + esc(S.q) + "</h2><span>" + n(gs.length) + '大学</span></div><div class="gd">' + unis(S.all).filter(function (g) { return only[g.u]; }).map(function (g) { return bx(g); }).join("") + "</div>"; return; }
  $("list").innerHTML = KEY.replace('class="key"', 'class="key" style="--c:#15201c"') + '<div class="shelves">' + gs.map(function (g) { return g.fo.map(function (f) { return shelf(g, f, true); }).join(""); }).join("") + "</div>";
}
/* 棚が見えたら、本が下から差し込まれる（大学のページだけ・1回だけ） */
function rise() {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("rise"); io.unobserve(e.target); setTimeout(function () { e.target.classList.remove("rise"); }, 1100); } }); }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".sh").forEach(function (s) { io.observe(s); });
}
var spyIO = null, GS = [], BIG = [];
function spy() {
  if (spyIO) spyIO.disconnect(); if (!("IntersectionObserver" in window)) return;
  spyIO = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) tab(+e.target.id.slice(1)); else if (US && e.boundingClientRect.top > 0) tab(GS.indexOf(groupOf(BIG[Math.round(US.v)].u))); }); }, { rootMargin: "-90px 0px -60% 0px" });
  document.querySelectorAll(".grp").forEach(function (s) { spyIO.observe(s); });
}

/* ---------- 移る：函の絵が、大学のページの大きな絵になる（使えるブラウザだけ） ---------- */
var topY = 0;
function move() {
  var r = route(), was = S.uni, from = !was && r.u ? document.querySelector('.bx[data-uni="' + CSS.escape(r.u) + '"] .art') : null;
  if (!was && r.u) { topY = window.scrollY; if (US) BIG.forEach(function (x, i) { if (x.u === r.u && Math.round(US.v) !== i && document.activeElement && document.activeElement.id === "q") topY = US.at(i); }); }
  closeBook(true);
  var draw = function () {
    if (from) from.style.viewTransitionName = "";
    if (r.u) { S.q = ""; $("q").value = ""; $("search").classList.remove("has"); }
    S.uni = r.u; S.fac = r.f; render();
    if (!r.u) { jump(topY); if (was) { var b = document.querySelector('.bx[data-uni="' + CSS.escape(was) + '"]'); if (b) { b.querySelector(".art").style.viewTransitionName = "uni"; setTimeout(function () { b.querySelector(".art").style.viewTransitionName = ""; }, 700); b.focus({ preventScroll: true }); } } }
    else if (!toFac()) jump(0);
  };
  if (document.startViewTransition && S.ready && !matchMedia("(prefers-reduced-motion:reduce)").matches) { if (from) from.style.viewTransitionName = "uni"; document.startViewTransition(draw); } else draw();
}
function toFac() { if (!S.fac) return false; var s = Array.prototype.filter.call(document.querySelectorAll(".sh"), function (x) { return x.getAttribute("data-f") === S.fac; })[0]; if (!s) return false; s.classList.add("hit"); jump(s.getBoundingClientRect().top + window.scrollY - 24 - TOP); return true; }

/* ---------- 1冊を棚から抜く ---------- */
var cur = null, bookIx = 0;
/* 表紙：帯（THINKING 徹底解説）→ 絵 → 大学 → 学部 → 年度と科目 */
function cover(it, cls) {
  return '<div aria-hidden="true" class="b3' + (it.plan ? " plan" : "") + (cls || "") + '"><div class="sd"></div><div class="fr"><div class="sr1"><span class="num">THINKING</span><span>徹底解説</span></div>' + art(it.u) + '<div class="ti"><span class="un">' + esc(it.u) + '</span><b class="' + (fname(it.f).length > 11 ? "l" : fname(it.f).length > 7 ? "m" : "") + '">' + fhtml(it.f) + '</b><span class="yr"><span><span class="num">' + esc(it.y) + "</span>年度</span><span>" + (it.plan ? "公開予定" : esc(subj(it).length > 5 ? "英語" : subj(it))) + "</span></span>"+ "</div></div></div>";
}
function sibs(ix) { var a = S.all[ix]; return S.all.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) { return x.it.u === a.u && x.it.f === a.f; }).sort(function (x, y) { return y.it.y - x.it.y; }); }
function turn(d) {   // d＝1：古い年度へ／-1：新しい年度へ
  var l = sibs(bookIx), k = l.map(function (x) { return x.i; }).indexOf(bookIx) + d; if (!l[k]) return false;
  var b = document.querySelector('[data-ix="' + l[k].i + '"]'); if (cur) cur.classList.remove("out"); openBook(l[k].i, b || cur, d); return true;
}
function drag(st) {
  var x0 = null, dx = 0, b = st.querySelector(".b3");
  st.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) return; x0 = e.clientX; dx = 0; st.setPointerCapture(e.pointerId); b.style.animation = "none"; b.style.transition = "none"; });
  st.addEventListener("pointermove", function (e) { if (x0 === null) return; dx = e.clientX - x0; b.style.transform = "translateX(" + dx * .35 + "px) rotateY(" + Math.max(-70, Math.min(88, 26 + dx * .45)) + "deg) rotateX(2deg)"; });
  var up = function () { if (x0 === null) return; x0 = null; if (Math.abs(dx) > 56 && turn(dx < 0 ? 1 : -1)) return; b.style.transition = "transform .5s cubic-bezier(.2,.8,.2,1)"; b.style.transform = ""; };
  st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
}
function openBook(ix, btn, d) {
  var it = S.all[ix]; if (!it) return; cur = btn; bookIx = ix; btn.classList.add("out");
  var c = col(it.u), sc = it.sc || "", sh = $("sheet"), v = $("veil");
  var l = sibs(ix), yrs = l.length < 2 ? "" : '<div class="yrs">' + l.map(function (x) { return '<button type="button" data-yr="' + x.i + '"' + (x.i === ix ? ' aria-current="true"' : "") + ' aria-label="' + x.it.y + "年度" + (x.it.plan ? "（公開予定）" : "") + '">' + x.it.y + "</button>"; }).join("") + "</div>";
  sh.style.setProperty("--c", c);
  if (!d) sh.className = "sheet";
  sh.innerHTML = '<button type="button" class="cls" data-close aria-label="閉じる"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>'
    + '<div class="stage">' + cover(it, d ? d > 0 ? " nx" : " pv" : "") + yrs + "</div>"
    + '<div class="info"><p class="u">' + esc(it.u) + "　" + fhtml(it.f) + '</p><h2 id="shT">' + n(esc(it.y)) + "年度 " + esc(subj(it)) + "</h2>"
    + (it.plan
      ? '<div class="pm"><b>noteでの公開前でも、ご相談いただけます。</b><p>THINKINGの塾生は、このシリーズを受験勉強で先に使っています。noteでの一般公開は順に進めているため、しばらく時間がかかることがあります。</p><p>試験が近いなど、至急必要な方は公式LINEでお知らせください。この年度を先にお渡しできるか、確認してお返事します。</p></div><a class="go ln" href="' + esc(LINE) + '" target="_blank" rel="noopener">至急ほしいとLINEで伝える</a><button type="button" class="rq" data-rq="' + ix + '">急がないので、公開されたら知らせてほしい</button>'
      : '<ul class="facts">' + (it.q ? "<li><span>問題数</span><b>全" + esc(it.q) + "問</b></li>" : "") + (sc ? "<li><span>扱う範囲</span><b>" + esc(sc) + "</b></li>" : "") + "<li><span>中身</span><div>正解の根拠、ほかの選択肢がなぜ違うか、長文の全訳</div></li></ul>"
        + '<a class="go" href="' + esc(it.url) + '" target="_blank" rel="noopener">note で読む<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg></a><p class="n">有料の記事です。無料で読める部分もあります。</p>')
    + "</div>";
  drag(sh.querySelector(".stage"));
  show();
}
function closeBook(now) {
  var sh = $("sheet"), v = $("veil"); if (sh.hidden) return;
  sh.classList.remove("on"); v.classList.remove("on"); document.body.style.overflow = "";
  var b = cur; cur = null; if (b) { b.classList.remove("out"); if (!now) b.focus({ preventScroll: true }); }
  setTimeout(function () { if (!cur) { sh.hidden = v.hidden = true; } }, now ? 0 : 420);
}
/* ---------- 大学名の一覧：どこからでも、押した大学のページへ1回で移る ---------- */
function picker(btn) {
  closeBook(true); cur = btn; var all = unis(S.all), sh = $("sheet");
  var chip = function (g) { return '<button type="button" class="pu' + (g.n ? "" : " pl") + '" data-uni="' + esc(g.u) + '" aria-label="' + esc(g.u + (g.n ? "" : "（公開予定）")) + '" style="--c:' + col(g.u) + '"' + (g.u === S.uni ? ' aria-current="page"' : "") + ">" + esc(short(g.u)) + "</button>"; };
  var row = function (us) { return '<div class="pr">' + us.map(chip).join("") + "</div>"; };
  sh.className = "sheet fm pk"; sh.innerHTML = '<button type="button" class="cls" data-close aria-label="閉じる"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>'
    + '<h2 id="shT">大学をえらぶ</h2><label class="search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg><input id="pq" type="search" placeholder="例：千葉、阪大、国公立" autocomplete="off" enterkeyhint="go" aria-label="大学名でさがす"></label>'
    + '<div class="key"><span><i></i>いま読める</span><span class="h"><i></i>公開予定だけ</span></div><div id="pl"></div>';
  var draw = function () {
    var w = $("pq").value.trim(), f = inGroup(w), x = norm(NICK[norm(w)] || w).replace(/大学$/, "");
    ALIAS.forEach(function (a) { if (x === norm(a[0])) x = norm(a[1]); });
    var us = all.filter(function (g) { return !w || (f ? f(g.u) : norm(g.u).indexOf(x) >= 0); });
    var out = GROUPS.map(function (k) { return k[0]; }).concat("その他").map(function (k) {
      var a = us.filter(function (g) { return groupOf(g.u) === k; }); if (!a.length) return "";
      return "<h3>" + esc(k) + "</h3>" + (k !== "国公立" ? row(a) : AREA.map(function (r) { var b = a.filter(function (g) { return r[1].indexOf(g.u) >= 0; }); return b.length ? "<h4>" + esc(r[0]) + "</h4>" + row(b) : ""; }).join(""));
    }).join("");
    $("pl").innerHTML = (out || '<p class="no0">「' + esc(w) + '」は、まだありません。</p>') + '<button type="button" class="lk" data-rq>ここにない大学をリクエストする</button>';
  };
  $("pq").addEventListener("input", draw);
  $("pq").addEventListener("keydown", function (e) { if (e.key !== "Enter" || e.isComposing) return; var b = $("pl").querySelectorAll("[data-uni]"); if (b.length === 1) b[0].click(); else this.blur(); });
  draw(); show(); sh.scrollTop = 0; if (matchMedia("(hover:hover)").matches) $("pq").focus({ preventScroll: true });
}
/* ---------- リクエスト：この場で「解説リクエスト」タブに入る → 受付番号を LINE で送ってもらうと、できた時に知らせられる ---------- */
var OA = "https://line.me/R/oaMessage/%40499yrupi/?text=";
function askForm(pre, btn) {
  closeBook(true); cur = btn; pre = pre || {};
  var sh = $("sheet"), v = $("veil"), us = unis(S.all).map(function (g) { return g.u; }).concat(["東京大学", "京都大学", "東京科学大学", "上智大学", "東京理科大学"]).filter(function (u, i, a) { return a.indexOf(u) === i; });
  var chips = function (name, type, a, on) { return '<div class="ch">' + a.map(function (x) { return '<label><input type="' + type + '" name="' + name + '" value="' + esc(x[0]) + '"' + (String(on) === String(x[0]) ? " checked" : "") + "><span>" + esc(x[1]) + "</span></label>"; }).join("") + "</div>"; };
  sh.className = "sheet fm"; sh.innerHTML = '<button type="button" class="cls" data-close aria-label="閉じる"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>'
    + '<form novalidate><h2 id="shT">作ってほしい過去問</h2><p class="ld">候補にない大学・学部・年度も、書いて送れます。</p>'
    + '<div class="fd"><label for="rU">大学</label><input id="rU" name="u" type="text" list="dU" maxlength="30" autocomplete="off" placeholder="例：早稲田大学" value="' + esc(pre.u || "") + '"><datalist id="dU">' + us.map(function (u) { return '<option value="' + esc(u) + '">'; }).join("") + "</datalist></div>"
    + '<div class="fd"><label for="rF">学部・日程</label><input id="rF" name="f" type="text" list="dF" maxlength="40" autocomplete="off" placeholder="例：商学部、全学部日程" value="' + esc(pre.f ? fname(pre.f) : "") + '"><datalist id="dF"></datalist></div>'
    + '<fieldset class="fd"><legend>年度<small>8つまで。決まっていなければ空のままで送れます</small></legend>' + chips("y", "checkbox", [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017].concat(pre.y && +pre.y < 2017 ? [+pre.y] : []).map(function (y) { return [y, y]; }).concat([["etc", "ほかの年度"]]), pre.y) + '<div class="yo" id="yo" hidden><input id="rY" name="yo" type="text" maxlength="40" autocomplete="off" placeholder="例：2015年度、2012〜2016年度" aria-label="ほかの年度"></div></fieldset>'
    + '<fieldset class="fd"><legend>学年</legend>' + chips("g", "radio", [["高3", "高3"], ["高2", "高2"], ["高1", "高1"], ["既卒", "既卒"], ["保護者", "保護者"], ["その他", "その他"]]) + "</fieldset>"
    + '<div class="fd"><label for="rL">LINEの名前</label><input id="rL" name="l" type="text" maxlength="30" autocomplete="off" placeholder="例：たろう" aria-describedby="rLh"><p class="fh" id="rLh">LINEに表示されている名前を、そのまま入れてください。<b>入力がない場合、公開のお知らせはできません。ご了承ください。</b></p><p class="fh">お知らせは公式LINEから送ります。まだの方は、先に追加をお願いします。<a href="' + esc(LINE) + '" target="_blank" rel="noopener">公式LINEを追加する</a></p></div>'
    + '<div class="fd"><label for="rM">くわしい希望<small>なくても送れます</small></label><textarea id="rM" name="m" maxlength="240" placeholder="例：英作文の採点基準がほしい。1月中に2年分解きたい"></textarea></div><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true">'
    + '<div class="hv" id="hv"></div><p class="er" id="er" role="alert"></p><button type="submit" class="go" style="width:100%">この内容で送る</button></form>';
  var f = sh.querySelector("form"), T = Date.now();
  var get = function () { var d = new FormData(f), y = d.getAll("y"); return { u: fullUni(String(d.get("u")).trim(), us), f: String(d.get("f")).trim(), y: y.filter(function (q) { return q !== "etc"; }).map(Number), etc: y.indexOf("etc") >= 0, yo: y.indexOf("etc") >= 0 ? String(d.get("yo")).trim() : "", g: d.get("g") || "", l: String(d.get("l")).trim(), m: String(d.get("m")).trim(), hp: d.get("hp") || "" }; };
  var fresh = function () {
    var x = get(), g = unis(S.all).filter(function (q) { return norm(q.u).replace(/大学$/, "") === norm(x.u).replace(/大学$/, ""); })[0];
    $("dF").innerHTML = g ? g.fo.map(function (k) { return '<option value="' + esc(fname(k)) + '">'; }).join("") : "";
    // もう読める年度を選んでいたら、待たせずにその本へ
    var hits = g ? S.items.filter(function (it) { return it.u === g.u && norm(fname(it.f)) === norm(x.f) && x.y.indexOf(+it.y) >= 0; }) : [];
    $("hv").innerHTML = hits.map(function (it) { return '<button type="button" data-ix="' + S.all.indexOf(it) + '">' + esc(it.y) + "年度は、もう読めます。見る</button>"; }).join("<br>");
  };
  f.addEventListener("input", function (e) {
    if (e.target.value === "etc" && e.target.name === "y") { $("yo").hidden = !e.target.checked; if (e.target.checked) $("rY").focus({ preventScroll: true }); }
    $("er").textContent = ""; fresh();
  });
  f.addEventListener("submit", function (e) {
    e.preventDefault(); var x = get(), b = f.querySelector("[type=submit]"), bad = x.u.length < 2 ? ["大学を入れてください。", "rU"] : !x.f ? ["学部・日程を入れてください。", "rF"] : x.etc && !x.yo ? ["ほかの年度を書いてください。", "rY"] : x.y.length > 8 ? ["年度は8つまでにしてください。", ""] : !x.g ? ["学年を選んでください。", ""] : null;
    if (bad) { $("er").textContent = bad[0]; if (bad[1]) $(bad[1]).focus(); return; }
    b.disabled = true; b.textContent = "送っています…";
    var ok = function (no) { done(x, no); }, ng = function () { b.disabled = false; b.textContent = "もう一度送る"; $("er").textContent = "送れませんでした。通信の状態を確かめて、もう一度押してください。"; };
    if (MOCK) return setTimeout(function () { MOCK === "ng" ? ng() : ok("1024"); }, 300);
    // Content-Type を付けない（text/plain のまま）。付けると CORS の事前確認で GAS が失敗する
    fetch(GAS_URL, { method: "POST", body: JSON.stringify({ action: "kreq", u: x.u, f: x.f, y: x.y, g: x.g, l: x.l, m: (x.yo ? "【ほかの年度】" + x.yo + (x.m ? "　" : "") : "") + x.m, hp: x.hp, id: T + "-" + Math.random().toString(36).slice(2, 8), src: TANA.getAttribute("data-src") }) }).then(function (r) { return r.json(); }).then(function (r) { r && r.status === "ok" && r.no ? ok(r.no) : ng(); }).catch(ng);
  });
  fresh(); show();
}
/* 受付票：送った内容の控えと、LINE に入る文をそのまま見せる。LINE の文は、受け取る側がひと目で処理できる並び（見出し→番号→内容→お願い）。変えたら、公式LINEの返信文も合わせる */
function done(x, no) {
  var ys = x.y.map(function (y) { return y + "年度"; }).concat(x.yo ? [x.yo] : []).join("、") || "指定なし";
  var rows = [["大学", x.u], ["学部・日程", x.f], ["年度", ys], ["学年", x.g]].concat(x.l ? [["LINEの名前", x.l]] : [], x.m ? [["くわしい希望", x.m.replace(/\s+/g, " ")]] : []);
  var msg = "【過去問解説のリクエスト】\n受付番号：" + no + "\n\n" + rows.map(function (r) { return r[0] + "：" + r[1]; }).join("\n") + "\n\n公開されたら、このLINEで知らせてください。\nよろしくお願いいたします。";
  $("sheet").innerHTML = '<button type="button" class="cls" data-close aria-label="閉じる"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><div class="done"><h2 id="shT"><span class="nw">リクエストを</span><wbr><span class="nw">受け付けました。</span></h2>'
    + '<div class="tk"><p class="no"><span>受付番号</span>' + n(esc(no)) + '<time>' + new Date().toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "numeric", day: "numeric" }) + "</time></p><dl>" + rows.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl></div>"
    + '<h3 class="nx">公開のお知らせを受け取る</h3><p>' + (x.l ? "公式LINEに受付番号を送ると、公開した時にそのトークへお知らせします。下の文が入った状態で開くので、送信を押すだけです。" : "<b>LINEの名前の入力がないため、このままではお知らせできません。</b>ご希望の方は、公式LINEを追加して、受付番号の入った下の文を送ってください。") + '</p>'
    + '<div class="ms"><p id="ms">' + esc(msg) + "</p></div>"
    + '<a class="go ln" href="' + esc(OA + encodeURIComponent(msg)) + '" target="_blank" rel="noopener">LINEで受付番号を送る</a><button type="button" class="cp" id="cp">文をコピーする</button><p class="n2">パソコンの方・LINEが開かない方は、文をコピーして<a href="' + esc(LINE) + '" target="_blank" rel="noopener">公式LINE</a>に貼りつけてください。お知らせがいらない時は、このまま閉じて大丈夫です。</p></div>';
  $("cp").addEventListener("click", function () {
    var b = this, ok = function () { b.textContent = "コピーしました"; b.classList.add("ok"); setTimeout(function () { b.textContent = "文をコピーする"; b.classList.remove("ok"); }, 2400); };
    var old = function () { var g = document.createRange(), q = getSelection(); g.selectNodeContents($("ms")); q.removeAllRanges(); q.addRange(g); try { if (document.execCommand("copy")) { q.removeAllRanges(); return ok(); } } catch (e) {} b.textContent = "文を長押しして、コピーしてください"; };   // だめな時は、文を選んだ状態で残す
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(ok, old); else old();
  });
  $("sheet").scrollTop = 0; $("sheet").focus({ preventScroll: true });
}
function show() { var sh = $("sheet"), v = $("veil"); sh.hidden = v.hidden = false; document.body.style.overflow = "hidden"; void sh.offsetWidth; sh.classList.add("on"); v.classList.add("on"); sh.focus({ preventScroll: true }); }
function showError() {
  S.ready = false; $("nav").hidden = true;
  $("list").innerHTML = '<div class="wrap msg"><b>一覧を読み込めませんでした</b><p>通信の状態を確かめて、もう一度お試しください。</p><button type="button" class="go" id="retry" style="width:100%">もう一度読み込む</button></div>';
  $("retry").onclick = function () { MOCK = ""; $("mock").innerHTML = ""; $("list").innerHTML = '<div class="wrap sk"><i></i><i></i></div>'; start(); };
}

/* ---------- 操作 ---------- */
document.addEventListener("click", function (e) {
  var t = e.target, x;
  if ((x = t.closest("[data-to]"))) US.go(+x.getAttribute("data-to"));
  else if ((x = t.closest("[data-yr]"))) { var to = +x.getAttribute("data-yr"); if (to !== bookIx) { var o = sibs(bookIx).map(function (q) { return q.i; }), dd = o.indexOf(to) > o.indexOf(bookIx) ? 1 : -1; if (cur) cur.classList.remove("out"); openBook(to, document.querySelector('[data-ix="' + to + '"]') || cur, dd); } }
  else if ((x = t.closest("[data-ix]"))) openBook(+x.getAttribute("data-ix"), x);
  else if ((x = t.closest("[data-uni]"))) { var hs = "#/u/" + encodeURIComponent(x.getAttribute("data-uni")); if (location.hash === hs) { closeBook(true); jump(0); } else location.hash = hs; }
  else if ((x = t.closest("[data-pick]"))) picker(x);
  else if ((x = t.closest("[data-tof]"))) { var a = document.querySelector('.sh[data-f="' + CSS.escape(x.getAttribute("data-tof")) + '"]'); if (a) window.scrollTo({ top: a.getBoundingClientRect().top + window.scrollY - 24 - TOP, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth" }); }
  else if ((x = t.closest("[data-rq]"))) { var it = S.all[+x.getAttribute("data-rq")], has = x.getAttribute("data-rq") !== ""; askForm(has && it ? it : { u: S.uni }, has ? cur || x : x); }
  else if (t.closest("[data-back]")) location.hash = "";
  else if (t.closest("[data-close]") || t.id === "veil") closeBook();
  else if ((x = t.closest("[data-g]"))) { if (S.q) { S.q = ""; $("q").value = ""; $("search").classList.remove("has"); render(); } var gi = +x.getAttribute("data-g"), s = $("g" + gi), at = -1; BIG.forEach(function (b, i) { if (at < 0 && groupOf(b.u) === GS[gi]) at = i; }); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 40 - TOP, behavior: "instant" }); else if (at >= 0) US.go(at); }
});
document.addEventListener("keydown", function (e) {
  var sh = $("sheet"); if (sh.hidden) return;
  if (e.key === "Escape") return closeBook();
  if (!sh.classList.contains("fm")) { if (e.key === "ArrowRight") turn(1); if (e.key === "ArrowLeft") turn(-1); }
  if (e.key === "Tab") { var f = sh.querySelectorAll("button,a[href],input:not(.hp),textarea"), a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === sh)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
});
window.addEventListener("hashchange", move);
var qt = 0;
$("q").addEventListener("input", function () { var v = this.value; $("search").classList.toggle("has", !!v); clearTimeout(qt); qt = setTimeout(function () { S.q = v.trim(); render(); }, 140); });
$("qx").addEventListener("click", function (e) { e.preventDefault(); $("q").value = ""; $("search").classList.remove("has"); S.q = ""; render(); $("q").focus(); });
if ($("topLine")) $("topLine").href = LINE; $("moreLine").href = LINE;
(function () { var r = route(); S.uni = r.u; S.fac = r.f; })();
if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { $("fab").classList.toggle("off", es[es.length - 1].isIntersecting || es[es.length - 1].boundingClientRect.top < 0); }).observe(document.querySelector(".more"));
pin($("how"), 5, drawHow); start(); if (S.fac && S.ready) toFac();
