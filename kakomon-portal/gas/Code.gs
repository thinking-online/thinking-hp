/**
 * THINKING 過去問ポータル — Google Apps Script（API＋運用メニュー）
 *
 * このファイルはスプレッドシート「【過去問ポータル】DB」に紐づく Apps Script に貼り付ける。
 * 設計の全体像は kakomon-portal/開発ガイド.md を参照。
 *
 * API（Webアプリとしてデプロイ）
 *   GET  ?action=ping
 *   GET  ?action=boot&token=<LINE IDトークン>&etag=<前回のetag>
 *   GET  ?action=boot&key=<確認用リンクのキー>&etag=<前回のetag>   LINEログインなしの確認用（塾生の表示／未購入者の表示）
 *   GET  ?action=kaisetsu   ログイン不要・公開。「徹底解説」タブで note 記事URL（M列）が入っている行の一覧（公開ページ /kaisetsu/ 用）。
 *                           返すのは大学・学部・年度・科目・note URL・noteタイトル・問題数・価格だけ（ドライブのリンクは返さない）
 *   POST {action:"fav", token, book, on}     お気に入りの登録/解除
 *   POST {action:"log", token, kind, book, title}  閲覧ログ（kind: view=教材を開いた／book=問題集のページ／search0=検索で見つからなかった言葉）
 *   POST {action:"done", token, book, file, title, on}  教材の「やった」チェック
 *   POST {action:"report", token, book, file, page, kind, text, photos:[base64 JPEG]}  教材の修正依頼
 *   boot の reqs：本人が送った修正依頼と、その状態・運営からのひとこと（シート「修正依頼」の「生徒へのひとこと」）
 *
 * 運用メニュー（スプレッドシート上部「過去問ポータル」）
 *   教材を追加 / 選択行のPDFを差し替え / フォルダから取り込み / 点検 / 利用状況のまとめ / 初期セットアップ
 *
 * 毎週月曜の朝7時に「利用状況」シートを作り直し、「利用状況（週ごと）」に1行足す（weeklyReport）。
 * 1時間ごとに、シートの中身（問題集・教材・大学・設定）が前回から変わっていれば一覧を作り直して全員に反映する（autoRefreshCatalog）。
 *   手で直した分は onSheetEdit ですぐ反映。API や取り込みで足した分も、遅くとも1時間で反映される。
 *   同じ1時間ごとに、徹底解説の受け取り箱で片づけ済みの元PDFをゴミ箱へ移す（cleanupInbox_・タブ「受け取り箱の記録」）。
 *   同じ1時間ごとに、完成した徹底解説をポータルに載せ、完成PDF（K列）を直した分は同じファイルIDのまま差し替える（syncKaisetsuToPortal_）。
 */

var VERSION = '1.6.0';

/** シートの構造（列・入力規則・トリガー）を変えたら1つ上げる。シートを開いたときに自動でセットアップが走る */
var SETUP_VERSION = 23;

var SHEET = {
  BOOKS: '問題集',
  ITEMS: '教材',
  UNIS: '大学',
  USERS: '利用者',
  CONFIG: '設定',
  FAVS: 'お気に入り',
  DONE: 'やった',
  LOGS: '閲覧ログ',
  REPORT: '利用状況',
  REPORT_WEEKS: '利用状況（週ごと）',
  STUDENTS: '生徒ごとの進み具合',   // 以前の一覧シート（今は作らない。セットアップで消す）
  REQ: '修正依頼'
};

var HEAD = {
  BOOKS: ['ID', 'グループ', '大学', '大学よみ', '問題集名', '対応する学部・日程', '検索キーワード', '公開', 'サンプル', '並び順', 'メモ'],
  ITEMS: ['問題集名', '区分', 'タイトル', 'ファイル', '公開', '並び順', '更新日', 'メモ', '無料公開'],
  UNIS: ['大学', '画像', 'ひとこと', 'メモ'],
  USERS: ['LINE表示名', 'LINE ID', '初回アクセス', '最終アクセス', '氏名メモ', '購入した問題集', '購入した大学（セット）', '期限', 'スタッフ', '停止', 'メモ'],
  FAVS: ['LINE ID', '問題集ID', '登録日時'],
  DONE: ['LINE ID', '問題集ID', 'ファイルID', '教材', '日時', '名前'],
  LOGS: ['日時', 'LINE ID', '種別', '問題集ID', 'タイトル', '区分'],
  REQ: ['受付日時', '状態', '名前', '区分', '問題集', '教材', '教材を開く', 'ページ', '種類', '内容', '写真', '対応メモ', 'LINE ID', 'ファイルID', '生徒へのひとこと'],
  REPORT_WEEKS: ['週のはじめ', '来た人', '塾生', '購入者', 'ゲスト', 'スタッフ', '問題集ページを見た回数', '教材を開いた回数', 'やったチェック', '検索で見つからなかった回数']
};

var KINDS = ['戦略編', '年度別解説', '大問別', '単語帳', '模試', '解説', 'その他'];

var DEFAULT_CONFIG = [
  ['ポータル名', 'THINKING 合格部屋', '画面上部の名前'],
  ['LINEチャネルID', '', 'LIFFアプリを作ったLINEログインチャネルの「チャネルID」（数字）'],
  ['CAMPUS_API_URL', 'https://script.google.com/macros/s/AKfycbwNuxYxMqk5rv4LXBHmp9QnafbowzEdGgfJv0AcZUXNJoy3zn8pfbFqD_XG0E4f4lJm/exec', '塾生判定に使う THINKING CAMPUS のAPI'],
  ['CAMPUS_URL', 'https://liff.line.me/2010454771-l3vZsfjz', '未登録の塾生に案内する THINKING CAMPUS'],
  ['購入案内URL', 'https://lin.ee/yJ8MFVb', 'ロック中の問題集の「購入はこちら」の飛び先'],
  ['公式LINE_URL', 'https://lin.ee/yJ8MFVb', '問い合わせ先'],
  ['グループ順', '早慶,MARCH,関関同立,日東駒専,産近甲龍,国公立,その他', 'ホームに並ぶ順番（カンマ区切り）'],
  ['問題集リストURL', 'https://thinking-online.com/kakomon-portal/seed/books.csv', '問題集の一覧の元データ（GitHub）。シートを開くと差分が自動で反映される'],
  ['確認用リンク（塾生の表示）', '7ccc70f5d82bdef9e7848168a65cf1cc16d33c84cf3a278810e23aef4491a0d9', 'LINEログインなしで塾生と同じ表示を見るリンクのキー（スタッフ用）。「停止」で無効。新しい文字列を入れるとキーが変わる'],
  ['確認用リンク（未購入者の表示）', '950261aa90e0cd3cf92c0442f1672fce937f9910799634ec985f94d7808dc784', 'LINEログインなしで未購入者（ゲスト）と同じ表示を見るリンクのキー。「停止」で無効。新しい文字列を入れるとキーが変わる'],
  ['NEW表示日数', '14', 'この日数以内に追加・更新された教材に NEW / 更新 を付ける'],
  ['保存先フォルダID', '', '初期セットアップで自動作成（触らない）']
];

/* ======================================================================
 * Webアプリ（API）
 * ==================================================================== */

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'ping') return json_({ ok: true, version: VERSION, time: new Date().toISOString() });
    if (p.action === 'kaisetsu') return json_(kaisetsuPublic_());   // ログイン不要の公開一覧（boot より前に置く。トリガーの確認もしない＝速さのため）
    if (p.action === 'boot') ensureTriggersOnce_();
    if (p.action === 'boot' && p.key) return json_(bootByKey_(p.key, p.etag || ''));
    if (p.action === 'boot') return json_(boot_(p.token, p.etag || ''));
    return json_({ status: 'error', reason: 'unknown action' });
  } catch (err) {
    return json_({ status: 'error', reason: String(err && err.message || err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'kreq') return json_(kaisetsuRequest_(body));   // 公開ページ /kaisetsu/ の「作ってほしい過去問」。ログイン不要
    var me = auth_(body.token);
    if (!me) return json_({ status: 'unauthorized' });
    if (body.action === 'fav') return json_(toggleFav_(me.uid, String(body.book || ''), !!body.on));
    if (body.action === 'log') {
      var kind = { view: 'view', book: 'book', search0: 'search0' }[body.kind] || 'view';
      appendLog_(me.uid, kind, String(body.book || ''), String(body.title || '').slice(0, 100), access_(me).role);
      return json_({ status: 'ok' });
    }
    if (body.action === 'report') return json_(saveRequest_(me, body));
    if (body.action === 'done') return json_(toggleDone_(me, String(body.book || ''), String(body.file || ''), String(body.title || ''), !!body.on));
    return json_({ status: 'error', reason: 'unknown action' });
  } catch (err) {
    return json_({ status: 'error', reason: String(err && err.message || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------- 徹底解説の公開一覧（action=kaisetsu・ログイン不要） ----------------
 * 公開ページ /products と /kaisetsu/（thinking-online.com）が読む。「徹底解説」タブで M列（note記事URL）が
 * https://note.com/ で始まる行＝いま note で読める・買える記事だけを返す。シートの M列を埋めれば、デプロイなしで次の更新から出る。
 * 返すのは 大学・学部・年度・科目・note URL・noteタイトル（＋タイトルから取った問題数・範囲、note価格）だけ。
 * plan は「公開予定」（塾長 2026/12/25）：note の URL がまだ無く、状態が 1_〜4_ の行の 大学・学部・年度・科目だけ。未着・保留・試験なしは入れない。
 * 問題PDF・解答PDF・完成PDF・原稿・画像フォルダなどドライブのリンク（E・F・G・K・O・P・R・U列）は絶対に返さない。
 * 列は1行目の見出しの名前で探す（列を足しても崩れない）。見出しが見つからない時だけ今の位置（A・B・C・D・M・N・W）を使う。
 * 速さ：CacheService に KAISETSU.TTL 秒ためる。徹底解説タブを手で直した時は onSheetEdit がすぐ消す（API での書き込みは TTL で反映）。
 */
var KAISETSU = { SHEET: '徹底解説', TTL: 300, FORMAT: 2 };

/* ---------------- 作ってほしい過去問のリクエスト（公開ページ /kaisetsu/ から。ログイン不要） ----------------
 * 「解説リクエスト」タブに、1年度＝1行で足す（「どの年度でも」は年度を空に）。M・N列（自動の式）と O列には書かない。
 * 本名・電話などは聞かない。LINEの名前（表示名。空でもよい）は C列へ入れる（塾長 2026/12/28：公開のお知らせのため）。
 * 名前だけでは LINE を送れないので、受付番号を返し、本人が公式LINEでその番号を送ってくれた時に、D列へトークを控える。
 * だれでも送れる口なので：項目ごとに長さを切る・式として動く文字で始まる時は文字にする・1時間に KREQ.HOUR 件まで・同じ送信（id）は1回だけ。
 */
var KREQ = { SHEET: '解説リクエスト', HOUR: 80, YMIN: 2012, YMAX: 2030, GRADES: ['高3', '高2', '高1', '既卒', '保護者', 'その他'] };

function kreqClean_(v, n) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
  return /^[=+\-@']/.test(s) ? "'" + s : s;   // 式にしない
}
/** 送られてきた中身を確かめて、シートの行（見出しの名前 → 値）にする。だめなら null。シートに触らないので node でも試せる */
function kreqRows_(body, no, when) {
  var u = kreqClean_(body.u, 30), f = kreqClean_(body.f, 40);
  if (u.length < 2 || !f) return null;
  if (KREQ.GRADES.indexOf(body.g) < 0) return null;
  var ys = (Array.isArray(body.y) ? body.y : []).map(Number).filter(function (y, i, a) { return y >= KREQ.YMIN && y <= KREQ.YMAX && y % 1 === 0 && a.indexOf(y) === i; }).slice(0, 8);
  return (ys.length ? ys : ['']).map(function (y) {
    return { '受付日時': when, '状態': '未対応', 'LINEの名前': kreqClean_(body.l, 30), '大学': u, '学部・日程': f, '年度（空＝どの年度でも）': y, '学年・受験する年': body.g, '要望・ひとこと': kreqClean_(body.m, 300), 'どこから来たか': body.src === '/products' ? 'HPの過去問解説' : '過去問解説ページ', '受付番号': no };
  });
}
function kaisetsuRequest_(body) {
  if (body.hp) return { status: 'ok', no: '1000' };   // 人には見えない欄に入っていたら、機械の送信。受けたふりをして捨てる
  var cache = CacheService.getScriptCache(), id = String(body.id || '').slice(0, 40), lock = LockService.getScriptLock();
  if (!kreqRows_(body, '', '')) return { status: 'error', reason: 'empty' };
  if (!lock.tryLock(15000)) return { status: 'error', reason: 'busy' };
  try {
    var same = id && cache.get('kreq:' + id);
    if (same) return { status: 'ok', no: same };
    var hk = 'kreqh:' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMddHH'), cnt = Number(cache.get(hk) || 0);
    if (cnt >= KREQ.HOUR) return { status: 'error', reason: 'limit' };
    var sh = sheet_(KREQ.SHEET), head = sh.getRange(2, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    if (head.indexOf('受付番号') < 0) return { status: 'error', reason: 'sheet' };
    var props = PropertiesService.getScriptProperties(), no = String(Math.max(1000, Number(props.getProperty('kreqNo') || 1000)) + 1);
    var rows = kreqRows_(body, no, new Date());
    // 受付日時（A列）のいちばん下の次の行から。M・N列は自動の式が広がる所なので触らない
    var a = sh.getRange(3, 1, Math.max(1, sh.getMaxRows() - 2), 1).getValues(), last = a.length;
    while (last > 0 && a[last - 1][0] === '') last--;
    var at = 3 + last;
    if (at + rows.length - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
    rows.forEach(function (r, i) { Object.keys(r).forEach(function (k) { var c = head.indexOf(k); if (c >= 0) sh.getRange(at + i, c + 1).setValue(r[k]); }); });
    props.setProperty('kreqNo', no); cache.put(hk, String(cnt + 1), 3700); if (id) cache.put('kreq:' + id, no, 21600);
    return { status: 'ok', no: no };
  } finally { lock.releaseLock(); }
}

function kaisetsuPublic_() {
  var cache = CacheService.getScriptCache(), key = 'kaisetsu:' + KAISETSU.FORMAT;
  var hit = getChunked_(cache, key);
  if (hit) return JSON.parse(hit);
  var sh = SpreadsheetApp.getActive().getSheetByName(KAISETSU.SHEET);
  var res = buildKaisetsu_(sh && sh.getLastRow() > 1 ? sh.getDataRange().getDisplayValues() : []);
  res.updated = new Date().toISOString();
  try { putChunked_(cache, key, JSON.stringify(res), KAISETSU.TTL); } catch (e) { /* ためられなくても返す */ }
  return res;
}

/** シートの値（1行目が見出し）から公開してよい項目だけを取り出す。シートに触らないので node でも試せる */
function buildKaisetsu_(values) {
  var head = (values[0] || []).map(function (h) { return String(h || '').split('\n')[0].trim(); });
  var find = function (test, fallback) {
    for (var i = 0; i < head.length; i++) if (test(head[i])) return i;
    return fallback;
  };
  var c = {
    u: find(function (h) { return h === '大学'; }, 0),
    f: find(function (h) { return /^学部/.test(h); }, 1),
    y: find(function (h) { return h === '年度'; }, 2),
    k: find(function (h) { return h === '科目'; }, 3),
    url: find(function (h) { return /^note.*URL/i.test(h); }, 12),
    n: find(function (h) { return /^noteタイトル/.test(h); }, 13),
    p: find(function (h) { return /^note価格/.test(h); }, 22),
    st: find(function (h) { return h === '状態'; }, 7)
  };
  var cell = function (r, i) { return String(r[i] == null ? '' : r[i]).replace(/\s+/g, ' ').trim(); };
  var items = [], plan = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var url = cell(row, c.url);
    var u = cell(row, c.u), f = cell(row, c.f), y = cell(row, c.y).replace(/[^0-9]/g, '').slice(0, 4), k = cell(row, c.k);
    if (!u || !y) continue;
    // note の記事URLだけ（それ以外の文字・別のサイトのURLは出さない）。URL がまだ無く、本を作っている・できている行（状態が 1_〜4_）は「公開予定」
    if (!/^https:\/\/note\.com\/[A-Za-z0-9_\-]+\/n\/[A-Za-z0-9]+\/?$/.test(url)) {
      if (!url && f && /^[1-4]_/.test(cell(row, c.st))) plan.push({ u: u.slice(0, 40), f: f.slice(0, 40), y: Number(y), k: k.slice(0, 20) });
      continue;
    }
    var title = cell(row, c.n).slice(0, 200);
    var it = { u: u.slice(0, 40), f: f.slice(0, 40), y: Number(y), k: k.slice(0, 20), url: url, n: title };
    var q = title.match(/全\s*(\d{1,3})\s*問/);
    if (q) it.q = Number(q[1]);
    var sc = title.match(/過去問(?:の解答・解説)?\s*(大問[^\s全]+)\s*全/);   // 例「大問II・III」（一部の大問だけを扱う年度）
    if (sc) it.sc = sc[1];
    var br = title.match(/【([^】]+)】/);   // 例【早稲田大学 政治経済学部 英語 2026】→ 見せる科目は「英語」
    if (br) {
      var rest = br[1].split(/\s+/).filter(function (w) { return w && w !== u && w !== f && w !== y; });
      if (rest.length === 1 && rest[0].length <= 10) it.s = rest[0];
    }
    var pr = cell(row, c.p).replace(/,/g, '').match(/(\d{2,6})\s*円/);
    if (pr) it.p = Number(pr[1]);
    items.push(it);
  }
  return { status: 'ok', v: KAISETSU.FORMAT, items: items, plan: plan };
}

/** 起動時の1リクエストで、本人・権限・一覧・お気に入りをまとめて返す */
function boot_(token, clientEtag) {
  var me = auth_(token);
  if (!me) return { status: 'unauthorized' };

  var access = access_(me);
  logVisit_(me, access.role);
  var res = bootResponse_({ name: me.name, role: '' }, access, favsOf_(me.uid), clientEtag);
  res.done = doneOf_(me.uid);
  res.reqs = reqIndex_()[me.uid] || [];
  return res;
}

/** その日はじめて開いたときだけ「来た」を記録する（毎回シートに書くと起動が遅くなるため） */
function logVisit_(me, role) {
  var cache = CacheService.getScriptCache();
  var key = 'visit:' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd') + ':' + me.uid;
  if (cache.get(key)) return;
  cache.put(key, '1', 21600);
  appendLog_(me.uid, 'visit', '', me.name, role);
}

/**
 * 確認用リンク（LINEログインなし）。スタッフが毎回ログインせずに、塾生の表示・未購入者の表示を確かめるためのもの。
 * キーは設定シートに入れる（64桁の16進ならキーのSHA-256、それ以外はキーそのもの）。お気に入りは端末の中だけに保存する。
 */
function bootByKey_(key, clientEtag) {
  var role = linkRole_(String(key));
  if (!role) return { status: 'unauthorized' };
  var access = { role: role, books: {}, unis: {}, key: 'link.' + role };
  return bootResponse_({ name: '確認用リンク', role: '', link: true }, access, [], clientEtag);
}

function linkRole_(key) {
  if (key.length < 16) return '';
  var cfg = config_();
  var hash = sha_(key);
  var roles = { '確認用リンク（塾生の表示）': 'student', '確認用リンク（未購入者の表示）': 'guest' };
  for (var name in roles) {
    var v = String(cfg[name] || '').trim();
    if (!v || v === '停止') continue;
    if (/^[0-9a-f]{64}$/.test(v) ? v === hash : v === key) return roles[name];
  }
  return '';
}

function bootResponse_(user, access, favs, clientEtag) {
  var cfg = config_();
  var full = catalog_();
  var etag = CATALOG_FORMAT + ':' + full.v + ':' + access.key;
  user.role = access.role;
  var res = {
    status: 'ok',
    user: user,
    favs: favs,
    cfg: {
      title: cfg['ポータル名'],
      buyUrl: cfg['購入案内URL'],
      lineUrl: cfg['公式LINE_URL'],
      campusUrl: cfg['CAMPUS_URL'],
      newDays: Number(cfg['NEW表示日数']) || 14
    },
    etag: etag
  };
  if (clientEtag !== etag) res.catalog = filterCatalog_(full, access);
  return res;
}

/* ---------------- 認証（LINE IDトークンの検証） ---------------- */

function auth_(token) {
  if (!token) return null;
  var cache = CacheService.getScriptCache();
  var key = 'tok:' + sha_(token);
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  var channelId = config_()['LINEチャネルID'];
  if (!channelId) throw new Error('設定シートの「LINEチャネルID」が未入力です');
  var r = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'post',
    payload: { id_token: token, client_id: String(channelId) },
    muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return null;
  var d = JSON.parse(r.getContentText());
  var me = { uid: d.sub, name: d.name || '' };
  var ttl = Math.max(60, Math.min(3000, Number(d.exp) - Math.floor(Date.now() / 1000)));
  cache.put(key, JSON.stringify(me), ttl);
  return me;
}

/* ---------------- 権限 ---------------- */

/**
 * 返り値: { role: staff|student|buyer|guest, books:{id:true}, unis:{大学:true}, key }
 * 塾生は THINKING CAMPUS の会員判定をそのまま使う（ここでの二重登録は不要）。
 */
function access_(me) {
  var cache = CacheService.getScriptCache();
  var ck = 'acc:' + userVer_() + ':' + me.uid;
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);

  var row = findUser_(me.uid);
  var acc;
  if (row && row.staff && !row.stopped) {
    acc = { role: 'staff', books: {}, unis: {} };
  } else if (!(row && row.stopped) && isCampusMember_(me.uid)) {
    acc = { role: 'student', books: {}, unis: {} };
  } else if (row && !row.stopped && !row.expired && (row.books.length || row.unis.length)) {
    var ids = bookIdsByName_();
    var books = {};
    row.books.forEach(function (n) { if (ids[n]) books[ids[n]] = true; });
    var unis = {};
    row.unis.forEach(function (u) { unis[u] = true; });
    acc = { role: 'buyer', books: books, unis: unis };
  } else {
    acc = { role: 'guest', books: {}, unis: {} };
  }
  // 塾生は CAMPUS 側で管理しているので、ここに行を作るのは購入者・未登録の人だけ
  if (row) touchUser_(row);
  else if (acc.role === 'guest') addGuestRow_(me);

  acc.key = acc.role + '.' + sha_(Object.keys(acc.books).sort().join(',') + '|' + Object.keys(acc.unis).sort().join(',')).slice(0, 10);
  cache.put(ck, JSON.stringify(acc), 600);
  return acc;
}

function isCampusMember_(uid) {
  var cache = CacheService.getScriptCache();
  var ck = 'campus:' + uid;
  var hit = cache.get(ck);
  if (hit) return hit === '1';
  var url = config_()['CAMPUS_API_URL'];
  if (!url) return false;
  var ok = false;
  try {
    var r = UrlFetchApp.fetch(url + '?action=resolve&userId=' + encodeURIComponent(uid), { muteHttpExceptions: true, followRedirects: true });
    var d = JSON.parse(r.getContentText());
    ok = !!(d && d.ok && d.bound !== false && d.found !== false && !d.blocked);
  } catch (err) {
    ok = false;
  }
  cache.put(ck, ok ? '1' : '0', ok ? 3600 : 300);
  return ok;
}

function findUser_(uid) {
  var sh = sheet_(SHEET.USERS);
  var values = sh.getDataRange().getValues();
  var col = colIndex_(values[0]);
  for (var i = 1; i < values.length; i++) {
    var r = values[i];
    if (String(r[col['LINE ID']]) !== uid) continue;
    var limit = r[col['期限']];
    return {
      rowNo: i + 1,
      last: r[col['最終アクセス']],
      staff: r[col['スタッフ']] === true,
      stopped: r[col['停止']] === true,
      expired: limit instanceof Date && limit.getTime() < Date.now() - 86400000,
      books: splitList_(r[col['購入した問題集']]),
      unis: splitList_(r[col['購入した大学（セット）']])
    };
  }
  return null;
}

function addGuestRow_(me) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (findUser_(me.uid)) return;
    var sh = sheet_(SHEET.USERS);
    var now = new Date();
    var row = HEAD.USERS.map(function (h) {
      if (h === 'LINE表示名') return me.name;
      if (h === 'LINE ID') return me.uid;
      if (h === '初回アクセス' || h === '最終アクセス') return now;
      if (h === 'スタッフ' || h === '停止') return false;
      return '';
    });
    appendSafe_(sh, row);
  } finally {
    lock.releaseLock();
  }
}

/** 最終アクセスは1日1回だけ書く（書き込みは遅いので） */
function touchUser_(row) {
  var last = row.last instanceof Date ? row.last : null;
  if (last && Date.now() - last.getTime() < 86400000) return;
  var sh = sheet_(SHEET.USERS);
  var col = colIndex_(sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]);
  sh.getRange(row.rowNo, col['最終アクセス'] + 1).setValue(new Date());
}

/* ---------------- 一覧（カタログ） ---------------- */

/** シートから一覧を組み立ててキャッシュする。シートが編集されると版が上がり作り直される */
function catalog_() {
  var v = catalogVer_();
  var cache = CacheService.getScriptCache();
  var ckey = 'cat:' + CATALOG_FORMAT + ':' + v;   // 一覧の形を変えたら、版が上がっていなくても作り直す
  var cached = getChunked_(cache, ckey);
  if (cached) return JSON.parse(cached);
  var full = buildCatalog_(v);
  putChunked_(cache, ckey, JSON.stringify(full), 21600);
  if (!PropertiesService.getScriptProperties().getProperty('catalogDigest')) saveCatalogDigest_(full);
  return full;
}

/** シート（問題集・教材・大学・設定）から一覧を組み立てる。キャッシュは使わない */
function buildCatalog_(v) {
  var cfg = config_();
  var groups = splitList_(cfg['グループ順']);
  var books = [];
  var nameToId = {};

  var bs = sheet_(SHEET.BOOKS);
  var bv = bs.getDataRange().getValues();
  var bc = colIndex_(bv[0]);
  for (var i = 1; i < bv.length; i++) {
    var r = bv[i];
    var name = String(r[bc['問題集名']] || '').trim();
    var id = String(r[bc['ID']] || '').trim();
    if (!name || !id) continue;
    nameToId[name] = id;
    books.push({
      id: id,
      g: String(r[bc['グループ']] || 'その他'),
      u: String(r[bc['大学']] || ''),
      uy: String(r[bc['大学よみ']] || ''),
      n: name,
      cov: String(r[bc['対応する学部・日程']] || ''),
      kw: String(r[bc['検索キーワード']] || ''),
      p: r[bc['公開']] === true,
      s: r[bc['サンプル']] === true,
      o: Number(r[bc['並び順']]) || 9999
    });
  }

  var items = [];
  var is = sheet_(SHEET.ITEMS);
  var iv = is.getDataRange().getValues();
  var ic = colIndex_(iv[0]);
  for (var j = 1; j < iv.length; j++) {
    var q = iv[j];
    var bid = nameToId[String(q[ic['問題集名']] || '').trim()];
    var fid = fileIdOf_(q[ic['ファイル']]);
    if (!bid || !fid) continue;
    var d = q[ic['更新日']];
    items.push({
      b: bid,
      k: String(q[ic['区分']] || 'その他'),
      t: String(q[ic['タイトル']] || ''),
      f: fid,
      p: q[ic['公開']] === true,
      fr: q[ic['無料公開']] === true,
      d: d instanceof Date ? Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd') : '',
      o: Number(q[ic['並び順']]) || 9999
    });
  }

  books.sort(function (a, b) { return a.o - b.o; });
  items.sort(function (a, b) { return a.o - b.o; });
  return { v: v, groups: groups, kinds: KINDS, books: books, items: items, unis: uniCatalog_() };
}

/** 一覧の「中身だけ」の指紋（版番号 v は含めない） */
function catalogDigest_(full) {
  var body = JSON.stringify({ g: full.groups, k: full.kinds, b: full.books, i: full.items, u: full.unis });
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, body, Utilities.Charset.UTF_8));
}
function saveCatalogDigest_(full) {
  PropertiesService.getScriptProperties().setProperty('catalogDigest', catalogDigest_(full));
}

/**
 * 1時間ごとの自動更新（時間のトリガー）。
 * シートを手で直した時は onSheetEdit がすぐ反映するが、API・他のスクリプト・Drive からの取り込みでは onEdit が動かない。
 * そこで1時間に1回、シートから一覧を作り直して前回の指紋と見比べ、生徒に見える中身が変わっていた時だけ版を上げる。
 * 中身が同じなら何もしない（端末の取り直しも起きない）。生徒の操作には一切重さを足さない。
 */
function autoRefreshCatalog() {
  try { syncNoteUrls_(); } catch (err) { console.error('syncNoteUrls_: ' + (err && err.stack || err)); }
  publishCompleted_();
}

/** 完成した物をポータルに載せる（徹底解説 → グループ・よみ → 中身のある問題集を公開 → 一覧を作り直す）。
 *  徹底解説が1回（4分）で載せきれなかった時は、1時間待たずに1分後にもう一度動く（kaisetsuContinue。塾長 2026/12/25：まとめて一気に） */
function publishCompleted_() {
  var res = null;
  try { res = syncKaisetsuToPortal_({ refresh: true }); } catch (err) { console.error('syncKaisetsuToPortal_: ' + (err && err.stack || err)); }
  try { regroupBooks_(); } catch (err) { console.error('regroupBooks_: ' + (err && err.stack || err)); }
  try { autoPublishBooks_(); } catch (err) { console.error('autoPublishBooks_: ' + (err && err.stack || err)); }
  refreshCatalog_();
  try { scheduleKaisetsuContinue_(!!(res && res.more)); } catch (err) { console.error('scheduleKaisetsuContinue_: ' + (err && err.stack || err)); }
}

/** 続きの予約。前の予約は消してから（重ならないように）。続きが無ければ予約を消すだけ */
function scheduleKaisetsuContinue_(more) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'kaisetsuContinue') ScriptApp.deleteTrigger(t); });
  if (more) ScriptApp.newTrigger('kaisetsuContinue').timeBased().after(60 * 1000).create();
}

