/**
 * 徹底解説シリーズの売上を、note の購入通知メールから【過去問ポータル】DB の「売上」タブに1購入1行で足す。
 * 設計と入れ方は kakomon-portal/開発ガイド.md §20。
 *
 * どこで動かすか（大事）
 *   メールを読めるのは、この GAS を動かしている Google アカウントの Gmail だけ。購入通知は「受験の王様」用の Gmail に届くので、
 *   このファイルは過去問ポータルの GAS（kakomon-portal/gas/・塾用アカウント・生徒のポータルの Webアプリ）には入れず、
 *   受験の王様のアカウントで作る小さな別の GAS（スタンドアロン）に貼る。理由：
 *   - ポータルの GAS に Gmail の権限を足すと、main に入って自動デプロイされた時点で、塾用アカウントが承認し直すまで
 *     生徒のポータル（Webアプリ）と1時間ごとのトリガーが止まるおそれがある。
 *   - 塾用アカウントで動かしても、受験の王様の Gmail は読めない。
 *   書き込み先のシートは、スクリプト プロパティ SALES_SHEET_ID（DB のシートID）で決める（IDは公開リポジトリに書かない）。
 *   SALES_SHEET_ID が空で、シートに紐づいた GAS として動いている時は、そのシートに書く。
 *
 * 動かす関数
 *   salesSetup()        最初に1回、エディタで実行（承認ボタンが出る）。「売上」タブを確かめ、5分ごとのトリガーを入れ、過去分の取り込みを始める。
 *   salesImportRecent() 5分ごと（トリガー）。ここ3日のメールを見て、まだ見ていないメールがあれば開き、まだない注文IDだけ足す。
 *                       新しいメールがない回は、シートを開かずにすぐ終わる（1日に使える実行時間を食わないため）。
 *                       前の版で入れた「1時間ごと」のトリガーは、新しいコードが最初に動いた時に自分で5分ごとに入れ替える（TRIGGER_VER）。
 *   salesRecoverRecentMagazines() 最近3日間のマガジンだけ再取り込み・通知する（注文IDで重複防止）。
 *   salesBackfill()     過去の全部のメール。1回20通まで、続きは1分後。APIの一時障害は2分後に同じページを再試行する。最初からやり直す時は salesBackfillRestart()。停止後の同じページからの再開は salesBackfillResume()。
 *
 * 決まり
 *   - 買った人の名前は読まない・書かない（個人情報。売上の記録に要らない）。メール本文もログに出さない。
 *   - 同じ注文IDは二重に足さない（「売上」タブの注文ID列で確かめる）。
 *   - 題の頭の【大学 学部 科目 年度】で「徹底解説」タブの A〜D列（大学・学部・日程・年度・科目）につなぐ。合わない題は区分「シリーズ外」。
 *   - 「売上」タブの値は GAS が足すだけ。まとめは「売上まとめ」タブの数式が計算する（金額を手で書く所を作らない）。
 *
 *   - 「売上」「売上まとめ」タブの下の空きが少なくなったら、1時間に1回ほど見て行を足す（「まだ売れていない本」の一覧が本の数だけ伸びるため）。
 *
 * マガジン・そのほかの課金（2026-12-20 追加）
 *   - マガジンの購入メールは形が違う：件名「<マガジン名>マガジンが購入されました！」、本文「◯◯さんが購入しました。」とマガジン名だけ。
 *     注文ID・金額・注文日時がない。そこで 注文ID＝「mail-」＋Gmail のメールID、日時＝メールを受け取った時刻、
 *     金額＝note の公開APIにあるそのマガジンの今の値段（見つからなければ空）で1行にする。区分は「マガジン」。
 *   - マガジンは note の差出人と専用の購入件名で判定する。本文の整形に依存しない（2026-12-20 修正）。
 *     金額は取り込み時の公開価格であり、購入時の実額ではない。取得できない場合は空欄にして後続の実行で再取得する。
 *   - 件名が「…が購入されました」で、マガジンでもない物（メンバーシップなど、形がまだわからない物）は区分「そのほかの課金」で入れる。
 *   - 課金らしいのに読めないメール（件名に 購入・サポート・メンバーシップ など）は、行にはせず Slack にだけ「読めない形」と知らせる。
 *
 * Slack への知らせ（2026-12-20 追加）
 *   - 5分ごとの取り込みで新しく足した行を、1行ずつ Slack に送る（過去分の取り込み salesBackfill では送らない）。
 *   - 送り先はスクリプト プロパティ SLACK_WEBHOOK_URL（Slack の Incoming Webhook の URL。秘密なのでリポジトリ・チャットに書かない）。
 *     なければ、ほかの名前のプロパティで値が https://hooks.slack.com/services/ で始まる物を使う。どれもなければ送らない。
 *   - SLACK_SKIP_KINDS（例「徹底解説,シリーズ外」）に書いた区分は送らない（ほかの仕組みが同じ物を知らせている間の二重を防ぐ）。
 *   - 見た目はこれまでの「note売上」の知らせと同じ（題・金額・買った人の表示名・日時、その月の累計と題ごとの一覧）。マガジンは大きい見出しで目立たせる。
 *     買った人の表示名は Slack の知らせにだけ出す（シート・ログには書かない）。
 *
 * シートにも Gmail にも触らない部分（salesParse_ ほか）は node kakomon-portal/tests/sales.test.js で確かめる。
 */

var SALES = {
  SHEET: '売上',
  KAISETSU_SHEET: '徹底解説',
  SUMMARY_SHEET: '売上まとめ',
  // 行の空きを保つ（「売上」は1購入1行で伸び、「売上まとめ」は いちばん下の「まだ売れていない本」の一覧が本の数だけ伸びる）。
  // 最後の値の下の空きが SPARE 行より少なくなったら、GROW 行を下に足す（1時間ごとの取り込みのたびに見る）
  SPARE: 50,
  GROW: 100,
  HEAD: ['注文日時', '記事の題', '区分', '大学', '学部・日程', '科目', '年度', '金額（円）', '注文ID', '取り込んだ日時'],
  SERIES: '徹底解説',
  OUTSIDE: 'シリーズ外',
  // 差出人は note のドメイン、本文に「を購入しました」「注文ID」。件名には頼らない。スクリプト プロパティ SALES_QUERY で上書きできる
  // 記事（本文に「を購入しました」「注文ID」）・マガジン（本文に「さんが購入しました」）・件名「…が購入されました」・サポートなど
  QUERY: 'from:(note.jp OR note.com) {("を購入しました" "注文ID") "さんが購入しました" "が購入されました" "サポートしました" "メンバーシップ"}',
  MAGAZINE: 'マガジン',
  OTHER: 'そのほかの課金',
  NOTE_CREATOR: 'king_of_juken',   // マガジンの値段を見る note のアカウント（公開の名前）
  // 課金らしい件名（読めない時に Slack で知らせる目印）
  CHARGE_RE: /購入|サポート|メンバーシップ|定期購読|課金|支払/,
  FROM_RE: /^[^\s<>@]+@(?:[a-z0-9-]+\.)*note\.(?:jp|com)$/i,
  RECENT: 'newer_than:3d',
  EVERY_MIN: 5,          // 取り込みの間隔（分）。メールが来てから、遅くともこの分数でシートに入る
  TRIGGER_VER: '5min',   // トリガーの入れ方を変えたら上げる（古いトリガーを消して入れ直す印）
  MAINT_MS: 3600000,     // 新しいメールがなくても、1時間に1回はつなぎ直し・行の空きの確かめをする
  BUDGET_MS: 270000,   // 4分半（6分の制限の前に止めて、続きは次に回す）
  PAGE: 100,
  READ_BATCH: 20,       // Gmail APIの1分あたりの上限を避けるため小分けに読む
  BACKFILL_RETRY_MS: 120000,
  BACKFILL_MAX_FAILURES: 5
};

/* ====================================================================
 * シートにも Gmail にも触らない部分（node で試せる）
 * ==================================================================== */

/** 下に足す行の数（0 なら足さない）。maxRows＝タブの行数、lastRow＝値が入っている最後の行 */
function salesRoomNeed_(maxRows, lastRow, spare, grow) {
  var free = maxRows - lastRow;
  if (free >= spare) return 0;
  return Math.max(grow, spare - free);
}

/** HTML の本文を、行の形を残した文字に直す */
function salesHtmlToText_(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|table|td)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(Number(n)); });
}

/** 行ごとに分け、前後の空白と空の行を落とす */
function salesLines_(text) {
  return String(text || '').replace(/\r\n?/g, '\n').split('\n')
    .map(function (s) { return s.replace(/[ 　]/g, ' ').trim(); })
    .filter(function (s) { return s !== ''; });
}

/** 見出し（「注文ID」など）の次の行。見出しと同じ行に「注文ID：…」と書かれていてもよい */
function salesAfter_(lines, label) {
  for (var i = 0; i < lines.length; i++) {
    var s = lines[i];
    if (s === label || s === label + '：' || s === label + ':') return lines[i + 1] || '';
    if (s.indexOf(label) === 0) {
      var rest = s.slice(label.length).replace(/^[\s:：]+/, '');
      if (rest) return rest;
    }
  }
  return '';
}

/**
 * 購入通知メールの本文（文字）から {title, orderId, at, y, m, d, hh, mm, amount} を取り出す。形が違う時は null。
 * 買った人の名前は返さない。
 */
function salesParse_(body) {
  var text = String(body || '');
  if (/<\/?(html|body|br|p|div|table|tr|td|a|span)\b/i.test(text)) text = salesHtmlToText_(text);
  var lines = salesLines_(text);
  if (!lines.length) return null;

  // 題：本文の頭「◯◯さんが「題」を購入しました！」。題の中に 」 があってもよいように、行の最後の「」を購入しました」まで取る
  var title = '';
  for (var i = 0; i < lines.length && !title; i++) {
    var m = lines[i].match(/さんが「(.+)」を購入しました/);
    if (m) title = m[1];
  }
  // 頭の行がない時は「購入された記事」の次の行（リンクの URL が付いていたら外す）
  if (!title) title = salesAfter_(lines, '購入された記事').replace(/\s*[<(（]?https?:\/\/\S+[>)）]?\s*$/, '');
  title = title.replace(/\s+/g, ' ').trim();

  var idLine = salesAfter_(lines, '注文ID');
  var id = (idLine.match(/\b([0-9a-f]{32})\b/i) || [])[1] || '';

  var dt = salesAfter_(lines, '注文日時').match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日\s*(\d{1,2})\s*時\s*(\d{1,2})\s*分/);

  var amLine = salesAfter_(lines, '金額');
  var am = amLine.match(/([\d,，]+)\s*円/) || amLine.match(/[¥￥]\s*([\d,，]+)/);

  if (!title || !id || !dt || !am) return null;
  var amount = Number(am[1].replace(/[,，]/g, ''));
  if (!isFinite(amount)) return null;
  var y = Number(dt[1]), mo = Number(dt[2]), d = Number(dt[3]), hh = Number(dt[4]), mm = Number(dt[5]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) return null;
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  return {
    title: title.slice(0, 300),
    orderId: id.toLowerCase(),
    at: y + '-' + p2(mo) + '-' + p2(d) + ' ' + p2(hh) + ':' + p2(mm),
    y: y, m: mo, d: d, hh: hh, mm: mm,
    amount: amount
  };
}

/**
 * 記事の形で読めない note のメールを、件名と本文から読む（マガジンなど）。読めなければ null。
 * subject＝件名、body＝本文の文字、ms＝受け取った時刻（ミリ秒）、mailId＝Gmail のメールID、priceOf＝名前→値段（なければ null を返す関数）
 * 返す物：salesParse_ と同じ形に kind（SALES.MAGAZINE か SALES.OTHER）を足した物。買った人の名前は返さない。
 */
function salesFromNote_(from) {
  var value = String(from || '').trim();
  var match = value.match(/<([^<>]+)>\s*$/);
  return SALES.FROM_RE.test(match ? match[1].trim() : value);
}

function salesMagazineSubject_(subject) {
  var sub = String(subject || '').replace(/\s+/g, ' ').trim();
  return sub.match(/^(.+?)\s*マガジン\s*が\s*購入\s*されました[！!]?$/);
}

