// 徹底解説 → ポータルの自動同期（Code.gs の syncKaisetsuToPortal_）のうち、シート・ドライブに触らない部分を確かめる。
// 実行：node kakomon-portal/tests/kaisetsu-sync.test.js
// （kakomon-portal/gas/ の外に置く。gas/ の中の .js は clasp で Apps Script に送られてしまうため）
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../gas/Code.gs"), "utf8"), ctx);
const { kaisetsuPart_, kaisetsuPartKey_, kaisetsuTitleInfo_, kaisetsuFileChanged_, kaisetsuSyncPlan_, kaisetsuRowsForPortal_, KAISETSU_AUTO_MEMO } = ctx;
const plain = (x) => JSON.parse(JSON.stringify(x));

// --- 分冊の印 ---
assert.strictEqual(kaisetsuPart_("早稲田_文_2026_前半（p1-81）.pdf"), "前半（p.1–81）");
assert.strictEqual(kaisetsuPart_("x_後半(p82-162).pdf"), "後半（p.82–162）");
assert.strictEqual(kaisetsuPart_("x_その12.pdf"), "その12");
assert.strictEqual(kaisetsuPart_("x.pdf"), "");
assert.strictEqual(kaisetsuPartKey_("2025年度 英語 徹底解説 前半（p.1–81）"), "前半");
assert.strictEqual(kaisetsuPartKey_("x_その2（p10-20）.pdf"), "その2");
assert.strictEqual(kaisetsuPartKey_("2025年度 英語 徹底解説"), "");
// 3つ以上に分けた本の名前「…_1_p1-29.pdf」も「その1」として読む（年度の「_2024_」は分冊の印にしない）
assert.strictEqual(kaisetsuPart_("早稲田大学_文化構想学部_2024_英語_徹底解説_1_p1-29.pdf"), "その1（p.1–29）");
assert.strictEqual(kaisetsuPart_("早稲田大学_文化構想学部_2024_英語_徹底解説_3_p73-105.pdf"), "その3（p.73–105）");
assert.strictEqual(kaisetsuPartKey_("早稲田大学_文化構想学部_2024_英語_徹底解説_2_p30-72.pdf"), "その2");
assert.strictEqual(kaisetsuPartKey_("早稲田大学_文化構想学部_2024_英語_徹底解説.pdf"), "");
assert.strictEqual(kaisetsuPartKey_("2024年度 英語 徹底解説 その2（p.30–72）"), "その2");

// --- 自動の形のタイトル ---
assert.deepStrictEqual(plain(kaisetsuTitleInfo_("2025年度 英語 徹底解説")), { y: 2025, k: "英語", key: "" });
assert.deepStrictEqual(plain(kaisetsuTitleInfo_("2025年度 英語 徹底解説 後半（p.82–162）")), { y: 2025, k: "英語", key: "後半" });
assert.strictEqual(kaisetsuTitleInfo_("2025年度 英語 徹底解説（改訂版）"), null);
assert.strictEqual(kaisetsuTitleInfo_("2025年度 英語 解説"), null);

// --- 中身が違うか ---
assert.strictEqual(kaisetsuFileChanged_({ md5: "a" }, { md5: "a" }), false);
assert.strictEqual(kaisetsuFileChanged_({ md5: "a" }, { md5: "b" }), true);
assert.strictEqual(kaisetsuFileChanged_({ size: "10", modified: "2026-12-01T00:00:00Z" }, { size: "10", modified: "2026-12-02T00:00:00Z" }), false);
assert.strictEqual(kaisetsuFileChanged_({ size: "10", modified: "2026-12-03T00:00:00Z" }, { size: "10", modified: "2026-12-02T00:00:00Z" }), true);
assert.strictEqual(kaisetsuFileChanged_({ size: "11", modified: "2026-12-01T00:00:00Z" }, { size: "10", modified: "2026-12-02T00:00:00Z" }), true);
assert.strictEqual(kaisetsuFileChanged_({ md5: "a" }, undefined), true);

