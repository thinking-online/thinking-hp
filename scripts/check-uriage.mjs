#!/usr/bin/env node
/* 売上通知（netlify/lib/uriage.mjs）：累計の数え方・並びの形・読めない時も知らせが届くか。使い方：node scripts/check-uriage.mjs（外には何も送らない。OUT=ファイル で並びを書き出す） */
import fs from 'node:fs';
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', SLACK_SALES_WEBHOOK_URL: 'https://hooks.slack.com/services/x' });
const J = s => new Date(s + '+09:00').toISOString(), ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; };
const NOW = Date.parse(J('2026-12-23T14:43:11')); Date.now = () => NOW;
let down = false, refuse = false; const sent = [], T = {
  kouza_orders: [['K1', 'kobun', 4980, '2026-12-23T14:43:11'], ['K2', 'sugaku1a', 4980, '2026-12-22T10:00:00'], ['K3', 'sugaku1a', 4980, '2026-12-01T00:00:00'], ['K4', 'chuset', 9800, '2026-11-30T23:59:59'], ['K5', 'rika', 4980, '2026-12-23T01:00:00', true], ['K6', 'kagaku', 4980, '2026-12-23T02:00:00']].map(([app_no, kouza, yen, at, test]) => ({ id: app_no, app_no, kouza, yen, test: !!test, paid_at: J(at) })),
  camp_members: [{ code: 'W1', print_paid_at: J('2026-12-23T00:00:00') }, { code: 'W2', print_paid_at: J('2026-12-20T09:00:00') }], word_books: [], settings: [{ value: { orders: ['K6'], prints: ['W2'] } }] };
globalThis.fetch = async (url, init = {}) => { if (String(url).startsWith('https://hooks')) { const b = JSON.parse(init.body); sent.push(b); return new Response('', { status: refuse && b.blocks ? 400 : 200 }); }
  if (down) return new Response('x', { status: 500 }); return Response.json(T[new URL(url).pathname.replace('/rest/v1/', '')] || []); };
const U = await import('../netlify/lib/uriage.mjs');
const t = U.tally(await U.sold(), NOW);
ok(t.month === 12 && t.m.n === 4 && t.m.yen === 4980 * 3 + 300, '今月の累計（先月・テスト・試しの分は入れない。月の境目は日本時間）'); ok(t.d.n === 2 && t.d.yen === 5280, '今日の分'); ok(t.all.n === 5 && t.all.yen === 4980 * 3 + 300 + 9800, '全部の累計');
ok(t.by[0].name === '数学1A' && t.by[0].n === 2 && t.by.at(-1).name === U.PRINT, '内訳は、金額の多い順');
const x = { kind: '家勉部の講座', item: '古典講座', yen: 4980, name: 'み<ほ>ん', lv: 12, lines: ['申込番号 K1', 'カード'], warn: ['金額が違います'], text: '売れました +4,980円' };
await U.tellSold(x); const s = JSON.stringify(sent[0].blocks);
ok(sent.length === 1 && sent[0].text === x.text && /古典講座/.test(s) && /4,980円/.test(s) && /み&lt;ほ&gt;ん さん（高3）/.test(s) && /12\/23 14:43/.test(s) && /12月の累計/.test(s) && /4件 \/ 15,240円/.test(s) && /:warning:/.test(s), '何が・いくら・だれ・いつ・累計・注意が入る');
ok(sent[0].blocks.length <= 50 && sent[0].blocks.every(b => !b.text || b.text.text.length <= 3000), 'Slack の長さの上限の中'); if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(sent[0].blocks));
refuse = true; await U.tellSold(x); ok(sent.length === 3 && !sent[2].blocks && sent[2].text === x.text, '並びが断られたら、文だけで送り直す'); refuse = false;
down = true; await U.tellSold(x); ok(sent.length === 4 && /古典講座/.test(JSON.stringify(sent[3].blocks)) && !/累計/.test(JSON.stringify(sent[3].blocks)), '累計が読めなくても、売れた知らせは届く');
down = false; { const P = await import('../netlify/lib/camp-print.mjs'); T.camp_members = [{ member_id: 'm', code: 'W12345', pen_name: 'みかん', level: 11, print_paid_at: null }]; const n = sent.length;
  const f = globalThis.fetch; globalThis.fetch = async (u, i = {}) => { if (i.method === 'PATCH') Object.assign(T.camp_members[0], JSON.parse(i.body)); return f(u, i); };
  await P.paid({ id: 'cs', client_reference_id: 'campprint_W12345', amount_total: 300, customer_details: { name: '見本' } }); const b = JSON.stringify(sent[n].blocks); ok(sent.length === n + 1 && /計画の印刷が売れました/.test(b) && /みかん さん（高2）/.test(b) && /300円/.test(b) && /12月の累計/.test(b), '計画の印刷も、同じ形で届く'); }
