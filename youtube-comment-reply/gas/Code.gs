/**
 * コメント返信（YouTube「英語の王様」） — 過去問ポータルとは別のプログラム。
 * ポータルのプログラムに混ぜない（YouTube の許可を足すと、塾生のログインに影響するおそれがあるため）。
 *
 * 使う順番（上の関数名を選んで「実行」）
 *   A_はじめの確認   … 許可を出して、「英語の王様」として動けるか確かめる。何も送らない
 *   B_1件だけ送る    … OK にチェックした物を、上から1件だけ送る
 *   C_自動を始める   … 毎朝コメントを集める・10分ごとに OK の物を送る
 *   D_自動を止める   … 全部止める
 *
 * 送るのは「OK にチェックがある」「送り方が 確認してから／そのまま送れる」「送った日が空」の行だけ。
 * チェックしてから10分以上たち、その間に文が変わっていない時だけ送る（まちがえて押しても外せる）。
 * 送れたか分からない時は、自動で送り直さない（二重の返信を防ぐ）。
 */
var CFG = {
  SHEET_ID: '__SHEET_ID__',            // 本物は Drive の側だけに入れる（公開リポジトリに書かない）
  TAB: 'コメント返信',
  CHANNEL_ID: '__CHANNEL_ID__',
  FIRST: 7,                            // データの最初の行
  WAIT_MIN: 10,                        // チェックしてから送るまでに最低あける分
  MAX_PER_RUN: 5,
  MAX_PER_DAY: 30,
  LOOKBACK_DAYS: 14
};
// 列（1から）
var C = { STATE: 1, COMMENT: 2, REPLY: 3, CHECK: 4, OK: 5, WAY: 6, VIDEO: 7, LINK: 8, CAME: 9, SENT: 10, THREAD: 11, VID: 12, FIRST_DRAFT: 13, LOG: 14, CID: 15 };
var WIDTH = 15;
var HUMAN = /返金|返品|買った|買いました|購入|課金|届かな|届いてな|ダウンロードでき|見れな|見られな|抜けて|誤植|間違って|間違え?て(い)?る(と思|ので|けど|よ)|詐欺|訴|著作権|削除して|死にたい|消えたい|いじめ|電話番号|住所/;
var THANKS = /ありがと|了解|頑張り|がんばり|楽しみ|わかりました|分かりました/;

/* ---------- 人が押す物 ---------- */
function A_はじめの確認() {
  var sheet = 'OK', me = [], yt = 'OK';
  try { tab_(); } catch (e) { sheet = String(e.message || e); }
  try { me = myChannels_(); } catch (e) { yt = String(e.message || e); }
  var ours = isOurs_(me);
  console.log('① シート：' + sheet + '\n② YouTube：' + yt + '（いまのチャンネル：' + (me.map(function (x) { return x.title; }).join('・') || 'なし') + '）');
  if (sheet !== 'OK' || !ours) throw new Error('まだ送れません。この画面を、そのまま Claude に見せてください（何も送っていません）');
  console.log('準備OK：「英語の王様」として動けます。まだ何も送っていません');
}
function B_1件だけ送る() { withLock_(function () { console.log(send_({ limit: 1, noWait: true })); }); }
function C_自動を始める() {
  if (!isOurs_(myChannels_())) throw new Error('「英語の王様」として動けないので、始めません。A_はじめの確認 を先に。');
  clearTriggers_();
  ScriptApp.newTrigger('autoCollect').timeBased().everyDays(1).atHour(7).inTimezone('Asia/Tokyo').create();
  ScriptApp.newTrigger('autoSend').timeBased().everyMinutes(10).create();
  guide_('上から順に、コメントと返信文を読んで、よければ「OK」にチェック。チェックしない物は送られない。\nチェックした物は、10〜20分後に自動で送る（それまでにチェックを外せば止まる）。新しいコメントは毎朝7時台に入る。');
  withLock_(function () { console.log(collect_()); });
}
function D_自動を止める() {
  clearTriggers_();
  guide_('【停止中】自動の送信は止まっている。チェックしても送られない。\nいま送る時は「開く ↗」から返信文を貼って、「送った日」に日付を入れる。');
  console.log('止めました');
}

