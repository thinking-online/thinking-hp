// 「赤本チェック」タブで選んだ結果を元のタブに書き写す処理（Code.gs の akahonOnEdit_）のうち、シートに触らない部分を確かめる。
// 実行：node kakomon-portal/tests/akahon-check.test.js
// （kakomon-portal/gas/ の外に置く。gas/ の中の .js は clasp で Apps Script に送られてしまうため）
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../gas/Code.gs"), "utf8"), ctx);
const { akahonSource_, akahonHeadOk_, akahonPlan_, AKAHON } = ctx;
const plain = (x) => JSON.parse(JSON.stringify(x));

// --- 元の場所（K列） ---
assert.deepStrictEqual(plain(akahonSource_("答えの確認!10")), { sheet: "答えの確認", row: 10 });
assert.deepStrictEqual(plain(akahonSource_(" 徹底解説!26 ")), { sheet: "徹底解説", row: 26 });
assert.strictEqual(akahonSource_("答えの確認!1"), null);      // 見出しの行には書かない
assert.strictEqual(akahonSource_("修正依頼!5"), null);
assert.strictEqual(akahonSource_("答えの確認!"), null);
assert.strictEqual(akahonSource_(""), null);
assert.strictEqual(akahonSource_(null), null);

// --- 見出しの形 ---
const ansHead = ["本", "大問", "設問", "THINKINGの答え", "種類", "確認してほしいこと", "確認結果（○／×）", "確認した人・メモ", "確かめ方（赤本で確認／塾長が判断）"];
assert.strictEqual(akahonHeadOk_("答えの確認", ansHead), true);
assert.strictEqual(akahonHeadOk_("答えの確認", ansHead.slice(1)), false);   // 列がずれていたら書かない
const kaiHead = Array(24).fill("");
kaiHead[0] = "大学"; kaiHead[2] = "年度"; kaiHead[23] = "解答で省略・足りない所（書店の赤本などで確かめられる所）\n※…";
assert.strictEqual(akahonHeadOk_("徹底解説", kaiHead), true);
assert.strictEqual(akahonHeadOk_("徹底解説", kaiHead.slice(0, 23)), false);
assert.strictEqual(akahonHeadOk_("修正依頼", ansHead), false);

// --- 答えの確認の行 ---
const D = "2026-12-11";
const ansRow = (G = "", H = "", I = "赤本で確認") => ["慶應経済2024", "大問III", "[21]", "2", "市販どうしが割れた", "…", G, H, I];
const ansView = { book: "慶應経済2024", daimon: "大問III", setsumon: "[21]" };
const ans = (choice, row, memo = "", view = ansView) => plain(akahonPlan_({ choice, memo, date: D, sheet: "答えの確認", rowNo: 5, view, row }));

let p = ans("赤本と同じ（○）", ansRow(), "教学社 2025年版");
assert.strictEqual(p.ok, true);
assert.deepStrictEqual(p.writes, [{ col: 7, value: "○" }, { col: 8, value: "2026-12-11 赤本チェックタブで記入：赤本と同じ（○）（教学社 2025年版）" }]);

// H に前からの記録があれば消さずに次の行に足す
p = ans("赤本と違う（×）", ansRow("", "2026-12-11 3回目の答えで一致を確認"));
assert.strictEqual(p.ok, true);
assert.strictEqual(p.writes[0].value, "×");
assert.strictEqual(p.writes[1].value, "2026-12-11 3回目の答えで一致を確認\n2026-12-11 赤本チェックタブで記入：赤本と違う（×）。解説PDF・note を直す");

p = ans("赤本になし", ansRow());
assert.deepStrictEqual(p.writes, [{ col: 7, value: "赤本になし" }, { col: 8, value: "2026-12-11 赤本チェックタブで記入：赤本になし。今の答えで確定" }]);

// × の後で「解説を直した」→ G はそのまま、H に「直し済み」（数式が灰色の「済み」にする）
p = ans("解説を直した", ansRow("×", "2026-12-11 赤本チェックタブで記入：赤本と違う（×）。解説PDF・note を直す"));
assert.strictEqual(p.ok, true);
assert.deepStrictEqual(p.writes.map((w) => w.col), [8]);
assert.ok(/\n2026-12-11 赤本チェックタブで記入：解説を直した（直し済み）$/.test(p.writes[0].value));
assert.strictEqual(ans("解説を直した", ansRow("×", "… 直し済み")).ok, false);   // もう直した
assert.strictEqual(ans("解説を直した", ansRow("○")).ok, false);                 // × ではない
assert.strictEqual(ans("解説を直した", ansRow()).ok, false);