function salesAmount_(value) {
  if (value == null || String(value).trim() === '') return null;
  var str = String(value).replace(/[,，]/g, '').trim();
  if (!/^\d+$/.test(str)) return null;
  var n = Number(str);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function salesParseOther_(subject, body, ms, mailId, priceOf) {
  var sub = String(subject || '').replace(/\s+/g, ' ').trim();
  var mag = salesMagazineSubject_(sub);
  var m = mag || sub.match(/^(.+?)が購入されました[！!]?$/);
  if (!m || !mailId || ms == null || String(ms).trim() === '' || !isFinite(Number(ms))) return null;
  var text = String(body || '');
  if (/<\/?(html|body|br|p|div|table|tr|td|a|span)\b/i.test(text)) text = salesHtmlToText_(text);
  // 呼出側で note の差出人を確認済み。マガジンは専用の購入件名が確定条件。
  // それ以外は従来どおり本文の購入確認も必要。
  if (!mag && !/さん\s*が\s*購入\s*しました/.test(text)) return null;
  var name = m[1].trim(), kind = mag ? SALES.MAGAZINE : SALES.OTHER;
  if (!name) return null;
  // 日本の時刻にする（Apps Script のタイムゾーンに頼らない）
  var j = new Date(Number(ms) + 9 * 3600000);
  var y = j.getUTCFullYear(), mo = j.getUTCMonth() + 1, d = j.getUTCDate(), hh = j.getUTCHours(), mm = j.getUTCMinutes();
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var price = kind === SALES.MAGAZINE && priceOf ? salesAmount_(priceOf(name)) : null;
  return {
    title: name.slice(0, 300),
    orderId: ('mail-' + mailId).toLowerCase(),
    at: y + '-' + p2(mo) + '-' + p2(d) + ' ' + p2(hh) + ':' + p2(mm),
    y: y, m: mo, d: d, hh: hh, mm: mm,
    amount: price != null && price > 0 ? price : '',
    kind: kind
  };
}

/**
 * マガジンの題から大学・学部・科目を読む（売上タブの D〜F 列用）。読めない所は空。
 * 例：「【明治 商学部 英語｜2022-2026】過去問解説5年分」「明治大学｜商学部・経営学部 併願対策パック」
 */
function salesMagazineParts_(title) {
  var full = { '早稲田': '早稲田大学', '慶應': '慶應義塾大学', '慶応': '慶應義塾大学', '明治': '明治大学', '立教': '立教大学',
    '青学': '青山学院大学', '青山学院': '青山学院大学', '中央': '中央大学', '法政': '法政大学', '上智': '上智大学' };
  var uni = function (u) { u = String(u || '').trim(); return full[u] || u; };
  var t = String(title || '');
  var a = t.match(/^【\s*(\S+)\s+(\S+)\s+(\S+?)\s*[｜|]/);
  if (a) return { u: uni(a[1]), f: a[2], k: a[3] };
  var b = t.match(/^([^｜|【】]+?)\s*[｜|]\s*(.+?)\s*(併願対策パック|パック)?$/);
  if (b) return { u: uni(b[1]), f: b[2].trim(), k: '' };
  return { u: '', f: '', k: '' };
}

/** 本文の頭の「◯◯さんが」から、買った人の表示名を取る（Slack の知らせだけに使う。シートには書かない）。なければ '' */
function salesBuyer_(body) {
  var text = String(body || '');
  if (/<\/?(html|body|br|p|div|table|tr|td|a|span)\b/i.test(text)) text = salesHtmlToText_(text);
  var lines = salesLines_(text);
  for (var i = 0; i < lines.length; i++) {
    var m = lines[i].match(/^(.{1,40}?)さんが(「|購入しました)/);
    if (m) return m[1].trim();
  }
  return '';
}

/** 長い題を、全角を2・半角を1と数えて width までに切る（はみ出したら …） */
function salesCut_(s, width) {
  s = String(s || '');
  var w = 0, out = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i), cw = /[ -~｡-ﾟ]/.test(c) ? 1 : 2;
    if (w + cw > width - 1 && i < s.length - 1) return out + '…';
    out += c; w += cw;
  }
  return out;
}

/**
 * その月の売上の一覧（題ごと・金額の多い順）を作る。rows＝[[注文日時(Date), 題, 区分, …, 金額]]、y・m＝その月。
 * 返す物：{count, total, avg, lines:[「  5,940円   3件   題…」]}
 */
function salesMonthTable_(rows, y, m) {
  var by = Object.create(null), count = 0, total = 0, unknown = 0, estimated = 0;
  (rows || []).forEach(function (r) {
    var at = r[0];
    if (!at || typeof at.getFullYear !== 'function' || at.getFullYear() !== y || at.getMonth() + 1 !== m) return;
    var amt = salesAmount_(r[7]), t = String(r[1] || '');
    if (!by[t]) by[t] = { t: t, sum: 0, n: 0, unknown: 0 };
    by[t].n++; count++;
    if (amt == null) { by[t].unknown++; unknown++; }
    else { by[t].sum += amt; total += amt; if (r[2] === SALES.MAGAZINE) estimated++; }
  });
  var list = Object.keys(by).map(function (k) { return by[k]; });
  list.sort(function (a, b) { return b.sum - a.sum || b.n - a.n; });
  var yen = function (n) { return Number(n).toLocaleString('ja-JP') + '円'; };
  var wid = Math.max.apply(null, [5].concat(list.map(function (o) { return yen(o.sum).length; })));
  var lines = list.map(function (o) {
    var a = o.unknown === o.n ? '金額不明' : yen(o.sum); while (a.length < wid) a = ' ' + a;
    var n = o.n + '件'; while (n.length < 3) n = ' ' + n;
    return a + '   ' + n + (o.unknown && o.unknown < o.n ? '（金額不明' + o.unknown + '件）' : '') + '   ' + salesCut_(o.t, 44);
  });
  var known = count - unknown;
  return { count: count, total: total, avg: known ? Math.round(total / known) : null, unknown: unknown, estimated: estimated, lines: lines };
}

/**
 * Slack に送る中身（Block Kit）。row＝足した1行、buyer＝表示名、month＝salesMonthTable_ の結果。
 * 記事はこれまでの「note売上」と同じ見た目。マガジンは単価が高いので、大きい見出しで目立たせる。
 */
function salesSlackPayload_(row, buyer, month) {
  var p = row.p, yen = function (n) { return Number(n).toLocaleString('ja-JP') + '円'; };
  var amt = p.amount === '' || p.amount == null ? '金額不明' : yen(p.amount);
  var md = String(p.m) + '/' + p.d + ' ' + (p.hh < 10 ? '0' : '') + p.hh + ':' + (p.mm < 10 ? '0' : '') + p.mm;
  var who = buyer ? buyer + ' さん' : '';
  var line = '*' + amt + '*' + (who ? '　·　' + who : '') + '　·　' + md;
  var mag = row.kind === SALES.MAGAZINE, other = row.kind === SALES.OTHER;
  var head = mag ? ':gem: マガジンが売れました！　' + amt : other ? ':sparkles: noteで課金がありました（' + row.kind + '）' : ':tada: noteの記事が売れました';
  var blocks = [];
  if (mag) {
    blocks.push({ type: 'header', text: { type: 'plain_text', text: head, emoji: true } });
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: ':books: *' + p.title + '*\n' + line + (p.amount === '' || p.amount == null ? '\n金額は取得でき次第、売上へ反映します。' : '\n金額はnoteの取得時の公開価格（推定）です。') } });
  } else {
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '*' + head + '*\n>' + p.title + '\n' + line } });
  }
  if (month && month.count) {
    blocks.push({ type: 'divider' });
    var cumulative = ':bar_chart: *' + p.m + '月の累計*　' + month.count + '件 / ' + yen(month.total);
    if (month.avg != null) cumulative += '　（' + (month.unknown ? '金額判明分の' : '') + '平均 ' + yen(month.avg) + '）';
    if (month.unknown) cumulative += '\n※金額不明 ' + month.unknown + '件は累計金額から除外';
    if (month.estimated) cumulative += '\n※マガジン ' + month.estimated + '件は取得時の公開価格（推定）';
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: cumulative } });
    var body = '', kept = 0;
    for (var i = 0; i < month.lines.length; i++) {
      if ((body + month.lines[i] + '\n').length > 2800) break;
      body += month.lines[i] + '\n'; kept++;
    }
    if (kept < month.lines.length) body += '…ほか ' + (month.lines.length - kept) + ' 件\n';
    if (body) blocks.push({ type: 'section', text: { type: 'mrkdwn', text: '```\n' + body.replace(/\n$/, '') + '\n```' } });
  }
  return { text: (mag ? 'マガジンが売れました' : other ? 'noteで課金がありました' : 'noteの記事が売れました') + '：' + p.title + '（' + amt + '）', blocks: blocks };
}

/** 比べるための形：全角英数を半角に、空白を消す */
function salesNorm_(s) {
  return String(s == null ? '' : s)
    .replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
    .replace(/[\s　]+/g, '');
}

/**
 * 題の頭の【…】を「徹底解説」タブの行（[大学, 学部・日程, 年度, 科目, ...]）につなぐ。
 * 大学・学部・年度が【…】の中にある行のうち、学部の名前がいちばん長い物（「経済学部」より「政治経済学部」）を選ぶ。
 * 科目が違う行が残る時は、科目も【…】にある行に絞る。1行に決まらなければ null（＝シリーズ外）。
 * 返す物：{u, f, y, k}（シートに書いてある形のまま）
 */
function salesMatch_(title, rows) {
  var br = String(title || '').match(/【([^】]+)】/);
  if (!br) return null;
  var key = salesNorm_(br[1]);
  var ym = key.match(/(\d{4})/g);
  if (!ym) return null;
  var cands = [];
  (rows || []).forEach(function (r) {
    var u = salesNorm_(r[0]), f = salesNorm_(r[1]), y = salesNorm_(r[2]).replace(/[^0-9]/g, '').slice(0, 4);
    if (!u || !f || y.length !== 4) return;
    if (ym.indexOf(y) < 0) return;
    if (key.indexOf(u) < 0 || key.replace(u, '').indexOf(f) < 0) return;
    cands.push(r);
  });
  if (!cands.length) return null;
  var longest = Math.max.apply(null, cands.map(function (r) { return salesNorm_(r[1]).length; }));
  cands = cands.filter(function (r) { return salesNorm_(r[1]).length === longest; });
  if (cands.length > 1) {
    var byK = cands.filter(function (r) { var k = salesNorm_(r[3]); return k && key.indexOf(k) >= 0; });
    if (byK.length) cands = byK;
  }
  // 同じ本が2行ある（重ねて書いた）だけなら1つとみなす
  var seen = {};
  cands = cands.filter(function (r) { var id = [r[0], r[1], r[2], r[3]].map(salesNorm_).join('|'); if (seen[id]) return false; seen[id] = 1; return true; });
  if (cands.length !== 1) return null;
  var r = cands[0];
  return { u: String(r[0]).trim(), f: String(r[1]).trim(), y: Number(salesNorm_(r[2]).replace(/[^0-9]/g, '').slice(0, 4)), k: String(r[3] == null ? '' : r[3]).trim() };
}

/**
 * Gmail API のメッセージ（payload）から本文の文字を取り出す。text/plain を優先し、なければ text/html を文字に直す。
 * decode は body.data（base64url の文字、または Apps Script が返すバイトの配列）を文字にする関数。
 */
function salesPayloadText_(payload, decode) {
  var plain = [], html = [];
  var walk = function (p) {
    if (!p) return;
    var type = String(p.mimeType || '').toLowerCase();
    if (p.body && p.body.data != null && p.body.data !== '') {
      if (type.indexOf('text/plain') === 0) plain.push(decode(p.body.data));
      else if (type.indexOf('text/html') === 0) html.push(decode(p.body.data));
    }
    (p.parts || []).forEach(walk);
  };
  walk(payload);
  if (plain.length) return plain.join('\n');
  return html.length ? salesHtmlToText_(html.join('\n')) : '';
}

/** 1通のメールを「売上」タブの1行の中身にする（シートには書かない）。合わない時は null */
function salesRowFor_(text, kaisetsuRows, mail) {
  var p = salesParse_(text);
  if (mail && salesMagazineSubject_(mail.subject)) p = null;   // 専用件名を優先し、必ず mail- ID で扱う
  if (!p && mail) {
    var o = salesParseOther_(mail.subject, text, mail.ms, mail.id, mail.priceOf);
    if (!o) return null;
    var parts = o.kind === SALES.MAGAZINE ? salesMagazineParts_(o.title) : { u: '', f: '', k: '' };
    return { p: o, kind: o.kind, u: parts.u, f: parts.f, k: parts.k, y: '' };
  }
  if (!p) return null;
  var hit = salesMatch_(p.title, kaisetsuRows);
  return {
    p: p,
    kind: hit ? SALES.SERIES : SALES.OUTSIDE,
    u: hit ? hit.u : '', f: hit ? hit.f : '', k: hit ? hit.k : '', y: hit ? hit.y : ''
  };
}

/* ====================================================================
 * ここから下はシート・Gmail・トリガーを使う（Apps Script の中だけで動く）
 * ==================================================================== */

/** 最初に1回、エディタで実行する */
function salesSetup() {
  var ss = salesBook_();
  salesSheet_(ss);
  var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'salesImportRecent'; });
  if (!has) salesResetTrigger_();
  console.log('「' + SALES.SHEET + '」タブと' + SALES.EVERY_MIN + '分ごとの取り込みを用意しました。続けて過去のメールを取り込みます');
  salesBackfillRestart();
}

/** 5分ごと：ここ数日のメールのうち、まだ見ていない物だけ開いて、まだない注文だけ足す */
function salesImportRecent() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('SALES_TRIGGER_VER') !== SALES.TRIGGER_VER) salesResetTrigger_();
  // まずメールの一覧（id だけ）を取る。シートはまだ開かない
  var q = salesQuery_() + ' ' + SALES.RECENT, token = null, all = [], start = Date.now();
  do {
    var res = Gmail.Users.Messages.list('me', { q: q, maxResults: SALES.PAGE, pageToken: token || undefined });
    all = all.concat((res && res.messages) || []);
    token = res && res.nextPageToken;
  } while (token && Date.now() - start < SALES.BUDGET_MS);
  var seen = salesSeenGet_();
  var fresh = salesUnseen_(all, seen).slice(0, SALES.READ_BATCH);
  var maintDue = Date.now() - Number(props.getProperty('SALES_MAINT_AT') || 0) > SALES.MAINT_MS;
  if (!fresh.length && !maintDue) return;   // 新しいメールなし：何もせず終わる
  var ok = salesRun_(function (ctx) { ctx.notify = true; return salesTake_(ctx, fresh); });
  if (!ok) return;   // ほかの取り込みと重なった：見た印を付けず、次の回にやり直す
  // 書き終わってから「見た」にする（途中で止まった時は、次の回にもう一度開く）。3日より古いメールは一覧から外れるので、印も増え続けない
  var processed = Object.create(null);
  seen.forEach(function (id) { processed[id] = true; });
  fresh.forEach(function (m) { processed[m.id] = true; });
  salesSeenSet_(all.filter(function (m) { return processed[m.id]; }).map(function (m) { return m.id; }));
  props.setProperty('SALES_MAINT_AT', String(Date.now()));
}

