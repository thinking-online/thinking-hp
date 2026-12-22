/**
 * 共通テスト講座：カード払い（Stripe）の知らせの受け口 — POST /.netlify/functions/stripe-kyotsu
 *
 * Stripe の支払いリンクには、画面から client_reference_id=申込番号 をつけて渡している。
 * 払い終わると Stripe がここへ checkout.session.completed を送ってくる → 申込番号の人を「入金確認済み」にして講座を開く。
 * スタッフの作業はいらない（振込は今までどおり、スタッフが画面で「入金確認」）。
 *
 * 必要な環境変数：STRIPE_WEBHOOK_SECRET（Stripe の Webhook の署名シークレット whsec_...。無ければ何もしない）
 *                 SLACK_SALES_WEBHOOK_URL（あれば、開いたことを知らせる）
 * 同じ知らせが2回来ても、2回目は何もしない（もう paid なら終わり）。
 * Stripe のカード払いは、共通テスト講座以外（ほかの講座・個別の請求など）もここに届く。
 * 申込番号がなく、金額も講座の値段（price / priceLate）と違う時は、講座の話にせず「クレジット決済がありました」とだけ知らせる。
 * 家勉部の英単語帳（ほかの学年の1冊・client_reference_id が wordbook_W番号_冊）は netlify/lib/words.mjs の paid() へ渡す（2026/12/21）。
 * 家勉部の冬休み合宿の計画の印刷（client_reference_id が campprint_W番号）は、講座の話にせず netlify/lib/camp-print.mjs へ渡す（2026/12/21）。
 *
 * 家勉部の有料講座（2026/12/21）：client_reference_id が「kz-講座-申込番号」の支払いは netlify/lib/kouza.mjs の paid() へ渡す（共通テスト講座の処理は通らない）。
 * テスト環境の支払い：STRIPE_WEBHOOK_SECRET_TEST（テスト環境の Webhook の署名シークレット）があれば受ける。家勉部の講座の分だけで、
 *   それも確かめる人（塾長の LINE）の申込だけを開く。共通テスト講座はテストの支払いでは何もしない。
 */
import crypto from 'node:crypto';
import { db, setting } from '../lib/db.mjs';
import { kyotsuOpened, slackSales, cardPaidOther } from '../lib/kyotsu-notify.mjs';
import * as CampPrint from '../lib/camp-print.mjs';
import * as Words from '../lib/words.mjs';
import * as Kouza from '../lib/kouza.mjs';

const slackEsc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const env = k => (globalThis.process && process.env[k]) || '';

export function verifyStripe(raw, header, secret, now = Date.now()) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(String(header).split(',').map(x => x.split('=')).filter(x => x.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const t = parseInt(parts.t);
  if (!t || Math.abs(now / 1000 - t) > 600) return false;
  const want = crypto.createHmac('sha256', secret).update(t + '.' + raw).digest('hex');
  const got = String(header).split(',').filter(x => x.trim().startsWith('v1=')).map(x => x.trim().slice(3));
  return got.some(g => g.length === want.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(want)));
}

/* 申込番号：client_reference_id か、支払い画面の入力欄（カスタムフィールド）の5けた */
export function appNoOf(s) {
  const c = String(s.client_reference_id || '').trim();
  if (/^\d{5}$/.test(c)) return c;
  for (const f of s.custom_fields || []) {
    const v = String((f.numeric && f.numeric.value) || (f.text && f.text.value) || '').replace(/\D/g, '');
    if (/^\d{5}$/.test(v)) return v;
  }
  return '';
}

