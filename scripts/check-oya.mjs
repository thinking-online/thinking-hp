// 家勉部の有料講座：「保護者の方に送る」と、保護者のお支払いページ（/app/ippan/shiharai/）の確かめ。2026/12/23
// 使い方：node scripts/check-oya.mjs（にせのデータベース・にせの Stripe。外には何も送らない。1分以内）
// ①受け口（受付前・申込ずみ・払い済み・鍵ちがい・別の人・月と年・セット・止めた人・二重払い） ②画面の通し（送る→開く→払う→もどる→お礼） ③見た目（320・390 × 昼・夜）
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), jwk = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SUPABASE_JWT_PRIVATE_KEY: JSON.stringify({ ...jwk, kid: 't', alg: 'ES256' }), STRIPE_WEBHOOK_SECRET: 'whsec_live', SLACK_SALES_WEBHOOK_URL: 'https://hooks.slack.com/services/x' });
let ng = 0; const ok = (c, m) => { if (!c) { ng++; console.log('NG', m); } else console.log('OK', m); };
const irai = [], orders = [], slack = [], audit = [], reads = [];
const members = {}; for (const [id, x] of Object.entries({ m1: {}, m2: { nickname: '' }, t1: { tester: true }, s1: { stopped: true } })) members[id] = { id, nickname: 'てすと', line_name: 'ラインの名前', grade: '高2', role: '高校生', stopped: false, tester: false, ...x };
const S = n => 'https://buy.stripe.com/' + n;
let pay = { live: { sugaku: S('su'), chugaku: S('ch'), chuset: S('se'), daigaku: S('da'), honnyubu: S('m'), honnyubu_year: S('y') }, pre: {}, test: { kobun: S('test_k') } };
const real = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), p = u.pathname.replace('/rest/v1/', ''), m = init.method || 'GET', R = (d, st = 200) => new Response(d == null ? '' : JSON.stringify(d), { status: st });
  if (u.host === 'hooks.slack.com') { slack.push(JSON.parse(init.body).text); return R({}); }
  if (u.host !== 'db.test') throw new Error('外へ出ようとした ' + u.host);
  if (p === 'settings') return R([{ value: pay }]);
  if (p === 'kouza_audit') { audit.push(JSON.parse(init.body)); return R(null, 201); }
  if (p === 'kouza_irai' && m === 'POST') { irai.push({ id: irai.length + 1, status: 'new', deliver: '', reply: '', created_at: new Date().toISOString(), warned_at: null, ...JSON.parse(init.body) }); return R(null, 201); }
  const f = o => [...u.searchParams].every(([k, v]) => /^(select|order|limit|offset)$/.test(k) || (v.startsWith('eq.') ? String(o[k]) === v.slice(3) : v.startsWith('neq.') ? String(o[k]) !== v.slice(4) : v === 'is.null' ? o[k] == null : v.startsWith('lt.') ? o[k] < v.slice(3) : v.startsWith('in.') ? v.slice(4, -1).split(',').includes(String(o[k])) : true));
  if (p === 'kouza_irai') { const L = irai.filter(f); if (m === 'PATCH') L.forEach(o => Object.assign(o, JSON.parse(init.body))); return R(L.map(o => ({ ...o, ippan_members: members[o.member_id] }))); }
  if (p === 'ippan_members') return R(Object.values(members).filter(f));
  if (p === 'kouza_orders') {
    reads.push(u.search); const rows = orders.filter(f);
    if (m === 'POST') { orders.push({ id: 'o' + orders.length, status: 'applied', updated_at: new Date().toISOString(), ...JSON.parse(init.body) }); return R(null, 201); }
    if (m === 'PATCH') { rows.forEach(o => Object.assign(o, JSON.parse(init.body))); return R(rows); }
    return R(rows.map(o => ({ ...o, ippan_members: members[o.member_id] })));
  }
  return R([]);
};
const L = f => import(new URL('../netlify/' + f, import.meta.url).href), API = (await L('functions/ippan.mjs')).default, WH = (await L('functions/stripe-kyotsu.mjs')).default, { issueIppanSession } = await L('lib/ippan-session.mjs');
const call = async (b, who) => { const r = await API(new Request('https://x/', { method: 'POST', body: JSON.stringify(b), headers: who ? { authorization: 'Bearer ' + issueIppanSession(who).token } : {} })); return { st: r.status, ...(await r.json()) }; };
let sid = 0; const paidBy = async (ref, yen, sub) => { const raw = JSON.stringify({ type: 'checkout.session.completed', livemode: true, data: { object: { id: 'cs_' + ++sid, client_reference_id: ref, payment_status: 'paid', amount_total: yen, subscription: sub || null, customer: sub ? 'cus_1' : null, customer_details: { email: 'oya@example.com' } } } }), t = Math.floor(Date.now() / 1000); return (await WH(new Request('https://x/', { method: 'POST', body: raw, headers: { 'stripe-signature': 't=' + t + ',v1=' + crypto.createHmac('sha256', 'whsec_live').update(t + '.' + raw).digest('hex') } }))).status; };