/**
 * 直近の専用件名だけを再取得する。見た印は変更せず、注文IDで重複を防止。
 * 既存記事の再通知はしない。過去3日外は salesBackfillRestart で取り込む。
 */
function salesRecoverRecentMagazines() {
  var q = salesQuery_() + ' ' + SALES.RECENT + ' subject:マガジン', token = null, all = [], start = Date.now();
  do {
    var res = Gmail.Users.Messages.list('me', { q: q, maxResults: SALES.PAGE, pageToken: token || undefined });
    all = all.concat((res && res.messages) || []);
    token = res && res.nextPageToken;
  } while (token && Date.now() - start < 60000);
  salesRun_(function (ctx) {
    ctx.notify = true;
    ctx.magazinesOnly = true;
    var added = salesTake_(ctx, all);
    console.log('直近マガジン再取り込み：' + added + '件');
  });
}

/** まだ見ていないメールだけ残す（node で試せる） */
function salesUnseen_(msgs, seenIds) {
  var seen = {};
  (seenIds || []).forEach(function (id) { seen[id] = 1; });
  return (msgs || []).filter(function (m) { return m && m.id && !seen[m.id]; });
}

function salesSeenGet_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SALES_SEEN') || '[]'); } catch (e) { return []; }
}

function salesSeenSet_(ids) {
  // スクリプト プロパティ1つは約9KBまで。メールIDは16文字ほどなので、新しい方から400件まで持つ
  PropertiesService.getScriptProperties().setProperty('SALES_SEEN', JSON.stringify(ids.slice(0, 400)));
}

/** 取り込みのトリガーを入れ直す（古い「1時間ごと」を消して、EVERY_MIN 分ごとを1つだけ入れる） */
function salesResetTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'salesImportRecent') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('salesImportRecent').timeBased().everyMinutes(SALES.EVERY_MIN).create();
  PropertiesService.getScriptProperties().setProperty('SALES_TRIGGER_VER', SALES.TRIGGER_VER);
  console.log('取り込みのトリガーを ' + SALES.EVERY_MIN + ' 分ごとに入れ直しました');
}

/** 過去分を最初から取り込み直す（同じ注文IDは足さないので、何度やっても二重にならない） */
function salesBackfillRestart() {
  var props = PropertiesService.getScriptProperties();
  props.deleteProperty('SALES_BACKFILL_TOKEN');
  props.deleteProperty('SALES_BACKFILL_FAILURES');
  props.setProperty('SALES_BACKFILL_STATE', 'running');
  salesBackfill();
}

/** 過去分の取り込み。1回20通まで。書き込み成功後のみ次ページに進む。 */
function salesBackfill() {
  var props = PropertiesService.getScriptProperties();
  salesClearContinue_();
  if (props.getProperty('SALES_BACKFILL_STATE') !== 'running') return;
  var next = null, added = 0, ran = false;
  try {
    ran = salesRun_(function (ctx) {
      var q = salesQuery_(), token = props.getProperty('SALES_BACKFILL_TOKEN') || null;
      var res = Gmail.Users.Messages.list('me', { q: q, maxResults: SALES.READ_BATCH, pageToken: token || undefined });
      added = salesTake_(ctx, (res && res.messages) || []);
      next = res && res.nextPageToken;
      return added;
    });
  } catch (e) {
    // Gmailの上限や一時障害ではページを進めない。本文・メールIDはログに出さない。
    var failures = Number(props.getProperty('SALES_BACKFILL_FAILURES') || 0) + 1;
    props.setProperty('SALES_BACKFILL_FAILURES', String(failures));
    if (failures >= SALES.BACKFILL_MAX_FAILURES) {
      props.setProperty('SALES_BACKFILL_STATE', 'error');
      console.error('過去分：連続失敗のため停止。取込済みは保存済み。再開は salesBackfillResume');
      return;
    }
    console.warn('過去分：一時失敗のため同じページを2分後に再試行（' + failures + '回目）');
    salesScheduleBackfill_(SALES.BACKFILL_RETRY_MS);
    return;
  }
  if (!ran) { salesScheduleBackfill_(60000); return; }
  props.deleteProperty('SALES_BACKFILL_FAILURES');
  if (next) {
    props.setProperty('SALES_BACKFILL_TOKEN', next);
    console.log('過去分：1ページ見て ' + added + ' 件足しました（続きは1分後）');
    salesScheduleBackfill_(60000);
  } else {
    props.deleteProperty('SALES_BACKFILL_TOKEN');
    props.setProperty('SALES_BACKFILL_STATE', 'done');
    console.log('過去分：1ページ見て ' + added + ' 件足しました（全部終わりました）');
  }
}

function salesBackfillResume() {
  var props = PropertiesService.getScriptProperties();
  props.deleteProperty('SALES_BACKFILL_FAILURES');
  props.setProperty('SALES_BACKFILL_STATE', 'running');
  salesBackfill();
}

function salesScheduleBackfill_(delay) {
  ScriptApp.newTrigger('salesBackfill').timeBased().after(delay).create();
}

function salesClearContinue_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'salesBackfill') ScriptApp.deleteTrigger(t);
  });
}

/** 同時に2つ動かないようにして、シートの準備・書き込み・並べ替えをまとめて行う */
function salesRun_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { console.log('ほかの取り込みが動いているので、今回は休みます'); return false; }
  try {
    var ss = salesBook_();
    var sh = salesSheet_(ss);
    var ks = ss.getSheetByName(SALES.KAISETSU_SHEET);
    var krows = ks && ks.getLastRow() > 1 ? ks.getRange(2, 1, ks.getLastRow() - 1, 4).getDisplayValues() : [];
    var last = sh.getLastRow();
    var ids = {};
    var existing = last > 1 ? sh.getRange(2, 1, last - 1, SALES.HEAD.length).getValues() : [];
    existing.forEach(function(r) { if (r[8]) ids[String(r[8]).toLowerCase()] = 1; });
    var props = PropertiesService.getScriptProperties();
    var aliases = JSON.parse(props.getProperty('SALES_CSV_ALIASES') || '{}');
    Object.keys(aliases).forEach(function(id) { ids[id] = 1; });
    var ctx = { start: Date.now(), sh: sh, krows: krows, ids: ids, aliases: aliases, csv: existing.filter(salesIsCsv_), out: [], slack: [], notify: false };
    fn(ctx);
    props.setProperty('SALES_CSV_ALIASES', JSON.stringify(ctx.aliases));
    salesFlush_(ctx);
    salesRepairMagazinePrices_(sh);
    if (ctx.notify) salesSlackSend_(ctx.slack, sh);
    salesRematch_(sh, krows);
    salesKeepRoom_(sh);
    salesKeepRoom_(ss.getSheetByName(SALES.SUMMARY_SHEET));
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** メールの一覧（id だけ）から、まだない注文を ctx.out にためる。足した数を返す */
function salesTake_(ctx, msgs) {
  var n = 0;
  for (var i = 0; i < msgs.length; i++) {
    var msg;
    try { msg = Gmail.Users.Messages.get('me', msgs[i].id, { format: 'full' }); } catch (e) {
      // 削除済みなどの404だけは回復できない。他のエラーでは既読印・ページを進めず再試行する。
      if (/\b404\b|Requested entity was not found|notFound/i.test(String(e && e.message || ''))) { console.warn('取得できないメール（404）をスキップ'); continue; }
      throw new Error('Gmail メール取得に一時失敗しました。次の実行で再試行します。');
    }
    var from = ((msg.payload && msg.payload.headers) || []).filter(function (h) { return String(h.name).toLowerCase() === 'from'; }).map(function (h) { return h.value; })[0] || '';
    if (!salesFromNote_(from)) continue;   // note 以外から来た物は読まない
    var subject = ((msg.payload && msg.payload.headers) || []).filter(function (h) { return String(h.name).toLowerCase() === 'subject'; }).map(function (h) { return h.value; })[0] || '';
    if (ctx.magazinesOnly && !salesMagazineSubject_(subject)) continue;
    var text = salesPayloadText_(msg.payload, salesDecode_);
    var row = salesRowFor_(text, ctx.krows, { subject: subject, ms: Number(msg.internalDate), id: msg.id, priceOf: salesPriceOf_ });
    if (!row) {
      // 課金らしいのに読めない：行にはせず、Slack にだけ知らせる（件名だけ。本文は出さない）
      if (ctx.notify && SALES.CHARGE_RE.test(subject)) ctx.slack.push({ kind: '', text: ':warning: note から課金らしいメールが来ましたが、形が読めませんでした（売上タブには入れていません）\n件名：' + subject });
      continue;
    }
    if (ctx.ids[row.p.orderId]) continue;
    ctx.ids[row.p.orderId] = 1;
    var p = row.p;
    var match = salesCsvMatch_(p, row.kind, ctx.csv || [], !ctx.notify);
    if (match) {
      // 正式販売履歴にすでにある注文。メールのIDを別名として記録。
      ctx.aliases[p.orderId] = String(match[8] || '') || 'csv';
      continue;
    }
    ctx.out.push([new Date(p.y, p.m - 1, p.d, p.hh, p.mm), p.title, row.kind, row.u, row.f, row.k, row.y, p.amount, p.orderId, new Date()]);
    if (ctx.notify) ctx.slack.push({ kind: row.kind, row: row, buyer: salesBuyer_(text) });
    n++;
    if (ctx.out.length >= 50) salesFlush_(ctx);   // 途中で止まっても、足した分は残す
  }
  return n;
}

/** ためた行を書いて、注文日時の新しい順に並べる */
function salesFlush_(ctx) {
  if (!ctx.out.length) return;
  var sh = ctx.sh, start = sh.getLastRow() + 1, n = ctx.out.length, w = SALES.HEAD.length;
  sh.getRange(start, 9, n, 1).setNumberFormat('@');   // 注文IDは文字のまま（数字だけの ID が数に化けないように）
  sh.getRange(start, 1, n, w).setValues(ctx.out);
  ctx.out = [];
  var last = sh.getLastRow();
  if (last > 2) sh.getRange(2, 1, last - 1, w).sort({ column: 1, ascending: false });
}

/** 「シリーズ外」の行を、徹底解説タブにあとから行が足された時のために、もう一度つなぎ直す */
function salesRematch_(sh, krows) {
  var last = sh.getLastRow();
  if (last < 2) return;
  var rg = sh.getRange(2, 2, last - 1, 6), v = rg.getValues(), changed = false;
  for (var i = 0; i < v.length; i++) {
    if (v[i][1] !== SALES.OUTSIDE) continue;
    var hit = salesMatch_(v[i][0], krows);
    if (!hit) continue;
    v[i] = [v[i][0], SALES.SERIES, hit.u, hit.f, hit.k, hit.y];
    changed = true;
  }
  if (changed) rg.setValues(v);
}

/** タブの下の空きが少なければ行を足す（足した行は上の行の書式を受け継ぐ） */
function salesKeepRoom_(sh) {
  if (!sh) return;
  var max = sh.getMaxRows(), add = salesRoomNeed_(max, sh.getLastRow(), SALES.SPARE, SALES.GROW);
  if (!add) return;
  sh.insertRowsAfter(max, add);
  console.log('「' + sh.getName() + '」タブに ' + add + ' 行足しました（下の空きが ' + SALES.SPARE + ' 行より少なくなったため）');
}

/** たまった知らせを Slack に送る（SLACK_WEBHOOK_URL が空なら何もしない）。失敗しても取り込みは止めない */
function salesSlackSend_(items, sh) {
  if (!items || !items.length) return;
  var props = PropertiesService.getScriptProperties();
  var url = salesWebhook_(props.getProperties());
  if (!url) return;
  var skip = String(props.getProperty('SLACK_SKIP_KINDS') || '').split(/[,、\s]+/).filter(String);
  var rows = null;
  items.forEach(function (it) {
    if (it.kind && skip.indexOf(it.kind) >= 0) return;
    var payload;
    if (it.row) {
      if (!rows && sh && sh.getLastRow() > 1) rows = sh.getRange(2, 1, sh.getLastRow() - 1, SALES.HEAD.length).getValues();
      payload = salesSlackPayload_(it.row, it.buyer, salesMonthTable_(rows || [], it.row.p.y, it.row.p.m));
    } else {
      payload = { text: it.text };
    }
    try {
      var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) console.error('Slack に送れませんでした（' + r.getResponseCode() + '）');
    } catch (e) { console.error('Slack に送れませんでした'); }
  });
}

/**
 * 送り先の Webhook URL。SLACK_WEBHOOK_URL があればそれ。なければ、ほかの名前のプロパティのうち値が Slack の Webhook の物を使う
 * （前に別の名前で入れた URL を、入れ直さずに使えるように）。なければ ''。
 */
