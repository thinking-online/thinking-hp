#!/usr/bin/env node
/* 売上通知（netlify/lib/uriage.mjs・kyotsu-notify.mjs の slackSales）：累計の数え方・短い形とスレッド・節目・送れない時の逃げ道・共通テスト講座と計画の印刷も同じ形か。
   使い方：node scripts/check-uriage.mjs（外には何も送らない。OUT=ファイル で中身を書き出す） */
import fs from 'node:fs';
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SLACK_SALES_WEBHOOK_URL: 'https://hooks.slack.com/services/x' });
const J = s => new Date(s + '+09:00').toISOString(), ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; };
const NOW = Date.parse(J('2026-12-23T14:43:11')); Date.now = () => NOW;
let down = false, refuse = false, botErr = ''; const sent = [], bot = [], T = {
  kouza_orders: [['K1', 'kobun', 4980, '2026-12-23T14:43:11'], ['K2', 'sugaku1a', 4980, '2026-12-22T10:00:00'], ['K3', 'sugaku1a', 4980, '2026-12-01T00:00:00'], ['K4', 'chuset', 9800, '2026-11-30T23:59:59'], ['K5', 'rika', 4980, '2026-12-23T01:00:00', true], ['K6', 'kagaku', 4980, '2026-12-23T02:00:00']].map(([app_no, kouza, yen, at, test]) => ({ id: app_no, app_no, kouza, yen, test: !!test, paid_at: J(at) })),
  camp_members: [{ code: 'W1', print_paid_at: J('2026-12-23T00:00:00') }, { code: 'W2', print_paid_at: J('2026-12-20T09:00:00') }], word_books: [], settings: [{ value: { orders: ['K6'], prints: ['W2'] } }],
  kyotsu_members: [{ report: { yen: 19800 }, paid_at: J('2026-12-15T23:49:00') }, { report: { yen: 19800 }, paid_at: J('2026-12-23T14:43:11') }] };
globalThis.fetch = async (url, init = {}) => { url = String(url);
  if (url.startsWith('https://hooks')) { const b = JSON.parse(init.body); sent.push(b); return new Response('', { status: refuse && b.blocks ? 400 : 200 }); }
  if (url.startsWith('https://slack.com')) { const b = JSON.parse(init.body); bot.push({ ...b, auth: init.headers.Authorization }); return Response.json(botErr ? { ok: false, error: botErr } : { ok: true, ts: '111.222' }); }
  if (down) return new Response('x', { status: 500 }); if (init.method === 'PATCH') { Object.assign(T.camp_members[0], JSON.parse(init.body)); }
  return Response.json(T[new URL(url).pathname.replace('/rest/v1/', '')] || []); };
