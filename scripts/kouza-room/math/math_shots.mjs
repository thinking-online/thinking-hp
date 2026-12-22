/* 数学の講座の「お試し」の通しの確かめと、紹介ページの写真（講座-play・-ugoku・-ans・-unit・-home）。2026/12/22
   使い方：node math_shots.mjs 講座 出す所/講座 写真を置く所 [幅 …]   （出す所/講座 に index.json・番号/unit.json・try.json）
   ★ 写真にうつる問題は、try.json の1問目（だれでも見られるお試し）だけ。中身を目で見てから app/ippan/kouza/shots/ に写す。外には何も送らない */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), [id, d, out, ...ws] = process.argv.slice(2), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..'), HOST = 'https://shots.test';
const J = f => JSON.parse(fs.readFileSync(d + '/' + f, 'utf8')), t = J('try.json'), ix = J('index.json'), T = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const items = t.q.map(([u, q]) => ({ u, q, t: ix.units[u].t, it: J(u + '/unit.json')[q - 1] }));
const where = () => { const a = document.querySelector('#kmA .at'), x = a && (a.closest('[data-box]') || a.querySelector('[data-box]')), f = document.activeElement, c = f && f.closest('[data-c]'); return x ? +x.dataset.box : c ? +c.dataset.c : -1; };
const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), bad = []; fs.mkdirSync(out, { recursive: true });
for (const w of (ws.length ? ws : [375])) {
  const main = +w === 375, cx = await b.newContext({ viewport: { width: +w, height: 811 }, deviceScaleFactor: main ? 2 : 1, ignoreHTTPSErrors: true, colorScheme: 'light', reducedMotion: 'reduce' }), p = await cx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => bad.push(e.message));
  await cx.route(HOST + '/**', r => { const u = new URL(r.request().url()); if (u.pathname.includes('/.netlify/')) { const q = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ json: q.op === 'try' ? { try: { id, items } } : q.op === 'kouza_open' ? { open: {}, room: {} } : {} }); } let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 404, body: '' }); });
  const shot = async (n, full) => { await p.evaluate(() => { document.activeElement && document.activeElement.blur(); return document.fonts.ready; }); await p.waitForTimeout(400); const x = await p.evaluate(() => document.documentElement.scrollWidth); if (x > +w) bad.push(w + 'px ' + n + '：横にはみ出している ' + x); const f = path.join(out, id + '-' + n + (main ? '' : '-' + w)); await p.screenshot({ path: f + '.png', fullPage: !!full }); if (main && !full) execFileSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");i.resize((600,round(i.height*600/i.width)),3).save(sys.argv[2],quality=84,method=6)', f + '.png', f + '.webp']); };
  const to = (sel, up = 68) => p.evaluate(([s, up]) => { const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - up); }, [sel, up]);
  await p.goto(HOST + '/app/ippan/?try=' + id);
  for (let i = 0; i < items.length; i++) {
    const { it } = items[i]; await p.waitForSelector('#kmA .km-row'); if (main && !i) { await p.click('#kmHb'); await shot('play'); }
    for (let g = 0; (await p.textContent('[data-go]')) !== '答え合わせ' && g < it.b.length + 3; g++) {   // 下の大きいボタンで、次に入れる所へ
      await p.click('[data-go]'); const k = await p.evaluate(where), B = it.b[k]; if (!B) { bad.push('次に入れる所がわからない'); break; }
      if (B.c) await p.click(`[data-c="${k}"][data-v="${B.v}"]`); else for (const c of B.o ? [B.v] : B.v) await p.click(`#kmPad [data-k="${c}"]`);
    }
    await p.click('[data-go]'); await p.waitForSelector('.rm-judge'); if (!(await p.$('.rm-judge.o'))) bad.push('お試し' + (i + 1) + '：正しい答えが ○ にならない'); await shot('try' + (i + 1), 1);
    if (main && !i) { await to('.rm-judge', 90); await shot('ans'); for (let g = 0; g < 4; g++) { const n = await p.$('.km-mv [data-d="1"]'); if (g < 1 || id === 'sugaku3') { if (await n.isEnabled()) await n.click(); else await p.click('.km-mv [data-d="-1"]'); } } await p.evaluate(() => { const e = document.querySelector('.km-mv'), r = e.getBoundingClientRect(); window.scrollTo(0, r.top + scrollY - Math.max(76, (730 - r.height) / 2)); }); await shot('ugoku'); }
    await p.click('[data-nx]');
  }
  await p.waitForSelector('.rm-try-c'); await shot('try-end', 1);
  if (main) { const [u] = t.q[0]; await p.addInitScript(o => { window.KouzaDemo = o; }, { u, ts: [...new Set(J(u + '/unit.json').map(x => x.t))], item: { t: J(u + '/unit.json')[Math.min(9, ix.units[u].n - 1)].t, b: [{ k: '', v: '1', n: 1 }], alt: '' } });   // 単元の画面の見出しは、本物の題（問題はうつらない）
    await p.goto(HOST + '/app/ippan/?pv=room&c=' + id); await p.waitForSelector('#s-room > *'); await shot('home'); await p.goto(HOST + '/app/ippan/?pv=room&c=' + id + '&step=unit'); await p.waitForSelector('.rm-nums'); await shot('unit'); }
  await cx.close();
}
await b.close(); console.log(id, bad.length ? [...new Set(bad)].join('\n') : 'OK');
