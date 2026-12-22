/* 買った生徒の動きを、始めから終わりまで通す確かめ。2026/12/22
   使い方：node check_tosu.mjs 出す所/部屋   （全部の単元。U=0,2 でしぼる）
   「はじめる」→ ヒントを全部開く → 解く（3問に1問まちがえる・1問は「わからない」）→ 解説 → 次へ → 結果 → ×だけやり直し → 全部できる。どこかで押せない・数が合わない・エラーなら止まる */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../..'), dir = process.argv[2], HOST = 'https://tosu.test';
const read = f => JSON.parse(fs.readFileSync(f)), ix = read(dir + '/index.json'), bad = [], b = await chromium.launch();
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const units = process.env.U ? process.env.U.split(',').map(Number) : ix.units.map((_, i) => i);

function answer(r) {
  const x = new URL(r.request().url()); if (x.origin !== HOST) return r.abort();
  if (x.pathname.includes('/.netlify/')) {
    const q = JSON.parse(r.request().postData() || '{}');
    if (q.op === 'room') return r.fulfill({ json: { room: { id: 'sugaku-orig', units: ix.units, my: {}, days: [], last: null, words: 0 } } });
    if (q.op === 'room_unit') return r.fulfill({ json: { unit: { ...ix.units[q.u], my: {}, items: read(`${dir}/${q.u}/unit.json`) } } });
    return r.fulfill({ json: {} });
  }
  let f = ROOT + decodeURIComponent(x.pathname); if (f.endsWith('/')) f += 'index.html';
  return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 404, body: '' });
}
const where = () => {   // いま入れる所の番号
  const a = document.querySelector('#kmA .at'), x = a && (a.closest('[data-box]') || a.querySelector('[data-box]')), f = document.activeElement, c = f && f.closest('[data-c]');
  return x ? +x.dataset.box : c ? +c.dataset.c : -1;
};
async function unit(u) {
  const items = read(`${dir}/${u}/unit.json`), T = ix.units[u].t, cx = await b.newContext({ viewport: { width: 375, height: 740 }, reducedMotion: 'reduce', hasTouch: true }), p = await cx.newPage(); let at = '始まり';
  p.setDefaultTimeout(8000); p.on('pageerror', e => bad.push(T + ' エラー ' + e.message)); await cx.route('**/*', answer);
  const solve = async (q, how) => {
    const it = items[q - 1]; at = '問' + q; await p.waitForSelector('#kmA .km-row');
    const no = +(await p.textContent('.rm-qh h1 .t-num')); if (no !== q) throw Error(`問${q} のはずが 問${no}`);
    while (await p.$('#kmHb:not([disabled])')) await p.tap('#kmHb');
    if ((await p.$$('.km-hc')).length !== it.m.h.length) bad.push(`${T} 問${q} ヒントの数`);
    if (how === 'gave') { await p.tap('[data-see]'); await p.waitForSelector('.km-ans'); return; }
    for (let g = 0; (await p.textContent('[data-go]')) !== '答え合わせ'; g++) {   // 下の大きいボタンだけで進む
      if (g > it.b.length + 2) throw Error('「答え合わせ」まで進めない');
      await p.tap('[data-go]'); const k = await p.evaluate(where); if (k < 0) throw Error('次に入れる所がわからない');
      const B = it.b[k], wr = how === 'ng' && k === it.b.length - 1; let v = B.v;
      if (wr) v = B.c ? String(+B.v % B.c + 1) : B.o ? (B.v === '<' ? '>' : '<') : B.v === '8' ? '9' : '8';
      if (B.c) await p.tap(`[data-c="${k}"][data-v="${v}"]`); else for (const c of B.o ? [v] : v) await p.tap(`#kmPad [data-k="${c}"]`);
    }
    await p.tap('[data-go]'); await p.waitForSelector('.rm-judge'); if (!!(await p.$('.rm-judge.o')) !== (how === 'ok')) bad.push(`${T} 問${q} 丸つけ`);
    for (const x of await p.$$('.km-st .nx, .km-mv [data-d="1"]')) while (await x.isEnabled()) await x.tap();
  };
  try {
    await p.goto(HOST + '/app/ippan/?look=sugaku-orig', { waitUntil: 'domcontentloaded' }); await p.tap(`[data-u="${u}"]`); await p.waitForSelector('.rm-nums'); await p.tap('[data-go]'); const ng = [];
    for (let q = 1; q <= items.length; q++) {
      const how = q === 2 ? 'gave' : q % 3 === 0 ? 'ng' : 'ok'; if (how !== 'ok') ng.push(q); await solve(q, how);
      if ((await p.textContent('[data-nx]')) !== (q < items.length ? '次の問題へ' : '結果を見る')) bad.push(`${T} 問${q} の後のボタン`);
      await p.tap('[data-nx]');
    }
    at = '結果'; await p.waitForSelector('[data-redo]'); await p.tap('[data-redo]');
    for (const q of ng) { await solve(q, 'ok'); at = 'やり直しの後'; await p.tap('[data-nx]'); }
    at = '最後'; await p.waitForSelector('[data-unit], [data-nu]'); if (await p.$('[data-redo]')) bad.push(T + ' 全部直したのに、やり直しが残る');
    console.log('OK', T, items.length + '問・やり直し' + ng.length + '問');
  } catch (e) { bad.push(`${T} ${at} で止まった：${e.message.slice(0, 200)}`); }
  await cx.close();
}
const jobs = [...units]; await Promise.all([0, 1].map(async () => { while (jobs.length) await unit(jobs.shift()); }));
await b.close(); if (bad.length) { bad.forEach(x => console.log(' - ' + x)); process.exit(1); } console.log('最後まで通った：全部 OK');
