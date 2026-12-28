// 合宿の画面に出すセミナーのお知らせ（netlify/lib/seminar.mjs・app/ippan/seminar.js）を確かめる。使い方：node scripts/check-seminar.mjs（外には何も送らない。SHOTS=フォルダ で画面写真）
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
import { pick } from '../netlify/lib/seminar.mjs';
let ng = 0; const ok = (c, m) => { if (!c) { ng++; process.exitCode = 1; } if (!c || process.env.V) console.log(c ? 'OK' : 'NG', m); };

/* ---------- 選び方（受け口） ---------- */
const U = 'https://example.com/j/1', at = t => Date.parse('2026-12-28T' + t + ':00+09:00');
const semi = { on: true, juku: false, list: [
  { id: 's19', lv: [7, 8, 9, 10, 11], title: '19時の回', lead: 'あ', start: '2026-12-28T19:00:00+09:00', end: '2026-12-28T20:15:00+09:00', url: U },
  { id: 's21', lv: [12, 13], title: '21時の回', lead: 'い', start: '2026-12-28T21:00:00+09:00', end: '2026-12-28T22:15:00+09:00', url: U }] };
const P = (who, t, s = semi) => pick({ semi: s }, who, at(t));
for (const lv of [7, 8, 9, 10, 11]) ok(P({ lv }, '14:00')?.id === 's19', '学年 ' + lv + '：19時の回');
for (const lv of [12, 13]) ok(P({ lv }, '14:00')?.id === 's21', '学年 ' + lv + '：21時の回');
ok(P({ lv: 6 }, '14:00') === null && P({}, '14:00') === null, '学年がちがう・わからない人には出さない');
ok(!('url' in P({ lv: 10 }, '18:29')) && P({ lv: 10 }, '18:30').url === U && P({ lv: 10 }, '20:14').url === U, '入口は30分前から終わりまで');
ok(P({ lv: 10 }, '20:15') === null, '終わったら渡さない');
ok(!JSON.stringify(P({ lv: 10 }, '18:29')).includes('example.com'), '30分前までは、返事のどこにも URL が無い');
for (const u of ['http://example.com/', 'javascript:alert(1)', '', null, 5, 'https://a:b@example.com/']) { const r = P({ lv: 10 }, '19:00', { on: true, list: [{ ...semi.list[0], url: u }] }); ok(r && !('url' in r), 'https でない入口は渡さない：' + u); }
ok(P({ lv: 10, juku: true }, '19:00') === null && P({ lv: 10, juku: true, tester: true }, '19:00', { ...semi, juku: true }) === null, '塾生には、設定に何を書いても渡さない（URL も）');
// だれに渡すか：受け口（ippan.mjs の campView）が pick に渡す見分け方を、そのまま取り出して4通りで確かめる
{ const f = fs.readFileSync(new URL('../netlify/functions/ippan.mjs', import.meta.url), 'utf8'), m = f.match(/Semi\.pick\(campCfg\.v, (\{.*?\})\);/), who = m && new Function('cm', 'r', 'return ' + m[1]), to = (cm, r) => pick({ semi }, who({ level: 10, ...cm }, r), at('19:00'));
  ok(!!who, '受け口の見分け方が読める');
  ok(to({ juku: true }, { person_id: 'p', jk: {} }) === null, '塾生（ポータルから）：渡さない'); ok(to({ juku: false }, { person_id: 'p' }) === null, '塾生（家勉部のLINEから・person_id あり）：渡さない');
  ok(to({ juku: false }, { person_id: null, tester: true })?.url === U, '確かめる人：渡す'); ok(to({ juku: false }, { person_id: null })?.url === U, '合宿の一般の人：渡す'); }
{ const g = P({ lv: 10 }, '14:00', { on: true, list: [{ ...semi.list[0], stamp: '緊急開催決定！', sub: 5, call: '高1・高2のきみへ' }] }); ok(g.stamp === '緊急開催決定！' && g.sub === '' && g.call === '高1・高2のきみへ' && !('stamp' in P({ lv: 10 }, '14:00')), '「緊急開催決定！」は、書いた時だけ'); }
ok(P({ lv: 10 }, '14:00', { ...semi, on: 'tester' }) === null && P({ lv: 10, tester: true }, '14:00', { ...semi, on: 'tester' }).id === 's19' && P({ lv: 10 }, '14:00', { ...semi, on: false }) === null, 'on: false・tester');
ok(pick({ open: true }, { lv: 10 }) === undefined && pick(null, { lv: 10 }) === undefined && pick({}, { lv: 10 }) === undefined, 'semi が無い時は、返事に何も足さない');
for (const bad of ['x', 5, true, [], {}, { on: true }, { on: true, list: 'x' }, { on: true, list: [null, 1, {}, { id: 'a' }, { id: 'a', title: 'b', lv: 10, start: 'x', end: 'y' }, { id: 'a', title: 'b', lv: [10], start: semi.list[0].end, end: semi.list[0].start }] }]) ok(P({ lv: 10 }, '14:00', bad) === null, '形がおかしい時：' + JSON.stringify(bad));
for (const [im, r] of [['/app/img/a1.webp', true], ['https://example.com/a.webp', false], ['/app/img/../x.webp', false], ['/app/img/a.webp" onload="x', false], [5, false], [undefined, false]]) { const g = P({ lv: 10 }, '14:00', { on: true, list: [{ ...semi.list[0], img: im, icon: im }] }); ok(g && ('img' in g) === r && ('icon' in g) === r, '画像は app/img の webp だけ：' + im); }
ok(pick({ semi }, null) === null, '例外を外に出さない');
{ const f = fs.readFileSync(new URL('../netlify/functions/ippan.mjs', import.meta.url), 'utf8'); ok(/try \{ await campOpen\(\); const semi = Semi\.pick\(/.test(f), '受け口は try の中で呼ぶ'); }

/* ---------- 画面 ---------- */
const { chromium } = createRequire(import.meta.url)('playwright'), R = path.resolve(import.meta.dirname, '..'), src = fs.readFileSync(path.join(R, 'scripts/check-app.js'), 'utf8');
const LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 'const LOOKS = '.length, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');
const M = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp' };
const s = http.createServer((q, r) => { let p = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (x, d) => { r.writeHead(x ? 404 : 200, { 'content-type': M[path.extname(p)] || 'application/octet-stream' }); r.end(d || ''); }); });
await new Promise(f => s.listen(0, f));
const b = await chromium.launch(), base = 'http://localhost:' + s.address().port + '/app/ippan/?pv=camp&day=5&plan=1';
const open = async (q, { w = 390, h = 844, theme = 'light', init, block, clock, motion } = {}) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: process.env.SHOTS ? 2 : 1, colorScheme: theme, reducedMotion: motion ? 'no-preference' : 'reduce' }), p = await c.newPage();
  p.on('pageerror', z => ok(false, q + ' エラー ' + z.message)); if (clock) await p.clock.install();
  await p.route(u => !u.href.startsWith('http://localhost'), r => r.abort()); if (block) await p.route(block, r => r.fulfill({ status: 404, body: '' }));
  await p.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme); if (init) await p.addInitScript(init);
  await p.goto(base + q); await p.waitForSelector('.c-hero', { state: 'attached' }); if (clock) await p.clock.runFor(1200); else await p.waitForTimeout(950); return p;
};
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'semi-' + n + '.png') }); };
const looks = async (p, sel, n) => { for (const m of await p.evaluate(LOOKS, sel)) ok(false, n + '：' + m); };
const has = (p, sel) => p.evaluate(x => { const e = document.querySelector(x); return !!(e && e.getClientRects().length); }, sel);

