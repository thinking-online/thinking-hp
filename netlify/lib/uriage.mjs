/**
 * 家勉部の売上通知（Slack の arc_売上通知）の見せ方と、累計（塾長 2026/12/23：note の売上通知と同じように、一目で「何が・いくら・累計」がわかる形に）
 *
 * - チャンネルに出すのは2〜3行だけ：金額・何が・だれが ／ 今月の累計と今日の分 ／ 節目のお祝い（あれば1つ）・やる事・注意（あれば）。
 * - くわしい物（申込番号・支払い・今月の内訳・全部の累計）はスレッドに（slackSales）。共通テスト講座も同じ形（kyotsu-notify.mjs の kyotsuOpened）。
 * - 節目：1日の最高記録・先月の売上を超えた・今月の件数の切りのいい所・その講座のはじめての1件。スタッフの励みになるように（塾長）。続けて何度も出ない
 * - 数える物：講座と本入部（kouza_orders）・計画の印刷（camp_members.print_paid_at）・英単語帳（word_books.paid_at）。テストの支払い（test）は数えない。
 *   塾長が試しに買って返金した分は、settings の uriage_skip に { orders: [申込番号], prints: [W番号] } と入れると、累計から外れる。
 *   本入部の2か月目からの自動更新は、台帳に無いので入らない（最初の支払いだけ）。
 * - 累計が読めなくても、売れた知らせは必ず送る。
 */
import { dbAll, setting } from './db.mjs';
import { COURSES } from './kouza.mjs';
import { slackSales } from './kyotsu-notify.mjs';

