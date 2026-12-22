/**
 * 家勉部の本入部の管理と解約（2026/12/21）。受け口 ippan.mjs の honbu・honbu_cancel・honbu_uncancel から使う。
 *
 * 考え方（塾長）：解約を1人ずつ手でやりとりしない。家勉部の中で本人がやめられる。ただし、すぐには押させず、
 *   「家勉部で積み上げたもの」と「やめると鍵がかかる物」を見せてから。やめても返金はなく、払った期間の終わりまで使える。
 *   記録は消さない（もう一度本入部すれば続きから）。
 * 解約の安全（塾長の指示 2026/12/22。オンライン塾THINKINGの契約に絶対に影響させないことが最優先）：
 *   - 対象は「家勉部 本入部」の月額980円と年額9,800円（下の ALLOWED の Price ID・Product ID）だけ。年払いは塾長の OK で 2026/12/22 に足した。
 *     申込の払い方（kouza_orders.plan）と、Stripe の値段（月・年）が食いちがう時も書かない。
 *   - だれの購読かは、ログイン中の本人（通行証）→ 台帳の申込（kouza_orders）→ 払い終わった時に Stripe の署名つきの知らせから残した
 *     購読の番号（stripe_sub）とお客さんの番号（stripe_customer）で決める。ブラウザから来た番号・メール・講座名は使わない。
 *   - Stripe から購読を取り直し、番号・お客さん・本番かテストか・状態・全部の項目（Price ID・Product ID・円・周期・金額・数量1）を確かめる。
 *     1つでも合わない・分からない・重なる時は、Stripe に何も書かず「管理者の確認」に回す（Slack と監査ログ）。
 *   - 書くのは、その購読の cancel_at_period_end=true だけ（即時の解約・返金・お客さん全体・一括の更新はしない）。同じ申込は同時に1つだけ（鍵）・
 *     Stripe にも同じ書きこみを2回しない（Idempotency-Key）。もう予約済みなら書かずに終わる日を返す。
 *   - スイッチ：settings の kouza_pay.cancel が true の時だけ Stripe に書く（塾長の OK で入れる。初めはオフ＝全部、管理者の確認へ）。
 *   - 鍵は環境変数 STRIPE_KOUZA_KEY（Stripe の制限付きの鍵：購読の読み書きだけ）。無い時は管理者の確認に回す。
 *   - 期間の終わりまでは本入部のまま。終わる日を過ぎたら、Webhook が来なくても kouza.mjs の paidMap が鍵をかける。
 * 表：kouza_orders（0059〜0061・0063・0064）・監査ログ kouza_audit（0064）。記録：合宿（camp.mjs の board）・英単語帳（words.mjs・word_books）。
 */
import { db, setting } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import * as Camp from './camp.mjs';
import * as Words from './words.mjs';
import { ended } from './kouza.mjs';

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
      if (p) Object.assign(out, { studyMin: p.total, studyDays: p.mins.filter(m => m > 0).length, best: p.best, crowns: p.crowns, medals: p.medals.length, mins: p.mins, start: Camp.CAMP.start });   // mins … 1日ごとの分（積み上げた本の山。app/ippan/tsumi.js）
    }
  } catch (e) { console.error('honbu record camp', e.message); }
  try {
    const [books, st] = await Promise.all([db('word_books?select=mastered,unsure&member_id=eq.' + member.id), Words.stats(member.id)]);
    for (const r of books || []) { out.words.mastered += r.mastered || 0; out.words.unsure += r.unsure || 0; out.words.books++; }
    Object.assign(out.words, { tested: st.tested || 0, correct: st.correct || 0, days: st.days || 0, streak: st.streak || 0, series: (st.series || []).map(x => x.learned) });
  } catch (e) { console.error('honbu record words', e.message); }
  return out;
}

/* ---------- 解約してよい物（Stripe 本番で塾長が確かめた、家勉部 本入部の月額980円と年額9,800円だけ） ----------
   Price ID・Product ID は秘密ではない（Stripe の中の名前）。ここに無い物には、どんな時も書きこまない */
