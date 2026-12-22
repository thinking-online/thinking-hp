/* 古文法・漢文の部屋（縦書きの文字）の自動の確かめ。2026/12/22
   使い方：node check_koten.mjs 出す所/kobun-orig [写真を置く所]      （部屋の形にした中身を、本物の画面 app/ippan/ に流しこむ。外には何も送らない）
   320・360・390・430・1280px × 昼・夜 で、単元のはじめの図・全問・全ヒント・全解説を開き、次の事が0件かを調べる：
     漢文：返り点・送り仮名・読みがなが自分の字の箱の中にあるか・字や となりの列と重ならないか・返り点と句読点が列の頭に無いか・再読文字の左右の読み・読む順の数字
     古文：縦書きの列のはみ出し・読みがなの重なり　図と表：はみ出し・文字の重なり　文：文節の折れ・最後の行に1〜2文字だけ・句読点で始まる行
     字：明朝の字が読めているか・その書体に無い漢字が無いか　動き：「読む順に光らせる」が最後で止まるか　丸つけ　LOOKS（色の差・箱の真ん中など）
   U=0 で単元を・ONLY=3,7 で問題を・W=320 で幅をしぼる。写真は 320 と 390 の昼（NIGHT=1 で夜） */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..'), [dir, shots] = process.argv.slice(2);