function salesWebhook_(all) {
  all = all || {};
  var main = String(all.SLACK_WEBHOOK_URL || '').trim();
  if (main) return main;
  var keys = Object.keys(all).sort();
  for (var i = 0; i < keys.length; i++) {
    var v = String(all[keys[i]] || '').trim();
    if (/^https:\/\/hooks\.slack\.com\/services\//.test(v)) return v;
  }
  return '';
}

/** マガジンの今の値段（note の公開API）。名前で探す。見つからなければ null。1回の実行の中では覚えておく */
var SALES_PRICES_ = null;
function salesPriceOf_(name) {
  if (!SALES_PRICES_) {
    SALES_PRICES_ = Object.create(null);
    try {
      for (var pg = 1; pg <= 10; pg++) {
        var r = UrlFetchApp.fetch('https://note.com/api/v2/creators/' + SALES.NOTE_CREATOR + '/contents?kind=magazine&page=' + pg, { muteHttpExceptions: true });
        if (r.getResponseCode() !== 200) { console.error('マガジン価格API HTTP ' + r.getResponseCode()); break; }
        var d = (JSON.parse(r.getContentText()) || {}).data || {};
        (d.contents || []).forEach(function (c) {
          if (!c || !c.name) return;
          var n = salesAmount_(c.price), key = salesNorm_(c.name);
          if (n == null || n <= 0 || !key) return;
          // 同名の別商品に異なる価格がある場合は誤計上しない。
          if (Object.prototype.hasOwnProperty.call(SALES_PRICES_, key) && SALES_PRICES_[key] !== n) SALES_PRICES_[key] = null;
          else SALES_PRICES_[key] = n;
        });
        if (d.isLastPage || !(d.contents || []).length) break;
      }
    } catch (e) { console.error('マガジンの値段を読めませんでした'); }
  }
  var v = SALES_PRICES_[salesNorm_(name)];
  return v == null ? null : v;
}

/** 取得できなかったマガジン価格だけを自動補完する。既知の価格は変更しない。 */
function salesRepairMagazinePrices_(sh) {
  var last = sh.getLastRow();
  if (last < 2) return;
  var rows = sh.getRange(2, 2, last - 1, 7).getValues(), filled = 0;
  rows.forEach(function (r, i) {
    if (r[1] !== SALES.MAGAZINE || salesAmount_(r[6]) != null) return;
    var price = salesPriceOf_(r[0]);
    if (price != null && price > 0) { sh.getRange(i + 2, 8).setValue(price); filled++; }
  });
  if (filled) console.log('マガジン金額の補完：' + filled + '件');
}

function salesDecode_(data) {
  var bytes = typeof data === 'string' ? Utilities.base64DecodeWebSafe(data) : data;
  return Utilities.newBlob(bytes).getDataAsString('UTF-8');
}

function salesQuery_() {
  return PropertiesService.getScriptProperties().getProperty('SALES_QUERY') || SALES.QUERY;
}

function salesBook_() {
  var id = PropertiesService.getScriptProperties().getProperty('SALES_SHEET_ID');
  if (id) return SpreadsheetApp.openById(String(id).trim());
  var ss = SpreadsheetApp.getActive();
  if (!ss) throw new Error('スクリプト プロパティ SALES_SHEET_ID に【過去問ポータル】DB のシートIDを入れてください（プロジェクトの設定 → スクリプト プロパティ）');
  return ss;
}

/** 「売上」タブがなければ作る（見出し・固定・列の形）。あれば何もしない */
function salesSheet_(ss) {
  var sh = ss.getSheetByName(SALES.SHEET);
  if (sh) return sh;
  sh = ss.insertSheet(SALES.SHEET);
  sh.getRange(1, 1, 1, SALES.HEAD.length).setValues([SALES.HEAD])
    .setFontWeight('bold').setFontColor('#ffffff').setBackground('#2b3a54')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.getRange('A2:A').setNumberFormat('yyyy/mm/dd hh:mm');
  sh.getRange('H2:H').setNumberFormat('#,##0');
  sh.getRange('I2:I').setNumberFormat('@');
  sh.getRange('J2:J').setNumberFormat('yyyy/mm/dd hh:mm');
  return sh;
}

// node のテストから読めるように（Apps Script では module がないので何もしない）
if (typeof module !== 'undefined') module.exports = { SALES: SALES, salesParse_: salesParse_, salesFromNote_: salesFromNote_, salesMagazineSubject_: salesMagazineSubject_, salesAmount_: salesAmount_, salesParseOther_: salesParseOther_, salesMagazineParts_: salesMagazineParts_, salesSlackPayload_: salesSlackPayload_, salesMonthTable_: salesMonthTable_, salesBuyer_: salesBuyer_, salesCut_: salesCut_, salesWebhook_: salesWebhook_, salesMatch_: salesMatch_, salesHtmlToText_: salesHtmlToText_, salesPayloadText_: salesPayloadText_, salesRowFor_: salesRowFor_, salesNorm_: salesNorm_, salesRoomNeed_: salesRoomNeed_, salesUnseen_: salesUnseen_ };

/** note の正式販売履歴を正とし、別IDのメールによる再計上を防ぐ。 */
function salesIsCsv_(r) { return /^note販売履歴/.test(String(r[9] || '')); }
function salesCsvMatch_(p, kind, csv, allowRetitled) {
  var dt = new Date(p.y, p.m-1, p.d, p.hh, p.mm).getTime();
  var amount = salesAmount_(p.amount);
  var same = csv.filter(function(r) {
    var rt = new Date(r[0]).getTime();
    return isFinite(rt) && Math.abs(Math.floor(rt/60000)-Math.floor(dt/60000)) <= (kind === SALES.MAGAZINE ? 2 : 0)
      && salesNorm_(r[1]) === salesNorm_(p.title)
      && (amount === null ? kind === SALES.MAGAZINE : salesAmount_(r[7]) === amount);
  });
  if (same.length === 1) return same[0];
  // 記事の題が改名されていても、同じ分・金額の正式履歴が唯一なら重複。
  if (allowRetitled && kind !== SALES.MAGAZINE && amount !== null) {
    var candidates = csv.filter(function(r) {
      return r[2] !== SALES.MAGAZINE && Math.floor(new Date(r[0]).getTime()/60000) === Math.floor(dt/60000) && salesAmount_(r[7]) === amount;
    });
    if (candidates.length === 1) return candidates[0];
  }
  return null;
}

/** 照合済みの重複だけを除外。全件を再検証し、削除前に復元用コピーを保管する。 */
function salesReconcileVerifiedDuplicates_(plan) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('取り込み中。少し待って再実行してください。');
  try {
    var sh = salesBook_().getSheetByName(SALES.SHEET), n = sh.getLastRow()-1;
    var rg = sh.getRange(2,1,n,10), rows = rg.getValues(), disp = rg.getDisplayValues();
    var approved = [], ids = {};
    plan.forEach(function(p) {
      if (!p.id || ids[p.id]) throw new Error('照合計画のIDが不正');
      ids[p.id] = true;
      var ix = disp.map(function(r,i){return r[8]===p.id && r[0]===p.date && r[7]===p.amount && r[9]===p.imported ? i : -1;}).filter(function(i){return i>=0;});
      if(ix.length!==1 || salesIsCsv_(rows[ix[0]])) throw new Error('照合対象が変化。削除を中止');
      var matches = disp.filter(function(r){return salesIsCsv_(r) && r[0]===p.date && r[7]===p.amount;});
      if(matches.length!==1) throw new Error('正式履歴との対応が一意ではありません。削除を中止');
      approved.push({i:ix[0], id:p.id, official:matches[0][8], row:rows[ix[0]]});
    });
    var props = PropertiesService.getScriptProperties(), aliases=JSON.parse(props.getProperty('SALES_CSV_ALIASES')||'{}'), backup={};
    var stamp=String(Date.now());
    approved.forEach(function(x,i){backup['SALES_RECONCILE_BACKUP_'+stamp+'_'+i]=JSON.stringify(x.row); aliases[String(x.id).toLowerCase()]=String(x.official||'csv');});
    backup.SALES_CSV_ALIASES=JSON.stringify(aliases);
    props.setProperties(backup);
    approved.sort(function(a,b){return b.i-a.i;}).forEach(function(x){sh.deleteRow(x.i+2);});
    SpreadsheetApp.flush();
    console.log('照合済み重複 '+approved.length+'件 / '+approved.reduce(function(t,x){return t+Number(x.row[7]);},0)+'円を保管後に除外しました');
  } finally {lock.releaseLock();}
}

/**
 * 売上まとめ v2：既存の単品・公開日分析を維持し、セット商品を独立集計。
 * 一回だけ実行。元のダッシュボードは非表示のバックアップとして保持。
 */
