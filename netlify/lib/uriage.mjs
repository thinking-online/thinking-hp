/**
 * 家勉部の売上通知（Slack の arc_売上通知）の見せ方と、累計（塾長 2026/12/23：note の売上通知と同じように、一目で「何が・いくら・累計」がわかる形に）
 *
 * - 上から：何が売れたか → 金額・だれ・いつ → 今月の累計と今日の分 → 今月の内訳（多い順）→ 全部の期間の累計。
 * - 数える物：講座と本入部（kouza_orders）・計画の印刷（camp_members.print_paid_at）・英単語帳（word_books.paid_at）。テストの支払い（test）は数えない。
 *   塾長が試しに買って返金した分は、settings の uriage_skip に { orders: [申込番号], prints: [W番号] } と入れると、累計から外れる。
 *   本入部の2か月目からの自動更新は、台帳に無いので入らない（最初の支払いだけ）。
 * - 累計が読めなくても、売れた知らせは必ず送る。
 */
import { dbAll, setting } from './db.mjs';
import { COURSES } from './kouza.mjs';
import { slackSales } from './kyotsu-notify.mjs';

export const PRINT = '冬休み合宿 計画の印刷', BOOK = '英単語帳', PRINT_YEN = 300, BOOK_YEN = 500;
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

/** 売れた時の通知。x = { kind 見出し, item 何が, yen, name だれ, lv 学年, at, lines 細かい事, warn 気をつける事, test, text 電話の通知などに出る短い文 } */
export function blocks(x, t) {
  const sec = text => ({ type: 'section', text: { type: 'mrkdwn', text: text.slice(0, 2900) } }), ctx = text => ({ type: 'context', elements: [{ type: 'mrkdwn', text: text.slice(0, 1900) }] });
  const B = [sec(`:tada: *${esc(x.kind)}が売れました*${x.test ? '　（テスト環境・売上に数えない）' : ''}\n>*${esc(x.item)}*`),
    sec(`*${yen(x.yen)}円*　·　${esc(x.name || '呼び名なし')} さん${LV[x.lv] ? '（' + LV[x.lv] + '）' : ''}　·　${md(x.at)}`)];
  if (x.lines && x.lines.length) B.push(ctx(x.lines.map(esc).join('　·　')));
  for (const w of x.warn || []) B.push(sec(':warning: ' + esc(w)));
  if (!t) return B;
  B.push({ type: 'divider' }, sec(`:bar_chart: *${t.month}月の累計*　*${t.m.n}件 / ${yen(t.m.yen)}円*\n今日　${t.d.n}件 / ${yen(t.d.yen)}円`));
  if (t.by.length) {
    const L = t.by.slice(0, 12), w = Math.max(...L.map(r => yen(r.yen).length)), c = Math.max(...L.map(r => String(r.n).length));   // 数字をそろえる（名前は最後なので、全角でもずれない）
    B.push(sec('```' + L.map(r => yen(r.yen).padStart(w) + '円  ' + String(r.n).padStart(c) + '件  ' + esc(r.name)).join('\n') + (t.by.length > 12 ? '\nほか ' + (t.by.length - 12) + '種類' : '') + '```'));
  }
  B.push(ctx(`家勉部の全部の累計　*${t.all.n}件 / ${yen(t.all.yen)}円*`));
  return B;
}
export async function tellSold(x) {
  let t = null; try { t = tally(await sold()); } catch (e) { console.error('uriage', e.message); }
  await slackSales(x.text, blocks({ at: Date.now(), ...x }, t));
}
