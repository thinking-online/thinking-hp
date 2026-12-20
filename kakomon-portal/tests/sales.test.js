// 売上の取り込み（kakomon-portal/sales-gas/Sales.gs）のうち、シートにも Gmail にも触らない部分を確かめる。
// 実行：node kakomon-portal/tests/sales.test.js
// 例文の名前・注文IDは作り物。
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../sales-gas/Sales.gs"), "utf8"), ctx);
const { salesParse_, salesMatch_, salesPayloadText_, salesRowFor_, salesRoomNeed_, salesUnseen_, salesParseOther_, salesMagazineParts_, salesSlackPayload_, salesMonthTable_, salesBuyer_, salesCut_, salesWebhook_, SALES } = ctx;
const plain = (x) => JSON.parse(JSON.stringify(x));

const TITLE = "【明治大学 経営学部 英語 2023】過去問 全50問の解答・解説と傾向【受験の王様・THINKING】";
const NAME = "見本花子";
const ID = "0123456789abcdef0123456789abcdef";
const body = (o = {}) => [
  `${o.name ?? NAME}さんが「${o.title ?? TITLE}」を購入しました！`,
  "",
  "購入された記事",
  `${o.title ?? TITLE}`,
  "受験の王様",
  "",
  "注文ID",
  o.id ?? ID,
  "注文日時",
  o.at ?? "2026年12月11日 17時02分",
  "金額",
  o.amount ?? "780円",
  "",
  "※このメールは送信専用です",
].join("\n");

// --- 正しい形 ---
const p = plain(salesParse_(body()));
assert.deepStrictEqual(p, { title: TITLE, orderId: ID, at: "2026-12-11 17:02", y: 2026, m: 12, d: 11, hh: 17, mm: 2, amount: 780 });
// 名前はどこにも入らない
assert.ok(!JSON.stringify(p).includes(NAME));
assert.ok(!JSON.stringify(p).includes("見本"));

// 金額のカンマ・CRLF・全角の空白
const p2 = salesParse_(body({ amount: "1,280円", at: "2027年1月5日 9時07分" }).replace(/\n/g, "\r\n"));
assert.strictEqual(p2.amount, 1280);
assert.strictEqual(p2.at, "2027-01-05 09:07");

// 題に 」 が入っていても最後まで取る
const odd = "【早稲田大学 商学部 英語 2026】「読む」過去問 全40問";
assert.strictEqual(salesParse_(body({ title: odd })).title, odd);

// 頭の行がない時は「購入された記事」の次の行（URL は外す）
const noHead = body().split("\n").slice(1).join("\n").replace(`${TITLE}\n受験の王様`, `${TITLE} <https://example.invalid/n/abc>\n受験の王様`);
assert.strictEqual(salesParse_(noHead).title, TITLE);

// 見出しと同じ行に値がある形
assert.strictEqual(salesParse_(body().replace("注文ID\n" + ID, "注文ID：" + ID)).orderId, ID);

// HTML のメール
const html = `<html><body><p>${NAME}さんが「${TITLE}」を購入しました！</p><div>購入された記事</div><div><a href="https://example.invalid">${TITLE}</a></div><div>受験の王様</div>`
  + `<table><tr><td>注文ID</td></tr><tr><td>${ID}</td></tr><tr><td>注文日時</td></tr><tr><td>2026年12月11日 17時02分</td></tr><tr><td>金額</td></tr><tr><td>780円</td></tr></table></body></html>`;
const ph = plain(salesParse_(html));
assert.strictEqual(ph.title, TITLE);
assert.strictEqual(ph.orderId, ID);
assert.strictEqual(ph.amount, 780);
assert.ok(!JSON.stringify(ph).includes(NAME));

// --- 形が違う時は null ---
assert.strictEqual(salesParse_(""), null);
assert.strictEqual(salesParse_("ただのお知らせです"), null);
assert.strictEqual(salesParse_(body({ id: "1234" })), null);                       // 注文IDが32桁でない
assert.strictEqual(salesParse_(body({ at: "2026/12/11 17:02" })), null);          // 日時の形が違う
assert.strictEqual(salesParse_(body({ amount: "無料" })), null);                   // 金額がない
assert.strictEqual(salesParse_(body({ at: "2026年13月11日 17時02分" })), null);    // ありえない日時
assert.strictEqual(salesParse_(body().replace(/注文ID\n.*\n/, "")), null);         // 注文IDの欄がない