function salesDashboardUpgrade() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000)) throw new Error('取り込み中。再実行してください。');
  try {
    var ss=salesBook_(), sh=ss.getSheetByName(SALES.SUMMARY_SHEET);
    if(!sh) throw new Error('売上まとめが見つかりません');
    var title='note 売上ダッシュボード｜過去問・マガジン・その他';
    if(sh.getRange('B1').getValue()===title) {console.log('すでに更新済みです');return;}
    if(!String(sh.getRange('B1').getValue()).includes('売上まとめ') ||
       !String(sh.getRange('B104').getValue()).includes('売れていない')) throw new Error('想定と異なる構成。編集を中止');
    var backupName='売上まとめ_変更前_20261220';
    if(!ss.getSheetByName(backupName)) sh.copyTo(ss).setName(backupName).hideSheet();

    var A="'売上'!A2:A", H="'売上'!H2:H", C="'売上'!C2:C", D="'売上'!D2:D", E="'売上'!E2:E";
    var m0='EOMONTH(TODAY(),-1)+1', m1='EOMONTH(TODAY(),0)+1', prev='EOMONTH(TODAY(),-2)+1';
    function amount(kind,start,end){
      return 'SUMIFS('+H+','+C+',"'+kind+'"'+(start?','+A+',">="&('+start+')':'')+(end?','+A+',"<"&('+end+')':'')+')';
    }
    function count(kind,start,end){
      return 'COUNTIFS('+C+',"'+kind+'"'+(start?','+A+',">="&('+start+')':'')+(end?','+A+',"<"&('+end+')':'')+')';
    }
    function past(start,end,fn){return fn('徹底解説',start,end)+'+'+fn('マガジン',start,end);}
    function diff(exp,suffix,unit){return '=LET(d,'+exp+',IF(d>0,"▲ "&TEXT(d,"#,##0")&"'+unit+'",IF(d<0,"▼ "&TEXT(-d,"#,##0")&"'+unit+'","→ 同じ"))&"'+suffix+'")';}
    function set(cell,v){sh.getRange(cell).setValue(v);}
    function f(cell,v){sh.getRange(cell).setFormula(v);}
    set('B4','note 全体｜すべての販売');
    set('B5','累計売上（全商品）');
    f('B2','="販売 "&COUNT('+A+')&"件  ｜  単品 "&COUNTIF('+C+',"徹底解説")&"件  ・  マガジン "&COUNTIF('+C+',"マガジン")&"件  ・  その他 "&(COUNT('+A+')-COUNTIF('+C+',"徹底解説")-COUNTIF('+C+',"マガジン"))&"件  ｜  手数料控除前"');
    f('B7','="累計 "&COUNT('+A+')&"件・平均 "&IFERROR(TEXT(SUM('+H+')/COUNT('+H+'),"#,##0")&"円","—")');
    set('B9','過去問事業｜単品＋マガジン');
    set('B10','累計売上（過去問）');
    f('B11','='+past(null,null,amount));
    f('D11','='+past(m0,m1,amount));
    f('F11','='+past(prev,m0,amount));
    f('H11','='+past('TODAY()-29','TODAY()+1',count));
    f('B12','="累計 "&('+past(null,null,count)+')&"件（単品＋セット）"');
    f('D12',diff('('+past(m0,m1,amount)+')-('+past(prev,'EDATE(TODAY(),-1)+1',amount)+')','（先月同日まで）','円'));
    f('F12','="先月の件数 "&('+past(prev,m0,count)+')&"件"');
    f('H12',diff('('+past('TODAY()-29','TODAY()+1',count)+')-('+past('TODAY()-59','TODAY()-29',count)+')','（前30日比）','件'));
    set('J10','単品で売れた本の数');
    set('B14','売上の推移｜単品・マガジン・その他');
    set('B31','過去問分析｜本・年度は単品、大学は単品＋マガジン');
    set('B54','過去問ランキング｜本・年度は単品のみ、大学はセットを含む');
    set('I55','大学別（単品＋マガジン）');
    set('I66','年度別（単品のみ・新しい9年度）');
    // 大学別：出版済み大学も維持し、両カテゴリの金額・件数を合算。
    // 明示的な QUERY で金額・件数を集計、円を大学間で重複させない。
    f('I57','=IFNA(QUERY(\'売上\'!A2:H,"select D,count(A),sum(H) where D is not null and (C=\'徹底解説\' or C=\'マガジン\') group by D order by sum(H) desc limit 8 label D \'\',count(A) \'\',sum(H) \'\'",0),"")');
    set('B79','全商品ランキングと月別売上');
    set('B80','商品別売上（単品・マガジン・その他｜上位20）');
    set('C81','商品名');
    var allRank=sh.getRange('B82').getFormulaR1C1();
    if(!allRank.includes('IF(XLOOKUP(x,t,k)="徹底解説","シリーズ","シリーズ外")')) throw new Error('商品別数式が想定と異なります');
    sh.getRange('B82').setFormulaR1C1(allRank.replace('IF(XLOOKUP(x,t,k)="徹底解説","シリーズ","シリーズ外")','IF(XLOOKUP(x,t,k)="徹底解説","単品",XLOOKUP(x,t,k))'));
    set('J81','うち単品＋セット');
    var mon=sh.getRange('H82').getFormulaR1C1();
    var sm=mon.match(/SUMIFS\([^()]*"徹底解説"[^()]*EDATE\(m,1\)\)/);
    if(sm) sh.getRange('H82').setFormulaR1C1(mon.replace(sm[0],'('+sm[0]+'+'+sm[0].replace('"徹底解説"','"マガジン"')+')'));
    else set('J81','うち単品');
    set('B104','単品でまだ売れていない本｜セット購入は単品販売に換算しない');

    // 既存チャートの位置を保持して、上部に商品ミックス、下部に専用順位表を追加。
    var pos={};
    sh.getCharts().forEach(function(ch){var ci=ch.getContainerInfo();pos[ch.getChartId()]={r:ci.getAnchorRow(),c:ci.getAnchorColumn(),x:ci.getOffsetX(),y:ci.getOffsetY(),title:String(ch.getOptions().get('title')||'')};});
    sh.insertRowsBefore(104,22);
    sh.insertRowsBefore(14,6);
    var navy='#1f2d45', bg='#eef1f5', blue='#2563eb', purple='#b45309', orange='#64748b', gray='#64748b';
    sh.getRange('B14:K19').setBackground(bg).setFontFamily('Noto Sans JP').setFontColor(navy);
    sh.getRange('B14:K14').merge().setValue('今月の商品別売上｜'+Utilities.formatDate(new Date(),ss.getSpreadsheetTimeZone(),'M月')).setFontWeight('bold').setFontSize(12);
    sh.getRange('B14').setFormula('="今月の商品別売上｜"&MONTH(TODAY())&"月"');
    sh.setRowHeight(14,30);sh.setRowHeight(15,25);sh.setRowHeight(16,40);sh.setRowHeight(17,25);sh.setRowHeight(18,27);sh.setRowHeight(19,12);
    var cards=[
      ['単品', '='+amount('徹底解説',m0,m1),'='+count('徹底解説',m0,m1)+'&"件"',blue,'#,##0"円"'],
      ['マガジン', '='+amount('マガジン',m0,m1),'='+count('マガジン',m0,m1)+'&"件"',purple,'#,##0"円"'],
      ['その他','=D6-B16-D16','="全体の "&(COUNTIFS('+A+',">="&('+m0+'),'+A+',"<"&('+m1+'))-'+count('徹底解説',m0,m1)+'-'+count('マガジン',m0,m1)+')&"件"',orange,'#,##0"円"'],
      ['過去問のセット比率','=IFERROR(D16/(B16+D16),0)','="過去問売上のうち"',purple,'0.0%'],
      ['平均購入額','=IFERROR(D6/COUNTIFS('+A+',">="&('+m0+'),'+A+',"<"&('+m1+'),'+H+',"<>"),0)','="金額判明分のみ"',navy,'#,##0"円"']
    ];
    cards.forEach(function(c,i){
      var col=2+i*2;
      var box=sh.getRange(15,col,3,2);box.setBackground('#ffffff');
      sh.getRange(15,col,1,2).merge().setValue(c[0]).setFontSize(10).setFontWeight('bold').setFontColor(c[3]);
      sh.getRange(16,col,1,2).merge().setFormula(c[1]).setFontSize(21).setFontWeight('bold').setFontColor(c[3]).setNumberFormat(c[4]);
      sh.getRange(17,col,1,2).merge().setFormula(c[2]).setFontSize(9).setFontColor(gray);
      box.setVerticalAlignment('middle').setHorizontalAlignment('center');
    });
    sh.getRange('B18:K18').merge().setFormula('="価格について：マガジンは取得時の公開価格（推定）。金額不明 "&COUNTIFS('+A+',">0",'+H+',"")&"件は金額合計から除外。"&"　セットは1購入として計上。"').setFontSize(9).setFontColor(gray).setVerticalAlignment('middle');

    var start=110, row=start+3, end=row+14;
    sh.getRange(start,2,22,10).setBackground(bg).setFontFamily('Noto Sans JP').setFontColor(navy).setVerticalAlignment('middle');
    sh.getRange(start,2,1,10).merge().setValue('マガジン・学部別ランキング｜累計売上').setFontSize(12).setFontWeight('bold');
    sh.setRowHeight(start,32);
    sh.getRange(start+1,2,1,5).merge().setValue('マガジン別（上位15）').setBackground(purple).setFontColor('#ffffff').setFontWeight('bold');
    sh.getRange(start+1,7,1,5).merge().setValue('大学 × 学部別（単品＋マガジン｜上位15）').setBackground(navy).setFontColor('#ffffff').setFontWeight('bold');
    sh.getRange(start+2,2,1,10).setValues([['順位','商品名','件数','金額','最終購入','大学','学部','件数','合計金額','うちセット']]).setBackground('#dfe5ef').setFontWeight('bold').setFontSize(9).setWrap(true);
    sh.setRowHeight(start+1,28);sh.setRowHeight(start+2,28);
    for(var i=row;i<=end;i++){
      sh.getRange(i,2,1,10).setBackground(i%2?'#ffffff':'#f8fafc').setFontSize(10).setFontWeight('normal');
      sh.getRange(i,2).setFormula('=IF(C'+i+'="","",ROW()-'+(row-1)+')').setNumberFormat('0"位"').setFontColor(purple);
      sh.getRange(i,11).setFormula('=IF(G'+i+'="","",SUMIFS('+H+','+D+',G'+i+','+E+',H'+i+','+C+',"マガジン"))').setFontColor(purple);
      sh.setRowHeight(i,42);
    }
    sh.getRange(row,3,15,1).setWrap(true);
    sh.getRange(row,7,15,2).setWrap(true);
    sh.getRange(row,4,15,1).setNumberFormat('#,##0"件"');
    sh.getRange(row,5,15,1).setNumberFormat('#,##0"円"');
    sh.getRange(row,6,15,1).setNumberFormat('m/d');
    sh.getRange(row,9,15,1).setNumberFormat('#,##0"件"');
    sh.getRange(row,10,15,2).setNumberFormat('#,##0"円"');
    sh.getRange(row,5,15,1).setFontWeight('bold').setFontColor(purple);
    sh.getRange(row,10,15,1).setFontWeight('bold');
    sh.getRange(row,3).setFormula('=IFNA(QUERY(\'売上\'!A2:H,"select B,count(A),sum(H),max(A) where C = \'マガジン\' group by B order by sum(H) desc limit 15 label B \'\',count(A) \'\',sum(H) \'\',max(A) \'\'",0),"")');
    sh.getRange(row,7).setFormula('=IFNA(QUERY(\'売上\'!A2:H,"select D,E,count(A),sum(H) where (C=\'徹底解説\' or C=\'マガジン\') and D is not null and E is not null group by D,E order by sum(H) desc limit 15 label D \'\',E \'\',count(A) \'\',sum(H) \'\'",0),"")');
    sh.getRange(end+1,2,1,10).merge().setValue('※ 複数学部セットはセット名のまま集計。大学・学部不明の商品は当該ランキングから除外し、全体売上には含める。').setFontSize(9).setFontColor(gray);
    sh.setRowHeight(end+1,28);
    // 各月・日を3分類で表示するネイティブチャート用の数式。
    if(sh.getMaxColumns()<34) sh.insertColumnsAfter(sh.getMaxColumns(),34-sh.getMaxColumns());
    var month=[['月','単品','マガジン','その他']], daily=[['日','単品','マガジン','その他']];
    for(var j=0;j<12;j++){
      var date='EDATE(EOMONTH(TODAY(),-12)+1,'+j+')', next='EDATE('+date+',1)';
      month.push(['=TEXT('+date+',"m月")','='+amount('徹底解説',date,next),'='+amount('マガジン',date,next),'=SUMIFS('+H+','+A+',">="&('+date+'),'+A+',"<"&('+next+'))-V'+(j+2)+'-W'+(j+2)]);
    }
    for(var j=0;j<30;j++){
      var date='TODAY()-'+(29-j), next='('+date+')+1';
      daily.push(['=TEXT('+date+',"m/d")','='+amount('徹底解説',date,next),'='+amount('マガジン',date,next),'=SUMIFS('+H+','+A+',">="&('+date+'),'+A+',"<"&('+next+'))-AB'+(j+2)+'-AC'+(j+2)]);
    }
    sh.getRange('U1:X13').setValues(month);
    sh.getRange('AA1:AD31').setValues(daily);
    var uni=[['大学','単品','マガジン']];
    for(var j=0;j<8;j++){var n=63+j;uni.push(['=IF(I'+n+'="","",I'+n+')','=IF(AF'+(j+2)+'="","",SUMIFS('+H+','+C+',"徹底解説",'+D+',AF'+(j+2)+'))','=IF(AF'+(j+2)+'="","",SUMIFS('+H+','+C+',"マガジン",'+D+',AF'+(j+2)+'))']);}
    sh.getRange('AF1:AH9').setValues(uni);
    sh.hideColumns(21,14);
    SpreadsheetApp.flush();
    sh.getCharts().forEach(function(ch){
      var p=pos[ch.getChartId()];if(!p)return;
      var b=ch.modify().setPosition(p.r+(p.r>=104?22:0)+(p.r>=14?6:0),p.c,p.x,p.y);
      // 既存チャートの寸法・デザインは維持し、系列のみ変更。
      if(/月ごと|月別|月次/.test(p.title)||(/月/.test(p.title)&&p.r<31)) {
        b.clearRanges().addRange(sh.getRange('U1:X13')).setNumHeaders(1).setOption('title','月別売上｜直近12か月').setOption('colors',[blue,'#d97706','#94a3b8']).setOption('isStacked',true).setOption('legend',{position:'top',textStyle:{fontSize:10}}).setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH);
      } else if(/日ごと|日別|日次/.test(p.title)||(/日/.test(p.title)&&p.r<31)) {
        b.clearRanges().addRange(sh.getRange('AA1:AD31')).setNumHeaders(1).setOption('title','日別売上｜直近30日').setOption('colors',[blue,'#d97706','#94a3b8']).setOption('isStacked',true).setOption('legend',{position:'top',textStyle:{fontSize:10}}).setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH);
      } else if(/大学別/.test(p.title)) {
        b.clearRanges().addRange(sh.getRange('AF1:AH9')).setNumHeaders(1).setOption('title','大学別売上｜単品＋マガジン').setOption('colors',[blue,'#d97706']).setOption('isStacked',true).setOption('legend',{position:'top',textStyle:{fontSize:10}}).setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH);
      }
      sh.updateChart(b.build());
    });
    set('B1',title);
    SpreadsheetApp.flush();
    console.log('ダッシュボードの更新完了。既存チャート '+sh.getCharts().length+'個。');
  } finally {lock.releaseLock();}
}

/** 既存レイアウトの仕上げ。複数回実行しても同じ結果になる。 */
function salesDashboardPolish() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000)) throw new Error('取り込み中。再実行してください。');
  try {
    var sh=salesBook_().getSheetByName(SALES.SUMMARY_SHEET);
    if(!String(sh.getRange('B1').getValue()).includes('note 売上ダッシュボード')) throw new Error('更新後のダッシュボードが見つかりません');
    if(sh.getColumnWidth(7)===16){console.log('新レイアウトではsalesAccessRefreshDashboardを使ってください');return;}
    sh.getCharts().forEach(function(ch){
      var t=String(ch.getOptions().get('title')||'');
      if(/月別売上｜|日別売上｜|大学別売上｜/.test(t)) sh.updateChart(ch.modify().setOption('legend',{position:'top',textStyle:{fontSize:10}}).build());
    });
    sh.getRange(salesDecisionShift_(sh,'B113:K127')).setFontWeight('normal');
    sh.getRange(salesDecisionShift_(sh,'E113:E127')).setFontWeight('bold');
    sh.getRange(salesDecisionShift_(sh,'J113:J127')).setFontWeight('bold');
    sh.getRange(salesDecisionShift_(sh,'K113:K127')).setFontWeight('bold');
    sh.getRange(salesDecisionShift_(sh,'G113:H127')).setHorizontalAlignment('left');
    sh.getRange(salesDecisionShift_(sh,'C113:C127')).setHorizontalAlignment('left');
    sh.getRange(salesDecisionShift_(sh,'B113:B127')).setHorizontalAlignment('center');
    sh.getRange(salesDecisionShift_(sh,'D113:F127')).setHorizontalAlignment('right');
    sh.getRange(salesDecisionShift_(sh,'I113:K127')).setHorizontalAlignment('right');
    sh.getRange(salesDecisionShift_(sh,'B113:K127')).setVerticalAlignment('middle');
    var allRank=sh.getRange(salesDecisionShift_(sh,'B88')).getFormulaR1C1();
    if(allRank.includes('IF(XLOOKUP(x,t,k)="徹底解説","単品",XLOOKUP(x,t,k))')) {
      sh.getRange(salesDecisionShift_(sh,'B88')).setFormulaR1C1(allRank.replace('IF(XLOOKUP(x,t,k)="徹底解説","単品",XLOOKUP(x,t,k))','IF(XLOOKUP(x,t,k)="徹底解説","単品",IF(XLOOKUP(x,t,k)="マガジン","マガジン","その他"))'));
    }
    if(sh.getRange('B4').getDisplayValue()!=='売上｜今日と今月') sh.getRange('F17').setFormula('="合計 "&(COUNTIFS(\'売上\'!A2:A,">="&(EOMONTH(TODAY(),-1)+1),\'売上\'!A2:A,"<"&(EOMONTH(TODAY(),0)+1))-COUNTIFS(\'売上\'!C2:C,"徹底解説",\'売上\'!A2:A,">="&(EOMONTH(TODAY(),-1)+1),\'売上\'!A2:A,"<"&(EOMONTH(TODAY(),0)+1))-COUNTIFS(\'売上\'!C2:C,"マガジン",\'売上\'!A2:A,">="&(EOMONTH(TODAY(),-1)+1),\'売上\'!A2:A,"<"&(EOMONTH(TODAY(),0)+1)))&"件"');
    SpreadsheetApp.flush();
    console.log('凡例、ランキングの書式、区分表記の仕上げ完了');
  } finally {lock.releaseLock();}
}

