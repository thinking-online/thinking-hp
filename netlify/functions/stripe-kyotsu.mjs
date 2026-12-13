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
 */
import crypto from 'node:crypto';
import { db } from '../lib/db.mjs';
import { kyotsuOpened } from '../lib/kyotsu-notify.mjs';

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

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const raw = await req.text();
  if (!env('STRIPE_WEBHOOK_SECRET')) { console.error('stripe-kyotsu: STRIPE_WEBHOOK_SECRET がない'); return new Response('no secret', { status: 503 }); }   // 鍵がない時は「偽物」と見分けがつくように別の返事
  if (!verifyStripe(raw, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET'))) return new Response('bad signature', { status: 400 });
  let ev;
  try { ev = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  if (ev.type !== 'checkout.session.completed' && ev.type !== 'checkout.session.async_payment_succeeded') return Response.json({ ok: true, skip: ev.type });
  const s = ev.data && ev.data.object || {};
  if (s.payment_status !== 'paid') return Response.json({ ok: true, skip: 'not_paid' });
  const no = appNoOf(s), yen = s.amount_total, who = (s.customer_details && (s.customer_details.name || s.customer_details.email)) || '';
  try {
    const rows = no ? await db('kyotsu_members?select=*&app_no=eq.' + no) : [];
    const m = rows[0];
    if (!m) { await kyotsuOpened(null, { card: true, unknown: true, no, yen, who, session: s.id }); return Response.json({ ok: true, unknown: true }); }
    if (m.status === 'paid') return Response.json({ ok: true, already: true });
    const at = new Date().toISOString();
    const report = { method: 'card', day: at.slice(0, 10), at, stripe: s.id, yen };
    const r = await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'paid', paid_at: at, pay_method: 'card', report, reported_at: m.reported_at || at }) });
    await kyotsuOpened(r[0], { card: true, yen });
    return Response.json({ ok: true });
  } catch (e) {
    console.error('stripe-kyotsu', e.message);
    return new Response('error', { status: 500 });   // Stripe がしばらくして送り直す
  }
};