/* ① 受け口 */
let a = await call({ op: 'kouza_apply', kouza: 'sugaku1a', how: 'oya' }, 'm1'); const k1 = a.oya, o1 = orders[0];
ok(k1 && /^K\d{6}$/.test(k1.n) && /^[0-9a-f]{32}$/.test(k1.k) && o1.oya_at && !o1.go_at, '子ども：送るリンク（申込番号＋鍵）ができて、送った日時が残る');
ok(!JSON.stringify(orders).includes(k1.k), '鍵はデータベースに残らない');
let v = await call({ op: 'oya', ...k1 }); ok(v.oya && v.oya.open && v.oya.price === 4980 && v.oya.nick === 'てすと' && v.oya.name === '数学1A', '保護者：ログインなしで、講座・値段・呼び名');
ok(!/stripe\.com|ラインの名前|高2|m1|member/.test(JSON.stringify(v)), '保護者のページに、支払いの URL・LINE の名前・学年・中の番号を入れない');
reads.length = 0; const bad = []; for (const x of [{ n: k1.n, k: '0'.repeat(32) }, { n: 'K999999', k: k1.k }, { n: k1.n }, { n: k1.n, k: k1.k.toUpperCase() }, { n: "K1' or 1", k: k1.k }]) for (const op of ['oya', 'oya_go']) bad.push((await call({ op, ...x })).error);
ok(bad.every(x => x === 'bad_link') && !reads.length, '鍵ちがい・別の人の番号は断る（データベースも見ない）');
let g = await call({ op: 'oya_go', ...k1 }); ok(g.url === S('su') + '?client_reference_id=kz-sugaku1a-' + k1.n && o1.go_by === 'oya', '払うボタン：子どもの申込番号つきの支払い先');
ok((await call({ op: 'kouza', kouza: 'sugaku1a' }, 'm1')).kouza.going === true, '子ども：「保護者の方が、いま支払いの画面を…」');
await call({ op: 'kouza_apply', kouza: 'sugaku1a' }, 'm1'); ok((await call({ op: 'oya', ...k1 })).oya.going === true, '保護者：「お子さまの画面でも、お支払いの途中かも…」');
o1.go_at = new Date(Date.now() - 31 * 60e3).toISOString(); ok(!(await call({ op: 'oya', ...k1 })).oya.going, '30分たつと、知らせは消える');
await call({ op: 'oya_go', ...k1 }); await paidBy('kz-sugaku1a-' + k1.n, 4980);
ok(o1.status === 'paid' && (await call({ op: 'me' }, 'm1')).me.kouza.sugaku1a === true, '払うと、子どもの講座がひらく'); ok(slack.at(-1).includes('保護者のお支払いページから'), 'Slack：保護者のページから、とわかる');
v = await call({ op: 'oya', ...k1 }); g = await call({ op: 'oya_go', ...k1 }); ok(v.oya.status === 'paid' && !v.oya.open && !g.url && g.oya.status === 'paid', '払い済み：支払い先を渡さない');
ok(!(await call({ op: 'kouza_apply', kouza: 'sugaku1a', how: 'oya' }, 'm1')).oya, '払い済み：送るリンクも作らない');
await paidBy('kz-sugaku1a-' + k1.n, 4980); ok(/2回払い/.test(slack.at(-1)) && audit.at(-1).action === 'paid_twice', '残っていた画面から2回払った時：Slack と記録に残る');
a = await call({ op: 'kouza_apply', kouza: 'honnyubu', how: 'oya' }, 'm2'); const kb = a.oya, ob = orders.at(-1); v = await call({ op: 'oya', ...kb });
ok(v.oya.plans.map(p => p.price).join() === '980,9800' && v.oya.nick === '', '本入部：月払いと年払いを選べる・呼び名が無くても開く');
ok((await call({ op: 'oya_go', ...kb, plan: 'month' })).url === S('m') + '?client_reference_id=kz-honnyubu-' + kb.n && (await call({ op: 'oya_go', ...kb, plan: 'year' })).url === S('y') + '?client_reference_id=kz-honnyubu-' + kb.n + '-y', '本入部：月と年で、支払い先がちがう');
ok(!(await call({ op: 'oya_go', ...kb, plan: 'xx' })).url && !(await call({ op: 'oya_go', ...kb })).url, '本入部：払い方がおかしい時は渡さない');
await paidBy('kz-honnyubu-' + kb.n + '-y', 9800, 'sub_1'); v = await call({ op: 'oya', ...kb }); ok(v.oya.plan === 'year' && Date.parse(v.oya.renewAt) > Date.now() + 360 * 864e5, '本入部：払ったあと、次の支払いの日');
await paidBy('kz-honnyubu-' + kb.n, 980, 'sub_2'); ok(/自動更新の契約も2つ/.test(slack.at(-1)) && ob.stripe_sub === 'sub_1', '本入部の2回払い：2つ目の契約も止めるように知らせる・台帳は1つ目のまま');
ob.status = 'canceled'; ok((await call({ op: 'oya', ...kb })).oya.open === false && !(await call({ op: 'oya_go', ...kb, plan: 'month' })).url, '取り消し：支払い先を渡さない');
{ const a = (await call({ op: 'kouza_apply', kouza: 'mhou', how: 'oya' }, 'm2')).oya, v = (await call({ op: 'oya', ...a })).oya, g = await call({ op: 'oya_go', ...a });
  ok(v.open && v.price === 39800 && v.name === '明治 法学部 英語' && g.url === S('da') + '?client_reference_id=kz-mhou-' + a.n, '大学・学部別：保護者に学部の名前と値段・学部の申込番号つきの支払い先');
  await paidBy('kz-mhou-' + a.n, 39800); const me = (await call({ op: 'me' }, 'm2')).me.kouza, w = (await call({ op: 'oya', ...a })).oya; ok(me.mhou && !me.wsho && w.status === 'paid' && /明治 法学部/.test(slack.at(-1)), '大学・学部別：払うと、その学部だけ・Slack に学部の名前'); }
