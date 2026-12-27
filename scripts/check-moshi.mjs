// 総合模試（app/ippan/kouza-moshi.js）：通しで解く枠を、この確かめのために作った見本の問題で動かす（講座の中身は使わない）。2026/12/27
// 使い方：node scripts/check-moshi.mjs（外には何も送らない。W=320 などで幅を1つに）
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), R = new URL('..', import.meta.url).pathname, K = 'wsho-moshi', bad = [];
const LOOKS = eval('(' + fs.readFileSync(R + 'scripts/check-app.js', 'utf8').match(/const LOOKS = ([\s\S]*?)\n};\n/)[1] + '\n})');
const o = { a: 'Sample answer one here.', b: 'Sample answer two here.', c: 'Sample answer three here.', d: 'Sample answer four here.' }, w = { b: ['逆', '見本の理由（第1段落）。'], c: ['論理', '見本の理由。'], d: ['すり替え', '見本の理由。'] };
const word = { a: 'at', b: 'by', c: 'in', d: 'on', e: 'up' }, wo = { c: ['語法', '見本。'], d: ['語法', '見本。'], e: ['語法', '見本。'] };
const talk = { t: '見本の会話の題名', lv: '会話文', b: [], m: { eigo: 1, no: 'I', min: 8, go: 2, mo: { no: 1, go: 8, safe: 10, min: 90 },
  p: [{ w: '', t: 'Two people are talking.' }, { w: 'Sample', t: 'This is ( ⅰ ) sample and ( ⅱ ) line.' }, { w: 'Other', t: 'A ⟦イ|sample phrase⟧ is here.' }], ja: ['見本の場面。', '見本の訳。', '見本の訳。'],
  q: [{ k: 'M', kind: 'hole', once: '設問1', l: '設問1', n: 'ⅰ', i: '空所 (ⅰ) に入る語は？', o: word, v: 'a', x: '見本。', w: wo, tp: 'kaiwa' },
    { k: 'M', kind: 'hole', once: '設問1', l: '設問1', n: 'ⅱ', i: '空所 (ⅱ) に入る語は？', o: word, v: 'b', x: '見本。', w: wo, tp: 'kaiwa' },
    { k: 'M', kind: 'para', l: '設問3', n: 'イ', i: '下線部 (イ) の意味は？', o, v: 'a', x: '見本。', w, tp: 'kaiwa' }] } };
const naga = no => ({ t: '見本の長文の題名', lv: '長文', b: [], m: { eigo: 1, no, min: 20, go: 2,
  p: ['This is the first sample paragraph with ( A ) in it.', 'In the end, 【 X 】 this way 【 Y 】, as the sample shows.'], ja: ['見本の訳。', '見本の訳。'],
  q: [{ k: 'M', kind: 'text', l: '設問1', n: '1', s: 'What is the sample about?', o, v: 'a', x: '第1段落 first sample paragraph。', hl: [[1, 'first sample']], p: [1], w, tp: 'naiyou' },
    { k: 'M', kind: 'hole', l: '設問2', n: 'A', i: '空所 (A) に入る物は？', o: { a: 'one', b: 'two', c: 'three', d: 'four' }, v: 'b', x: '見本。', w: { a: ['論理', '見本。'], c: ['意味', '見本。'], d: ['文法', '見本。'] }, tp: 'kuusho' },
    { k: 'S', l: '設問3', n: 'X', i: '空所【X】に入るように、語を並べる', nt: '【X】と【Y】で、すべての語を1回ずつ使う', sh: '設問3', at: 2, gv: 'was', g: ['it', 'made', 'by', 'us'], v: 'it was made', ex: [['構文', '見本。']], tp: 'kijutsu' },
    { k: 'S', l: '設問3', n: 'Y', i: '空所【Y】に入るように、語を並べる', nt: '【X】と【Y】で、すべての語を1回ずつ使う', sh: '設問3', g: ['it', 'made', 'by', 'us'], v: 'by us', ex: [['構文', '見本。']], tp: 'kijutsu' }] } });