// もう結果がある行は上書きしない
p = ans("赤本と同じ（○）", ansRow("○"));
assert.strictEqual(p.ok, false);
assert.ok(p.msg.indexOf("もう結果が入っています") === 0);
// 省略の行の選び方は答えの行では使えない
assert.strictEqual(ans("赤本で確かめた（省略の行）", ansRow()).ok, false);
// 元の行と見えていた行が合わない時（並び替わった・行が消された）は書かない
assert.strictEqual(ans("赤本と同じ（○）", ansRow(), "", { ...ansView, setsumon: "[22]" }).ok, false);
assert.strictEqual(ans("赤本と同じ（○）", ansRow("", "", "塾長が判断")).ok, false);
assert.strictEqual(ans("赤本と同じ（○）", ["", "", "", "", "", "", "", "", ""], "", { book: "", daimon: "", setsumon: "" }).ok, false);
// 設問が数字でも文字と同じに比べる
assert.strictEqual(ans("赤本と同じ（○）", ["早稲田文2024", "大問II(C)", 24, "a", "迷いやすい", "…", "", "", "赤本で確認"], "", { book: "早稲田文2024", daimon: "大問II(C)", setsumon: 24 }).ok, true);
// 選べる結果でないもの・日付が読めないもの
assert.strictEqual(ans("たぶん同じ", ansRow()).ok, false);
assert.strictEqual(plain(akahonPlan_({ choice: "赤本と同じ（○）", date: "12/11", sheet: "答えの確認", view: ansView, row: ansRow() })).ok, false);
// メモの改行は1行にまとめる
assert.ok(ans("赤本と同じ（○）", ansRow(), "教学社\n2025年版").writes[1].value.endsWith("（教学社 2025年版）"));

// --- 徹底解説 X列（解答の省略）の行 ---
const kaiRow = (X) => { const r = Array(24).fill(""); r[0] = "早稲田大学"; r[1] = "文学部"; r[2] = 2024; r[23] = X; return r; };
const kaiView = { book: "早稲田大学 文学部 2024", daimon: "—", setsumon: "—" };
const kai = (choice, X, memo = "", view = kaiView) => plain(akahonPlan_({ choice, memo, date: D, sheet: "徹底解説", rowNo: 25, view, row: kaiRow(X) }));
const X0 = "大問II(C)（20〜24の5問）が省略\n→ 独立チェックで一致";

p = kai("赤本で確かめた（省略の行）", X0);
assert.deepStrictEqual(p.writes, [{ col: 24, value: X0 + "\n→ 2026-12-11 赤本で照合済み（解決済み）" }]);
p = kai("赤本と同じ（○）", X0 + "\n", "図書館の2025年版");
assert.strictEqual(p.writes[0].value, X0 + "\n→ 2026-12-11 赤本で照合済み（解決済み） メモ：図書館の2025年版");   // 末尾の改行は詰める
p = kai("赤本になし", X0);
assert.strictEqual(p.writes[0].value, X0 + "\n→ 2026-12-11 赤本になし（解決済み）");

// × → 「解説を直す必要あり」（解決済みにしない＝赤い要修正で残る）→ 直したら解決済み
p = kai("赤本と違う（×）", X0);
const X1 = p.writes[0].value;
assert.strictEqual(X1, X0 + "\n→ 2026-12-11 赤本と違う：解説を直す必要あり");
assert.strictEqual(X1.indexOf("解決済み"), -1);
assert.strictEqual(kai("赤本と同じ（○）", X1).ok, false);   // 要修正の行は「解説を直した」だけ
p = kai("解説を直した", X1);
assert.strictEqual(p.writes[0].value, X1 + "\n→ 2026-12-11 解説を直した・赤本で照合済み（解決済み）");
assert.strictEqual(kai("解説を直した", X0).ok, false);       // 直す必要がない行

// もう解決済み・「なし」・本が合わない時は書かない
assert.strictEqual(kai("赤本と同じ（○）", X0 + "\n→ 2026-12-08 赤本で照合済み（解決済み）").ok, false);
assert.strictEqual(kai("赤本と同じ（○）", "なし").ok, false);
assert.strictEqual(kai("赤本と同じ（○）", "").ok, false);
assert.strictEqual(kai("赤本と同じ（○）", X0, "", { ...kaiView, book: "早稲田大学 文学部 2023" }).ok, false);

// 知らないタブ
assert.strictEqual(plain(akahonPlan_({ choice: "赤本と同じ（○）", date: D, sheet: "修正依頼", view: {}, row: [] })).ok, false);

// 選べる結果は5つ（シートのプルダウンもこの順。setupAkahonInput_ が付ける）
assert.deepStrictEqual(plain(AKAHON.CHOICES), ["赤本と同じ（○）", "赤本と違う（×）", "赤本になし", "赤本で確かめた（省略の行）", "解説を直した"]);

console.log("akahon-check: ok");
