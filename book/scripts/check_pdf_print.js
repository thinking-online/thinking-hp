// 内容確認用のHTML（scripts/build_check_pdf.py で作ったもの）を、PDFにする。
//   使い方：NODE_PATH=$(npm root -g) node scripts/check_pdf_print.js <HTML> <PDF>
//   紙の大きさは、HTMLの中の @page（スマホで読みやすい縦長）。下に、ページの番号を出す。しおり（見出しへ飛ぶ一覧）もつける
const { chromium } = require('playwright');
(async () => {
  const [src, dst] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + src, { waitUntil: 'load', timeout: 300000 });
  await p.waitForTimeout(1500);
  await p.pdf({
    path: dst, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font-size:7pt;color:#8a93a3;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await b.close();
})();
