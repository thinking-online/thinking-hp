// 大学・学部別講座（20セット）の画面だけを、短く確かめる（1分ほど）。2026/12/28　使い方：node scripts/check-daigaku.mjs（外には何も送らない）
// 全部の学部の紹介・申込・支払い後・ひらいた後・保護者のページを、320・390 × 昼・夜で。見た目（check-app.js の LOOKS）・横のはみ出し・エラー・大事な言葉（英語だけ・1/4・値段）
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), rq = createRequire(import.meta.url), { chromium } = rq('playwright');
await import('../app/ippan/daigaku.js'); await import('../app/ippan/daigaku-irai.js');
{ const C = globalThis.DAIGAKU.chumon, ids = [...globalThis.DAIGAKU.sets, ...C].map(x => x.id), rs = C.flatMap(x => x.rooms.map(r => [x.id, r.id])); if (new Set(ids).size !== ids.length || C.some(x => !/^[a-z]{3,9}\d{1,2}$/.test(x.id)) || rs.some(([i, r]) => !r.startsWith(i + '-') || r.length > 20)) { console.log('NG 20セット以外の表：id が重なっているか、形がちがう'); process.exit(1); } }
 const src = fs.readFileSync(path.join(ROOT, 'scripts/check-app.js'), 'utf8'), a0 = src.indexOf('const LOOKS = ') + 14, LOOKS = eval('(' + src.slice(a0, src.indexOf('\n};\n', a0) + 2) + ')');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' }, H = 'https://thinking-online.com', bad = new Set(), J = [];
const ids = globalThis.DAIGAKU.sets.map(s => s.id), before = '2026-12-29T10:00:00+09:00', after = '2027-01-05T10:00:00+09:00';
const P = [['/app/ippan/kouza/?c=daigaku', before, '英語だけ'], ['/app/ippan/kouza/?c=mhou', '2027-01-02T10:00:00+09:00', '1/4（月）にひらきます', '12/31'], ['/app/ippan/kouza/?c=mhou', after, 'お支払いのあと、自動でひらきます', '12/31']];
for (const i of ids) P.push(['/app/ippan/kouza/?c=' + i, before, '12/31（木）まで'], ['/app/ippan/?pv=kouza&c=' + i + '&st=open', before, '英語だけ'], ['/app/ippan/?pv=kouza&c=' + i + '&st=paid', before, '1/4（月）'], ['/app/ippan/shiharai/?pv=open&c=' + i, before, 'カードで支払う（39,800円）']);
for (const q of ['kouza&c=mhou&st=applied&wait=slow', 'kouza&c=mhou&st=applied&wait=check', 'kouza&c=mhou&st=applied&wait=oya', 'kouza&c=mhou&st=paid&back=1', 'kouza&c=daigaku&st=open', 'home&kz=1&own=dai', 'camp&day=5&plan=1&tab=plus&own=dai']) P.push(['/app/ippan/?pv=' + q, before, '']);
P.push(['/app/ippan/shiharai/?pv=thanks&c=mhou', before, '1/4（月）'], ['/app/ippan/hogosha/?c=mhou', before, '英語だけ'], ['/app/ippan/?pv=kouza&c=wsho&st=paid&own=daiopen', after, '会話文'], ['/app/ippan/?pv=home&kz=1&own=daiopen', after, 'つづきから']);
for (const [q, t] of [['irai', '大学'], ['irai&step=list', '受付番号'], ['irai&uni=東北大学', '徹底解説5年度分'], ['irai&uni=早稲田大学', '政治経済学部'], ['irai&hi=1月20日（水）&uni=東北大学', 'すぐ申し込めます'], ['unik', 'できた巻'], ['iraik', 'あと'], ['iraik&zero=1', 'いま、返事を待っている人はいません'], ['kouza&c=irai305127&st=open', '39,800'], ['kouza&c=irai305127&st=paid', 'お申込みを受け付けました']]) P.push(['/app/ippan/?pv=' + q, before, t]);
P.push(['/app/ippan/shiharai/?pv=open&c=irai305127', before, '英語だけ'], ['/app/ippan/?pv=kouza&c=mhou&st=paid', after, '過去問の徹底解説'], ['/app/ippan/?pv=kouza&c=kdai&st=paid', after, '過去問の徹底解説'], ['/app/ippan/?pv=home&kz=1&own=dai', after, '徹底解説は、もう見られます']);
const ONLY = process.env.ONLY || '';   // 分けて流す時：ONLY=320・ONLY=390・ONLY=switch（何も付けなければ全部）
for (const w of [320, 390]) if (!ONLY || ONLY === String(w)) for (const s of ['light', 'dark']) for (const p of P) J.push([w, s, ...p]);
const b = await chromium.launch(), n = J.length;
await Promise.all(Array.from({ length: 5 }, async () => { while (J.length) {
  const [w, s, u, now, want, no] = J.shift(), t = u + ' ' + w + (s === 'dark' ? '夜' : '昼') + '：', c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: s, reducedMotion: 'reduce' }), p = await c.newPage(); p.on('pageerror', e => bad.add(t + 'エラー ' + e.message));
  await p.addInitScript(x => { const D = Date.now, d = Date.parse(x) - D(); Date.now = () => D() + d; }, now);
  await p.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== H) return r.abort(); if (x.pathname.includes('/functions/')) return r.fulfill({ json: { open: { daigaku: true, sugaku: true }, room: {} } }); let f = path.join(ROOT, x.pathname); if (f.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
  try { await p.goto(H + u); await p.waitForTimeout(350);
    const x = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, t: document.body.innerText })); if (x.o > 0) bad.add(t + '横に ' + x.o + 'px はみ出し');
    if (want && !x.t.replace(/\s/g, '').includes(want)) bad.add(t + '「' + want + '」が無い'); if (no && x.t.includes(no)) bad.add(t + '「' + no + '」が残っている');
    const B = await p.$('.kz-bar'); if (B) for (const m of await p.evaluate(LOOKS, '.kz-bar')) bad.add(t + '下の帯：' + m);
    await p.addStyleTag({ content: '.kz-bar, #tabbar, .ol-bar, .cs-tabs, .cs-bar { display: none !important }' }); for (const m of await p.evaluate(LOOKS, 'body')) bad.add(t + m);   // 下に固定の帯は、中身と重なって当たり前なので、外して見る
  } catch (e) { bad.add(t + e.message.split('\n')[0]); }
  await c.close(); } }));
