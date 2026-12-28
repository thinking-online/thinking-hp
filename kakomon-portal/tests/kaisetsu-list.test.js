// 公開一覧（action=kaisetsu）の中身：読める記事（items）と公開予定（plan）の分け方、出してはいけない物が出ないこと。
// 実行：node kakomon-portal/tests/kaisetsu-list.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../gas/Code.gs"), "utf8"), ctx);
const head = ["大学", "学部・日程", "年度", "科目", "問題PDF（リンク）", "解答PDF", "参考解答", "状態", "依頼", "担当", "完成PDF", "完成日", "note URL", "noteタイトル"];
const row = (y, st, url) => ["◯◯大学", "法学部", y, "英語", "https://drive.google.com/file/d/SECRET/view", "", "", st, "", "", "https://drive.google.com/SECRET", "", url || "", url ? "【◯◯大学 法学部 英語 " + y + "】過去問 全30問" : ""];
const res = JSON.parse(JSON.stringify(ctx.buildKaisetsu_([head,
  row("2026", "5_販売中", "https://note.com/king_of_juken/n/nabc"), row("2025", "4_完成"), row("2024", "3_確認待ち"), row("2023", "1_依頼（PDFあり）"),
  row("2022", "未着"), row("2021", "保留"), row("2020", "試験なし"), row("2019", "4_完成", "準備中のメモ")])));
assert.deepStrictEqual(res.items.map(x => x.y), [2026]);
assert.deepStrictEqual(res.plan, [2025, 2024, 2023].map(y => ({ u: "◯◯大学", f: "法学部", y, k: "英語" })));
assert.ok(!JSON.stringify(res).includes("SECRET"));
// 一部の大問だけを扱う本は、範囲（sc）が出る（題は「過去問の解答・解説 大問II・III 全9問」の形）
const r2 = row("2026", "5_販売中", "https://note.com/king_of_juken/n/nabd"); r2[13] = "【◯◯大学 法学部 英語 2026】過去問の解答・解説 大問II・III 全9問【受験の王様・THINKING】";
assert.strictEqual(ctx.buildKaisetsu_([head, r2]).items[0].sc, "大問II・III");
// --- リクエスト ---
const kr = (b) => JSON.parse(JSON.stringify(ctx.kreqRows_(b, "1024", "t")));
assert.deepStrictEqual(kr({ u: "早稲田大学", f: "商学部", y: [2026, 2024, 2024, 1999], g: "高3" }).map(r => r["年度（空＝どの年度でも）"]), [2026, 2024]);
assert.strictEqual(kr({ u: "早稲田大学", f: "商学部", y: [], g: "高3" })[0]["年度（空＝どの年度でも）"], "");
assert.strictEqual(kr({ u: "早稲田大学", f: "=IMPORTXML(1)", y: [], g: "高3", m: "+1\n2" })[0]["学部・日程"], "'=IMPORTXML(1)");
assert.strictEqual(kr({ u: "", f: "商学部", y: [], g: "高3" }), null);
assert.strictEqual(kr({ u: "早稲田大学", f: "商学部", y: [], g: "x" }), null);
// LINEの名前：年度ごとの行ぜんぶに入る・空でも送れる・式にしない
assert.deepStrictEqual(kr({ u: "早稲田大学", f: "商学部", y: [2026, 2025], g: "高3", l: " たろう " }).map(r => r["LINEの名前"]), ["たろう", "たろう"]);
assert.strictEqual(kr({ u: "早稲田大学", f: "商学部", y: [], g: "高3" })[0]["LINEの名前"], "");
assert.strictEqual(kr({ u: "早稲田大学", f: "商学部", y: [], g: "高3", l: "@taro" })[0]["LINEの名前"], "'@taro");
assert.ok(!("徹底解説の状態（自動）" in kr({ u: "早稲田大学", f: "商学部", y: [], g: "高3" })[0]));
console.log("kaisetsu-list: ok");
