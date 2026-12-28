#!/usr/bin/env node
// パンフレットのHTMLを、印刷サイズのPDFにする（A4＋塗り足し3mm＝216×303mm）。PDFは公開リポジトリに入れない。
// 使い方：node scripts/panfu-pdf.js hyoshi-ura-aka <出す場所.pdf>
const path = require('path'), { chromium } = require('playwright');
(async () => {
  const [, , n, out] = process.argv, b = await chromium.launch(), p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, '..', 'preview/frgm5syfp9/_src/panfu-2027', n + '.html'));
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.pdf({ path: out, width: '216mm', height: '303mm', printBackground: true, preferCSSPageSize: true });
  await b.close(); console.log(out);
})();
