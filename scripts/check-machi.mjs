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
  if (t === 'settings') return J([{ value: /eq\.camp\b/.test(q) ? DB.camp : {} }]);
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
ok(!r.d.me.text && /^[A-Z0-9]{6}$/.test(r.d.me.invite || ''), '受け口：紹介コードが届く・テキストのリンクはまだ無い'); DB.refs = [{ code: 'W2' }, { code: 'W3' }]; r = await call({ op: 'me' }); ok(r.d.me.camp.refs === 2, '受け口：待っている間も、紹介で申し込んだ人数が届く'); DB.camp.text = 'https://example.com/t.pdf'; r = await call({ op: 'me' }); ok(r.d.me.camp.text === DB.camp.text, '受け口：申し込んだ人に、テキストのリンクが届く'); { const c = DB.cm; DB.cm = null; r = await call({ op: 'me' }); ok(!r.d.me.camp.text, '受け口：申し込んでいない人には、テキストのリンクを渡さない'); DB.cm = c; } DB.camp.text = 'javascript:1'; r = await call({ op: 'me' }); ok(!r.d.me.camp.text, '受け口：https のリンクだけ'); DB.camp.text = 'https://example.com/t.pdf';
DB.tester = true; r = await call({ op: 'me' }); ok(r.d.me.camp.joined && !r.d.me.camp.wait, '受け口：確かめる人には、中身が見える'); DB.tester = false;
delete DB.camp.wait; r = await call({ op: 'me' }); ok(r.d.me.camp.joined && !r.d.me.camp.applied && !('wait' in r.d.me.camp), '受け口：wait を消すと、合宿に入れる'); r = await call({ op: 'camp' }); ok(r.d.camp && r.d.camp.me && r.d.camp.me.code === c1, '受け口：中身も同じ番号で出る');
globalThis.fetch = real;
// ---- 画面 ----
const { chromium } = createRequire(import.meta.url)('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json' }, sv = { applied: null, ready: false };
const cap = () => ({ can: true, open: true, joined: sv.ready, code: 'W11111', ...(sv.ready ? {} : { wait: '12/23（水）の夕方ごろ', applied: sv.applied || undefined, text: sv.applied ? sv.text : undefined, invite: 'K7M2QX' }) }), me = () => ({ nickname: 'n', lineName: 'n', grade: '高2', role: '高校生', level: 11, onboarded: true, juku: false, camp: cap(), kouza: {} });
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u.startsWith('/.netlify')) { let d = ''; q.on('data', x => d += x); q.on('end', () => { const b = JSON.parse(d || '{}'); if (b.op === 'camp_apply') sv.applied = { code: 'W11111', pen: b.pen, given: b.given, pref: b.pref, lv: b.level }; s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(b.op === 'me' ? { me: me() } : b.op === 'camp_apply' ? { camp: null, me: cap() } : b.op === 'camp' ? { camp: null, n: 7 } : { open: {}, room: {}, ok: true })); }); return; }
  let f = path.join(R, decodeURIComponent(u)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0); await new Promise(x => srv.once('listening', x));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000); p.on('pageerror', e => bad.push('画面のエラー ' + e.message));
const key = (fs.readFileSync(R + '/app/ippan/index.html', 'utf8').match(/K = \{ s: '([^']+)'/) || [])[1]; await p.addInitScript(k => { try { localStorage.setItem(k, JSON.stringify({ token: 'x.y.z', exp: Date.now() + 9e8 })); } catch (e) {} }, key);
await p.goto(`http://localhost:${srv.address().port}/app/ippan/`); await p.waitForTimeout(1200); await p.evaluate(() => 0);
const has = await p.$('[data-apply]'); ok(!!has, '画面：申込のページが出る');
if (has) { await p.evaluate(() => document.querySelector('[data-apply]').click()); await p.waitForSelector('#s-apply.on'); await p.click('[data-lv="11"]'); for (const [k, v] of [['apPen', 'ペン'], ['apFam', '山田'], ['apGiv', '太郎'], ['apFamK', 'やまだ'], ['apGivK', 'たろう']]) await p.fill('#' + k, v); await p.selectOption('#apPref', '広島');
  ok((await p.innerText('#apLeft')).includes('12/23（水）の夕方ごろ'), '画面：申し込む前に、いつ入れるかが書いてある'); await p.click('#apGo'); await p.waitForSelector('.mc-top'); const t = await p.innerText('#winBody'); ok(/申込、完了/.test(t) && t.includes('W11111') && t.includes('広島代表') && t.includes('12/23') && t.includes('夕方ごろ') && /LINEで連絡します/.test(t), '画面：「申込、完了！」と番号・入れる時が出る');
  ok(!(await p.$('#campbar:not([hidden])')) && !/自習室に入る/.test(await p.innerText('body')), '画面：合宿の中身・自習室のボタンは出ない'); ok(/もうすぐ、ここで読めます/.test(t) && !(await p.$('.mc-text a')), '画面：テキストのリンクが無い間は「もうすぐ」');
  sv.text = 'https://example.com/t.pdf'; await p.reload(); await p.waitForTimeout(1200); ok(await p.getAttribute('.mc-text a.t-btn', 'href') === sv.text, '画面：リンクが入ると、読むボタンが出る'); await p.click('[data-mc="a"]'); ok(await p.getAttribute('[data-mc="a"]', 'aria-pressed') === 'true', '画面：準備の印がつく'); ok(!(await p.isVisible('#iriBar')), '画面：開き直しても、もう一度申込をすすめない'); }
await b.close(); srv.close(); console.log(bad.length ? '直す所：' + bad.join(' / ') : '全部 OK'); process.exit(bad.length ? 1 : 0);
