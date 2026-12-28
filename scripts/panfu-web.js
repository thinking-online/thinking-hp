#!/usr/bin/env node
// 紹介パンフレット（/pamphlet/）の絵を作り直す：panfu-2027 の HTML → PDF → 1ページずつの webp と、リンクの場所（pages.js）。
// 使い方：node scripts/panfu-web.js <作業用のフォルダ>   （先に apt-get install -y fonts-noto-cjk fonts-noto-cjk-extra poppler-utils imagemagick）
// リンク：QR の svg（data-u があるもの）と data-go のある箱の場所を測って、めくる画面の上に押せる所として重ねる
const path = require('path'), fs = require('fs'), os = require('os'), { execFile } = require('child_process'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'preview/frgm5syfp9/_src/panfu-2027'), OUT = path.join(ROOT, 'pamphlet/p'), TMP = process.argv[2];
if (!TMP) { console.log('作業用のフォルダを書いてください'); process.exit(1); }
const run = (c, a) => new Promise((ok, ng) => execFile(c, a, e => e ? ng(e) : ok()));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), links = {};
  await Promise.all(['hyoshi-ura-shiro', 'naka'].map(async n => {
    const p = await b.newPage(); await p.goto('file://' + path.join(SRC, n + '.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
    if (n === 'naka') (await p.evaluate(() => [...document.querySelectorAll('.p')].map(s => { const o = s.getBoundingClientRect(), k = o.width / 216, h = 297 * k, r = { left: o.left + 3 * k, top: o.top + 3 * k, width: 210 * k };
      return [...s.querySelectorAll('[data-u]')].map(e => { const q = e.getBoundingClientRect(), f = v => +v.toFixed(2); return [e.dataset.u, f((q.left - r.left) / r.width * 100), f((q.top - r.top) / h * 100), f(q.width / r.width * 100), f(q.height / h * 100)]; }); }))).forEach((l, i) => { if (l.length) links[i + 2] = l; });
    await p.pdf({ path: path.join(TMP, 'w-' + n + '.pdf'), width: '216mm', height: '303mm', printBackground: true, preferCSSPageSize: true });
  }));
  await b.close();
  // 203.2dpi＝8px/mm。塗り足しの3mm（24px）を落とすと 1680×2376
  const one = async (pdf, k, no) => { const f = path.join(TMP, 'w' + no); await run('pdftoppm', ['-r', '203.2', '-f', k, '-l', k, '-singlefile', '-png', path.join(TMP, 'w-' + pdf + '.pdf'), f]);
    await run('convert', [f + '.png', '-crop', '1680x2376+24+24', '+repage', '-quality', '84', path.join(OUT, String(no).padStart(2, '0') + '.webp')]); if (no === 1) await run('convert', [f + '.png', '-crop', '1680x2376+24+24', '+repage', '-resize', 'x630', '-background', '#e9e6e3', '-gravity', 'center', '-extent', '1200x630', '-quality', '88', path.join(OUT, '../og.jpg')]); fs.unlinkSync(f + '.png'); };
  const q = [['hyoshi-ura-shiro', '1', 1], ['hyoshi-ura-shiro', '2', 44]]; for (let i = 1; i <= 42; i++) q.push(['naka', String(i), i + 1]);
  await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, async () => { while (q.length) await one(...q.shift()); }));
  const h = require('crypto').createHash('md5'); for (let i = 1; i <= 44; i++) h.update(fs.readFileSync(path.join(OUT, String(i).padStart(2, '0') + '.webp')));
  fs.writeFileSync(path.join(OUT, '../pages.js'), '/* scripts/panfu-web.js が書き出す。手で直さない */\nwindow.PANFU=' + JSON.stringify({ n: 44, v: h.digest('hex').slice(0, 8), links }) + ';\n');
  console.log(Object.values(links).flat().length + 'か所のリンク・' + fs.readdirSync(OUT).length + 'ページ');
})();
