/* 申込だけ先に受けている間（settings の camp.wait）の確かめ。node scripts/check-machi.mjs
   受け口：偽物のデータベースで、本物の ippan.mjs を動かす。画面：本物の画面で、申込 → 待ち画面 → 準備ができたら合宿の画面 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), bad = [], ok = (c, t) => { console.log((c ? 'OK ' : 'NG ') + t); if (!c) bad.push(t); };
// ---- 受け口 ----
import crypto from 'node:crypto'; process.env.SUPABASE_JWT_PRIVATE_KEY = JSON.stringify({ ...crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }), kid: 'test', alg: 'ES256' });
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', IPPAN_SESSION_SECRET: 's'.repeat(48), PORTAL_SESSION_SECRET: 's'.repeat(48), SUPABASE_JWT_SECRET: 's'.repeat(48), SESSION_SECRET: 's'.repeat(48) });
const DB = { camp: { open: true, wait: '12/23（水）の夕方ごろ' }, cm: null, tester: false, calls: [] };
const ID = '11111111-1111-4111-8111-111111111111', real = globalThis.fetch, J = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
globalThis.fetch = async (u, o = {}) => {
  const x = String(u); if (!x.startsWith('https://db.test')) { DB.calls.push(x); return J({}, 500); } const q = decodeURIComponent(x.split('/rest/v1/')[1]), t = q.split('?')[0], m = o.method || 'GET'; DB.calls.push(m + ' ' + t);
  if (t === 'settings') return J([{ value: /eq\.camp_early\b/.test(q) ? DB.early : /eq\.camp\b/.test(q) ? DB.camp : {} }]);
  if (t === 'ippan_members') return J([{ id: ID, nickname: 'てすと', line_name: 'L', grade: '高2', role: '高校生', level: 11, onboarded_at: '2026-12-20', stopped: false, tester: DB.tester, answers: {} }]);
  if (t === 'camp_members' && /ref_by=eq/.test(q)) return J(DB.refs || []);
  if (t === 'camp_members') { if (m === 'POST') { DB.cm = { ...JSON.parse(o.body) }; return J([DB.cm], 201); } return J(DB.cm ? [DB.cm] : []); }
  if (t === 'rpc/camp_board_get') return J({ shared: { n: 3, live: { all: 0 }, top: [], prefs: [], ew: { e: {}, w: {} } }, person: DB.cm ? { code: DB.cm.code, pen: 'p', lv: 11, pref: '広島', mins: [], marks: {}, near: [] } : null });
  return J([]);
};
const S = await import(R + '/netlify/lib/ippan-session.mjs').catch(() => null) || await import(R + '/netlify/lib/session.mjs');
const mk = Object.values({ ...S }).find(f => typeof f === 'function' && /issueIppanSession/.test(f.name)) || (await Promise.all(fs.readdirSync(R + '/netlify/lib').filter(f => /issueIppanSession/.test(fs.readFileSync(R + '/netlify/lib/' + f, 'utf8'))).map(f => import(R + '/netlify/lib/' + f)))).map(m => m.issueIppanSession).find(Boolean);
const call = async (b) => { const h = (await import(R + '/netlify/functions/ippan.mjs?' + Math.random())).default; const r = await h(new Request('https://x.test/', { method: 'POST', headers: { authorization: 'Bearer ' + mk(ID).token }, body: JSON.stringify(b) })); return { s: r.status, d: await r.json() }; };
const A = { op: 'camp_apply', pen: 'ペン', level: 11, pref: '広島', family: '山田', given: 'たろう', familyKana: 'やまだ', givenKana: 'たろう' };
let r = await call({ op: 'me' }); ok(r.d.me && r.d.me.camp.can && r.d.me.camp.wait && !r.d.me.camp.joined && !r.d.me.camp.applied, '受け口：申し込む前は、申し込める・待ちの時刻が届く');
r = await call(A); ok(r.d.camp === null && r.d.me && /^W\d{5}$/.test(r.d.me.applied && r.d.me.applied.code) && !r.d.me.joined, '受け口：申し込むと、番号だけ。合宿の中身・自習室のリンクは出ない'); ok(DB.cm && DB.cm.pref === '広島', '受け口：申込は台帳に残る');
r = await call({ op: 'camp' }); ok(r.d.camp === null && !JSON.stringify(r.d).includes('link'), '受け口：待っている間は、合宿の中身を返さない'); const c1 = DB.cm.code; r = await call(A); ok(r.d.me.applied.code === c1, '受け口：2回押しても、番号は同じ');
ok(!r.d.me.text && /^[A-Z0-9]{6}$/.test(r.d.me.invite || ''), '受け口：紹介コードが届く・テキストのリンクはまだ無い'); DB.refs = [{ code: 'W2' }, { code: 'W3' }]; r = await call({ op: 'me' }); ok(r.d.me.camp.refs === 2, '受け口：待っている間も、紹介で申し込んだ人数が届く');
DB.tester = true; r = await call({ op: 'me' }); ok(r.d.me.camp.joined && !r.d.me.camp.wait, '受け口：確かめる人には、中身が見える'); DB.tester = false;
// 先に入ってもらう人（settings の camp_early）：待ちを消した後の、ふつうの合宿生とまったく同じ物が届く
{ const both = async () => JSON.stringify([(await call({ op: 'me' })).d, (await call({ op: 'camp' })).d]); DB.early = ['22222222-2222-4222-8222-222222222222']; r = await call({ op: 'me' }); ok(r.d.me.camp.wait && !r.d.me.camp.joined, '先に入る人：ほかの人は、待ち画面のまま');
  DB.early = [ID]; const a = await both(), w = DB.camp.wait; r = await call({ op: 'camp_open' }); ok(!!r.d.wait, '先に入る人：みんなへの案内は「待ち」のまま'); delete DB.camp.wait; DB.early = null; const b = await both(); DB.camp.wait = w;
  ok(a === b && /"joined":true/.test(a) && !/"tester":true/.test(a), '先に入る人：開けた後のふつうの合宿生と、届く物がまったく同じ（確かめる人の印も無い）'); }
// 冬休みテキスト（ポータルの中だけで読む本）
globalThis.__sign = 0; { const f0 = globalThis.fetch; globalThis.fetch = async (u, o = {}) => { if (String(u) === 'https://db.test/storage/v1/object/sign/kouza') { const q = JSON.parse(o.body); globalThis.__sign++; globalThis.__exp = q.expiresIn; return J(q.paths.map(p => ({ path: p, signedURL: '/object/sign/kouza/' + p + '?token=t' }))); } return f0(u, o); }; }
r = await call({ op: 'yomu', book: 'fuyu-text-2026' }); ok(r.d.error === 'not_open' && !globalThis.__sign, 'テキスト：camp.text を true にするまで、申し込んだ人にも渡さない');
DB.camp.text = 'https://drive.google.com/x'; r = await call({ op: 'me' }); ok(!r.d.me.camp.text, 'テキスト：外のリンクを入れても、画面に渡さない');
DB.camp.text = true; r = await call({ op: 'me' }); ok(r.d.me.camp.text === true, 'テキスト：true にすると、申し込んだ人に「読む」が出る');
r = await call({ op: 'yomu', book: 'fuyu-text-2026' }); ok(r.d.pages && r.d.pages.length === 112 && r.d.pages.every(x => x.startsWith('https://db.test/storage/v1/object/sign/')) && globalThis.__exp === 1800, 'テキスト：112ページ・30分だけのリンク');
r = await call({ op: 'yomu', book: '__proto__' }); ok(r.d.error && !r.d.pages, 'テキスト：決めた本のほかは開かない');
{ const cm = DB.cm, n = globalThis.__sign; DB.cm = null; r = await call({ op: 'yomu', book: 'fuyu-text-2026' }); ok(r.d.error === 'not_open' && globalThis.__sign === n, 'テキスト：申し込んでいない人には渡さない'); r = await call({ op: 'me' }); ok(!r.d.me.camp.text, 'テキスト：申し込んでいない人に「読む」は出ない'); DB.cm = cm; }
delete DB.camp.text; delete DB.camp.wait; r = await call({ op: 'me' }); ok(r.d.me.camp.joined && !r.d.me.camp.applied && !('wait' in r.d.me.camp), '受け口：wait を消すと、合宿に入れる'); r = await call({ op: 'camp' }); ok(r.d.camp && r.d.camp.me && r.d.camp.me.code === c1, '受け口：中身も同じ番号で出る');
globalThis.fetch = real;
// ---- 画面 ----
const { chromium } = createRequire(import.meta.url)('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json' }, sv = { applied: null, ready: false };
const cap = () => ({ can: true, open: true, joined: sv.ready, code: 'W11111', ...(sv.ready ? {} : { wait: '12/23（水）の夕方ごろ', applied: sv.applied || undefined, text: sv.applied ? sv.text : undefined, invite: 'K7M2QX' }) }), me = () => ({ nickname: 'n', lineName: 'n', grade: '高2', role: '高校生', level: 11, onboarded: true, juku: false, camp: cap(), kouza: {} });
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u.startsWith('/.netlify')) { let d = ''; q.on('data', x => d += x); q.on('end', () => { const b = JSON.parse(d || '{}'); if (b.op === 'yomu') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ pages: Array(112).fill('/app/img/338998812d.webp'), secs: 1800 })); } if (b.op === 'camp_apply') sv.applied = { code: 'W11111', pen: b.pen, given: b.given, pref: b.pref, lv: b.level }; s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(b.op === 'me' ? { me: me() } : b.op === 'camp_apply' ? { camp: null, me: cap() } : b.op === 'camp' ? { camp: null, n: 7 } : { open: {}, room: {}, ok: true })); }); return; }
  let f = path.join(R, decodeURIComponent(u)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0); await new Promise(x => srv.once('listening', x));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000); p.on('pageerror', e => bad.push('画面のエラー ' + e.message));
const key = (fs.readFileSync(R + '/app/ippan/index.html', 'utf8').match(/K = \{ s: '([^']+)'/) || [])[1]; await p.addInitScript(k => { try { localStorage.setItem(k, JSON.stringify({ token: 'x.y.z', exp: Date.now() + 9e8 })); } catch (e) {} }, key);
await p.goto(`http://localhost:${srv.address().port}/app/ippan/?mekuri=0`);   // テキストは、前の「横に送る形」で確かめる（紙をめくる形は check-mekuri.mjs）
 await p.waitForTimeout(1200); await p.evaluate(() => 0);
const has = await p.$('[data-apply]'); ok(!!has, '画面：申込のページが出る');
if (has) { await p.evaluate(() => document.querySelector('[data-apply]').click()); await p.waitForSelector('#s-apply.on'); await p.click('[data-lv="11"]'); for (const [k, v] of [['apPen', 'ペン'], ['apFam', '山田'], ['apGiv', '太郎'], ['apFamK', 'やまだ'], ['apGivK', 'たろう']]) await p.fill('#' + k, v); await p.selectOption('#apPref', '広島');
  ok((await p.innerText('#apLeft')).includes('12/23（水）の夕方ごろ'), '画面：申し込む前に、いつ入れるかが書いてある'); await p.click('#apGo'); await p.waitForSelector('.mc-top'); const t = await p.innerText('#winBody'); ok(/申込、完了/.test(t) && t.includes('W11111') && t.includes('広島代表') && t.includes('12/23') && t.includes('夕方ごろ') && /LINEで連絡します/.test(t), '画面：「申込、完了！」と番号・入れる時が出る');
  ok(!(await p.$('#campbar:not([hidden])')) && !/自習室に入る/.test(await p.innerText('body')), '画面：合宿の中身・自習室のボタンは出ない'); ok(/もうすぐ、ここで読めます/.test(t) && !(await p.$('.mc-text [data-yomu]')), '画面：テキストのリンクが無い間は「もうすぐ」');
  sv.text = true; await p.reload(); await p.waitForTimeout(1200); ok(!!(await p.$('.mc-text button.t-btn[data-yomu]')), '画面：読めるようになると、読むボタンが出る'); await p.click('.mc-text button.t-btn[data-yomu]'); await p.waitForSelector('.ym-ls li.ok'); ok(await p.innerText('.ym-bot p b') === '1' && !(await p.$('.ym a')), '画面：ポータルの中で本が開く（外へのリンクは無い）');
  await p.mouse.click(380, 400); await p.waitForTimeout(700); ok(await p.innerText('.ym-bot p b') === '2', '画面：右はしを押すと、次のページ'); await p.click('[data-ym="toc"]'); await p.click('.ym-toc [data-go="72"]'); await p.waitForSelector('li[data-p="72"].ok'); ok(await p.innerText('.ym-bot p b') === '72', '画面：もくじから飛べる'); await p.goBack(); await p.waitForTimeout(200); ok(!(await p.$('.ym')) && !!(await p.$('.mc-text')), '画面：もどるボタンで、本がとじる'); await p.click('.mc-text button.t-btn[data-yomu]'); await p.waitForSelector('li[data-p="72"].ok'); ok(true, '画面：前に読んだ所から開く'); await p.click('[data-ym="close"]'); await p.waitForTimeout(200); await p.click('[data-mc="a"]'); ok(await p.getAttribute('[data-mc="a"]', 'aria-pressed') === 'true', '画面：準備の印がつく'); ok(!(await p.isVisible('#iriBar')), '画面：開き直しても、もう一度申込をすすめない'); }
await b.close(); srv.close(); console.log(bad.length ? '直す所：' + bad.join(' / ') : '全部 OK'); process.exit(bad.length ? 1 : 0);