// --- 徹底解説タブにつなぐ ---
const rows = [
  ["明治大学", "経営学部", "2023", "英語"],
  ["明治大学", "経営学部", "2024", "英語"],
  ["明治大学", "政治経済学部", "2023", "英語"],
  ["明治大学", "文学部", "2023", "英語"],
  ["早稲田大学", "政治経済学部", "2025", "総合問題"],
  ["早稲田大学", "文化構想学部", "2025", "英語"],
  ["早稲田大学", "文学部", "2025", "英語"],
  ["慶應義塾大学", "経済学部", 2024, "英語"],
];
assert.deepStrictEqual(plain(salesMatch_(TITLE, rows)), { u: "明治大学", f: "経営学部", y: 2023, k: "英語" });
// 題の後ろが変わっても【…】でつなぐ
assert.deepStrictEqual(plain(salesMatch_("【明治大学 経営学部 英語 2023】新しい題", rows)), { u: "明治大学", f: "経営学部", y: 2023, k: "英語" });
// 「経済学部」より「政治経済学部」
assert.strictEqual(salesMatch_("【明治大学 政治経済学部 英語 2023】x", rows).f, "政治経済学部");
// 「文学部」と「文化構想学部」を取り違えない
assert.strictEqual(salesMatch_("【早稲田大学 文化構想学部 英語 2025】x", rows).f, "文化構想学部");
assert.strictEqual(salesMatch_("【早稲田大学 文学部 英語 2025】x", rows).f, "文学部");
// 科目が英語以外・年度が数のセル・全角の数字
assert.strictEqual(salesMatch_("【早稲田大学 政治経済学部 総合問題 2025】x", rows).k, "総合問題");
assert.strictEqual(salesMatch_("【慶應義塾大学 経済学部 英語 ２０２４】x", rows).y, 2024);
// つながらない物
assert.strictEqual(salesMatch_("【明治大学 経営学部 英語 2019】x", rows), null);   // 年度がない
assert.strictEqual(salesMatch_("英単語のまとめ", rows), null);                     // 【】がない
assert.strictEqual(salesMatch_("【受験の王様】勉強法", rows), null);
assert.strictEqual(salesMatch_(TITLE, []), null);

// --- 1行の中身 ---
const r1 = plain(salesRowFor_(body(), rows));
assert.strictEqual(r1.kind, SALES.SERIES);
assert.strictEqual(r1.u, "明治大学");
const r2 = plain(salesRowFor_(body({ title: "【受験の王様】勉強の進め方" }), rows));
assert.strictEqual(r2.kind, SALES.OUTSIDE);
assert.strictEqual(r2.u, "");
assert.strictEqual(salesRowFor_("形が違う", rows), null);