const src = fs.readFileSync(ROOT + '/scripts/check-app.js', 'utf8'), a0 = src.indexOf('const LOOKS = '), LOOKS = eval('(' + src.slice(a0 + 14, src.indexOf('\n};\n', a0) + 2) + ')');
const ix = JSON.parse(fs.readFileSync(dir + '/index.json')), units = ix.units.map((_, i) => JSON.parse(fs.readFileSync(`${dir}/${i}/unit.json`))), HOST = 'https://main--thinking-hp.netlify.app';
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' }, env = (k, d) => process.env[k] ? process.env[k].split(',').map(Number) : d;
const Us = env('U', units.map((_, i) => i)), only = env('ONLY', null), Ws = env('W', [320, 360, 390, 430, 1280]), PROXY = process.env.HTTPS_PROXY, fontCache = new Map(), bad = [];
if (shots) fs.mkdirSync(shots, { recursive: true });
const LOOK = () => {
  const bad = [], root = document.querySelector('#s-room'), T = n => (n.textContent || '').trim().slice(0, 24), vw = document.documentElement.clientWidth, seen = e => e.getClientRects().length, R = e => e.getBoundingClientRect(), hit = (a, b, t = 1) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > t && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > t;
  if (document.documentElement.scrollWidth > vw) bad.push('横にはみ出している ' + document.documentElement.scrollWidth);
  document.querySelectorAll('.kt-fl li > span').forEach(s => { const f = s.firstChild; if (!f || !s.offsetWidth) return; const g = document.createRange(); g.selectNodeContents(f); const r = g.getClientRects()[0]; if (r && r.top - s.getBoundingClientRect().top > 20) bad.push('矢印だけが1行に残っている ' + s.textContent.slice(0, 20)); });
  if (![...document.fonts].some(x => /Zen Old Mincho/.test(x.family) && x.status === 'loaded')) bad.push('明朝の字が読めていない');
  root.querySelectorAll('.km-s, .km-hc, .km-c, .km-tb, .km-opt, .t-bubble, .kt-y, .kt-con > div, .kt-tl, .kt-ko, .kt-kan, .kt-cj td, .kt-cj th').forEach(b => { if (!seen(b)) return; const r = R(b), cs = getComputedStyle(b), L = r.left + parseFloat(cs.paddingLeft) - 1.5, Q = r.right - parseFloat(cs.paddingRight) + 1.5;
    b.querySelectorAll('.km-w, .kt-i, .kt-ko, .kt-kan, .kt-c, .kt-cj, .kt-ko p, .j b, .kt-bk li > *, .kt-bk em').forEach(n => { const q = R(n); if (q.width && (q.right > Q || q.left < L)) bad.push('箱からはみ出している（' + Math.round(Math.max(q.right - Q, L - q.left)) + 'px）' + T(n)); }); });
  // 漢文
  root.querySelectorAll('.kt-kan').forEach(k => { if (!seen(k)) return; const cols = [...k.querySelectorAll('.kt-c')], box = R(k);
    cols.forEach((c, ci) => { const U = [...c.children], rc = R(c); if (rc.top < box.top || rc.bottom > box.bottom) bad.push('漢文の列が箱からはみ出す'); if (cols[ci + 1] && R(cols[ci + 1]).right > rc.left + .5) bad.push('漢文の列どうしが重なる ' + T(c));
      U.forEach((u, i) => { const ur = R(u), kj = u.querySelector('.kt-k'), kr = R(kj), name = kj.textContent; if (U[i + 1] && R(U[i + 1]).top < ur.bottom - .5) bad.push('漢文の字の箱が重なる ' + name);
       
        const P = [...u.querySelectorAll('.f, .o, .r, .kt-n b')].map(e => [e, R(e)]);
        P.forEach(([e, r], a) => { if (r.left < ur.left - .5 || r.right > ur.right + .5 || r.top < ur.top - .5 || r.bottom > ur.bottom + 2) bad.push(`漢文「${name}」の${e.className || '印'}「${T(e)}」が、自分の字の箱から出ている`); if (hit(r, kr, 1.5)) bad.push(`漢文「${name}」に「${T(e)}」が重なる`); P.slice(a + 1).forEach(([f, s]) => { if (hit(r, s)) bad.push(`漢文「${name}」の「${T(e)}」と「${T(f)}」が重なる`); }); });
        const ka = u.querySelector('.kt-l .r'); if (ka && (R(ka).right > kr.left + 2 || R(ka).top < kr.top + kr.height * .5)) bad.push('返り点が字の左下に無い ' + name);
        const ok = u.querySelector('.kt-r .o'); if (ok && (R(ok).left < kr.right - 2 || R(ok).top < kr.top + kr.height * .4)) bad.push('送り仮名が字の右下に無い ' + name);
        const p = u.querySelector('.kt-p'); if (p && (p.offsetTop < kj.offsetTop + kj.offsetHeight - 2 || p.offsetTop + p.offsetHeight * .8 > u.offsetHeight)) bad.push('句読点が字の下に無い ' + name);   // 位置をずらす前の場所で見る
      }); }); });
  // 古文（縦書き）
  root.querySelectorAll('.kt-ko').forEach(k => { if (!seen(k)) return; const P = [...k.children].map(R), b = R(k); P.forEach((r, i) => { if (P[i + 1] && P[i + 1].right > r.left + .5) bad.push('古文の列が重なる'); if (r.bottom > b.bottom || r.top < b.top) bad.push('古文の列が箱からはみ出す'); });
    k.querySelectorAll('p').forEach((p, i) => { if (/^[、。」]/.test(p.textContent)) bad.push('古文の列が句読点で始まる ' + T(p)); [...p.querySelectorAll('rt')].forEach(t => { const r = R(t), n = P[i - 1]; if (r.right > b.right || n && r.right > n.right - n.width * .62) bad.push('読みがなが、となりの列に近すぎる ' + T(t)); }); }); });
  // 印（傍線の記号）と読みがな
  root.querySelectorAll('.kt-mk > i').forEach(i => { if (!seen(i)) return; const r = R(i); i.closest('.kt-ko').querySelectorAll('rt, p').forEach(t => { if (t.contains(i)) return; const q = R(t); if (t.tagName === 'RT' && hit(r, q)) bad.push('記号と読みがなが重なる ' + T(i)); if (t.tagName === 'P' && r.right > q.left && r.left < q.right && r.right - q.left > q.width * .22) bad.push('記号が、となりの列に重なる ' + T(i)); }); });
  root.querySelectorAll('.kt-n b').forEach(n => { if (seen(n) && R(n).width > 26) bad.push('数字がつぶれている ' + T(n)); });
  // 文の行
  root.querySelectorAll('.km p, .km li > span, .kt-bk li span, .kt-bk li em, .km dd, .km dt, .km h3, .km-ng > span, .km-c > span').forEach(p => { if (!seen(p) || p.closest('.kt-ko')) return;
    const W = [...p.children].filter(x => x.classList.contains('km-w')); if (!W.length) return; const lines = [], fz = parseFloat(getComputedStyle(p).fontSize);
    W.forEach(w => { const q = R(w); if (q.height > fz * 2.5) bad.push('文節が折れている ' + T(w)); const l = lines[lines.length - 1]; if (l && q.left > l.right - 3) { l.w += q.width; l.right = q.right; l.t += w.textContent; } else lines.push({ w: q.width, right: q.right, t: w.textContent }); });
    const z = lines[lines.length - 1]; if (lines.length > 1 && z.w < fz * 2.4) bad.push('最後の行に短い言葉だけ「' + z.t.slice(0, 8) + '」：' + T(p));
    lines.forEach(l => { if (/^[、。，．）」』】・]/.test(l.t)) bad.push('句読点で始まる行 ' + l.t.slice(0, 10)); }); });
  if (/[\u0000-\u0008\u000b-\u001f$]|\*\*|[{}《》]/.test(root.textContent)) bad.push('原稿の印がそのまま出ている ' + /.{0,8}([\u0000-\u0008\u000b-\u001f$]|\*\*|[{}《》]).{0,8}/.exec(root.textContent)[0]);
  if (root.querySelectorAll('.t-ou').length > 1) bad.push('王様が2人いる');
  return bad;
};
const b = await chromium.launch(PROXY ? { proxy: { server: PROXY } } : {});
/* 書体に無い漢字（書体の一覧の範囲に入っていない字）をさがす */
{ const cx = await b.newContext({ ignoreHTTPSErrors: true }), css = await (await cx.request.get(/FONT = '([^']+)'/.exec(fs.readFileSync(ROOT + '/app/ippan/kouza-koten.js', 'utf8'))[1], { headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36' } })).text(), rg = [...css.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)].map(m => [parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]);
  const ch = new Set(JSON.stringify([ix, units]).match(/[\u3005\u3400-\u9fff\uf900-\ufaff]/g)); const no = [...ch].filter(c => !rg.some(([x, y]) => c.codePointAt(0) >= x && c.codePointAt(0) <= y)); if (!rg.length) bad.push('書体の一覧が読めない'); if (no.length) bad.push('明朝の書体に無い漢字 ' + no.join('')); console.log('漢字 ' + ch.size + '種・書体に無い字 ' + no.length); await cx.close(); }
