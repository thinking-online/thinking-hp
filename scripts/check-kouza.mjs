// 家勉部の有料講座：申込・支払いリンク・Stripe の Webhook（kz-…）・Slack の売上通知を、にせのデータベースと本物の署名で確かめる。
// 使い方：node scripts/check-kouza.mjs（データベース・Stripe・Slack には何も送らない）
import crypto from 'node:crypto';
process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SECRET_KEY = 'x';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_live'; process.env.STRIPE_WEBHOOK_SECRET_TEST = 'whsec_test';
const orders = [], slack = [];
const members = { m1: { nickname: 'てすと', line_name: 'T', tester: true }, m2: { nickname: 'ふつう', line_name: 'U', tester: false } };
let pay = { live: {}, test: { kobun: 'https://buy.stripe.com/test_abc' } };
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), path = u.pathname.replace('/rest/v1/', ''), q = u.searchParams, m = init.method || 'GET';
  const R = (d, st = 200) => new Response(d == null ? '' : JSON.stringify(d), { status: st });
  if (url.startsWith('https://hooks')) { slack.push(JSON.parse(init.body).text); return R({}); }
  if (path === 'settings') return R([{ value: pay }]);
  if (path === 'kouza_orders') {
    const eq = k => (q.get(k) || '').replace(/^eq\./, '');
    let rows = orders.filter(o => (!q.get('member_id') || o.member_id === eq('member_id')) && (!q.get('app_no') || o.app_no === eq('app_no')) && (!q.get('id') || o.id === eq('id')) && (!q.get('status') || (q.get('status').startsWith('neq.') ? o.status !== q.get('status').slice(4) : o.status === eq('status'))));
    if (q.get('stripe_sub')) rows = orders.filter(o => o.stripe_sub === eq('stripe_sub'));
    if (m === 'GET') return R(rows.map(o => ({ ...o, ippan_members: members[o.member_id] })));
    if (m === 'POST') { const b = JSON.parse(init.body); orders.push({ id: 'o' + orders.length, status: 'applied', ...b }); return R(null, 201); }
    if (m === 'PATCH') { const b = JSON.parse(init.body); rows.forEach(o => Object.assign(o, b)); return R(rows); }
  }
  return R([]);   // ほかの表（合宿・英単語帳など）は空
};
process.env.SLACK_SALES_WEBHOOK_URL = 'https://hooks.slack.com/services/x';
const K = await import(new URL('../netlify/lib/kouza.mjs', import.meta.url).href);
const H = (await import(new URL('../netlify/functions/stripe-kyotsu.mjs', import.meta.url).href)).default;
const ok = (c, msg) => { if (!c) { console.log('NG', msg); process.exitCode = 1; } else console.log('OK', msg); };
const t1 = { id: 'm1', tester: true }, t2 = { id: 'm2', tester: false };
// 受付前（本番のリンク無し）：ふつうの人は申し込めない・確かめる人はテストのリンク
ok(!(await K.view(t2, 'kobun')).open, 'ふつうの人：受付準備中');
let e = null; try { await K.apply(t2, 'kobun'); } catch (x) { e = x; } ok(e && e.code === 'not_open', 'ふつうの人は申し込めない');
const v = await K.apply(t1, 'kobun'); ok(v.open && v.test && /^K\d{6}$/.test(v.appNo), '確かめる人：テストで申し込める ' + v.appNo);
ok(v.cardUrl === 'https://buy.stripe.com/test_abc?client_reference_id=kz-kobun-' + v.appNo, '支払いリンクに kz-講座-申込番号');
const v2 = await K.apply(t1, 'kobun'); ok(v2.appNo === v.appNo && orders.length === 1, '2回押しても同じ番号');
// Webhook：テストの鍵で署名・テストの支払い
const send = async (secret, obj) => {
  const raw = JSON.stringify(obj), t = Math.floor(Date.now() / 1000);
  const sig = 't=' + t + ',v1=' + crypto.createHmac('sha256', secret).update(t + '.' + raw).digest('hex');
  const r = await H(new Request('https://x/', { method: 'POST', body: raw, headers: { 'stripe-signature': sig } }));
  return [r.status, await r.json().catch(() => null)];
};
const ev = (ref, yen, id, live) => ({ type: 'checkout.session.completed', livemode: live, data: { object: { id, client_reference_id: ref, payment_status: 'paid', amount_total: yen, customer_details: { email: 'a@example.com' } } } });
let r = await send('whsec_bad', ev('kz-kobun-' + v.appNo, 4980, 'cs_1', false)); ok(r[0] === 400, 'にせの署名は断る');
r = await send('whsec_test', ev('kz-kobun-' + v.appNo, 4980, 'cs_1', false)); ok(r[0] === 200 && r[1].ok && !r[1].skip, 'テストの支払いで、確かめる人の講座が開く');
ok(orders[0].status === 'paid' && orders[0].test === true && orders[0].yen === 4980 && orders[0].pay_method === 'card', '記録：払い済み・テスト・金額・カード');
ok((await K.paidMap('m1')).kobun === true, 'me.kouza.kobun が true');
ok(slack.some(x => x.includes('+4,980円') && x.includes('テスト')), 'Slack の売上通知（テストと書く）');
r = await send('whsec_test', ev('kz-kobun-' + v.appNo, 4980, 'cs_1', false)); ok(r[1].already, '同じ知らせが2回来ても1回だけ');
// 本番：ふつうの人
pay = { live: { kobun: 'https://buy.stripe.com/live_x' }, test: {} };
await new Promise(res => setTimeout(res, 10));
const K2 = K; // payCfg は1分ためるので、ためた物を消す
// （ためた物は時間で消える作り。ここでは新しく読み直すために import を分けない代わりに、view の前に時間を進めない）
// テストの支払いで、ふつうの人の講座は開かない
orders.push({ id: 'o9', member_id: 'm2', kouza: 'rika', app_no: 'K111111', status: 'applied' });
r = await send('whsec_test', ev('kz-rika-K111111', 4980, 'cs_2', false)); ok(r[1].skip === 'test_not_tester' && orders[1].status === 'applied', 'テストの支払いでは、ふつうの人の講座は開かない');
r = await send('whsec_live', ev('kz-rika-K111111', 4980, 'cs_3', true)); ok(orders[1].status === 'paid' && orders[1].test === false, '本番の支払いで開く');
ok(slack.some(x => x.includes('理科講座') && !x.includes('テスト')), '本番の売上通知');
const s = await K.sales('2000-01-01T00:00:00Z', '2100-01-01T00:00:00Z'); ok(s.n >= 0, '売上のまとめが読める');
// 共通テスト講座はテストの支払いでは何もしない
r = await send('whsec_test', ev('12345', 19800, 'cs_4', false)); ok(r[1].skip === 'test', '共通テスト講座：テストの支払いは何もしない');
// 本入部（毎月払い）：最初の支払いで開き、やめた知らせで取り消し
orders.push({ id: 'o10', member_id: 'm2', kouza: 'honnyubu', app_no: 'K222222', status: 'applied' });
const evs = ev('kz-honnyubu-K222222', 980, 'cs_5', true); evs.data.object.subscription = 'sub_1';
r = await send('whsec_live', evs); ok(orders[2].status === 'paid' && orders[2].stripe_sub === 'sub_1', '本入部：最初の支払いで開く（継続の番号を残す）');
ok((await K.paidMap('m2')).honnyubu === true, 'me.kouza.honnyubu が true');
r = await send('whsec_live', { type: 'customer.subscription.deleted', livemode: true, data: { object: { id: 'sub_1' } } }); ok(orders[2].status === 'canceled', '本入部：やめた知らせで取り消し');
ok(!(await K.paidMap('m2')).honnyubu, 'me.kouza.honnyubu が外れる');
r = await send('whsec_live', { type: 'customer.subscription.deleted', livemode: true, data: { object: { id: 'sub_other' } } }); ok(r[1].skip === 'not_kouza', 'ほかの継続は何もしない');
// pre：本番のリンクを、全員に開く前に確かめる人だけに（設定を読み直すため、別に読みこむ）
pay = { live: {}, pre: { sugaku: 'https://buy.stripe.com/live_pre' }, test: {} };
const KP = await import(new URL('../netlify/lib/kouza.mjs?pre', import.meta.url).href);
ok(!(await KP.view(t2, 'sugaku')).open, 'pre：ふつうの人には受付準備中');
const vp = await KP.view(t1, 'sugaku'); ok(vp.open && vp.pre && !vp.test, 'pre：確かめる人には本番のリンク');
ok(!(await KP.openMap()).sugaku, 'pre：講座のページは受付準備中のまま');
// 本入部の年払い（9,800円）：月払いと年払いの2つのリンク・年払いは client_reference_id の最後に -y
pay = { live: { honnyubu: 'https://buy.stripe.com/m', honnyubu_year: 'https://buy.stripe.com/y' }, pre: {}, test: {} };
const KY = await import(new URL('../netlify/lib/kouza.mjs?year', import.meta.url).href);
const om = await KY.openMap(); ok(om.honnyubu && om.honnyubu_year, '受付中：月払いと年払い');
const m3 = { id: 'm3', tester: false }; members.m3 = { nickname: 'ねん', line_name: 'Y', tester: false };
const vy = await KY.apply(m3, 'honnyubu');
const py = vy.plans.find(p => p.plan === 'year'), pm = vy.plans.find(p => p.plan === 'month');
ok(py && py.price === 9800 && py.cardUrl === 'https://buy.stripe.com/y?client_reference_id=kz-honnyubu-' + vy.appNo + '-y', '年払いのリンク（-y）');
ok(pm && pm.cardUrl === 'https://buy.stripe.com/m?client_reference_id=kz-honnyubu-' + vy.appNo, '月払いのリンク');
const n0 = slack.length;
const evy = ev('kz-honnyubu-' + vy.appNo + '-y', 9800, 'cs_y', true); evy.data.object.subscription = 'sub_y';
r = await send('whsec_live', evy);
const oy = orders.find(o => o.app_no === vy.appNo);
ok(oy.status === 'paid' && oy.plan === 'year' && oy.yen === 9800, '年払いで開く（plan が year）');
ok(slack.slice(n0).some(x => x.includes('年払い') && !x.includes('金額が値段')), 'Slack：年払いと書き、金額の注意は出ない');
ok(KY.refOf({ client_reference_id: 'kz-kobun-K123456-y' }) === null, '講座に -y は付かない');
// 本入部の解約（honbu.mjs）：鍵が無い間は Slack で「Stripe で止めて」・期間の終わりまで使える・取り消せる
const HB = await import(new URL('../netlify/lib/honbu.mjs', import.meta.url).href);
ok(HB.nextRenew('2026-12-21T03:00:00Z', 'month', Date.parse('2027-02-01T00:00:00Z')) === '2027-02-21T03:00:00.000Z', '次の更新日（月払い）');
ok(HB.nextRenew('2026-12-21T03:00:00Z', 'year', Date.parse('2027-02-01T00:00:00Z')) === '2027-12-21T03:00:00.000Z', '次の更新日（年払い）');
orders.push({ id: 'o20', member_id: 'm4', kouza: 'honnyubu', app_no: 'K333333', status: 'paid', plan: 'month', paid_at: new Date(Date.now() - 5 * 86400e3).toISOString(), stripe_sub: 'sub_4' });
const m4 = { id: 'm4' };
let hs = await HB.status(m4); ok(hs.paid && hs.renewAt && !hs.cancel, '本入部の管理：次の更新日が出る');
const n1 = slack.length;
hs = await HB.cancel(m4, { reason: '忙しくなった' });
const o20 = orders.find(o => o.id === 'o20');
ok(hs.cancel && hs.cancel.at && o20.status === 'paid' && o20.cancel_reason === '忙しくなった', 'やめる：期間の終わりまでは本入部のまま');
ok(slack.slice(n1).some(x => x.includes('解約の申し出') && x.includes('Stripe の管理画面で')), 'Slack：鍵が無い間は「Stripe で止めて」と知らせる');
ok((await K.paidMap('m4')).honnyubu === true, 'やめても終わる日までは me.kouza.honnyubu が true');
hs = await HB.uncancel(m4); ok(!hs.cancel && hs.renewAt && !o20.cancel_requested_at, 'やめるのを取り消せる');
let e2 = null; try { await HB.cancel({ id: 'm9' }, {}); } catch (x) { e2 = x; } ok(e2 && e2.code === 'not_member', '本入部していない人はやめられない');