// --- Gmail API の payload から本文 ---
const b64 = (s) => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
const dec = (d) => Buffer.from(String(d).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const payload = { mimeType: "multipart/alternative", parts: [
  { mimeType: "text/html", body: { data: b64(html) } },
  { mimeType: "text/plain; charset=UTF-8", body: { data: b64(body()) } },
] };
assert.strictEqual(salesPayloadText_(payload, dec), body());
const onlyHtml = { mimeType: "multipart/mixed", parts: [{ mimeType: "multipart/alternative", parts: [{ mimeType: "text/html", body: { data: b64(html) } }] }] };
assert.strictEqual(salesParse_(salesPayloadText_(onlyHtml, dec)).orderId, ID);
assert.strictEqual(salesPayloadText_({ mimeType: "text/plain", body: {} }, dec), "");

// 検索は差出人のドメインと本文で絞り、件名に頼らない
assert.ok(/from:\(note\.jp OR note\.com\)/.test(SALES.QUERY));
assert.ok(SALES.QUERY.includes("を購入しました") && SALES.QUERY.includes("注文ID"));
assert.ok(!/subject:/i.test(SALES.QUERY));
// 見出しに買った人の名前の列はない
assert.ok(!SALES.HEAD.some((h) => /名前|氏名|購入者/.test(h)));

// 行の空き：下に50行以上あれば足さない。少なければ100行（足りない分が多ければその分）足す
assert.strictEqual(salesRoomNeed_(210, 160, 50, 100), 0);
assert.strictEqual(salesRoomNeed_(210, 161, 50, 100), 100);
assert.strictEqual(salesRoomNeed_(210, 210, 50, 100), 100);
assert.strictEqual(salesRoomNeed_(210, 400, 50, 100), 240);

// まだ見ていないメールだけ開く（5分ごとの取り込みで、同じメールを毎回開かない）
assert.deepStrictEqual(plain(salesUnseen_([{ id: "a" }, { id: "b" }, { id: "c" }], ["a", "c"])), [{ id: "b" }]);
assert.deepStrictEqual(plain(salesUnseen_([{ id: "a" }], [])), [{ id: "a" }]);
assert.deepStrictEqual(plain(salesUnseen_([], ["a"])), []);
assert.deepStrictEqual(plain(salesUnseen_(null, null)), []);
assert.strictEqual(SALES.EVERY_MIN, 5);   // Apps Script の分ごとのトリガーは 1・5・10・15・30 だけ
assert.ok([1, 5, 10, 15, 30].indexOf(SALES.EVERY_MIN) >= 0);

// --- マガジン（2026-12-20）：件名「…マガジンが購入されました！」、本文「◯◯さんが購入しました。」。注文ID・金額・日時はメールにない ---
const MAG = "【明治 商学部 英語｜2022-2026】過去問解説5年分";
const magBody = `${NAME}さんが購入しました。\n\n${NAME}\n\n${MAG}\nてった｜難関私立文系の勝ち方\n\n配信停止\n`;
const ms = Date.UTC(2026, 11, 19, 11, 21);   // 日本の 2026/12/19 20:21
const price = (n) => (n === MAG ? 3480 : null);
const mg = plain(salesParseOther_(`${MAG}マガジンが購入されました！`, magBody, ms, "18F2AbC", price));
assert.deepStrictEqual(mg, { title: MAG, orderId: "mail-18f2abc", at: "2026-12-19 20:21", y: 2026, m: 12, d: 19, hh: 20, mm: 21, amount: 3480, kind: "マガジン" });
assert.ok(!JSON.stringify(mg).includes(NAME));
// 値段が見つからない時は金額を空にして、行は作る
assert.strictEqual(salesParseOther_(`${MAG}マガジンが購入されました！`, magBody, ms, "x", () => null).amount, "");
// マガジンでない「…が購入されました」は「そのほかの課金」
assert.strictEqual(salesParseOther_("見本のメンバーシップが購入されました！", magBody, ms, "x", null).kind, "そのほかの課金");
// マガジン専用の件名は、noteの差出人を確認したうえで本文の形式に依存せず読む。
assert.strictEqual(salesParseOther_(`${MAG}マガジンが購入されました！`, "", ms, "x", price).amount, 3480);
assert.strictEqual(salesParseOther_(`${MAG} マガジン が購入 されました！`, "見本さんが\n購入しました", ms, "x", price).kind, "マガジン");
assert.strictEqual(salesParseOther_(`${MAG}マガジンが購入されました！`, "", ms, "x", () => 0).amount, "");
assert.strictEqual(salesParseOther_("別の課金が購入されました！", "ただのお知らせ", ms, "x", price), null);
assert.strictEqual(ctx.salesFromNote_("note <notice@note.com>"), true);
assert.strictEqual(ctx.salesFromNote_("note <notice@sub.note.jp>"), true);
assert.strictEqual(ctx.salesFromNote_("note.com <notice@evil.example>"), false);
assert.strictEqual(ctx.salesFromNote_("notice@note.com.evil.example"), false);
assert.strictEqual(salesParseOther_("記事にスキがつきました", magBody, ms, "x", price), null);
assert.strictEqual(salesParseOther_(`${MAG}マガジンが購入されました！`, magBody, ms, "", price), null);
// 記事のメールは今までどおり記事として読む（件名を渡しても変わらない）
const ar = plain(salesRowFor_(body(), [["明治大学", "経営学部", "2023", "英語"]], { subject: `${TITLE}が購入されました！`, ms, id: "y", priceOf: price }));
assert.strictEqual(ar.kind, "徹底解説");
assert.strictEqual(ar.p.orderId, ID);
// マガジンの行は 区分＝マガジン、大学・学部・科目を題から
const mr = plain(salesRowFor_(magBody, [], { subject: `${MAG}マガジンが購入されました！`, ms, id: "z", priceOf: price }));
assert.deepStrictEqual([mr.kind, mr.u, mr.f, mr.k, mr.y], ["マガジン", "明治大学", "商学部", "英語", ""]);
assert.deepStrictEqual(plain(salesMagazineParts_("明治大学｜商学部・経営学部 併願対策パック")), { u: "明治大学", f: "商学部・経営学部", k: "" });
assert.deepStrictEqual(plain(salesMagazineParts_("慶應義塾大学｜SFC（総合政策・環境情報）併願対策パック")), { u: "慶應義塾大学", f: "SFC（総合政策・環境情報）", k: "" });
// 買った人の表示名は Slack だけに使う（記事の形・マガジンの形）
assert.strictEqual(salesBuyer_(body()), NAME);
assert.strictEqual(salesBuyer_(magBody), NAME);
assert.strictEqual(salesBuyer_("ただのお知らせ"), "");
// その月の累計（題ごと・金額の多い順）
const D = (d) => new Date(2026, 11, d, 10, 0);
const mrows = [[D(1), "A", "", "", "", "", "", 780], [D(2), "A", "", "", "", "", "", 780], [D(3), "B", "", "", "", "", "", 3480], [new Date(2026, 10, 30), "C", "", "", "", "", "", 999], [D(4), "D", "", "", "", "", "", ""]];
const mt = plain(salesMonthTable_(mrows, 2026, 12));
assert.deepStrictEqual([mt.count, mt.total, mt.avg], [4, 5040, 1680]);
assert.strictEqual(mt.unknown, 1);
assert.ok(mt.lines.some(l => l.includes("金額不明") && l.endsWith("D")));
assert.ok(mt.lines[0].includes("3,480円") && mt.lines[0].includes("1件") && mt.lines[0].endsWith("B"));
assert.ok(mt.lines[1].includes("1,560円") && mt.lines[1].includes("2件"));
assert.ok(salesCut_("あ".repeat(40), 44).endsWith("…"));
// 記事の知らせ：これまでと同じ形（題・金額・名前・日時・累計）
const ap = plain(salesSlackPayload_(ar, "あ", mt));
const aj = JSON.stringify(ap);
assert.ok(aj.includes("noteの記事が売れました") && aj.includes("あ さん") && aj.includes("12月の累計") && aj.includes("4件 / 5,040円"));
// マガジンの知らせ：大きい見出し（header）に金額
const mp = plain(salesSlackPayload_(mr, NAME, mt));
assert.strictEqual(mp.blocks[0].type, "header");
assert.ok(mp.blocks[0].text.text.includes("マガジンが売れました") && mp.blocks[0].text.text.includes("3,480円"));
assert.ok(JSON.stringify(mp).includes("12/19 20:21"));
assert.ok(JSON.stringify(mp).includes("公開価格（推定）"));
assert.ok(JSON.stringify(ap).includes("金額不明 1件は累計金額から除外"));
const magMonth = plain(salesMonthTable_([[D(1), MAG, "マガジン", "", "", "", "", 3480]], 2026, 12));
assert.strictEqual(magMonth.estimated, 1);
assert.strictEqual(magMonth.total, 3480);
// noteの公開APIの複数ページ、価格正規化、欠損価格の補完を合成データで検証
let requests = 0;
ctx.UrlFetchApp = { fetch(url) {
  requests++;
  assert.ok(url.startsWith("https://note.com/api/v2/creators/king_of_juken/contents?kind=magazine&page="));
  const items = requests === 1 ? [{name:"別商品", price:5480}] : [{name:MAG, price:"3,480"}, {name:"価格不明",price:0}];
  return {getResponseCode:()=>200, getContentText:()=>JSON.stringify({data:{contents:items,isLastPage:requests===2}})};
}};
assert.strictEqual(ctx.salesPriceOf_(MAG), 3480);
assert.strictEqual(ctx.salesPriceOf_("価格不明"), null);
assert.strictEqual(requests, 2);
ctx.console = {log:()=>{},error:()=>{}};
const changes = [];
const fakeSheet = {getLastRow:()=>4, getRange(row,col,n,width) {
  if (row===2 && col===2 && n===3 && width===7) return {getValues:()=>[[MAG,"マガジン","","","","",""],[MAG,"マガジン","","","","",2980],[MAG,"徹底解説","","","","",""]]};
  return {setValue:value=>changes.push([row,col,value])};
}};
ctx.salesRepairMagazinePrices_(fakeSheet);
assert.deepStrictEqual(changes,[[2,8,3480]]);
// 直近のマガジンだけ再取り込み。既処理の印は触れない。
ctx.PropertiesService={getScriptProperties:()=>({getProperty:()=>null})};
ctx.Gmail={Users:{Messages:{list:(_who,opts)=>{assert.ok(opts.q.includes("subject:マガジン"));return {messages:[{id:"only-mag"}]}}}}};
let recoveryRan=false;
ctx.salesRun_=fn=>fn({});
ctx.salesTake_=(c,m)=>{assert.ok(c.notify&&c.magazinesOnly);assert.strictEqual(m[0].id,"only-mag");recoveryRan=true;return 1};
ctx.salesRecoverRecentMagazines();
assert.ok(recoveryRan);
// Gmail APIの一時失敗時にカーソルを進めず、書き込み成功後のみ次ページへ。
const state = {SALES_BACKFILL_STATE:"running", SALES_BACKFILL_TOKEN:"same"};
ctx.PropertiesService = {getScriptProperties:()=>({getProperty:k=>state[k]||null,setProperty:(k,v)=>state[k]=v,deleteProperty:k=>delete state[k]})};
ctx.salesClearContinue_=()=>{};
const delays=[];
ctx.salesScheduleBackfill_=ms=>delays.push(ms);
ctx.console={log:()=>{},warn:()=>{},error:()=>{}};
ctx.salesRun_=()=>{throw new Error("quota")};
ctx.salesBackfill();
assert.strictEqual(state.SALES_BACKFILL_TOKEN,"same");
assert.strictEqual(state.SALES_BACKFILL_FAILURES,"1");
assert.strictEqual(delays.pop(),120000);
ctx.salesRun_=fn=>{fn({});return true};
ctx.Gmail={Users:{Messages:{list:(_who,opts)=>{
  assert.strictEqual(opts.maxResults,20);assert.strictEqual(opts.pageToken,"same");
  return {messages:[],nextPageToken:"next"};
}}}};
ctx.salesTake_=()=>0;
ctx.salesBackfill();
assert.strictEqual(state.SALES_BACKFILL_TOKEN,"next");
assert.strictEqual(state.SALES_BACKFILL_FAILURES,undefined);
assert.strictEqual(delays.pop(),60000);

// 送り先：SLACK_WEBHOOK_URL を先に、なければほかの名前の Slack の URL
const H = "https://hooks.slack.com/services/T0/B0/x";
assert.strictEqual(salesWebhook_({ SLACK_WEBHOOK_URL: H + "1", OTHER: H + "2" }), H + "1");
assert.strictEqual(salesWebhook_({ SALES_SHEET_ID: "abc", NOTE_SLACK: H + "2" }), H + "2");
assert.strictEqual(salesWebhook_({ SALES_SHEET_ID: "abc" }), "");
// 取り込む条件にマガジンの形も入っている
assert.ok(SALES.QUERY.includes("さんが購入しました"));

// 正式販売履歴とメールの別IDによる重複を防ぐ。改名の照合は過去分限定。
const csv = [[new Date(2026,11,19,20,20), MAG, "マガジン", "", "", "", "", 3480, "csv1", "note販売履歴"]];
const m = {y:2026,m:12,d:19,hh:20,mm:21,title:MAG,amount:3480};
assert.ok(ctx.salesCsvMatch_(m,"マガジン",csv,false));
assert.strictEqual(ctx.salesCsvMatch_({...m,title:"無関係"}, "マガジン",csv,true),null);
assert.strictEqual(ctx.salesCsvMatch_({...m,mm:25},"マガジン",csv,true),null);
const article={...m,mm:20,title:"改名後",amount:3480};
assert.strictEqual(ctx.salesCsvMatch_(article,"徹底解説",csv,false),null);
assert.strictEqual(ctx.salesCsvMatch_(article,"徹底解説",csv,true),null);
const articleCsv=csv.map(r=>r.map((v,i)=>i===2?"徹底解説":v));
assert.ok(ctx.salesCsvMatch_(article,"徹底解説",articleCsv,true));
console.log("sales.test.js: すべて合格");