const jobs = []; let n = 0; for (const u of Us) for (const w of Ws) for (const th of ['light', 'dark']) jobs.push([u, w, th]);
async function run([u, w, th]) {
  const items = units[u], cx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: th, ignoreHTTPSErrors: true, deviceScaleFactor: 1, reducedMotion: 'reduce' }), p = await cx.newPage(), tag = `単元${u + 1} ${w}px・${th === 'light' ? '昼' : '夜'} `;
  p.on('pageerror', e => bad.push(tag + 'エラー ' + e.message)); p.setDefaultTimeout(15000);
  await cx.route('**/*', async r => { const x = new URL(r.request().url());
    if (/fonts\.(googleapis|gstatic)\.com/.test(x.host)) { if (!fontCache.has(x.href)) fontCache.set(x.href, (async () => { const z = await r.fetch(); return { status: z.status(), headers: z.headers(), body: await z.body() }; })()); return fontCache.get(x.href).then(z => r.fulfill(z), () => r.abort()); }
    if (x.origin !== HOST) return r.abort();
    if (x.pathname.includes('/.netlify/')) { const q = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ json: q.op === 'room' ? { room: { id: 'kobun-orig', units: ix.units.map(z => ({ t: z.t, part: z.part, n: z.n })), my: {}, days: [], last: null, words: 0 } } : q.op === 'room_unit' ? { unit: { ...ix.units[u], my: {}, items } } : {} }); }
    let f = ROOT + decodeURIComponent(x.pathname); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }); });
  await p.goto(HOST + '/app/ippan/?look=kobun-orig', { timeout: 30000, waitUntil: 'domcontentloaded' }); await p.click(`[data-u="${u}"]`); await p.waitForSelector('.rm-nums');
  const look = async st => { n++; await p.setViewportSize({ width: w, height: 200 + await p.evaluate(() => { scrollTo(0, 0); return document.documentElement.scrollHeight; }) }); await p.evaluate(() => document.fonts.ready); for (const m of new Set([...await p.evaluate(LOOK), ...(await p.evaluate(LOOKS, '#s-room')).filter(m => !/span\.kt-(k|r|l|p|n|u|mk)|\bi\.(f|o|r)\b|\brt\b|^文字が重なっている (p|ruby|i|span\.kt-mk)「.* と (p|ruby|i|span\.kt-mk)「/.test(m))])) bad.push(tag + st + '：' + m); await p.setViewportSize({ width: w, height: 900 }); };
  const snap = async name => { if (shots && (w === 320 || w === 390) && th === (process.env.NIGHT ? 'dark' : 'light')) { await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.position = 'static'; }); await p.screenshot({ path: `${shots}/${u + 1}-${name}-${w}.png`, fullPage: true }); await p.evaluate(() => { const f = document.querySelector('.rm-foot'); if (f) f.style.position = ''; }); } };
  const light = async (sel, st) => { for (const f of await p.$$(sel + ' .kt-kf[data-order]')) { const L = await f.evaluate(async f => { const o = f.dataset.order.split('.'), real = window.setTimeout, got = []; window.setTimeout = (fn, ms) => real(fn, ms > 500 ? 5 : ms); const mo = new MutationObserver(() => { const l = f.querySelector('.lit'); if (l) got.push(l.dataset.t); }); mo.observe(f, { subtree: true, attributes: true, attributeFilter: ['class'] }); f.querySelector('[data-play]').click(); for (let z = 0; z < 60 && (z < 2 || f.querySelector('.lit, .was, .hid')); z++) await new Promise(r => real(r, 60)); mo.disconnect(); window.setTimeout = real; return [o.join(), got.filter((x, i) => x !== got[i - 1]).join(), f.querySelectorAll('.lit, .was, .hid').length]; }); if (L[0] !== L[1] || L[2]) bad.push(tag + st + '：読む順の光り方がおかしい ' + L); } };
  if (!only) { await light('.kt-in', 'はじめの図'); await look('はじめの図'); await snap('00-k'); }
  for (const q of only || items.map((_, i) => i + 1)) { const nm = '問' + q, it = items[q - 1];
    await p.click(`[data-q="${q}"]`); await p.waitForSelector('#kmA .km-row'); if (await p.$('.km-wd')) await p.click('.km-wd summary'); while (await p.isVisible('#kmHb')) await p.click('#kmHb');
    for (let k = 0; k < it.b.length; k++) { const B = it.b[k], ng = q % 2 === 0 && k === 0;   // 奇数番は全部正しく、偶数番は1つだけまちがえる
      if (B.c) await p.click(`#kmA [data-c="${k}"][data-v="${ng ? +B.v % B.c + 1 : B.v}"]`);
      else { const o = B.v.split('.'); if (ng) [o[0], o[1]] = [o[1], o[0]]; await p.click(`#kmA [data-t="${o[0]}"]`); await p.click('[data-undo]'); for (const t of o) await p.click(`#kmA [data-t="${t}"]`); } }
    await look(nm + '（問題）'); await snap(String(q).padStart(2, 0) + '-q'); if (await p.isDisabled('[data-go]')) { bad.push(tag + nm + '：全部入れても答え合わせにならない'); }
    await p.click('[data-go]'); await p.waitForSelector('.rm-judge'); if (!!(await p.$('.rm-judge.o')) !== (q % 2 === 1)) bad.push(tag + nm + '：丸つけがおかしい');
    await light('#rmRes', nm); await look(nm + '（解説）'); await snap(String(q).padStart(2, 0) + '-x'); await p.click('[data-quit]'); await p.waitForSelector('.rm-nums'); }
  await cx.close();
}
await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await run(j).catch(e => bad.push(j.join('・') + ' 止まった ' + e.message.slice(0, 600))); }));
await b.close(); console.log(`${n} 画面を調べた`); const S = [...new Set(bad)]; if (S.length) { console.log('直す所 ' + S.length); S.slice(0, 70).forEach(x => console.log(' - ' + x)); process.exit(1); } console.log('全部 OK');