// 受付のスイッチ（live の daigaku）の前は、受け口も受けない
{ const c = await (await L('lib/kouza.mjs')).payCfg(), k = c.live.daigaku, n = orders.length; delete c.live.daigaku;
  ok((await call({ op: 'irai_add', uni: '成城大学', fac: '前期' }, 'm2')).error === 'not_open' && !irai.length && (await call({ op: 'kouza_apply', kouza: 'wsho' }, 'm2')).error === 'not_open' && orders.length === n, 'スイッチの前：申込も、ほかの大学の申し込みも、サーバーが受けない'); c.live.daigaku = k; }
// 20セット以外の申し込み：申し込み → 返事 → その人だけ支払い
{ const a = await call({ op: 'irai_add', uni: ' 成城大学 ', fac: '前期', note: 'x' }, 'm2'), no = a.no, id = 'irai' + String(no).slice(1);
  ok(/^R\d{6}$/.test(no) && a.irai[0].uni === '成城大学' && slack.at(-1).includes(no) && !/てすと|ラインの名前/.test(slack.at(-1)), '申し込み：受付番号が出て、Slack に名前なしで届く');
  ok((await call({ op: 'irai_add', uni: '成城大学', fac: '前期' }, 'm2')).no === no && irai.length === 1, '申し込み：2回押しても1つ'); ok((await call({ op: 'irai_add', uni: '', fac: 'x' }, 'm2')).error === 'bad_input', '申し込み：大学が空は断る');
  ok((await call({ op: 'irai_add', uni: 'a', fac: 'b' })).st === 401 && !(await call({ op: 'irai' }, 'm1')).irai.length, '申し込み：ログインが要る・ほかの人の申し込みは見えない');
  ok((await call({ op: 'kouza_apply', kouza: id }, 'm2')).error === 'bad_kouza' && (await call({ op: 'kouza', kouza: id }, 'm2')).error === 'bad_kouza', '返事の前は、支払いに進めない');
  ok((await call({ op: 'irai_list' }, 'm2')).error === 'not_staff' && (await call({ op: 'irai_reply', no, status: 'ok', deliver: 'x' }, 'm2')).error === 'not_staff', '一覧と返事は、運営だけ'); ok((await call({ op: 'irai_reply', no, status: 'ok' }, 't1')).error === 'bad_input', '「作れる」には、渡せる日が要る');
  const { remind } = await L('lib/irai.mjs'); ok(await remind() === 0, '18時間たつ前は知らせない'); irai[0].created_at = new Date(Date.now() - 19 * 3600e3).toISOString(); ok(await remind() === 1 && /あと5時間/.test(slack.at(-1)) && await remind() === 0, '18時間を過ぎたら、1回だけ Slack に（あと◯時間）');
  ok((await call({ op: 'irai_reply', no, status: 'ok', deliver: '1月10日', reply: 'y' }, 't1')).ok && (await call({ op: 'irai_list' }, 't1')).list[0].line === 'ラインの名前' && /お返事しました/.test(slack.at(-1)) && /1月10日/.test(slack.at(-1)) && !/てすと|ラインの名前/.test(slack.at(-1)), '返事：運営が渡せる日を入れる・Slack にも名前なしで届く');
  ok((await call({ op: 'kouza_apply', kouza: id }, 'm1')).error === 'bad_kouza', '返事の後も、ほかの人は支払いに進めない');
  const p = await call({ op: 'kouza_apply', kouza: id, how: 'oya' }, 'm2'), w = (await call({ op: 'oya', ...p.oya })).oya; ok(p.kouza.price === 39800 && p.kouza.deliver === '1月10日' && w.name === '成城大学 前期 英語' && w.deliver === '1月10日' && (await call({ op: 'oya_go', ...p.oya })).url === S('da') + '?client_reference_id=kz-' + id + '-' + p.oya.n, '返事の後：本人と保護者が、39,800円の支払いに進める');
  await paidBy('kz-' + id + '-' + p.oya.n, 39800); ok(irai[0].status === 'paid' && (await call({ op: 'me' }, 'm2')).me.kouza[id] && slack.at(-1).includes('成城大学') && !/1\/4/.test(slack.at(-1)), '払うと「支払い済み」・Slack に大学の名前と渡す日'); ok((await call({ op: 'irai_reply', no, status: 'ng' }, 't1')).error === 'already_paid', '支払いの後は、返事を変えられない');
  // 徹底解説がある所は、渡す日が決まっていれば、返事を待たずに支払いへ
  { const T = globalThis.DAIGAKU_IRAI, keep = T.watasu; T.watasu = ''; const x = await call({ op: 'irai_add', uni: '九州大学', fac: '前期' }, 'm1'); ok(x.irai[0].status === 'new', '徹底解説がある所も、渡す日が決まるまでは返事のあと');
    T.watasu = keep; ok(/1週間以内/.test(keep), 'お渡しする日は、お支払いから1週間以内（塾長 2026/12/28）'); const y = await call({ op: 'irai_add', uni: '神戸大学', fac: '前期' }, 'm1'), g = y.irai.find(q => q.no === y.no), k = await call({ op: 'kouza_apply', kouza: 'irai' + y.no.slice(1) }, 'm1'); ok(g.status === 'ok' && g.deliver === keep && k.kouza.cardUrl.includes('kz-irai' + y.no.slice(1)) && /そのまま支払い/.test(slack.at(-1)), '徹底解説がある所：申し込むと、すぐ支払いへ進める・Slack に届く'); await paidBy('kz-irai' + y.no.slice(1) + '-' + k.kouza.appNo, 39800); ok(/1週間以内＝\d+\/\d+（.）まで/.test(slack.at(-1)), '払うと、Slack に渡す日の期限が日にちで出る');
    // 買った人の画面へのつなぎ：できた中身だけが、同じ大学・学部で払った人に出る
    { const e = globalThis.DAIGAKU.chumon.find(c => c.uni === '神戸大学'), id = 'irai' + y.no.slice(1); e.kaisetsu = [[2026, '', 80, 0]]; const me = (await call({ op: 'me' }, 'm1')).me.kouza, me2 = (await call({ op: 'me' }, 'm2')).me.kouza;
      ok(me[id].n === '神戸大学 前期 英語' && me[id].c === e.id && me[id].p && me[e.id] && !me2[e.id], '買った人の画面：大学の名前・渡す日・中身がつながる（ほかの人には出ない）');
      ok((await call({ op: 'room_kaisetsu', kouza: e.id, y: '2026' }, 'm2')).error === 'not_paid' && !['not_paid', 'bad_kouza'].includes((await call({ op: 'room_kaisetsu', kouza: e.id, y: '2026' }, 'm1')).error), '徹底解説：払った人だけ・1/4 を待たない'); e.kaisetsu = []; }
    // 支払いの前に、入っている徹底解説の年度が保護者のページにも出る
    { const z = await call({ op: 'irai_add', uni: '関西学院大学', fac: '英数日程（2月5日）' }, 'm1'), q = await call({ op: 'kouza_apply', kouza: 'irai' + z.no.slice(1), how: 'oya' }, 'm1'); ok((await call({ op: 'oya', ...q.oya })).oya.nen === '2022・2025の2年度分（答えを確認中）' && q.kouza.cid === 'kangaku3', '支払いの前：入っている徹底解説の年度が、保護者のページにも出る'); }
    // 売りすぎを防ぐスイッチ（settings の kouza_irai）
    { const id = globalThis.DAIGAKU.chumon.find(c => c.uni === '広島大学').id, go = async (u, f) => { const z = await call({ op: 'irai_add', uni: u, fac: f }, 'm1'); return z.irai.find(q => q.no === z.no).status; };
      pay.stop = [id]; ok(await go('広島大学', '前期') === 'new' && await go('岡山大学', '前期') === 'ok', 'スイッチ：止めた学部だけ、返事のあとになる'); pay.stop = true; ok(await go('金沢大学', '前期') === 'new', 'スイッチ：全部止める'); delete pay.stop;
      pay.perDay = 2; ok(await go('千葉大学', '前期') === 'new', 'スイッチ：1日の数をこえた分は、返事のあと'); delete pay.perDay; ok(await go('信州大学', '前期') === 'ok', 'スイッチを外すと、元どおり'); irai.length = 0; }
    for (const [u, f] of [['青山学院大学', '文学部（A方式）'], ['青山学院大学', '文学部（B方式 総合問題）'], ['学習院大学', '文学部（英語英米文化）'], ['神戸大学', '後期'], ['近畿大学', '一般公募推薦'], ['成蹊大学', '経済学部']]) { irai.length = 0; const z = await call({ op: 'irai_add', uni: u, fac: f }, 'm1'), h = z.irai.find(q => q.no === z.no); ok(h.status === 'new' && (await call({ op: 'kouza_apply', kouza: 'irai' + z.no.slice(1) }, 'm1')).error === 'bad_kouza', 'それ以外は、返事をするまで支払えない：' + u + ' ' + f); } T.watasu = keep; }
  const D = globalThis.DAIGAKU; ok((await call({ op: 'room_kaisetsu', kouza: 'wsho', y: '2026' }, 'm2')).error === 'not_paid' && (await call({ op: 'room_kaisetsu', kouza: 'mhou', y: '../x' }, 'm2')).error === 'bad_kouza' && (Date.now() >= Date.parse(D.open) || (await call({ op: 'room_kaisetsu', kouza: 'mhou', y: '2026' }, 'm2')).error === 'not_ready'), '徹底解説：払っていない学部・無い年度・1/4 の前は渡さない'); }
