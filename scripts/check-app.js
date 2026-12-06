#!/usr/bin/env node
/*
 * 本番のポータル（app/）に、見本の名前や数字が出ていないかを確かめる。
 *   node scripts/build-app.js && node scripts/check-app.js
 * 本物の記録がまだ何もない生徒としてログインし、5つのタブを全部開いて、画面に見えている文字を調べる。
 * 見本だけの言葉が1つでも見えたら、場所を出して失敗する（commit の前に流す）。
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// 見本にしかない言葉（本物の生徒の画面には出てはいけない）
const DEMO = ['80%はもうクリア', '朝に1個終わらせた日', '古文の達成率', '名詞の穴', '今月4回質問している', '日曜の小テスト、英文法', 'ゆうき', 'しんかい', 'みお', 'そうた', 'Haru', 'くじら', 'しろくま', 'ちくわ', '既存06', '146人中', '上位21%', '前回から ↑9',
  '連続クリア週', '4週全部クリア', '保護者への連絡', '減らない記録', 'できるようになったこと', '第3回 実力テスト', '補講の案内', 'いま' + '12人'];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-07T08:30:00+09:00'));
  await p.route('https://thinking-online.com/**', r => {
    const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
  });
  await p.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,getIDToken:()=>"x",login(){},logout(){}}' }));
  await p.route('**/.netlify/functions/auth-line', r => r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.parse('2026-12-07T10:00:00+09:00'), profile: { pid: '00000000-0000-0000-0000-0000000000f1', role: 'student', name: '見本 太郎', code: 'T0001', grade: '高3' } } }));
  await p.route('**/.netlify/functions/portal-api', r => r.fulfill({ json: {} }));
  globalThis.AIREQ=[];await p.route(/\/\.netlify\/functions\/ai(\?.*)?$/, r => { if (r.request().method() === 'GET') return r.fulfill({ json: { status: 'done', http: 200, result: { json: { ok: 1 } } } }); const b=JSON.parse(r.request().postData()); AIREQ.push(b); return b.async ? r.fulfill({ status: 202, json: { job: b.job } }) : b.kind==='json' ? r.fulfill({ json: { json: { ok: 1 } } }) : r.fulfill({ contentType: 'text/plain', body: 'おはよ！\n\n今日もいこう' }); });
  await p.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => r.fulfill({ json: r.request().url().includes('/people?') ? [{ name: '見本 太郎' }] : r.request().url().includes('/buddy_lines?') ? [{ lines: Object.fromEntries(['morning', 'day', 'evening', 'night', 'room', 'done'].map(k => [k, ['夜の分析のひとこと（' + k + '）']])) }] : r.request().url().includes('/chat_messages?') ? [{ role: 'sink', content: 'きのうは古文単語までいけたね\n\n今日もその調子で', created_at: '2026-12-06T12:01:00Z' }, { role: 'student', content: '古文単語おわった', created_at: '2026-12-06T12:00:00Z' }] : [] }));
  await p.route(/fonts\.(googleapis|gstatic)|cloudfront|utagesystem|cdnjs/, r => r.abort());
  await p.goto('https://thinking-online.com/app/');
  await p.waitForSelector('#tpStage:not([hidden])'); await p.waitForTimeout(500);

  const bad = [];
  for (const tab of ['home', 'todo', 'ask', 'room', 'test']) {
    const t = await p.$('#tabbar [data-go="' + tab + '"]'); if (t) { await t.click(); await p.waitForTimeout(300); }
    const text = await p.evaluate(() => document.querySelector('.page.on').innerText);
    for (const w of DEMO) if (text.includes(w)) bad.push(tab + '：「' + w + '」');
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(tab + '：横にはみ出している');
  }
  // シンクのひとこと（毎晩作っておいたもの）がホームの吹き出しに出るか
  await p.click('#tabbar [data-go="home"]'); await p.waitForTimeout(200);
  const said = await p.evaluate(() => document.querySelector('#sBubTx').innerText);
  if (!said.includes('夜の分析のひとこと')) bad.push('シンク：毎晩のひとことが出ていない「' + said + '」');
  if (await p.$('.sbub-talk')) bad.push('シンク：「話しかける」が残っている');
  // 吹き出しを押すと次のひとことへ。吹き出しそのものが動き続けたり、裏返ったりしない
  await p.evaluate(() => document.querySelector('#sBubTx').click()); await p.waitForTimeout(700);
  const bubAnim = await p.evaluate(() => { const e = document.querySelector('.sbub-in'), c = getComputedStyle(e); return c.animationName + ' ' + c.transform; });
  if (bubAnim !== 'none none') bad.push('シンク：吹き出しを押すとおかしな動き（' + bubAnim + '）');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  // 聞く：写真の問題を AI に送れるか
  await p.click('#sheet .x, #sheetX').catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(400);
  await p.evaluate(() => { const sh = document.querySelector('#sheet'); if (sh && !sh.hidden && typeof closeChat === 'function') closeChat(); });
  await p.click('#tabbar [data-go="ask"]'); await p.waitForTimeout(300);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  await p.setInputFiles('#askLib', { name: 'q.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(500);
  await p.click('#askGo'); await p.waitForTimeout(2500);
  const ak = AIREQ.filter(x => x.kind === 'json' && x.images && x.images.length);
  if (!ak.length) bad.push('聞く：写真が AI に届いていない ' + JSON.stringify(AIREQ.map(x => [x.kind, (x.images || []).length])));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace('.png', '-ask.png') });
  await b.close();
  if (errs.length) bad.push('エラー：' + errs.join(' / '));
  if (bad.length) { console.error('本番に見本が出ています\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('本番のポータル：見本の名前・数字は出ていません（5つのタブ）／シンクは AI の口につながっています');
})();
