// 家勉部の本入部（月額980円・年額9,800円）の解約が、オンライン塾THINKINGの契約や他人の購読に絶対に書きこまないことを確かめる（塾長の指示 2026/12/22）。
// 使い方：node scripts/check-honbu-cancel.mjs
// データベース・Stripe・Slack はすべて「にせ物」。本物の Stripe・本番の顧客には何も送らない。
// にせの Stripe は、届いた呼び出し（GET・POST）を全部記録し、「許された本入部だけに POST が1回」「断る時は POST が0回」を数えて確かめる。
import crypto from 'node:crypto';

const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
process.env.SUPABASE_JWT_PRIVATE_KEY = JSON.stringify({ ...privateKey.export({ format: 'jwk' }), kid: 'test-kid' });
process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SECRET_KEY = 'x';
process.env.SLACK_SALES_WEBHOOK_URL = 'https://hooks.slack.com/services/x';
process.env.STRIPE_KOUZA_KEY = 'rk_test_fake';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_live';

/* ---------- 本入部と THINKING の値段（THINKING の値段はにせの番号。本物の番号はここに書かない） ---------- */
const HP = { id: 'price_1Up6u0C5AzZm9R54L1S3xqsj', product: 'prod_VqoXVQ8jTlrjcN', currency: 'jpy', unit_amount: 980, recurring: { interval: 'month', interval_count: 1 } };
const HPY = { id: 'price_1UpL3ZC5AzZm9R54dEXmoXfR', product: 'prod_VqoXVQ8jTlrjcN', currency: 'jpy', unit_amount: 9800, recurring: { interval: 'year', interval_count: 1 } };
const THINKING = { id: 'price_thinking_monthly_fake', product: 'prod_thinking_fake', currency: 'jpy', unit_amount: 33000, recurring: { interval: 'month', interval_count: 1 } };
const END = Math.floor(Date.now() / 1000) + 20 * 86400;
const sub = (id, cus, prices, over = {}) => ({ object: 'subscription', id, customer: cus, livemode: true, status: 'active', currency: 'jpy', cancel_at_period_end: false, cancel_at: null, schedule: null,
  current_period_end: END, items: { has_more: false, data: prices.map((p, i) => ({ id: 'si_' + id + i, price: { ...p, recurring: { ...p.recurring } }, quantity: 1, current_period_end: END })) }, ...over });

/* ---------- にせのデータベース（PostgREST の使う所だけ） ---------- */
let orders = [], auditLog = [], slack = [], stripeCalls = [], subs = {}, failGet = new Set(), failPost = new Set(), dbPaths = [];
const idem = new Map();
let cancelSwitch = true;   // settings の kouza_pay.cancel（塾長の OK のスイッチ）
const members = {};
function match(o, k, v) {
  const [op, ...r] = v.split('.'), val = r.join('.');
  if (op === 'eq') return String(o[k] == null ? '' : o[k]) === val;
  if (op === 'neq') return String(o[k]) !== val;
  if (op === 'is') return val === 'null' ? o[k] == null : false;
  if (op === 'lt') return o[k] != null && o[k] < val;
  throw new Error('filter ' + v);
}
function filt(rows, q) {
  return rows.filter(o => [...q.entries()].every(([k, v]) => {
    if (k === 'select' || k === 'order') return true;
    if (k === 'or') return v.replace(/^\(|\)$/g, '').split(',').some(c => { const [kk, ...rest] = c.split('.'); return match(o, kk, rest.join('.')); });
    return match(o, k, v);
  }));
}
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), m = init.method || 'GET';
  const R = (d, st = 200) => new Response(d == null ? '' : JSON.stringify(d), { status: st });
  if (url.startsWith('https://hooks')) { slack.push(JSON.parse(init.body).text); return R({}); }
  if (u.host === 'api.stripe.com') {
    const id = decodeURIComponent(u.pathname.split('/').pop());
    stripeCalls.push({ m, id, body: init.body || '', idem: (init.headers || {})['Idempotency-Key'] || '' });
    if (m === 'GET') { if (failGet.has(id)) return R({ error: { code: 'api_error' } }, 500); return subs[id] ? R(subs[id]) : R({ error: { code: 'resource_missing' } }, 404); }
    if (m === 'POST') {
      if (failPost.has(id)) return R({ error: { code: 'api_error' } }, 500);
      const ik = (init.headers || {})['Idempotency-Key']; if (ik && idem.has(ik)) return R(idem.get(ik));   // 本物と同じ：同じ印には、実行せず前の返事を返す
      const s = subs[id]; if (!s) return R({ error: { code: 'resource_missing' } }, 404);
      const v = /cancel_at_period_end=(true|false)/.exec(init.body); s.cancel_at_period_end = v[1] === 'true';
      if (ik) idem.set(ik, JSON.parse(JSON.stringify(s)));
      return R(s);
    }
  }
  const path = u.pathname.replace('/rest/v1/', ''), q = u.searchParams;
  dbPaths.push(m + ' ' + path);
  if (path === 'settings') return R(cancelSwitch === null ? [] : [{ value: { live: {}, cancel: cancelSwitch } }]);
  if (path === 'kouza_audit') { auditLog.push(JSON.parse(init.body)); return R(null, 201); }
  if (path === 'ippan_members') { const id = (q.get('id') || '').replace(/^eq\./, ''); return R(members[id] ? [members[id]] : []); }
  if (path === 'kouza_orders') {
    const rows = filt(orders, q);
    if (m === 'GET') return R(rows.map(o => ({ ...o })));
    if (m === 'PATCH') { const b = JSON.parse(init.body); rows.forEach(o => Object.assign(o, b)); return R(rows.map(o => ({ ...o }))); }
  }
  return R([]);
};