function kaisetsuContinue() { publishCompleted_(); }

/* ---------------- 中身のある問題集は自動で公開にする（1時間ごと・塾長 2026/12/25） ----------------
 * 「完成した物は、人が見なくても塾生の過去問ポータルで見られる」ようにする。
 * 問題集の「公開」が外れていても、教材に公開の行が1つでもあれば、問題集の「公開」に☑を入れる（メモに日付を足す）。
 * 外したままにしたい問題集は、メモに「非公開のまま」と書く（その問題集は自動では触らない）。
 * 中身のない問題集（教材が無い・全部非公開）は触らない。公開を外すことは自動ではしない。
 */
var AUTO_PUBLISH_KEEP = '非公開のまま';

/** 問題集と教材の値（見出しつき）から、公開にする問題集の行番号と名前を返す。シートに触らないので node でも試せる */
function booksToPublish_(bookValues, itemValues) {
  var bc = colIndex_(bookValues[0]), ic = colIndex_(itemValues[0]), has = {};
  for (var j = 1; j < itemValues.length; j++) {
    var n = String(itemValues[j][ic['問題集名']] || '').trim();
    if (n && itemValues[j][ic['公開']] === true) has[n] = true;
  }
  var out = [];
  for (var i = 1; i < bookValues.length; i++) {
    var r = bookValues[i], name = String(r[bc['問題集名']] || '').trim();
    if (!name || r[bc['公開']] === true || !has[name]) continue;
    if (String(r[bc['メモ']] || '').indexOf(AUTO_PUBLISH_KEEP) >= 0) continue;
    out.push({ rowNo: i + 1, name: name, memo: String(r[bc['メモ']] || '') });
  }
  return out;
}

function autoPublishBooks_() {
  var bs = sheet_(SHEET.BOOKS), bv = bs.getDataRange().getValues();
  var list = booksToPublish_(bv, sheet_(SHEET.ITEMS).getDataRange().getValues());
  if (!list.length) return 0;
  var bc = colIndex_(bv[0]), d = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd');
  list.forEach(function (b) {
    bs.getRange(b.rowNo, bc['公開'] + 1).setValue(true);
    bs.getRange(b.rowNo, bc['メモ'] + 1).setValue((b.memo ? b.memo + '／' : '') + '中身があるので自動で公開（' + d + '）');
  });
  bumpCatalogVer_();
  console.log('autoPublishBooks_: ' + list.map(function (b) { return b.name; }).join(', '));
  return list.length;
}

/* ---------------- note で公開された記事を「徹底解説」タブに自動で書く（1時間ごと） ----------------
 * note の公開一覧（note の公開API。ログイン不要）を読み、「徹底解説」タブで M列（note記事URL）が空の行のうち、
 * N列（noteタイトル）と1文字も違わないタイトルの記事が公開されていれば：
 *   M列 ← 記事のURL（→ 公開一覧ページ（/products・/kaisetsu/）に次の読み込みから出る）
 *   状態 ← 5_販売中（4_完成 以前の時だけ。ほかの状態は変えない）
 *   note下書き（AA列）← 公開済み（日付）
 *   メモ（Q列）の最後 ← 「／note公開を自動で確認：日付（M列にURLを入れた）」
 * 合わせ方：①note下書き（AA列）の番号（n…）と、公開中の記事の URL の番号が同じ ②番号で見つからなければ、タイトルが1文字も違わない。
 * どちらでも見つからない行は何もしない（取り違えを防ぐため）。
 * 「まとめ記事」タブも同じ1時間ごとに合わせる（matomeNoteUpdates_）：M列 ← URL、状態（F列）← 5_公開済み（4_ の時だけ）、note下書き（N列）← 公開済み。
 * 作るリスト・作成状況は「徹底解説」タブの状態を数式で読んでいるので、ここが入れば自動で変わる。
 * M列がすでにある行・記事が消えた行には触らない（消す・入れかえるのは人が決める）。
 * note の作者名（URLの名前）は M列にある URL から読む。1つもなければ NOTE_SYNC.CREATOR を使う。
 */
var NOTE_SYNC = { CREATOR: 'king_of_juken', MAX_PAGES: 30 };

function noteNorm_(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }

/** note の公開記事の一覧 [{name, url}]。途中で読めなければ null（中途半端な一覧では書かない） */
function notePublished_(creator) {
  var list = [];
  for (var p = 1; p <= NOTE_SYNC.MAX_PAGES; p++) {
    var r = UrlFetchApp.fetch('https://note.com/api/v2/creators/' + encodeURIComponent(creator) + '/contents?kind=note&page=' + p, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    var d = (JSON.parse(r.getContentText()) || {}).data || {};
    (d.contents || []).forEach(function (c) {
      if (c && c.status === 'published' && c.name && /^https:\/\/note\.com\/[A-Za-z0-9_\-]+\/n\/[A-Za-z0-9]+$/.test(c.noteUrl || '')) list.push({ name: noteNorm_(c.name), url: c.noteUrl });
    });
    if (d.isLastPage || !(d.contents || []).length) return list;
  }
  return list;
}

/** 公開中の記事を、記事の番号（n…）とタイトルの両方から引けるようにする。used＝もうシートにある URL（末尾の / なし） */
function noteFinder_(published, used) {
  var byName = {}, byKey = {};
  published.forEach(function (a) {
    (byName[a.name] = byName[a.name] || []).push(a.url);
    byKey[a.url.split('/').pop()] = a.url;
  });
  return function (draft, title) {
    var m = String(draft || '').match(/(?:^|[^A-Za-z0-9])(n[0-9a-f]{12})(?![A-Za-z0-9])/);
    var t = noteNorm_(title), hit = (m && byKey[m[1]]) || (t && byName[t] && byName[t].length === 1 && byName[t][0]) || '';
    if (!hit || used[hit]) return '';   // 同じタイトルが2つある・別の行で使っている URL は書かない
    used[hit] = 1;
    return hit;
  };
}

/** 「まとめ記事」タブに書きこむ内容を決める（列は見出しの1行目の言葉で探す。見つからなければ何もしない）。node でも試せる */
function matomeNoteUpdates_(values, published) {
  var head = (values[0] || []).map(function (h) { return String(h || '').replace(/\s+/g, ''); });
  var find = function (re) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return -1; };
  var c = { st: find(/^状態/), n: find(/^noteタイトル/), url: find(/^note記事URL/i), dr: find(/^note下書き/) };
  if (c.st < 0 || c.n < 0 || c.url < 0 || c.dr < 0) return [];
  var used = {}, out = [];
  for (var r = 1; r < values.length; r++) { var u0 = String(values[r][c.url] || '').trim(); if (u0) used[u0.replace(/\/$/, '')] = 1; }
  var look = noteFinder_(published, used);
  for (var i = 1; i < values.length; i++) {
    var row = values[i], cell = function (k) { return String(row[k] == null ? '' : row[k]).trim(); };
    if (cell(c.url)) continue;
    var url = look(cell(c.dr), cell(c.n));
    if (url) out.push({ row: i + 1, cols: c, url: url, st: /^4_/.test(cell(c.st)) ? '5_公開済み' : cell(c.st), dr: '公開済み' });
  }
  return out;
}

function syncMatomeUrls_(pub) {
  var sh = SpreadsheetApp.getActive().getSheetByName('まとめ記事');
  if (!sh || sh.getLastRow() < 2) return 0;
  var ups = matomeNoteUpdates_(sh.getDataRange().getDisplayValues(), pub);
  ups.forEach(function (u) {
    sh.getRange(u.row, u.cols.url + 1).setValue(u.url);
    sh.getRange(u.row, u.cols.st + 1).setValue(u.st);
    sh.getRange(u.row, u.cols.dr + 1).setValue(u.dr);
  });
  return ups.length;
}

/** シートの値（1行目が見出し）と note の一覧から、書きこむ内容を決める。シートに触らないので node でも試せる */
function noteUrlUpdates_(values, published, today) {
  var head = (values[0] || []).map(function (h) { return String(h || '').split('\n')[0].trim(); });
  var find = function (test, fb) { for (var i = 0; i < head.length; i++) if (test(head[i])) return i; return fb; };
  var c = {
    st: find(function (h) { return h === '状態'; }, 7), url: find(function (h) { return /^note.*URL/i.test(h); }, 12),
    n: find(function (h) { return /^noteタイトル/.test(h); }, 13), memo: find(function (h) { return h === 'メモ'; }, 16),
    dr: find(function (h) { return /^note下書き/.test(h); }, 26)
  };
  var used = {};
  for (var r = 1; r < values.length; r++) { var u0 = String(values[r][c.url] || '').trim(); if (u0) used[u0.replace(/\/$/, '')] = 1; }
  var out = [], look = noteFinder_(published, used);
  for (var i = 1; i < values.length; i++) {
    var row = values[i], cell = function (k) { return String(row[k] == null ? '' : row[k]).trim(); };
    if (cell(c.url)) continue;
    var hit = look(cell(c.dr), cell(c.n));
    if (!hit) continue;
    var st = cell(c.st), memo = cell(c.memo);
    out.push({
      row: i + 1, cols: c, url: hit,
      st: /^[0-4]_/.test(st) || !st ? '5_販売中' : st,
      dr: '公開済み（' + today + '）',
      memo: memo + (memo ? '／' : '') + 'note公開を自動で確認：' + today + '（M列にURLを入れた）'
    });
  }
  return out;
}