export const PRINT = '計画の印刷', BOOK = '英単語帳', PRINT_YEN = 300, BOOK_YEN = 500;
const yen = n => Number(n || 0).toLocaleString('ja-JP'), esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const day = t => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10);   // 日本時間の日
const md = t => { const d = new Date(new Date(t).getTime() + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const LV = { 7: '中1', 8: '中2', 9: '中3', 10: '高1', 11: '高2', 12: '高3', 13: '既卒' };
export const nameOf = (k, plan) => ((COURSES[k] || {}).name || k) + (plan === 'year' ? '（年払い）' : plan === 'month' ? '（月払い）' : '');

/** 売れた物の全部 [{ name, yen, at }]（テスト・試しの分をのぞく） */
export async function sold() {
  const [o, p, w, skip] = await Promise.all([
    dbAll('kouza_orders?select=id,app_no,kouza,plan,yen,test,paid_at&paid_at=not.is.null&test=is.false&order=id'),
    dbAll('camp_members?select=code,print_paid_at&print_paid_at=not.is.null&order=code'),
    dbAll('word_books?select=member_id,book,paid_at&paid_at=not.is.null&order=member_id,book'),
    setting('uriage_skip', {}).catch(() => ({})),
  ]);
  const no = new Set((skip && skip.orders) || []), pr = new Set((skip && skip.prints) || []);
  return [...o.filter(r => r.paid_at && !r.test && !no.has(r.app_no)).map(r => ({ name: nameOf(r.kouza, r.plan), yen: r.yen || 0, at: r.paid_at })),
    ...p.filter(r => r.print_paid_at && !pr.has(r.code)).map(r => ({ name: PRINT, yen: PRINT_YEN, at: r.print_paid_at })), ...w.filter(r => r.paid_at).map(r => ({ name: BOOK, yen: BOOK_YEN, at: r.paid_at }))];
}
const add = L => ({ n: L.length, yen: L.reduce((a, x) => a + x.yen, 0) });
export function tally(rows, now = Date.now()) {
  const t = day(now), m = t.slice(0, 7), M = rows.filter(r => day(r.at).startsWith(m)), by = new Map();
  for (const r of M) { const x = by.get(r.name) || { name: r.name, n: 0, yen: 0 }; x.n++; x.yen += r.yen; by.set(r.name, x); }
  return { month: Number(m.slice(5)), m: add(M), d: add(rows.filter(r => day(r.at) === t)), all: add(rows), by: [...by.values()].sort((a, b) => b.yen - a.yen || b.n - a.n) };
}

/** 節目のお祝い（1つだけ。大きい物が先）。この1件で越えた時だけ出す */
export function milestone(rows, t, now = Date.now()) {
  const days = new Map(), today = day(now), pm = new Date(Date.parse(today.slice(0, 7) + '-01T00:00:00Z') - 1).toISOString().slice(0, 7), last = rows.reduce((a, r) => (!a || new Date(r.at) > new Date(a.at) ? r : a), null);
  if (!last) return '';
  for (const r of rows) days.set(day(r.at), (days.get(day(r.at)) || 0) + 1);
  const best = Math.max(0, ...[...days].filter(([d]) => d !== today).map(([, n]) => n)), prev = rows.filter(r => day(r.at).startsWith(pm)).reduce((a, r) => a + r.yen, 0), n = t.m.n;
  if (t.d.n >= 3 && best > 0 && t.d.n === best + 1) return `:trophy: *1日の最高記録を更新！　今日 ${t.d.n}件目*`;
  if (prev > 0 && t.m.yen > prev && t.m.yen - last.yen <= prev) return `:rocket: *先月の売上（${yen(prev)}円）を超えました！*`;
  if (n === 10 || n === 20 || n === 30 || (n >= 50 && n % 50 === 0)) return `:fire: *今月 ${n}件になりました！*`;
  if (rows.filter(r => r.name === last.name).length === 1) return `:seedling: *${esc(last.name)}、はじめての1件です！*`;
  return '';
}
/** 売れた時の通知の中身。x = { item 何が, yen, name だれ, lv か grade 学年, todo やる事, lines くわしい事（Slack の書き方のまま）, warn 気をつける事, test }、label … 累計の名前 */
export function parts(x, rows, label, now = Date.now()) {
  const t = rows && tally(rows, now), g = x.grade || LV[x.lv], m = t && !x.test ? milestone(rows, t, now) : '';
  const top = [`${x.icon || ':tada:'} *${x.yen === null ? '金額は確かめ中' : yen(x.yen) + '円'}*　${esc(x.item)}${x.noName ? '' : '　' + esc(x.name || '呼び名なし') + ' さん'}${g ? '（' + esc(g) + '）' : ''}${x.test ? '\n（テスト環境・売上に数えない）' : ''}`];
  if (t) top.push({ small: `${label}　${t.month}月 *${t.m.n}件 / ${yen(t.m.yen)}円*　·　今日 *${t.d.n}件 / ${yen(t.d.yen)}円*` });
  if (m) top.push(m);
  if (x.todo) top.push(`:point_right: *${esc(x.todo)}*`);
  for (const w of x.warn || []) top.push(':warning: ' + esc(w));
  const detail = [(x.lines || []).concat('日時　' + md(x.at || now)).join('\n')];
  if (t) {
    const L = t.by.slice(0, 12), w = Math.max(...L.map(r => yen(r.yen).length)), c = Math.max(...L.map(r => String(r.n).length));   // 数字をそろえる（名前は最後なので、全角でもずれない）
    detail.push((L.length > 1 ? `:bar_chart: *${t.month}月の内訳*\n` + '```' + L.map(r => yen(r.yen).padStart(w) + '円  ' + String(r.n).padStart(c) + '件  ' + esc(r.name)).join('\n') + (t.by.length > 12 ? '\nほか ' + (t.by.length - 12) + '種類' : '') + '```\n' : '') + `${label}の全部の累計　*${t.all.n}件 / ${yen(t.all.yen)}円*`);
  }
  return { top, detail };
}
export async function tell(x, read, label) {
  let rows = null; try { rows = await read(); } catch (e) { console.error('uriage', e.message); }
  const now = Date.now(); return slackSales(x.text, parts(x, rows, label, now));
}
export const tellSold = x => tell(x, sold, '家勉部');