const items = [talk, naga('II'), naga('III'), naga('IV'), naga('V')], N = 19, unit = { t: '総合模試 見本', part: '90分・大問5つ', n: 5 };
const b = await chromium.launch(), ok = (c, m) => { if (!c) bad.push(m); };
async function run(W) {
  const ctx = await b.newContext({ viewport: { width: W, height: 740 }, reducedMotion: 'reduce' }), p = await ctx.newPage();
  p.on('pageerror', e => bad.push(W + ' エラー ' + e.message));
  await p.route('**/*', r => {
    const u = new URL(r.request().url()); if (u.host !== 'thinking-online.com') return r.abort();
    if (u.pathname.includes('/functions/ippan')) { const q = r.request().postData() || ''; return r.fulfill({ json: /room_unit/.test(q) ? { ok: true, unit: { id: K, u: 0, ...unit, my: {}, items } } : /"room"/.test(q) ? { ok: true, room: { id: K, units: [unit], my: {}, days: [], last: null, words: 0 } } : { ok: true } }); }
    let f = R + u.pathname.slice(1); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: /js$/.test(f) ? 'text/javascript' : /css$/.test(f) ? 'text/css' : /webp$/.test(f) ? 'image/webp' : 'text/html' });
  });
  await p.addInitScript(() => { try { for (const k of ['kz_sk', 'ip_look', 'look_sk', 'kakunin_sk']) localStorage.setItem(k, 'x'.repeat(30)); } catch (e) {} });
  await p.clock.install({ time: new Date('2026-12-28T01:00:00Z') });
  const open = async () => { await p.goto('https://thinking-online.com/app/ippan/?look=' + K); await p.waitForSelector('.rm-map'); await p.click('.rm-map[data-u="0"]'); await p.waitForSelector('.mo-card,.mo-res'); };
  const look = async n => {
    const st = await p.addStyleTag({ content: '.rm-foot,.rm-ptop,.mo-top{position:static!important}.yn-b{max-height:none!important}' }), H = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < H; y += 300) { await p.evaluate(y => scrollTo(0, y), y); for (const x of await p.evaluate(LOOKS, 'body')) if (!/重なっている.*(mark|ke-h)/.test(x)) ok(0, `${W} ${n}：${x}`); }   // 行をまたぐ空所と根拠の線は、囲みの四角が重なるだけ
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${W} ${n}：横はみ出し`); await st.evaluate(e => e.remove());
  };
  const pick = async (i, wrong) => {
    await p.click(`.mo-tabs [data-z="${i}"]`); const q = items[i].m.q;
    for (let j = 0; j < q.length; j++) {
      await p.click(`#ynNav [data-n="${j}"]`); const r = q[j];
      if (r.k === 'S') { const v = r.v.split(' '); if (r.at) v.splice(r.at - 1, 1); if (wrong) v.reverse(); for (const x of v) await p.click(`#ynB [data-in="${r.g.indexOf(x)}"]`); }
      else await p.click(`#ynB [data-k="${wrong ? (r.n === 'ⅱ' ? 'd' : 'c') : r.v}"]`);
      ok(!(await p.$('[data-chk],[data-see],.yn-m,.yn-ja,.yn-g.ev')), `${W} 解いている間に答えが見える`);
    }
  };
  await open(); await look('はじめ'); ok(!/題名/.test(await p.innerText('#s-room')), '解く前に題名が出ている');
  await p.click('[data-new]'); await look('会話'); for (let i = 0; i < 5; i++) await pick(i);
  await look('整序'); await p.click('[data-ex]'); await p.waitForSelector('.mo-rest'); await look('見直し'); await p.click('[data-end]'); await p.waitForSelector('.mo-res'); await look('結果');
  ok((await p.innerText('.mo-res .n b')) === String(N), `${W} 全問正解の数`); ok(!(await p.$('.mo-bk')), '満点なのに戻る巻が出る');
  await p.click('.mo-ls [data-r="1"]'); await p.waitForSelector('#ynNav .ok'); await look('解説'); await p.click('[data-quit]');
  await p.click('.rm-cta [data-back]'); await p.click('[data-new]'); await pick(0, true); await pick(1, true); await p.clock.runFor(6e4); await p.click('[data-stop]'); await p.clock.runFor(6e5); await open();
  ok(/^7[89]:/.test(await p.innerText('#moL')), `${W} 閉じている間も時計が進む`); await p.click('[data-go]'); ok(/II\s*4\/4/.test(await p.innerText('.mo-tabs')), `${W} 答えが残る`);
  await p.click('[data-stop]'); await p.goto('about:blank'); await p.clock.runFor(85 * 6e4); await open();
  ok(!!(await p.$('.mo-over')) && (await p.innerText('.mo-res .n b')) === '0', `${W} 時間切れで採点`); ok((await p.$$('.mo-bk section')).length > 0, '戻る巻が出ない'); await look('時間切れの結果');
}
await Promise.all((process.env.W ? [+process.env.W] : [390, 320, 1280]).map(w => run(w).catch(e => bad.push(w + ' ' + e.message.split('\n')[0])))); await b.close();
console.log(bad.length ? '直す所 ' + bad.length + '\n' + [...new Set(bad)].join('\n') : 'OK 総合模試：通しで解く・採点・解説・閉じて再開・時間切れ（3つの幅）'); process.exitCode = bad.length ? 1 : 0;