const HB = await import(new URL('../netlify/lib/honbu.mjs', import.meta.url).href);
const K = await import(new URL('../netlify/lib/kouza.mjs', import.meta.url).href);
const IPPAN = (await import(new URL('../netlify/functions/ippan.mjs', import.meta.url).href)).default;
const STRIPE_HOOK = (await import(new URL('../netlify/functions/stripe-kyotsu.mjs', import.meta.url).href)).default;
const { issueIppanSession } = await import(new URL('../netlify/lib/ippan-session.mjs', import.meta.url).href);

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK ' : 'NG ') + msg); if (!c) fails++; };
const posts = () => stripeCalls.filter(c => c.m === 'POST');
let n = 0;
/* 1人分の会員・申込・Stripe の購読を作る */
function person(o = {}, s = null) {
  const id = 'm' + (++n);
  members[id] = { id, nickname: 'てすと' + n, line_name: 'L', tester: false, stopped: false, onboarded_at: 'x' };
  const row = { id: 'o' + n, member_id: id, kouza: 'honnyubu', app_no: 'K' + String(100000 + n), status: 'paid', plan: 'month', test: false,
    paid_at: new Date(Date.now() - 10 * 86400e3).toISOString(), stripe_sub: 'sub_hp_' + n, stripe_customer: 'cus_' + n, cancel_state: null, cancel_lock_at: null, cancel_requested_at: null, ...o };
  orders.push(row);
  subs[row.stripe_sub] = s || sub(row.stripe_sub, row.stripe_customer, [HP]);
  return { member: { id, tester: false }, row };
}
const reset = () => { stripeCalls = []; };
const CONFIRM = { reason: '忙しくなった', confirm: 'honnyubu-cancel' };
async function tryCancel(member, b = CONFIRM) { try { return { v: await HB.cancel(member, b) }; } catch (e) { return { e: e.code || e.message }; } }