// --- 計画 ---
const src = (id, name, md5) => ({ id, name, md5, size: "1", modified: "2026-12-10T00:00:00Z" });
const row = (rowNo, title, fid, memo = "", publish = true, kind = "年度別解説") => ({ rowNo, kind, title, fid, memo, publish });
const base = { y: 2025, k: "英語", today: "2026-12-11" };

// 1) 1冊のまま・中身が違う → 同じIDで差し替え。印のない古い行には印を書く
let p = kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a.pdf", "new")], items: [row(5, "2025年度 英語 徹底解説", "F1")], inDest: { F1: { md5: "old" } } });
assert.strictEqual(p.skip, "");
assert.strictEqual(p.update.length, 1);
assert.strictEqual(p.update[0].fid, "F1");
assert.strictEqual(p.update[0].content, true);
assert.strictEqual(p.update[0].title, "2025年度 英語 徹底解説");
assert.deepStrictEqual(plain(p.mark), [{ rowNo: 5, memo: KAISETSU_AUTO_MEMO }]);
assert.strictEqual(p.add.length + p.unpublish.length, 0);

// 2) 中身も範囲も同じ → 何もしない（印はすでにある）
p = kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a.pdf", "m")], items: [row(5, "2025年度 英語 徹底解説", "F1", KAISETSU_AUTO_MEMO)], inDest: { F1: { md5: "m" } } });
assert.strictEqual(p.update.length + p.add.length + p.unpublish.length + p.mark.length, 0);

// 3) 範囲が変わった → 分冊の印で合わせ、タイトルを新しい範囲に直す（行は増やさない）
p = kaisetsuSyncPlan_({
  ...base,
  srcs: [src("S2", "x_後半（p85-170）.pdf", "b2"), src("S1", "x_前半（p1-84）.pdf", "a2")],
  items: [row(5, "2025年度 英語 徹底解説 前半（p.1–81）", "F1", KAISETSU_AUTO_MEMO), row(6, "2025年度 英語 徹底解説 後半（p.82–162）", "F2", KAISETSU_AUTO_MEMO)],
  inDest: { F1: { md5: "a1" }, F2: { md5: "b2" } }
});
assert.strictEqual(p.add.length, 0);
assert.deepStrictEqual(plain(p.update.map((u) => [u.fid, u.title, u.content])), [
  ["F1", "2025年度 英語 徹底解説 前半（p.1–84）", true],
  ["F2", "2025年度 英語 徹底解説 後半（p.85–170）", false]
]);

// 4) 1冊 → 2冊：足りない分冊を足し、余った古い行は公開を外す（消さない）
p = kaisetsuSyncPlan_({
  ...base,
  srcs: [src("S1", "x_前半（p1-81）.pdf", "a"), src("S2", "x_後半（p82-162）.pdf", "b")],
  items: [row(5, "2025年度 英語 徹底解説", "F1")],
  inDest: { F1: { md5: "z" } }
});
assert.deepStrictEqual(plain(p.add.map((a) => [a.src.id, a.title, a.i])), [["S1", "2025年度 英語 徹底解説 前半（p.1–81）", 0], ["S2", "2025年度 英語 徹底解説 後半（p.82–162）", 1]]);
assert.deepStrictEqual(plain(p.unpublish), [{ rowNo: 5, memo: KAISETSU_AUTO_MEMO + "／分冊が変わったので公開を外した（2026-12-11）" }]);
assert.strictEqual(p.update.length, 0);

// 5) 2冊 → 3冊：前半・後半 → その1〜その3。古い2行は公開を外し、3行足す。すでに外した行は二度触らない
p = kaisetsuSyncPlan_({
  ...base,
  srcs: [src("S3", "x_その3（p121-160）.pdf", "c"), src("S1", "x_その1（p1-60）.pdf", "a"), src("S2", "x_その2（p61-120）.pdf", "b")],
  items: [row(5, "2025年度 英語 徹底解説 前半（p.1–81）", "F1", KAISETSU_AUTO_MEMO), row(6, "2025年度 英語 徹底解説 後半（p.82–162）", "F2", KAISETSU_AUTO_MEMO, false)],
  inDest: { F1: {}, F2: {} }
});
assert.deepStrictEqual(plain(p.add.map((a) => a.src.id)), ["S1", "S2", "S3"]);
assert.deepStrictEqual(plain(p.unpublish.map((u) => u.rowNo)), [5]);

