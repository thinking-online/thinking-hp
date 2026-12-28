/**
 * 家勉部の有料講座：保護者のお支払いページ（/app/ippan/shiharai/#申込番号-鍵。ログインなし）。2026/12/23（塾長）
 *
 * 流れ：子どもの申込の画面で「保護者の方に送る」→ リンク（申込番号＋鍵）→ 保護者が開く（look）→ 払うボタン（go）→ Stripe
 *       → 今ある Webhook（kouza.mjs の paid）で子どもの講座が開く。Stripe の側は何も変えない（同じ支払いリンク・同じ client_reference_id）。
 * 鍵：申込番号にサーバーの秘密で印を押した物。推測できない・どこにも保存しない。リンクでは # の後ろに置くので、サーバーの記録にも残らない。
 * 見せる物：呼び名・申込番号・講座・値段だけ（本名・LINE の名前・学校・メールは出さない）。
 * 払う先はサーバーが決める。URL は開いた時には渡さず、押した時に状態をもう一度見てから渡す（払い済み・受付前・取り消し・止めた人には渡さない）。
 */
import crypto from 'node:crypto';
import { db } from './db.mjs';
import { COURSES, view, paidMap, ended, goMark } from './kouza.mjs';
import { nextRenew } from './honbu.mjs';
import { codeOf } from './uni.mjs';

const T = globalThis.DAIGAKU_IRAI;   // kouza.mjs が読みこむ表
const env = k => (globalThis.process && process.env[k]) || '';
const bad = () => Object.assign(new Error('bad_link'), { code: 'bad_link' });

export function keyOf(no) {
  const secret = env('KOUZA_PAY_SECRET') || (JSON.parse(env('SUPABASE_JWT_PRIVATE_KEY') || '{}').d || '');
  if (!secret) throw new Error('no secret');
  return crypto.createHmac('sha256', 'kouza-oya|' + secret).update(String(no)).digest('hex').slice(0, 32);   // 英数字だけ（- や _ で終わると、LINE でリンクが途中で切れる）
}

async function orderOf(b) {
  const n = String(b.n || ''), k = String(b.k || '');
  if (!/^K\d{6}$/.test(n) || !/^[0-9a-f]{32}$/.test(k)) throw bad();
  if (!crypto.timingSafeEqual(Buffer.from(keyOf(n)), Buffer.from(k))) throw bad();   // 鍵が合うまで、データベースは見ない
  const r = await db('kouza_orders?select=*,ippan_members(id,nickname,tester,stopped)&app_no=eq.' + n), o = r && r[0];
  if (!o || !o.ippan_members || o.ippan_members.stopped || !COURSES[o.kouza] || COURSES[o.kouza].group) throw bad();
  return { o, m: { id: o.member_id, nickname: o.ippan_members.nickname, tester: o.ippan_members.tester } };
}

/* ページの中身（支払いの URL は入れない） */
async function page({ o, m }) {
  const v = await view(m, o.kouza), g = COURSES[o.kouza].grants, have = g ? await paidMap(m.id) : {};
  const paid = v.status === 'paid', bu = o.kouza === 'honnyubu';
  return {
    kouza: o.kouza, name: v.name, deliver: v.deliver, appNo: o.app_no, nick: String(m.nickname || '').slice(0, 20), price: v.price,
    status: v.status, open: v.open && v.status === 'applied', test: v.test, pre: v.pre,
    plans: (v.plans || []).map(p => ({ plan: p.plan, label: p.label, price: p.price })),
    nen: v.cid ? T.nenT(T.ys((globalThis.DAIGAKU.chumon.find(x => x.id === v.cid) || {}).kaisetsu)) || undefined : undefined,   // 20セット以外：入っている徹底解説の年度（支払いの前に見せる）
    going: goMark(o) === 'self',                                                    // 子どもの側が、いま支払いの画面を開いているかもしれない
    uni: paid && COURSES[o.kouza].dai && !COURSES[o.kouza].irai ? await codeOf(o.kouza) || undefined : undefined,   // 学部のページの番号（お子さまに送る文のアドレス）
    has: paid ? [] : (g || []).filter(k => have[k]).map(k => COURSES[k].name),       // セットの中で、もう持っている講座
    plan: paid && bu ? o.plan || 'month' : '', renewAt: paid && bu && !o.cancel_requested_at && !ended(o) ? o.period_end || nextRenew(o.paid_at, o.plan) : null,
  };
}
export async function look(b) { return page(await orderOf(b)); }

/* 払うボタン：状態をもう一度見てから、支払いの URL を渡す。払えない時は、いまの中身だけを返す（画面が描き直す） */
export async function go(b) {
  const x = await orderOf(b), v = await view(x.m, x.o.kouza);
  const p = v.plans ? v.plans.find(q => q.plan === String(b.plan || '')) : null, url = v.status === 'applied' && v.open ? (v.plans ? p && p.cardUrl : v.cardUrl) : '';
  if (!url) return { oya: await page(x) };
  await db('kouza_orders?id=eq.' + x.o.id + '&status=eq.applied', { method: 'PATCH', body: JSON.stringify({ go_at: new Date().toISOString(), go_by: 'oya' }) });
  return { url };
}