/* ===== 1. 許された本入部（月額980円・お客さん一致）：POST がちょうど1回 ===== */
{
  reset(); const { member, row } = person();
  const r = await tryCancel(member);
  const p = posts();
  ok(p.length === 1 && p[0].id === row.stripe_sub && p[0].body === 'cancel_at_period_end=true', '許された本入部：その購読に cancel_at_period_end=true を1回だけ');
  ok(p[0].idem.startsWith('honbu-cancel-' + row.id + '-'), 'Stripe に同じ書きこみを2回しない印（Idempotency-Key）を付ける');
  ok(!/cancel=|prorat|invoice_now|delete/i.test(p[0].body) && stripeCalls.every(c => c.m !== 'DELETE'), '即時の解約・返金・削除の呼び出しはしない');
  ok(row.cancel_state === 'scheduled' && row.cancel_at === new Date(END * 1000).toISOString() && r.v.cancel && r.v.cancel.state === 'scheduled', '台帳：解約の予約・終わる日（払った期間の終わり）');
  ok(row.status === 'paid' && (await K.paidMap(member.id)).honnyubu === true, '終わる日までは本入部のまま');
  ok(auditLog.some(a => a.order_id === row.id && a.action === 'cancel' && a.result === 'ok'), '監査ログに残る');
}
/* ===== 2. 同じお客さんに THINKING の購読もある：THINKING の購読には何も呼ばない ===== */
{
  reset(); const { member, row } = person();
  subs.sub_thinking_same = sub('sub_thinking_same', row.stripe_customer, [THINKING]);
  await tryCancel(member);
  ok(stripeCalls.every(c => c.id === row.stripe_sub), '同じお客さんの THINKING の購読には GET も POST もしない');
  ok(posts().length === 1 && subs.sub_thinking_same.cancel_at_period_end === false, '本入部だけが予約になり、THINKING の購読はそのまま');
}
/* ===== 3. 同じメールの別のお客さん（台帳のお客さんと Stripe の購読のお客さんが違う）：断る ===== */
{
  reset(); const { member, row } = person({}, null);
  subs[row.stripe_sub].customer = 'cus_other_same_email';
  const r = await tryCancel(member);
  ok(posts().length === 0 && row.cancel_state === 'needs_admin' && r.v.cancel.state === 'needs_admin', 'お客さんが違う：POST 0回・管理者の確認へ');
  ok(slack.some(x => x.includes(row.app_no) && x.includes('確認が必要')), 'Slack にスタッフの確認を頼む');
}
/* ===== 4. ブラウザから他人の購読・お客さん・講座・番号を送っても使わない（改ざん） ===== */
{
  reset(); const a = person(), b = person();
  await tryCancel(a.member, { ...CONFIRM, subscription: b.row.stripe_sub, subscription_id: b.row.stripe_sub, customer: b.row.stripe_customer, kouza: 'daigaku', client_reference_id: 'kz-honnyubu-' + b.row.app_no, email: 'x@example.com', member_id: b.member.id });
  ok(posts().length === 1 && posts()[0].id === a.row.stripe_sub, '改ざん：送った他人の番号は使わず、本人の購読だけ');
  ok(stripeCalls.every(c => c.id !== b.row.stripe_sub) && b.row.cancel_state === null && subs[b.row.stripe_sub].cancel_at_period_end === false, '他人の購読には何も呼ばない');
  reset(); const nobody = { id: 'm_none', tester: false };
  const r = await tryCancel(nobody, { ...CONFIRM, subscription: b.row.stripe_sub });
  ok(r.e === 'not_member' && stripeCalls.length === 0, '本入部していない人が他人の購読の番号を送っても：断る・呼び出し0回');
}
/* ===== 5. 台帳の購読が THINKING だけの契約だった：断る ===== */
{
  reset(); const { member, row } = person();
  subs[row.stripe_sub] = sub(row.stripe_sub, row.stripe_customer, [THINKING]);
  await tryCancel(member);
  ok(posts().length === 0 && row.cancel_state === 'needs_admin', 'THINKING だけの購読：POST 0回・管理者の確認へ');
}
/* ===== 6. 本入部と THINKING が混ざった購読：断る ===== */
{
  reset(); const { member, row } = person();
  subs[row.stripe_sub] = sub(row.stripe_sub, row.stripe_customer, [HP, THINKING]);
  await tryCancel(member);
  ok(posts().length === 0 && row.cancel_state === 'needs_admin', '混ざった購読：POST 0回');
  reset(); const x = person(); subs[x.row.stripe_sub] = sub(x.row.stripe_sub, x.row.stripe_customer, [HP, HP]);
  await tryCancel(x.member); ok(posts().length === 0 && x.row.cancel_state === 'needs_admin', '本入部が2つ重なった購読：POST 0回');
  reset(); const y = person(); subs[y.row.stripe_sub].items.has_more = true;
  await tryCancel(y.member); ok(posts().length === 0, '項目が全部見えない購読（has_more）：POST 0回');
}
/* ===== 7. 値段・商品・通貨・周期・金額・数量・状態・本番かどうか・予定つき が1つでも違う：断る ===== */
for (const [name, change] of [
  ['Price ID が違う', s => { s.items.data[0].price.id = 'price_other'; }],
  ['Product ID が違う', s => { s.items.data[0].price.product = 'prod_other'; }],
  ['通貨が違う', s => { s.items.data[0].price.currency = 'usd'; }],
  ['周期が年', s => { s.items.data[0].price.recurring.interval = 'year'; }],
  ['周期が2か月ごと', s => { s.items.data[0].price.recurring.interval_count = 2; }],
  ['金額が違う', s => { s.items.data[0].price.unit_amount = 9800; }],
  ['数量が2', s => { s.items.data[0].quantity = 2; }],
  ['状態が past_due', s => { s.status = 'past_due'; }],
  ['状態が canceled', s => { s.status = 'canceled'; }],
  ['テスト環境の購読（本番の申込）', s => { s.livemode = false; }],
  ['予定（スケジュール）つき', s => { s.schedule = 'sub_sched_1'; }],
  ['別の日に止める設定が入っている', s => { s.cancel_at = END - 86400; }],
  ['購読の番号が台帳と違う', s => { s.id = 'sub_other'; }],
]) {
  reset(); const { member, row } = person(); change(subs[row.stripe_sub]);
  await tryCancel(member);
  ok(posts().length === 0 && row.cancel_state === 'needs_admin', name + '：POST 0回・管理者の確認へ');
}
/* ===== 8. 未ログイン・ほかのサイトから・最終確認の印なし ===== */
{
  reset(); const { member, row } = person();
  const call = (headers, body) => IPPAN(new Request('https://thinking-online.com/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  let res = await call({}, { op: 'honbu_cancel', ...CONFIRM });
  ok(res.status === 401 && stripeCalls.length === 0, '未ログイン：401・呼び出し0回');
  res = await call({ Authorization: 'Bearer abc.def.ghi' }, { op: 'honbu_cancel', ...CONFIRM });
  ok(res.status === 401 && stripeCalls.length === 0, 'にせの通行証：401・呼び出し0回');
  const tok = issueIppanSession(member.id).token;
  res = await call({ Authorization: 'Bearer ' + tok, Origin: 'https://evil.example' }, { op: 'honbu_cancel', ...CONFIRM });
  ok(res.status === 403 && stripeCalls.length === 0, 'ほかのサイトから送られた：403・呼び出し0回');
  res = await call({ Authorization: 'Bearer ' + tok, Origin: 'https://thinking-online.com' }, { op: 'honbu_cancel', reason: '忙しくなった' });
  ok(res.status === 400 && (await res.json()).error === 'need_confirm' && stripeCalls.length === 0, '最終確認の印が無い：断る・呼び出し0回');
  res = await call({ Authorization: 'Bearer ' + tok, Origin: 'https://thinking-online.com' }, { op: 'honbu_cancel', ...CONFIRM, subscription: 'sub_thinking_same' });
  ok(res.status === 200 && posts().length === 1 && posts()[0].id === row.stripe_sub, '受け口から本人が押した時：本人の本入部だけに POST 1回');
}
/* ===== 9. 二重送信（同時に2回押す）：POST は1回だけ ===== */
{
  reset(); const { member, row } = person();
  const rs = await Promise.all([tryCancel(member), tryCancel(member), tryCancel(member)]);
  ok(posts().length === 1, '同時に3回押しても POST は1回だけ');
  ok(rs.filter(r => r.e === 'busy').length >= 1 && row.cancel_state === 'scheduled', 'ほかは「手続き中」で止まる');
  reset(); const again = await tryCancel(member);
  ok(stripeCalls.length === 0 && again.v.cancel.state === 'scheduled', 'あとからもう1回押しても：呼び出し0回・終わる日を出す');
}
/* ===== 10. Stripe でもう予約済み：書かずに終わる日をそろえる ===== */
{
  reset(); const { member, row } = person(); subs[row.stripe_sub].cancel_at_period_end = true;
  await tryCancel(member);
  ok(posts().length === 0 && row.cancel_state === 'scheduled' && row.cancel_at, 'もう予約済み：POST 0回・終わる日を表示');
}
/* ===== 11. Stripe がうまく答えない：止めて管理者へ ===== */
{
  reset(); const a = person(); failGet.add(a.row.stripe_sub);
  await tryCancel(a.member); ok(posts().length === 0 && a.row.cancel_state === 'needs_admin', '購読を読めない：POST 0回・管理者の確認へ');
  reset(); const b = person(); failPost.add(b.row.stripe_sub);
  await tryCancel(b.member); ok(posts().length === 1 && b.row.cancel_state === 'needs_admin', '書きこみが失敗：やり直さず管理者の確認へ（POST は試みた1回だけ）');
  reset(); const c = person(); delete subs[c.row.stripe_sub];
  await tryCancel(c.member); ok(posts().length === 0 && c.row.cancel_state === 'needs_admin', '購読が見つからない：POST 0回');
}
/* ===== 12. 鍵が無い・番号が残っていない・同じ購読が2人：断る ===== */
{
  reset(); const a = person(); delete process.env.STRIPE_KOUZA_KEY;
  await tryCancel(a.member); ok(stripeCalls.length === 0 && a.row.cancel_state === 'needs_admin', '鍵が無い：呼び出し0回・管理者の確認へ');
  process.env.STRIPE_KOUZA_KEY = 'rk_test_fake';
  reset(); const c = person({ stripe_customer: null });
  await tryCancel(c.member); ok(stripeCalls.length === 0 && c.row.cancel_state === 'needs_admin', 'お客さんの番号が残っていない：呼び出し0回');
  reset(); const d = person(); const e2 = person({ stripe_sub: d.row.stripe_sub, stripe_customer: d.row.stripe_customer });
  await tryCancel(d.member); ok(stripeCalls.length === 0 && d.row.cancel_state === 'needs_admin', '同じ購読が2つの申込にある：呼び出し0回');
  reset(); const f = person({ status: 'canceled' });
  const r = await tryCancel(f.member); ok(r.e === 'not_member' && stripeCalls.length === 0, '本入部が終わっている人：断る・呼び出し0回');
}
/* ===== 12-1. 年払い（年額9,800円。塾長 2026/12/22）：本人の年払いの購読だけ。払い方が食いちがう時・ほかの契約は書かない ===== */
{
  const year = (over = {}) => { const p = person({ plan: 'year', ...over }); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HPY], { current_period_end: END + 300 * 86400 }); return p; };
  reset(); slack = []; const a = year();
  subs.sub_thinking_y = sub('sub_thinking_y', a.row.stripe_customer, [THINKING]);
  await tryCancel(a.member);
  ok(posts().length === 1 && posts()[0].id === a.row.stripe_sub && posts()[0].body === 'cancel_at_period_end=true' && stripeCalls.every(c => c.id === a.row.stripe_sub), '年払い：本人の年払いの購読だけに1回。同じお客さんの THINKING は呼ばない');
  ok(a.row.cancel_state === 'scheduled' && a.row.cancel_at === new Date((END + 300 * 86400) * 1000).toISOString() && (await K.paidMap(a.member.id)).honnyubu === true, '年払い：払った1年の終わりまで本入部のまま');
  ok(slack.some(x => x.includes(a.row.app_no) && x.includes('年払い') && !x.includes('月払い')), '年払い：Slack に年払いと出る');
  reset(); await HB.uncancel(a.member, { confirm: 'honnyubu-uncancel' });
  ok(posts().length === 1 && posts()[0].body === 'cancel_at_period_end=false' && a.row.cancel_state === null, '年払い：取り消しも本人の購読だけに1回');
  for (const [name, make] of [
    ['申込は年払い・Stripe は月払い', () => { const p = year(); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HP]); return p; }],
    ['申込は月払い・Stripe は年払い', () => { const p = person(); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HPY]); return p; }],
    ['払い方の記録が無い・Stripe は年払い', () => { const p = person({ plan: null }); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HPY]); return p; }],
    ['年払いと THINKING が混ざった購読', () => { const p = year(); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HPY, THINKING]); return p; }],
    ['年払いと月払いが両方入った購読', () => { const p = year(); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [HPY, HP]); return p; }],
    ['年払いの申込の購読が THINKING だけ', () => { const p = year(); subs[p.row.stripe_sub] = sub(p.row.stripe_sub, p.row.stripe_customer, [THINKING]); return p; }],
    ['年払いで Price ID だけ違う', () => { const p = year(); subs[p.row.stripe_sub].items.data[0].price.id = 'price_other'; return p; }],
    ['年払いで商品が違う', () => { const p = year(); subs[p.row.stripe_sub].items.data[0].price.product = 'prod_other'; return p; }],
    ['年払いで金額が違う', () => { const p = year(); subs[p.row.stripe_sub].items.data[0].price.unit_amount = 980; return p; }],
    ['年払いでお客さんが違う', () => { const p = year(); subs[p.row.stripe_sub].customer = 'cus_zzz'; return p; }],
  ]) {
    reset(); const p = make(); await tryCancel(p.member);
    ok(posts().length === 0 && p.row.cancel_state === 'needs_admin', name + '：POST 0回・管理者の確認へ');
  }
  reset(); cancelSwitch = false; const z = year(); await tryCancel(z.member);
  ok(stripeCalls.length === 0 && z.row.cancel_state === 'needs_admin', '年払いでもスイッチがオフ：呼び出し0回'); cancelSwitch = true;
}
/* ===== 12-2. 塾長の OK のスイッチがオフ・設定が無い：鍵があっても書かない ===== */
for (const [name, v] of [['オフ', false], ['設定が無い', null], ['true でない値', 'yes']]) {
  reset(); cancelSwitch = v; const { member, row } = person();
  await tryCancel(member); ok(stripeCalls.length === 0 && row.cancel_state === 'needs_admin', 'スイッチ（' + name + '）：呼び出し0回・管理者の確認へ');
  cancelSwitch = true;
}
/* ===== 13. 期間の終わり：Webhook が来なくても鍵がかかる ===== */
{
  const { member, row } = person();
  Object.assign(row, { cancel_state: 'scheduled', cancel_at: new Date(Date.now() + 3600e3).toISOString() });
  ok((await K.paidMap(member.id)).honnyubu === true, '終わる日の前：本入部のまま');
  row.cancel_at = new Date(Date.now() - 1000).toISOString();
  ok(!(await K.paidMap(member.id)).honnyubu, '終わる日を過ぎた：本入部が外れる（記録は消えない）');
}
/* ===== 14. 取り消し：同じ確かめを通った本入部だけ、cancel_at_period_end=false に戻す ===== */
{
  reset(); const { member, row } = person();
  await tryCancel(member); reset();
  await HB.uncancel(member, { confirm: 'honnyubu-uncancel' });
  ok(posts().length === 1 && posts()[0].body === 'cancel_at_period_end=false' && row.cancel_state === null, '取り消し：本人の本入部だけに false を1回');
  reset(); const x = person(); await tryCancel(x.member); subs[x.row.stripe_sub].items.data.push({ price: { ...THINKING }, quantity: 1 }); reset();
  let e = null; try { await HB.uncancel(x.member, { confirm: 'honnyubu-uncancel' }); } catch (er) { e = er.code; }
  ok(e === 'needs_admin' && posts().length === 0, '取り消しでも、混ざった購読には書かない');
  reset(); const y = person(); subs[y.row.stripe_sub].customer = 'cus_zzz'; await tryCancel(y.member); reset();
  await HB.uncancel(y.member, { confirm: 'honnyubu-uncancel' });
  ok(stripeCalls.length === 0 && y.row.cancel_state === null, '管理者の確認待ちの取り下げ：Stripe は呼ばない');
}
/* ===== 14-2. やめる → 取り消す → もう一度やめる：2回目も Stripe で本当に予約になる ===== */
{
  reset(); const { member, row } = person();
  await tryCancel(member); await HB.uncancel(member, { confirm: 'honnyubu-uncancel' });
  await new Promise(r => setTimeout(r, 5));
  await tryCancel(member);
  ok(subs[row.stripe_sub].cancel_at_period_end === true && row.cancel_state === 'scheduled', 'やめる→取り消す→やめる：Stripe の予約と台帳が合っている');
}
/* ===== 14-3. 期間が終わった人が、もう一度本入部する：前の解約の印が残らない ===== */
{
  const { member, row } = person({ cancel_state: 'scheduled', cancel_at: new Date(Date.now() - 1000).toISOString(), cancel_requested_at: new Date().toISOString() });
  reset(); const r = await tryCancel(member); ok(r.e === 'not_member' && stripeCalls.length === 0, '期間が終わった人の解約：呼び出し0回');
  ok((await HB.status(member)).paid === false, '期間が終わった人：管理の画面は「本入部していません」');
  row.status = 'applied';
  await K.paid({ id: 'cs_again', client_reference_id: 'kz-honnyubu-' + row.app_no, amount_total: 980, subscription: 'sub_again', customer: 'cus_again' }, true);
  ok(row.status === 'paid' && row.cancel_state === null && row.stripe_sub === 'sub_again' && (await K.paidMap(member.id)).honnyubu === true, 'もう一度払うと、また本入部になる（新しい購読の番号に変わる）');
}
/* ===== 15. Webhook：THINKING の購読の知らせには何もしない・家勉部の購読だけそろえる ===== */
{
  const send = async obj => {
    const raw = JSON.stringify(obj), t = Math.floor(Date.now() / 1000);
    const sig = 't=' + t + ',v1=' + crypto.createHmac('sha256', 'whsec_live').update(t + '.' + raw).digest('hex');
    const r = await STRIPE_HOOK(new Request('https://x/', { method: 'POST', body: raw, headers: { 'stripe-signature': sig } }));
    return r.json();
  };
  const before = JSON.stringify(orders);
  let r = await send({ type: 'customer.subscription.updated', livemode: true, data: { object: sub('sub_thinking_x', 'cus_t', [THINKING], { cancel_at_period_end: true }) } });
  ok(r.skip === 'not_kouza' && JSON.stringify(orders) === before, 'THINKING の購読が変わった知らせ：何もしない');
  r = await send({ type: 'customer.subscription.deleted', livemode: true, data: { object: sub('sub_thinking_x', 'cus_t', [THINKING]) } });
  ok(r.skip === 'not_kouza' && JSON.stringify(orders) === before, 'THINKING の購読が終わった知らせ：何もしない');
  const { member, row } = person();
  r = await send({ type: 'customer.subscription.updated', livemode: true, data: { object: sub(row.stripe_sub, 'cus_wrong', [HP], { cancel_at_period_end: true }) } });
  ok(r.skip === 'customer_mismatch' && row.cancel_state === null, 'お客さんが違う知らせ：何もしない');
  r = await send({ type: 'customer.subscription.updated', livemode: true, data: { object: sub(row.stripe_sub, row.stripe_customer, [HP], { cancel_at_period_end: true }) } });
  ok(row.cancel_state === 'scheduled' && row.cancel_at, '家勉部の購読の予約（Stripe の画面でした時も）：台帳をそろえる');
  r = await send({ type: 'customer.subscription.deleted', livemode: true, data: { object: sub(row.stripe_sub, row.stripe_customer, [HP]) } });
  ok(row.status === 'canceled' && !(await K.paidMap(member.id)).honnyubu, '終わった知らせ：本入部が外れる');
  ok(stripeCalls.every(c => !/thinking/.test(c.id)), 'このテストの中で THINKING の購読への呼び出しは1回もない');
}