// 6) 手の行がある年度は何もしない：メモに別のことが書いてある／ファイルが問題集のフォルダにない／タイトルが自動の形でない
for (const items of [
  [row(5, "2025年度 英語 徹底解説", "F1", "手で入れた")],
  [row(5, "2025年度 英語 徹底解説", "FX")],
  [row(5, "2025年度 英語 徹底解説（訂正版）", "F1")],
  [row(5, "2025年度 英語 徹底解説", "F1", KAISETSU_AUTO_MEMO), row(6, "2025年度 英語 解説メモ", "F9")]
]) {
  p = kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a.pdf", "n")], items, inDest: { F1: { md5: "o" }, F9: {} } });
  assert.strictEqual(p.skip, "manual", JSON.stringify(items));
  assert.strictEqual(p.update.length + p.add.length + p.unpublish.length + p.mark.length, 0);
}

// 7) ほかの年度・ほかの区分・ほかの科目の行には触らない
p = kaisetsuSyncPlan_({
  ...base,
  srcs: [src("S1", "a.pdf", "n")],
  items: [row(5, "2024年度 英語 徹底解説", "F1"), row(6, "Vol.0 2025年度の傾向", "F2", "", true, "戦略編"), row(7, "2025年度 国語 徹底解説", "F3", KAISETSU_AUTO_MEMO)],
  inDest: { F1: {}, F2: {}, F3: {} }
});
assert.strictEqual(p.skip, "");
assert.deepStrictEqual(plain(p.add.map((a) => a.title)), ["2025年度 英語 徹底解説"]);
assert.strictEqual(p.update.length + p.unpublish.length + p.mark.length, 0);

// 8) K フォルダがおかしい時は何もしない
assert.strictEqual(kaisetsuSyncPlan_({ ...base, srcs: [], items: [], inDest: {} }).skip, "nopdf");
assert.strictEqual(kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a.pdf"), src("S2", "b_後半.pdf")], items: [], inDest: {} }).skip, "mixed");
assert.strictEqual(kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a_前半（p1-5）.pdf"), src("S2", "b_前半（p1-6）.pdf")], items: [], inDest: {} }).skip, "dupe");

// 8b) 「_1_p…」の形の3冊を、その1〜その3として順に足す
p = kaisetsuSyncPlan_({ ...base, srcs: [src("S3", "w_徹底解説_3_p73-105.pdf", "c"), src("S1", "w_徹底解説_1_p1-29.pdf", "a"), src("S2", "w_徹底解説_2_p30-72.pdf", "b")], items: [], inDest: {} });
assert.strictEqual(p.skip, "");
assert.deepStrictEqual(plain(p.add.map((a) => [a.src.id, a.title])), [["S1", "2025年度 英語 徹底解説 その1（p.1–29）"], ["S2", "2025年度 英語 徹底解説 その2（p.30–72）"], ["S3", "2025年度 英語 徹底解説 その3（p.73–105）"]]);

// 9) 新しく載せる時（その年度の行がまだない）
p = kaisetsuSyncPlan_({ ...base, srcs: [src("S1", "a.pdf", "n")], items: [], inDest: {} });
assert.deepStrictEqual(plain(p.add.map((a) => a.title)), ["2025年度 英語 徹底解説"]);

// --- 「徹底解説」タブの読み取り ---
const head = ["大学", "学部・日程", "年度", "科目", "", "", "", "状態", "", "", "完成PDF\n（フォルダ）"];
const r = (st, url) => ["早稲田大学", "文学部", "2026年度", "英語", "", "", "", st, "", "", url];
const url = "https://drive.google.com/drive/folders/" + "A".repeat(25);
assert.deepStrictEqual(plain(kaisetsuRowsForPortal_([head, r("4_完成", url), r("3_確認中", url), r("5_販売中", "")])), [
  { u: "早稲田大学", f: "文学部", y: 2026, k: "英語", folder: "A".repeat(25) }
]);

console.log("kaisetsu-sync: ok");
