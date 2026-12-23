/**
 * 冬休み合宿の計画の印刷（300円）— 買う・買ったかどうか・印刷ページの通行証
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）。列は supabase/migrations/0058_camp_print.sql。
 * - 1回買えば、冬休みのあいだ（1/6 まで）何回でも印刷できる。形は 1日・期間・15日間（画面 app/ippan/print.html）。
 * - 買うのは Stripe の支払いリンク（settings の camp.printUrl。塾長が Stripe で作って入れる。無い間は「準備中」）。
 *   リンクに client_reference_id=campprint_W番号 をつけて開く。払い終わると Stripe の知らせが
 *   netlify/functions/stripe-kyotsu.mjs に届き、ここの paid() が camp_members.print_paid_at を入れる。
 * - 印刷ページは LINE の外のブラウザで開く（LINE の中では印刷が効かない）。そのために30分だけの通行証を渡す。
 */
import { db, setting } from './db.mjs';
import { issueIppanSession } from './ippan-session.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { tellSold } from './uriage.mjs';
import { CAMP } from './camp.mjs';

export const PRINT_YEN = 300;
export const REF = /^campprint_(W\d{5})$/;
const until = () => Date.parse(CAMP.end);   // 1/7 0時まで

/** 画面に返す形：{ paid, url（買う時に開くリンク。無ければ準備中）, yen } */
export async function info(cm, now = Date.now()) {
  if (cm.juku) return { paid: now < until(), bought: true, url: '', yen: PRINT_YEN, free: true };   // 塾生は無料（塾長 2026/12/23）
  const cfg = await setting('camp', {}).catch(() => ({}));
  const raw = String(cfg && cfg.printUrl || '');
  const url = /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\//.test(raw) ? raw + (raw.indexOf('?') < 0 ? '?' : '&') + 'client_reference_id=campprint_' + cm.code : '';
  return { paid: !!cm.print_paid_at && now < until(), bought: !!cm.print_paid_at, url: now < until() ? url : '', yen: PRINT_YEN };
}

export async function memberPrint(memberId) {
  const r = await db('camp_members?select=member_id,code,pen_name,level,print_paid_at,juku&member_id=eq.' + encodeURIComponent(memberId));
  return r && r[0];
}

/** 印刷ページの通行証（30分）。買っていない・冬休みが終わった時は断る */
export async function token(memberId, now = Date.now()) {
  const cm = await memberPrint(memberId);
  if (!cm || !(cm.print_paid_at || cm.juku)) { const e = new Error('not_paid'); e.code = 'not_paid'; throw e; }
  if (now >= until()) { const e = new Error('locked'); e.code = 'locked'; throw e; }
  return issueIppanSession(memberId, { ttl: 1800 }).token;
}

const slackEsc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Stripe の知らせ（checkout.session.completed）。client_reference_id が campprint_W番号 の時だけ呼ばれる */
export async function paid(s) {
  const m = REF.exec(String(s.client_reference_id || '')), code = m && m[1], yen = Number(s.amount_total || 0);
  const who = (s.customer_details && (s.customer_details.name || s.customer_details.email)) || '';
  const rows = code ? await db('camp_members?select=member_id,code,pen_name,level,print_paid_at,print_stripe&code=eq.' + code) : [];
  const cm = rows[0];
  if (!cm) {
    await slackSales(':warning: 家勉部：冬休み合宿の計画の印刷が払われましたが、合宿の番号が見つかりません\n番号 ' + slackEsc(code) + '　金額：' + yen.toLocaleString('ja-JP') + '円　名前・メール：' + slackEsc(who) + '\nStripe の入金一覧で確かめてください。');
    return { ok: true, unknown: true };
  }
  if (cm.print_paid_at) {
    if (cm.print_stripe !== s.id) await slackSales(':warning: 家勉部：計画の印刷を、もう買っている人がもう1回払いました（2回払いの可能性）\n' + cm.code + '　金額：' + yen.toLocaleString('ja-JP') + '円　名前・メール：' + slackEsc(who) + '\nStripe の入金一覧で確かめて、2回目の分を返金してください。');
    return { ok: true, already: true };
  }
  const r = await db('camp_members?code=eq.' + code + '&print_paid_at=is.null', { method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ print_paid_at: new Date().toISOString(), print_stripe: s.id }) });
  if (!r || !r[0]) return { ok: true, already: true };
  await tellSold({ item: '計画の印刷', yen, name: cm.pen_name, lv: cm.level, lines: ['番号　*' + cm.code + '*', '支払い　カード', '名前・メール　' + slackEsc(who || 'なし')],
    warn: yen !== PRINT_YEN ? ['値段が ' + PRINT_YEN + '円と違います。Stripe の値段の設定を確かめてください。'] : [], text: '家勉部：冬休み合宿の計画の印刷が売れました　+' + yen.toLocaleString('ja-JP') + '円　' + cm.code });
  return { ok: true };
}