const U = await import('../netlify/lib/uriage.mjs'), rows = await U.sold(), t = U.tally(rows, NOW);
ok(t.month === 12 && t.m.n === 4 && t.m.yen === 4980 * 3 + 300, '今月の累計（先月・テスト・試しの分は入れない。月の境目は日本時間）'); ok(t.d.n === 2 && t.d.yen === 5280, '今日の分'); ok(t.all.n === 5 && t.all.yen === 4980 * 3 + 300 + 9800, '全部の累計');
ok(t.by[0].name === '数学1A' && t.by[0].n === 2 && t.by.at(-1).name === U.PRINT, '内訳は、金額の多い順');
// 節目（この1件で越えた時だけ）
const R = L => L.map(([d, n, y = 1000, name = 'a']) => Array.from({ length: n }, (_, i) => ({ name, yen: y, at: J(`${d}T0${Math.min(i, 9)}:00:00`) }))).flat(), ms = L => U.milestone(R(L), U.tally(R(L), NOW), NOW);
ok(/最高記録を更新！　今日 4件目/.test(ms([['2026-12-22', 3], ['2026-12-23', 4]])) && !/最高/.test(ms([['2026-12-22', 3], ['2026-12-23', 5]])) && !/最高/.test(ms([['2026-12-23', 4]])), '節目：1日の最高記録は、越えた時の1回だけ');
ok(/先月の売上（2,500円）を超えました/.test(ms([['2026-11-10', 1, 2500], ['2026-12-20', 2], ['2026-12-23', 1]])) && !/先月/.test(ms([['2026-11-10', 1, 2500], ['2026-12-20', 3], ['2026-12-23', 1]])), '節目：先月を超えた時の1回だけ');
ok(/今月 10件/.test(ms([['2026-12-10', 8], ['2026-12-23', 2]])) && ms([['2026-12-10', 9], ['2026-12-23', 2]]) === '', '節目：今月10件。ふだんは何も出ない'); ok(/はじめての1件/.test(ms([['2026-12-10', 3], ['2026-12-23', 1, 500, 'b']])), '節目：はじめて売れた物');
// 鍵がある時：チャンネルは短く、くわしい物はスレッド
Object.assign(process.env, { SLACK_SALES_BOT_TOKEN: 'xoxb-t', SLACK_SALES_CHANNEL: 'C1' });
const x = { item: '古典講座', yen: 4980, name: 'み<ほ>ん', lv: 12, lines: ['申込番号　*K1*', '支払い　カード'], warn: ['金額が違います'], text: '売れました +4,980円' };
await U.tellSold(x); const top = JSON.stringify(bot[0].blocks), th = JSON.stringify(bot[1].blocks);
ok(bot.length === 2 && !sent.length && bot[0].channel === 'C1' && bot[0].auth === 'Bearer xoxb-t' && !bot[0].thread_ts && bot[1].thread_ts === '111.222', '鍵がある時：1通目がチャンネル、2通目がそのスレッド');
ok(/\*4,980円\*　古典講座　み&lt;ほ&gt;ん さん（高3）/.test(top) && /12月 \*4件 \/ 15,240円\*/.test(top) && /今日 \*2件 \/ 5,280円\*/.test(top) && /:warning: 金額が違います/.test(top) && !/K1|内訳/.test(top), 'チャンネル：金額・何が・だれが・累計・注意だけ'); ok(/申込番号　\*K1\*/.test(th) && /12月の内訳/.test(th) && /5件 \/ 25,040円/.test(th) && /12\/23 14:43/.test(th), 'スレッド：申込番号・内訳・全部の累計');
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(bot, null, 1));
botErr = 'not_in_channel'; await U.tellSold(x); ok(sent.length === 1 && sent[0].blocks && /内訳/.test(sent[0].attachments[0].text), '鍵がだめな時：今までの送り方で届く（くわしい物は下の枠）'); botErr = '';
delete process.env.SLACK_SALES_BOT_TOKEN; await U.tellSold(x); ok(sent.length === 2 && sent[1].text === x.text && sent[1].blocks.length >= 2, '鍵が無い時も届く');
refuse = true; await U.tellSold(x); ok(sent.length === 4 && !sent[3].blocks && sent[3].text === x.text, '形が断られたら、文だけで送り直す'); refuse = false;
down = true; await U.tellSold(x); ok(sent.length === 5 && /古典講座/.test(JSON.stringify(sent[4].blocks)) && !/累計|件 \//.test(JSON.stringify(sent[4])), '累計が読めなくても、売れた知らせは届く'); down = false;
{ const N = await import('../netlify/lib/kyotsu-notify.mjs'), k = sent.length; await N.kyotsuOpened({ name: '見本 太郎', grade: '高3', app_no: '12345', line_name: 'たろう' }, { card: true, yen: 19800 }); const s = sent[k], a = s.attachments[0].text;
  ok(sent.length === k + 1 && /\*19,800円\*　共通テスト講座　見本 太郎 さん（高3）/.test(JSON.stringify(s.blocks)) && /LINEを1通送ってください/.test(JSON.stringify(s.blocks)) && /12月 \*2件 \/ 39,600円\*/.test(JSON.stringify(s.blocks)) && /LINE名「たろう」/.test(a) && /お支払いを確認しました/.test(a) && /12345/.test(a), '共通テスト講座も同じ形。LINE で送る文は、くわしい方に'); }
{ const P = await import('../netlify/lib/camp-print.mjs'); T.camp_members = [{ member_id: 'm', code: 'W12345', pen_name: 'みかん', level: 11, print_paid_at: null }]; const n = sent.length;
  await P.paid({ id: 'cs', client_reference_id: 'campprint_W12345', amount_total: 300, customer_details: { name: '見本' } }); const b = JSON.stringify(sent[n].blocks); ok(sent.length === n + 1 && /\*300円\*　計画の印刷　みかん さん（高2）/.test(b), '計画の印刷も同じ形'); }
{ const h = await import('../netlify/functions/note-sales.mjs'), K = 'k'.repeat(24), go = async b => { const r = await h.default(new Request('https://x.test/', { method: 'POST', body: JSON.stringify(b) })); return { s: r.status, ...(await r.json()) }; }, n = sent.length;
  const A = ['ABCDEF123456', '【慶應義塾大学 経済学部 英語 2025】過去問 全38問の解答・解説と傾向', 780, J('2026-12-23T10:17:00'), false], B = ['mail-1a2b', '早稲田パック', 5480, J('2026-12-20T10:00:00'), true], C = ['old1', '【決定版】丸暗記しない！', 1980, J('2026-11-02T10:00:00'), false], D = ['mail-9z', '新しいマガジン', null, J('2026-12-23T10:18:00'), true];
  ok((await go({ key: '', all: [A] })).s === 401, 'note：合いことばが決まっていない間は、だれも使えない'); process.env.NOTE_SALES_KEY = K; ok((await go({ key: 'ちがう', all: [A], news: [{ id: A[0] }] })).s === 401 && sent.length === n, 'note：合いことばが違うと断る');
  T.note_sales = []; const f = globalThis.fetch, w = []; globalThis.fetch = async (u, i = {}) => { if (String(u).includes('/note_sales') && i.method) { w.push(i.method + (i.body || decodeURIComponent(String(u)))); if (i.method === 'POST') for (const x of JSON.parse(i.body)) { T.note_sales = T.note_sales.filter(r => r.id !== x.id).concat(x); } else T.note_sales = T.note_sales.filter(r => !decodeURIComponent(String(u)).includes('"' + r.id + '"')); return new Response(null, { status: 200 }); } return f(u, i); };
  let r = await go({ key: K, all: [B, C], news: [] }); ok(r.count === 2 && !r.told.length && sent.length === n && T.note_sales.length === 2, 'note：確かめの時は、件数だけ返して Slack には出さない');
  r = await go({ key: K, all: [A, B, C, D], news: [{ id: A[0], buyer: '見本' }, { id: D[0] }] }); const m1 = JSON.stringify((sent[n] || {}).blocks), m2 = JSON.stringify((sent[n + 1] || {}).blocks);
  ok(sent.length === n + 2 && r.told.join() === 'abcdef123456,mail-9z' && /:tada: \*780円\*　note｜慶應義塾 経済学部 英語 2025　見本 さん/.test(m1) && /note　12月 \*2件 \/ 6,260円\*/.test(m1), 'note：売れたら同じ形。累計はシートの全部から（後の分は入れない）'); ok(/:gem: \*金額は確かめ中\*　note マガジン｜新しいマガジン/.test(m2) && /12月 \*3件 \/ 6,260円\*/.test(m2) && /金額がわからない 1件/.test(sent[n + 1].attachments[0].text), 'note：マガジン・金額がまだの時');
  ok(!w.join('').includes('見本'), 'note：買った人の名前は残さない'); await go({ key: K, all: [A, B, C, ['x4', 'd', 1, J('2026-12-01T00:00:00'), false]], news: [] }); ok(!T.note_sales.some(x => x.id === 'mail-9z') && T.note_sales.length === 4, 'note：シートから消えた行は、写しからも消える'); await go({ key: K, all: [A], news: [] }); ok(T.note_sales.length === 4, 'note：読みそこないで少なく届いた時は、消さない');
  // GAS の側（Tsuchi.gs）を、にせの Apps Script で動かす
  const src = fs.readFileSync(new URL('../kakomon-portal/sales-gas/Tsuchi.gs', import.meta.url), 'utf8'), run = (code, key = K) => { const o = [], old = []; const env = { SALES: { HEAD: Array(10), MAGAZINE: 'マガジン' }, salesAmount_: v => (v === '' ? null : Number(v)), PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k === 'NOTE_SALES_KEY' ? key : '') }) }, UrlFetchApp: { fetch: (u, x) => { o.push(JSON.parse(x.payload)); return { getResponseCode: () => code, getContentText: () => JSON.stringify({ ok: true, count: 1, told: ['abc123'] }) }; } }, salesSlackSendOld_: i => old.push(...i), console: { error() {}, log() {} } };
    const sh = { getLastRow: () => 2, getRange: () => ({ getValues: () => [[new Date(NOW), '題', 'マガジン', '', '', '', '', '', 'ABC123', '']] }) }; new Function(...Object.keys(env), src + ';return salesSlackSend_')(...Object.values(env))([{ kind: 'マガジン', row: { p: { orderId: 'ABC123' } }, buyer: '見本' }, { kind: '', text: '警告' }], sh); return { o, old }; };
  let g = run(200); ok(g.o[0].all[0][2] === null && g.o[0].all[0][4] === true && g.o[0].news[0].id === 'ABC123' && g.old.length === 1 && g.old[0].text === '警告', 'GAS：受け口に渡し、注意の文だけ前の送り方'); g = run(500); ok(g.old.length === 2, 'GAS：受け口がだめな時は、全部前の形で送る'); g = run(200, ''); ok(g.old.length === 2 && !g.o.length, 'GAS：合いことばが無い間は、前の形のまま'); }
