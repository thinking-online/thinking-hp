/**
 * note の売上通知を、THINKING の受け口に渡す（2026/12/23）
 *   見せ方・累計・Slack への送信は、thinking-hp の netlify/functions/note-sales.mjs と netlify/lib/uriage.mjs。形を直す時は、そちらだけを直す（ここは貼りかえない）。
 *   コード.gs の salesSlackSend_ は salesSlackSendOld_ に名前を変えて残す。受け口につながらない時は、前の形で送る（売れた知らせを落とさない）。
 * スクリプト プロパティ NOTE_SALES_KEY … 合いことば（Netlify の環境変数と同じ物。コードには書かない）
 */
var TSUCHI_URL = 'https://thinking-online.com/.netlify/functions/note-sales';

/** 売れた物を知らせる（salesRun_ から呼ばれる） */
function salesSlackSend_(items, sh) {
  if (!items || !items.length) return;
  var rest = items;
  try { rest = tsuchiTell_(items, sh); } catch (e) { console.error('新しい通知につながりませんでした。前の形で送ります'); }
  if (rest.length) salesSlackSendOld_(rest, sh);
}

/** 受け口に渡す。通知できなかった物を返す */
function tsuchiTell_(items, sh) {
  var props = PropertiesService.getScriptProperties();
  var skip = String(props.getProperty('SLACK_SKIP_KINDS') || '').split(/[,、\s]+/).filter(String);
  var news = items.filter(function (it) { return it.row && skip.indexOf(it.kind) < 0; });
  if (!news.length) return items;
  var d = tsuchiPost_(sh, news.map(function (it) { return { id: it.row.p.orderId, buyer: it.buyer || '' }; }));
  var told = {}; (d.told || []).forEach(function (id) { told[id] = 1; });
  return items.filter(function (it) { return !(it.row && told[String(it.row.p.orderId).toLowerCase()]); });
}

/** 売上シートの全部（注文ID・題・金額・日時・マガジンか）と、いま売れた物を送る。買った人の名前は、いま売れた物だけ */
function tsuchiPost_(sh, news) {
  var key = PropertiesService.getScriptProperties().getProperty('NOTE_SALES_KEY');
  if (!key) throw new Error('NOTE_SALES_KEY がありません');
  var last = sh.getLastRow(), rows = last > 1 ? sh.getRange(2, 1, last - 1, SALES.HEAD.length).getValues() : [];
  var all = rows.filter(function (r) { return r[0] && typeof r[0].getTime === 'function' && r[1]; })
    .map(function (r) { return [String(r[8] || ''), String(r[1]), salesAmount_(r[7]), r[0].toISOString(), r[2] === SALES.MAGAZINE]; });
  var res = UrlFetchApp.fetch(TSUCHI_URL, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ key: key.trim(), all: all, news: news }), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('受け口の返事 ' + res.getResponseCode());
  return JSON.parse(res.getContentText());
}

/** つながったかを確かめる（手で1回動かす。Slack には何も出ない・シートも書きかえない） */
function tsuchiTest() {
  var d = tsuchiPost_(salesSheet_(salesBook_()), []);
  console.log('つながりました。売上 ' + d.count + '件を渡しました');
}
