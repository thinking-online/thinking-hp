// 学部別講座の「買った後の画面」（学部のホーム・1冊のホーム・下から出る画面・長文）を短く確かめる（30秒ほど）。2026/12/28　使い方：node scripts/check-gakubu.mjs（中身は見本。外には何も送らない）
// 20学部 × 320・390 × 昼・夜で、見た目（check-app.js の LOOKS）・横のはみ出し・エラー。長文は、線を引く → 答え合わせ → 解説の画面に替わる → 次の問 → 本文と訳、まで。ほかの講座の部屋に .gk が付かないことも
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), { chromium } = createRequire(import.meta.url)('playwright');
await import('../app/ippan/daigaku.js'); const src = fs.readFileSync(path.join(ROOT, 'scripts/check-app.js'), 'utf8'), a0 = src.indexOf('const LOOKS = ') + 14, LOOKS = eval('(' + src.slice(a0, src.indexOf('\n};\n', a0) + 2) + ')');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' }, H = 'https://thinking-online.com', bad = new Set(), J = [];
// この確かめのために書いた文（講座の中身ではない）
const W = { a: ['逆', '本文と逆です。'], c: ['記述なし', '本文にありません。'], d: ['記述なし', '本文にありません。'] }, O = { a: 'It closed early.', b: 'It stayed open late.', c: 'It moved away.', d: 'It was sold.' };
const NAGA = { eigo: 1, min: 5, p: ['The small shop on the corner had been quiet for years. Mr. Reed kept it open until midnight anyway. People who worked late began to stop by.', 'By spring, the shop was full every night. Neighbours who had never spoken now shared a table. ⟦イ|Before long⟧, they knew each other’s names, and some of them began to help Mr. Reed close the shop when the last customer had finally gone home for the night.', 'No one had planned any of it. The light in the window had simply been left on.'], ja: ['見本の訳1です。', '見本の訳2です。', '見本の訳3です。'], wd: [['until midnight', '真夜中まで'], ['share', '分け合う']],
  q: [{ k: 'M', kind: 'text', n: '1', s: 'What did the shop do?', o: O, v: 'b', p: [1], hl: [[1, 'kept it open until midnight']], x: '見本の理由です。', w: W }, { k: 'M', kind: 'word', n: 'イ', i: '下線部の意味は？', o: { a: 'later', b: 'soon', c: 'never', d: 'often' }, v: 'b', p: [2], hl: [[2, 'Before long']], x: '見本の理由です。', w: W }] };
