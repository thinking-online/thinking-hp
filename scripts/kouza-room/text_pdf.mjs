/* 文字の問題（社会）の印刷用プリント：単元ごとに 問題 q.pdf と 解答・解説 a.pdf。2026/12/22
   使い方：node text_pdf.mjs 出す所/nihonshi 講座の名前   （index.json・番号/unit.json → 番号/q.pdf・a.pdf）★ できた物は有料の中身。リポジトリには入れない */
import fs from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), [d, name] = process.argv.slice(2);
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/&lt;br>/g, '<br>'), N = '①②③④';
const RULE = '購入した方だけが使えるプリントです。複製・配布・転載は禁止です。';
const CSS = '<meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&display=block"><style>body{font:12px/1.8 "Noto Sans JP",sans-serif;margin:0;color:#111a2b}header{display:flex;align-items:baseline;justify-content:space-between;border-bottom:2px solid #1a2a44;padding-bottom:6px;margin-bottom:12px}h1{font-size:18px;margin:0}header span{font-size:11px;color:#4c596b}section{display:grid;grid-template-columns:30px 1fr;gap:0 8px;padding:9px 0;border-bottom:1px solid #d5dbe3;break-inside:avoid}section>b{font-size:15px;line-height:1.5}p{margin:0}.s{font-size:13px}ol{margin:4px 0 0;padding:0;list-style:none}.w{display:inline-block;width:56px;height:24px;border:1px solid #6b7688;vertical-align:-7px;margin-left:6px}.r{text-align:right;margin-top:2px;font-size:11px}del{color:#c43a2b}ins{color:#1d6b2f;font-weight:700;text-decoration:none;margin-left:3px}.a{font-weight:700;color:#c43a2b}.p{margin-top:4px;padding:3px 9px;background:#f1eee6;font-weight:700;font-size:11px}</style>';
const ix = JSON.parse(fs.readFileSync(d + '/index.json')), b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}), cx = await b.newContext({ ignoreHTTPSErrors: true });
const J = ix.units.flatMap((u, i) => ['q', 'a'].map(k => [u, i, k]));
await Promise.all([0, 1, 2, 3].map(async w => { const p = await cx.newPage();
  for (const [u, i, k] of J.filter((_, z) => z % 4 === w)) {
    const Q = JSON.parse(fs.readFileSync(`${d}/${i}/unit.json`));
    await p.setContent(CSS + `<header><h1>${e(u.t)}</h1><span>${e(name)}・${e(u.part)}　${k === 'q' ? '問題' : '解答・解説'}　全${Q.length}問</span></header>` + Q.map((q, n) => {
      const s = e(q.s).replace(/\{([^{}→]+)→([^{}→]+)\}/g, (_, a, c) => k === 'q' ? a : `<del>${a}</del><ins>${c}</ins>`), cs = q.cs ? '<ol>' + q.cs.map((c, z) => `<li>${N[z]} ${e(c)}</li>`).join('') + '</ol>' : '';
      return `<section><b>${n + 1}</b><div><p class="s">${s}</p>${cs}` + (k === 'q' ? `<p class="r">${q.cs ? '番号' : '○か×か'}<span class="w"></span></p>` : `<p><span class="a">答え ${q.cs ? N[q.b[0].v - 1] : q.b[0].v === '1' ? '○' : '×'}</span>　${e(q.e)}</p><p class="p">${e(q.p)}</p>`) + '</div></section>'; }).join(''));
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: `${d}/${i}/${k}.pdf`, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', margin: { top: '12mm', bottom: '18mm', left: '12mm', right: '12mm' }, footerTemplate: `<div style="width:100%;padding:0 12mm;font:8px sans-serif;color:#4c596b;display:flex;justify-content:space-between"><span><b style="font-size:9px;color:#1a2a44">THINKING</b>｜${e(u.t)}<br>${RULE}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
  } })); await b.close(); console.log(J.length, '個のPDF');