const LV = { 7: ['19', '中学生も参加できます'], 10: ['19', '1単元の選び方と'], 12: ['21', '今夜から3日間'], 13: ['21', '過去問1年分'] }, jobs = [];
// 画像つき（学年4通り × 状態4つ）と、画像なしの形（今までの形）。4枚ずつ同時に見る
for (const [w, h] of [[390, 844], [320, 568], [1280, 800]]) for (const theme of ['light', 'dark']) for (const t of ['before', 'soon', 'live']) for (const url of t === 'soon' ? ['', '&semiurl=0'] : ['']) for (const lv of t === 'before' ? [7, 10, 12, 13] : [10, 12]) for (const pic of w !== 1280 && lv % 2 === 0 ? [1, 0] : [1]) jobs.push({ w, h, theme, t, url, lv, pic });
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await one(j); }));
async function one({ w, h, theme, t, url, lv, pic }) {
  const semi = LV[lv][0], n = [semi, lv, t + (url ? '-nourl' : ''), w, theme, pic ? 'pic' : 'moji'].join('-'), p = await open('&semi=' + semi + '&semilv=' + lv + '&semit=' + t + url + (pic ? '' : '&semiimg=0'), { w, h, theme }), join = t !== 'before' && !url;
  { const x = (await p.innerText('.sm-sheet')).replace(/\n+(?=\d)|(?<=\d)\n+/g, ''); ok(x.includes(LV[lv][1]) === !pic, n + '：学年に合う文（緊急開催の形では、説明の文は出さない）'); if (pic) { ok(x.includes('緊急開催決定！') && (h < 620 || x.includes('ゲリラ企画') && x.includes(lv < 10 ? '中学生も参加OK' : lv < 12 ? '高1・高2のきみへ' : '高3・既卒のきみへ')), n + '：緊急開催・呼びかけ'); ok(/あと 3時間/.test(x) === (t === 'before') && !/3時間0分/.test(x) && (t !== 'live' || /いま開催中/.test(x)), n + '：残り時間'); } }
  if (pic) { await p.waitForFunction(() => { const i = document.querySelector('.sm-img'); return i && i.complete && i.naturalWidth; }, null, { timeout: 5000 }).catch(() => ok(false, n + '：画像が読める'));
    const z = await p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(), i = r('.sm-img'), b = r('.sm-sheet .t-btn'), s = document.querySelector('.sm-sheet'); return { hi: i.width / i.height, top: i.top, st: (() => { const q = r('.sm-st b'); return q.left >= 0 && q.right <= innerWidth; })(), kasa: r('.sm-st b').bottom - i.top, x: (() => { const q = r('.sm-x'), e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!(e && e.closest('.sm-x')) && r('.sm-x svg').bottom <= i.top + 1 && document.documentElement.scrollWidth <= innerWidth && r('.sm-st b').top >= 0; })(), btn: innerHeight - b.bottom, sc: s.scrollHeight - s.clientHeight, w: i.width, alt: document.querySelector('.sm-img').alt }; });
    ok(Math.abs(z.hi - .8) < .01 && z.top >= 0 && z.btn >= 0 && z.sc <= 1 && z.w > (w === 320 ? 270 : 340) && z.st && z.kasa < 8 && z.x && /12\/28.*から/.test(z.alt), n + '：画像は 4:5・ボタンまで1画面 ' + JSON.stringify(z)); }
  ok(await has(p, '.sm-sheet.on'), n + '：開いた時に1回出る'); ok(await p.locator('.sm-sheet .t-btn').count() === 1 && await p.locator('.sm-sheet .t-btn').innerText() === (pic ? join ? 'いますぐ入る' : t === 'before' ? '今夜 参加する' : 'わかった' : join ? '参加する' : 'わかった'), n + '：ボタンは1つ・言葉');
  ok(await p.locator('[data-semigo]').count() === (join ? 1 : 0), n + '：入口が無い時に「参加する」を出さない'); ok(!/講座のご案内/.test(await p.innerText('.sm-sheet')) && /無料/.test(await p.innerText('.sm-sheet')) === !pic, n + '：「講座のご案内」は書かない・「無料」は画像の中か、文字の形だけ');
  await looks(p, '.sm-sheet', n); await shot(p, n + '-sheet');
  if (pic && t === 'before') {   // 「今夜 参加する」を押した後
    await p.click('[data-semiyes]'); const x = await p.innerText('.sm-sheet'), z = await p.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(), s = document.querySelector('.sm-sheet'); return { btn: innerHeight - r('.sm-sheet .t-btn').bottom, top: r('.sm-st b').top, w: r('.sm-img').width, sc: s.scrollHeight - s.clientHeight }; });
    ok(x.includes('参加の予定にしました') && x.includes((semi === '19' ? '18:30' : '20:30') + 'になったら') && !/完了/.test(x) && await p.innerText('.sm-sheet .t-btn') === 'わかった', n + '：押すと「参加の予定にしました」'); ok(z.btn >= 0 && z.top >= 0 && z.sc <= 1 && z.w > 240, n + '：押した後も1画面 ' + JSON.stringify(z));
    await looks(p, '.sm-sheet', n + ' 押した後'); await shot(p, n + '-yes'); await p.click('.sm-sheet .t-btn'); } else await p.click('.sm-x');
  await p.waitForTimeout(350); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), n + '：閉じると帯だけ'); if (pic && t === 'before') ok((await p.innerText('.sm-bar')).includes((semi === '19' ? '19:00' : '21:00') + 'から 参加予定'), n + '：帯に「参加予定」');
  await looks(p, '.sm-bar', n + ' 帯'); await shot(p, n + '-bar');
  const g = await p.evaluate(() => { const a = document.querySelector('.sm-bar').getBoundingClientRect(), t = document.querySelector('#campbar').getBoundingClientRect(); return [t.top - a.bottom, a.height, document.documentElement.scrollWidth - innerWidth]; });
  ok(Math.abs(g[0]) <= 1.5 && g[1] < 56 && g[2] <= 0, n + '：帯は下のタブのすぐ上・細い ' + g);
  await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(80); ok(await p.evaluate(() => { const e = [...document.querySelectorAll('#winBody .c-rules')].pop().getBoundingClientRect(), a = document.querySelector('.sm-bar').getBoundingClientRect(); return e.bottom <= a.top; }), n + '：いちばん下の文が帯にかくれない');
  await p.context().close();
}
{ const p = await open('&semi=19', { block: /semi-live19/ }); await p.waitForTimeout(300); ok(await p.locator('.sm-sheet h3').count() === 1 && !await p.locator('.sm-img').count(), '画像が読めない時は、文字の形になる'); await looks(p, '.sm-sheet', '画像なし'); await p.context().close(); }
// 出方：1.2秒まで・動きを減らす人には動かさない・途中でも閉じられる
{ const p = await open('&semi=19', { motion: true }), an = q => q.evaluate(() => document.querySelector('.sm-sheet').getAnimations({ subtree: true }).map(a => a.effect.getComputedTiming().endTime)); const L = await an(p); ok(L.length >= 2 && Math.max(...L) <= 1200, '出方は1.2秒まで ' + L); await p.click('.sm-x'); await p.waitForTimeout(350); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), '動いている間でも×で閉じる'); await p.context().close();
  const o = await open('&semi=19'); ok(!(await an(o)).filter(x => x > 400).length, '動きを減らす設定では動かさない'); await o.context().close(); }
