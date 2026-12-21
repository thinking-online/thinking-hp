/**
 * 家勉部の本入部の管理と解約（2026/12/21）。受け口 ippan.mjs の honbu・honbu_cancel・honbu_uncancel から使う。
 *
 * 考え方（塾長）：解約を1人ずつ手でやりとりしない。家勉部の中で本人がやめられる。ただし、すぐには押させず、
 *   「家勉部で積み上げたもの」と「やめると鍵がかかる物」を見せてから。やめても返金はなく、払った期間の終わりまで使える。
 *   記録は消さない（もう一度本入部すれば続きから）。
 * Stripe の自動払いを止める：環境変数 STRIPE_KOUZA_KEY（Stripe の制限付きの鍵。自動払いの変更だけ）があれば、
 *   その場で「期間の終わりにやめる」（cancel_at_period_end）にする。無い間は Slack（arc_売上通知）に「Stripe で止めてください」と知らせる。
 *   期間の終わりに Stripe が customer.subscription.deleted を送る → kouza.mjs の subEnded() が鍵をかける。
 * 表：kouza_orders（0059〜0061・0063）。記録：合宿（camp.mjs の board）・英単語帳（words.mjs・word_books）。
 */
import { db } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import * as Camp from './camp.mjs';
import * as Words from './words.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const err = code => Object.assign(new Error(code), { code });
export const REASONS = ['忙しくなった', '使いきれていない', '値段が合わない', '目標を達成した', 'ほかの勉強に切りかえる', 'その他'];

async function orderOf(memberId) {
  const r = await db('kouza_orders?select=*&kouza=eq.honnyubu&member_id=eq.' + encodeURIComponent(memberId));
  return r && r[0] || null;
}
/* 次の更新日：払った日から、月払いは1か月ごと・年払いは1年ごとに進めて、今より後の最初の日 */
export function nextRenew(paidAt, plan, now = Date.now()) {
  if (!paidAt) return null;
  const d = new Date(paidAt);
  for (let i = 0; i < 400 && d.getTime() <= now; i++) { if (plan === 'year') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1); }
  return d.toISOString();
}

/* 家勉部で積み上げたもの（数字だけ。画面が絵にする） */
export async function record(member) {
  const out = { studyMin: 0, studyDays: 0, best: 0, crowns: 0, medals: 0, words: { mastered: 0, unsure: 0, size: Words.SIZE, books: 0, tested: 0, correct: 0, days: 0, streak: 0, series: [] }, since: member.created_at || null };
  try {
    const cm = await Camp.memberOf(member.id);
    if (cm) {
      const b = await Camp.board();
      const p = b.people.find(x => x.id === member.id);
      if (p) Object.assign(out, { studyMin: p.total, studyDays: p.mins.filter(m => m > 0).length, best: p.best, crowns: p.crowns, medals: p.medals.length });
    }
  } catch (e) { console.error('honbu record camp', e.message); }
  try {
    const [books, st] = await Promise.all([db('word_books?select=mastered,unsure&member_id=eq.' + member.id), Words.stats(member.id)]);
    for (const r of books || []) { out.words.mastered += r.mastered || 0; out.words.unsure += r.unsure || 0; out.words.books++; }
    Object.assign(out.words, { tested: st.tested || 0, correct: st.correct || 0, days: st.days || 0, streak: st.streak || 0, series: (st.series || []).map(x => x.learned) });
  } catch (e) { console.error('honbu record words', e.message); }
  return out;
}

/* 本入部の管理の画面の中身 */
export async function status(member) {
  const o = await orderOf(member.id);
  const paid = !!(o && o.status === 'paid');
  const renew = paid ? nextRenew(o.paid_at, o.plan) : null;
  return {
    paid, plan: o ? o.plan || 'month' : null, paidAt: o ? o.paid_at : null, appNo: o ? o.app_no : '',
    renewAt: paid && !o.cancel_requested_at ? renew : null,
    cancel: paid && o.cancel_requested_at ? { at: o.cancel_at || renew, reason: o.cancel_reason || '' } : null,
    reasons: REASONS,
    record: await record(member),
  };
}

/* Stripe の自動払いを「期間の終わりにやめる」にする（鍵がある時だけ）。on=false で取り消し */
async function stripeCancel(sub, on) {
  const key = env('STRIPE_KOUZA_KEY');
  if (!key || !sub) return null;
  const r = await fetch('https://api.stripe.com/v1/subscriptions/' + encodeURIComponent(sub), {
    method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'cancel_at_period_end=' + (on ? 'true' : 'false'),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('stripe ' + r.status + ' ' + ((d.error && d.error.message) || ''));
  const end = d.current_period_end || (d.items && d.items.data && d.items.data[0] && d.items.data[0].current_period_end);
  return { end: end ? new Date(end * 1000).toISOString() : null };
}

/* やめる（期間の終わりに）。理由は REASONS のどれか */
export async function cancel(member, b) {
  const o = await orderOf(member.id);
  if (!o || o.status !== 'paid') throw err('not_member');
  if (o.cancel_requested_at) return status(member);
  const reason = REASONS.includes(b.reason) ? b.reason : 'その他';
  const note = String(b.note || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
  let at = nextRenew(o.paid_at, o.plan), done = false;
  try { const s = await stripeCancel(o.stripe_sub, true); if (s) { done = true; if (s.end) at = s.end; } }
  catch (e) { console.error('honbu cancel stripe', e.message); }
  const now = new Date().toISOString();
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ cancel_reason: reason, cancel_note: note || null, cancel_requested_at: now, cancel_at: at, cancel_done: done, updated_at: now }) });
  const day = at ? new Date(Date.parse(at) + 9 * 3600e3).toISOString().slice(0, 10) : '?';
  await slackSales(`:door: *家勉部の本入部：解約の申し出*${o.test ? '（テスト）' : ''}\n申込番号 *${o.app_no}*　${o.plan === 'year' ? '年払い' : '月払い'}　終わる日 ${day}\n理由：${esc(reason)}${note ? '　「' + esc(note) + '」' : ''}\n`
    + (done ? 'Stripe の自動払いは、期間の終わりで止まるようにしました（作業はいりません）。' : ':warning: Stripe の管理画面で、この人の自動払いを「期間の終わりにキャンセル」にしてください（鍵 STRIPE_KOUZA_KEY を入れると自動になります）。'));
  return status(member);
}

/* やめるのを取り消す（終わる日の前だけ） */
export async function uncancel(member) {
  const o = await orderOf(member.id);
  if (!o || o.status !== 'paid' || !o.cancel_requested_at) return status(member);
  let done = !o.cancel_done;
  try { if (o.cancel_done) { await stripeCancel(o.stripe_sub, false); done = true; } }
  catch (e) { console.error('honbu uncancel stripe', e.message); done = false; }
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ cancel_requested_at: null, cancel_at: null, cancel_done: false, updated_at: new Date().toISOString() }) });
  await slackSales(`:relieved: *家勉部の本入部：解約を取り消しました*${o.test ? '（テスト）' : ''}\n申込番号 *${o.app_no}*\n`
    + (o.cancel_done ? (done ? 'Stripe の自動払いも続くように戻しました。' : ':warning: Stripe の管理画面で、この人の「期間の終わりにキャンセル」を取り消してください。') : 'Stripe で止める前なら、そのままで大丈夫です。止めていたら、Stripe の管理画面で取り消してください。'));
  return status(member);
}