function syncNoteUrls_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(KAISETSU.SHEET);
  if (!sh || sh.getLastRow() < 2) return 0;
  var values = sh.getDataRange().getDisplayValues();
  var creator = NOTE_SYNC.CREATOR;
  values.some(function (row) { return row.some(function (v) { var m = String(v).match(/^https:\/\/note\.com\/([A-Za-z0-9_\-]+)\/n\//); if (m) creator = m[1]; return !!m; }); });
  var pub = notePublished_(creator);
  if (!pub || !pub.length) return 0;
  var mn = 0;
  try { mn = syncMatomeUrls_(pub); } catch (err) { console.error('syncMatomeUrls_: ' + (err && err.stack || err)); }
  var today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  var ups = noteUrlUpdates_(values, pub, today);
  ups.forEach(function (u) {
    sh.getRange(u.row, u.cols.url + 1).setValue(u.url);
    sh.getRange(u.row, u.cols.st + 1).setValue(u.st);
    sh.getRange(u.row, u.cols.dr + 1).setValue(u.dr);
    sh.getRange(u.row, u.cols.memo + 1).setValue(u.memo);
  });
  if (ups.length) CacheService.getScriptCache().remove('kaisetsu:' + KAISETSU.FORMAT);   // 公開一覧（/products・/kaisetsu/）をすぐ最新に
  return ups.length + mn;
}

/** メニュー「noteで公開した記事を今すぐシートに入れる」：1時間待たずに、徹底解説・まとめ記事の URL と状態を入れる */
function menuSyncNote() {
  var n = syncNoteUrls_();
  SpreadsheetApp.getActive().toast(n ? n + ' 本の記事の URL と状態を入れました（徹底解説・まとめ記事）' : '新しく公開された記事は見つかりませんでした（もう入っているか、note の一覧にまだ出ていません）', 'note の公開', 10);
}

/* ---------------- 徹底解説 → ポータルへ自動で載せる・最新に保つ（1時間ごと・メニューからも） ----------------
 * 「徹底解説」タブで 状態が 4_完成 か 5_販売中 で、完成PDF（K列・本ごとのフォルダ）がある行を、
 * ポータルの学部別の問題集ページ（区分「年度別解説」）に自動で並べ、K の PDF を直したらポータル側も最新にする。毎回の指示は要らない。
 *   1. 問題集：同じ大学で、問題集名が「<学部・日程>」で終わる問題集に入れる。なければ問題集を1つ作る（公開・「徹底解説だけ」とメモ）。
 *   2. その問題集の教材で、同じ年度の「年度別解説」に「手の行」が1つでもあれば、その年度には何もしない（手で入れた行を優先）。
 *      「自動の行」＝区分が年度別解説・タイトルが自動の形（<年>年度 <科目> 徹底解説[ 前半（p.1–81）]）・ファイルが
 *      「過去問ポータル（教材PDF）/<大学>/<問題集名>/」にある・メモが空か KAISETSU_AUTO_MEMO を含む。この4つがそろわない行は手の行。
 *      自動の行を手で管理したい時は、メモから KAISETSU_AUTO_MEMO を消して別のことを書く（次の1時間から触らない）。
 *   3. 自動の行と K の PDF を「分冊の印」（前半・後半・その1・第1部、分冊でなければ空）で合わせる。ページの範囲は合わせ方に使わない。
 *      - 中身が違えば（md5Checksum。無ければ大きさと更新日時）、ポータル側のファイルを **同じファイルIDのまま** 中身だけ差し替える
 *        （replaceContent_・Drive API v3。お気に入り・「やった」が切れない）。毎時間ファイルを落とすのは、違う時だけ。
 *      - ページの範囲が変わったら、教材シートのタイトルとファイル名（fileNameFor_）も新しい範囲に直す。
 *      - K にあって自動の行がない分冊は、PDF を上のフォルダへ**コピー**して（note 購入者に渡す納品フォルダとは別のファイルにする決まり・
 *        DELIVERY_POLICY.md）、リンクを知っている全員を閲覧可にし、教材シートに1行足す（メモに KAISETSU_AUTO_MEMO）。
 *      - 分冊が減って余った自動の行は「公開」の☑を外すだけ。行は消さない・ファイルもゴミ箱に入れない（行を消すと次の1時間でまた足されるため）。
 *   4. 「公開」の☑は、足す時と余った時のほかは触らない（ポータルから外したい時は☑を外す。行を消すと、次の1時間でまた足される）。
 * 何か変えたら一覧の版を上げる（bumpCatalogVer_）。動くのは BUDGET_MS まで。残りは次の1時間で（同じ順に回るので必ず進む）。
 * 「徹底解説」タブを手で直した時（onSheetEdit）は、足すだけの軽い動き（差し替えの確かめは1時間ごととメニューで）。
 * フォルダや PDF の ID はコードに書かない（リポジトリが公開のため）。シートのリンクから読む。
 */
var KAISETSU_SYNC = { STATES: /^[45]_/, BUDGET_MS: 4 * 60 * 1000 };
var KAISETSU_AUTO_MEMO = '自動（徹底解説タブから）';
var UNI_YOMI = {
  '早稲田大学': ['わせだ', '早大 わせだ'],
  '慶應義塾大学': ['けいおうぎじゅく', '慶應 慶大 けいおう 慶応'],
  '学習院大学': ['がくしゅういん', '学習院 がくしゅういん'],
  '東京大学': ['とうきょう', '東大 とうだい'],
  '京都大学': ['きょうと', '京大 きょうだい'],
  '東北大学': ['とうほく', '東北大 とうほくだい'],
  '名古屋大学': ['なごや', '名大 めいだい'],
  '九州大学': ['きゅうしゅう', '九大 きゅうだい'],
  '北海道大学': ['ほっかいどう', '北大 ほくだい'],
  '一橋大学': ['ひとつばし', '一橋 ひとつばし'],
  '東京科学大学': ['とうきょうかがく', '科学大 東工大 医科歯科'],
  '神戸大学': ['こうべ', '神大 しんだい'],
  '東京外国語大学': ['とうきょうがいこくご', '外大 東外大 がいだい'],
  'お茶の水女子大学': ['おちゃのみず', 'お茶大 おちゃだい'],
  '筑波大学': ['つくば', '筑波 つくば'],
  '横浜国立大学': ['よこはまこくりつ', '横国 よここく'],
  '千葉大学': ['ちば', '千葉大 ちばだい'],
  '岡山大学': ['おかやま', '岡大 おかだい'],
  '広島大学': ['ひろしま', '広大 ひろだい'],
  '熊本大学': ['くまもと', '熊大 くまだい'],
  '新潟大学': ['にいがた', '新大 しんだい'],
  '埼玉大学': ['さいたま', '埼大 さいだい'],
  '信州大学': ['しんしゅう', '信大 しんだい'],
  '静岡大学': ['しずおか', '静大 しずだい'],
  '東京学芸大学': ['とうきょうがくげい', '学芸大 がくげい'],
  '奈良女子大学': ['ならじょし', '奈良女 ならじょ'],
  '東京都立大学': ['とうきょうとりつ', '都立大 とりつ'],
  '横浜市立大学': ['よこはましりつ', '横市 よこいち'],
  '大阪公立大学': ['おおさかこうりつ', '公立大 大阪市大 府大'],
  '名古屋市立大学': ['なごやしりつ', '名市大 めいしだい'],
  '京都府立大学': ['きょうとふりつ', '府大 ふだい']
};

function menuSyncKaisetsu() {
  var n = syncKaisetsuToPortal_({ refresh: true });
  try { scheduleKaisetsuContinue_(!!n.more); } catch (err) { console.error('scheduleKaisetsuContinue_: ' + err); }   // 残りは1分後から自動で続ける
  SpreadsheetApp.getUi().alert('徹底解説をポータルに載せました：問題集を ' + n.books + ' 冊作り、教材を ' + n.added + ' 件足し、' +
    n.replaced + ' 件を新しい版に差し替えました（ファイルのリンクはそのまま）。' +
    (n.retitled ? '\n（ページの範囲が変わってタイトルを直した：' + n.retitled + ' 件）' : '') +
    (n.unpublished ? '\n（分冊が減って「公開」の☑を外した：' + n.unpublished + ' 件）' : '') +
    (n.skipped ? '\n（完成フォルダに PDF がない・分冊の名前が合わない行：' + n.skipped + '）' : '') +
    (n.failed ? '\n（差し替えに失敗した：' + n.failed + ' 件。次の1時間でもう一度試します）' : '') +
    (n.more ? '\n時間が足りなかったので、残りは次の1時間で続けます。' : ''));
}

/** 「徹底解説」タブの1行（見出しつきの値）から、ポータルに載せる本の情報を取り出す。シートに触らないので node でも試せる */
function kaisetsuRowsForPortal_(values) {
  var head = (values[0] || []).map(function (h) { return String(h || '').split('\n')[0].trim(); });
  var find = function (test, fb) { for (var i = 0; i < head.length; i++) if (test(head[i])) return i; return fb; };
  var c = {
    u: find(function (h) { return h === '大学'; }, 0), f: find(function (h) { return /^学部/.test(h); }, 1),
    y: find(function (h) { return h === '年度'; }, 2), k: find(function (h) { return h === '科目'; }, 3),
    st: find(function (h) { return h === '状態'; }, 7), pdf: find(function (h) { return /^完成PDF/.test(h); }, 10)
  };
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r], cell = function (i) { return String(row[i] == null ? '' : row[i]).trim(); };
    var m = cell(c.pdf).match(/folders\/([A-Za-z0-9_-]{20,})/);
    var y = cell(c.y).replace(/[^0-9]/g, '').slice(0, 4);
    if (!KAISETSU_SYNC.STATES.test(cell(c.st)) || !m || !cell(c.u) || !cell(c.f) || y.length !== 4) continue;
    out.push({ u: cell(c.u), f: cell(c.f), y: Number(y), k: cell(c.k) || '英語', folder: m[1] });
  }
  return out;
}

/** 完成PDFのファイル名から分冊の印を作る（例「…_前半（p1-81）.pdf」→「前半（p.1–81）」）。分冊でなければ空 */
function kaisetsuPart_(name) {
  var m = String(name).match(/(前半|後半|その\d+|第\d+部)(?:[（(]p\.?\s*(\d+)\s*[-–〜~]\s*(\d+)[）)])?/);
  if (m) return m[1] + (m[2] ? '（p.' + m[2] + '–' + m[3] + '）' : '');
  var n = String(name).match(KAISETSU_NUM_PART);   // 「…_1_p1-29.pdf」の形（3つ以上に分けた本）→「その1（p.1–29）」
  return n ? 'その' + Number(n[1]) + '（p.' + n[2] + '–' + n[3] + '）' : '';
}

/** 分冊の印だけ（ページの範囲なし）。ファイル名にもタイトルにも使える。分冊でなければ空 */
function kaisetsuPartKey_(s) {
  var m = String(s).match(/(前半|後半|その\d+|第\d+部)/);
  if (m) return m[1];
  var n = String(s).match(KAISETSU_NUM_PART);
  return n ? 'その' + Number(n[1]) : '';
}

/** 分冊の印の別の形：ファイル名の終わりが「_<番号>_p<最初>-<最後>.pdf」（例 …_徹底解説_2_p30-72.pdf）。「その<番号>」として扱う */
var KAISETSU_NUM_PART = /_(\d{1,2})_p(\d+)[-–〜~](\d+)(?:\.pdf)?$/i;

/** 分冊の並び（前半→後半、その1→その2…） */
function kaisetsuPartRank_(key) {
  if (key === '前半') return 1;
  if (key === '後半') return 2;
  var m = String(key).match(/\d+/);
  return m ? Number(m[0]) : 0;
}

/** 自動の行のタイトル「<年>年度 <科目> 徹底解説[ <分冊の印>（p.a–b）]」 */
function kaisetsuTitle_(y, k, partLabel) {
  return y + '年度 ' + k + ' 徹底解説' + (partLabel ? ' ' + partLabel : '');
}

/** タイトルが自動の形なら {y, k, key}、違えば null */
function kaisetsuTitleInfo_(title) {
  var m = String(title || '').match(/^(\d{4})年度 (.+?) 徹底解説(?: (前半|後半|その\d+|第\d+部)(?:（p\.\d+–\d+）)?)?$/);
  return m ? { y: Number(m[1]), k: m[2], key: m[3] || '' } : null;
}

/** 元（K）とポータル側のファイルの中身が違うか。md5Checksum があればそれで、なければ大きさと更新日時で決める */
function kaisetsuFileChanged_(src, dst) {
  if (!dst) return true;
  if (src.md5 && dst.md5) return src.md5 !== dst.md5;
  if (String(src.size || '') !== String(dst.size || '')) return true;
  return new Date(src.modified).getTime() > new Date(dst.modified).getTime();
}

/**
 * 1つの問題集・1つの年度・1つの科目について、何をするかを決める。シートにもドライブにも触らないので node でも試せる。
 *   o.y, o.k     : 年度・科目
 *   o.srcs       : K フォルダの PDF [{id, name, md5, size, modified}]
 *   o.items      : その問題集の教材の行 [{rowNo, kind, title, fid, memo, publish}]
 *   o.inDest     : 「<大学>/<問題集名>/」フォルダにあるファイル {ファイルID: {md5, size, modified}}
 * 返すもの：{ skip: ''|'manual'|'nopdf'|'mixed'|'dupe', add: [{src, title, i}], update: [{rowNo, fid, src, title, oldTitle, content}],
 *            unpublish: [{rowNo, memo}], mark: [{rowNo, memo}] }
 */
function kaisetsuSyncPlan_(o) {
  var plan = { skip: '', add: [], update: [], unpublish: [], mark: [] };
  var auto = [], manual = 0;
  (o.items || []).forEach(function (it) {
    if (it.kind !== '年度別解説') return;
    var ym = String(it.title).match(/(\d{4})年度/);
    if (!ym || Number(ym[1]) !== o.y) return;
    var info = kaisetsuTitleInfo_(it.title);
    var memo = String(it.memo || '').trim();
    var isAuto = info && it.fid && o.inDest[it.fid] && (!memo || memo.indexOf(KAISETSU_AUTO_MEMO) >= 0);
    if (!isAuto) { manual++; return; }
    if (info.k !== o.k) return;   // 同じ年度の別の科目（その科目の行で扱う）
    auto.push({ it: it, key: info.key, memo: memo, used: false });
  });
  if (manual) { plan.skip = 'manual'; return plan; }
  var srcs = (o.srcs || []).slice();
  if (!srcs.length) { plan.skip = 'nopdf'; return plan; }
  var keys = srcs.map(function (s) { return kaisetsuPartKey_(s.name); });
  if (srcs.length > 1 && keys.some(function (k) { return !k; })) { plan.skip = 'mixed'; return plan; }
  if (keys.some(function (k, i) { return keys.indexOf(k) !== i; })) { plan.skip = 'dupe'; return plan; }
  srcs.sort(function (a, b) {
    return kaisetsuPartRank_(kaisetsuPartKey_(a.name)) - kaisetsuPartRank_(kaisetsuPartKey_(b.name)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  });
  srcs.forEach(function (src, i) {
    var key = kaisetsuPartKey_(src.name);
    var title = kaisetsuTitle_(o.y, o.k, kaisetsuPart_(src.name));
    var hit = auto.filter(function (a) { return !a.used && a.key === key; })[0];
    if (!hit) { plan.add.push({ src: src, title: title, i: i }); return; }
    hit.used = true;
    var content = kaisetsuFileChanged_(src, o.inDest[hit.it.fid]);
    if (content || hit.it.title !== title) plan.update.push({ rowNo: hit.it.rowNo, fid: hit.it.fid, src: src, title: title, oldTitle: hit.it.title, content: content });
    if (!hit.memo) plan.mark.push({ rowNo: hit.it.rowNo, memo: KAISETSU_AUTO_MEMO });
  });
  auto.forEach(function (a) {
    if (a.used || a.it.publish !== true) return;
    plan.unpublish.push({ rowNo: a.it.rowNo, memo: (a.memo || KAISETSU_AUTO_MEMO) + '／分冊が変わったので公開を外した（' + (o.today || '') + '）' });
  });
  return plan;
}

/** Drive API v3 でファイルの一覧を全部読む（ページ送りつき） */
function driveListAll_(q, fields) {
  var out = [], token = null;
  do {
    var r = Drive.Files.list({ q: q, fields: 'nextPageToken,files(' + fields + ')', pageSize: 1000, pageToken: token, supportsAllDrives: true, includeItemsFromAllDrives: true });
    out = out.concat(r.files || []);
    token = r.nextPageToken;
  } while (token);
  return out;
}

/**
 * opts.refresh = true（1時間ごと・メニュー）：足す＋自動の行を最新にする。
 * opts.refresh = false（onSheetEdit）：その年度の年度別解説がまだ1つもない時に足すだけ（ドライブの確かめをしないので軽い）。
 */
function syncKaisetsuToPortal_(opts) {
  var refresh = !!(opts && opts.refresh);
  var res = { books: 0, added: 0, replaced: 0, retitled: 0, unpublished: 0, skipped: 0, failed: 0, more: false };
  var sh = SpreadsheetApp.getActive().getSheetByName(KAISETSU.SHEET);
  if (!sh || sh.getLastRow() < 2) return res;
  var rows = kaisetsuRowsForPortal_(sh.getDataRange().getDisplayValues());
  if (!rows.length) return res;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return res;
  var start = Date.now();
  var late = function () { if (Date.now() - start > KAISETSU_SYNC.BUDGET_MS) res.more = true; return res.more; };
  var today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  try {
    var bs = sheet_(SHEET.BOOKS), bv = bs.getDataRange().getValues(), bc = colIndex_(bv[0]);
    var books = bv.slice(1).map(function (r) { return { u: String(r[bc['大学']] || '').trim(), n: String(r[bc['問題集名']] || '').trim(), uy: r[bc['大学よみ']], kw: r[bc['検索キーワード']], o: Number(r[bc['並び順']]) || 0 }; }).filter(function (b) { return b.n; });
    var is = sheet_(SHEET.ITEMS), iv = is.getDataRange().getValues(), ic = colIndex_(iv[0]);
    var items = [];
    for (var j = 1; j < iv.length; j++) {
      var bn = String(iv[j][ic['問題集名']] || '').trim();
      if (!bn) continue;
      items.push({ rowNo: j + 1, book: bn, kind: String(iv[j][ic['区分']] || '').trim(), title: String(iv[j][ic['タイトル']] || '').trim(), fid: fileIdOf_(iv[j][ic['ファイル']]), memo: String(iv[j][ic['メモ']] || '').trim(), publish: iv[j][ic['公開']] === true });
    }
    var setCell = function (rowNo, head, v) { is.getRange(rowNo, ic[head] + 1).setValue(v); };
    var destCache = {}, seen = {};
    rows.forEach(function (k) {
      if (late()) return;   // 残りは次の1時間で
      var book = books.filter(function (b) { return b.u === k.u && (b.n === k.f || b.n.slice(-(k.f.length + 1)) === ' ' + k.f); })[0];
      if (!book) {
        var same = books.filter(function (b) { return b.u === k.u; });
        // 同じ大学の問題集が無い時は「◯◯大」（大阪大・金沢大と同じ形。2026/12/25〜。前は「大学」を取って「東北」になっていた）
        var short = same.length ? same[0].n.split(' ')[0] : k.u.replace(/大学$/, '大');
        book = { u: k.u, n: short + ' ' + k.f, o: same.reduce(function (m, b) { return Math.max(m, b.o); }, 0) + 1 };
        var yomi = same.length ? [same[0].uy, same[0].kw] : (UNI_YOMI[k.u] || ['', '']);
        var g = groupForUni_(k.u);
        appendSafe_(bs, HEAD.BOOKS.map(function (h) {
          if (h === '大学') return k.u;
          if (h === '問題集名') return book.n;
          if (h === 'グループ') return g;
          if (h === '大学よみ') return yomi[0] || '';
          if (h === '検索キーワード') return yomi[1] || '';
          if (h === '対応する学部・日程') return k.f;
          if (h === '公開') return true;
          if (h === 'サンプル') return false;
          if (h === '並び順') return book.o;
          if (h === 'メモ') return '徹底解説だけ（「徹底解説」タブから自動で作った問題集）';
          return '';
        }));
        books.push(book); res.books++;
      }
      var sk = book.n + '\u0000' + k.y + '\u0000' + k.k;
      if (seen[sk]) return;   // 同じ本・年度・科目の行が2つあっても、最初の行だけ（入れかわりを防ぐ）
      seen[sk] = true;
      var mine = items.filter(function (it) { return it.book === book.n; });
      var hasYear = mine.some(function (it) { var m = it.kind === '年度別解説' && it.title.match(/(\d{4})年度/); return m && Number(m[1]) === k.y; });
      if (hasYear && !refresh) return;   // 編集の時は足すだけ（最新にするのは1時間ごと）
      var where = k.u + ' ' + k.f + ' ' + k.y + ' ' + k.k;
      var srcs, inDest = {}, dest = null;
      try {
        srcs = driveListAll_("'" + k.folder + "' in parents and trashed = false and mimeType = 'application/pdf'", 'id,name,md5Checksum,size,modifiedTime')
          .map(function (f) { return { id: f.id, name: f.name, md5: f.md5Checksum || '', size: f.size || '', modified: f.modifiedTime || '' }; });
        dest = bookFolder_(k.u, book.n);
        if (hasYear) {
          if (!destCache[book.n]) {
            destCache[book.n] = {};
            driveListAll_("'" + dest.getId() + "' in parents and trashed = false", 'id,md5Checksum,size,modifiedTime')
              .forEach(function (f) { destCache[book.n][f.id] = { md5: f.md5Checksum || '', size: f.size || '', modified: f.modifiedTime || '' }; });
          }
          inDest = destCache[book.n];
        }
      } catch (err) { console.error('徹底解説の完成フォルダ・ポータルのフォルダを開けない：' + where + ' ' + err); res.skipped++; return; }
      var plan = kaisetsuSyncPlan_({ y: k.y, k: k.k, srcs: srcs, items: mine, inDest: inDest, today: today });
      if (plan.skip === 'manual') return;   // 手で入れた行を優先
      if (plan.skip) { res.skipped++; console.error('徹底解説の完成フォルダの PDF が合わない（' + plan.skip + '）：' + where); return; }
      plan.mark.forEach(function (m) { setCell(m.rowNo, 'メモ', m.memo); });
      plan.unpublish.forEach(function (u) { setCell(u.rowNo, '公開', false); setCell(u.rowNo, 'メモ', u.memo); res.unpublished++; });
      plan.update.forEach(function (u) {
        if (late()) return;
        try {
          if (u.content) {
            var blob = DriveApp.getFileById(u.src.id).getBlob();
            replaceContent_({ book: book.n, title: u.title, fid: u.fid, rowNo: u.rowNo }, blob);   // 同じファイルIDのまま。名前と更新日も直す
            res.replaced++;
          } else {
            Drive.Files.update({ name: fileNameFor_(book.n, u.title) }, u.fid, null, { supportsAllDrives: true });
          }
          if (u.title !== u.oldTitle) { setCell(u.rowNo, 'タイトル', u.title); res.retitled++; }
        } catch (err) { res.failed++; console.error('徹底解説の差し替えに失敗：' + where + ' ' + u.oldTitle + ' ' + err); }
      });
      plan.add.forEach(function (a) {
        if (late()) return;
        var copy = DriveApp.getFileById(a.src.id).makeCopy(fileNameFor_(book.n, a.title), dest);
        share_(copy);
        appendItem_(book.n, '年度別解説', a.title, copy, true, 10 + (2100 - k.y) * 2 + a.i, KAISETSU_AUTO_MEMO);
        items.push({ rowNo: 0, book: book.n, kind: '年度別解説', title: a.title, fid: copy.getId(), memo: KAISETSU_AUTO_MEMO, publish: true });
        if (destCache[book.n]) destCache[book.n][copy.getId()] = { md5: a.src.md5, size: a.src.size, modified: new Date().toISOString() };
        res.added++;
      });
    });
    if (res.books) { fillBookIds_(); fillUniRows_(); }
  } finally {
    lock.releaseLock();
  }
  if (res.added || res.replaced || res.retitled || res.unpublished) bumpCatalogVer_();
  if (res.added || res.books || res.replaced || res.retitled || res.unpublished || res.failed) console.log('syncKaisetsuToPortal_: ' + JSON.stringify(res));
  return res;
}


function refreshCatalog_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    CacheService.getScriptCache().remove('cfg');   // 設定シート（グループ順など）も最新を読む
    var props = PropertiesService.getScriptProperties();
    var fresh = buildCatalog_('');
    var dg = catalogDigest_(fresh);
    var before = props.getProperty('catalogDigest');
    // 今配っている一覧（今の版のキャッシュ）があれば、それと見比べる。
    // 手で直して onSheetEdit が版を上げ、もう新しい一覧が配られている時に、二重に版を上げないため。
    var now = getChunked_(CacheService.getScriptCache(), 'cat:' + CATALOG_FORMAT + ':' + catalogVer_());
    var ref = now ? catalogDigest_(JSON.parse(now)) : before;
    props.setProperty('catalogDigest', dg);
    if (!ref || ref === dg) return;   // 初回、または配っている中身と同じ
    var v = bumpCatalogVer_();
    fresh.v = v;
    putChunked_(CacheService.getScriptCache(), 'cat:' + CATALOG_FORMAT + ':' + v, JSON.stringify(fresh), 21600);
    console.log('autoRefreshCatalog: 一覧が変わったので版を上げた ' + v);
  } catch (err) {
    console.error('refreshCatalog_: ' + (err && err.stack || err));
  } finally {
    lock.releaseLock();
  }
}

/**
 * 受け取り箱の片づけ（1時間ごと）。
 * 徹底解説の制作で、スタッフが「01-0_受け取り箱」に名前そのままで入れたPDFを、Claude が名前を付けて「01_過去問PDF」に入れ直す。
 * Claude の Drive 連携は、人が入れた元のファイルを動かせないので、元のファイルを捨てるのはここで行う。
 * タブ「受け取り箱の記録」で「状態」が空の行だけを見て、次の全部が確かな時だけ元のファイルをゴミ箱へ移す（30日は戻せる）：
 *   - 元のファイルが「01-0_受け取り箱」で始まる名前のフォルダに入っている
 *   - 新しいファイルがあり、ゴミ箱に入っておらず、「01_過去問PDF」で始まる名前のフォルダに入っている
 * フォルダのIDはコードに書かない（リポジトリが公開のため）。記録にないファイルには一切触らない。
 */
var INBOX = { SHEET: '受け取り箱の記録', FROM: '01-0_受け取り箱', TO: '01_過去問PDF' };

/**
 * ゴミ箱へ移せるのはファイルの持ち主だけ（Drive の決まり）。受け取り箱に入れた人のアカウントで動かす必要があるので、
 * メニューを押した人のアカウントに「1時間ごとの片づけ」を入れる（ほかのトリガーは入れない＝二重にならない）。
 */
function menuCleanupInbox() {
  ensureInboxTrigger_();
  var n = cleanupInbox_(true);
  SpreadsheetApp.getActive().toast(n ? n + ' 件を確かめました。「' + INBOX.SHEET + '」の状態の欄を見てください。これからはこのアカウントで1時間ごとに片づけます' : '片づける元のファイルはありませんでした。これからはこのアカウントで1時間ごとに片づけます', '受け取り箱', 10);
}

function autoCleanupInbox() { cleanupInbox_(false); }

function ensureInboxTrigger_() {
  try {
    var has = ScriptApp.getProjectTriggers().some(function (tr) { return tr.getHandlerFunction() === 'autoCleanupInbox'; });
    if (!has) ScriptApp.newTrigger('autoCleanupInbox').timeBased().everyHours(1).create();
  } catch (err) {
    console.error('ensureInboxTrigger_: ' + (err && err.stack || err));
  }
}

function cleanupInbox_(interactive) {
  var done = 0;
  try {
    var sh = SpreadsheetApp.getActive().getSheetByName(INBOX.SHEET);
    if (!sh || sh.getLastRow() < 2) return done;
    var v = sh.getDataRange().getValues();
    var c = colIndex_(v[0]);
    if (c['元ファイルID'] == null || c['新しいファイルID'] == null || c['状態'] == null) return done;
    // DriveApp が「アクセスが拒否されました」になる環境があるため、Drive API（高度なサービス・有効済み）で開く
    var opt = { supportsAllDrives: true };
    var getF = function (id) { return Drive.Files.get(id, { fields: 'id,trashed,parents,owners(emailAddress)', supportsAllDrives: true }); };
    var inFolder = function (f, prefix) {
      var ps = f.parents || [];
      for (var k = 0; k < ps.length; k++) {
        try { if (String(Drive.Files.get(ps[k], { fields: 'name', supportsAllDrives: true }).name).indexOf(prefix) === 0) return true; } catch (e) { /* 次の親を見る */ }
      }
      return false;
    };
    var who = '';
    try { who = Session.getEffectiveUser().getEmail() || ''; } catch (e) { /* 取れなくてもよい */ }
    for (var i = 1; i < v.length; i++) {
      var st = String(v[i][c['状態']] || '').trim();
      if (st && st.indexOf('残した：持ち主') !== 0) continue;   // 持ち主待ちの行は、持ち主のアカウントで動いた時にやり直す
      var fromId = String(v[i][c['元ファイルID']] || '').trim();
      var toId = String(v[i][c['新しいファイルID']] || '').trim();
      if (!fromId || !toId) continue;
      var result, step = '新しいファイル';
      try {
        var to = getF(toId);
        step = '元のファイル';
        var from = getF(fromId);
        if (from.trashed) result = 'ゴミ箱へ移した（もともと移してあった）';
        else if (to.trashed || !inFolder(to, INBOX.TO)) result = '残した：新しいファイルが「' + INBOX.TO + '」に見当たらない';
        else if (!inFolder(from, INBOX.FROM)) result = '残した：元のファイルが受け取り箱にない';
        else {
          var owners = (from.owners || []).map(function (o) { return String(o.emailAddress || '').toLowerCase(); });
          if (who && owners.length && owners.indexOf(who.toLowerCase()) < 0) {
            if (!interactive) continue;   // 持ち主ではない。持ち主のアカウントの1時間ごとの片づけに任せる
            result = '残した：持ち主（' + owners.join('・') + '）のアカウントでメニュー「受け取り箱を今すぐ片づける」を1回押す';
          } else { step = 'ゴミ箱へ移す所'; Drive.Files.update({ trashed: true }, fromId, null, opt); result = 'ゴミ箱へ移した'; }
        }
      } catch (err) {
        result = '残した：' + step + 'を開けない（' + String(err && err.message || err).slice(0, 60) + '／実行：' + (who || '不明') + '）';
      }
      sh.getRange(i + 1, c['状態'] + 1).setValue(result + ' ' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm'));
      done++;
    }
  } catch (err) {
    console.error('cleanupInbox_: ' + (err && err.stack || err));
  }
  return done;
}

/**
 * 「作るリスト」タブの全区分 × 年度（2行目の見出しの年）について、note 用の画像フォルダを 04_note原稿 に先に作る。
 *   - 年度の記事用：「大学_学部名_年度_科目_note画像」　まとめ記事用：「大学_学部名_科目_まとめ記事_note画像」
 *   - 学部名は作るリストの「徹底解説タブの学部名（照合用）」列（＝徹底解説タブの B 列と同じ名前）。
 *   - 同じ名前のフォルダが 04 に既にあれば作らない（何度押しても増えない）。徹底解説タブに行があって U 列が空なら、リンクを入れる。
 * フォルダの持ち主はメニューを押した人になる（スタッフ用アカウントで押すと、そのアカウントの物になる）。
 * 04 のフォルダは、徹底解説タブ U 列にある既存フォルダの親から探す（ID をコードに書かない：リポジトリが公開のため）。
 * 6分の制限があるので 4分半で止める。続きはもう一度押す。
 */
var IMGDIR = { LIST: '作るリスト', PREFIX: '04', U: 20, BUDGET_MS: 270 * 1000 };

function menuMakeImageFolders() {
  var r = makeImageFolders_();
  SpreadsheetApp.getActive().toast(r.msg, '画像フォルダ', 15);
}

function imgSubject_(s) {
  s = String(s || '').replace(/[（(].*$/, '').trim();
  if (s.indexOf('英語') >= 0 && s.indexOf('総合') < 0 && s.indexOf('論述') < 0) return '英語';
  return s || '英語';
}

function makeImageFolders_() {
  var t0 = Date.now(), made = 0, linked = 0;
  var ss = SpreadsheetApp.getActive();
  var list = ss.getSheetByName(IMGDIR.LIST), ks = ss.getSheetByName(KAISETSU.SHEET);
  if (!list || !ks) return { msg: '「' + IMGDIR.LIST + '」か「' + KAISETSU.SHEET + '」のタブが見つかりません' };
  var kv = ks.getDataRange().getValues();
  // 04 のフォルダを、U 列の既存フォルダの親から探す
  var parent = null;
  for (var i = 1; i < kv.length && !parent; i++) {
    var m = String(kv[i][IMGDIR.U] || '').match(/folders\/([\w-]+)/);
    if (!m) continue;
    try {
      var ps = Drive.Files.get(m[1], { fields: 'parents', supportsAllDrives: true }).parents || [];
      for (var k = 0; k < ps.length; k++) {
        var pf = Drive.Files.get(ps[k], { fields: 'id,name', supportsAllDrives: true });
        if (String(pf.name).indexOf(IMGDIR.PREFIX) === 0) { parent = pf.id; break; }
      }
    } catch (e) { /* 次の行を見る */ }
  }
  if (!parent) return { msg: '徹底解説タブの U 列から「04」で始まるフォルダが見つかりません' };
  // 04 に既にあるフォルダの名前
  var have = {}, token = null;
  do {
    var res = Drive.Files.list({ q: "'" + parent + "' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false", fields: 'nextPageToken,files(id,name)', pageSize: 1000, pageToken: token, supportsAllDrives: true, includeItemsFromAllDrives: true });
    (res.files || []).forEach(function (f) { have[f.name] = f.id; });
    token = res.nextPageToken;
  } while (token);
  var mk = function (name) {
    if (have[name]) return have[name];
    var f = Drive.Files.create({ name: name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }, null, { supportsAllDrives: true, fields: 'id' });
    have[name] = f.id; made++;
    return f.id;
  };
  // 徹底解説タブの行（大学|学部|年度 → 行番号）
  var rowOf = {};
  for (var j = 1; j < kv.length; j++) rowOf[[kv[j][0], kv[j][1], String(kv[j][2])].join('|')] = j;
  var lv = list.getDataRange().getValues();
  var head = lv[1] || [];
  var c = colIndex_(head);
  var keyCol = -1, subjCol = -1, years = [];
  head.forEach(function (h, i) {
    var t = String(h).trim();
    if (t.indexOf('徹底解説タブの学部名') === 0) keyCol = i;
    if (t === '科目') subjCol = i;
    var ym = t.match(/^(20\d\d)(年度)?$/);   // 見出しは「2026年度」
    if (ym) years.push(ym[1]);
  });
  if (c['大学'] == null || keyCol < 0 || !years.length) return { msg: '「' + IMGDIR.LIST + '」の2行目の見出し（大学・科目・徹底解説タブの学部名・年度）が読めません' };
  for (var r = 2; r < lv.length; r++) {
    if (Date.now() - t0 > IMGDIR.BUDGET_MS) return { msg: '時間切れのため途中で止めました（作った ' + made + ' 個・U列に入れた ' + linked + ' 件）。もう一度押すと続きから作ります' };
    var uni = String(lv[r][c['大学']] || '').trim(), key = String(lv[r][keyCol] || '').trim();
    if (!uni || !key) continue;
    var subj = imgSubject_(subjCol >= 0 ? lv[r][subjCol] : '');
    mk([uni, key, subj, 'まとめ記事', 'note画像'].join('_'));
    for (var y = 0; y < years.length; y++) {
      var kr = rowOf[[uni, key, years[y]].join('|')];
      if (kr != null && String(kv[kr][IMGDIR.U] || '').trim()) continue;   // U 列に既にフォルダがある行は作らない（名前が違う古いフォルダも守る）
      var sub = kr != null && kv[kr][3] ? imgSubject_(kv[kr][3]) : subj;
      var id = mk([uni, key, years[y], sub, 'note画像'].join('_'));
      if (kr != null) {
        ks.getRange(kr + 1, IMGDIR.U + 1).setValue('https://drive.google.com/drive/folders/' + id);
        kv[kr][IMGDIR.U] = id; linked++;
      }
    }
  }
  return { msg: '終わりました。新しく作ったフォルダ ' + made + ' 個・U列にリンクを入れた行 ' + linked + ' 件（既にあるフォルダは作っていません）' };
}

/**
 * 04_note原稿 の中（フォルダとその中のファイル、2段下まで）のオーナーを、スタッフ用アカウントへまとめて移す。
 * 個人の Gmail どうしは、今のオーナーが「依頼」→ 相手が「受ける」の2段階（Drive の決まり）。
 *   1. 今のオーナーのアカウントで「オーナーを渡す（依頼）」：渡す相手のメールを聞き、自分の持ち物に依頼を出す
 *   2. 相手のアカウントで「オーナーの依頼をまとめて受ける」：依頼が来ている物を自分の物にする
 * 相手のメールはコードに書かない（リポジトリが公開のため）。スクリプトの設定（ownerTo）に覚えておく。
 * 4分半で止まる。もう一度押すと続きから（済んだ物は飛ばす）。
 */
var OWNERMOVE = { DEPTH: 2, BUDGET_MS: 270 * 1000 };

function noteImageRoot_() {
  var kv = SpreadsheetApp.getActive().getSheetByName(KAISETSU.SHEET).getDataRange().getValues();
  for (var i = 1; i < kv.length; i++) {
    var m = String(kv[i][IMGDIR.U] || '').match(/folders\/([\w-]+)/);
    if (!m) continue;
    try {
      var ps = Drive.Files.get(m[1], { fields: 'parents', supportsAllDrives: true }).parents || [];
      for (var k = 0; k < ps.length; k++) {
        var pf = Drive.Files.get(ps[k], { fields: 'id,name', supportsAllDrives: true });
        if (String(pf.name).indexOf(IMGDIR.PREFIX) === 0) return pf.id;
      }
    } catch (e) { /* 次の行を見る */ }
  }
  return null;
}

/** root の下（DEPTH 段まで）の物を順に返す */
function listUnder_(root, depth) {
  var out = [], queue = [{ id: root, d: 0 }];
  while (queue.length) {
    var cur = queue.shift(), token = null;
    do {
      var res = Drive.Files.list({ q: "'" + cur.id + "' in parents and trashed = false", fields: 'nextPageToken,files(id,name,mimeType,ownedByMe)', pageSize: 1000, pageToken: token, supportsAllDrives: true, includeItemsFromAllDrives: true });
      (res.files || []).forEach(function (f) {
        out.push(f);
        if (f.mimeType === 'application/vnd.google-apps.folder' && cur.d + 1 < depth) queue.push({ id: f.id, d: cur.d + 1 });
      });
      token = res.nextPageToken;
    } while (token);
  }
  return out;
}

function menuOwnerRequest() {
  var ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  var to = props.getProperty('ownerTo') || '';
  var ans = ui.prompt('オーナーを渡す相手', '04_note原稿 の中の、このアカウントの持ち物のオーナーを渡す相手のメールアドレス' + (to ? '（空のまま OK で前回と同じ：' + to + '）' : ''), ui.ButtonSet.OK_CANCEL);
  if (ans.getSelectedButton() !== ui.Button.OK) return;
  var input = String(ans.getResponseText() || '').trim();
  if (input) to = input;
  if (!/^[^@\s]+@[^@\s]+$/.test(to)) { ui.alert('メールアドレスの形になっていません'); return; }
  props.setProperty('ownerTo', to);
  var root = noteImageRoot_();
  if (!root) { ui.alert('徹底解説タブの U 列から「04」で始まるフォルダが見つかりません'); return; }
  var t0 = Date.now(), asked = 0, skipped = 0, failed = 0, firstErr = '';
  var items = listUnder_(root, OWNERMOVE.DEPTH);
  for (var i = 0; i < items.length; i++) {
    if (Date.now() - t0 > OWNERMOVE.BUDGET_MS) { ui.alert('時間切れで途中まで：依頼 ' + asked + ' 件。もう一度押すと続きから'); return; }
    var f = items[i];
    if (!f.ownedByMe) { skipped++; continue; }
    try {
      var perms = Drive.Permissions.list(f.id, { fields: 'permissions(id,emailAddress,role,pendingOwner)', supportsAllDrives: true }).permissions || [];
      var p = null;
      perms.forEach(function (x) { if (String(x.emailAddress || '').toLowerCase() === to.toLowerCase()) p = x; });
      if (p && p.pendingOwner) { skipped++; continue; }
      if (!p) p = Drive.Permissions.create({ role: 'writer', type: 'user', emailAddress: to }, f.id, { sendNotificationEmail: false, supportsAllDrives: true });
      Drive.Permissions.update({ role: 'writer', pendingOwner: true }, f.id, p.id, { supportsAllDrives: true });
      asked++;
    } catch (err) {
      failed++;
      if (!firstErr) firstErr = f.name + '：' + String(err && err.message || err).slice(0, 80);
    }
  }
  ui.alert('依頼を出しました：' + asked + ' 件（済み・持ち主でない物 ' + skipped + ' 件・失敗 ' + failed + ' 件）' + (firstErr ? '\n最初の失敗：' + firstErr : '') + '\n次は ' + to + ' のアカウントでシートを開き、「オーナーの依頼をまとめて受ける」を押してください。');
}

function menuOwnerAccept() {
  var ui = SpreadsheetApp.getUi();
  var me = '';
  try { me = Session.getEffectiveUser().getEmail() || ''; } catch (e) { /* 取れない時は下で止める */ }
  if (!me) { ui.alert('このアカウントのメールアドレスが取れません'); return; }
  var root = noteImageRoot_();
  if (!root) { ui.alert('徹底解説タブの U 列から「04」で始まるフォルダが見つかりません'); return; }
  var t0 = Date.now(), took = 0, failed = 0, firstErr = '';
  var items = listUnder_(root, OWNERMOVE.DEPTH);
  for (var i = 0; i < items.length; i++) {
    if (Date.now() - t0 > OWNERMOVE.BUDGET_MS) { ui.alert('時間切れで途中まで：受けた ' + took + ' 件。もう一度押すと続きから'); return; }
    var f = items[i];
    if (f.ownedByMe) continue;
    try {
      var perms = Drive.Permissions.list(f.id, { fields: 'permissions(id,emailAddress,pendingOwner)', supportsAllDrives: true }).permissions || [];
      for (var k = 0; k < perms.length; k++) {
        if (String(perms[k].emailAddress || '').toLowerCase() === me.toLowerCase() && perms[k].pendingOwner) {
          Drive.Permissions.update({ role: 'owner' }, f.id, perms[k].id, { transferOwnership: true, supportsAllDrives: true });
          took++;
          break;
        }
      }
    } catch (err) {
      failed++;
      if (!firstErr) firstErr = f.name + '：' + String(err && err.message || err).slice(0, 80);
    }
  }
  ui.alert('オーナーを受けました：' + took + ' 件（失敗 ' + failed + ' 件）' + (firstErr ? '\n最初の失敗：' + firstErr : ''));
}

/** 一覧の形を変えたら1つ上げる（端末に残った古い一覧を取り直させる） */
var CATALOG_FORMAT = 4;

/** 本人が見てよい範囲だけを返す。ロック中の問題集は目次（区分・タイトル）だけ送り、ファイルIDは送らない */
function filterCatalog_(full, acc) {
  var staff = acc.role === 'staff';
  var open = {};
  var shown = {};
  var books = [];
  full.books.forEach(function (b) {
    if (!b.p && !staff) return;
    var allowed = staff || acc.role === 'student' || b.s || acc.books[b.id] || acc.unis[b.u];
    if (allowed) open[b.id] = true;
    shown[b.id] = true;
    books.push({ id: b.id, g: b.g, u: b.u, uy: b.uy, n: b.n, cov: b.cov, kw: b.kw, s: b.s, L: !allowed, h: !b.p });
  });
  var items = full.items
    .filter(function (it) { return (open[it.b] && (it.p || staff)) || (it.p && shown[it.b]); })
    .map(function (it) {
      if (open[it.b] || it.fr) return { b: it.b, k: it.k, t: it.t, f: it.f, d: it.d, h: !it.p, fr: it.fr || undefined };
      return { b: it.b, k: it.k, t: it.t, d: it.d, L: 1 };
    });
  var unis = {};
  books.forEach(function (b) { if (full.unis && full.unis[b.u]) unis[b.u] = full.unis[b.u]; });
  return { groups: full.groups, kinds: full.kinds, books: books, items: items, unis: unis };
}

/** 大学ごとの画像（ドライブのファイルID）とひとこと。返り値: {大学名: {i, c}}（どちらもないときは載せない） */
function uniCatalog_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET.UNIS);
  var out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var v = sh.getDataRange().getValues();
  var c = colIndex_(v[0]);
  for (var i = 1; i < v.length; i++) {
    var name = String(v[i][c['大学']] || '').trim();
    var img = fileIdOf_(v[i][c['画像']]);
    var note = String(v[i][c['ひとこと']] || '').trim();
    if (name && (img || note)) out[name] = { i: img || undefined, c: note || undefined };
  }
  return out;
}

/* ---------------- お気に入り・ログ ---------------- */

function favsOf_(uid) {
  var sh = sheet_(SHEET.FAVS);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, 2).getValues();
  var out = [];
  values.forEach(function (r) { if (String(r[0]) === uid) out.push(String(r[1])); });
  return out;
}