/** 色だけを変更する。値・数式・配置・グラフ範囲には触れない。 */
function salesDashboardColors() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000)) throw new Error('取り込み中。再実行してください。');
  try {
    var sh=salesBook_().getSheetByName(SALES.SUMMARY_SHEET);
    if(!sh || !String(sh.getRange('B1').getValue()).includes('note 売上ダッシュボード') ||
       (sh.getRange('D15').getDisplayValue()!=='マガジン' && sh.getRange('B4').getDisplayValue()!=='売上｜今日と今月')) throw new Error('ダッシュボードの構成が異なります');
    if(sh.getColumnWidth(7)===16){console.log('色は新レイアウトに反映済みです');return;}
    var blue='#2563eb', gold='#d97706', goldText='#b45309', gray='#94a3b8', grayText='#64748b';
    var changed=0;
    sh.getCharts().forEach(function(ch){
      var t=String(ch.getOptions().get('title')||''), colors=null;
      if(/月別売上｜|日別売上｜/.test(t)) colors=[blue,gold,gray];
      else if(/大学別売上｜/.test(t)) colors=[blue,gold];
      else if(/本ごとの売上金額|年度別の売上金額/.test(t)) colors=[blue];
      if(colors){sh.updateChart(ch.modify().setOption('colors',colors).build());changed++;}
    });
    if(sh.getRange('B4').getDisplayValue()!=='売上｜今日と今月'){
    sh.getRange('B15:C16').setFontColor(blue);
    sh.getRange('D15:E16').setFontColor(goldText);
    sh.getRange('F15:G16').setFontColor(grayText);
    sh.getRange('H15:I16').setFontColor(goldText);
    }
    sh.getRange(salesDecisionShift_(sh,'B111:F111')).setBackground(goldText).setFontColor('#ffffff');
    sh.getRange(salesDecisionShift_(sh,'B113:B127')).setFontColor(goldText);
    sh.getRange(salesDecisionShift_(sh,'E113:E127')).setFontColor(goldText);
    sh.getRange(salesDecisionShift_(sh,'K113:K127')).setFontColor(goldText);
    SpreadsheetApp.flush();
    console.log('色の更新完了：グラフ '+changed+' 個。売上・数式は変更していません。');
  } finally {lock.releaseLock();}
}

/** 意思決定欄の挿入後も旧仕上げ関数が同じセルを編集するための補助。 */
function salesDecisionShift_(sh,a1) {
  if(!String(sh.getRange('B34').getDisplayValue()).includes('売上の推移')) return a1;
  return a1.replace(/\d+/g,function(n){return Number(n)>=20?String(Number(n)+14):n;});
}

/** 売上を「今週どう動くか」に変換する。既存の売上集計・元データは変更しない。 */
function salesDashboardDecisionUpgrade() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000)) throw new Error('取り込み中。再実行してください。');
  try {
    var ss=salesBook_(), sh=ss.getSheetByName(SALES.SUMMARY_SHEET), k=ss.getSheetByName(SALES.KAISETSU_SHEET);
    var title='経営判断｜直近7日と次の一手';
    if(sh.getRange('B20').getDisplayValue()===title || sh.getRange('B4').getDisplayValue()==='売上｜今日と今月'){console.log('すでに導入済み');return;}
    if(!String(sh.getRange('B1').getDisplayValue()).includes('note 売上ダッシュボード') ||
       !String(sh.getRange('B20').getDisplayValue()).includes('売上の推移') ||
       !k || k.getRange('A1').getDisplayValue()!=='大学' || k.getRange('M1').getDisplayValue()!=='note記事URL') {
      throw new Error('シートの構成が想定と異なります。変更していません。');
    }
    var pos={};
    sh.getCharts().forEach(function(ch){var x=ch.getContainerInfo();pos[ch.getChartId()]={r:x.getAnchorRow(),c:x.getAnchorColumn(),x:x.getOffsetX(),y:x.getOffsetY()};});
    sh.insertRowsBefore(20,14);
    var navy='#1f2d45', bg='#eef1f5', blue='#2563eb', gold='#b45309', teal='#0f766e', gray='#64748b';
    var A="'売上'!A2:A", C="'売上'!C2:C", H="'売上'!H2:H", D="'売上'!D2:D", E="'売上'!E2:E", F="'売上'!F2:F";
    var KA="'徹底解説'!A2:A", KB="'徹底解説'!B2:B", KC="'徹底解説'!C2:C", KD="'徹底解説'!D2:D", KM="'徹底解説'!M2:M";
    function metric(kind,start,end,mode) {
      var crit=C+',"'+kind+'",'+A+',">="&('+start+'),'+A+',"<"&('+end+')';
      if(mode==='amount') return 'SUMIFS('+H+','+crit+')';
      if(mode==='known') return 'COUNTIFS('+crit+','+H+',"<>")';
      return 'COUNTIFS('+crit+')';
    }
    function pq(start,end,mode) {return '('+metric('徹底解説',start,end,mode)+'+'+metric('マガジン',start,end,mode)+')';}
    function delta(cur,prior,unit){return '=IF('+prior+'=0,"前週 0'+unit+'",IF('+cur+'>'+prior+',"▲ +",IF('+cur+'<'+prior+',"▼ −","→ "))&TEXT(ABS('+cur+'-'+prior+'),"#,##0")&"'+unit+' 前週比")';}
    var last='TODAY()-7', now='TODAY()', prev='TODAY()-14';
    var rev=pq(last,now,'amount'), rev0=pq(prev,last,'amount'), cnt=pq(last,now,'count'), cnt0=pq(prev,last,'count'), known=pq(last,now,'known');
    var mag=metric('マガジン',last,now,'amount'), magN=metric('マガジン',last,now,'count');
    var range=sh.getRange('B20:K33');
    range.setBackground(bg).setFontFamily('Noto Sans JP').setFontColor(navy).setVerticalAlignment('middle').setFontWeight('normal');
    sh.getRange('B20:K20').merge().setValue(title).setFontWeight('bold').setFontSize(12);
    sh.setRowHeight(20,32);
    sh.getRange('B21:K23').setBackground('#ffffff');
    var cards=[
      ['過去問売上','= '+rev,delta(rev,rev0,'円'),navy,'#,##0"円"'],
      ['購入件数','= '+cnt,delta(cnt,cnt0,'件'),blue,'#,##0"件"'],
      ['平均購入額','=IFERROR('+rev+'/'+known+',"—")','="金額判明分のみ"',navy,'#,##0"円"'],
      ['セット売上比率','=IFERROR('+mag+'/'+rev+',"—")','='+magN+'&"件・"&TEXT('+mag+',"#,##0")&"円"',gold,'0.0%'],
      ['追加公開の候補','=SUM(H27:H31)','="需要上位5組のURL未登録"',teal,'#,##0"本"']
    ];
    cards.forEach(function(c,i){
      var col=2+i*2;
      for(var r=21;r<=23;r++) sh.getRange(r,col,1,2).merge().setHorizontalAlignment('center');
      sh.getRange(21,col).setValue(c[0]).setFontSize(10).setFontColor(c[3]).setFontWeight('bold');
      sh.getRange(22,col).setFormula(c[1].replace(/^= /,'=')).setNumberFormat(c[4]).setFontSize(21).setFontColor(c[3]).setFontWeight('bold');
      sh.getRange(23,col).setFormula(c[2]).setFontSize(9).setFontColor(gray);
    });
    sh.setRowHeight(21,24);sh.setRowHeight(22,37);sh.setRowHeight(23,24);
    sh.getRange('B24:K24').merge().setFormula('="集計期間："&TEXT(TODAY()-7,"m/d")&"〜"&TEXT(TODAY()-1,"m/d")&"（完了した7日間）｜前週："&TEXT(TODAY()-14,"m/d")&"〜"&TEXT(TODAY()-8,"m/d")&"。本日分は上段の月集計へ。"').setFontSize(9).setFontColor(gray);
    sh.setRowHeight(24,24);

    sh.getRange('B25:K25').merge().setValue('次に注力する学部・科目｜直近30日間の単品購入件数 TOP 5').setBackground(navy).setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
    sh.setRowHeight(25,29);
    sh.getRange('B26:I26').setValues([['順位','大学・学部','科目','単品件数','単品売上','URLあり','URLなし','セット件数']]);
    sh.getRange('J26:K26').merge().setValue('次の打ち手（候補）');
    sh.getRange('B26:K26').setBackground('#dfe5ef').setFontColor(navy).setFontWeight('bold').setFontSize(9).setHorizontalAlignment('center').setWrap(true);
    sh.setRowHeight(26,27);
    // 既存の徹底解説データから大学・学部・科目の売れ筋を最大5組取り出す。
    if(sh.getMaxColumns()<39) sh.insertColumnsAfter(sh.getMaxColumns(),39-sh.getMaxColumns());
    sh.getRange('AI1:AM1').setValues([['大学','学部','科目','単品件数','単品売上']]);
    sh.getRange('AI2').setFormula('=IFNA(QUERY(FILTER(\'売上\'!D2:H,'+C+'="徹底解説",'+A+'>=TODAY()-29,'+A+'<TODAY()+1,'+D+'<>"",'+E+'<>"",'+F+'<>""),"select Col1, Col2, Col3, count(Col1), sum(Col5) group by Col1, Col2, Col3 order by count(Col1) desc, sum(Col5) desc limit 5 label Col1 \'\', Col2 \'\', Col3 \'\', count(Col1) \'\', sum(Col5) \'\'",0),"")');
    sh.hideColumns(35,5);
    for(var i=0;i<5;i++){
      var r=27+i,h=2+i, u='AI'+h,fac='AJ'+h,sub='AK'+h;
      function wrap(x){return '=IF('+u+'="","",'+x+')';}
      var crit=KA+','+u+','+KB+','+fac+','+KD+','+sub+','+KC+',"<>",'+KM+',';
      var mgCrit=C+',"マガジン",'+D+','+u+','+E+','+fac+','+F+','+sub+','+A+',">="&(TODAY()-29),'+A+',"<"&(TODAY()+1)';
      sh.getRange(r,2,1,10).setBackground(i%2===0?'#ffffff':'#f8fafc').setFontSize(10);
      sh.getRange(r,2,1,8).setFormulas([[
        wrap(String(i+1)),wrap(u+'&" / "&'+fac),wrap(sub),wrap('AL'+h),wrap('AM'+h),
        wrap('COUNTIFS('+crit+'"https://note.com/*")'),wrap('COUNTIFS('+crit+'"")'),wrap('COUNTIFS('+mgCrit+')')
      ]]);
      sh.getRange(r,10,1,2).merge().setFormula(wrap('IF(H'+r+'>0,"追加制作・公開を確認",IF(I'+r+'>0,"セット販売導線を強化",IF(G'+r+'>=2,"セット企画・導線を検討","単品の導線を確認")))')).setFontWeight('bold').setFontColor(teal).setWrap(true);
      sh.getRange(r,2).setNumberFormat('0"位"').setHorizontalAlignment('center');
      sh.getRange(r,3,1,2).setWrap(true).setHorizontalAlignment('left');
      sh.getRange(r,5,1,5).setHorizontalAlignment('right');
      sh.getRange(r,5).setNumberFormat('#,##0"件"').setFontColor(blue).setFontWeight('bold');
      sh.getRange(r,6).setNumberFormat('#,##0"円"');
      sh.getRange(r,7,1,2).setNumberFormat('#,##0"本"');
      sh.getRange(r,8).setFontWeight('bold').setFontColor(teal);
      sh.getRange(r,9).setNumberFormat('#,##0"件"').setFontColor(gold);
      sh.setRowHeight(r,34);
    }
    sh.getRange('B32:K32').merge().setValue('URLなし＝徹底解説台帳でnote URL未登録（制作済みも含む）。セット企画は既存マガジン確認後。売上件数は需要の目安で、閲覧数・購入率は未計測。').setFontSize(9).setFontColor(gray).setWrap(true);
    sh.setRowHeight(32,27);sh.setRowHeight(33,12);
    // 元のグラフを移動するだけ。範囲・式・系列は保存。
    sh.getCharts().forEach(function(ch){var p=pos[ch.getChartId()];if(p)sh.updateChart(ch.modify().setPosition(p.r+(p.r>=20?14:0),p.c,p.x,p.y).build());});
    SpreadsheetApp.flush();
    console.log('経営判断欄の追加完了。週次KPI・需要上位5組・制作候補。既存グラフ '+sh.getCharts().length+'個。');
  } finally {lock.releaseLock();}
}