/* 受付のスイッチが入るまで、本番のアドレスではどこにも出ない・申し込めない（塾長 2026/12/28）。入れると、同じアドレスでそのまま出る */
if (!ONLY || ONLY === 'switch') { let on = false; const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== H) return r.abort(); if (x.pathname.includes('/functions/')) return r.fulfill({ json: { open: { daigaku: on, sugaku: true }, room: {} } }); let f = path.join(ROOT, x.pathname); if (f.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
  const see = async u => { const p = await c.newPage(); p.on('pageerror', e => bad.add('スイッチ ' + u + '：エラー ' + e.message)); await p.goto(H + u); await p.waitForTimeout(700); const t = await p.evaluate(() => document.body.innerText); await p.close(); return /学部別|39,800|明治 法学部/.test(t); };
  const U = ['/app/ippan/kouza/', '/app/ippan/kouza/?c=daigaku', '/app/ippan/kouza/?c=mhou', '/app/ippan/hogosha/?c=mhou', '/app/ippan/kouza/tokushoho.html'];
  for (const u of U) if (await see(u)) bad.add('スイッチの前なのに出ている：' + u); on = true; for (const u of U) if (!await see(u)) bad.add('スイッチを入れたのに出ない：' + u);
  // 家勉部の中：ログインした人がアドレスで開いた時
  const inApp = async (id, o, api) => { on = o; const p = await c.newPage(); await p.goto(H + '/app/ippan/?pv=home'); await p.waitForTimeout(400);
    const r = await p.evaluate(async ([id, api]) => { const X = Kouza.ctx, C = []; X.pv = null; X.pvSt = null; Kouza.have = {}; let h = 0; X.home = () => { h++; }; X.api = (op, b) => { C.push(op); return Promise.resolve(api[op] || {}); }; Kouza._open({}, {}); Kouza.open(id); await new Promise(r => setTimeout(r, 700)); const s = [...document.querySelectorAll('.ip-scr.on')].map(x => x.id).join(); return { h, s, C }; }, [id, api]); await p.close(); return r; };
  const none = { irai: { irai: [] }, kouza: { kouza: { id: 'mhou', name: '明治 法学部 英語', status: 'none', open: true } } }, had = { irai: { irai: [{ no: 'R100001', uni: 'x', fac: 'y', status: 'new', at: new Date().toISOString(), deliver: '', reply: '', note: '' }] }, kouza: { kouza: { id: 'mhou', name: '明治 法学部 英語', status: 'paid', open: false } } };
  for (const id of ['irai', 'mhou']) { let r = await inApp(id, false, none); if (!r.h || /irai|kouza/.test(r.s)) bad.add('スイッチの前なのに、家勉部で開く：' + id + ' ' + JSON.stringify(r)); r = await inApp(id, true, none); if (r.h || !/irai|kouza/.test(r.s)) bad.add('スイッチを入れたのに、家勉部で開かない：' + id + ' ' + JSON.stringify(r)); r = await inApp(id, false, had); if (r.h || !/irai|kouza/.test(r.s)) bad.add('もう申し込んだ人が、閉じた後に見られない：' + id + ' ' + JSON.stringify(r)); }
  await c.close(); }
await b.close(); bad.forEach(x => console.log('NG ' + x)); console.log(bad.size ? 'NG ' + bad.size : '全部 OK（' + n + '画面）'); process.exit(bad.size ? 1 : 0);