function toggleFav_(uid, book, on) {
  if (!book) return { status: 'error', reason: 'book is empty' };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_(SHEET.FAVS);
    var last = sh.getLastRow();
    var values = last >= 2 ? sh.getRange(2, 1, last - 1, 2).getValues() : [];
    for (var i = values.length - 1; i >= 0; i--) {
      if (String(values[i][0]) === uid && String(values[i][1]) === book) {
        if (on) return { status: 'ok', on: true };
        sh.deleteRow(i + 2);
        return { status: 'ok', on: false };
      }
    }
    if (on) appendSafe_(sh, [uid, book, new Date()]);
    return { status: 'ok', on: on };
  } finally {
    lock.releaseLock();
  }
}

function appendLog_(uid, kind, book, title, role) {
  appendSafe_(sheet_(SHEET.LOGS), [new Date(), uid, kind, book, title, role || '']);
}

/* ---------------- 「やった」チェック ---------------- */

/** 本人がチェックした教材（ファイルID）の一覧。起動のたびにシートを読まないよう、6時間覚えておく */
function doneOf_(uid) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('done:' + uid);
  if (hit) return JSON.parse(hit);
  var sh = sheet_(SHEET.DONE);
  var last = sh.getLastRow();
  var out = [];
  if (last >= 2) sh.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) { if (String(r[0]) === uid) out.push(String(r[2])); });
  cache.put('done:' + uid, JSON.stringify(out), 21600);
  return out;
}

