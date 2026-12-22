/* 数学の部屋（文字と数式）の自動の確かめ。2026/12/22
   使い方：node check_math.mjs 出す所/sugaku-orig [写真を置く所]        （部屋の形にした中身を、本物の画面 app/ippan/ に流しこむ。外には何も送らない）
   320・360・390・430・1280px × 昼・夜 で、全問・全ヒント・全解説を開き、次の事が0件かを調べる：
     はみ出し・式の折れ・文節の折れ・最後の行に1〜2文字だけ・句読点で始まる行・文字と線の重なり（図）・文字どうしの重なり・数式の読みこみ失敗・LOOKS（色の差・箱の真ん中など）
   ONLY=3,7 で問題を・W=320 で幅をしぼる。KARU=1 で夜を1つの幅だけにする（仕上げは付けない）。写真は 320 と 390 の昼（NIGHT=1 で夜） */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..'), [dir, shots] = process.argv.slice(2);
const src = fs.readFileSync(ROOT + '/scripts/check-app.js', 'utf8'), a0 = src.indexOf('const LOOKS = '), LOOKS = eval('(' + src.slice(a0 + 14, src.indexOf('\n};\n', a0) + 2) + ')');
const ix = JSON.parse(fs.readFileSync(dir + '/index.json')), items = JSON.parse(fs.readFileSync(dir + '/0/unit.json')), HOST = 'https://main--thinking-hp.netlify.app';
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : items.map((_, i) => i + 1), Ws = process.env.W ? process.env.W.split(',').map(Number) : [320, 360, 390, 430, 1280];
if (shots) fs.mkdirSync(shots, { recursive: true });
const PROXY = process.env.HTTPS_PROXY, fontCache = new Map();
const LOOK = () => {   // 数学の画面だけの確かめ
  const bad = [], root = document.querySelector('#s-room'), T = n => (n.textContent || '').trim().slice(0, 24), vw = document.documentElement.clientWidth, seen = e => e.getClientRects().length;
  if (document.documentElement.scrollWidth > vw) bad.push('横にはみ出している ' + document.documentElement.scrollWidth);
  if (root.querySelector('.km-err')) bad.push('数式の読みこみ失敗 ' + T(root.querySelector('.km-err')));
  for (const f of ['KaTeX_Main', 'KaTeX_Math']) if (![...document.fonts].some(x => x.family.replace(/"/g, '') === f && x.status === 'loaded')) bad.push('式の字が読めていない ' + f);
  root.querySelectorAll('.km-s, .km-t, .km-hc, .km-tb, .km-tab, .km-mv, .km-fig, .km-opt, .km-c, .km-hb, .km-wd').forEach(b => { if (!seen(b)) return; const r = b.getBoundingClientRect(), cs = getComputedStyle(b), L = r.left + parseFloat(cs.paddingLeft) - 1, R = r.right - parseFloat(cs.paddingRight) + 1;
    b.querySelectorAll('.km-w, .km-m, .km-tab, .kf, .km-eq, .km-g').forEach(n => { const q = n.getBoundingClientRect(); if (q.width && (q.right > R || q.left < L)) bad.push('箱からはみ出している（' + Math.round(Math.max(q.right - R, L - q.left)) + 'px）' + T(n)); }); });
  root.querySelectorAll('.km-m').forEach(m => { if (!seen(m)) return; const b = [...m.querySelectorAll('.katex-html > .base')].map(x => x.getBoundingClientRect()); for (let i = 1; i < b.length; i++) if (b[i].left < b[i - 1].left) { bad.push('式が折れている ' + T(m)); break; } });
  // 文の行：文節ごとの場所から、行の終わり・始まりを見る
  root.querySelectorAll('.km p, .km li > span, .km dd, .km dt, .km figcaption, .km h3, .km-n > span, .km-ng > span, .km-c > span').forEach(p => { if (!seen(p)) return;
    const W = [...p.children].filter(x => x.classList.contains('km-w')); if (!W.length) return; const lines = [];
    W.forEach(w => { const s = [...w.childNodes].length, r = [...w.getClientRects()].map(x => x.top); if (Math.max(...r) - Math.min(...r) > 14) bad.push('文節が折れている ' + T(w)); const q = w.getBoundingClientRect(), mid = q.top + q.height / 2, l = lines[lines.length - 1]; if (l && (q.left > l.right - 2)) { l.w += q.width; l.right = q.right; l.t += w.textContent; } else lines.push({ w: q.width, right: q.right, t: w.textContent }); });
    const fs_ = parseFloat(getComputedStyle(p).fontSize), z = lines[lines.length - 1];
    if (lines.length > 1 && z.w < fs_ * 2.6) bad.push('最後の行に短い言葉だけ「' + z.t.slice(0, 8) + '」：' + T(p));
    lines.forEach(l => { if (/^[、。，．）」』】]/.test(l.t)) bad.push('句読点で始まる行 ' + l.t.slice(0, 10)); });
  });
  // 箱に入れた数字が、本当に見えているか（箱の地にかくれない）
  root.querySelectorAll('.km-box .fbox').forEach(f => { const z = getComputedStyle(f); if (z.zIndex !== '-1' || z.position !== 'relative') bad.push('箱の地が、入れた数字をかくしている'); });
  // 等号の位置
  root.querySelectorAll('.km-eq').forEach(e => { const x = [...e.querySelectorAll('.km-r')].map(r => Math.round(r.getBoundingClientRect().left)); if (new Set(x).size > 1) bad.push('等号がそろっていない ' + T(e)); });
  // 図：文字と、線・点・ほかの文字
  /* 図の中の結果は、図の中身・字の読みこみが同じ間は使い回す（同じ図を何度もたどると重いため。幅と昼夜ごとにページが別なので、そのたびに1回は必ず調べる） */
  const KF = window.__kf ||= new WeakMap(), fonts = [...document.fonts].filter(x => x.status === 'loaded').length;
  root.querySelectorAll('svg.kf').forEach((g, gi) => { if (!seen(g)) return; const key = fonts + '|' + g.getBoundingClientRect().width + g.getAttribute('viewBox') + g.innerHTML, old = KF.get(g); if (old && old.key === key) { bad.push(...old.r.map(m => '図' + (gi + 1) + m)); return; } const n0 = bad.length; const tx = [...g.querySelectorAll('.kf-t')].map(t => { const q = t.getBBox(), z = t.querySelector('g') ? 6 : 0; return [t.dataset.t || t.textContent, { x: q.x, y: q.y + z, width: q.width, height: q.height - 2 * z }]; }), lab = '図' + (gi + 1) + 'の「', B = g.viewBox.baseVal;
    tx.forEach(([t, b], i) => { if (b.x < -1 || b.y < B.y - 3 || b.x + b.width > B.width + 1 || b.y + b.height > B.y + B.height + 3) bad.push(lab + t + '」が図の外'); tx.slice(i + 1).forEach(([u, c]) => { const ox = Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x), oy = Math.min(b.y + b.height, c.y + c.height) - Math.max(b.y, c.y); if (ox > 1 && oy > 7) bad.push(lab + t + '」と「' + u + '」が重なる'); }); });
    g.querySelectorAll('.kf-c, .kf-ax, .kf-hi, .kf-ar, .kf-g').forEach(p => { const e = p.getBBox(), near = tx.filter(([, b]) => b.x < e.x + e.width + 1 && b.x + b.width > e.x - 1 && b.y < e.y + e.height + 1 && b.y + b.height > e.y - 1); if (!near.length) return; const n = p.getTotalLength(); for (let s = 0; s <= n; s += 1.5) { const q = p.getPointAtLength(s); for (const [t, b] of near) { const pad = b.height * .24; if (q.x > b.x && q.x < b.x + b.width && q.y > b.y + pad && q.y < b.y + b.height - pad) { bad.push(lab + t + '」が線と重なる'); return; } } } });
    KF.set(g, { key, r: bad.slice(n0).map(m => m.replace(/^図\d+/, '')) });
  });
  return bad;
};
const b = await chromium.launch(PROXY ? { proxy: { server: PROXY } } : {}), bad = [], jobs = []; let n = 0;
for (const w of Ws) for (const th of ['light', 'dark']) if (!process.env.KARU || th === 'light' || w === (Ws.includes(390) ? 390 : Ws[0])) jobs.push([w, th]);   // KARU=1：書いている途中の確かめ。夜は1つの幅だけ（形は昼と同じ、色の差は幅で変わらない）。仕上げは付けずに全部
async function run([w, th]) {
  const cx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: th, ignoreHTTPSErrors: true, deviceScaleFactor: 1, reducedMotion: 'reduce' }), p = await cx.newPage(), tag = w + 'px・' + (th === 'light' ? '昼' : '夜') + ' ';
  p.on('pageerror', e => bad.push(tag + 'エラー ' + e.message));
  p.setDefaultTimeout(15000); await cx.route('**/*', async r => { const u = new URL(r.request().url());
    if (/fonts\.(googleapis|gstatic)\.com/.test(u.host)) { if (!fontCache.has(u.href)) fontCache.set(u.href, (async () => { const x = await r.fetch(); return { status: x.status(), headers: x.headers(), body: await x.body() }; })()); return fontCache.get(u.href).then(x => r.fulfill(x), () => r.abort()); }
    if (u.origin !== HOST) return r.abort();
    if (u.pathname.includes('/.netlify/')) { const q = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ json: q.op === 'room' ? { room: { id: 'sugaku-orig', units: ix.units, my: {}, days: [], last: null, words: 0 } } : q.op === 'room_unit' ? { unit: { ...ix.units[0], my: {}, items } } : {} }); }
    let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }); });
  await p.goto(HOST + '/app/ippan/?look=sugaku-orig', { timeout: 30000, waitUntil: 'domcontentloaded' }); await p.click('[data-u="0"]'); await p.waitForSelector('.rm-nums');
  /* LOOKS のうち KaTeX の中の作り（見えない2px・ルートの線の切り取り・≠ の重ね字）は数えない。見えるはみ出しは LOOK が調べる */
  // 下で外す知らせは、数式の部品（KaTeX）の見えない枠どうしの物だけ：lim・∑ と、その上下の字、循環小数の点（写真では重なっていない）
  const look = async (q, st) => { n++; await p.setViewportSize({ width: w, height: 200 + await p.evaluate(() => { scrollTo(0, 0); return document.documentElement.scrollHeight; }) }); for (const m of new Set([...await p.evaluate(LOOK), ...(await p.evaluate(LOOKS, '#s-room')).filter(m => !/^文字が箱からはみ出している span\.(km-m|base|mord|vlist)|^文字が箱からはみ出している text|^枠からはみ出している path|^文字が重なっている span\.mrel「[^」]?」|^文字が重なっている span\.m\w+「[^」]*」 と span\.m\w+「(lim|∑|˙)」|^文字が重なっている span\.mop「(lim|∑)」 と span\.m/.test(m))])) bad.push(tag + '問' + q + st + '：' + m); await p.setViewportSize({ width: w, height: 900 }); };
  const snap = async (q, st) => { if (shots && (w === 320 || w === 390) && th === (process.env.NIGHT ? 'dark' : 'light')) { const H = await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.position = 'static'; return document.documentElement.scrollHeight; }); await p.screenshot({ path: `${shots}/${String(q).padStart(2, 0)}-${st}-${w}.png`, fullPage: true }); await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.position = ''; }); } };
  const snapFig = async (h, q, st) => { if (!(shots && w === 320 && th === (process.env.NIGHT ? 'dark' : 'light'))) return; await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.visibility = 'hidden'; }); await h.screenshot({ path: `${shots}/fig-${String(q).padStart(2, 0)}-${st}.png` }); await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.visibility = ''; }); };   // 下のボタンが図の文にかぶらないように
  for (const q of only) {
    await p.click(`[data-q="${q}"]`); await p.waitForSelector('#kmA .km-row');
    await snap(q, 'b');   // 何も入れていない問題（答えを見ない解き直しの担当に渡す）
    if (await p.$('.km-wd')) await p.click('.km-wd summary');
    while (await p.$('#kmHb:not([disabled])')) await p.click('#kmHb');
    const it = items[q - 1];   // 答えを本当に押して入れる（奇数番は全部正しく、偶数番は1つだけまちがえる）
    for (let k = 0; k < it.b.length; k++) { const B = it.b[k], v = q % 2 === 0 && k === 0 ? (B.c ? String(+B.v % B.c + 1) : B.o ? (B.v === '<' ? '>' : '<') : B.v === '8' ? '9' : '8') : B.v;
      if (B.c) { await p.click(`#kmA [data-c="${k}"][data-v="${v}"]`); if (k === 0 && it.m.r[0].g) { n++; for (const m of await p.evaluate(LOOK)) bad.push(tag + '問' + q + '（選んだ後）：' + m); } } else { const bx = p.locator(`#kmA [data-box="${k}"] .fbox`); await bx.evaluate(async e => { scrollBy(0, e.getBoundingClientRect().top - 330); for (let y = NaN, i = 0; i < 30; i++) { await new Promise(requestAnimationFrame); const z = e.getBoundingClientRect().top; if (z === y) break; y = z; } }); /* 描き直しで場所が動き終わってから押す（混んでいる時に、ずれた所を押していた） */ const r = await bx.boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); if (!(await p.$(`#kmA [data-box="${k}"].at, #kmA .at [data-box="${k}"], #kmA [data-box="${k}"] .at`))) bad.push(tag + '問' + q + '：箱' + (k + 1) + 'を押しても、そこが選ばれない'); for (const c of B.o ? [v] : v) await p.click(`#kmPad [data-k="${c}"]`); } }
    await look(q, '（問題）'); await snap(q, 'q'); await p.evaluate(() => { document.activeElement && document.activeElement.blur(); }); if ((await p.textContent('[data-go]')) !== '答え合わせ') { bad.push(tag + '問' + q + '：全部入れても答え合わせにならない'); }
    await p.click('[data-go]'); await p.waitForSelector('.rm-judge'); const o = await p.$('.rm-judge.o'); if (!!o !== (q % 2 === 1)) bad.push(tag + '問' + q + '：丸つけがおかしい');
    await look(q, '（解説）'); await snap(q, 'x');
    // 手順の図は最後まで、動かす図は端から端まで：1コマずつ、図と下の文を調べる
    for (const [i, st] of (await p.$$('.km-st')).entries()) for (let z = 2; await st.$('.nx:not([disabled])'); z++) {
      await (await st.$('.nx')).click(); n++; for (const m of await p.evaluate(LOOK)) bad.push(tag + '問' + q + '（手順の図' + (i + 1) + 'の' + z + 'コマ目）：' + m);
      await snapFig(st, q, 's' + (i + 1) + '-' + z);
    }
    for (const [i, mv] of (await p.$$('.km-mv')).entries()) {
      while (await mv.$('[data-d="-1"]:not([disabled])')) await (await mv.$('[data-d="-1"]')).click();
      for (let z = 1; ; z++) {
        n++; const v = await mv.$eval('input', e => e.getAttribute('aria-valuetext')); for (const m of await p.evaluate(LOOK)) bad.push(tag + '問' + q + '（動かす図 ' + v + '）：' + m);
        await snapFig(mv, q, 'm' + (i + 1) + '-' + String(z).padStart(2, 0)); const nx = await mv.$('[data-d="1"]:not([disabled])'); if (!nx) break; await nx.click();
      }
    }
    await p.click('[data-quit]'); await p.waitForSelector('.rm-nums');
  }
  await cx.close();
}
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await run(j).catch(e => bad.push(j.join('・') + ' 止まった ' + e.message.slice(0, 900))); }));
await b.close(); console.log(`${n} 画面を調べた`); const U = [...new Set(bad)]; if (U.length) { console.log('直す所 ' + U.length); U.slice(0, 80).forEach(x => console.log(' - ' + x)); process.exit(1); } console.log('全部 OK');