const PRODUCT = 'prod_VqoXVQ8jTlrjcN';   // 「家勉部 本入部」（月払いと年払いは、同じ商品の2つの値段）
export const ALLOWED = Object.freeze({
  month: Object.freeze({ product: PRODUCT, price: 'price_1Up6u0C5AzZm9R54L1S3xqsj', currency: 'jpy', interval: 'month', intervalCount: 1, amount: 980 }),
  year: Object.freeze({ product: PRODUCT, price: 'price_1UpL3ZC5AzZm9R54dEXmoXfR', currency: 'jpy', interval: 'year', intervalCount: 1, amount: 9800 }),
});
const planOf = o => (o.plan === 'year' ? 'year' : 'month');   // 台帳の払い方。この払い方の値段だけを許す
const LOCK_MS = 120e3;
/* 塾長の OK のスイッチ：settings の kouza_pay.cancel が true の時だけ、Stripe に書く。無い・読めない時はオフ（管理者の確認へ） */
async function cancelOn() { try { const v = await setting('kouza_pay', {}); return !!v && v.cancel === true; } catch { return false; } }
const STRIPE_API = 'https://api.stripe.com/v1/subscriptions/';
const idOf = v => (v && typeof v === 'object' ? v.id : v) || '';

async function audit(o, memberId, action, result, detail = {}) {
  try { await db('kouza_audit', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: memberId || null, order_id: o ? o.id : null, action, result, detail }) }); }
  catch (e) { console.error('kouza audit', e.message); }
}

/* Stripe から取り直した購読が、台帳の申込のものか・本入部の値段（申込の払い方のほう）だけか。合わない所の名前を返す（空なら合格） */
export function checkSub(sub, o) {
  const bad = [], A = ALLOWED[planOf(o)];
  if (!sub || sub.object !== 'subscription') return ['not_subscription'];
  if (!o.stripe_sub || sub.id !== o.stripe_sub) bad.push('subscription_id');
  if (!o.stripe_customer || idOf(sub.customer) !== o.stripe_customer) bad.push('customer');
  if (sub.livemode !== !o.test) bad.push('livemode');
  if (sub.status !== 'active') bad.push('status_' + sub.status);
  if (sub.currency && sub.currency !== A.currency) bad.push('currency');
  if (sub.schedule) bad.push('schedule');                       // 予定（スケジュール）つきの購読はさわらない
  if (sub.cancel_at && !sub.cancel_at_period_end) bad.push('cancel_at');   // 決まった日に止める設定が別に入っている
  const items = sub.items || {};
  if (items.has_more) bad.push('items_more');
  const list = items.data || [];
  if (list.length !== 1) bad.push('items_count_' + list.length);  // 本入部だけの購読は1項目。混ざっていたら止める
  for (const it of list) {
    const pr = it.price || {}, rc = pr.recurring || {};
    if (pr.id !== A.price) bad.push('price');
    if (idOf(pr.product) !== A.product) bad.push('product');
    if (pr.currency !== A.currency) bad.push('item_currency');
    if (rc.interval !== A.interval || (rc.interval_count || 1) !== A.intervalCount) bad.push('interval');
    if (pr.unit_amount !== A.amount) bad.push('amount');
    if ((it.quantity || 1) !== 1) bad.push('quantity');
  }
  return [...new Set(bad)];
}
const periodEnd = sub => { const t = sub && (sub.current_period_end || (sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].current_period_end)); return t ? new Date(t * 1000).toISOString() : null; };