/** noteアクセス状況の手動・オンデマンド取込。認証情報やCookieは不要。 */
var SALES_ACCESS_HEADERS=['期間開始','期間終了','note集計日時','種別','キー','タイトル・流入元','URL','状態・公開日・日付','インプレッション','PV','スキ','コメント','売上円','流入割合','記事数','フォロー'];
function salesAccessPrepare() {
  var ss=salesBook_(), stage=ss.getSheetByName('noteアクセス取込');
  if(!stage) stage=ss.insertSheet('noteアクセス取込');
  if(stage.getRange('A2').getDisplayValue()!=='') throw new Error('未取込のデータが残っています。先に確認してください。');
  stage.showSheet();
  if(stage.getMaxRows()<2500)stage.insertRowsAfter(stage.getMaxRows(),2500-stage.getMaxRows());
  stage.getRange(1,1,1,16).setValues([SALES_ACCESS_HEADERS]).setBackground('#1f2d45').setFontColor('#ffffff').setFontWeight('bold');
  stage.setFrozenRows(1);
  stage.getRange('A:H').setNumberFormat('@');
  stage.getRange('I:M').setNumberFormat('#,##0');
  stage.getRange('N:N').setNumberFormat('0.0%');
  stage.getRange('O:P').setNumberFormat('0');
  stage.setColumnWidth(6,400);
  stage.setColumnWidth(18,420);
  stage.getRange('R1').setValue('取得ツールのデータをA1に貼り付けると自動更新します。').setFontColor('#1f2d45').setFontWeight('bold').setWrap(true);
  var hist=ss.getSheetByName('noteアクセス履歴');
  if(!hist){
    hist=ss.insertSheet('noteアクセス履歴');
    hist.getRange(1,1,1,17).setValues([['取得バッチ'].concat(SALES_ACCESS_HEADERS)]).setBackground('#1f2d45').setFontColor('#ffffff').setFontWeight('bold');
    hist.setFrozenRows(1);hist.setColumnWidth(7,400);
    hist.getRange('A:I').setNumberFormat('@');hist.getRange('O:O').setNumberFormat('0.0%');
    hist.hideSheet();
  }
  console.log('noteアクセス取込の準備完了。A1から見出し付きTSVを貼り付け、salesAccessImportを実行。');
}
/** 期間・キー・合計を検証。重複した期間/集計日時の再取込で履歴を水増ししない。 */
function salesAccessValidate_(rows) {
  if(!rows.length) throw new Error('取り込みデータがありません');
  var types={'全体':1,'記事':1,'マガジン':1,'メンバーシップ':1,'日別':1,'流入元':1,'流入元日別':1}, seen={};
  var totals=rows.filter(function(r){return r[3]==='全体';});
  if(totals.length!==1) throw new Error('全体データが1行必要です');
  var total=totals[0], start=total[0], end=total[1];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(total[2])) throw new Error('期間・集計日時が不正');
  rows.forEach(function(r){
    if(r.length!==16||r[0]!==start||r[1]!==end||!types[r[3]]||!r[4])throw new Error('列・期間・種別・キーの不一致');
    var key=r[3]+'|'+r[4];
    if(seen[key])throw new Error('同一期間のキー重複');
    seen[key]=true;
    for(var i=8;i<16;i++)if(r[i]!==''&&(!isFinite(Number(r[i]))||Number(r[i])<0))throw new Error('数値列の形式不正');
    if(r[3]==='記事'&&!/^https:\/\/note\.com\//.test(r[6]))throw new Error('記事URLが不正');
  });
  function sum(rs,col){return rs.reduce(function(a,x){return a+Number(x[col]||0);},0);}
  var articles=rows.filter(function(r){return r[3]==='記事';});
  var sales=rows.filter(function(r){return ['記事','マガジン','メンバーシップ'].indexOf(r[3])>=0;});
  var daily=rows.filter(function(r){return r[3]==='日別';});
  var days=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
  if(daily.length!==days)throw new Error('日別の取得日数が一致しません');
  for(var c=8;c<=12;c++)if(sum(daily,c)!==Number(total[c]||0))throw new Error('日別と全体の集計不一致（列 '+c+'）');
  for(var c=8;c<=11;c++)if(sum(articles,c)!==Number(total[c]||0))throw new Error('記事と全体の集計不一致（列 '+c+'）');
  if(sum(sales,12)!==Number(total[12]||0))throw new Error('商品別の売上と全体売上が不一致');
  var flow=rows.filter(function(r){return r[3]==='流入元';});
  var flowDaily=rows.filter(function(r){return r[3]==='流入元日別';});
  if(!flow.length)throw new Error('流入元がありません');
  flow.forEach(function(f){var detail=flowDaily.filter(function(r){return r[5]===f[5];});if(detail.length!==days||sum(detail,9)!==Number(f[9]||0))throw new Error('流入元の期間合計と日別が一致しません');});
  return {total:total,articles:articles,flow:flow,batch:start+'|'+end+'|'+total[2]};
}
function salesAccessImport() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000))throw new Error('取り込み中。再実行してください。');
  try{
    var ss=salesBook_(), stage=ss.getSheetByName('noteアクセス取込'), hist=ss.getSheetByName('noteアクセス履歴');
    if(!stage||!hist||stage.getLastRow()<2)throw new Error('取込タブにデータを貼り付けてください');
    if(stage.getRange(1,1,1,16).getDisplayValues()[0].join('|')!==SALES_ACCESS_HEADERS.join('|'))throw new Error('取込見出しが不正です');
    if(stage.getRange(2,1,stage.getLastRow()-1,16).getFormulas().some(function(r){return r.some(Boolean);}))throw new Error('数式を含むデータは受け付けません');
    var rows=stage.getRange(2,1,stage.getLastRow()-1,16).getValues().map(function(r){return r.map(function(v,i){
      if(i<8){if(typeof v==='string'&&/^\s*=/.test(v))throw new Error('数式を含むデータは受け付けません');if(v instanceof Date)return Utilities.formatDate(v,ss.getSpreadsheetTimeZone(),i===2?'yyyy-MM-dd HH:mm':'yyyy-MM-dd');return String(v||'').trim();}
      return v===''?'':Number(v);
    });}).filter(function(r){return r[0]!=='';});
    var result=salesAccessStore_(ss,hist,rows);
    stage.getRange(2,1,stage.getLastRow()-1,16).clearContent();
    stage.showSheet();hist.hideSheet();
    stage.getRange('R1').setValue('更新完了：'+result.period+'｜'+result.articles+'記事・'+result.pv+'PV').setFontColor('#0f766e');
    ss.toast('noteアクセス更新完了','売上ダッシュボード',8);
    console.log(result.message);
  } finally{lock.releaseLock();}
}
function salesAccessStore_(ss,hist,rows){
    var validated=salesAccessValidate_(rows);
    var latest=hist.getLastRow()>1?hist.getRange(2,1,hist.getLastRow()-1,17).getValues().filter(function(r){return r[4]==='全体';}).sort(function(a,b){return String(b[2]).localeCompare(String(a[2]))||String(b[3]).localeCompare(String(a[3]));})[0]:null;
    if(latest&&(String(latest[2])>validated.total[1]||(String(latest[2])===validated.total[1]&&String(latest[3])>validated.total[2])))throw new Error('保存済みより古いデータです');
    var old=hist.getLastRow()>1?hist.getRange(2,1,hist.getLastRow()-1,17).getValues():[];
    var prior=old.filter(function(r){return r[4]==='全体'&&String(r[2])<validated.total[1]&&Math.round((Date.parse(r[2])-Date.parse(r[1]))/86400000)===Math.round((Date.parse(validated.total[1])-Date.parse(validated.total[0]))/86400000);}).sort(function(a,b){return String(b[2]).localeCompare(String(a[2]))||String(b[3]).localeCompare(String(a[3]));})[0];
    var exact=old.filter(function(r){return r[0]===validated.batch;});
    if(exact.length){
      if(exact.length!==rows.length)throw new Error('同一バッチの件数が異なるため確認が必要です');
      var byKey={};exact.forEach(function(r){byKey[r[4]+'|'+r[5]]=r.slice(1);});
      if(rows.some(function(r){var e=byKey[r[3]+'|'+r[4]];return !e||JSON.stringify(e)!==JSON.stringify(r);}))throw new Error('同一バッチの内容が異なります。noteの次回集計後に再取得してください');
    }
    if(!exact.length){
      var row=hist.getLastRow()+1, need=row+rows.length-1-hist.getMaxRows();
      if(need>0)hist.insertRowsAfter(hist.getMaxRows(),need+50);
      hist.getRange(row,1,rows.length,17).setValues(rows.map(function(r){return [validated.batch].concat(r);}));
    }
    salesAccessDashboard_(ss,validated,prior);
    SpreadsheetApp.flush();
    return {message:'noteアクセス '+rows.length+'行を検証・保管。記事 '+validated.articles.length+'件、全体 '+validated.total[9]+'PV、'+validated.total[12]+'円。ダッシュボード更新完了。',period:validated.total[0]+'〜'+validated.total[1],pv:validated.total[9],revenue:validated.total[12],articles:validated.articles.length};
}
function salesAccessId_(url) {
  var m=String(url||'').match(/\/n\/(n[0-9a-z]+)(?:[/?#]|$)/i);
  return m?m[1].toLowerCase():'';
}
function salesAccessSegments_(flow) {
  var groups={};
  flow.forEach(function(r){
    var n=r[5],g;
    if(n==='Google')g='Google検索';
    else if(/search\.yahoo|bing\.com/i.test(n))g='Yahoo!・Bing';
    else if(n==='no referrer')g='直接・不明';
    else if(n==='note.com')g='note内';
    else if(n==='thinking-online.com')g='自社サイト';
    else if(n==='lstep.app')g='Lステップ';
    else if(/youtube\.com/i.test(n))g='YouTube';
    else g='その他';
    groups[g]=(groups[g]||0)+Number(r[9]||0);
  });
  var rows=Object.keys(groups).map(function(g){return [g,groups[g]];}).sort(function(a,b){return b[1]-a[1];});
  return rows;
}
function salesAccessDashboard_(ss,v,prior) {
  var sh=ss.getSheetByName(SALES.SUMMARY_SHEET), cat=ss.getSheetByName(SALES.KAISETSU_SHEET);
  if(!sh||!cat||!String(sh.getRange('B34').getDisplayValue()).includes('売上の推移'))throw new Error('ダッシュボードの構成が想定と異なります');
  // ガター列は旧ランキングのスピル範囲を分断するため、元の列構成に戻す。
  if(sh.getColumnWidth(7)===16){
    if(sh.getRange('H20').getDisplayValue()!=='記事の流入元｜PV構成')throw new Error('アクセス分析の列構成が想定と異なります');
    sh.deleteColumn(7);
  }
  var navy='#1f2d45', bg='#eef1f5', blue='#2563eb', gold='#b45309', gray='#64748b', teal='#0f766e';
  var A="'売上'!A2:A", C="'売上'!C2:C", H="'売上'!H2:H", start='EOMONTH(TODAY(),-1)+1', end='EOMONTH(TODAY(),0)+1';
  function amt(s,e,k){return 'SUMIFS('+H+','+A+',">="&('+s+'),'+A+',"<"&('+e+')'+(k?','+C+',"'+k+'"':'')+')';}
  function cnt(s,e,k){return 'COUNTIFS('+A+',">="&('+s+'),'+A+',"<"&('+e+')'+(k?','+C+',"'+k+'"':'')+')';}
  function past(s,e){return '('+amt(s,e,'徹底解説')+'+'+amt(s,e,'マガジン')+')';}
  function delta(cur,old){return '=IF('+cur+'>'+old+',"▲ +",IF('+cur+'<'+old+',"▼ −","→ "))&TEXT(ABS('+cur+'-'+old+'),"#,##0")&"円"';}
  var month=amt(start,end), today=amt('TODAY()','TODAY()+1'), pq=past(start,end), count=cnt(start,end), week=past('TODAY()-7','TODAY()'), priorWeek=past('TODAY()-14','TODAY()-7');
  var prevMonth=amt('EOMONTH(TODAY(),-2)+1','EDATE(TODAY(),-1)+1');
  var single=amt(start,end,'徹底解説'), mag=amt(start,end,'マガジン');
  var singleN=cnt(start,end,'徹底解説'), magN=cnt(start,end,'マガジン');
  sh.getRange('B4:K33').breakApart().clearContent().clearFormat().setBackground(bg).setFontFamily('Noto Sans JP').setFontColor(navy).setVerticalAlignment('middle');
  sh.showRows(4,30);
  function heading(r,tx){sh.getRange(r,2,1,10).merge().setValue(tx).setFontSize(12).setFontWeight('bold').setHorizontalAlignment('left');sh.setRowHeight(r,28);}
  function card(r,col,w,label,value,detail,color,format,hero) {
    sh.getRange(r,col,3,w).setBackground(hero?color:'#ffffff').setHorizontalAlignment('center').setVerticalAlignment('middle');
    var f=hero?'#ffffff':color;
    sh.getRange(r,col,1,w).merge().setValue(label).setFontSize(10).setFontWeight('bold').setFontColor(f);
    var c=sh.getRange(r+1,col,1,w).merge();
    if(typeof value==='string'&&value[0]==='=')c.setFormula(value);else c.setValue(value);
    c.setNumberFormat(format).setFontSize(hero?24:21).setFontWeight('bold').setFontColor(f);
    var d=sh.getRange(r+2,col,1,w).merge();
    if(typeof detail==='string'&&detail[0]==='=')d.setFormula(detail);else d.setValue(detail);
    d.setFontSize(9).setFontColor(hero?'#e2e8f0':gray);
  }
  heading(4,'売上｜今日と今月');
  card(5,2,3,'今月の売上','='+month,delta(month,prevMonth)+'&" 先月同日比｜"&'+count+'&"件"',navy,'#,##0"円"',true);
  card(5,5,3,'今日の売上','='+today,'='+cnt('TODAY()','TODAY()+1')+'&"件"',navy,'#,##0"円"',false);
  card(5,8,4,'過去問・直近7日','='+week,delta(week,priorWeek)+'&" 前週比｜今月 "&('+singleN+'+'+magN+')&"件"',navy,'#,##0"円"',false);
  sh.setRowHeight(5,25);sh.setRowHeight(6,42);sh.setRowHeight(7,25);sh.setRowHeight(8,10);

  heading(9,'今月の売上内訳');
  sh.getRange('B9').setFormula('="今月の売上内訳｜過去問 "&TEXT('+pq+',"#,##0")&"円"');
  card(10,2,3,'単品','='+single,'='+singleN+'&"件"',blue,'#,##0"円"',false);
  card(10,5,3,'マガジン','='+mag,'='+magN+'&"件｜過去問売上の "&IFERROR(TEXT('+mag+'/'+pq+',"0.0%"),"—")',gold,'#,##0"円"',false);
  card(10,8,4,'その他','='+month+'-'+single+'-'+mag,'=('+count+'-'+singleN+'-'+magN+')&"件"',gray,'#,##0"円"',false);
  sh.setRowHeight(10,24);sh.setRowHeight(11,38);sh.setRowHeight(12,24);sh.setRowHeight(13,10);

  var t=v.total, pv=Number(t[9]), rev=Number(t[12]), seg=salesAccessSegments_(v.flow);
  var totalFlow=seg.reduce(function(a,x){return a+x[1];},0);
  var search=seg.filter(function(r){return r[0]==='Google検索'||r[0]==='Yahoo!・Bing';}).reduce(function(a,r){return a+r[1];},0);
  heading(14,'集客｜noteアクセス '+t[0].slice(5).replace('-','/')+'〜'+t[1].slice(5).replace('-','/'));
  var previous=prior?(' ｜前回 '+(pv-Number(prior[10])>=0?'+':'')+(pv-Number(prior[10])).toLocaleString()+'PV'):'';
  card(15,2,3,'記事の閲覧数',pv,'表示 '+Number(t[8]).toLocaleString()+'回'+previous,blue,'#,##0"PV"',false);
  card(15,5,3,'検索からの流入',totalFlow?search/totalFlow:'—',search.toLocaleString()+'PV（Google・Yahoo!等）',teal,'0.0%',false);
  card(15,8,4,'1,000PVあたり売上',pv?rev/pv*1000:'—','note全体 '+rev.toLocaleString()+'円',navy,'#,##0"円"',false);
  sh.setRowHeight(15,24);sh.setRowHeight(16,38);sh.setRowHeight(17,24);
  sh.getRange('B18:K18').merge().setValue('アクセス集計：'+t[2]+'（確定期間を手動更新）｜購入率ではなく参考指標。売上は手数料控除前・マガジンは公開価格推定を含む。').setFontSize(9).setFontColor(gray).setWrap(true);sh.setRowHeight(18,27);sh.setRowHeight(19,10);
  var stage=ss.getSheetByName('noteアクセス取込');
  var updateUrl=stage?ss.getUrl()+'#gid='+stage.getSheetId()+'&range=A1':'';
  if(updateUrl){
    var note=sh.getRange('B18').getDisplayValue(), linkText='　｜ noteアクセスを更新';
    sh.getRange('B18').setRichTextValue(SpreadsheetApp.newRichTextValue().setText(note+linkText).setLinkUrl(note.length+3,note.length+linkText.length,updateUrl).build());
  }
  sh.getRange('B2').setFormula('="累計 "&TEXT(SUM('+H+'),"#,##0")&"円  ｜  販売 "&COUNT('+A+')&"件  ｜  売上は自動更新・アクセスは取得時点"');

  // 有料の徹底解説台帳に載る記事のみを対象とする（無料まとめ記事を誤って販売改善候補にしない）。
  var catalog={};
  cat.getRange(2,1,Math.max(1,cat.getLastRow()-1),13).getDisplayValues().forEach(function(r){
    var id=salesAccessId_(r[12]);if(id&&r[0]&&r[1]&&r[2]) catalog[id]=[r[0].replace('大学',''),r[1],r[2],r[3]].join(' ');
  });
  var matched=v.articles.filter(function(r){return catalog[salesAccessId_(r[6])]&&String(r[7]).includes('公開中');});
  var low=matched.filter(function(r){return Number(r[9])>0&&Number(r[12]||0)===0;}).sort(function(a,b){return Number(b[9])-Number(a[9]);}).slice(0,3);
  var exposure=matched.filter(function(r){return Number(r[9])>=15&&Number(r[12])>0;}).sort(function(a,b){return Number(a[8])-Number(b[8])||Number(b[12])-Number(a[12]);}).slice(0,3);
  var candidates=low.map(function(r){return [r,'導線改善'];}).concat(exposure.map(function(r){return [r,'露出強化'];}));
  sh.getRange('B20:F20').merge().setValue('次の改善候補｜有料過去問').setBackground(navy).setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
  sh.getRange('G20:K20').merge().setValue('記事の流入元｜PV構成').setBackground('#31546a').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11);
  sh.setRowHeight(20,29);
  sh.getRange('B21:F21').setValues([['','商品','PV','売上','打ち手']]);
  sh.getRange('G21:H21').merge().setValue('流入元');sh.getRange('I21:K21').setValues([['PV','割合','']]);
  ['B21:F21','G21:K21'].forEach(function(a1){sh.getRange(a1).setBackground('#dfe5ef').setFontWeight('bold').setFontSize(9).setHorizontalAlignment('center');});sh.setRowHeight(21,26);
  for(var i=0;i<8;i++){
    var r=22+i;
    sh.getRange(r,2,1,5).setBackground(i%2?'#f8fafc':'#ffffff').setFontSize(10);
    sh.getRange(r,7,1,5).setBackground(i%2?'#f8fafc':'#ffffff').setFontSize(10);
    sh.setRowHeight(r,33);
    if(i<candidates.length){
      var a=candidates[i][0], act=candidates[i][1], label=catalog[salesAccessId_(a[6])];
      sh.getRange(r,2).setValue(i+1).setNumberFormat('0').setHorizontalAlignment('center').setFontColor(gray);
      sh.getRange(r,3).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(label).setLinkUrl(a[6]).build()).setWrap(true);
      sh.getRange(r,4).setValue(Number(a[9])).setNumberFormat('#,##0').setHorizontalAlignment('right').setFontColor(blue).setFontWeight('bold');
      sh.getRange(r,5).setValue(Number(a[12]||0)).setNumberFormat('#,##0"円"').setHorizontalAlignment('right');
      sh.getRange(r,6).setValue(act).setFontColor(act==='導線改善'?gold:teal).setFontWeight('bold').setHorizontalAlignment('center');
    }
    if(i<seg.length){
      sh.getRange(r,7,1,2).merge().setValue(seg[i][0]).setWrap(true).setHorizontalAlignment('left');
      sh.getRange(r,9).setValue(seg[i][1]).setNumberFormat('#,##0').setHorizontalAlignment('right');
      sh.getRange(r,10).setValue(totalFlow?seg[i][1]/totalFlow:0).setNumberFormat('0.0%').setHorizontalAlignment('right').setFontWeight('bold');
      sh.getRange(r,11).setFormula('=SPARKLINE(J'+r+',{"charttype","bar";"max",1;"color1","#2563eb"})');
    }
  }
  sh.getRange('B28:F29').merge().setValue('導線改善：閲覧が多いのに売上表示なし。露出強化：販売実績あり・表示回数が少ない候補。改善効果は次回比較で確認。').setFontSize(9).setFontColor(gray).setWrap(true);
  sh.getRange('B28:F29').setBackground('#ffffff');
  sh.getRange('B30:F30').merge().setValue('記事・マガジン・日別・流入元の元データは履歴に保管。').setFontSize(9).setFontColor(gray).setWrap(true);
  sh.getRange('G30:K30').merge().setValue('流入元はPVの内訳。購入経路や売上貢献を表すものではない。').setFontSize(9).setFontColor(gray).setWrap(true);sh.setRowHeight(30,32);
  sh.getRange('B20:F30').setBorder(null,null,null,true,null,null,bg,SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.getRange('G20:K30').setBorder(null,true,null,null,null,null,bg,SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.hideRows(31,3);
  console.log('徹底解説台帳と照合した記事 '+matched.length+'件。改善候補 '+candidates.length+'件。');
}

/** 保存済みの最新スナップショットで表示だけを再構築する。売上・アクセス履歴は変更しない。 */
function salesAccessRefreshDashboard() {
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000))throw new Error('取り込み中。再実行してください。');
  try {
    var ss=salesBook_(),hist=ss.getSheetByName('noteアクセス履歴');
    if(!hist||hist.getLastRow()<2)throw new Error('保存済みのアクセスデータがありません');
    var old=hist.getRange(2,1,hist.getLastRow()-1,17).getValues();
    var totals=old.filter(function(r){return r[4]==='全体';}).sort(function(a,b){return String(b[2]).localeCompare(String(a[2]))||String(b[3]).localeCompare(String(a[3]));});
    var latest=totals[0];
    var v=salesAccessValidate_(old.filter(function(r){return r[0]===latest[0];}).map(function(r){return r.slice(1);}));
    var prior=totals.filter(function(r){return String(r[2])<v.total[1]&&Math.round((Date.parse(r[2])-Date.parse(r[1]))/86400000)===Math.round((Date.parse(v.total[1])-Date.parse(v.total[0]))/86400000);})[0];
    salesAccessDashboard_(ss,v,prior);
    SpreadsheetApp.flush();
    console.log('保存済みのアクセスデータから表示更新完了。');
  }finally{lock.releaseLock();}
}


/** 手動貼り付けのときだけ実行。通常の売上・Gmail・Slack処理には触れない。 */
function salesAccessOnEdit(e){
  if(!e||!e.range)return;
  var range=e.range,stage=range.getSheet();
  if(stage.getName()!=='noteアクセス取込'||range.getRow()!==1||range.getColumn()!==1||range.getNumRows()<2||range.getNumColumns()!==16)return;
  try{
    if(e.source.getId()!==salesBook_().getId())return;
    stage.getRange('R1').setValue('検証・更新中…').setFontColor('#1f2d45');
    e.source.toast('合計・期間を検証しています','noteアクセス',5);
    salesAccessImport();
  }catch(err){
    stage.getRange('R1').setValue('更新できませんでした：'+String(err.message||err)).setFontColor('#b45309');
    e.source.toast('更新中止：'+String(err.message||err),'noteアクセス',10);
    console.log('noteアクセス取込中止：'+String(err.message||err));
  }
}
/** 一度だけ実行。シートへの貼り付けで取り込む専用トリガーを作成。 */
function salesAccessInstallOnEdit(){
  var ss=salesBook_();
  salesAccessPrepare();
  var triggers=ScriptApp.getProjectTriggers().filter(function(t){return t.getHandlerFunction()==='salesAccessOnEdit';});
  if(!triggers.length)ScriptApp.newTrigger('salesAccessOnEdit').forSpreadsheet(ss).onEdit().create();
  if(triggers.length>1)throw new Error('取込トリガーが複数存在します。設定を確認してください');
  salesAccessRefreshDashboard();
  console.log('noteアクセス取込専用の編集トリガー準備完了。取込タブID: '+ss.getSheetByName('noteアクセス取込').getSheetId());
}

/** 既存集計範囲・位置をそのまま使い、横棒3図のみを新規の正常なグラフ設定へ戻す。 */
function salesAccessRepairCharts(){
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(30000))throw new Error('取り込み中です');
  try{
    var sh=salesBook_().getSheetByName(SALES.SUMMARY_SHEET), replacements=[];
    sh.getCharts().forEach(function(ch){
      var title=String(ch.getOptions().get('title')||'');
      if(!/本ごとの売上金額|大学別売上｜|年度別の売上金額/.test(title))return;
      var ci=ch.getContainerInfo(), ranges=ch.getRanges(), uni=/大学別/.test(title), book=/本ごと/.test(title), max=0;
      if(!ranges.length)throw new Error('グラフの元データがありません：'+title);
      ranges.forEach(function(r){r.getValues().forEach(function(a){var n=a.filter(function(x){return typeof x==='number'&&isFinite(x)&&x>=0;}).reduce(function(v,x){return v+x;},0);max=Math.max(max,n);});});
      var b=sh.newChart().setChartType(Charts.ChartType.BAR).setPosition(ci.getAnchorRow(),ci.getAnchorColumn(),ci.getOffsetX(),ci.getOffsetY())
        .setNumHeaders(ch.getNumHeaders()).setTransposeRowsAndColumns(ch.getTransposeRowsAndColumns())
        .setMergeStrategy(ch.getMergeStrategy()).setHiddenDimensionStrategy(ch.getHiddenDimensionStrategy());
      ranges.forEach(function(r){b.addRange(r);});
      b.setOption('title',title).setOption('width',530).setOption('height',book?400:205)
        .setOption('colors',uni?['#2563eb','#d97706']:['#2563eb'])
        .setOption('isStacked',uni)
        .setOption('legend',uni?{position:'top',textStyle:{fontSize:10}}:{position:'none'})
        .setOption('hAxis',{format:'#,##0',minValue:0,maxValue:Math.ceil(max*1.18/100)*100,textStyle:{fontSize:10}})
        .setOption('vAxis',{textStyle:{fontSize:10}})
        .setOption('titleTextStyle',{fontSize:12,bold:true,color:'#1f2d45'})
        .setOption('backgroundColor','#ffffff');
      replacements.push({old:ch,newChart:b.build(),title:title,max:max});
    });
    if(replacements.length!==3)throw new Error('横棒グラフ3件が見つかりません');
    replacements.forEach(function(x){sh.insertChart(x.newChart);sh.removeChart(x.old);console.log('再構築：'+x.title+'｜最大値 '+x.max);});
    SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
}
