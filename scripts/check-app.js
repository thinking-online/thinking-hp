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
const DEMO = ['ゆうき', 'しんかい', 'みお', 'そうた', 'Haru', 'くじら', 'しろくま', 'ちくわ', '既存06', '146人中', '上位21%', '前回から ↑9',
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
  await p.route('https://kfjewvmwflpusoofigsj.supabase.co/**', r => r.fulfill({ json: r.request().url().includes('/people?') ? [{ name: '見本 太郎' }] : [] }));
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
  await b.close();
  if (errs.length) bad.push('エラー：' + errs.join(' / '));
  if (bad.length) { console.error('本番に見本が出ています\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('本番のポータル：見本の名前・数字は出ていません（5つのタブ）');
})();
