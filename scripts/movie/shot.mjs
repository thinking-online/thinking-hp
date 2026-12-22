/* 紹介動画の絵を書き出す。SCR=画面の置き場 [TATE=1] node scripts/movie/shot.mjs 出す所 [--at 1.2,3.4] （--at は、その秒だけ見る。TATE=1 は縦長のストーリー story.html） */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), R = path.join(path.dirname(new URL(import.meta.url).pathname), '../..'), out = process.argv[2], at = process.argv[3] === '--at' ? process.argv[4].split(',').map(Number) : null, FPS = 30, WK = 4, TATE = !!process.env.TATE;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => fs.readFile(q.url.startsWith('/scr/') ? path.join(process.env.SCR, path.basename(q.url)) : path.join(R, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); })).listen(0);
await new Promise(r => srv.once('listening', r)); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), t0 = Date.now(); let n = 0;
await Promise.all(Array.from({ length: at ? 1 : WK }, async (_, w) => {
  const p = await b.newPage({ viewport: TATE ? { width: 540, height: 960 } : { width: 960, height: 540 }, deviceScaleFactor: at ? 1 : 2 }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log(m.text()));
  await p.goto(`http://localhost:${srv.address().port}/scripts/movie/${TATE ? 'story' : 'gassyuku'}.html`); await p.evaluate(() => READY); const dur = await p.evaluate(() => DUR), F = Math.round(dur * FPS);
  const L = at || Array.from({ length: F }, (_, i) => i / FPS).filter((_, i) => i % WK === w);
  for (let i = 0; i < L.length; i++) { await p.evaluate(t => R(t), L[i]); await p.screenshot({ path: at ? `${out}/at${L[i]}.png` : `${out}/${String(Math.round(L[i] * FPS)).padStart(5, '0')}.jpg`, ...(at ? {} : { type: 'jpeg', quality: 95 }) }); n++; }
}));
console.log(n, '枚', ((Date.now() - t0) / 1000).toFixed(0) + '秒'); await b.close(); srv.close();