const kc = (await call({ op: 'kouza_apply', kouza: 'chu1', how: 'oya' }, 'm1')).oya, ks = (await call({ op: 'kouza_apply', kouza: 'chuset', how: 'oya' }, 'm1')).oya;
ok((await call({ op: 'oya_go', ...ks })).url === S('se') + '?client_reference_id=kz-chuset-' + ks.n, 'セット：支払い先'); await paidBy('kz-chu1-' + kc.n, 4980); ok((await call({ op: 'oya', ...ks })).oya.has.join() === '中1講座', 'セット：もう持っている学年を知らせる');
await paidBy('kz-chuset-' + ks.n, 9800); ok(/重ねて払った/.test(slack.at(-1)), 'セットと学年を重ねて払った時：Slack に知らせる');
const kd = (await call({ op: 'kouza_apply', kouza: 'chu2', how: 'oya' }, 'm1')); ok(!kd.oya && kd.kouza.status === 'paid', 'セットを持っている人は、学年のリンクを作れない');
ok((await call({ op: 'kouza_apply', kouza: 'kobun', how: 'oya' }, 'm2')).error === 'not_open', '受付前：ふつうの人は、リンクを作れない');
const kt = (await call({ op: 'kouza_apply', kouza: 'kobun', how: 'oya' }, 't1')).oya; v = await call({ op: 'oya', ...kt }); ok(v.oya.open && v.oya.test, '確かめる人：受付前でもテストのリンクで通せる');
members.t1.tester = false; v = await call({ op: 'oya', ...kt }); ok(!v.oya.open && !(await call({ op: 'oya_go', ...kt })).url, '受付前（閉じた後）：支払い先を渡さない'); members.t1.tester = true;
members.t1.stopped = true; ok((await call({ op: 'oya', ...kt })).error === 'bad_link', '止めた人のリンクは開かない');
globalThis.fetch = real;