function toggleDone_(me, book, file, title, on) {
  var uid = me.uid;
  if (!file) return { status: 'error', reason: 'file is empty' };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_(SHEET.DONE);
    var last = sh.getLastRow();
    var values = last >= 2 ? sh.getRange(2, 1, last - 1, 3).getValues() : [];
    var found = -1;
    for (var i = values.length - 1; i >= 0; i--) {
      if (String(values[i][0]) === uid && String(values[i][2]) === file) { found = i; break; }
    }
    if (on && found < 0) appendSafe_(sh, [uid, book, file, title, new Date(), me.name || '']);
    if (!on && found >= 0) sh.deleteRow(found + 2);
    CacheService.getScriptCache().remove('done:' + uid);
    return { status: 'ok', on: on };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- 修正依頼 ---------------- */

var REQ_KINDS = ['誤字・脱字', '答えが違う', '解説が分かりにくい', '表示されない', 'その他'];
var REQ_STATES = ['未対応', '対応中', '対応済み', '対応しない'];
// 保存先フォルダの中に置くが、大学のフォルダではない（教材の取り込みでは読み飛ばす）
var REQ_PHOTO_FOLDER = '修正依頼の写真';

/**
 * 生徒からの修正依頼を「修正依頼」シートに1行で残す。だれから・どの教材かは自動で入る。
 * 写真は塾のドライブ「修正依頼の写真」に入れる（共有しない。シートのリンクから運営だけが見る）。
 */
function saveRequest_(me, body) {
  var cache = CacheService.getScriptCache();
  var ck = 'req:' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd') + ':' + me.uid;
  var sent = Number(cache.get(ck) || 0);
  if (sent >= 10) return { status: 'error', reason: 'limit' };

  var full = catalog_();
  var fid = String(body.file || '');
  var item = null, book = null;
  full.items.forEach(function (it) { if (it.f === fid) item = it; });
  if (item) full.books.forEach(function (b) { if (b.id === item.b) book = b; });
  var text = String(body.text || '').slice(0, 2000);
  var photos = (body.photos || []).slice(0, 3);
  if (!item || (!text.trim() && !photos.length)) return { status: 'error', reason: 'empty' };

  var when = new Date();
  var stamp = Utilities.formatDate(when, 'Asia/Tokyo', 'yyyyMMdd-HHmmss');
  var links = [];
  if (photos.length) {
    var folder = childFolder_(rootFolder_(), REQ_PHOTO_FOLDER);
    photos.forEach(function (b64, i) {
      var blob = Utilities.newBlob(Utilities.base64Decode(String(b64)), 'image/jpeg', stamp + '_' + (me.name || 'noname') + '_' + (i + 1) + '.jpg');
      links.push(folder.createFile(blob).getUrl());
    });
  }
  var kind = REQ_KINDS.indexOf(String(body.kind)) >= 0 ? String(body.kind) : 'その他';
  var sh = reqSheet_();
  // 列は見出しの名前で探して入れる（あとから列を足したり並べ替えたりしても崩れないように）
  var head = sh.getRange(2, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  var val = {
    '受付日時': when, '状態': '未対応', '名前': me.name || '', '区分': roleLabel_(access_(me).role), '問題集': book ? book.n : '', '教材': item.t,
    '教材を開く': fileLink_(fid), 'ページ': String(body.page || '').slice(0, 20), '種類': kind, '内容': text, '写真': links.join('\n'),
    'LINE ID': me.uid, 'ファイルID': fid
  };
  appendSafe_(sh, head.map(function (h) { return val[h] !== undefined ? val[h] : ''; }));
  var row = sh.getLastRow();
  sh.getRange(row, head.indexOf('状態') + 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(REQ_STATES, true).build());
  cache.put(ck, String(sent + 1), 21600);
  bumpReqVer_();
  return { status: 'ok' };
}

/**
 * 修正依頼を送った人ごとにまとめたもの（ポータルの「送った修正依頼」とお知らせ用）。
 * 起動のたびにシートを読まないよう、シートが編集されるまで覚えておく（reqVer）。
 * 生徒に見せる状態：未対応・対応中 → 確認中／対応済み → 修正しました／対応しない → このままにします
 */
function reqIndex_() {
  var props = PropertiesService.getScriptProperties();
  var ver = props.getProperty('reqVer') || '0';
  var cache = CacheService.getScriptCache();
  var hit = getChunked_(cache, 'reqs:' + ver);
  if (hit) return JSON.parse(hit);
  var out = {};
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET.REQ);
  if (sh && sh.getLastRow() >= 2) {
    var v = sh.getDataRange().getValues();
    if (v[0][0] !== HEAD.REQ[0]) v = v.slice(1);   // 1行目は件数のまとめ、2行目が見出し
    var c = colIndex_(v[0]);
    var shown = { '対応済み': 'done', '対応しない': 'no' };
    for (var i = 1; i < v.length; i++) {
      var r = v[i], uid = String(r[c['LINE ID']] || '');
      if (!uid) continue;
      var t = r[c['受付日時']] instanceof Date ? r[c['受付日時']] : new Date(r[c['受付日時']]);
      (out[uid] = out[uid] || []).push({
        id: String(t.getTime()),
        d: Utilities.formatDate(t, 'Asia/Tokyo', 'M/d'),
        b: String(r[c['問題集']] || ''), t: String(r[c['教材']] || ''), f: String(r[c['ファイルID']] || ''),
        k: String(r[c['種類']] || ''), p: String(r[c['ページ']] || ''), x: String(r[c['内容']] || '').slice(0, 80),
        s: shown[String(r[c['状態']])] || 'wait',
        r: c['生徒へのひとこと'] !== undefined ? String(r[c['生徒へのひとこと']] || '') : ''
      });
    }
    Object.keys(out).forEach(function (u) { out[u].reverse(); out[u] = out[u].slice(0, 30); });
  }
  putChunked_(cache, 'reqs:' + ver, JSON.stringify(out), 21600);
  return out;
}

function bumpReqVer_() {
  PropertiesService.getScriptProperties().setProperty('reqVer', String(Date.now()));
}

function roleLabel_(role) {
  return { student: '塾生', buyer: '購入者', guest: 'ゲスト', staff: 'スタッフ' }[role] || '';
}

/** シートを開いたときに、未対応の修正依頼があれば知らせる */
function notifyRequests_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET.REQ);
  if (!sh || sh.getLastRow() < 3) return;
  var n = sh.getRange(3, 1, sh.getLastRow() - 2, 2).getValues().filter(function (r) { return r[0] !== '' && r[1] === '未対応'; }).length;
  if (n) SpreadsheetApp.getActive().toast('「修正依頼」シートを確認してください', '未対応の修正依頼が ' + n + ' 件あります', 10);
}

/**
 * 「修正依頼」シート。1行目＝件数のまとめ（未対応・対応中・対応済み・対応しない）、2行目＝見出し、3行目から依頼。
 * 状態で行の色が変わる（未対応＝赤・対応中＝黄・対応済み／対応しない＝灰色の文字）。見出しにフィルタ付き。
 * 以前の形（1行目が見出し）なら、上に1行足して作り直す。
 */
function reqSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(SHEET.REQ) || ss.insertSheet(SHEET.REQ);
  var a1 = String(sh.getRange(1, 1).getValue());
  if (a1 === HEAD.REQ[0]) sh.insertRowBefore(1);
  else if (sh.getLastRow() === 0) sh.insertRowBefore(1);
  var have = sh.getRange(2, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
  if (!have[0]) { sh.getRange(2, 1, 1, HEAD.REQ.length).setValues([HEAD.REQ]); have = HEAD.REQ.slice(); }
  // 「教材を開く」は「教材」のすぐ右に入れる（運営がシートからそのまま教材を開いて確かめられるように）
  if (have.indexOf('教材を開く') < 0 && have.indexOf('教材') >= 0) {
    var at = have.indexOf('教材') + 1;
    sh.insertColumnAfter(at);
    sh.getRange(2, at + 1).setValue('教材を開く');
    var fc = have.indexOf('ファイルID');
    if (fc >= 0 && sh.getLastRow() >= 3) {
      var ids = sh.getRange(3, fc + 2, sh.getLastRow() - 2, 1).getValues();   // 1列ずれたあとの「ファイルID」
      sh.getRange(3, at + 1, ids.length, 1).setValues(ids.map(function (r) { return [r[0] ? fileLink_(String(r[0])) : '']; }));
    }
    have.splice(at, 0, '教材を開く');
  }
  HEAD.REQ.forEach(function (h) { if (have.indexOf(h) < 0) { sh.getRange(2, have.length + 1).setValue(h); have.push(h); } });
  if (String(sh.getRange(1, 1).getFormula()) === '') layoutReqSheet_(sh);
  return sh;
}

function fileLink_(fid) {
  return fid ? '=HYPERLINK("https://drive.google.com/file/d/' + fid + '/view","開く")' : '';
}

/** 依頼がまだ入っていない行の「状態」のプルダウンを外す（空の行に▾が並ばないように。依頼が入った行には付ける） */
function tidyReqSheet_() {
  var sh = reqSheet_();
  var from = Math.max(3, sh.getLastRow() + 1);
  if (from <= sh.getMaxRows()) sh.getRange(from, 2, sh.getMaxRows() - from + 1, 1).clearDataValidations();
}

function layoutReqSheet_(sh) {
  var n = HEAD.REQ.length;
  sh.getRange(1, 1, 1, n).clearContent().setBackground('#f6f4ef');
  sh.getRange(1, 1).setFormula('="未対応 "&COUNTIFS($B$3:$B,"未対応",$A$3:$A,"<>")&" 件"').setFontSize(13).setFontWeight('bold').setFontColor('#c0392b');
  sh.getRange(1, 3).setFormula('="対応中 "&COUNTIFS($B$3:$B,"対応中",$A$3:$A,"<>")&" 件"').setFontWeight('bold').setFontColor('#9a6b00');
  sh.getRange(1, 5).setFormula('="対応済み "&COUNTIFS($B$3:$B,"対応済み",$A$3:$A,"<>")&" 件"').setFontColor('#2f8f5b');
  sh.getRange(1, 7).setFormula('="対応しない "&COUNTIFS($B$3:$B,"対応しない",$A$3:$A,"<>")&" 件"').setFontColor('#6f6a5f');
  sh.getRange(1, 9).setValue('状態を「対応済み」「対応しない」にして「生徒へのひとこと」を書くと、生徒のポータルに出ます').setFontColor('#6f6a5f').setFontSize(9);
  sh.setRowHeight(1, 34);
  sh.getRange(1, 1, 1, n).setVerticalAlignment('middle');
  sh.getRange(2, 1, 1, n).setFontWeight('bold').setBackground('#172642').setFontColor('#ffffff');
  sh.getRange(2, 2).setBackground('#c0392b');
  sh.setFrozenRows(2);

  // 状態ごとの色
  var body = sh.getRange(3, 1, Math.max(1, sh.getMaxRows() - 2), n);
  var rules = sh.getConditionalFormatRules().filter(function (r) { return !r.getRanges().some(function (g) { return g.getRow() === 3; }); });
  var rule = function (formula, bg, fg) {
    var b = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula).setRanges([body]);
    if (bg) b.setBackground(bg);
    if (fg) b.setFontColor(fg);
    return b.build();
  };
  rules.push(rule('=AND($A3<>"",$B3="未対応")', '#fdecea', null));
  rules.push(rule('=AND($A3<>"",$B3="対応中")', '#fff6dd', null));
  rules.push(rule('=AND($A3<>"",OR($B3="対応済み",$B3="対応しない"))', null, '#9a958a'));
  sh.setConditionalFormatRules(rules);

  // 状態のプルダウンは依頼が入っている行だけ（新しい依頼の行には saveRequest_ で付ける）
  if (sh.getLastRow() >= 3) sh.getRange(3, 2, sh.getLastRow() - 2, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(REQ_STATES, true).build());
  var c = colIndex_(sh.getRange(2, 1, 1, sh.getLastColumn()).getValues()[0]);
  sh.getRange(3, 1, Math.max(1, sh.getMaxRows() - 2), 1).setNumberFormat('yyyy/MM/dd HH:mm');
  sh.setColumnWidth(1, 130);
  sh.setColumnWidth(c['内容'] + 1, 260);
  sh.setColumnWidth(c['生徒へのひとこと'] + 1, 260);
  sh.getRange(3, c['内容'] + 1, Math.max(1, sh.getMaxRows() - 2), 1).setWrap(true);
  sh.getRange(3, c['生徒へのひとこと'] + 1, Math.max(1, sh.getMaxRows() - 2), 1).setWrap(true);

  if (sh.getFilter()) sh.getFilter().remove();
  sh.getRange(2, 1, sh.getMaxRows() - 1, n).createFilter();   // 下に増えていく行も入るように、シートの最後の行まで
}

/* ---------------- 生徒ごとの進み具合 ---------------- */

/**
 * 1人の生徒の進み具合を、必要なときだけ見る（シートは作らない）。
 * 名前（LINEの表示名・「利用者」シートの氏名メモ）の一部か LINE ID を入れると、その生徒の問題集ごとの「やった」を出す。
 */
function menuStudent() {
  var ui = SpreadsheetApp.getUi();
  var ans = ui.prompt('生徒の進み具合を見る', '名前の一部か LINE ID を入れてください', ui.ButtonSet.OK_CANCEL);
  if (ans.getSelectedButton() !== ui.Button.OK) return;
  var q = ans.getResponseText().trim();
  if (!q) return;

  var memo = {};
  var uv = sheet_(SHEET.USERS).getDataRange().getValues();
  var uc = colIndex_(uv[0]);
  for (var i = 1; i < uv.length; i++) {
    var m = String(uv[i][uc['氏名メモ']] || '').trim();
    if (m) memo[String(uv[i][uc['LINE ID']])] = m;
  }
  var ds = sheet_(SHEET.DONE);
  var dv = ds.getLastRow() >= 2 ? ds.getRange(2, 1, ds.getLastRow() - 1, 6).getValues() : [];
  var name = {};
  dv.forEach(function (r) { if (String(r[5] || '')) name[String(r[0])] = String(r[5]); });
  var hit = {};
  dv.forEach(function (r) {
    var uid = String(r[0]);
    var label = memo[uid] || name[uid] || '';
    if (uid === q || (label && label.indexOf(q) >= 0)) hit[uid] = label || uid;
  });
  var uids = Object.keys(hit);
  if (!uids.length) return ui.alert('「' + q + '」に当たる生徒の記録はありませんでした（まだ「やった」を付けていない生徒は出ません）');
  if (uids.length > 5) return ui.alert('「' + q + '」に当たる生徒が ' + uids.length + ' 人います。もう少し長く入れてください');

  var full = catalog_();
  var bookName = {}, totals = {};
  full.books.forEach(function (b) { bookName[b.id] = b.n; });
  full.items.forEach(function (it) { if (it.p) totals[it.b] = (totals[it.b] || 0) + 1; });
  var fmt = function (d) { return Utilities.formatDate(d instanceof Date ? d : new Date(d), 'Asia/Tokyo', 'M/d'); };
  var out = uids.map(function (uid) {
    var per = {};
    dv.forEach(function (r) {
      if (String(r[0]) !== uid) return;
      var x = per[r[1]] || (per[r[1]] = { n: 0, last: r[4], titles: [] });
      x.n++;
      x.titles.push(String(r[3]));
      if (new Date(r[4]) > new Date(x.last)) x.last = r[4];
    });
    var lines = Object.keys(per).map(function (bid) {
      var x = per[bid];
      return '・' + (bookName[bid] || bid) + '　' + x.n + ' / ' + (totals[bid] || '?') + '（最後 ' + fmt(x.last) + '）\n　　' + x.titles.join('、');
    });
    return '■ ' + hit[uid] + '\n' + lines.join('\n');
  });
  ui.alert('生徒の進み具合', out.join('\n\n'), ui.ButtonSet.OK);
}

/* ---------------- 利用状況のまとめ（毎週） ---------------- */

/**
 * まとめ終わった古い記録は消す（数字は「利用状況（週ごと）」に残っている）。
 * まとめに使うのは直近2週間（今週と、比べる前の週）だけなので、それより前の行は持たない。
 * 記録は日時の順に並んでいるので、上から古い行をまとめて消す。
 */
function trimLogs_(keepFrom) {
  var ls = sheet_(SHEET.LOGS);
  var last = ls.getLastRow();
  if (last < 2) return;
  var times = ls.getRange(2, 1, last - 1, 1).getValues();
  var n = 0;
  while (n < times.length) {
    var t = times[n][0] instanceof Date ? times[n][0] : new Date(times[n][0]);
    if (!(t < keepFrom)) break;
    n++;
  }
  if (n) ls.deleteRows(2, n);
}

function menuReport() {
  var r = weeklyReport();
  SpreadsheetApp.getActive().setActiveSheet(sheet_(SHEET.REPORT));
  SpreadsheetApp.getUi().alert('利用状況をまとめました（' + r.range + '）\n\n来た人：' + r.people + '人');
}

/**
 * 直近7日の閲覧ログから「利用状況」シートを作り直し、「利用状況（週ごと）」に1行足す。
 * 時間で動くトリガー（毎週月曜7時）から呼ばれる。メニューから手で作ることもできる（そのときは週ごとの行は足さない）。
 */
