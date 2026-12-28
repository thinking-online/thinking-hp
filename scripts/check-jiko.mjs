// 記述の自己採点（app/ippan/kouza-eigo.js の J）：この確かめのために作った見本の問題で動かす（講座の中身は使わない）。2026/12/28
// 使い方：node scripts/check-jiko.mjs（外には何も送らない。W=320 で幅を1つに・SHOTS=フォルダ で写真）
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), R = new URL('..', import.meta.url).pathname, K = 'wsho-moshi', bad = [], SH = process.env.SHOTS;
const LOOKS = eval('(' + fs.readFileSync(R + 'scripts/check-app.js', 'utf8').match(/const LOOKS = ([\s\S]*?)\n};\n/)[1] + '\n})');
const o = { 1: 'Sample one.', 2: 'Sample two.', 3: 'Sample three.', 4: 'Sample four.' }, w = { 2: ['逆', '見本の理由。'], 3: ['論理', '見本の理由。'], 4: ['意味', '見本の理由。'] };
const J = (x = {}) => ({ k: 'J', kind: 'text', n: '3', i: 'この文章で、筆者が見本を作った理由を、50字以内の日本語で説明しなさい。', lim: 50, v: '見本の模範解答は、採点の画面の形を確かめるために、ここに置いてあるから。', alt: ['見本の別の答えも、ここに出るから。'],
  pt: [['①見本を置いた目的', '「確かめるため」という目的がある。「作るため」だけなら4点（第1段落）。', 8], ['②どこの画面か', '採点の画面だと分かる。', 8], ['③置いた事実', '', 8, 0]], x: '第1段落 first sample paragraph。', p: [1], hl: [[1, 'first sample']], ge: [['見本を置いた。', '8点', '目的が欠けている。'], ['とても長い見本の答え。', '0点', '第2段落の話で、問いに答えていない。']], ...x });