/* ② 画面の通し ③ 見た目 */
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), H = 'https://thinking-online.com', T = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const src = fs.readFileSync(path.join(ROOT, 'scripts/check-app.js'), 'utf8'), LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 14, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');
const open = async (o, api) => { const x = await b.newContext(o), p = await x.newPage(); p.setDefaultTimeout(8000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await x.route('**/*', r => { const u = new URL(r.request().url()); if (u.host === 'buy.stripe.com') return r.fulfill({ contentType: 'text/html', body: 'stripe' }); if (u.origin !== H) return r.abort(); if (u.pathname.startsWith('/.netlify')) { const d = api(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ status: d.error ? 400 : 200, json: d }); } let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 404, body: '' }); }); return p; };
{ const D = { kouza: 'sugaku1a', name: '数学1A', appNo: 'K123456', nick: 'てすと', price: 4980, status: 'applied', open: true, plans: [], has: [] }, ops = []; let on = true;
  const p = await open({ viewport: { width: 390, height: 844 } }, q => { ops.push(q); if (q.op === 'oya') return { oya: { ...D } }; if (q.op === 'oya_go') return on ? { url: S('su') + '?client_reference_id=kz-sugaku1a-K123456' } : { oya: { ...D, status: 'paid', open: false } }; return {}; });
  const U = H + '/app/ippan/shiharai/#K123456-' + 'a'.repeat(32), h1 = t => p.waitForFunction(t => document.querySelector('#oyH').textContent === t, t).then(() => true, () => false);
  await p.goto(U); await p.waitForSelector('#oyGo'); ok(/お支払いのご案内/.test(await p.textContent('#oyP')) && /申し込みました/.test(await p.textContent('#oyL')), '画面：リンクを開くと、ご案内'); ok(ops[0].n === 'K123456' && ops[0].k === 'a'.repeat(32), '画面：番号と鍵を、中だけで渡す（アドレスの記録に残らない # の後ろ）');
  const art = await p.evaluate(() => [...document.querySelectorAll('#oyArt img, .oy-pm img')].map(i => (i.complete && i.naturalWidth > 100) || i.loading)); ok(art.length === 2 && art.every(Boolean), '画面：講座の絵と、講座案内の表紙が出る');
  await p.click('#oyCta [data-go]'); await p.waitForTimeout(900); ok(p.url() === U && await p.evaluate(() => { const r = document.querySelector('#oyPay').getBoundingClientRect(); return r.top > -40 && r.top < 200; }), '画面：「お支払いへ進む」でお支払いの所へ（アドレスの鍵はそのまま）');
  ok(await p.evaluate(() => document.querySelector('#oyBar').classList.contains('off')), '画面：お支払いの所では、下の帯が消える'); await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(400); ok(await p.isVisible('#oyBar [data-go]'), '画面：紹介を読んでいる間は、下の帯からいつでもお支払いへ');
  // 2026/12/23 から本番もめくる形（open.js の DASU）なので、押すと上に重ねて開く（次の行）。スクリプトが読めない時のふつうのリンクにも、番号と鍵が付いていないことを見る
  ok(await p.evaluate(() => { const a = document.querySelector('.oy-pm'); return /\/pamphlet\/\?from=oya$/.test(a.href) && a.rel === 'noreferrer'; }), '講座案内：番号と鍵が渡らない');
  { const V = U.replace('#', '?mekuri=1#'); await p.goto(V); await p.waitForSelector('#oyGo'); await p.click('.oy-pm'); const on = await p.waitForFunction(() => history.state && history.state.mekuri, null, { timeout: 8000 }).then(() => true, () => false); ok(on && p.url() === V, '講座案内：めくる形は、お支払いのページの上に重ねて開く（アドレスはそのまま）');
    await p.goBack(); await p.waitForTimeout(500); ok(p.url() === V && await p.isVisible('#oyCta [data-go]') && !(await p.evaluate(() => history.state && history.state.mekuri)), '講座案内：とじると、読んでいた所へ'); await p.goto(U); await p.waitForSelector('#oyGo'); }
  await p.click('#oyGo'); await p.waitForURL(/buy\.stripe\.com/); ok(/client_reference_id=kz-sugaku1a-K123456/.test(p.url()), '画面：払うボタンで支払いの画面へ');
  await p.goto(U); ok(await h1('お支払いを確かめています') && !(await p.$('#oyGo')), '画面：支払いの画面からもどると、先に確かめる（払うボタンは出ない）');
  await p.goto('about:blank'); D.status = 'paid'; D.open = false; await p.goto(H + '/app/ippan/?kouza=sugaku&paid=1'); await p.waitForURL(/shiharai/); ok(await h1('お支払いできました'), '画面：Stripe の戻り先（子どもの画面）から、保護者のお礼へ');
  ok(!(await p.$('#oyGo')), '画面：お礼に払うボタンは無い'); ok(!p.errs.length, '画面：エラーなし ' + p.errs.join());
  D.status = 'applied'; D.open = true; on = false; await p.evaluate(() => localStorage.clear()); await p.goto('about:blank'); await p.goto(U); await p.waitForSelector('#oyGo'); await p.click('#oyGo'); ok(await h1('お支払いは済んでいます'), '画面：開いている間に払い済みになった時、押しても支払いへ進まない');
  await p.goto(H + '/app/ippan/?kouza=sugaku&paid=1'); await p.waitForTimeout(600); ok(!/shiharai/.test(p.url()), '画面：印の無い端末（子ども）は、今までどおり家勉部'); await p.context().close(); }
