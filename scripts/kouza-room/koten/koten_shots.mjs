/* 古典講座の「お試し」の通しの確かめと、紹介ページの写真（kobun-play・-ans・-kanbun-ans・-home・-unit）。2026/12/22
   使い方：node koten_shots.mjs 出す所/kobun 写真を置く所 [幅 …]    （出す所/kobun に index.json・unit.json・try.json・words.json）
   ★ 写真にうつる問題は、try.json の物（だれでも見られるお試し）だけ。ほかの有料の問題はうつさない。中身を目で見てから app/ippan/kouza/shots/ に写す
   写真は幅375（2倍）で撮り、600px の webp にする。単元の画面は、見本の「はじめに、ここだけ見る」を外して撮る。外には何も送らない */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), [d, out, ...ws] = process.argv.slice(2), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..'), HOST = 'https://shots.test';
const J = f => JSON.parse(fs.readFileSync(d + '/' + f, 'utf8')), t = J('try.json'), ix = J('index.json'), all = J('words.json'), T = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const items = t.q.map(([u, q]) => ({ u, q, t: ix.units[u].t, it: J(u + '/unit.json')[q - 1] })), img = {}; t.w.forEach(n => { img[n] = '/app/img/5a594d48d9.webp'; });   // 単語の絵は仮の物（写真には使わない）
const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), bad = [];
for (const w of (ws.length ? ws : [375])) {
  const main = +w === 375, cx = await b.newContext({ viewport: { width: +w, height: 811 }, deviceScaleFactor: main ? 2 : 1, ignoreHTTPSErrors: true, colorScheme: 'light', reducedMotion: 'reduce' }), p = await cx.newPage(); p.on('pageerror', e => bad.push(e.message));
  await cx.route(HOST + '/**', r => { const u = new URL(r.request().url()); if (u.pathname.includes('/.netlify/')) { const q = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ json: q.op === 'try' ? { try: { id: 'kobun', words: { list: t.w.map(n => all.find(x => x[0] === n)), img }, items } } : q.op === 'kouza_open' ? { open: {}, room: {} } : {} }); } let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 404, body: '' }); });
  const wide = async n => { const x = await p.evaluate(() => document.documentElement.scrollWidth); if (x > +w) bad.push(w + 'px ' + n + '：横にはみ出している ' + x); };
  const shot = async (n, full) => { await p.evaluate(() => { document.activeElement && document.activeElement.blur(); return document.fonts.ready; }); await p.waitForTimeout(500); await wide(n); const f = path.join(out, n + (main ? '' : '-' + w)); await p.screenshot({ path: f + '.png', fullPage: !!full }); if (main && !full) execFileSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.resize((600,round(i.height*600/i.width)),3).save(sys.argv[2],quality=84,method=6)', f + '.png', f + '.webp']); };
  await p.goto(HOST + '/app/ippan/?try=kobun'); await p.waitForSelector('.rm-card');
  for (let i = 0; i < t.w.length; i++) { await p.click('#rmFoot [data-open]'); if (!i) await shot('try-word', 1); await p.click('[data-s="1"]'); }
  const answer = async it => { for (let k = 0; k < it.b.length; k++) { if (it.b[k].v.includes('.')) for (const z of it.b[k].v.split('.')) await p.click(`#kmA [data-t="${z}"]`); else await p.click(`#kmA [data-c="${k}"][data-v="${it.b[k].v}"]`); } };
  const to = sel => p.evaluate(s => { const e = document.querySelector(s).closest('.km-s, section'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 68); }, sel);   // 上の帯（56px）にかくれない所まで
  for (let i = 0; i < items.length; i++) {
    const { it } = items[i], kan = it.b.some(x => x.v.includes('.'));
    await p.waitForFunction(s => ((document.querySelector('.rm-qh') || {}).textContent || '').includes(s), it.t); await shot('try-q' + (i + 1), 1); if (main && !kan) await shot('kobun-play');
    await answer(it); await p.click('[data-go]'); await p.waitForSelector('[data-nx]'); await shot('try-a' + (i + 1), 1);
    if (main) { await to(kan ? '#rmRes .kt-kf, #rmRes .kt-kan' : '#rmRes .kt-fl'); await shot(kan ? 'kobun-kanbun-ans' : 'kobun-ans'); }
    await p.click('[data-nx]');
  }
  await p.waitForSelector('.rm-try-c'); await shot('try-end', 1);
  if (main) { await p.addInitScript(u => { window.KouzaDemo = { u }; }, items[0].u); await p.goto(HOST + '/app/ippan/?pv=room&c=kobun'); await p.waitForSelector('#s-room > *'); await shot('kobun-home'); await p.goto(HOST + '/app/ippan/?pv=room&c=kobun&step=unit'); await p.waitForSelector('.rm-nums'); await p.evaluate(() => { const e = document.querySelector('.kt-in'); if (e) (e.closest('section') || e).remove(); }); await shot('kobun-unit'); }
  await cx.close();
}
await b.close(); console.log(bad.length ? bad.join('\n') : 'OK');