/* 共通テスト講座の値段か（設定 kyotsu_pay の price / priceLate）。読めない時は講座の扱いにする（見落とさないため） */
export function isKyotsuYen(yen, c) {
  const list = [c && c.price, c && c.priceLate].map(Number).filter(n => n > 0);
  return list.length ? list.includes(Number(yen)) : true;
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const raw = await req.text();
  if (!env('STRIPE_WEBHOOK_SECRET')) { console.error('stripe-kyotsu: STRIPE_WEBHOOK_SECRET がない'); return new Response('no secret', { status: 503 }); }   // 鍵がない時は「偽物」と見分けがつくように別の返事
  const sig = req.headers.get('stripe-signature');
  const live = verifyStripe(raw, sig, env('STRIPE_WEBHOOK_SECRET'));
  const test = !live && !!env('STRIPE_WEBHOOK_SECRET_TEST') && verifyStripe(raw, sig, env('STRIPE_WEBHOOK_SECRET_TEST'));
  if (!live && !test) return new Response('bad signature', { status: 400 });
  let ev;
  try { ev = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  if (ev.type === 'customer.subscription.updated') {   // 家勉部の本入部の解約の予約・期間をそろえる（台帳にある購読だけ。ほかは何もしない）。Webhook にこのイベントを足すのは塾長の確認の後
    try { return Response.json(await Kouza.subUpdated(ev.data && ev.data.object, live && ev.livemode !== false)); }
    catch (e) { console.error('stripe kouza sub updated', e.message); return new Response('error', { status: 500 }); }
  }
  if (ev.type === 'customer.subscription.deleted') {   // 家勉部の本入部（毎月払い）をやめた。ほかの継続は kouza.mjs が何もしない
    try { return Response.json(await Kouza.subEnded(ev.data && ev.data.object, live && ev.livemode !== false)); }
    catch (e) { console.error('stripe kouza sub', e.message); return new Response('error', { status: 500 }); }
  }
  if (ev.type !== 'checkout.session.completed' && ev.type !== 'checkout.session.async_payment_succeeded') return Response.json({ ok: true, skip: ev.type });
  const s = ev.data && ev.data.object || {};
  if (s.payment_status !== 'paid') return Response.json({ ok: true, skip: 'not_paid' });
  // 家勉部の有料講座（kz-…）。本番の鍵で確かめた支払いでも ev.livemode が false ならテストとして扱う
  if (String(s.client_reference_id || '').startsWith('kz-')) {
    try { return Response.json(await Kouza.paid(s, live && ev.livemode !== false)); }
    catch (e) { console.error('stripe kouza', e.message); return new Response('error', { status: 500 }); }   // Stripe がしばらくして送り直す
  }
  if (!live || ev.livemode === false) return Response.json({ ok: true, skip: 'test' });   // 共通テスト講座はテストの支払いでは何もしない
  if (Words.REF.test(String(s.client_reference_id || ''))) {   // 家勉部：英単語帳（ほかの学年の1冊・500円）
    try { return Response.json(await Words.paid(s)); } catch (e) { console.error('stripe wordbook', e.message); return new Response('error', { status: 500 }); }
  }
  if (CampPrint.REF.test(String(s.client_reference_id || ''))) {   // 家勉部：冬休み合宿の計画の印刷（300円）
    try { return Response.json(await CampPrint.paid(s)); } catch (e) { console.error('stripe camp print', e.message); return new Response('error', { status: 500 }); }
  }
  const no = appNoOf(s), yen = s.amount_total, who = (s.customer_details && (s.customer_details.name || s.customer_details.email)) || '';
  try {
    const rows = no ? await db('kyotsu_members?select=*&app_no=eq.' + no) : [];
    const m = rows[0];
    if (!m) {
      let c = null;
      try { c = { price: 19800, ...((await setting('kyotsu_pay', null)) || {}) }; } catch { /* 読めなければ講座の扱い */ }
      if (!no && c && !isKyotsuYen(yen, c)) { await cardPaidOther({ yen, who }); return Response.json({ ok: true, other: true }); }
      await kyotsuOpened(null, { card: true, unknown: true, no, yen, who, session: s.id });
      return Response.json({ ok: true, unknown: true });
    }
    if (m.status === 'paid') {
      // 同じ支払いの知らせが2回来た時は何もしない。別の支払い（2回払ってしまった）なら、返金のためにスタッフへ知らせる
      if (!(m.report && m.report.stripe === s.id)) await slackSales(':warning: 共通テスト講座：もう開いている人から、もう1回カード払いがありました（2回払いの可能性）\n'
        + `申込番号 *${m.app_no}*　${slackEsc(m.name)}　金額：${Number(yen || 0).toLocaleString('ja-JP')}円　名前・メール：${slackEsc(who)}\n`
        + 'Stripe の入金一覧で確かめて、2回目の分を返金してください。');
      return Response.json({ ok: true, already: true });
    }
    const at = new Date().toISOString();
    const report = { method: 'card', day: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), at, stripe: s.id, yen };   // day は日本の日付
    // status が paid でない時だけ書きかえる（同じ知らせが同時に2つ来ても、開く処理と通知は1回だけ）
    const r = await db('kyotsu_members?id=eq.' + m.id + '&status=neq.paid', { method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'paid', paid_at: at, pay_method: 'card', report, reported_at: m.reported_at || at }) });
    if (!r || !r[0]) return Response.json({ ok: true, already: true });
    await kyotsuOpened(r[0], { card: true, yen });
    return Response.json({ ok: true });
  } catch (e) {
    console.error('stripe-kyotsu', e.message);
    return new Response('error', { status: 500 });   // Stripe がしばらくして送り直す
  }
};
