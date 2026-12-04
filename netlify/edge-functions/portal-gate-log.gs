/**
 * 共通テスト英語R 可視化リーディング ポータル — アクティベーション記録（Google Apps Script）
 *
 * 役割：合言葉が通るたびに Netlify の Edge Function から送られてくる記録を、
 *       スプレッドシートに1行ずつ残し、日ごとの件数を自動で集計する。
 *       note の販売数と見比べて、合言葉の又貸しが起きていないかを見るためのもの。
 *
 * 設置手順（5分）
 *   1. 新しいスプレッドシートを作る（名前の例：【共テRポータル】アクティベーション記録）
 *   2. 拡張機能 → Apps Script → このコードを全部貼る → 保存
 *   3. 下の LOG_TOKEN を、Netlify の環境変数 PORTAL_LOG_TOKEN と同じ文字列にする
 *   4. デプロイ → 新しいデプロイ → 種類「ウェブアプリ」
 *        次のユーザーとして実行：自分 ／ アクセスできるユーザー：全員
 *      → 表示された URL を Netlify の環境変数 PORTAL_LOG_URL に入れる
 *   5. Netlify を再デプロイ。合言葉を1回通して、シートに行が増えれば完了
 *
 * 見方
 *   「記録」タブ：1行＝1回のアクティベーション（端末1台につき180日に1回）
 *   「日別」タブ：日付ごとの件数。note の販売数より明らかに多い日が続いたら又貸しのサイン
 */

var LOG_TOKEN = "ここをNetlifyのPORTAL_LOG_TOKENと同じにする";

function doPost(e) {
  var out = ContentService.createTextOutput().setMimeType(ContentService.MimeType.JSON);
  try {
    var body = JSON.parse(e.postData.contents || "{}");
    if (!LOG_TOKEN || body.token !== LOG_TOKEN) return out.setContent(JSON.stringify({ status: "unauthorized" }));
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName("記録") || setup_(ss);
    var t = body.time ? new Date(body.time) : new Date();
    sh.appendRow([t, body.path || "", body.codeNo || "", body.device || "", body.app || "", body.ipHash || "", body.country || ""]);
    return out.setContent(JSON.stringify({ status: "ok" }));
  } catch (err) {
    return out.setContent(JSON.stringify({ status: "error", reason: String(err) }));
  }
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, time: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}

// 初回だけ呼ばれる。タブと見出し、日別集計の式を作る。手動で実行してもよい。
function setup_(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("記録");
  if (!sh) {
    sh = ss.insertSheet("記録");
    sh.appendRow(["日時", "開いたページ", "合言葉No", "端末", "アプリ", "端末の識別子", "国", "日付"]);
    sh.getRange("H2").setFormula('=ARRAYFORMULA(IF(A2:A="", , INT(A2:A)))');
    sh.getRange("A:A").setNumberFormat("yyyy/mm/dd hh:mm");
    sh.getRange("H:H").setNumberFormat("yyyy/mm/dd");
    sh.setFrozenRows(1);
    sh.getRange("1:1").setFontWeight("bold");
  }
  var d = ss.getSheetByName("日別");
  if (!d) {
    d = ss.insertSheet("日別");
    d.getRange("A1:D1").setValues([["日付", "アクティベーション数", "うち別端末（識別子の種類）", "note販売数（手入力）"]]);
    d.getRange("A2").setFormula('=IFERROR(SORT(UNIQUE(FILTER(記録!H2:H, 記録!H2:H<>""))), )');
    d.getRange("B2").setFormula('=MAP(A2:A, LAMBDA(x, IF(x="", , COUNTIF(記録!H$2:H, x))))');
    d.getRange("C2").setFormula('=MAP(A2:A, LAMBDA(x, IF(x="", , COUNTUNIQUEIFS(記録!F$2:F, 記録!H$2:H, x))))');
    d.getRange("A:A").setNumberFormat("yyyy/mm/dd");
    d.setFrozenRows(1);
    d.getRange("1:1").setFontWeight("bold");
    d.getRange("F1").setValue("見方：B（アクティベーション数）が D（note販売数）の累計を大きく超えて増え続けるなら、合言葉が出回っている。Netlify の PORTAL_PASSCODES を差し替え、note 記事の合言葉を書き換える。");
  }
  var first = ss.getSheets()[0];
  if (first.getName() === "シート1" && first.getLastRow() === 0) ss.deleteSheet(first);
  return sh;
}

// メニューから手で初期化したいとき用
function onOpen() {
  SpreadsheetApp.getUi().createMenu("ポータル記録").addItem("タブを初期化", "setup_").addToUi();
}