// タブを変えても帯だけ・同じ人には2回目を出さない
{ const p = await open('&semi=19&semit=soon&tab=words'); await p.waitForTimeout(2300); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), '英単語のタブ：帯だけ'); await shot(p, 'words');
  for (const t of ['plan', 'rank', 'plus']) { await p.click('[data-ct="' + t + '"]'); await p.waitForTimeout(250); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), t + ' のタブ：帯だけ'); await shot(p, t); }
  await p.click('[data-ct="room"]'); await p.waitForTimeout(2300); ok(await has(p, '.sm-sheet.on'), '自習室にもどったら1回出る'); await p.keyboard.press('Escape');
  await p.reload(); await p.waitForSelector('.c-hero', { state: 'attached' }); await p.click('[data-ct="room"]'); await p.waitForTimeout(2400); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), '開き直しても2回目は出ない・帯は出る');
  await p.click('.sm-b'); await p.waitForTimeout(100); ok(await has(p, '.sm-sheet.on'), '帯を押すと、もう一度見られる'); await p.click('.t-scrim.on', { position: { x: 5, y: 5 } }); await p.waitForTimeout(300);
  await p.evaluate(() => CampShell.tab('room')); await p.click('[data-csmenu]:visible'); await p.click('[data-cstab="home"]'); await p.waitForTimeout(200); ok(!await has(p, '.sm-bar'), '家勉部の側では帯を出さない'); await p.context().close(); }