function weeklyReport(e) {
  var fromTrigger = !!(e && e.triggerUid);
  var tz = 'Asia/Tokyo';
  var end = new Date();
  var start = new Date(end.getTime() - 7 * 86400000);
  var prevStart = new Date(start.getTime() - 7 * 86400000);
  var fmt = function (d) { return Utilities.formatDate(d, tz, 'yyyy/MM/dd'); };

  var full = catalog_();
  var bookById = {};
  full.books.forEach(function (b) { bookById[b.id] = b; });
  var roleName = { student: '塾生', buyer: '購入者', guest: 'ゲスト', staff: 'スタッフ' };

  var ls = sheet_(SHEET.LOGS);
  var lv = ls.getLastRow() >= 2 ? ls.getRange(2, 1, ls.getLastRow() - 1, 6).getValues() : [];
  var people = {}, prevPeople = {}, roleOf = {}, books = {}, unis = {}, misses = {};
  var pageViews = 0, opens = 0, prevViews = 0, missCount = 0;
  lv.forEach(function (r) {
    var t = r[0] instanceof Date ? r[0] : new Date(r[0]);
    var uid = String(r[1]), kind = String(r[2]), bid = String(r[3]), role = String(r[5] || '');
    if (t >= prevStart && t < start) { if (uid) prevPeople[uid] = 1; if (kind === 'book' || kind === 'view') prevViews++; return; }
    if (t < start || t > end) return;
    if (uid) { people[uid] = 1; if (role) roleOf[uid] = role; }
    if (kind === 'search0') {
      var q = String(r[4]).trim();
      if (q) { misses[q] = (misses[q] || 0) + 1; missCount++; }
      return;
    }
    if (kind !== 'book' && kind !== 'view') return;
    var b = bookById[bid];
    if (!b) return;
    var x = books[bid] || (books[bid] = { pages: 0, opens: 0, who: {}, guests: {} });
    if (kind === 'book') { x.pages++; pageViews++; } else { x.opens++; opens++; }
    x.who[uid] = 1;
    if (role === 'guest') x.guests[uid] = 1;
    var y = unis[b.u] || (unis[b.u] = {});
    y[uid] = 1;
  });

  var ds = sheet_(SHEET.DONE);
  var dv = ds.getLastRow() >= 2 ? ds.getRange(2, 1, ds.getLastRow() - 1, 5).getValues() : [];
  var doneWeek = 0, doneByBook = {};
  dv.forEach(function (r) {
    var t = r[4] instanceof Date ? r[4] : new Date(r[4]);
    var bid = String(r[1]);
    doneByBook[bid] = (doneByBook[bid] || 0) + 1;
    if (t >= start && t <= end) doneWeek++;
  });

  var count = function (o) { return Object.keys(o).length; };
  var byRole = { student: 0, buyer: 0, guest: 0, staff: 0 };
  Object.keys(people).forEach(function (u) { if (byRole[roleOf[u]] !== undefined) byRole[roleOf[u]]++; });
  var diff = function (now, before) { return before ? (now >= before ? '+' : '') + (now - before) + '（前の週 ' + before + '）' : ''; };

  var rows = [];
  rows.push(['利用状況のまとめ', fmt(start) + ' 〜 ' + fmt(end), '', '', '']);
  rows.push(['作成', Utilities.formatDate(end, tz, 'yyyy/MM/dd HH:mm'), '', '', '']);
  rows.push(['', '', '', '', '']);
  rows.push(['■ 全体', '', '', '', '']);
  rows.push(['来た人', count(people), diff(count(people), count(prevPeople)), '', '']);
  rows.push(['　塾生／購入者／ゲスト／スタッフ', byRole.student + '／' + byRole.buyer + '／' + byRole.guest + '／' + byRole.staff, '', '', '']);
  rows.push(['問題集ページを見た回数＋教材を開いた回数', pageViews + opens, diff(pageViews + opens, prevViews), '', '']);
  rows.push(['　うち教材を開いた回数', opens, '', '', '']);
  rows.push(['「やった」チェック', doneWeek, '', '', '']);
  rows.push(['', '', '', '', '']);
  rows.push(['■ 問題集（見た人が多い順）', 'ページを見た回数', '教材を開いた回数', '見た人', 'うちゲスト（＝購入見込み）']);
  Object.keys(books).sort(function (a, b) { return count(books[b].who) - count(books[a].who) || books[b].pages - books[a].pages; }).forEach(function (bid) {
    var x = books[bid];
    rows.push([bookById[bid].n, x.pages, x.opens, count(x.who), count(x.guests)]);
  });
  rows.push(['', '', '', '', '']);
  rows.push(['■ 大学（見た人が多い順）', '見た人', '', '', '']);
  Object.keys(unis).sort(function (a, b) { return count(unis[b]) - count(unis[a]); }).forEach(function (u) { rows.push([u, count(unis[u]), '', '', '']); });
  rows.push(['', '', '', '', '']);
  rows.push(['■ 検索で見つからなかった言葉（作る候補）', '回数', '', '', '']);
  var mk = Object.keys(misses).sort(function (a, b) { return misses[b] - misses[a]; });
  if (!mk.length) rows.push(['（なし）', '', '', '', '']);
  mk.slice(0, 50).forEach(function (q) { rows.push([q, misses[q], '', '', '']); });
  rows.push(['', '', '', '', '']);
  rows.push(['■ 「やった」チェックの合計（これまで）', '数', '', '', '']);
  Object.keys(doneByBook).sort(function (a, b) { return doneByBook[b] - doneByBook[a]; }).forEach(function (bid) {
    if (bookById[bid]) rows.push([bookById[bid].n, doneByBook[bid], '', '', '']);
  });

  var ss = SpreadsheetApp.getActive();
  var rs = ss.getSheetByName(SHEET.REPORT) || ss.insertSheet(SHEET.REPORT);
  rs.clear();
  rs.getRange(1, 1, rows.length, 5).setValues(rows);
  rs.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  rows.forEach(function (r, i) { if (/^■/.test(String(r[0]))) rs.getRange(i + 1, 1, 1, 5).setFontWeight('bold').setBackground('#eef1f6'); });
  rs.setColumnWidth(1, 360);
  rs.setColumnWidths(2, 4, 150);

  if (fromTrigger) {
    var ws = ensureSheet_(SHEET.REPORT_WEEKS, HEAD.REPORT_WEEKS);
    appendSafe_(ws, [fmt(start), count(people), byRole.student, byRole.buyer, byRole.guest, byRole.staff, pageViews, opens, doneWeek, missCount]);
    trimLogs_(prevStart);
  }
  return { range: fmt(start) + ' 〜 ' + fmt(end), people: count(people) };
}

/* ======================================================================
 * 運用メニュー
 * ==================================================================== */

function onOpen() {
  // ジャンルごとに分ける（2026-12-23 塾長）。項目の名前は手順書に書いた名前のまま（探せるように）。
  // よく使う物を上に、ふだんは自動で動く物は「管理」にまとめる。
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('過去問ポータル')
    .addSubMenu(ui.createMenu('徹底解説・note')
      .addItem('noteで公開した記事を今すぐシートに入れる', 'menuSyncNote')
      .addItem('完成した徹底解説を今すぐポータルに載せる', 'menuSyncKaisetsu')
      .addItem('受け取り箱を今すぐ片づける（徹底解説）', 'menuCleanupInbox')
      .addItem('作るリストの画像フォルダを作る（徹底解説）', 'menuMakeImageFolders'))
    .addSubMenu(ui.createMenu('入試の基本情報')
      .addItem('入試要項のPDFを控えに保存（入試の基本情報・選んだ行）', 'menuSaveYoukou'))
    .addSubMenu(ui.createMenu('教材（ポータル）')
      .addItem('フォルダから取り込み（目次どおりに登録）', 'menuImport')
      .addItem('教材を1つ追加・差し替え', 'menuUpload')
      .addItem('点検（リンク切れ・設定ミスを探す）', 'menuCheck'))
    .addSubMenu(ui.createMenu('生徒・利用状況')
      .addItem('生徒の進み具合を見る（名前で探す）', 'menuStudent')
      .addItem('利用状況のまとめを今すぐ作る', 'menuReport'))
    .addSeparator()
    .addSubMenu(ui.createMenu('管理（ふだんは自動・困った時だけ）')
      .addItem('今すぐ全員に反映', 'menuPublish')
      .addItem('問題集リストを最新にする', 'menuSyncBooks')
      .addSeparator()
      .addItem('画像フォルダのオーナーを渡す（依頼。今のオーナーが押す）', 'menuOwnerRequest')
      .addItem('オーナーの依頼をまとめて受ける（渡される側が押す）', 'menuOwnerAccept')
      .addSeparator()
      .addItem('初期セットアップ（通常は自動）', 'menuSetup'))
    .addToUi();
}

/** シートが編集されたら一覧の版を上げる（installable トリガー。セットアップで登録） */
function onSheetEdit(e) {
  var name = e && e.range ? e.range.getSheet().getName() : '';
  if (name === SHEET.USERS) bumpUserVer_();
  if (name === SHEET.REQ) bumpReqVer_();
  if (name === KAISETSU.SHEET) CacheService.getScriptCache().remove('kaisetsu:' + KAISETSU.FORMAT);   // 公開一覧（/products・/kaisetsu/）をすぐ最新に
  if (name === KAISETSU.SHEET) { try { syncKaisetsuToPortal_(); } catch (err) { console.error('syncKaisetsuToPortal_: ' + err); } }   // 完成にしたら、すぐポータルにも載せる
  if (name === SHEET.BOOKS) { fillBookIds_(); fillUniRows_(); }
  if (name === SHEET.BOOKS || name === SHEET.ITEMS || name === SHEET.CONFIG || name === SHEET.UNIS) bumpCatalogVer_();
}

function menuPublish() {
  fillBookIds_();
  bumpCatalogVer_();
  bumpUserVer_();
  SpreadsheetApp.getActive().toast('全員の画面に反映しました（次にポータルを開いたときに最新になります）', '過去問ポータル', 5);
}

function menuUpload() {
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('Upload').setTitle('教材を1つ追加・差し替え'));
}

/** サイドバー用：問題集の一覧と、問題集ごとの登録済みタイトル */
function getUploadOptions() {
  var bv = sheet_(SHEET.BOOKS).getDataRange().getValues();
  var bc = colIndex_(bv[0]);
  var names = [];
  for (var i = 1; i < bv.length; i++) {
    var n = String(bv[i][bc['問題集名']] || '').trim();
    if (n) names.push(n);
  }
  var existing = {};
  itemRows_().forEach(function (r) { (existing[r.book] = existing[r.book] || []).push(r.title); });
  return { books: names, kinds: KINDS, existing: existing };
}

/**
 * サイドバーから呼ばれる。
 *   mode=replace : 登録済みの教材（book＋title）の中身を新しい版にする（リンクは変わらない）
 *   mode=add     : 新しく1つ登録する。タイトルは PDF の表紙・目次と同じ名前にする
 * 同じタイトルがすでにあれば、追加ではなく差し替えになる。
 */
function uploadMaterial(form) {
  var book = bookRow_(form.book);
  if (!book) throw new Error('問題集「' + form.book + '」が見つかりません');
  var title = normalizeTitle_(form.title);
  if (!title) throw new Error('タイトルがありません');
  var blob = Utilities.newBlob(Utilities.base64Decode(form.data), 'application/pdf', fileNameFor_(form.book, title));

  var hit = itemRows_().filter(function (r) { return r.book === form.book && r.title === title && r.fid; })[0];
  if (hit) {
    replaceContent_(hit, blob);
    bumpCatalogVer_();
    return { ok: true, replaced: true, title: title };
  }
  if (form.mode === 'replace') throw new Error('差し替える教材が見つかりません');

  var file = bookFolder_(book.uni, form.book).createFile(blob);
  share_(file);
  appendItem_(form.book, KINDS.indexOf(form.kind) >= 0 ? form.kind : kindOf_(title, ''), title, file, !!form.publish, nextOrder_(form.book));
  bumpCatalogVer_();
  return { ok: true, replaced: false, title: title };
}

/**
 * 保存先フォルダ / 大学 / 問題集名 / の中を見て、教材を登録する。
 * タイトルと並び順は、同じフォルダにある目次（links.txt など .txt）から取る。目次は問題集を作るときに一緒にできる
 * 「見出し → タイトルの行 → URLの行」の形式（kakomon/<大学>/links.txt と同じ）。URLの最後のファイル名でPDFと対応づける。
 *   ・目次にあって未登録のPDF        → 追加（公開にする。2026/12/25〜。問題集も autoPublishBooks_ で公開になる）
 *   ・目次のタイトルがすでに登録済み → 新しいPDFの中身で差し替え（リンクは変わらない）、置いたPDFはゴミ箱へ
 *   ・目次がない／目次にないPDF      → ファイル名を仮のタイトルにして「その他」で追加し、知らせる
 */
function menuImport() {
  SpreadsheetApp.getUi().alert(importCore_());
}

// Apps Script は1回の実行が約6分で強制終了されるので、その前に区切って「もう一度実行」を案内する
var IMPORT_BUDGET_MS = 4.5 * 60 * 1000;

function importCore_() {
  var started = Date.now();
  var root = rootFolder_();
  var rows = itemRows_();
  var known = {};
  rows.forEach(function (r) { if (r.fid) known[r.fid] = true; });
  var names = bookIdsByName_();
  var added = 0, replaced = 0, images = 0, newBooks = [], notes = [], unfinished = false;
  var uniImgs = uniImageMap_();
  function outOfTime() { return unfinished || (unfinished = Date.now() - started > IMPORT_BUDGET_MS); }

  var unis = root.getFolders();
  while (unis.hasNext() && !outOfTime()) {
    var uniFolder = unis.next();
    if (uniFolder.getName() === REQ_PHOTO_FOLDER) continue;
    if (importUniImage_(uniFolder, uniImgs)) images++;
    var bookFolders = uniFolder.getFolders();
    while (bookFolders.hasNext() && !outOfTime()) {
      var bf = bookFolders.next();
      var bookName = bf.getName();
      if (!names[bookName]) { addBookRow_(uniFolder.getName(), bookName); names[bookName] = true; newBooks.push(bookName); }

      var pdfs = {};
      var it = bf.getFilesByType(MimeType.PDF);
      while (it.hasNext()) {
        var f = it.next();
        if (known[f.getId()]) continue;
        var prev = pdfs[f.getName()];
        if (!prev || prev.getLastUpdated() < f.getLastUpdated()) pdfs[f.getName()] = f;
      }
      if (!Object.keys(pdfs).length) continue;

      var toc = readToc_(bf);
      var byTitle = {};
      rows.forEach(function (r) { if (r.book === bookName) byTitle[r.title] = r; });

      toc.forEach(function (e) {
        var file = pdfs[e.file];
        if (!file) return;
        delete pdfs[e.file];
        if (outOfTime()) return; // 残りは次の実行で（ファイルはフォルダに残っている）
        var hit = byTitle[e.title];
        if (hit && hit.fid) {
          replaceContent_(hit, file.getBlob());
          file.setTrashed(true);
          replaced++;
          return;
        }
        // 先に登録する。途中で止まっても登録済みなら次の実行で二重に入らない（共有・名前は「点検」でも直る）
        // 目次にある教材＝できあがった物なので、最初から公開にする（塾長 2026/12/25：完成した物は人が見なくても塾生に見える）
        appendItem_(bookName, e.kind, e.title, file, true, e.order);
        share_(file);
        file.setName(fileNameFor_(bookName, e.title));
        added++;
      });

      Object.keys(pdfs).forEach(function (name) {
        if (outOfTime()) return;
        var file = pdfs[name];
        var title = normalizeTitle_(name.replace(/\.pdf$/i, ''));
        appendItem_(bookName, 'その他', title, file, false, nextOrder_(bookName));
        share_(file);
        added++;
        notes.push(bookName + '：「' + name + '」は目次にないため仮のタイトルで追加しました');
      });
    }
  }
  fillBookIds_();
  fillUniRows_();
  bumpCatalogVer_();
  var msg = '追加 ' + added + '件 ／ 差し替え ' + replaced + '件\n（目次どおりに追加したものは、最初から公開です。問題集も1時間以内に自動で公開になります。外したい時は☑を外すか、問題集のメモに「非公開のまま」と書いてください）';
  if (images) msg += '\n\n大学の画像を ' + images + '件 登録しました（すぐに全員の画面に出ます）';
  if (unfinished) msg = '【まだ途中です】時間の上限が近いので、ここで区切りました。もう一度「フォルダから取り込み」を実行してください（続きから進みます）。\n\n' + msg;
  if (newBooks.length) msg += '\n\n新しい問題集を追加しました: ' + newBooks.join('、') + '（グループ・公開を設定してください）';
  if (notes.length) msg += '\n\n' + notes.join('\n');
  return msg;
}

/** 目次（.txt）を読む。返り値: [{title, kind, file, order}] */
function readToc_(folder) {
  var it = folder.getFilesByType(MimeType.PLAIN_TEXT);
  while (it.hasNext()) {
    var out = parseToc_(it.next().getBlob().getDataAsString('UTF-8'));
    if (out.length) return out;
  }
  return [];
}

/** 目次の文字列を読む。返り値: [{title, kind, file, order}] */
function parseToc_(text) {
  var out = [];
  {
    var lines = String(text).split(/\r?\n/);
    var section = '', pending = '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var h = line.match(/^-{2,}\s*(.+?)\s*-{2,}$/);
      if (h) {
        section = h[1];
        if (/URLのみ/.test(section)) break;
        pending = '';
        continue;
      }
      var u = line.match(/^https?:\/\/\S*\/([^\/\s?#]+\.pdf)/i);
      if (u) {
        if (pending) {
          var title = normalizeTitle_(pending);
          out.push({ title: title, kind: kindOf_(title, section), file: decodeURIComponent(u[1]), order: (out.length + 1) * 10 });
        }
        pending = '';
        continue;
      }
      pending = line; // URL の直前の行がタイトル
    }
  }
  return out;
}

/** 区分はタイトルと見出しから決める（模試・単語帳・戦略編・年度別解説・解説、それ以外は大問別） */
function kindOf_(title, section) {
  if (/模試/.test(title)) return '模試';
  if (/単語|熟語帳/.test(title)) return '単語帳';
  if (/^Vol\.0\b|戦略|分析|マニュアル/.test(title)) return '戦略編';
  if (/\d{4}年度/.test(title) && /解説/.test(title)) return '年度別解説';   // 年度別の過去問解説（例: 2026年度 英語 徹底解説）
  if (/解説/.test(title) || /解説/.test(section)) return '解説';
  return '大問別';
}

/** 「Vol0 全体戦略」「vol.0全体戦略」→「Vol.0 全体戦略」。それ以外は前後の空白を取るだけ */
function normalizeTitle_(t) {
  return String(t || '').trim().replace(/^vol\s*\.?\s*(\d+)\s*/i, 'Vol.$1 ').trim();
}

/** 「教材」シートの行を読む */
function itemRows_() {
  var values = sheet_(SHEET.ITEMS).getDataRange().getValues();
  var col = colIndex_(values[0]);
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var book = String(values[i][col['問題集名']] || '').trim();
    if (!book) continue;
    out.push({ rowNo: i + 1, book: book, title: String(values[i][col['タイトル']] || '').trim(), fid: fileIdOf_(values[i][col['ファイル']]), order: Number(values[i][col['並び順']]) || 0 });
  }
  return out;
}

/** 戦略編（Vol.0）は最初から無料公開にする（購入前に読める入口にするため。外したければ☑を外す）。memo は「メモ」列（省略できる） */
function appendItem_(book, kind, title, file, publish, order, memo) {
  var row = HEAD.ITEMS.map(function (h) {
    if (h === '問題集名') return book;
    if (h === '区分') return kind;
    if (h === 'タイトル') return title;
    if (h === 'ファイル') return file.getUrl();
    if (h === '公開') return publish;
    if (h === '並び順') return order;
    if (h === '更新日') return new Date();
    if (h === '無料公開') return kind === '戦略編';
    if (h === 'メモ') return memo || '';
    return '';
  });
  appendSafe_(sheet_(SHEET.ITEMS), row);
}

/** 登録済みの教材の中身を新しい版にする（同じファイルIDのまま＝リンクは変わらない） */
function replaceContent_(row, blob) {
  Drive.Files.update({ name: fileNameFor_(row.book, row.title) }, row.fid, blob); // 高度なサービス Drive API（v3）
  var sh = sheet_(SHEET.ITEMS);
  var col = colIndex_(sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]);
  sh.getRange(row.rowNo, col['更新日'] + 1).setValue(new Date());
}

function nextOrder_(book) {
  var max = 0;
  itemRows_().forEach(function (r) { if (r.book === book) max = Math.max(max, r.order); });
  return max + 10;
}