const E = { k: 'J', kind: 'text', n: '', lang: 'en', wc: [8, 12], i: '次の意見について、理由を添えて8〜12語の英語で書きなさい。', pre: 'I think', post: '.', v: 'I think samples are useful because they show the shape clearly.', pt: [['内容', '意見と理由がそろっている。', 10], ['文法', '大きなまちがいがない。', 5]] };
const M = { k: 'M', kind: 'text', n: '1', s: 'What is the sample?', o, v: '1', x: '見本。', w };
const p = ['This is the first sample paragraph with some words in it.', 'The second sample paragraph has some more words.'], ja = ['見本の訳。', '見本の訳。'];
const U0 = [{ t: '日本語の説明', lv: '記述', b: [], m: { eigo: 1, p, ja, q: [J()], sa: '見本のまとめ。' } }, { t: '英作文', lv: '記述', b: [], m: { eigo: 1, p: [{ j: '次の意見について、自分の考えを書く。' }], ja: [''], q: [E] } }, { t: '本番の形', lv: '本番形式', b: [], m: { eigo: 1, p, ja, min: 10, go: 2, q: [M, { k: 'W', kind: 'text', n: '2', i: '本文の the first ( ) paragraph の1語を答えなさい。', v: 'sample', x: '見本。' }, J()] } }];
const mo = { no: 1, ten: 60, go: 42, safe: 48, min: 70, tp: { yomi: '内容一致', ki: '記述' }, back: {}, nt: '見本の断り書き。' };
const D = no => ({ t: '見本の長文 ' + no, lv: '長文読解', b: [], m: { eigo: 1, no, min: 20, go: 2, ...(no === 'I' ? { mo } : {}), p, ja, q: [{ ...M, l: '問1', ten: 4, tp: 'yomi' }, { k: 'W', kind: 'text', n: '2', l: '問2', i: '1語を答えなさい。', v: 'sample', x: '見本。', ten: 2, tp: 'ki' }, { ...J(), l: '問3', n: '', ten: 24, tp: 'ki' }] } });
const units = [{ t: '自己採点の見本', part: '記述', items: U0 }, { t: '模試の見本', part: '70分・大問2つ', items: [D('I'), D('II')] }], b = await chromium.launch();
async function run(W) {
  const pg = await (await b.newContext({ viewport: { width: W, height: 780 }, reducedMotion: 'reduce', colorScheme: W === 390 ? 'dark' : 'light' })).newPage(), ok = (c, m) => { if (!c) bad.push(W + ' ' + m); }, saved = [];
  pg.setDefaultTimeout(6000); pg.on('pageerror', e => bad.push(W + ' エラー ' + e.message));
  await pg.route('**/*', r => {
    const u = new URL(r.request().url()); if (u.host !== 'thinking-online.com') return r.abort();
    if (u.pathname.includes('/functions/ippan')) { const q = JSON.parse(r.request().postData() || '{}'); if (q.op === 'room_save') saved.push(q); return r.fulfill({ json: q.op === 'room_unit' ? { ok: true, unit: { id: K, u: q.u, ...units[q.u], my: {} } } : q.op === 'room' ? { ok: true, room: { id: K, units: units.map(x => ({ t: x.t, part: x.part, n: x.items.length })), my: {}, days: [], last: null, words: 0 } } : { ok: true } }); }
    let f = R + u.pathname.slice(1); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: /js$/.test(f) ? 'text/javascript' : /css$/.test(f) ? 'text/css' : /webp$/.test(f) ? 'image/webp' : 'text/html' });
  });
  await pg.addInitScript(() => { try { for (const k of ['kz_sk', 'ip_look', 'look_sk', 'kakunin_sk']) localStorage.setItem(k, 'x'.repeat(30)); } catch (e) {} });
  const open = async u => { await pg.goto('https://thinking-online.com/app/ippan/?look=' + K); await pg.waitForSelector('.rm-map'); await pg.click(`.rm-map[data-u="${u}"]`); };
  const look = async n => {
    if (SH) await pg.screenshot({ path: `${SH}/${W}-${n}.png` });
    const st = await pg.addStyleTag({ content: '.rm-foot,.rm-ptop,.mo-top{position:static!important}.yn-b{max-height:none!important}' }), H = await pg.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < H; y += 300) { await pg.evaluate(y => scrollTo(0, y), y); for (const x of await pg.evaluate(LOOKS, 'body')) if (!/重なっている.*(mark|ke-h)/.test(x)) ok(0, `${n}：${x}`); }
    if (SH) await pg.screenshot({ path: `${SH}/${W}-${n}-all.png`, fullPage: true });
    ok(!(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${n}：横はみ出し`); await st.evaluate(e => e.remove());
  };
  const rate = async g => { ok(await pg.isDisabled('[data-dec]'), '全部選ぶ前に決められる'); for (let i = 0; i < g.length; i++) await pg.click(`[data-g="${i}:${g[i]}"]`); };
  const fail = async e => { if (SH) await pg.screenshot({ path: `${SH}/${W}-とまった所.png` }); throw e; };
  try {
  await open(0); await pg.click('.rm-cta [data-go]'); await pg.waitForSelector('#ynJ');
  ok(await pg.isDisabled('[data-q]'), '空のまま進める'); await pg.fill('#ynJ', 'あ'.repeat(52)); ok(/52字 \/ 50字/.test(await pg.innerText('#ynJc')) && await pg.$('#ynJc.yj-ov'), '字数の数え方'); await look('書く');
  await pg.click('[data-chk]'); await pg.waitForSelector('.yj-g'); ok(/こえています/.test(await pg.innerText('.yj-w')), '字数超過の知らせ'); ok(!(await pg.$('[data-g="2:1"]')), '△なしのポイントに△'); await look('採点');
  await rate([2, 1, 0]); ok(/12点で決める/.test((await pg.innerText('[data-dec]')).replace(/\s/g, '')), '点の合計'); await look('選んだ'); await pg.click('[data-dec]');
  ok(/12 \/ 24点/.test(await pg.innerText('.yn-bar')), '結果の点'); ok(/あと3点/.test(await pg.innerText('.yn-m')), '合格ラインまで'); await look('結果'); await pg.click('[data-nx]');
  await pg.click('[data-paper]'); ok(!(await pg.$('#ynJ')), '紙の時に入力欄'); await look('紙'); await pg.click('[data-paper]'); await pg.fill('#ynJ', "I think samples don't fail because they are so clear."); ok(/10語/.test(await pg.innerText('#ynJc')), '語数'); await look('英作文'); await pg.click('[data-chk]'); await rate([2, 2]); await pg.click('[data-dec]'); ok(await pg.$('.yn-m.o'), '満点で○'); await pg.click('[data-nx]');
  await pg.click('[data-k="1"]'); await pg.click('[data-q]'); await pg.fill('#ynW', 'Sample'); await pg.click('[data-q]'); await pg.click('[data-paper]'); await pg.click('[data-chk]'); await pg.waitForSelector('.yj-g');
  await pg.click('#ynNav [data-n="0"]'); await pg.click('[data-ret]'); await rate([2, 2, 2]); await pg.click('[data-dec]'); ok(/3問中 3問/.test(await pg.innerText('.yn-bar')), 'まとめの数 ' + await pg.innerText('.yn-bar')); await look('本番の形'); await pg.click('[data-nx]');
  await pg.waitForTimeout(300);
  // 模試（点で数える）
  await open(1); await pg.waitForSelector('.mo-card'); await look('模試'); await pg.click('[data-new]');
  for (const z of [0, 1]) { await pg.click(`.mo-tabs [data-z="${z}"]`); await pg.click('#ynNav [data-n="0"]'); await pg.click('#ynB [data-k="1"]'); await pg.click('#ynNav [data-n="1"]'); await pg.fill('#ynW', z ? 'wrong' : 'sample'); if (!z) { await pg.click('#ynNav [data-n="2"]'); await pg.fill('#ynJ', '見本の答え'); ok(!(await pg.$('.yj-v')), '解いている間に模範解答'); } }
  await pg.click('[data-fin]'); await pg.waitForSelector('.mo-rest'); ok(/1\s*欄/.test(await pg.innerText('.mo-rest')), '残りの数'); await pg.click('[data-end]'); await pg.waitForSelector('.mo-res');
  ok((await pg.innerText('.mo-res .n b')) === '10' && /記述 1問/.test(await pg.innerText('#s-room')), '採点前の点'); await look('模試の結果'); await pg.click('.rm-cta [data-r="0"]'); await rate([2, 2, 1].map((x, i) => i === 2 ? 2 : x)); await pg.click('[data-dec]'); await look('模試の解説'); await pg.click('[data-quit]');
  ok((await pg.innerText('.mo-res .n b')) === '34' && !/自分で採点する/.test(await pg.innerText('#s-room')), '採点後の点 ' + await pg.innerText('.mo-res .n b')); await look('模試の採点後'); await open(1); await pg.waitForSelector('.mo-card'); ok(/34/.test(await pg.innerText('.mo-hs')), '記録に残る');
  } catch (e) { await fail(e); }
}
await Promise.all((process.env.W ? [+process.env.W] : [390, 320, 1280]).map(w => run(w).catch(e => bad.push(w + ' ' + e.message.split('\n').slice(0, 9).join(' '))))); await b.close();
console.log(bad.length ? '直す所 ' + bad.length + '\n' + [...new Set(bad)].join('\n') : 'OK 自己採点：打つ・紙・字数・採点・模試の点（3つの幅）'); process.exitCode = bad.length ? 1 : 0;