// きのうのがんばり・ほかのシートと重ねない
{ const p = await open('&kinou=2&semi=19'); ok(await has(p, '.kn') && !await has(p, '.sm-sheet'), 'きのうのがんばりの間は出さない'); await p.click('.kn-go'); await p.waitForTimeout(2700); ok(!await has(p, '.kn') && await has(p, '.sm-sheet.on'), '閉じた後に出る'); await p.context().close(); }
// 時間が進んだ時：開いたまま 30分前 → 始まり → 終わり
{ const p = await open('&semi=19&semit=before', { clock: true }); await p.clock.runFor(61 * 60e3 + 2000); ok(/あと 1時間5[89]分/.test((await p.locator('.sm-c').textContent())), '残り時間が1分ごとに減る ' + await p.locator('.sm-c').textContent()); await p.click('.sm-x'); await p.clock.runFor(1000); ok(/19:00/.test(await p.innerText('.sm-bar')) && !await p.locator('.sm-go:not(.sub)').count(), '帯：始まる前');
  await p.clock.runFor(89 * 60e3 + 5000); ok(/まもなく/.test(await p.innerText('.sm-bar')) && !await has(p, '.sm-sheet'), '帯：30分前に変わる・シートは重ねない');
  await p.clock.runFor(30 * 60e3); ok(/開催中/.test(await p.innerText('.sm-bar')), '帯：始まった');
  await p.click('.sm-b'); await p.clock.runFor(3600e3); ok(!await p.locator('.sm-bar, .sm-sheet, .t-scrim.on').count() && !await p.evaluate(() => document.body.classList.contains('sm-on')) && await has(p, '.c-hero'), '終わったら、シートも帯も自動で消える'); await p.context().close(); }