/* ---------- 時間で動く物 ---------- */
function autoCollect() { withLock_(collect_); }
function autoSend() { withLock_(function () { return send_({ limit: CFG.MAX_PER_RUN, noWait: false }); }); }

/* ---------- 送る ---------- */
function send_(opt) {
  var sh = tab_(), now = new Date(), n = 0, out = [], checked = false;
  var last = sh.getLastRow();
  for (var r = CFG.FIRST; r <= last && n < opt.limit; r++) {
    var v = row_(sh, r);
    if (!v[C.THREAD - 1] || v[C.OK - 1] !== true || v[C.SENT - 1] !== '') continue;
    if (v[C.WAY - 1] !== '確認してから' && v[C.WAY - 1] !== 'そのまま送れる') continue;
    var log = String(v[C.LOG - 1]), text = String(v[C.REPLY - 1]).trim();
    if (/^止めた/.test(log)) continue;
    var bad = badText_(text);
    if (bad) { log_(sh, r, '止めた：' + bad); continue; }
    // 前の回が途中で切れた行：届いたかを見るだけ。送り直さない
    if (/^送信中/.test(log)) {
      if (alreadySent_(v[C.THREAD - 1], text)) done_(sh, r, now, '送信済み（あとで確認）');
      else log_(sh, r, '止めた：送れたか分からない。YouTube で確かめる');
      continue;
    }
    if (!opt.noWait) {
      var key = hash_(text), m = log.match(/^受付 (\d+) (\S+)/);
      if (!m || m[2] !== key) { log_(sh, r, '受付 ' + now.getTime() + ' ' + key); continue; }
      if (now.getTime() - Number(m[1]) < CFG.WAIT_MIN * 60000) continue;
    }
    if (countToday_(now) >= CFG.MAX_PER_DAY) { out.push('1日の上限'); break; }
    if (!checked) { if (!isOurs_(myChannels_())) throw new Error('「英語の王様」として動けないので、送りません'); checked = true; }
    var th = thread_(v[C.THREAD - 1]);
    if (!th) { log_(sh, r, '止めた：コメントが見つからない（消えたかもしれない）'); continue; }
    if (hasSame_(th, text)) { done_(sh, r, now, '同じ返信がすでにある'); continue; }
    if (!needs_(th)) { log_(sh, r, '止めた：もう返信がある。足すなら手で送る'); continue; }
    // 送る直前に、もう一度その行を見る（人が直している途中・行が動いた時は送らない）
    var w = row_(sh, r);
    if (w[C.THREAD - 1] !== v[C.THREAD - 1] || w[C.OK - 1] !== true || String(w[C.REPLY - 1]).trim() !== text || w[C.WAY - 1] !== v[C.WAY - 1] || w[C.SENT - 1] !== '') continue;
    log_(sh, r, '送信中 ' + now.getTime());
    SpreadsheetApp.flush();
    n++;
    var res;
    try {
      res = YouTube.Comments.insert({ snippet: { parentId: String(v[C.THREAD - 1]), textOriginal: text } }, 'snippet');
    } catch (e) {
      log_(sh, r, '止めた：送れなかったかもしれない（' + String(e && e.message || e).slice(0, 80) + '）');
      continue;
    }
    addToday_(now);
    done_(sh, r, now, '送信済み ' + (res && res.id || ''));
    out.push(r + '行目');
  }
  return '送った：' + (out.join('・') || 'なし');
}
function badText_(t) {
  if (!t) return '返信文が空';
  if (t.length > 1000) return '返信文が長すぎる';
  if (/[［\[【](URL|要|未|仮|ここに)/.test(t)) return '返信文に下書きの目印が残っている';
  var urls = t.match(/https?:\/\/\S+/g) || [];
  if (urls.some(function (u) { return !/^https:\/\/(note\.com\/king_of_juken|thinking-online\.com)(\/|$)/.test(u); })) return 'うちのページではないリンクがある';
  return '';
}

/* ---------- 集める ---------- */
function collect_() {
  var sh = tab_(), last = sh.getLastRow(), open = {}, seen = {};
  if (last >= CFG.FIRST) sh.getRange(CFG.FIRST, 1, last - CFG.FIRST + 1, WIDTH).getValues().forEach(function (v) {
    if (!v[C.THREAD - 1]) return;
    seen[v[C.CID - 1] || v[C.THREAD - 1]] = true;
    if (!closed_(v)) open[v[C.THREAD - 1]] = true;
  });
  var since = Date.now() - CFG.LOOKBACK_DAYS * 86400000, token = null, add = [];
  for (var p = 0; p < 5; p++) {
    var q = { allThreadsRelatedToChannelId: CFG.CHANNEL_ID, order: 'time', maxResults: 100, textFormat: 'plainText' };
    if (token) q.pageToken = token;
    var res = YouTube.CommentThreads.list('snippet,replies', q), items = res.items || [];
    items.forEach(function (t) {
      var th = fromThread_(t), c = needs_(th);
      if (!c || c.at < since || !th.videoId) return;
      if (seen[c.id] || open[th.id]) return;
      if (c.id !== th.id && c.text.length <= 30 && !/[?？]/.test(c.text) && THANKS.test(c.text)) return;   // 返信へのお礼だけ
      seen[c.id] = true; add.push({ th: th, c: c });
    });
    token = res.nextPageToken;
    if (!token || !items.length || Date.parse(items[items.length - 1].snippet.topLevelComment.snippet.publishedAt) < since) break;
  }
  if (add.length) {
    var titles = titles_(add.map(function (x) { return x.th.videoId; }));
    add.sort(function (a, b) { return b.c.at - a.c.at; });
    sh.insertRowsBefore(CFG.FIRST, add.length);
    var from = sh.getRange(CFG.FIRST + add.length, 1, 1, WIDTH + 1), to = sh.getRange(CFG.FIRST, 1, add.length, WIDTH + 1);   // P列（送信のメモ・数式）の見た目も
    from.copyTo(to, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    from.copyTo(to, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
    // A列（状態）と H列（リンク）は数式が出すので、書かない
    sh.getRange(CFG.FIRST, 2, add.length, 6).setValues(add.map(function (x) {
      var human = HUMAN.test(x.c.text), re = x.c.id !== x.th.id;
      return [safe_(x.c.text.slice(0, 600)) + (re ? '\n（こちらの返信への再質問）' : ''), '', human ? '・苦情や個人的な相談かもしれない。人が見て返す' : '・返信文を準備中', false, human ? '人が返す' : '確認してから', safe_(short_(titles[x.th.videoId] || ''))];
    }));
    sh.getRange(CFG.FIRST, 9, add.length, 7).setValues(add.map(function (x) { return [new Date(x.c.at), '', x.th.id, x.th.videoId, '', '', x.c.id]; }));
    sh.setRowHeights(CFG.FIRST, add.length, 140);
  }
  return '新しいコメント：' + add.length + '件';
}
function closed_(v) { return v[C.SENT - 1] !== '' || v[C.WAY - 1] === '返さない' || (v[C.WAY - 1] === '人が返す' && v[C.OK - 1] === true); }

/** 返信が要るコメント（最初に書いた人の、いちばん新しいコメント）。うちが後から返していれば null */
function needs_(th) {
  var ours = 0, latest = null;
  th.all.forEach(function (c) {
    if (c.author === CFG.CHANNEL_ID) ours = Math.max(ours, c.at);
    else if (c.author === th.asker && (!latest || c.at > latest.at)) latest = c;
  });
  return latest && latest.at > ours ? latest : null;
}
function fromThread_(t) {
  var top = one_(t.snippet.topLevelComment), rep = (t.replies && t.replies.comments || []).map(one_);
  if ((t.snippet.totalReplyCount || 0) > rep.length) rep = replies_(t.id);
  return { id: t.id, videoId: t.snippet.videoId, asker: top.author, all: [top].concat(rep) };
}
function one_(c) { var s = c.snippet; return { id: c.id, author: s.authorChannelId && s.authorChannelId.value || '', at: Date.parse(s.publishedAt), text: String(s.textOriginal || s.textDisplay || '') }; }
function replies_(id) {
  var out = [], token = null;
  do {
    var q = { parentId: id, maxResults: 100, textFormat: 'plainText' }; if (token) q.pageToken = token;
    var r = YouTube.Comments.list('snippet', q);
    out = out.concat((r.items || []).map(one_)); token = r.nextPageToken;
  } while (token);
  return out;
}
function thread_(id) {
  var r = YouTube.CommentThreads.list('snippet,replies', { id: id, textFormat: 'plainText' });
  return r.items && r.items[0] ? fromThread_(r.items[0]) : null;
}
function norm_(s) { return String(s).replace(/\s+/g, ''); }
function hasSame_(th, text) { return th.all.some(function (c) { return c.author === CFG.CHANNEL_ID && norm_(c.text) === norm_(text); }); }
function alreadySent_(id, text) { var th = thread_(id); return !!th && hasSame_(th, text); }
function titles_(ids) {
  var u = ids.filter(function (x, i) { return ids.indexOf(x) === i; }), m = {};
  for (var i = 0; i < u.length; i += 50) (YouTube.Videos.list('snippet', { id: u.slice(i, i + 50).join(',') }).items || []).forEach(function (v) { m[v.id] = v.snippet.title; });
  return m;
}
function short_(t) { return t.replace(/#\S+/g, '').replace(/【[^】]*】/g, function (m, i, s) { return s.replace(/【[^】]*】|#\S+/g, '').trim() ? '' : m; }).replace(/^コレできてたら天才。/, '').trim().slice(0, 40); }
function safe_(s) { return /^[=+\-@']/.test(s) ? "'" + s : s; }   // コメントが数式として動かないように

/* ---------- 小さい道具 ---------- */
function myChannels_() { return (YouTube.Channels.list('id,snippet', { mine: true }).items || []).map(function (c) { return { id: c.id, title: c.snippet && c.snippet.title }; }); }
function isOurs_(list) { return list.some(function (c) { return c.id === CFG.CHANNEL_ID; }); }
function tab_() {
  var sh = SpreadsheetApp.openById(CFG.SHEET_ID).getSheetByName(CFG.TAB);
  if (!sh) throw new Error('「' + CFG.TAB + '」タブがありません');
  var h = sh.getRange(CFG.FIRST - 1, 1, 1, WIDTH).getValues()[0];
  if (h[C.OK - 1] !== 'OK' || h[C.SENT - 1] !== '送った日' || h[C.THREAD - 1] !== 'コメントID' || h[C.LOG - 1] !== '送信の記録') throw new Error('列の並びが変わっているので止めました');
  return sh;
}
function row_(sh, r) { return sh.getRange(r, 1, 1, WIDTH).getValues()[0]; }
function log_(sh, r, s) { sh.getRange(r, C.LOG).setValue(s); }
function done_(sh, r, now, s) { sh.getRange(r, C.SENT).setValue(now); log_(sh, r, s); }
function guide_(s) { tab_().getRange(2, 1).setValue(s); }
function hash_(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
function dayKey_(d) { return 'sent_' + Utilities.formatDate(d, 'Asia/Tokyo', 'yyyyMMdd'); }
function countToday_(d) { return Number(PropertiesService.getScriptProperties().getProperty(dayKey_(d)) || 0); }
function addToday_(d) { PropertiesService.getScriptProperties().setProperty(dayKey_(d), String(countToday_(d) + 1)); }
function clearTriggers_() { ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); }); }
function withLock_(f) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) return;
  try { return f(); } finally { SpreadsheetApp.flush(); l.releaseLock(); }
}