for (const s of globalThis.DAIGAKU.sets) for (const w of [320, 390]) for (const m of ['light', 'dark']) J.push([s.id, w, m]);
for (const w of [320, 390, 1280]) for (const m of ['light', 'dark']) J.push(['naga', w, m]);
J.push(['hoka', 390, 'light'], ['nagare', 390, 'light']);
const b = await chromium.launch(), n = J.length;
await Promise.all(Array.from({ length: 5 }, async () => { while (J.length) {
  const [id, w, m] = J.shift(), t = id + ' ' + w + (m === 'dark' ? '夜' : '昼') + '：', c = await b.newContext({ viewport: { width: w, height: 844 }, colorScheme: m, reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => bad.add(t + 'エラー ' + e.message));
  await p.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== H) return r.abort(); if (x.pathname.includes('/functions/')) return r.fulfill({ json: {} }); let f = path.join(ROOT, x.pathname); if (f.endsWith('/')) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[f.split('.').pop()] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
  const look = async (k, q) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.add(t + k + '：横に ' + o + 'px'); for (const x of await p.evaluate(LOOKS, q || '#s-room')) if (!/^文字が重なって.*gk-se/.test(x)) bad.add(t + k + '：' + x); }, need = async (k, f) => { if (!await p.evaluate(f)) bad.add(t + k); };
  try {
    if (id === 'hoka') { await p.goto(H + '/app/ippan/?pv=room&c=sugaku1a'); await p.waitForSelector('.rm-hero'); await need('ほかの講座に学部別の見た目が付いている', () => !document.querySelector('.gk')); }
    else if (id === 'nagare') {   // 払った人の本当の流れ（サーバーは偽物）：1/4 の前 → 待つ画面、0時から → ホーム・部屋・過去問、払っていない人 → 入れない
      const run = (now, paid, no) => p.evaluate(([now, paid, no]) => { const d = Date.parse(now) - Date.now(), D = Date.now.bind(Date); if (!window._D) window._D = D; Date.now = () => window._D() + Date.parse(now) - window._t0; window._t0 = window._D(); IPB.PV = null; IPB.look = null; window._api = [];
        window.open = () => ({ location: { set href(u) { window._url = u; } }, close() {} });
        IPB.api = (op, b) => { window._api.push(op); const e = !paid ? 'not_paid' : Date.now() < Date.parse(DAIGAKU.open) || (no && op === 'room') ? 'not_ready' : ''; if (e) return Promise.reject(new Error(e)); return Promise.resolve(op === 'room_kaisetsu' ? { pdf: { url: 'https://example.com/a.pdf' } } : { room: { id: b.kouza, units: [{ t: '単元1', part: '型', n: 5 }, { t: '単元2', part: '型', n: 5 }], my: {}, days: [], last: null, words: 0 } }); }; return KouzaRoom.open('wsho'); }, [now, paid, no]);
      await p.goto(H + '/app/ippan/?pv=room&c=wsho'); await p.waitForSelector('.gk-home');
      await run('2027-01-03T23:50:00+09:00', true); await p.waitForTimeout(250); await need('1/4 の前に、待つ画面が出ない', () => document.querySelector('.gk-mae') && /1月4日/.test(document.querySelector('.gk-w').textContent)); await need('1/4 の前に、部屋の中身を読みに行っている', () => !window._api.includes('room'));
      await run('2027-01-04T00:01:00+09:00', true); await p.waitForTimeout(300); await need('1/4 0時から、ホームが開かない', () => document.querySelector('.gk-home:not(.gk-mae) .gk-t ol') && /はじめの日/.test(document.querySelector('.gk-t h2').textContent));
      await p.locator('.gk-o button').first().click(); await p.locator('#gkS [data-pg]').nth(1).click(); await p.waitForTimeout(150); await need('過去問の PDF が、大問のページで開かない', () => /a\.pdf#page=\d+$/.test(window._url || '')); await need('開いた年度に色がつかない', () => !!document.querySelector('.gk-o li.op'));
      await run('2027-01-04T00:01:00+09:00', true, true); await p.waitForTimeout(300); await need('部屋が準備中でも、過去問は読める画面が出ない', () => document.querySelector('.gk-home .gk-o'));
      await run('2027-01-04T00:01:00+09:00', false); await p.waitForTimeout(300); await need('払っていない人に、学部のホームが出ている', () => !document.querySelector('.gk-home'));
      await run('2027-01-03T00:01:00+09:00', false); await p.waitForTimeout(300); await need('払っていない人に、待つ画面が出ている', () => !document.querySelector('.gk-home'));
    } else if (id !== 'naga') {
      await p.goto(H + '/app/ippan/?pv=room&c=' + id); await p.waitForSelector('.gk-home'); await p.waitForTimeout(250); await look('ホーム');
      if (await p.locator('.gk-a [data-date]').count()) { await p.locator('.gk-a [data-date]').click(); await look('受ける日', '#gkS'); await p.locator('#gkS [data-d]').first().click(); await need('日を選んでも、試験まで何日が出ない', () => /試験まで/.test(document.querySelector('.gk-a').textContent)); await look('ホーム（日を選んだ後）'); }
      const v = p.locator('.gk-v button:not(:disabled)'); if (await v.count()) { await v.first().click(); await look('1冊の中身', '#gkS'); await p.locator('#gkS .cl').click(); }
      await p.locator('.gk-o button').nth(2).click(); await look('年度の本', '#gkS'); if (await p.locator('#gkS .dy button').count()) { await p.locator('#gkS .dy button').last().click(); await look('年度の本（日を選んだ後）', '#gkS'); } await need('大問から開く所が無い', () => document.querySelectorAll('#gkS [data-pg]').length > 2);
      await p.goto(H + '/app/ippan/?pv=room&mae=1&c=' + id); await p.waitForSelector('.gk-mae'); await p.waitForTimeout(200); await look('ひらくまで'); await p.goto(H + '/app/ippan/?pv=room&prog=zero&c=' + id); await p.waitForSelector('.gk-home'); await p.waitForTimeout(200); await look('初めての日');
    } else {
      await p.goto(H + '/app/ippan/?pv=room&c=wsho'); await p.waitForSelector('.gk-home'); await p.evaluate(m => { const K = KouzaRoom._; window._m = []; KouzaEigo.play({ it: { t: '見本', lv: '型のドリル', m }, q: 1, name: '見本', pos: 1, all: 1, show: (h, c) => K.show(h, c, 'wsho'), ic: K.ic, I: K.I, quit() {}, next() {}, mark: r => window._m.push(r) }); }, NAGA);
      await look('長文'); await p.locator('.gk-se').nth(1).click(); await need('線が引けない', () => document.querySelectorAll('.gk-se.li').length === 1); await need('Mr. の後ろで文が切れている', () => /^Mr\. Reed kept/.test(document.querySelectorAll('.gk-se')[1].textContent));
      if (w < 960) await p.locator('#ynNav [data-n="0"]').click(); await p.locator('.ke-o [data-k="a"]').click(); await p.locator('[data-q]').click(); await p.locator('.ke-o [data-k="b"]').click(); await p.locator('[data-chk]').click(); await p.waitForTimeout(150);
      await look('解説'); await need('まちがえた問の解説・根拠の段落・自分の線が出ない', () => /あなたの答え/.test(document.querySelector('.yn-r').textContent) && document.querySelector('.gk-ev .tx mark') && /同じ文です/.test(document.querySelector('.gk-ev').textContent) && document.querySelector('.gk-ev .wd'));
      await p.locator('.gk-q').click(); await p.waitForTimeout(100); await need('次の問の解説へ進まない', () => /下線部/.test(document.querySelector('.yn-r').textContent)); await need('記録が1回でない', () => window._m.length === 1);
      if (w < 960) { await p.locator('[data-w="txt"]').click(); await look('本文と訳'); await p.locator('[data-all]').click(); await need('訳が出ない', () => document.querySelectorAll('.yn-ja').length === 3); }
    }
  } catch (e) { bad.add(t + '途中で止まった ' + e.message.split('\n')[0]); } await c.close(); } }));
await b.close(); if (bad.size) { console.log([...bad].slice(0, 40).join('\n')); console.log('NG ' + bad.size + 'こ'); process.exit(1); } console.log('学部別講座の買った後の画面：OK（' + n + '通り）');