async function stripe(method, sub, body, idem) {
  const key = env('STRIPE_KOUZA_KEY');
  const h = { Authorization: 'Bearer ' + key };
  if (body) { h['Content-Type'] = 'application/x-www-form-urlencoded'; if (idem) h['Idempotency-Key'] = idem; }
  const r = await fetch(STRIPE_API + encodeURIComponent(sub), { method, headers: h, body: body || undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error('stripe_' + r.status), { stripe: (d.error && d.error.code) || '' });
  return d;
}

/* 本入部の管理の画面の中身 */
export async function status(member) {
  const o = await orderOf(member.id);
  const paid = !!(o && o.status === 'paid' && !ended(o));
  const renew = paid ? (o.period_end || nextRenew(o.paid_at, o.plan)) : null;
  return {
    paid, plan: o ? o.plan || 'month' : null, paidAt: o ? o.paid_at : null, appNo: o ? o.app_no : '',
    renewAt: paid && !o.cancel_requested_at ? renew : null,
    cancel: paid && o.cancel_requested_at ? { at: o.cancel_at || renew, reason: o.cancel_reason || '', state: o.cancel_state || 'needs_admin' } : null,
    reasons: REASONS,
    record: await record(member),
  };
}

/* 管理者の確認に回す（Stripe には書かない）。理由・ひとことは残し、Slack と監査ログに */
async function toAdmin(o, member, why, extra = {}) {
  const now = new Date().toISOString();
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ cancel_state: 'needs_admin', cancel_done: false, cancel_lock_at: null, updated_at: now, ...extra }) });
  await audit(o, member.id, 'cancel', 'refused', { why });
  await slackSales(`:warning: *家勉部の本入部：解約の申し出（確認が必要）*${o.test ? '（テスト）' : ''}\n申込番号 *${o.app_no}*　${o.plan === 'year' ? '年払い' : '月払い'}\n`
    + `自動の確かめが通らなかったので、Stripe には何もしていません（${esc(why)}）。\nStripe の管理画面で、この人の購読が「家勉部 本入部」だけかを確かめてから、期間の終わりにキャンセルしてください。THINKING の契約にはさわらないでください。`);
}

/* やめる（期間の終わりに）。最終確認の画面から、本人が押した時だけ（b.confirm）。理由は REASONS のどれか */
export async function cancel(member, b) {
  if (!b || b.confirm !== 'honnyubu-cancel') throw err('need_confirm');
  const o = await orderOf(member.id);
  if (!o || o.status !== 'paid' || ended(o)) throw err('not_member');
  if (o.cancel_state === 'scheduled' || o.cancel_state === 'needs_admin') { await audit(o, member.id, 'cancel', 'already', {}); return status(member); }   // 重ねて書かない
  // 二重送信の鍵（同じ申込は同時に1つだけ）
  const now = new Date(), since = new Date(now.getTime() - LOCK_MS).toISOString();
  const got = await db('kouza_orders?id=eq.' + o.id + '&cancel_state=is.null&or=(cancel_lock_at.is.null,cancel_lock_at.lt.' + encodeURIComponent(since) + ')',
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ cancel_lock_at: now.toISOString() }) });
  if (!got || !got[0]) { await audit(o, member.id, 'cancel', 'busy', {}); throw err('busy'); }
  const reason = REASONS.includes(b.reason) ? b.reason : 'その他';
  const note = String(b.note || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
  const req = { cancel_reason: reason, cancel_note: note || null, cancel_requested_at: now.toISOString() };
  try {
    if (!(await cancelOn())) { await toAdmin(o, member, 'switch_off', req); return status(member); }
    if (!env('STRIPE_KOUZA_KEY')) { await toAdmin(o, member, 'no_key', req); return status(member); }
    if (!o.stripe_sub || !o.stripe_customer) { await toAdmin(o, member, 'no_saved_ids', req); return status(member); }
    const same = await db('kouza_orders?select=id&stripe_sub=eq.' + encodeURIComponent(o.stripe_sub));
    if (!same || same.length !== 1) { await toAdmin(o, member, 'duplicate_subscription', req); return status(member); }
    let sub;
    try { sub = await stripe('GET', o.stripe_sub); }
    catch (e) { await toAdmin(o, member, 'stripe_get_' + e.message, req); return status(member); }
    const bad = checkSub(sub, o);
    if (bad.length) { await toAdmin(o, member, bad.join(','), req); return status(member); }
    if (!sub.cancel_at_period_end) {
      // 印は申し出ごとに変える（取り消してからもう一度やめた時、Stripe が前の返事を使い回さないように）。同時の二重送信は上の鍵が止める
      let upd;
      try { upd = await stripe('POST', o.stripe_sub, 'cancel_at_period_end=true', 'honbu-cancel-' + o.id + '-' + now.getTime()); }
      catch (e) { await toAdmin(o, member, 'stripe_post_' + e.message, req); return status(member); }   // 書けたか分からない時もスタッフへ
      if (!upd || upd.id !== o.stripe_sub || upd.cancel_at_period_end !== true) { await toAdmin(o, member, 'stripe_post_unexpected', req); return status(member); }
      sub = upd;
    }
    const end = periodEnd(sub) || nextRenew(o.paid_at, o.plan);
    await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ ...req, cancel_state: 'scheduled', cancel_at: end, period_end: end, cancel_done: true, cancel_lock_at: null, updated_at: new Date().toISOString() }) });
    await audit(o, member.id, 'cancel', 'ok', { end });
    const day = end ? new Date(Date.parse(end) + 9 * 3600e3).toISOString().slice(0, 10) : '?';
    await slackSales(`:door: *家勉部の本入部：解約の予約*${o.test ? '（テスト）' : ''}\n申込番号 *${o.app_no}*　${planOf(o) === 'year' ? '年払い' : '月払い'}　終わる日 ${day}\n理由：${esc(reason)}${note ? '　「' + esc(note) + '」' : ''}\nStripe の自動払いは、期間の終わりで止まるようにしました（作業はいりません）。`);
    return status(member);
  } catch (e) {
    console.error('honbu cancel', e.message);
    await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ cancel_lock_at: null }) }).catch(() => {});
    await audit(o, member.id, 'cancel', 'error', { why: String(e.message).slice(0, 80) });
    throw err('server');
  }
}