/** リンク切れ・共有設定ミス・名前の不一致を赤くする。更新日もドライブの最新に合わせる */
function menuCheck() {
  var ss = SpreadsheetApp.getActive();
  var problems = [];
  var red = '#f8d7d3';

  var bs = sheet_(SHEET.BOOKS);
  var bv = bs.getDataRange().getValues();
  var bc = colIndex_(bv[0]);
  var seen = {};
  var bookNames = {};
  bs.getRange(2, 1, Math.max(1, bv.length - 1), bv[0].length).setBackground(null);
  for (var i = 1; i < bv.length; i++) {
    var n = String(bv[i][bc['問題集名']] || '').trim();
    if (!n) continue;
    if (seen[n]) { bs.getRange(i + 1, bc['問題集名'] + 1).setBackground(red); problems.push('問題集名が重複: ' + n); }
    seen[n] = true;
    bookNames[n] = true;
  }

  var is = sheet_(SHEET.ITEMS);
  var iv = is.getDataRange().getValues();
  var ic = colIndex_(iv[0]);
  if (iv.length > 1) is.getRange(2, 1, iv.length - 1, iv[0].length).setBackground(null);
  var titleSeen = {};
  for (var j = 1; j < iv.length; j++) {
    var rowNo = j + 1;
    var bn = String(iv[j][ic['問題集名']] || '').trim();
    if (!bn) continue;
    if (!bookNames[bn]) { is.getRange(rowNo, ic['問題集名'] + 1).setBackground(red); problems.push(rowNo + '行目: 問題集「' + bn + '」が「問題集」シートにない'); }
    var tkey = bn + '\u0000' + String(iv[j][ic['タイトル']]).trim();
    if (titleSeen[tkey]) { is.getRange(rowNo, ic['タイトル'] + 1).setBackground(red); problems.push(rowNo + '行目: 同じ問題集に同じタイトルが2つある（' + iv[j][ic['タイトル']] + '）'); }
    titleSeen[tkey] = true;
    var fid = fileIdOf_(iv[j][ic['ファイル']]);
    if (!fid) { is.getRange(rowNo, ic['ファイル'] + 1).setBackground(red); problems.push(rowNo + '行目: ファイルのリンクがない'); continue; }
    try {
      var file = DriveApp.getFileById(fid);
      if (file.isTrashed()) throw new Error('ゴミ箱');
      if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) share_(file);
      var expected = fileNameFor_(bn, iv[j][ic['タイトル']]);
      if (file.getName() !== expected) file.setName(expected); // タイトルを直したらファイル名も揃える
      is.getRange(rowNo, ic['更新日'] + 1).setValue(file.getLastUpdated());
    } catch (err) {
      is.getRange(rowNo, ic['ファイル'] + 1).setBackground(red);
      problems.push(rowNo + '行目: ファイルが開けない（削除・権限なし）');
    }
  }

  var us = sheet_(SHEET.USERS);
  var uv = us.getDataRange().getValues();
  var uc = colIndex_(uv[0]);
  var uniNames = {};
  for (var k = 1; k < bv.length; k++) uniNames[String(bv[k][bc['大学']] || '')] = true;
  if (uv.length > 1) us.getRange(2, 1, uv.length - 1, uv[0].length).setBackground(null);
  for (var m = 1; m < uv.length; m++) {
    splitList_(uv[m][uc['購入した問題集']]).forEach(function (n) {
      if (!bookNames[n]) { us.getRange(m + 1, uc['購入した問題集'] + 1).setBackground(red); problems.push('利用者' + (m + 1) + '行目: 購入した問題集「' + n + '」が存在しない'); }
    });
    splitList_(uv[m][uc['購入した大学（セット）']]).forEach(function (u) {
      if (!uniNames[u]) { us.getRange(m + 1, uc['購入した大学（セット）'] + 1).setBackground(red); problems.push('利用者' + (m + 1) + '行目: 大学「' + u + '」が存在しない'); }
    });
  }

  var ush = ss.getSheetByName(SHEET.UNIS);
  if (ush && ush.getLastRow() > 1) {
    var uvv = ush.getDataRange().getValues();
    var ucc = colIndex_(uvv[0]);
    ush.getRange(2, 1, uvv.length - 1, uvv[0].length).setBackground(null);
    for (var x = 1; x < uvv.length; x++) {
      var uname = String(uvv[x][ucc['大学']] || '').trim();
      if (uname && !uniNames[uname]) { ush.getRange(x + 1, ucc['大学'] + 1).setBackground(red); problems.push('大学シート' + (x + 1) + '行目: 大学「' + uname + '」が問題集シートにない'); }
      if (!String(uvv[x][ucc['画像']] || '').trim()) continue;
      var imgId = fileIdOf_(uvv[x][ucc['画像']]);
      try {
        if (!imgId) throw new Error('リンクの形が違う');
        var img = DriveApp.getFileById(imgId);
        if (img.isTrashed()) throw new Error('ゴミ箱');
        if (!/^image\//.test(img.getMimeType())) throw new Error('画像ではない');
        if (img.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) share_(img);
      } catch (err) {
        ush.getRange(x + 1, ucc['画像'] + 1).setBackground(red);
        problems.push('大学シート' + (x + 1) + '行目: 「' + uname + '」の画像が開けない（' + err.message + '）');
      }
    }
  }

  fillBookIds_();
  fillUniRows_();
  bumpCatalogVer_();
  bumpUserVer_();
  SpreadsheetApp.getUi().alert(problems.length ? '要修正 ' + problems.length + '件（赤い欄）\n\n' + problems.slice(0, 30).join('\n') : '問題は見つかりませんでした。');
}

/** 最初の1回だけ手で実行する。以後はシートを開いたときに必要な分だけ自動で走る（何度実行しても壊れない） */
function menuSetup() {
  setupCore_();
  PropertiesService.getScriptProperties().setProperty('setupVer', String(SETUP_VERSION));
  syncBooks_(true);
  SpreadsheetApp.getUi().alert('セットアップが完了しました。');
}

/**
 * シートを開いたとき（installable トリガー）。
 * ① コードが新しくなってシートの構造が古ければセットアップし直す
 * ② GitHub の問題集リストが変わっていれば反映する
 * どちらも変化がなければ何もしない（開くのが遅くならないように）
 */
function onOpenInstalled() {
  ensureTriggersOnce_();
  var props = PropertiesService.getScriptProperties();
  if (Number(props.getProperty('setupVer') || 0) < SETUP_VERSION) {
    // 共有の戻しが時間内に終わらなかったときは、次に開いたときにもう一度セットアップする
    if (!setupCore_()) props.setProperty('setupVer', String(SETUP_VERSION));
  }
  var res = syncBooks_(false);
  if (res && res.changed) SpreadsheetApp.getActive().toast(res.summary, '問題集リストを更新しました', 8);
  notifyRequests_();
}

/**
 * 決まった時間に動く仕組み（トリガー）を、無ければ作る。
 * 以前はセットアップの最後でしか作らず、セットアップが時間切れになると作られなかった。
 * 今は、シートを開いた時と、ポータルが開かれた時（boot）にも、版ごとに一度だけ確かめる。
 */
var TRIGGER_VERSION = 2;
function ensureTriggersOnce_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('trigVer') === String(TRIGGER_VERSION)) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    if (props.getProperty('trigVer') === String(TRIGGER_VERSION)) return;
    ensureTriggers_();
    props.setProperty('trigVer', String(TRIGGER_VERSION));
  } catch (err) {
    console.error('ensureTriggersOnce_: ' + (err && err.stack || err));
  } finally {
    lock.releaseLock();
  }
}
function ensureTriggers_() {
  var ss = SpreadsheetApp.getActive();
  var handlers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (handlers.indexOf('onSheetEdit') < 0) ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(ss).onEdit().create();
  if (handlers.indexOf('onOpenInstalled') < 0) ScriptApp.newTrigger('onOpenInstalled').forSpreadsheet(ss).onOpen().create();
  if (handlers.indexOf('autoRefreshCatalog') < 0) ScriptApp.newTrigger('autoRefreshCatalog').timeBased().everyHours(1).create();
  if (handlers.indexOf('weeklyReport') < 0) ScriptApp.newTrigger('weeklyReport').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).inTimezone('Asia/Tokyo').create();
}

function setupCore_() {
  var ss = SpreadsheetApp.getActive();
  ensureSheet_(SHEET.BOOKS, HEAD.BOOKS);
  ensureSheet_(SHEET.ITEMS, HEAD.ITEMS);
  ensureSheet_(SHEET.UNIS, HEAD.UNIS);
  ensureSheet_(SHEET.USERS, HEAD.USERS);
  ensureSheet_(SHEET.FAVS, HEAD.FAVS);
  ensureSheet_(SHEET.DONE, HEAD.DONE);
  ensureSheet_(SHEET.LOGS, HEAD.LOGS);
  ensureSheet_(SHEET.REPORT_WEEKS, HEAD.REPORT_WEEKS);
  tidyReqSheet_();
  var oldList = ss.getSheetByName(SHEET.STUDENTS);
  if (oldList) ss.deleteSheet(oldList);

  var cs = ss.getSheetByName(SHEET.CONFIG) || ss.insertSheet(SHEET.CONFIG);
  if (cs.getLastRow() === 0) appendSafe_(cs, ['項目', '値', '説明']);
  var existing = {};
  cs.getDataRange().getValues().forEach(function (r) { existing[r[0]] = true; });
  DEFAULT_CONFIG.forEach(function (r) { if (!existing[r[0]]) appendSafe_(cs, r); });
  cs.setFrozenRows(1);
  CacheService.getScriptCache().remove('cfg');

  // 問題集リストの読み込み先を GitHub からホームページに移す（リポジトリを非公開にしても読めるように）
  if (/raw\.githubusercontent\.com/.test(config_()['問題集リストURL'])) setConfig_('問題集リストURL', 'https://thinking-online.com/kakomon-portal/seed/books.csv');
  // グループに「国公立」を足す（その他の前）
  var groups = splitList_(config_()['グループ順']);
  if (groups.indexOf('国公立') < 0) {
    var at = groups.indexOf('その他');
    groups.splice(at < 0 ? groups.length : at, 0, '国公立');
    setConfig_('グループ順', groups.join(','));
  }
  // グループに「早慶」を足す（いちばん前）。すでに入っている早稲田・慶應の問題集を「その他」から移す
  groups = splitList_(config_()['グループ順']);
  if (groups.indexOf('早慶') < 0) {
    groups.unshift('早慶');
    setConfig_('グループ順', groups.join(','));
  }
  regroupBooks_();

  // 表示名を「THINKING 合格部屋」に変える（2026/10。運営が手で変えた名前はそのまま）
  if (config_()['ポータル名'] === 'THINKING 過去問ポータル') setConfig_('ポータル名', 'THINKING 合格部屋');

  // 2026/10：教材を共有しない仕組みを一度入れて戻した。止めた共有を元に戻し、そのときの設定の行を消す
  var cv = cs.getDataRange().getValues();
  for (var ci = cv.length - 1; ci >= 1; ci--) if (cv[ci][0] === '透かし（斜め）') cs.deleteRow(ci + 1);
  CacheService.getScriptCache().remove('cfg');

  rootFolder_();
  unshareReqPhotos_();
  booksSummary_();
  fillUniRows_();
  var left = shareMaterials_();
  applyValidation_();

  ensureTriggers_();

  ss.getSheetByName(SHEET.FAVS).hideSheet();
  ss.getSheetByName(SHEET.LOGS).hideSheet();
  ss.getSheetByName(SHEET.DONE).hideSheet();
  bumpCatalogVer_();
  return left;
}

/**
 * 2026/10：教材の取り込みが「修正依頼の写真」フォルダを大学と取り違え、生徒の写真を大学の画像として
 * 共有・登録していた。大学シートからその行を消し、写真の共有を止める（何度実行しても壊れない）。
 */
function unshareReqPhotos_() {
  var us = SpreadsheetApp.getActive().getSheetByName(SHEET.UNIS);
  if (us && us.getLastRow() > 1) {
    var names = us.getRange(2, 1, us.getLastRow() - 1, 1).getValues();
    for (var i = names.length - 1; i >= 0; i--) if (String(names[i][0]).trim() === REQ_PHOTO_FOLDER) us.deleteRow(i + 2);
  }
  var it = rootFolder_().getFoldersByName(REQ_PHOTO_FOLDER);
  while (it.hasNext()) {
    var files = it.next().getFiles();
    while (files.hasNext()) {
      var f = files.next();
      if (f.getSharingAccess() !== DriveApp.Access.PRIVATE) f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    }
  }
}

/** 教材のPDFを「リンクを知っている人は見られる」にそろえる。時間内に終わらなかった分は次に開いたときか「点検」で */
function shareMaterials_() {
  var start = Date.now();
  var is = sheet_(SHEET.ITEMS);
  var iv = is.getDataRange().getValues();
  var ic = colIndex_(iv[0]);
  var left = 0;
  for (var j = 1; j < iv.length; j++) {
    var fid = fileIdOf_(iv[j][ic['ファイル']]);
    if (!fid) continue;
    if (Date.now() - start > 240000) { left++; continue; }
    try {
      var file = DriveApp.getFileById(fid);
      if (file.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) share_(file);
    } catch (err) { /* 開けないファイルは「点検」で赤くなる */ }
  }
  return left;
}

function menuSyncBooks() {
  var res = syncBooks_(true);
  SpreadsheetApp.getUi().alert(res.changed ? res.summary : '問題集リストは最新です。');
}

/**
 * GitHub の問題集リスト（seed/books.csv）を「問題集」シートに反映する。問題集名で突き合わせる。
 *   ・シートにない問題集 → 追加（公開・サンプルは外した状態）
 *   ・ある問題集 → グループ・大学・大学よみ・対応する学部・日程・検索キーワード・並び順をリストに合わせる
 *     （公開・サンプル・メモ・IDは触らない）
 *   ・グループが「削除」の行 → その問題集をシートから消す。教材が登録済みなら消さずに赤くして知らせる
 *   ・リストにない問題集（スタッフが手で足したもの）→ 触らない
 * force=false のときは、前回反映したリストから変わっていなければ何もしない。
 */
function syncBooks_(force) {
  var url = config_()['問題集リストURL'];
  if (!url) return { changed: false };
  var text;
  try {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return { changed: false };
    text = r.getContentText('UTF-8');
  } catch (err) {
    return { changed: false };
  }
  var props = PropertiesService.getScriptProperties();
  var hash = sha_(text);
  if (!force && props.getProperty('booksHash') === hash) return { changed: false };

  var list = Utilities.parseCsv(text.replace(/^﻿/, ''));
  var sh = sheet_(SHEET.BOOKS);
  var values = sh.getDataRange().getValues();
  var col = colIndex_(values[0]);
  var rowOf = {};
  for (var i = 1; i < values.length; i++) {
    var n = String(values[i][col['問題集名']] || '').trim();
    if (n) rowOf[n] = i + 1;
  }
  var used = {};
  itemRows_().forEach(function (it) { used[it.book] = true; });

  var FIELDS = ['グループ', '大学', '大学よみ', '対応する学部・日程', '検索キーワード', '並び順'];
  var added = [], updated = 0, removed = [], kept = [];
  var toDelete = [];
  list.forEach(function (c) {
    if (c.length < 10) return;
    var rec = { 'グループ': c[1], '大学': c[2], '大学よみ': c[3], '問題集名': String(c[4]).trim(), '対応する学部・日程': c[5], '検索キーワード': c[6], '並び順': Number(c[9]) || '' };
    var name = rec['問題集名'];
    if (!name) return;
    var rowNo = rowOf[name];
    if (rec['グループ'] === '削除') {
      if (!rowNo) return;
      if (used[name]) { sh.getRange(rowNo, col['問題集名'] + 1).setBackground('#f8d7d3'); kept.push(name); }
      else { toDelete.push(rowNo); removed.push(name); }
      return;
    }
    if (!rowNo) {
      var row = HEAD.BOOKS.map(function (h) {
        if (h === '公開' || h === 'サンプル') return false;
        return rec[h] !== undefined ? rec[h] : '';
      });
      appendSafe_(sh, row);
      added.push(name);
      return;
    }
    var diff = false;
    FIELDS.forEach(function (f) {
      var cell = sh.getRange(rowNo, col[f] + 1);
      if (String(cell.getValue()) !== String(rec[f])) { cell.setValue(rec[f]); diff = true; }
    });
    if (diff) updated++;
  });
  toDelete.sort(function (a, b) { return b - a; }).forEach(function (rowNo) { sh.deleteRow(rowNo); });

  fillBookIds_();
  fillUniRows_();
  bumpCatalogVer_();
  props.setProperty('booksHash', hash);
  var parts = [];
  if (added.length) parts.push('追加 ' + added.length + '件（' + added.join('、') + '）');
  if (updated) parts.push('更新 ' + updated + '件');
  if (removed.length) parts.push('削除 ' + removed.length + '件（' + removed.join('、') + '）');
  if (kept.length) parts.push('教材があるため削除しなかったもの: ' + kept.join('、') + '（赤い欄。教材を移してから消してください）');
  return { changed: parts.length > 0, summary: parts.join('\n') };
}

function applyValidation_() {
  var bs = sheet_(SHEET.BOOKS), is = sheet_(SHEET.ITEMS), us = sheet_(SHEET.USERS);
  var bc = colIndex_(HEAD.BOOKS), ic = colIndex_(HEAD.ITEMS), uc = colIndex_(HEAD.USERS);
  var groups = splitList_(config_()['グループ順']);
  var N = 2000;

  bs.getRange(2, bc['グループ'] + 1, N).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(groups, true).build());
  bs.getRange(2, bc['公開'] + 1, N).setDataValidation(CHECKBOX_());
  bs.getRange(2, bc['サンプル'] + 1, N).setDataValidation(CHECKBOX_());
  autoCols_(bs, bc['ID'] + 1, 1, N);
  bs.getRange(2, bc['ID'] + 1, N).setFontColor('#888888');

  var bookList = bs.getRange(2, bc['問題集名'] + 1, N);
  var uniList = bs.getRange(2, bc['大学'] + 1, N);
  is.getRange(2, ic['問題集名'] + 1, N).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(bookList, true).build());
  is.getRange(2, ic['区分'] + 1, N).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(KINDS, true).build());
  is.getRange(2, ic['公開'] + 1, N).setDataValidation(CHECKBOX_());
  is.getRange(2, ic['無料公開'] + 1, N).setDataValidation(CHECKBOX_());
  autoCols_(is, ic['更新日'] + 1, 1, N);

  us.getRange(2, uc['購入した問題集'] + 1, N).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(bookList, true).setAllowInvalid(true).build());
  us.getRange(2, uc['購入した大学（セット）'] + 1, N).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(uniList, true).setAllowInvalid(true).build());
  us.getRange(2, uc['スタッフ'] + 1, N).setDataValidation(CHECKBOX_());
  us.getRange(2, uc['停止'] + 1, N).setDataValidation(CHECKBOX_());
  autoCols_(us, uc['LINE表示名'] + 1, 4, N);
}

/** 自動で入る列（手で入れない列）：見出しは赤に白い字、中身は薄い灰色 */
function autoCols_(sh, col, width, n) {
  sh.getRange(1, col, 1, width).setBackground('#c0392b').setFontColor('#ffffff').setFontWeight('bold');
  sh.getRange(2, col, n, width).setBackground('#eeeeee');
}

/* ======================================================================
 * 共通ヘルパー
 * ==================================================================== */

/** 値を入れずにチェックボックスにする（insertCheckboxes は FALSE を書き込み、最終行の判定が狂うため使わない） */
function CHECKBOX_() {
  return SpreadsheetApp.newDataValidation().requireCheckbox().build();
}

/**
 * データの直後の行に書く。appendRow は使わない（チェックボックスに FALSE が残った行や、
 * 他の方法で広がった行の下に入ってしまうことがあるため）。空文字と FALSE だけの行は空行とみなす。
 */
function appendSafe_(sh, row) {
  var last = sh.getLastRow();
  if (last > 1) {
    var vals = sh.getRange(2, 1, last - 1, row.length).getValues();
    var i = vals.length;
    while (i > 0 && vals[i - 1].every(function (v) { return v === '' || v === false; })) i--;
    last = i + 1;
  }
  sh.getRange(last + 1, 1, 1, row.length).setValues([row]);
}

function sheet_(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('シート「' + name + '」がありません。メニューの「初期セットアップ」を実行してください。');
  return sh;
}

function ensureSheet_(name, head) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) appendSafe_(sh, head);
  // 後から増えた列は右端に足す（列は見出しの名前で探すので、既存のデータは動かない）
  var have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
  head.forEach(function (h) { if (have.indexOf(h) < 0) { sh.getRange(1, have.length + 1).setValue(h); have.push(h); } });
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#172642').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  return sh;
}

function colIndex_(headRow) {
  var m = {};
  headRow.forEach(function (h, i) { m[String(h).trim()] = i; });
  return m;
}

function config_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('cfg');
  if (hit) return JSON.parse(hit);
  var sh = SpreadsheetApp.getActive().getSheetByName(SHEET.CONFIG);
  var out = {};
  DEFAULT_CONFIG.forEach(function (r) { out[r[0]] = r[1]; });
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0]) out[String(r[0])] = String(r[1]); });
  cache.put('cfg', JSON.stringify(out), 600);
  return out;
}

function setConfig_(key, value) {
  var sh = sheet_(SHEET.CONFIG);
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (values[i][0] === key) { sh.getRange(i + 1, 2).setValue(value); CacheService.getScriptCache().remove('cfg'); return; }
  }
  appendSafe_(sh, [key, value, '']);
  CacheService.getScriptCache().remove('cfg');
}

function rootFolder_() {
  var id = config_()['保存先フォルダID'];
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) { /* 作り直す */ } }
  var folder = DriveApp.createFolder('過去問ポータル（教材PDF）');
  setConfig_('保存先フォルダID', folder.getId());
  return folder;
}

function childFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function bookFolder_(uni, bookName) {
  return childFolder_(childFolder_(rootFolder_(), uni || 'その他'), bookName);
}

function share_(file) {
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
}

