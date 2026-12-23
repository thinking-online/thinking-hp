// 入試要項の控え（Code.gs の menuSaveYoukou）のうち、シート・ドライブに触らない部分を確かめる。
// 実行：node kakomon-portal/tests/youkou.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../gas/Code.gs"), "utf8"), ctx);
const { youkouFileName_, youkouCheckRows_, youkouIsPdf_, youkouFetchUrl_, youkouOneBlock_ } = ctx;
const plain = (x) => JSON.parse(JSON.stringify(x));

// --- ファイル名 ---
assert.strictEqual(youkouFileName_("奈良女子大学", 2027, ""), "要項_奈良女子大学_2027_一般選抜.pdf");
assert.strictEqual(youkouFileName_("奈良女子大学", "2026", "  "), "要項_奈良女子大学_2026_一般選抜.pdf");
assert.strictEqual(youkouFileName_("東京大学", "2025", "一般選抜_前期日程"), "要項_東京大学_2025_一般選抜_前期日程.pdf");
assert.strictEqual(youkouFileName_("", "2025", ""), null);
assert.strictEqual(youkouFileName_("東京大学", "R7", ""), null);
assert.strictEqual(youkouFileName_("東京大学", "2025", "a/b"), null);

// --- 選んだ行 ---
assert.deepStrictEqual(plain(youkouCheckRows_([["奈良女子大学", "前期", 2027]])), { uni: "奈良女子大学", year: "2027" });
assert.deepStrictEqual(plain(youkouCheckRows_([["大阪大学", "前期", 2025], ["大阪大学", "前期（外国語学部）", "2025"]])), { uni: "大阪大学", year: "2025" });
assert.ok(youkouCheckRows_([["大阪大学", "前期", 2025], ["大阪大学", "前期", 2024]]).error);
assert.ok(youkouCheckRows_([["大阪大学", "前期", 2025], ["神戸大学", "前期", 2025]]).error);
assert.ok(youkouCheckRows_([["", "", ""]]).error);
assert.ok(youkouCheckRows_([]).error);

// --- PDF か ---
assert.strictEqual(youkouIsPdf_([0x25, 0x50, 0x44, 0x46, 0x2d]), true);
assert.strictEqual(youkouIsPdf_([0x3c, 0x21, 0x44, 0x4f, 0x43]), false); // <!DOC
assert.strictEqual(youkouIsPdf_([]), false);
assert.strictEqual(youkouIsPdf_(null), false);

// --- 取りに行く URL ---
assert.strictEqual(youkouFetchUrl_("https://www.example.ac.jp/nyusi/R7yoko.pdf"), "https://www.example.ac.jp/nyusi/R7yoko.pdf");
assert.strictEqual(youkouFetchUrl_(" https://web.archive.org/web/20231015000000/https://www.example.ac.jp/a.pdf "), "https://web.archive.org/web/20231015000000id_/https://www.example.ac.jp/a.pdf");
assert.strictEqual(youkouFetchUrl_("https://web.archive.org/web/20231015000000id_/https://www.example.ac.jp/a.pdf"), "https://web.archive.org/web/20231015000000id_/https://www.example.ac.jp/a.pdf");
assert.strictEqual(youkouFetchUrl_("https://web.archive.org/web/20231015000000if_/https://www.example.ac.jp/a.pdf"), "https://web.archive.org/web/20231015000000id_/https://www.example.ac.jp/a.pdf");
assert.strictEqual(youkouFetchUrl_("https://www.example.ac.jp/要項.pdf"), "https://www.example.ac.jp/%E8%A6%81%E9%A0%85.pdf");
assert.strictEqual(youkouFetchUrl_("https://www.example.ac.jp/%E8%A6%81.pdf"), "https://www.example.ac.jp/%E8%A6%81.pdf");

// --- 選んだ所が1か所か ---
assert.strictEqual(youkouOneBlock_(1), true);
assert.strictEqual(youkouOneBlock_(2), false);

console.log("youkou: ok");