// 「今夜 参加する」を押した人：30分前からもう1回だけ・URL が無い間は出さない・ほかの画面の間は待つ・開き直しても1回だけ
{ const p = await open('&semi=19&semit=before', { clock: true }); await p.click('[data-semiyes]'); await p.click('.sm-sheet .t-btn'); await p.clock.runFor(2.4 * 3600e3); ok(!await has(p, '.sm-sheet'), '参加予定：30分前までは出さない'); await p.clock.runFor(7 * 60e3); ok(await has(p, '.sm-sheet.on') && await p.innerText('.sm-sheet .t-btn') === 'いますぐ入る', '参加予定：30分前に、もう1回出る'); await p.click('.sm-x'); await p.clock.runFor(10 * 60e3); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar'), '参加予定：閉じたら、もう出ない'); await p.context().close(); }
{ const p = await open(''), n = Date.now(), D = { id: 'y1', title: '題', lead: '', stamp: '緊急開催決定！', sub: '', call: '', img: '/app/img/semi-live19.webp', start: new Date(n + 40 * 60e3).toISOString(), end: new Date(n + 2 * 3600e3).toISOString(), now: n };
  const put = v => p.evaluate(v => { const x = Object.assign({}, ipCamp, { PV: '' }); x.st.camp.semi = v; Seminar.draw(x, 'room'); }, v), set = v => p.evaluate(v => localStorage.setItem('ip_semi_yotei', v), v), S2 = { ...D, start: new Date(n + 20 * 60e3).toISOString() };
  await put(undefined); await put({ ...S2, url: 'https://zoom.us/x' }); await p.waitForTimeout(2300); ok(!await has(p, '.sm-sheet'), '押していない人には、勝手に出さない'); await set('["y1:go"]');
  await put({ ...S2 }); await p.waitForTimeout(2300); ok(!await has(p, '.sm-sheet'), '参加予定：入口がまだなら出さない');
  await p.evaluate(() => { const e = document.createElement('div'); e.className = 't-sheet on'; e.id = 'jama'; document.body.appendChild(e); }); await put({ ...S2, url: 'https://zoom.us/x' }); await p.waitForTimeout(2300); ok(!await has(p, '.sm-sheet'), '参加予定：ほかの画面の間は待つ');
  await p.evaluate(() => document.getElementById('jama').remove()); await p.waitForTimeout(2300); ok(await has(p, '.sm-sheet.on'), '参加予定：ほかの画面が閉じたら出る'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('ip_semi_yotei')).includes('y1:again')), '参加予定：出した印が残る（開き直しても1回だけ）');
  await p.keyboard.press('Escape'); await set('こわれた'); await put({ ...S2, url: 'https://zoom.us/y' }); ok(await has(p, '[data-room]'), '印がこわれていても動く'); await p.context().close(); }
{ const p = await open('&semi=21&semit=end'); ok(!await p.locator('.sm-bar, .sm-sheet').count(), '終わった後に開いた人には出ない'); await p.context().close(); }
{ const p = await open(''); ok(!await p.locator('.sm-bar, .sm-sheet').count(), 'お知らせが無い時は、今までどおり'); await p.context().close(); }
// 後から届いた人・消した時・入口が後から届いた時（受け口の返事の形で）
{ const p = await open(''); const put = v => p.evaluate(v => { const x = Object.assign({}, ipCamp, { PV: '' }); x.st.camp.semi = v; Seminar.draw(x, 'room'); }, v), n = Date.now(), D = { id: 'z', title: '題', lead: '', start: new Date(n + 60e3).toISOString(), end: new Date(n + 3600e3).toISOString(), now: n };
  await put(undefined); await put(D); await p.waitForTimeout(2300); ok(!await has(p, '.sm-sheet') && await has(p, '.sm-bar') && !await p.locator('[data-semigo]').count(), '開いたままの人に後から届いた：帯だけ。入口がまだなら「参加する」は無い');
  await put({ ...D, url: 'https://zoom.us/x' }); ok(await p.locator('.sm-bar [data-semigo]').count() === 1, '入口が届いたら「参加する」');
  await put({ ...D, title: '<img src=x onerror=alert(1)>' }); ok(!await p.locator('.sm-bar img').count(), '題名は文字として出す');
  await put(null); ok(!await p.locator('.sm-bar').count(), '出すのをやめたら、開いたままの画面からも消える');
  for (const v of ['x', 5, {}, { id: 'a' }, { id: 'a', title: 3, start: 'x', end: 'y' }, { id: 'a', title: 3, start: D.start, end: D.end }]) { await put(v).catch(() => {}); await p.evaluate(() => CampShell.paint(true)); ok(await has(p, '.c-hero') && await has(p, '#campbar') && await has(p, '[data-room]'), 'こわれた中身でも、自習室に入れる：' + JSON.stringify(v)); } await p.context().close(); }
// 部品がこわれていても、合宿の画面はふつうに動く
for (const [n, o] of [['js が読めない', { block: /seminar\.js/ }], ['css が読めない', { block: /seminar\.css/ }], ['中で例外', { init: () => Object.defineProperty(window, 'Seminar', { get: () => ({ draw() { throw new Error('x'); } }), set() {} }) }]]) {
  const p = await open('&semi=19', o); if (await has(p, '.sm-sheet')) await p.keyboard.press('Escape'); await p.waitForTimeout(300); ok(await has(p, '[data-room]'), n + '：自習室のボタンが出る'); await p.click('[data-ct="rank"]'); ok(await has(p, '#cRkBody'), n + '：タブが動く'); await p.context().close();
}
await b.close(); s.close(); console.log(ng ? 'セミナーのお知らせ：' + ng + 'か所' : 'セミナーのお知らせ：OK');