function fileIdOf_(v) {
  var s = String(v || '').trim();
  if (!s) return '';
  var m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{20,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : '';
}

function bookRow_(name) {
  var values = sheet_(SHEET.BOOKS).getDataRange().getValues();
  var col = colIndex_(values[0]);
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][col['問題集名']]).trim() === name) return { uni: String(values[i][col['大学']] || '') };
  }
  return null;
}

function bookIdsByName_() {
  var values = sheet_(SHEET.BOOKS).getDataRange().getValues();
  var col = colIndex_(values[0]);
  var m = {};
  for (var i = 1; i < values.length; i++) {
    var n = String(values[i][col['問題集名']] || '').trim();
    if (n) m[n] = String(values[i][col['ID']] || '');
  }
  return m;
}

/**
 * 問題集シートの右側（M1 から）に、グループごとの「公開中／全冊数」を式で出す（運営が見るだけ。ポータルは読まない）。
 * 見出しは既存の列名と重ならない名前にする（列は見出しの名前で探すため）。グループの並びは「グループ順」の設定どおり。
 * 式なので、公開のチェックを付け外しするとその場で変わる。セットアップのたびに式を書き直す（グループ順の変更に追従）。
 */
function booksSummary_() {
  var bs = sheet_(SHEET.BOOKS);
  var head = bs.getRange(1, 1, 1, bs.getLastColumn()).getValues()[0].map(String);
  var c = function (name) { return columnLetter_(head.indexOf(name) + 1); };
  var G = c('グループ') + '2:' + c('グループ'), N = c('問題集名') + '2:' + c('問題集名'), P = c('公開') + '2:' + c('公開');
  var order = splitList_(config_()['グループ順']).map(function (g) { return '"' + g.replace(/"/g, '') + '"'; }).join(',');
  var last = 0;
  HEAD.BOOKS.forEach(function (h) { last = Math.max(last, head.indexOf(h) + 1); });
  var at = last + 2; // 問題集の列のいちばん右から1列あける
  var f = '=ARRAYFORMULA(LET(u,UNIQUE(FILTER(' + G + ',' + G + '<>"",' + G + '<>"削除",' + N + '<>"")),' +
    'g,SORT(u,IFNA(MATCH(u,{' + order + '},0),99),TRUE),' +
    'VSTACK({"（集計）グループ","公開中","全冊数"},' +
    '{"合計",COUNTIFS(' + P + ',TRUE,' + G + ',"<>削除",' + N + ',"<>"),COUNTIFS(' + N + ',"<>",' + G + ',"<>削除")},' +
    'HSTACK(g,COUNTIFS(' + G + ',g,' + P + ',TRUE,' + N + ',"<>"),COUNTIFS(' + G + ',g,' + N + ',"<>")))))';
  bs.getRange(1, at).setFormula(f);
  bs.getRange(1, at, 2, 3).setFontWeight('bold');
  bs.setColumnWidth(at, 130);
}

function columnLetter_(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/** 大学名から決まるグループ（教材の取り込みで新しい問題集を足すとき、「その他」にしないため） */
var UNI_GROUP = {
  '早稲田大学': '早慶', '慶應義塾大学': '早慶',
  '明治大学': 'MARCH', '青山学院大学': 'MARCH', '立教大学': 'MARCH', '中央大学': 'MARCH', '法政大学': 'MARCH',
  '関西大学': '関関同立', '関西学院大学': '関関同立', '同志社大学': '関関同立', '立命館大学': '関関同立',
  '日本大学': '日東駒専', '東洋大学': '日東駒専', '駒澤大学': '日東駒専', '専修大学': '日東駒専',
  '京都産業大学': '産近甲龍', '近畿大学': '産近甲龍', '甲南大学': '産近甲龍', '龍谷大学': '産近甲龍',
  '学習院大学': 'MARCH',
  // 国公立（徹底解説から自動で問題集を作る時に「その他」にしないため。2026/12/25）
  '東京大学': '国公立', '京都大学': '国公立', '大阪大学': '国公立', '東北大学': '国公立', '名古屋大学': '国公立', '九州大学': '国公立', '北海道大学': '国公立', '一橋大学': '国公立', '東京科学大学': '国公立', '神戸大学': '国公立', '東京外国語大学': '国公立', 'お茶の水女子大学': '国公立', '筑波大学': '国公立', '横浜国立大学': '国公立', '千葉大学': '国公立', '金沢大学': '国公立', '岡山大学': '国公立', '広島大学': '国公立', '熊本大学': '国公立', '新潟大学': '国公立', '埼玉大学': '国公立', '信州大学': '国公立', '静岡大学': '国公立', '東京学芸大学': '国公立', '奈良女子大学': '国公立', '東京都立大学': '国公立', '横浜市立大学': '国公立', '大阪公立大学': '国公立', '名古屋市立大学': '国公立', '京都府立大学': '国公立', '北九州市立大学': '国公立'
};

/** 同じ大学の問題集がすでにあればそのグループ、なければ UNI_GROUP、どちらもなければ「その他」 */
function groupForUni_(uni) {
  var bv = sheet_(SHEET.BOOKS).getDataRange().getValues();
  var bc = colIndex_(bv[0]);
  for (var i = 1; i < bv.length; i++) {
    var g = String(bv[i][bc['グループ']] || '');
    if (String(bv[i][bc['大学']] || '').trim() === uni && g && g !== 'その他' && g !== '削除') return g;
  }
  return UNI_GROUP[uni] || 'その他';
}

/** 「その他」になっている問題集のうち、UNI_GROUP にある大学のものを正しいグループに移す（何度実行しても壊れない） */
function regroupBooks_() {
  var bs = sheet_(SHEET.BOOKS);
  var bv = bs.getDataRange().getValues();
  if (bv.length < 2) return;
  var bc = colIndex_(bv[0]);
  for (var i = 1; i < bv.length; i++) {
    var g = UNI_GROUP[String(bv[i][bc['大学']] || '').trim()];
    var cur = String(bv[i][bc['グループ']] || '');
    if (g && (cur === '' || cur === 'その他')) bs.getRange(i + 1, bc['グループ'] + 1).setValue(g);
    // 大学よみ・検索キーワードが空なら UNI_YOMI で埋める（自動で作った問題集でも検索で見つかるように。2026/12/25）
    var y = UNI_YOMI[String(bv[i][bc['大学']] || '').trim()];
    if (y && String(bv[i][bc['問題集名']] || '').trim()) {
      if (!String(bv[i][bc['大学よみ']] || '').trim()) bs.getRange(i + 1, bc['大学よみ'] + 1).setValue(y[0]);
      if (!String(bv[i][bc['検索キーワード']] || '').trim()) bs.getRange(i + 1, bc['検索キーワード'] + 1).setValue(y[1]);
    }
  }
}

function addBookRow_(uni, name) {
  var group = groupForUni_(uni);
  var row = HEAD.BOOKS.map(function (h) {
    if (h === '大学') return uni;
    if (h === '問題集名') return name;
    if (h === 'グループ') return group;
    if (h === '公開' || h === 'サンプル') return false;
    return '';
  });
  appendSafe_(sheet_(SHEET.BOOKS), row);
}

/** 問題集のIDが空なら自動で振る（b0001, b0002, …）。一度振ったIDは変えない */
function fillBookIds_() {
  var sh = sheet_(SHEET.BOOKS);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return;
  var col = colIndex_(values[0]);
  var max = 0;
  values.slice(1).forEach(function (r) {
    var m = String(r[col['ID']] || '').match(/^b(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  });
  for (var i = 1; i < values.length; i++) {
    if (values[i][col['ID']] || !String(values[i][col['問題集名']] || '').trim()) continue;
    max++;
    sh.getRange(i + 1, col['ID'] + 1).setValue('b' + ('000' + max).slice(-4));
  }
}

/** 「大学」シートに、問題集シートにある大学をすべて並べる（足りない行だけ足す。画像・ひとことは触らない） */
function fillUniRows_() {
  var ss = SpreadsheetApp.getActive();
  var us = ss.getSheetByName(SHEET.UNIS);
  if (!us) return;
  var have = {};
  if (us.getLastRow() > 1) us.getRange(2, 1, us.getLastRow() - 1, 1).getValues().forEach(function (r) { have[String(r[0]).trim()] = true; });
  var bv = sheet_(SHEET.BOOKS).getDataRange().getValues();
  var bc = colIndex_(bv[0]);
  for (var i = 1; i < bv.length; i++) {
    var u = String(bv[i][bc['大学']] || '').trim();
    if (!u || have[u]) continue;
    have[u] = true;
    appendSafe_(us, HEAD.UNIS.map(function (h) { return h === '大学' ? u : ''; }));
  }
}

/** 返り値: {大学名: {row, fid}}（「大学」シートの画像欄の今の値） */
function uniImageMap_() {
  var us = SpreadsheetApp.getActive().getSheetByName(SHEET.UNIS);
  var m = {};
  if (!us || us.getLastRow() < 2) return m;
  var v = us.getDataRange().getValues();
  var c = colIndex_(v[0]);
  for (var i = 1; i < v.length; i++) {
    var u = String(v[i][c['大学']] || '').trim();
    if (u) m[u] = { row: i + 1, fid: fileIdOf_(v[i][c['画像']]) };
  }
  return m;
}

/**
 * 大学のフォルダ（直下）に置いた画像を、その大学の画像として登録する。
 * 画像が複数あれば一番新しいもの。登録済みの画像と同じなら何もしない。返り値: 登録したら true
 */
function importUniImage_(uniFolder, map) {
  var latest = null;
  var files = uniFolder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (!/^image\//.test(f.getMimeType()) || f.isTrashed()) continue;
    if (!latest || latest.getLastUpdated() < f.getLastUpdated()) latest = f;
  }
  if (!latest) return false;
  var uni = uniFolder.getName();
  var cur = map[uni];
  if (cur && cur.fid === latest.getId()) return false;
  share_(latest);
  var us = sheet_(SHEET.UNIS);
  var col = colIndex_(HEAD.UNIS);
  var url = 'https://drive.google.com/file/d/' + latest.getId() + '/view';
  if (cur) us.getRange(cur.row, col['画像'] + 1).setValue(url);
  else {
    appendSafe_(us, HEAD.UNIS.map(function (h) { return h === '大学' ? uni : h === '画像' ? url : ''; }));
    map[uni] = { row: us.getLastRow(), fid: latest.getId() };
  }
  if (cur) cur.fid = latest.getId();
  return true;
}

/**
 * ドライブ上のファイル名は「問題集名_タイトル.pdf」に統一する（例：明治 商学部_大問1 長文読解.pdf）。
 * 生徒がダウンロードしたときに、どの大学の何の教材かが分かるようにするため。
 */
function fileNameFor_(book, title) {
  return (String(book).trim() + '_' + String(title).trim()).replace(/\//g, '／').replace(/[\\:*?"<>|]/g, '・') + '.pdf';
}

function splitList_(v) {
  return String(v || '').split(/[,、，\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
}

function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function catalogVer_() {
  return PropertiesService.getScriptProperties().getProperty('catalogVer') || bumpCatalogVer_();
}
function bumpCatalogVer_() {
  var v = String(Date.now());
  PropertiesService.getScriptProperties().setProperty('catalogVer', v);
  CacheService.getScriptCache().remove('cfg');
  return v;
}
function userVer_() {
  return PropertiesService.getScriptProperties().getProperty('userVer') || '0';
}
function bumpUserVer_() {
  PropertiesService.getScriptProperties().setProperty('userVer', String(Date.now()));
}

/** CacheService は1件100KBまでなので分割して入れる */
function putChunked_(cache, key, str, ttl) {
  var size = 90000, n = Math.ceil(str.length / size), obj = {};
  for (var i = 0; i < n; i++) obj[key + ':' + i] = str.substr(i * size, size);
  obj[key] = String(n);
  cache.putAll(obj, ttl);
}
function getChunked_(cache, key) {
  var n = Number(cache.get(key));
  if (!n) return null;
  var keys = [];
  for (var i = 0; i < n; i++) keys.push(key + ':' + i);
  var parts = cache.getAll(keys);
  var out = '';
  for (var j = 0; j < n; j++) {
    if (parts[key + ':' + j] == null) return null;
    out += parts[key + ':' + j];
  }
  return out;
}

/* ======================================================================
 * 入試要項の控え（「入試の基本情報」タブ。手順は tettei-kaisetsu/tools/briefs/YOUKOU_BRIEF.md・YOUKOU_CHROME.md）
 *   選んだ行（同じ大学・同じ年度）の要項PDFを、URL から Drive「06_入試要項…」に保存し、L列（控え）にリンクを入れる。
 *   ・ファイル名は「要項_<大学>_<年度>_<種類>.pdf」。同じ名前がもうあれば、新しく作らずにそれを使う
 *   ・リンク共有はしない（フォルダの共有のまま）。ファイルを消さない・上書きしない
 *   ・L列に別のリンクがもう入っている行は書きかえない（結果に出す）
 *   ・PDF でない（中身の先頭が %PDF でない）・取れない・50MB を超える時は何も保存しない
 * ==================================================================== */

var YOUKOU = {
  SHEET: '入試の基本情報',
  FOLDER_PREFIX: '06_入試要項',
  FIRST_ROW: 5,
  COL_L: 12,
  MAX_BYTES: 50 * 1024 * 1024   // Apps Script で取って保存できる上限（UrlFetchApp・DriveApp.createFile とも 50MB）
};

/** 保存するファイルの名前。中身がおかしい時は null */
function youkouFileName_(uni, year, kind) {
  uni = String(uni || '').trim();
  year = String(year || '').trim();
  kind = String(kind || '').trim() || '一般選抜';
  if (!uni || !/^20\d\d$/.test(year)) return null;
  if (/[\/\\]/.test(uni + kind)) return null;
  return '要項_' + uni + '_' + year + '_' + kind + '.pdf';
}

/**
 * 選んだ行（A〜C列の値）が、1つの大学・1つの年度だけか。
 * 戻り値：{ uni, year } または { error: '人に見せる文' }
 */
function youkouCheckRows_(rows) {
  if (!rows || !rows.length) return { error: '行が選ばれていません。' };
  var uni = String(rows[0][0] || '').trim(), year = String(rows[0][2] || '').trim();
  for (var i = 0; i < rows.length; i++) {
    var u = String(rows[i][0] || '').trim(), y = String(rows[i][2] || '').trim();
    if (!u || !y) return { error: '大学（A列）か年度（C列）が空の行が入っています。' };
    if (u !== uni) return { error: '選んだ行に、ちがう大学が入っています（' + uni + '／' + u + '）。1つの大学の行だけを選んでください。' };
    if (y !== year) return { error: '選んだ行に、ちがう年度が入っています（' + year + '／' + y + '）。1つの年度の行だけを選んでください。' };
  }
  if (!/^20\d\d$/.test(year)) return { error: '年度（C列）が「2027」のような4けたの数字ではありません：' + year };
  return { uni: uni, year: year };
}

/**
 * 貼られた URL を、取りに行ける形にする。
 *   ・web.archive.org の記録は、そのままだと帯のついたページ（HTML）が返るので、時刻の後ろに id_ を入れて元のファイルを取る
 *   ・日本語などがそのまま入っていたら、その部分だけ %XX にする（すでに %XX の所はそのまま）
 */
function youkouFetchUrl_(url) {
  url = String(url || '').trim();
  url = url.replace(/^(https?:\/\/web\.archive\.org\/web\/\d+)(?:[a-z]{2}_)?\//, '$1id_/');
  return url.replace(/[^\x00-\x7F]+/g, function (m) { return encodeURIComponent(m); });
}

/** 選んだ所が1か所（つながった行）か。離れた所を選んでいたら false */
function youkouOneBlock_(rangeCount) {
  return rangeCount === 1;
}

/** 取ってきた中身が PDF か（先頭が %PDF） */
function youkouIsPdf_(bytes) {
  return !!bytes && bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

function youkouFolder_() {
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty('youkouFolderId');
  if (saved) {
    try {
      var f0 = DriveApp.getFolderById(saved);
      if (!f0.isTrashed() && f0.getName().indexOf(YOUKOU.FOLDER_PREFIX) === 0) return f0;
    } catch (err) { /* 探し直す */ }
  }
  var it = DriveApp.searchFolders("title contains '" + YOUKOU.FOLDER_PREFIX + "' and trashed = false");
  var found = [];
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(YOUKOU.FOLDER_PREFIX) === 0) found.push(f);
  }
  if (found.length !== 1) {
    var e = new Error('「' + YOUKOU.FOLDER_PREFIX + '」で始まるフォルダが、このアカウントから ' + found.length + ' 個見えます（1個のはず）。共有の設定かフォルダの名前を塾長に確かめてもらってください。何も保存していません。');
    e.youkouFolder = true;
    throw e;
  }
  props.setProperty('youkouFolderId', found[0].getId());
  return found[0];
}

function youkouViewUrl_(file) {
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}

function menuSaveYoukou() {
  var ui = SpreadsheetApp.getUi();
  var sh = SpreadsheetApp.getActiveSheet();
  if (sh.getName() !== YOUKOU.SHEET) {
    ui.alert('「' + YOUKOU.SHEET + '」タブで、控えを入れたい行（同じ大学・同じ年度）を選んでから押してください。');
    return;
  }
  var list = sh.getActiveRangeList();
  if (!youkouOneBlock_(list ? list.getRanges().length : 1)) {
    ui.alert('離れた所を2か所以上選んでいます。同じ要項を使う行が離れている時は、1行ずつ選んで、このメニューを1回ずつ押してください（2回目からは同じ名前のファイルが使われます）。');
    return;
  }
  var range = sh.getActiveRange();
  var top = range.getRow(), n = range.getNumRows();
  if (top < YOUKOU.FIRST_ROW) { ui.alert(YOUKOU.FIRST_ROW + '行目より下の行を選んでください（1〜4行目は見出しと自動の欄です）。'); return; }
  var rows = sh.getRange(top, 1, n, 3).getValues();
  var chk = youkouCheckRows_(rows);
  if (chk.error) { ui.alert(chk.error); return; }

  var a = ui.prompt('要項のPDFのURL（' + chk.uni + '・' + chk.year + '年度）',
    '大学の公式サイト（または web.archive.org）の、PDF そのもののアドレスを貼ってください。', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var url = String(a.getResponseText() || '').trim();
  if (!/^https?:\/\/\S+$/.test(url)) { ui.alert('URL の形ではありません：' + url); return; }
  var fetchUrl = youkouFetchUrl_(url);

  var b = ui.prompt('要項の種類', '空のままなら「一般選抜」。ほかの時だけ書く（例：一般選抜_前期日程）。', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  var name = youkouFileName_(chk.uni, chk.year, b.getResponseText());
  if (!name) { ui.alert('ファイル名を作れませんでした（種類に / などが入っていないか見てください）。'); return; }

  var folder, file, note;
  try {
    folder = youkouFolder_();
    var same = folder.getFilesByName(name);
    while (same.hasNext()) {
      var c = same.next();
      if (!c.isTrashed()) { file = c; break; }
    }
    if (file) {
      note = '同じ名前のファイルがもうあったので、新しく保存せずにそれを使いました（今回の URL は取っていません）。\nリンクを開いて、表紙の大学名・年度がこの行と同じか確かめてください。';
    } else {
      var r = UrlFetchApp.fetch(fetchUrl, { muteHttpExceptions: true, followRedirects: true });
      var code = r.getResponseCode();
      if (code !== 200) { ui.alert('PDF を取れませんでした（応答 ' + code + '）。何も保存していません。\n人が保存する一覧に入れてください。'); return; }
      var blob = r.getBlob();
      var bytes = blob.getBytes();
      if (!youkouIsPdf_(bytes)) { ui.alert('取ってきた中身が PDF ではありませんでした（ページや別のファイルの URL かもしれません）。何も保存していません。'); return; }
      if (bytes.length > YOUKOU.MAX_BYTES) { ui.alert('PDF が大きすぎます（' + Math.round(bytes.length / 1048576) + 'MB。メニューで保存できるのは 50MB まで）。何も保存していません。\n人が保存する一覧に入れてください。'); return; }
      file = folder.createFile(blob.setName(name).setContentType('application/pdf'));
      note = '保存しました（' + (Math.round(bytes.length / 104857.6) / 10) + 'MB）。';
    }
  } catch (err) {
    if (err && err.youkouFolder) { ui.alert(err.message); return; }
    ui.alert('保存できませんでした：' + (err && err.message || err) + '\n何も書いていません。人が保存する一覧に入れてください。');
    return;
  }

  var link = youkouViewUrl_(file);
  var cells = sh.getRange(top, YOUKOU.COL_L, n, 1);
  var now = cells.getValues();
  var wrote = [], kept = [];
  for (var i = 0; i < n; i++) {
    var cur = String(now[i][0] || '').trim();
    if (!cur) { now[i][0] = link; wrote.push(top + i); }
    else if (cur !== link) kept.push(top + i);
  }
  cells.setValues(now);
  ui.alert(note + '\nファイル名：' + name + '\nリンク：' + link +
    '\nL列に入れた行：' + (wrote.length ? wrote.join('・') : 'なし') +
    (kept.length ? '\nL列に別のリンクがもう入っていたので触らなかった行：' + kept.join('・') : ''));
}
