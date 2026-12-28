#!/usr/bin/env node
/*
 * スタッフ用の確認ページ（app/ui/kakunin.html・中身は app/ui/kakunin-data.js）が、使いやすい形のまま最新に保たれているか。
 *   node scripts/check-kakunin.js   （check-ui.js の最後にも動く）
 * 止める：量の決まり（見てほしい所5つ・代表3つ・分野5つ）／同じリンクが2回／足した見本（PV === '◯◯'）がページに無い／
 *         開かないリンク・エラーの出るリンク／ページの見た目（LOOKS）と動き（見た印・さがす）
 * 知らせるだけ：家勉部の画面が、確認ページの最後の「見てほしい所」より後に変わっている（見てほしい変更なら NEWS に足す）
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), HOST = 'https://main--thinking-hp.netlify.app';
const src = fs.readFileSync(path.join(__dirname, 'check-app.js'), 'utf8');
const LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 'const LOOKS = '.length, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');
const TYPE = { '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4' };

(async () => {
  const bad = [], note = [];
  require(path.join(ROOT, 'app/ui/kakunin-data.js'));
  const D = globalThis.KAKUNIN, ids = D.AREAS.map(a => a.id), all = [];
  const day = Date.parse(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10));
  if (D.AREAS.length > 5) bad.push('分野が ' + D.AREAS.length + 'こ（5つまで。今ある分野に入れる）');
  for (const a of D.AREAS) {
    if (!a.main.length || a.main.length > 3) bad.push(a.name + '：代表の画面が ' + a.main.length + 'こ（1〜3つ。ほかは more へ）');
    for (const l of [...a.main, ...a.more]) { if (all.some(x => x[2] === l[2])) bad.push(a.name + '：同じリンクが2回ある（' + l[0] + '）'); all.push(l); }
  }
  for (const n of D.NEWS) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.d) || Date.parse(n.d) > day) bad.push('見てほしい所の日付がおかしい：' + n.d + ' ' + n.t);
    if (!ids.includes(n.a)) bad.push('見てほしい所の分野が無い：' + n.t);
    if (!n.c) bad.push('見てほしい所に「どこを見るか」が無い：' + n.t);
  }
  const live = D.NEWS.filter(n => (day - Date.parse(n.d)) / 86400e3 < 3);
  if (live.length > 5) bad.push('見てほしい所が ' + live.length + 'こ（5つまで。まとめるか、古い行を消す）');

  // 足した見本が、ページに載っているか
  const code = fs.readdirSync(path.join(ROOT, 'app/ippan')).filter(f => /\.(js|html)$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, 'app/ippan', f), 'utf8')).join('\n');
  const listed = new Set(all.map(l => (/[?&]pv=(\w+)/.exec(l[2]) || [])[1]).filter(Boolean));
  // look は見本ではなく、スタッフ用リンクから開く本物（REAL）
  for (const pv of new Set([...code.matchAll(/\bPV === '(\w+)'/g)].map(m => m[1]))) if (!listed.has(pv) && pv !== 'look' && pv !== 'try' && pv !== 'naoshis' && pv !== 'iraiks' && pv !== 'unis') bad.push('見本 ?pv=' + pv + ' が確認ページに無い（kakunin-data.js の more に足す）');

  try {   // 画面のほうが新しい時は知らせる
    const c = execSync('git log -1 --format=%cI -- app/ippan', { cwd: ROOT }).toString().trim(), cd = new Date(Date.parse(c) + 9 * 3600e3).toISOString().slice(0, 10);
    const nd = D.NEWS.map(n => n.d).sort().pop() || '';
    if (cd > nd) note.push('家勉部の画面は ' + cd + ' に変わっているが、見てほしい所の最後は ' + (nd || 'なし') + '。スタッフに見てほしい変更なら NEWS に足す');
  } catch (e) { /* git が無い所では見ない */ }

  const b = await chromium.launch();
  const open = async (width, theme) => {
    const cx = await b.newContext({ viewport: { width, height: 900 } }), p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await cx.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.origin !== HOST) return r.abort();
      let f = ROOT + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || 'text/html' });
    });
    await cx.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
    return { cx, p, errs };
  };
  for (const width of [390, 320]) for (const theme of ['light', 'dark']) {
    const { cx, p, errs } = await open(width, theme), tag = '確認ページ ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
    const look = async n => {
      for (const m of await p.evaluate(LOOKS, '#kkPage')) bad.push(tag + n + '：' + m);
      const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) bad.push(tag + n + '：横に ' + x + 'px はみ出している');
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'kakunin-' + n + '-' + width + '-' + theme + '.png'), fullPage: true });
    };
    await p.goto(HOST + '/app/ui/kakunin.html'); await p.waitForTimeout(150); await look('最初');
    if (await p.$('#kkRealBox')) bad.push('スタッフ用リンクを開いていないのに、本物の講座が並んでいる');
    const q = await p.context().newPage(); await q.goto(HOST + '/app/ui/kakunin.html#k=' + 'x'.repeat(32)); await q.waitForTimeout(200);   // スタッフ用リンク（見本の合いことば）
    if (await q.evaluate(() => location.hash) || (await q.$$('#kkRealBox .kk-row')).length !== D.REAL.length) bad.push('スタッフ用リンクを開いても、本物の講座が並ばない・合いことばがアドレスに残る');
    for (const m of await q.evaluate(LOOKS, '#kkPage')) bad.push('スタッフ用リンク：' + m);
    await q.evaluate(() => localStorage.setItem('kk_staff', '')); await q.close();
    if (live.length) {
      const [pop] = await Promise.all([cx.waitForEvent('page'), p.click('#kkNews .kk-new')]); await pop.close(); await p.waitForTimeout(80);
      if (!(await p.$('#kkNews .kk-new.seen'))) bad.push(tag + '開いても「見ました」の印が付かない');
      await look('見たあと');
    }
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await p.waitForTimeout(250); await look('全部開く');
    await p.fill('#kkQ', '解約'); await p.waitForTimeout(60);
    if (!(await p.$('#kkHits .kk-row')) || await p.isVisible('#kkAreas')) bad.push(tag + 'さがしても結果が出ない');
    await look('さがす');
    for (const e of errs) bad.push(tag + 'エラー ' + e);
    await cx.close();
  }
  // 全部のリンクが、本当に開くか
  const q = [...new Set([...all.map(l => l[2]), ...D.NEWS.map(n => n.u)])];
  await Promise.all([1, 2, 3, 4].map(async () => {   // 4枚ずつ同時に開く
    const { cx, p, errs } = await open(390, 'light');
    for (let u; (u = q.shift());) {
      errs.length = 0; await p.goto('about:blank');
      const r = await p.goto(HOST + u, { waitUntil: 'load' }).catch(() => null); await p.waitForTimeout(250);
      if (!r || r.status() !== 200) { bad.push('開かないリンク：' + u); continue; }
      if (errs.length) bad.push('エラーの出るリンク：' + u + '（' + errs[0] + '）');
      if ((await p.evaluate(() => document.body.innerText.trim().length)) < 20) bad.push('中身が出ないリンク：' + u);
    }
    await cx.close();
  }));
  await b.close();
  note.forEach(x => console.log('知らせ：' + x));
  if (bad.length) { console.log('スタッフ用の確認ページ：直す所があります'); bad.forEach(x => console.log(' - ' + x)); process.exit(1); }
  console.log('スタッフ用の確認ページ：OK（リンク ' + all.length + 'こ・見てほしい所 ' + live.length + 'こ）');
})();