/* ===== 16. ほかの支払い（共通テスト講座・合宿の印刷・英単語帳）の知らせは、本入部の処理を通らない ===== */
{
  const send = async obj => {
    const raw = JSON.stringify(obj), t = Math.floor(Date.now() / 1000);
    const sig = 't=' + t + ',v1=' + crypto.createHmac('sha256', 'whsec_live').update(t + '.' + raw).digest('hex');
    return STRIPE_HOOK(new Request('https://x/', { method: 'POST', body: raw, headers: { 'stripe-signature': sig } }));
  };
  for (const [name, ref] of [['共通テスト講座', '12345'], ['合宿の計画の印刷', 'campprint_W12345'], ['英単語帳', 'wordbook_W12345_h1']]) {
    reset(); dbPaths = []; const before = JSON.stringify(orders);
    await send({ type: 'checkout.session.completed', livemode: true, data: { object: { id: 'cs_x', client_reference_id: ref, payment_status: 'paid', amount_total: 300, customer: 'cus_t', subscription: null } } });
    ok(JSON.stringify(orders) === before && !dbPaths.some(p => /kouza_/.test(p)) && stripeCalls.length === 0, name + 'の支払いの知らせ：本入部の表と Stripe にはさわらない');
  }
}

console.log(fails ? '\n本入部の解約の安全：直す所があります（' + fails + '）' : '\n本入部の解約の安全：OK（THINKING の購読・他人の購読・混ざった購読への書きこみは0回）');
process.exit(fails ? 1 : 0);