const PG = ['open', 'open&c=honnyubu', 'open&c=kobun&nick=0', 'open&c=kagaku', 'open&c=nihonshi', 'open&c=chu1', 'open&c=mhou', 'open&c=dshi', 'thanks&c=ckyotsu', 'slow&c=mhou', 'thanks&c=honnyubu', 'going&c=chuset&has=1', 'junbi', 'wait', 'slow&test=1', 'thanks', 'paid&c=honnyubu', 'cancel', 'bad'].map(x => 'shiharai/?pv=' + x).concat('sugaku1a sugaku2bc sugaku3 butsurik kagakuk seibutsuk chigakuk butsuri kagaku seibutsu kobun nihonshi sekaishi chiri seikei rinri chu1 chu2 chu3 chuset honnyubu mhou dshi ckyotsu'.split(' ').map(x => 'hogosha/?c=' + x), ['st=open', 'st=applied&wait=oya', 'c=honnyubu&st=applied&sent=1', 'c=honnyubu&st=open&wait=oya', 'c=chuset&st=applied&going=1'].map(x => '?pv=kouza&' + (/c=/.test(x) ? '' : 'c=sugaku1a&') + x)), J = [];
for (const width of [320, 390]) for (const colorScheme of ['light', 'dark']) for (const u of PG) J.push([width, colorScheme, u]);
const out = new Set(); await Promise.all(Array.from({ length: 6 }, async () => { while (J.length) { const [width, colorScheme, u] = J.shift(), p = await open({ viewport: { width, height: 11000 }, colorScheme, reducedMotion: 'reduce' }, () => ({ open: { daigaku: true } })), t = u + ' ' + width + 'px ' + colorScheme + '：';
  await p.goto(H + '/app/ippan/' + u); await p.waitForTimeout(250); await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); const b = document.querySelector('#oyBar'); if (b) b.style.display = 'none'; }); for (const m of await p.evaluate(LOOKS, /^[sh]/.test(u) ? 'body' : '.ip-scr.on')) out.add(t + m); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) out.add(t + '横に ' + x + 'px はみ出し'); for (const e of p.errs) out.add(t + 'エラー ' + e);
  const bt = await p.evaluate(() => { const e = document.querySelector('#oyGo'); if (!e) return true; const n = c => c.match(/[\d.]+/g).slice(0, 3).reduce((a, v) => a + +v, 0) / 3; return Math.abs(n(getComputedStyle(e).backgroundColor) - n(getComputedStyle(document.querySelector('.oy-card')).backgroundColor)) > 90; }); if (!bt) out.add(t + '払うボタンが、カードの地とまざって見えない');
  if (/pv=open/.test(u) && !/返金/.test(await p.textContent('#oyMust'))) out.add(t + '返金の決まりが、払うボタンの前に無い');
  if (/pv=open&c=honnyubu/.test(u) && !/自動で[\d,]+円/.test(await p.textContent('#oyMust')) | (/c=honnyubu/.test(u) && /pv=(open|thanks|paid)/.test(u) && !/お子さまのLINE/.test(await p.textContent('#oy')))) out.add(t + '自動で続く事か、やめ方（お子さまの LINE から）が書いていない'); await p.context().close(); } }));
for (const m of out) console.log(' -', m); ok(!out.size, '見た目（' + PG.length + '画面 × 320・390 × 昼・夜）'); await b.close();
console.log(ng ? '直す所 ' + ng : '全部 OK'); process.exit(ng ? 1 : 0);