/* やめるのを取り消す（終わる日の前だけ）。Stripe に予約が入っている時は、同じ確かめを通した時だけ cancel_at_period_end=false に戻す */
export async function uncancel(member, b) {
  if (!b || b.confirm !== 'honnyubu-uncancel') throw err('need_confirm');
  const o = await orderOf(member.id);
  if (!o || o.status !== 'paid' || !o.cancel_requested_at) return status(member);
  const clear = { cancel_requested_at: null, cancel_at: null, cancel_state: null, cancel_done: false, cancel_lock_at: null, updated_at: new Date().toISOString() };
  if (o.cancel_state !== 'scheduled') {   // Stripe には書いていない（管理者の確認待ち）。申し出を取り下げるだけ
    await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify(clear) });
    await audit(o, member.id, 'uncancel', 'ok', { stripe: false });
    await slackSales(`:relieved: *家勉部の本入部：解約の申し出を取り下げました*\n申込番号 *${o.app_no}*\nStripe でまだ何もしていなければ、そのままで大丈夫です。`);
    return status(member);
  }
  if (o.cancel_at && Date.parse(o.cancel_at) <= Date.now()) throw err('ended');
  let sub, ok = false;
  try {
    if ((await cancelOn()) && env('STRIPE_KOUZA_KEY') && o.stripe_sub && o.stripe_customer) {
      sub = await stripe('GET', o.stripe_sub);
      if (!checkSub(sub, o).length) {
        const upd = sub.cancel_at_period_end ? await stripe('POST', o.stripe_sub, 'cancel_at_period_end=false', 'honbu-uncancel-' + o.id + '-' + o.cancel_requested_at) : sub;
        ok = upd && upd.id === o.stripe_sub && upd.cancel_at_period_end === false;
      }
    }
  } catch (e) { console.error('honbu uncancel', e.message); }
  if (!ok) {
    await audit(o, member.id, 'uncancel', 'refused', {});
    await slackSales(`:warning: *家勉部の本入部：解約の取り消しの申し出（確認が必要）*\n申込番号 *${o.app_no}*\n自動の確かめが通らなかったので、Stripe には何もしていません。Stripe の管理画面で「期間の終わりにキャンセル」を取り消してください。`);
    throw err('needs_admin');
  }
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify(clear) });
  await audit(o, member.id, 'uncancel', 'ok', { stripe: true });
  await slackSales(`:relieved: *家勉部の本入部：解約を取り消しました*\n申込番号 *${o.app_no}*\nStripe の自動払いも続くように戻しました。`);
  return status(member);
}
