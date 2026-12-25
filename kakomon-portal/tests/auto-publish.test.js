// 中身のある問題集を自動で公開にする（Code.gs の booksToPublish_）を確かめる。
// 実行：node kakomon-portal/tests/auto-publish.test.js
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../gas/Code.gs"), "utf8"), ctx);
const { booksToPublish_ } = ctx;
const B = [["ID", "問題集名", "公開", "メモ"],
  ["b1", "A 全学部", false, ""],          // 公開の教材あり → 公開にする
  ["b2", "B 前期", true, ""],             // もう公開 → 触らない
  ["b3", "C 後期", false, ""],            // 教材が無い → 触らない
  ["b4", "D 一般", false, "非公開のまま（確認中）"], // 外したまま → 触らない
  ["b5", "E 推薦", false, "メモ"],        // 教材が全部非公開 → 触らない
  ["", "", false, ""]];
const I = [["問題集名", "区分", "タイトル", "公開"],
  ["A 全学部", "大問別", "Vol.1", true], ["B 前期", "大問別", "Vol.1", true],
  ["D 一般", "大問別", "Vol.1", true], ["E 推薦", "大問別", "Vol.1", false]];
const r = JSON.parse(JSON.stringify(booksToPublish_(B, I)));
assert.deepStrictEqual(r, [{ rowNo: 2, name: "A 全学部", memo: "" }]);
console.log("OK auto-publish");
