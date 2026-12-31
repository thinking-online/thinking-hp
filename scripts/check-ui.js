#!/usr/bin/env node
/*
 * 見た目の正（app/ui/thinking-ui.css と見本帳 /app/ui/）が崩れていないかを確かめる。
 *
 *   node scripts/check-ui.js                 見本帳を 390px・320px、昼・夜で開いて LOOKS で調べる
 *   node scripts/check-ui.js app/ippan/x.html …  そのファイルに色を直接書いていないかも調べる
 *
 * 1. 見本帳の見た目：check-app.js の LOOKS（文字の重なり・はみ出し・真ん中・色の差 3 以上・ずっと動く物）をそのまま使う。
 *    下から出る画面を開いた状態も調べる。
 * 2. 色の直書き：thinking-ui.css を使う画面（下の SCREENS と、引数で渡したファイル）の <style> と style="" に
 *    #色 や rgb() を書いていたら止める。色は var(--名前) で書く（docs/DESIGN.md）。
 *    影や暗い幕に使う rgba(…, 0.x) の半透明だけは許す。
 *
 * 新しい画面を thinking-ui.css で作ったら、SCREENS に足す（同じコミットで）。
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// thinking-ui.css で作っている画面（色の直書きを調べる）
const SCREENS = ['app/ui/index.html', 'app/tokkun/index.html', 'app/ui/ippan-mihon.html', 'app/ui/tsuzuke-mihon.html', 'app/ui/ippan-sekkei.html', 'app/ippan/index.html', 'app/ippan/print.html', 'app/ippan/camp-mission.css', 'app/ippan/camp-shell.css', 'app/ippan/juku.css', 'app/ippan/kouza-room.css', 'app/ippan/kouza-math.css', 'app/ippan/kouza-eigo.css', 'app/ippan/kouza-moshi.css', 'app/ippan/gakubu.css', 'app/ippan/gakubu-tan.css', 'app/ippan/kouza-naoshi.css', 'app/ippan/camp/index.html', 'app/kyotsu/pay.html', 'app/ippan/kouza/index.html', 'app/ippan/kouza/tokushoho.html', 'app/ippan/kouza.css', 'app/ippan/kouza-lp.css', 'app/ippan/kouza/mekuri.css', 'app/ippan/kouza/pamphlet/pamphlet.css', 'app/ippan/tango.css', 'app/ui/kakunin.html', 'app/kakomon/index.html', 'app/kakomon/style.css', 'app/kakomon/karte.css'];

const src = fs.readFileSync(path.join(__dirname, 'check-app.js'), 'utf8');
const LOOKS = eval('(' + src.slice(src.indexOf('const LOOKS = ') + 'const LOOKS = '.length, src.indexOf('\n};\n', src.indexOf('const LOOKS = ')) + 2) + ')');

function hardColors(file) {
  const s = fs.readFileSync(path.join(ROOT, file), 'utf8'), out = [];
  const parts = [];
  if (file.endsWith('.css')) parts.push(s);
  else {
    for (const m of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) parts.push(m[1]);
    for (const m of s.matchAll(/\sstyle="([^"]*)"/g)) parts.push(m[1]);
  }
  for (const p of parts) {
    const css = p.replace(/\/\*[\s\S]*?\*\//g, '');
    if (/^app\/ippan\/(index\.html|[\w-]+\.css)$/.test(file)) for (const m of css.matchAll(/([^{}]*)\{[^{}]*?border-radius: *([\d.]+)px *[;}]/g)) if (+m[2] > 6 && !/w-phone|w-scr|w-isl|pl-rest i/.test(m[1])) out.push(file + '：角の丸みを直接書いている ' + m[2] + 'px（' + m[1].trim().slice(-30) + '）。--r-xl・lg・md・sm・xs にする');
    for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)) {
      const v = m[0];
      if (/^rgba\(/.test(v)) { const a = parseFloat(v.split(',')[3]); if (a < 1) continue; }   // 半透明の影・幕は許す
      out.push(file + '：色を直接書いている ' + v + '（var(--名前) にする）');
    }
  }
  return [...new Set(out)];
}

(async () => {
  const bad = [];
  const files = [...SCREENS, ...process.argv.slice(2)];
  for (const f of files) { if (!fs.existsSync(path.join(ROOT, f))) { bad.push(f + '：ファイルがありません'); continue; } bad.push(...hardColors(f)); }

  // スタッフ用の確認ページ（scripts/check-kakunin.js）も、いっしょに確かめる
  const kk = new Promise(ok => require('child_process').execFile('node', [path.join(__dirname, 'check-kakunin.js')], { maxBuffer: 1e7 }, (e, out) => ok({ ng: !!e, out: String(out || (e && e.message) || '') })));
  const b = await chromium.launch();
  const IP = await import(path.join(ROOT, 'netlify/functions/ippan.mjs'));   // はじめのアンケートの保存を本物の計算で確かめる
  const PLAN = await import(path.join(ROOT, 'netlify/lib/camp-plan.mjs'));   // 合宿の計画：画面が作った計画を、本物の受け口の確かめに通す
  for (const width of [390, 320]) for (const theme of ['light', 'dark']) {
    if (process.env.ONLY && process.env.ONLY !== width + '-' + theme) continue;   // 分けて同時に流す時：ONLY=390-light など4つ（何も付けなければ全部）
    const p = await b.newPage({ viewport: { width, height: 7000 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
    await p.goto('https://thinking-online.com/app/ui/');
    await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' });   // 昼→夜に色が変わる途中を測らない
    await p.waitForTimeout(250);
    const tag = '見本帳 ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
    // 横にはみ出して、画面ごと横に動いてしまわないか
    const sx = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (sx > 0) bad.push(tag + '画面が横に ' + sx + 'px はみ出している');
    for (const m of await p.evaluate(LOOKS, '.t-wrap')) bad.push(tag + m);
    if (process.env.SHOTS) { await p.screenshot({ path: path.join(process.env.SHOTS, 'ui-' + width + '-' + theme + '.png'), fullPage: true }); }
    await p.click('#openSheet'); await p.waitForTimeout(400);
    for (const m of await p.evaluate(LOOKS, '#sheetEl')) bad.push(tag + '下から出る画面：' + m);
    await p.click('#closeSheet'); await p.waitForTimeout(350);
    await p.click('#openToast'); await p.waitForTimeout(300);
    for (const m of await p.evaluate(LOOKS, '#toastEl')) bad.push(tag + 'お知らせ：' + m);
    for (const e of errs) bad.push(tag + 'エラー ' + e);
    await p.close();

    // 一般生ポータルの見本（入口・4つのタブ・イベントの切りかえ・下から出る画面）
    const q = await b.newPage({ viewport: { width, height: 7000 } });
    const qerrs = []; q.on('pageerror', e => qerrs.push(e.message));
    await q.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await q.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await q.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
    await q.goto('https://thinking-online.com/app/ui/ippan-mihon.html');
    await q.waitForTimeout(150);
    const qt = '一般生ポータル見本 ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
    for (const s of ['login', 'home', 'event', 'learn', 'me']) {
      await q.evaluate(n => window.mhGo(n), s); await q.waitForTimeout(80);
      const qx = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (qx > 0) bad.push(qt + s + '：画面が横に ' + qx + 'px はみ出している');
      for (const m of await q.evaluate(LOOKS, '#s-' + s)) bad.push(qt + s + '：' + m);
      if (s !== 'login') for (const m of await q.evaluate(LOOKS, '#tabbar')) bad.push(qt + s + '・下のタブ：' + m);
      if (process.env.SHOTS) await q.screenshot({ path: path.join(process.env.SHOTS, 'ippan-' + s + '-' + width + '-' + theme + '.png'), fullPage: true });
      if (s === 'event') for (const k of ['next', 'past']) {
        await q.click('#evTabs [data-ev="' + k + '"]'); await q.waitForTimeout(60);
        for (const m of await q.evaluate(LOOKS, '#s-event')) bad.push(qt + 'event・' + k + '：' + m);
      }
    }
    await q.evaluate(() => window.mhGo('home')); await q.click('#s-home [data-sheet]'); await q.waitForTimeout(400);
    for (const m of await q.evaluate(LOOKS, '#sheetEl')) bad.push(qt + '下から出る画面：' + m);
    if (process.env.SHOTS) await q.screenshot({ path: path.join(process.env.SHOTS, 'ippan-sheet-' + width + '-' + theme + '.png') });
    // 申し込む前の詳細 → 申し込んだ後（一覧の「申し込める」から開く）
    await q.click('#scrim'); await q.waitForTimeout(300);
    await q.evaluate(() => { window.mhGo('event'); window.mhApply(0); }); await q.waitForTimeout(400);
    for (const m of await q.evaluate(LOOKS, '#applyEl')) bad.push(qt + '申し込む画面：' + m);
    if (process.env.SHOTS) await q.screenshot({ path: path.join(process.env.SHOTS, 'ippan-apply-' + width + '-' + theme + '.png') });
    await q.click('#apGo'); await q.waitForTimeout(100);
    for (const m of await q.evaluate(LOOKS, '#applyEl')) bad.push(qt + '申し込んだ後：' + m);
    if (process.env.SHOTS) await q.screenshot({ path: path.join(process.env.SHOTS, 'ippan-applied-' + width + '-' + theme + '.png') });
    for (const e of qerrs) bad.push(qt + 'エラー ' + e);
    await q.close();

    // 続ける仕組みのイメージ（はじめの質問 → 確かめ → ホーム → 1日分の2問 → できた → ホーム）
    const z = await b.newPage({ viewport: { width, height: 7000 } });
    const zerrs = []; z.on('pageerror', e => zerrs.push(e.message));
    await z.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await z.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await z.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
    await z.goto('https://thinking-online.com/app/ui/tsuzuke-mihon.html');
    await z.waitForTimeout(150);
    const zt = '続けるイメージ ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
    const zlook = async (name, sel) => {
      const x = await z.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (x > 0) bad.push(zt + name + '：画面が横に ' + x + 'px はみ出している');
      for (const m of await z.evaluate(LOOKS, sel)) bad.push(zt + name + '：' + m);
      if (process.env.SHOTS) await z.screenshot({ path: path.join(process.env.SHOTS, 'tsuzuke-' + name + '-' + width + '-' + theme + '.png'), fullPage: true });
    };
    await z.click('#qOpts .mh-opt:nth-child(3)'); await zlook('q', '#s-q');
    await z.evaluate(() => window.tzAnswerAll()); await z.waitForTimeout(60); await zlook('qdone', '#s-qdone');
    await z.evaluate(() => window.tzGo('home')); await z.waitForTimeout(60); await zlook('home', '#s-home');
    await z.evaluate(() => window.tzGo('lesson')); await z.waitForTimeout(60); await zlook('lesson', '#s-lesson');
    await z.evaluate(() => window.tzAnswer(false)); await z.waitForTimeout(60); await zlook('lesson-ng', '#s-lesson');
    await z.click('#qzGo'); await z.evaluate(() => window.tzAnswer(true)); await z.waitForTimeout(60); await zlook('lesson-ok', '#s-lesson');
    await z.click('#qzGo'); await z.waitForTimeout(500); await zlook('done', '#s-done');
    await z.click('#doneHome'); await z.waitForTimeout(60); await zlook('home-after', '#s-home');
    for (const e of zerrs) bad.push(zt + 'エラー ' + e);
    await z.close();

    // 一般生ポータルの設計書（導線の図・画面の一覧。下まで）
    const d = await b.newPage({ viewport: { width, height: 7000 } });
    const derrs = []; d.on('pageerror', e => derrs.push(e.message));
    await d.route('https://thinking-online.com/**', r => {
      const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
    });
    await d.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await d.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
    await d.goto('https://thinking-online.com/app/ui/ippan-sekkei.html');
    await d.waitForTimeout(150);
    const dt = '一般生ポータル設計書 ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
    const dx = await d.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (dx > 0) bad.push(dt + '画面が横に ' + dx + 'px はみ出している');
    for (const m of await d.evaluate(LOOKS, '.t-wrap')) bad.push(dt + m);
    if (await d.evaluate(() => document.querySelectorAll('.mh-scr').length) < 20) bad.push(dt + '画面の一覧が出ていない');
    if (process.env.SHOTS) await d.screenshot({ path: path.join(process.env.SHOTS, 'sekkei-' + width + '-' + theme + '.png'), fullPage: true });
    for (const e of derrs) bad.push(dt + 'エラー ' + e);
    await d.close();

    // 一般生ポータル（本物 /app/ippan/）：入口 → LINE で入る → はじめの質問3つ → 確かめ → ホーム → 1つ直す。受け口と LINE はにせ物
    for (const outside of [false, true]) {
      const g = await b.newPage({ viewport: { width, height: 1400 } });
      const gerrs = [], greq = []; g.on('pageerror', e => gerrs.push(e.message));
      await g.route('https://thinking-online.com/**', r => {
        const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
        if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'text/html' });
      });
      await g.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
      // outside：LINE の外のブラウザでログイン前（入口を出す）。そうでなければ LINE の中（そのまま入る）
      await g.route('https://static.line-scdn.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.liff={_in:' + !outside + ',init:()=>Promise.resolve(),isInClient(){return this._in},isLoggedIn(){return this._in||sessionStorage.getItem("lg")==="1"},login(){sessionStorage.setItem("lg","1");location.reload();},getIDToken:()=>"x",getDecodedIDToken:()=>({exp:Date.now()/1000+3600}),getFriendship:()=>Promise.resolve({friendFlag:false}),logout(){}}' }));
      let row = {};
      let me = { nickname: '', lineName: 'とても長いLINEの名前のひと', picture: '', grade: '', target: '', onboarded: false, juku: false };
      await g.route('**/.netlify/functions/ippan', r => {
        const body = JSON.parse(r.request().postData() || '{}'); greq.push(body);
        if (body.op === 'login') return r.fulfill({ json: { status: 'ok', session: 'h.b.s', expiresAt: Date.now() + 3600e3, me } });
        if (body.op === 'profile') {   // 本物の受け口と同じ計算（profilePatch・meOf）で返す。学年は今の年度で出る
          const p = IP.profilePatch(body); row = Object.assign(row, p);
          me = Object.assign({}, me, IP.meOf(Object.assign({ line_name: me.lineName, nickname: me.nickname, target: me.target, grade: me.grade, onboarded_at: me.onboarded ? 'x' : null }, row)), { lineName: me.lineName });
          return r.fulfill({ json: { me } });
        }
        return r.fulfill({ json: { me } });
      });
      await g.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
      const gt = '一般生ポータル ' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + (outside ? '・LINEの外' : '・LINEの中') + '：';
      const glook = async (name, sel) => {
        await g.waitForTimeout(80);
        // ログインを押すとページを読み直す。混み合うと0.5秒ほどかかるので、出るまで長くて5秒待つ（出なければ下で止まる。2026/12/25）
        await g.waitForSelector(sel + '.on', { timeout: 5000 }).catch(() => {});
        // 横からすべりこむ動きの途中を測らない（終わりのある動きが済むまで、長くて2秒待つ）
        await g.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().endTime < 5000).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 2000))]).then(() => 0));
        const on = await g.evaluate(s => document.querySelector(s).classList.contains('on'), sel);
        if (!on) bad.push(gt + name + '：この画面が出ていない');
        const x = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (x > 0) bad.push(gt + name + '：画面が横に ' + x + 'px はみ出している');
        for (const m of await g.evaluate(LOOKS, sel)) bad.push(gt + name + '：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-real-' + name + (outside ? '-out' : '') + '-' + width + '-' + theme + '.png'), fullPage: true });
      };
      await g.goto('https://thinking-online.com/app/ippan/' + (outside ? '?ev=test' : ''));
      await g.waitForTimeout(200);
      if (outside) { await glook('login', '#s-login'); await g.click('#loginBtn'); await g.waitForTimeout(250); }
      // LINE で入った後も、はじめての人はまず家勉部の入口 → 押すと説明4枚 → 学年だけ → ホーム
      await glook('top-in', '#s-login'); await g.click('#loginBtn'); await g.waitForTimeout(120);
      for (let i = 1; i <= 4; i++) { await glook('ob' + i, '#s-ob'); await g.click('#obNext'); await g.waitForTimeout(120); }
      // はじめのアンケート：どんな方か → 高校生の分かれ道（学年・文理・目指す大学・伸ばしたい所）→ 呼び名 → ホーム（知ったきっかけは 2026/12/18 に外した）
      const tap = async (n, name) => { await g.click('#qOpts .t-choice:nth-child(' + n + ')'); await g.waitForTimeout(500); if (name) await glook(name, '#s-q'); };
      await glook('q-role', '#s-q');
      await tap(5, 'q-lv-univ');   // 大学生を選ぶと、大学の学年が出る
      if ((await g.textContent('#qOpts')).indexOf('大学院') < 0) bad.push(gt + '大学生を選んだのに、大学の学年が出ない');
      await g.click('#qBack'); await g.waitForTimeout(450);
      await tap(3, 'q-lv');        // 高校生にえらび直す
      if ((await g.textContent('#qOpts')).indexOf('高3') < 0 || (await g.textContent('#qAll')) !== '6') bad.push(gt + '高校生にえらび直しても、高校の分かれ道（6問）にならない');
      await tap(3, 'q-track'); await tap(2, 'q-aim'); await tap(2, 'q-focus'); await tap(2, 'q-name');
      if ((await g.textContent('#qTitle')).indexOf('呼び名') < 0) bad.push(gt + '伸ばしたい所の次が、呼び名になっていない');
      await g.click('#qBack'); await g.waitForTimeout(450);
      if ((await g.textContent('#qNo')) !== '5' || (await g.$$('#qOpts .t-choice[aria-pressed="true"]')).length !== 1) bad.push(gt + 'もどると、前の答えが消えている');
      await tap(2);   // 選んである答えをもう一度押すと、次へ進む
      await g.click('#qNext'); await g.waitForTimeout(250);
      await glook('home', '#s-home');
      const hello = await g.textContent('#hmHello');
      if (!/^(おはようございます|こんにちは|こんばんは)、とても長いLINEの名前のひとさん$/.test(hello)) bad.push(gt + 'ホームのあいさつが「' + hello + '」');
      const saved = greq.find(x => x.op === 'profile' && x.done);
      if (!saved || saved.role !== '高校生' || saved.level !== 12 || saved.nickname !== 'とても長いLINEの名前のひと' || 'target' in saved || JSON.stringify(saved.answers) !== JSON.stringify({ track: '理系', aim: '私立大学', focus: '長文読解' })) bad.push(gt + 'はじめての答えが受け口に届いていない ' + JSON.stringify(saved));
      if (Date.now() < Date.parse('2026-12-25T21:00:00+09:00') && !(await g.$('#hmNext .ip-ev .t-btn'))) bad.push(gt + 'ホームに冬休みの勉強会のカード（予約のボタン）が出ていない');
      if ((await g.textContent('#hmGrade')) !== '高3') bad.push(gt + 'ホームの学年が「' + (await g.textContent('#hmGrade')) + '」');
      // 志望校はホームであとから聞く
      if (await g.isHidden('#hmAsk')) bad.push(gt + '志望校がまだなのに、ホームで聞いていない');
      await g.click('#hmAskBtn'); await glook('q-target', '#s-q');
      await g.fill('#qInput', '早稲田大学 文化構想学部'); await g.click('#qNext'); await g.waitForTimeout(150);
      if ((await g.textContent('#hmSub')) !== '目標：早稲田大学 文化構想学部' || !(await g.isHidden('#hmAsk'))) bad.push(gt + '志望校を入れても、ホームに出ていない');
      // 下のタブ：イベント・冬イベ・解説・マイページ（設定はマイページ）。本棚はホームの「教材一覧を見る」から
      if (!(await g.$('#hmShelf .ip-sb img'))) bad.push(gt + 'ホームの本棚に表紙が出ていない');
      await g.click('#s-home [data-tab="shelf"]'); await glook('shelf', '#s-shelf');
      await g.click('#tabbar [data-tab="home"]');
      for (const t of ['ev', 'win', 'kai', 'me']) {
        await g.click('#tabbar [data-tab="' + t + '"]'); await glook('tab-' + t, '#s-' + t);
        for (const m of await g.evaluate(LOOKS, '#tabbar')) bad.push(gt + '下のタブ：' + m);
        if ((await g.getAttribute('#tabbar [data-tab="' + t + '"]', 'aria-current')) !== 'page') bad.push(gt + 'タブ「' + t + '」を押しても、今いる所の印が付かない');
      }
      if (Date.now() < Date.parse('2026-12-25T21:00:00+09:00') && !(await g.$('#shelfList .ip-book img'))) bad.push(gt + '本棚に冬休みテキスト2026 が出ていない');
      if (!(await g.$('#winBody .sk-day')) || !(await g.$('#winBody video'))) bad.push(gt + '冬イベに中身（動画・章）が出ていない');
      if ((await g.getAttribute('#kaiFrame', 'src')) !== '/kaisetsu/') bad.push(gt + '解説のタブで、過去問の徹底解説の一覧が開かない');
      await g.click('[data-fix="0"]'); await glook('fix', '#s-q');
      await g.click('#qOpts .t-choice:nth-child(4)'); await g.waitForTimeout(500); await glook('fix-lv', '#s-q');   // 既卒生 → 浪人何年目
      await g.click('#qOpts .t-choice:nth-child(1)'); await g.click('#qNext'); await g.waitForTimeout(150);
      if ((await g.textContent('#hmGrade')) !== '既卒1年目') bad.push(gt + '学年を直しても、ホームに出ていない（' + (await g.textContent('#hmGrade')) + '）');
      // 同じ日にもう一度開く → すぐホーム。次の日に開く → 入口（部室に入る）→ ホーム
      await g.goto('https://thinking-online.com/app/ippan/'); await g.waitForTimeout(300);
      const LAND = Date.now() < Date.parse('2027-01-07T00:00:00+09:00') ? '#s-win' : '#s-home';   // 冬休みの間は、開くと冬イベ
      if (!(await g.evaluate(sel => document.querySelector(sel).classList.contains('on'), LAND))) bad.push(gt + '同じ日の2回目なのに、すぐ' + (LAND === '#s-win' ? '冬イベ' : 'ホーム') + 'にならない');
      await g.evaluate(() => localStorage.setItem('ip_top_day', JSON.stringify('2000-01-01'))); await g.goto('https://thinking-online.com/app/ippan/'); await g.waitForTimeout(300);
      await glook('top-back', '#s-login');
      if ((await g.textContent('#loginBtn')) !== '部室に入る') bad.push(gt + '2回目の入口のボタンが「部室に入る」になっていない');
      await g.click('#loginBtn'); await g.waitForTimeout(900);
      await glook('home-enter', LAND);
      for (const e of gerrs) bad.push(gt + 'エラー ' + e);
      await g.close();
    }
    for (const pv of ['matu', 'matu&text=1', 'matu&text=1&yomu=1', 'matu&step=apply', 'err', 'irai', 'irai&step=list', 'irai&uni=早稲田大学', 'iraik', 'iraik&zero=1', 'naoshi', 'naoshi&zero=1', 'home&juku=1', 'me&go=1', 'home&t=0', 'home&on=1', 'win&on=1', 'camp&day=5&plan=1&mikata=1&mk=d5', 'camp&day=3&plan=1&kinou=2', 'camp&day=4&plan=1&kinou=2', 'camp&day=12&kinou=2', 'camp&day=5&plan=1&semi=19', 'back', 'apply', 'campjoin', 'camp', 'camp&day=5', 'camp&day=-1&tester=1', 'camp&day=14&zero=1&nolink=1', 'plan', 'planv', 'planv&print=buy', 'planv&print=paid', 'hplan', 'hplan&state=none&camp=1', 'hplan&state=new', 'hplan&state=end&camp=1', 'hplan&state=lock', 'hplan&state=sun', 'hplan&state=month&camp=1', 'hplan&state=sun&at=home', 'hplan&at=home', 'camp&plan=1&day=3', 'camp&plan=1&lock=1&day=14', 'camp&plan=1&day=5&tab=words', 'camp&plan=1&day=5&tab=plan', 'camp&day=5&tab=plan', 'camp&day=5&tab=plus', 'camp&zero=1&tab=rank', 'camp&day=5&tab=rank', 'camp&day=12&tab=rank&rup=196', 'camp&day=5&tab=rank&rk=pref&ken=広島', 'camp&day=5&tab=rank&rk=pref&ken=青森', 'camp&day=5&tab=rank&rk=pref&ken=福井&up=7', 'camp&day=5&tab=rank&rk=ew', 'camp&zero=1&tab=rank&rk=ew', 'camp&plan=1&lock=1&day=14&tab=plan', 'home&kz=1', 'kouza', 'kouza&c=daigaku', 'tango&honbu=1', 'tango&free=c1', 'tango&free=c2', 'tango&free=c3', 'tango&free=h1', 'tango&free=h2', 'tango&free=h3', 'tango&after=1', 'tango&zero=1', 'tango&lock=1', 'kouza&c=kobun&st=open&test=1', 'kouza&c=sugaku&st=open', 'kouza&c=rika&st=open', 'kouza&c=sugaku1a&st=paid', 'room&c=sugaku1a', 'room&c=sugaku1a&prog=near', 'room&c=butsurik&prog=full', 'room&c=nihonshi', 'room&c=nihonshi&step=ans&text=1', 'room&c=nihonshi&step=play&text=1&q=3', 'room&c=nihonshi&step=play&text=1&mix=1', 'room&c=nihonshi&step=ans&text=1&mix=1', 'room&c=nihonshi&step=unit&text=1&mix=1', 'room&c=chu2&step=home', 'room&c=chu1&step=home&zero=1', 'camp&day=5&plan=1&tab=plus&own=none', 'camp&day=5&plan=1&tab=plus&own=one', 'camp&day=5&plan=1&tab=plus&own=part', 'camp&day=5&plan=1&tab=plus&own=all', 'camp&day=5&plan=1&tab=plus&own=many', 'camp&day=5&plan=1&tab=plus&own=part&ready=0', 'camp&day=5&plan=1&tab=plus&own=many&prog=0', 'home&own=part&kz=1', 'kouza&c=sugaku1a&st=paid&back=1&own=part', 'kouza&c=sugaku1a&st=paid&back=1&own=part&ready=0', 'kouza&c=sugaku1a&st=applied&wait=slow', 'kouza&c=sugaku1a&st=applied&wait=check', 'kouza&c=sugaku1a&st=applied', 'kouza&c=sugaku&own=part', 'kouza&c=honnyubu&st=paid&back=1&camp=1', 'hplan&at=home&state=none', 'camp&day=14&plan=1&over=1&lock=1&honbu=1', 'camp&day=14&plan=1&over=1&lock=1', 'iri', 'iri&out=1', 'camp&day=5&plan=1&full=1', 'kouza&c=honnyubu&st=paid&back=1', 'room&c=sugaku1a', 'room&c=sugaku1a&step=play', 'room&c=sugaku1a&step=ans', 'room&c=kobun', 'room&c=kobun&step=unit', 'room&c=kobun&step=play', 'room&c=kobun&step=play&q=1', 'room&c=kobun&step=ans', 'room&c=kobun&step=ans&q=1', 'tryv&c=nihonshi', 'tryv&c=nihonshi&step=end', 'tryv&c=nihonshi&step=end&open=1', 'tryv&c=kobun', 'tryv&c=kobun&step=end&open=1', 'tryv&c=chu2&step=end', 'room&step=end&fin=1', 'room&c=butsuri&zero=1', 'room&step=unit', 'room&step=play', 'room&step=ans', 'room&step=self', 'room&step=end', 'room&c=kobun', 'room&c=kobun&step=words', 'room&c=kobun&step=card', 'room&c=kobun&step=card&open=1', 'room&c=kobun&step=list', 'kouza&c=mhou&st=applied', 'kouza&c=mhou&st=open', 'kouza&c=ckyotsu&st=paid', 'kouza&c=mhou&st=paid&back=1', 'kouza&c=wsho&st=paid&own=daiopen', 'kouza&c=daigaku&st=open', 'home&kz=1&own=dai', 'home&kz=1&own=daiopen', 'camp&day=5&plan=1&tab=plus&own=dai', 'kouza&c=honnyubu&st=paid', 'kouza&c=honnyubu&st=open', 'honbu', 'honbu&step=reason', 'honbu&step=keep&reason=2', 'honbu&step=keep&reason=5', 'honbu&step=confirm', 'honbu&step=done&cancel=1&zero=1', 'honbu&step=done&cancel=1&admin=1', 'honbu&cancel=1&admin=1', 'me']) {   // camp・apply・campjoin は冬休み合宿、plan・planv は計画ツール、kouza は有料講座の申込の画面（2026/12/21）
      const g = await b.newPage({ viewport: { width, height: 1400 } });
      const gerrs = []; g.on('pageerror', e => gerrs.push(e.message));
      await g.route('https://thinking-online.com/**', r => {
        const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
        if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
      });
      await g.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
      await g.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
      await g.goto('https://thinking-online.com/app/ippan/?pv=' + pv); await g.waitForTimeout(/^matu/.test(pv) ? 2200 : 150);   // matu … 文字が下から出る動きが終わってから調べる（途中を写すと、重なりとまちがえる）
      const gt = '一般生ポータル（' + pv + '）' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
      await g.evaluate(() => document.querySelectorAll('.ip-scr.on details').forEach(d => { d.open = true; }));   // 開閉の欄は開いて調べる（閉じた中身を重なりと数えないように）
      // 下に固定したボタンがある画面（講座の1問）：長いとボタンの裏に続きが来るので、全部入る高さにして最後まで調べる
      const tall = await g.evaluate(() => { const f = document.querySelector('.ip-scr.on .rm-foot, .ip-scr.on .iri-bar:not([hidden])'); return f && f.getClientRects().length ? document.documentElement.scrollHeight : 0; });
      if (tall > 1400) { await g.setViewportSize({ width, height: tall }); await g.evaluate(() => window.scrollTo(0, 0)); await g.waitForTimeout(200); }
      for (const m of await g.evaluate(LOOKS, '.ip-scr.on')) bad.push(gt + m);
      // ご当地の王様（gotochi.js）・王冠の塔（dan.js）：順位が上がった時の演出。終わりの形を調べ、ボタンで閉じる。上がっていない時は出ない
      if (/[&]r?up=/.test(pv)) {
        await g.waitForSelector('.gu', { timeout: 5000 }).catch(() => bad.push(gt + '順位が上がった演出が出ない')); await g.waitForTimeout(6500);
        for (const m of await g.evaluate(LOOKS, '.gu')) bad.push(gt + '順位が上がった演出：' + m);
        await g.click('.gu-go').catch(() => {}); if (await g.$('.gu')) bad.push(gt + '順位が上がった演出が閉じない');
      } else if (await g.$('.gu')) bad.push(gt + '順位が上がっていないのに演出が出ている');
      // きのうのがんばり（kinou.js）：その日の最初に1回。&kinou=2 は動きの終わりの形
      if (/kinou=2/.test(pv)) {
        await g.waitForTimeout(250);
        if (!(await g.$('.kn'))) bad.push(gt + '「きのうのがんばり」が出ない');
        else {
          for (const m of await g.evaluate(LOOKS, '.kn')) bad.push(gt + 'きのうのがんばり：' + m);
          await g.setViewportSize({ width, height: 568 }); const ov = await g.evaluate(() => { const e = document.querySelector('.kn-in'); return e.scrollHeight - e.clientHeight; }); if (ov > 0) bad.push(gt + 'きのうのがんばり：小さいスマホで、下が ' + ov + 'px はみ出している');
          await g.setViewportSize({ width, height: 1400 }); await g.click('.kn-go'); await g.waitForTimeout(400);
          if (await g.$('.kn')) bad.push(gt + '「今日もはじめる」を押しても、閉じない');
        }
      } else if (await g.$('.kn')) bad.push(gt + '見本でないのに「きのうのがんばり」が重なっている');
      // 見え方の切りかえ（mikata.js）：確かめる人だけ。見本では &mikata=1 の時だけ出る
      if (/mikata=1/.test(pv)) {
        for (const m of await g.evaluate(LOOKS, '#mikata')) bad.push(gt + '見え方の切りかえ：' + m);
        await g.click('#mikata [data-mk="who"]'); await g.waitForTimeout(350);
        for (const m of await g.evaluate(LOOKS, '.mk-sheet')) bad.push(gt + 'だれの画面を見るか：' + m);
        if ((await g.$$('.mk-sheet [data-mks]')).length < 8) bad.push(gt + 'だれの画面を見るか：選ぶ物が足りない');
        await g.click('.mk-sheet [data-mkx]'); await g.waitForTimeout(300);
      } else if (await g.$('#mikata')) bad.push(gt + '確かめる人でないのに、見え方の切りかえが出ている');
      // 1/7 までは、本入部の案内をどこにも出さない（塾長 2026/12/22）。1/7 からの形（&lock=1）では出る
      if (/^(camp|tango|plan|home|apply)/.test(pv) && !/lock=1|kz=1/.test(pv) && Date.now() < Date.parse('2027-01-07T00:00:00+09:00') && /本入部|(^|[^,\d])980円/.test(await g.evaluate(() => [...document.querySelectorAll('.ip-scr.on, #hmKouza, #meHonbu')].map(e => e.innerText).join(' ')))) bad.push(gt + '1/7 の前なのに、本入部の案内が出ている');
      const bar = await g.evaluate(() => { const c = document.querySelector('#campbar'), t = document.querySelector('#tabbar'); return { camp: !!c && !c.hidden, ie: !t.hidden }; });
      if (/^(camp(&|$)|planv|tango)/.test(pv)) {   // 合宿生：下のタブは合宿の5つだけ（2026/12/22）
        if (!bar.camp || bar.ie) bad.push(gt + '合宿の画面なのに、下が合宿の5つのタブになっていない');
        for (const m of await g.evaluate(LOOKS, '#campbar')) bad.push(gt + '合宿のタブ：' + m);
        if (!(await g.isVisible('.ip-scr.on .cs-menu'))) bad.push(gt + '合宿の画面に「メニュー」が出ていない');
        const sx = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (sx > 0) bad.push(gt + '画面が横に ' + sx + 'px はみ出している');
        const want = { words: 's-tango', rank: 's-crank', plus: 's-cplus', plan: /plan=1/.test(pv) && !/lock=1/.test(pv) ? 's-planv' : 's-cplan' }[(/tab=(\w+)/.exec(pv) || [])[1]];
        if (want && !(await g.$('#' + want + '.on'))) bad.push(gt + '合宿のタブで、#' + want + ' が開かない');
      } else if (bar.camp) bad.push(gt + '合宿のタブが、ほかの画面に出ている');
      if (pv === 'camp') {   // 5つのタブを順に押す → メニューから家勉部へ → まん中の「合宿」で戻る → 申込の画面から来たタブへ戻る
        for (const [t, s] of [['words', 's-tango'], ['rank', 's-crank'], ['plan', 's-cplan'], ['plus', 's-cplus'], ['room', 's-win']]) {
          await g.click('#campbar [data-ct="' + t + '"]'); await g.waitForTimeout(200);
          if (!(await g.$('#' + s + '.on')) || (await g.getAttribute('#campbar [data-ct="' + t + '"]', 'aria-current')) !== 'page') bad.push(gt + '合宿のタブ「' + t + '」を押しても開かない・今いる所の印が付かない');
          for (const m of await g.evaluate(LOOKS, '.ip-scr.on')) bad.push(gt + '合宿のタブ（' + t + '）：' + m);
        }
        await g.click('#s-win [data-csmenu]'); await g.waitForTimeout(400);
        for (const m of await g.evaluate(LOOKS, '.cs-sheet')) bad.push(gt + 'メニュー：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-menu-' + width + '-' + theme + '.png') });
        await g.click('.cs-sheet [data-cstab="me"]'); await g.waitForTimeout(400);
        if (!(await g.$('#s-me.on')) || (await g.isVisible('#campbar')) || !(await g.isVisible('#tabbar'))) bad.push(gt + 'メニューのマイページで、家勉部の側に切りかわらない');
        if (!/合宿/.test(await g.textContent('#tabbar [data-tab="win"]'))) bad.push(gt + '合宿生なのに、家勉部のまん中のタブが「合宿」になっていない');
        await g.click('#tabbar [data-tab="win"]'); await g.waitForTimeout(200);
        if (!(await g.$('#s-win.on .c-hero')) || !(await g.isVisible('#campbar'))) bad.push(gt + '家勉部の「合宿」を押しても、合宿に戻らない');
        await g.click('#campbar [data-ct="plus"]'); await g.evaluate(() => Kouza.open('honnyubu')); await g.waitForTimeout(150);
        if (await g.isVisible('#campbar')) bad.push(gt + '申込の画面に、合宿のタブが重なっている');
        await g.click('#s-kouza .kz-after [data-kz-home]'); await g.waitForTimeout(150);
        if (!(await g.$('#s-cplus.on'))) bad.push(gt + '申込の画面から、来たタブ（＋α強化）に戻らない');
        await g.click('#campbar [data-ct="room"]'); await g.waitForTimeout(150);
      }
      if (pv === 'campjoin' && (await g.textContent('#tabbar [data-tab="win"]')).trim() !== '冬イベ') bad.push(gt + '申し込んでいない人のタブが「冬イベ」でない');
      if (pv === 'camp&day=5') {   // 合宿：ランキングの3つの切りかえ
        await g.click('#campbar [data-ct="rank"]'); await g.waitForTimeout(150);
        for (const t of ['pref', 'ew']) { await g.click('[data-rk="' + t + '"]'); await g.waitForTimeout(150); for (const m of await g.evaluate(LOOKS, '#cRank')) bad.push(gt + 'ランキング（' + t + '）：' + m); }
        const pane = async k => { await g.click('[data-cspane="' + k + '"]'); await g.waitForTimeout(150); for (const m of await g.evaluate(LOOKS, '#s-win')) bad.push(gt + '自習室（' + k + '）：' + m); if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-pane-' + k + '-' + width + '-' + theme + '.png'), fullPage: true }); };
        await g.click('#campbar [data-ct="room"]'); await g.waitForTimeout(150); await pane('ms');
        if (!(await g.$('#winBody .c-stamps li.on')) || !(await g.$('#winBody .c-go a.t-btn'))) bad.push(gt + '合宿の画面に、スタンプか自習室のボタンが出ていない');
        // ミッション（camp-mission.js）：届いた物・次に届く物・届く日の帯。下から出る画面（宣言・課題・メダルの画像）
        if ((await g.$$('#cMission .cm-card')).length < 3 || !(await g.$('#cMission .cm-next')) || (await g.$$('#cMission .cm-tl li')).length !== 12) bad.push(gt + 'ミッションが出ていない（カード・次に届く物・12の帯）');
        const sheet = async (sel, name) => {   // 開いて、見て、閉じる
          await g.click(sel); await g.waitForTimeout(450);
          for (const m of await g.evaluate(LOOKS, '.cm-sheet')) bad.push(gt + name + '：' + m);
          if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-' + name + '-' + width + '-' + theme + '.png') });
          await g.click('.cm-sheet [data-close]'); await g.waitForTimeout(350);
        };
        await sheet('#cMission [data-cm="task"]', 'task');
        // ランキングの人を押すと詳細（王冠の内訳・日ごとの自習・英単語・メダル）
        await g.click('#campbar [data-ct="rank"]'); await g.waitForTimeout(150); await g.click('[data-rk="me"]'); await g.waitForTimeout(150);
        await g.click('#cRank .c-rk li[data-cmp]'); await g.waitForTimeout(500);
        if (!(await g.$('.cm-sheet.on .cm-bars button')) || !(await g.$('.cm-sheet.on .cm-pc'))) bad.push(gt + 'ランキングの人を押しても、詳細が出ない');
        for (const m of await g.evaluate(LOOKS, '.cm-sheet')) bad.push(gt + 'ランキングの人の詳細：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-person-' + width + '-' + theme + '.png') });
        await g.click('.cm-sheet [data-close]'); await g.waitForTimeout(350);
        await g.click('#campbar [data-ct="room"]'); await g.waitForTimeout(150); await pane('md');
        await g.click('#cMedal [data-cm="share"]'); await g.waitForTimeout(1500);
        if (!(await g.evaluate(() => { const i = document.querySelector('#cmImg'); return i && i.naturalWidth === 1080 && i.naturalHeight === 1920; }))) bad.push(gt + 'メダルの画像（1080×1920）ができていない');
        for (const m of await g.evaluate(LOOKS, '.cm-sheet')) bad.push(gt + 'メダルの画像：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-share-' + width + '-' + theme + '.png') });
        await g.click('.cm-sheet [data-close]'); await g.waitForTimeout(350);
        await pane('ms');
        await g.click('#cMission [data-cm="task"]'); await g.waitForTimeout(400); await g.fill('#cmTx', '数学の問題集 3章まで'); await g.click('#cmOk'); await g.waitForTimeout(400);
        if (!(await g.$('#cMission [data-cm="taskdone"]'))) bad.push(gt + '課題を決めても、「やり切った」のボタンが出ない');
        for (const m of await g.evaluate(LOOKS, '#cMission')) bad.push(gt + 'ミッション（課題を決めた後）：' + m);
      }
      if (pv === 'camp&day=-1&tester=1') {   // 始まる前：最初の3つが届いている・運営の確かめの画面
        if ((await g.$$('#cMission .cm-tl li.lock')).length !== 9) bad.push(gt + '始まる前なのに、届いているミッションの数がちがう');
        await g.click('[data-cspane="ms"]'); await g.waitForTimeout(150);
        await g.click('#cMission [data-cm="decl"]'); await g.waitForTimeout(450);
        for (const m of await g.evaluate(LOOKS, '.cm-sheet')) bad.push(gt + '宣言：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-decl-' + width + '-' + theme + '.png') });
        await g.click('.cm-sheet [data-h="50"]'); await g.click('#cmOk'); await g.waitForTimeout(450);
        if ((await g.textContent('#cm-decl')).indexOf('50時間') < 0) bad.push(gt + '宣言しても、カードに時間が出ない');
        await g.click('#cMission [data-cm="checks"]'); await g.waitForTimeout(450);
        for (const m of await g.evaluate(LOOKS, '.cm-sheet')) bad.push(gt + 'Instagram の確かめ：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-camp-checks-' + width + '-' + theme + '.png') });
      }
      if (/^tango&free=(c2|c3|h1|h2|h3)$/.test(pv)) {   // ほかの5冊：その冊が開き、カードの裏（長い語）とテストの4択が崩れない（2026/12/22）
        const bk = pv.slice(-2);
        if ((await g.getAttribute('#tgBooks [aria-pressed="true"]', 'data-tgbk')) !== bk) bad.push(gt + bk + 'の単語帳が開いていない');
        await g.click('#tgShow'); await g.waitForTimeout(350);
        for (const m of await g.evaluate(LOOKS, '#tgStudy')) bad.push(gt + 'カードの裏：' + m);
        await g.click('[data-md="test"]'); await g.waitForTimeout(150); await g.click('#tgStart'); await g.waitForTimeout(300);
        const opts = await g.$$eval('#tgOpts button', l => l.map(x => x.textContent.trim()));
        if (opts.length !== 4 || new Set(opts).size !== 4) bad.push(gt + '4択がそろわない');
        for (const m of await g.evaluate(LOOKS, '#tgQuiz')) bad.push(gt + 'テスト：' + m);
        await g.click('#tgQx'); await g.waitForTimeout(150);
      }
      if (pv === 'tango&honbu=1') {   // 本入部した人：6冊全部を選べる
        if ((await g.$$('#tgBooks [data-tgbk]')).length !== 6) bad.push(gt + '本入部した人に、6冊が出ていない');
        await g.click('[data-tgbk="c1"]'); await g.waitForTimeout(400);
        if (!/中1/.test(await g.textContent('#tgTitle')) || !(await g.$('#tgBody .tg-rows'))) bad.push(gt + '本入部した人が、ほかの学年の単語帳を開けない');
        for (const m of await g.evaluate(LOOKS, '#s-tango')) bad.push(gt + 'ほかの学年：' + m);
      }
      if (pv === 'tango&free=c1') {   // 単語帳：カード → 赤シート → テスト10問 → 結果
        if (!(await g.$('#tgRev'))) bad.push(gt + '今日の復習のボタンが出ていない');
        else { await g.click('#tgRev'); await g.waitForTimeout(300); if (await g.isHidden('#tgQuiz')) bad.push(gt + '復習テストが開かない'); for (const m of await g.evaluate(LOOKS, '#tgQuiz')) bad.push(gt + '復習テスト：' + m); await g.click('#tgQx'); await g.waitForTimeout(150); }
        if (!(await g.$('#tgWeak .tg-weak'))) bad.push(gt + '苦手な語が出ていない');
        await g.click('#tgShow'); await g.waitForTimeout(350);
        for (const m of await g.evaluate(LOOKS, '#tgStudy')) bad.push(gt + 'カードの裏：' + m);
        await g.click('#tgYes'); await g.waitForTimeout(100);
        await g.click('[data-md="sheet"]'); await g.waitForTimeout(150); await g.click('#tgSheet li:nth-child(2)');
        await g.click('#tgRDn'); await g.click('#tgRed'); await g.waitForTimeout(250);
        if ((await g.getAttribute('#tgRed', 'aria-valuenow')) !== '2') bad.push(gt + '赤シートが1行ずつ下がらない');
        for (const m of await g.evaluate(LOOKS, '#tgStudy')) bad.push(gt + '赤シート：' + m);
        await g.click('[data-md="test"]'); await g.waitForTimeout(150); await g.click('#tgStart'); await g.waitForTimeout(300);
        for (const m of await g.evaluate(LOOKS, '#tgQuiz')) bad.push(gt + 'テスト：' + m);
        for (let i = 0; i < 10; i++) {   // 次の問題が出るまで待って答える（まちがえると解説を読む間がある）
          await g.waitForSelector('#tgOpts button:not([disabled]), #tgQuiz .tg-res, #tgQNext', { timeout: 8000 });
          if (await g.$('#tgQNext')) await g.click('#tgQNext');
          await g.waitForSelector('#tgOpts button:not([disabled]), #tgQuiz .tg-res', { timeout: 8000 });
          if (await g.$('#tgQuiz .tg-res')) break;
          await g.click('#tgOpts button:nth-child(' + (1 + i % 4) + ')');
          await g.waitForTimeout(150); if (await g.$('#tgQNext')) { if (i === 0) for (const m of await g.evaluate(LOOKS, '#tgQuiz')) bad.push(gt + 'まちがえた時：' + m); await g.click('#tgQNext'); }
        }
        await g.waitForSelector('#tgQuiz .tg-res', { timeout: 8000 }).catch(() => {});
        if (!(await g.$('#tgQuiz .tg-res'))) bad.push(gt + 'テストの結果が出ない');
        for (const m of await g.evaluate(LOOKS, '#tgQuiz')) bad.push(gt + 'テストの結果：' + m);
        await g.click('#tgRClose'); await g.waitForTimeout(200);
        if (await g.isVisible('#tgBooks')) bad.push(gt + '使える冊が1つなのに、学年を選ぶ所が出ている');
        if (/ほかの学年|500円|円で買う/.test(await g.innerText('#s-tango'))) bad.push(gt + 'ほかの学年を売る案内が残っている（2026/12/22 にやめた）');
      }
      if (pv === 'apply') {   // 申込：4つ答えると押せる → W番号の画面 → 合宿の画面
        if (!(await g.isDisabled('#apGo'))) bad.push(gt + '何も入れていないのに、申込のボタンが押せる');
        await g.click('#apLv [data-lv="9"]'); await g.fill('#apPen', 'みかん大好きです'); await g.selectOption('#apPref', '大阪');
        if ((await g.inputValue('#apRef')) !== '') bad.push(gt + '紹介のリンクから来ていないのに、紹介コードが入っている');
        await g.fill('#apRef', 'k7m2qx');
        await g.fill('#apFam', '山田'); await g.fill('#apGiv', '太郎'); await g.fill('#apFamK', 'やまだ'); await g.fill('#apGivK', 'たろう');
        if (await g.isDisabled('#apGo')) bad.push(gt + '4つ答えても、申込のボタンが押せない');
        await g.click('#apGo'); await g.waitForTimeout(300);
        for (const m of await g.evaluate(LOOKS, '#s-done')) bad.push(gt + '申込のあと：' + m);
        if ((await g.textContent('#dnZoom')) !== 'W38271 みかん大好きです') bad.push(gt + 'Zoom の名前が「W番号 ペンネーム」になっていない');
        await g.click('#dnGo'); await g.waitForTimeout(300);
        if (!(await g.$('#s-win.on .c-hero'))) bad.push(gt + '申し込んだあと、合宿の画面に切りかわらない');
      }
      if (pv === 'plan') {   // 計画ツール：目標 → 休む日 → 教材を足す（範囲・よく使う教材・1回だけ・のこりを自由に）→ 15日間 → 教材を直す・次の日へ・休みにする
        const pt = async (name, sel) => {   // 長い画面は、ページ全体の高さで調べる（固定した上下の帯の裏に流れる分を、重なりと数えないため）
          await g.waitForTimeout(420);
          const H = await g.evaluate(() => document.documentElement.scrollHeight); await g.setViewportSize({ width, height: Math.max(1400, H + 200) }); await g.evaluate(() => scrollTo(0, 0)); await g.waitForTimeout(120);
          for (const m of await g.evaluate(LOOKS, sel)) bad.push(gt + name + '：' + m);
          await g.setViewportSize({ width, height: 1400 }); if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-plan-' + name + '-' + width + '-' + theme + '.png'), fullPage: true }); };
        const units = (P, id) => P.days.reduce((a, d) => a + d.filter(x => x.id === id && x.from != null).reduce((b, x) => b + x.to - x.from + 1, 0), 0);
        await pt('intro', '#s-plan');   // はじめに（できあがりの見本）→ ①何時間 → ②休む日 → ③どの教科 → ④何を使って
        await g.click('#s-plan [data-guide]'); await g.waitForTimeout(350); await pt('guide', '#plSheet');   // 使い方：3つの絵と「こまった時は」
        for (let i = 0; i < await g.$$eval('[data-hq]', x => x.length); i++) { await g.click('[data-hq="' + i + '"]'); for (const m of await g.evaluate(LOOKS, '#plSheet')) bad.push(gt + '使い方の答え' + (i + 1) + '：' + m); }
        await g.click('#plSheet [data-x]'); await g.waitForTimeout(400);
        if (!/はじめる/.test(await g.textContent('#plNext'))) bad.push(gt + 'はじめにの画面が出ない');
        await g.click('#plNext'); await g.waitForTimeout(400);
        if (!(await g.isDisabled('#plNext'))) bad.push(gt + '目標を選ぶ前に、次へが押せる');
        if (!(await g.$('.pl-goals .t-choice.rec'))) bad.push(gt + '目標に「おすすめ」の印が無い');
        await g.click('[data-goal="c"]'); await g.click('[data-st="5"]'); await pt('goal-c', '#s-plan');
        if (!/65/.test(await g.textContent('#plCustomV'))) bad.push(gt + '自分で決める（＋5時間）が 65時間にならない');
        await g.click('[data-goal="100"]'); await pt('off', '#s-plan');
        await g.click('[data-nye]'); await g.waitForTimeout(150);
        if (!/13/.test(await g.textContent('#plSum'))) bad.push(gt + '「大みそか・元日を休み」で、勉強する日が13日にならない');
        for (const i of [0, 1, 2, 3, 4, 5]) await g.click('[data-off="' + i + '"]');   // 7日で100時間（1日14時間20分）：声かけは出るが、作れる
        if (!(await g.$('#plSum p.hv2')) || await g.isDisabled('#plNext')) bad.push(gt + '1日14時間をこえる時に「きびしい」が出ない・次へが押せない');
        for (const i of [0, 1, 2, 3, 4, 5]) await g.click('[data-off="' + i + '"]');
        await g.click('#plNext'); await pt('subs', '#s-plan');
        await g.click('[data-sub="sc"]'); await g.waitForTimeout(100);
        if ((await g.getAttribute('[data-sub="sc"]', 'aria-pressed')) !== 'true') bad.push(gt + '教科を押しても選べない');
        await g.click('#plNext'); await pt('mats-empty', '#s-plan');
        if ((await g.$$('#plSecs .pl-ss')).length !== 4) bad.push(gt + '選んだ4教科の教材の札が出ない');
        await g.click('#plSecs button:has-text("英単語ターゲット1900")'); await g.waitForTimeout(150);   // 押すだけで足す
        await g.click('[data-chipfind="ma"]'); await pt('find', '#plSheet');   // ほかの教材：その教科でしぼって、押すだけで足す
        await g.fill('#plQ2', '青チャ'); await g.waitForTimeout(150);
        if (!/青チャート/.test(await g.textContent('#plRes'))) bad.push(gt + '「青チャ」でさがしても、青チャートが出ない');
        await g.click('#plRes [data-r="0"]'); await g.waitForTimeout(450);
        await g.click('[data-chipfind="ja"]'); await g.waitForTimeout(350); await g.fill('#plQ2', '学校の宿題プリント'); await g.waitForTimeout(150);   // 候補に無い物は、自分の教材として足す
        await g.click('#plRes [data-own]'); await g.waitForTimeout(450);
        if ((await g.$$('#plPicked .pl-plist li')).length !== 3) bad.push(gt + '選んだ教材が3つ並ばない');
        await pt('mats', '#s-plan');
        await g.click('#plPicked [data-edit]'); await pt('mat-sheet', '#plSheet');   // 名前を押す → 範囲を決める（候補の本は、名前・教科・数え方を出さない）
        if (await g.$('#plMn, #plSheet [data-mk]')) bad.push(gt + '候補の本なのに、名前や教科を直す所が出ている');
        await g.click('[data-mh="range"]'); await g.waitForTimeout(150);
        if ((await g.inputValue('#plMt')) !== '1900') bad.push(gt + '全部の数がわかる本なのに、おわりに 1900 が入らない');
        await g.fill('#plMt', '');
        if (!(await g.isDisabled('#plMgo')) || !/おわり/.test(await g.textContent('#plMgo'))) bad.push(gt + '範囲の終わりを入れていないのに保存が押せる・何を入れるかがボタンに出ない');
        await g.click('[data-qf="1"][data-qt="950"]'); await g.waitForTimeout(100);   // 前半：1900語の本は 1〜950
        if (!/12\/23/.test(await g.textContent('#plMp')) || !/No\.1/.test(await g.textContent('#plMp'))) bad.push(gt + '「こうなります」に、はじめの日にやる所が出ない');
        await pt('mat-range', '#plSheet');
        await g.fill('#plMt', '200');
        if (!/13日/.test(await g.textContent('#plMp'))) bad.push(gt + '教材の画面に「13日で1日◯語」が出ない');
        await g.click('#plMgo'); await g.waitForTimeout(350);
        await g.click('#plNext'); await pt('view', '#s-planv');
        if (!(await g.$('#s-planv.on'))) bad.push(gt + '計画を作っても、15日間の計画が出ない');
        let P = (await g.evaluate(() => IPPlan.current())).plan;
        try {
          const c = PLAN.cleanPlan(P);
          const tg = c.mats.find(m => /ターゲット1900/.test(m.name));
          if (!tg || units(c, tg.id) !== 200) bad.push(gt + 'ターゲット1900 の範囲（200語）が、ぴったり割られていない');
          if (c.days[8].length || c.days[9].length) bad.push(gt + '休みの日に予定が入っている');
          if (!(c.mine || []).some(x => x.name === '学校の宿題プリント')) bad.push(gt + '自分で足した教材が、その人の候補（mine）に残らない');
          if (!c.mats.some(m => m.k === 'sc' && !m.name && m.how === 'daily')) bad.push(gt + '教材を選ばなかった教科（理科）が「理科の勉強」として入っていない');
          if (!c.mats.some(m => /青チャート/.test(m.name))) bad.push(gt + 'ほかの教材から足した青チャートが入っていない');
        } catch (e) { bad.push(gt + '画面が作った計画を、受け口が断る（' + e.message + ' ' + (e.fields || '') + '）'); }
        await g.click('#plPrint'); await pt('print', '#plSheet');   // 印刷：1日・期間・15日間（300円・冬休み中は何回でも）
        const np = (await g.$$('#plSheet [data-pk]')).length; await g.click('#plWant'); await pt('print-open', '#plSheet');   // 支払いリンクがまだ無い時は、値段は見えるが押せない
        if (np !== 3 || !(await g.isDisabled('#plBuy'))) bad.push(gt + '印刷の3つの形が出ていない・まだ買えないはずのボタンが押せる');
        await g.mouse.click(20, 20); await g.waitForTimeout(400);   // 上の暗い所を押すと閉じる
        await g.click('[data-ptab="mat"]'); await pt('view-mats', '#s-planv');
        if ((await g.$$('.pl-mcard')).length !== 4) bad.push(gt + '教材ごとの見方に、教材が4つ並ばない');
        await g.click('.pl-mcard'); await g.waitForTimeout(400); await g.fill('#plMt', '300'); await g.click('#plMgo'); await g.waitForTimeout(500);   // 教材を直す：範囲を 300語 に
        P = (await g.evaluate(() => IPPlan.current())).plan;
        if (units(P, P.mats.find(m => /ターゲット1900/.test(m.name)).id) !== 300) bad.push(gt + '教材の範囲を直しても、割り直されない');
        await g.click('[data-ptab="day"]'); await g.waitForTimeout(200);
        await g.click('[data-day="2"]'); await pt('day-sheet', '#plSheet');
        await g.click('#plSheet [data-next="0"]'); await g.waitForTimeout(500);   // 次の日へ
        P = (await g.evaluate(() => IPPlan.current())).plan;
        const t1 = P.mats[0].id;
        if (P.days[2].some(x => x.id === t1) || !P.days[3].some(x => x.id === t1)) bad.push(gt + '「次の日へ」で、次の日に回らない');
        const now = Math.floor((Date.now() - Date.parse('2026-12-23T00:00:00+09:00')) / 86400e3), K = now < 5 ? 5 : Math.min(13, Math.max(10, now + 1));   // 休みにする日は、まだ来ていない日で（過ぎた日だと割り直す先が変わり、12/31 に止まった）
        await g.click('[data-day="' + K + '"]'); await g.waitForTimeout(400); await g.click('#plSheet .pl-rest'); await g.waitForTimeout(200); await g.click('#plShGo'); await g.waitForTimeout(500);   // 休みにする
        P = (await g.evaluate(() => IPPlan.current())).plan;
        if (P.days[K].length || units(P, P.mats.find(m => /ターゲット1900/.test(m.name)).id) !== 300) bad.push(gt + '1日を休みにすると、範囲の教材が割り直されない');
        try { PLAN.cleanPlan(P); } catch (e) { bad.push(gt + '直したあとの計画を、受け口が断る（' + e.message + '）'); }
        await g.click('#campbar [data-ct="room"]'); await g.waitForTimeout(300);
        if (!(await g.$('#s-win.on #plToday .pl-card'))) bad.push(gt + '計画を作ったあと、合宿の画面に今日の計画が出ない');
      }
      if (pv === 'planv' && !(await g.$('#s-planv.on'))) bad.push(gt + '15日間の計画が出ていない');
      if (pv === 'planv') {   // 下から出る画面：つまみを下にスワイプで閉じる（短いと元にもどる）・× で閉じる
        await g.click('[data-day="2"]'); await g.waitForTimeout(400);
        const sw = dy => g.evaluate(async dy => {
          if (typeof Touch === 'undefined') return null;
          const S = document.getElementById('plSheet'), el = S.querySelector('.pl-grab'), r = el.getBoundingClientRect(), x = r.left + 60, y = r.top + 10;
          const T = yy => new Touch({ identifier: 1, target: el, clientX: x, clientY: yy }), ev = (n, yy, on) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: on ? [T(yy)] : [], targetTouches: on ? [T(yy)] : [], changedTouches: [T(yy)] }));
          ev('touchstart', y, 1); for (let k = 1; k <= 10; k++) { ev('touchmove', y + dy * k / 10, 1); await new Promise(r => setTimeout(r, 30)); } ev('touchend', y + dy, 0);
          await new Promise(r => setTimeout(r, 400)); return S.classList.contains('on');
        }, dy);
        const a1 = await sw(40), a2 = await sw(240);
        if (a1 !== null && (a1 !== true || a2 !== false)) bad.push(gt + '下から出る画面が、スワイプで閉じない（短いと元にもどる）');
        await g.click('[data-day="2"]'); await g.waitForTimeout(400); await g.click('#plSheet [data-x]'); await g.waitForTimeout(400);
        if (await g.$('#plSheet.on')) bad.push(gt + '下から出る画面が、× で閉じない');
      }
      if (pv === 'planv&print=buy') {   // 印刷を買う前：その人の計画が紙になった姿（値段は出さない）→ 大きく →「この形で印刷する」→「印刷をひらく」で300円
        await g.click('#plPrint'); await g.waitForTimeout(700);
        for (const m of await g.evaluate(LOOKS, '#plSheet')) bad.push(gt + '印刷（買う前）：' + m);
        const fr = g.frames().find(f => /print\.html/.test(f.url()));
        if (!fr || !(await fr.$('.pp-page .pp-wm'))) bad.push(gt + '印刷の見本が出ていない・透かしが無い');
        if (/\d+\s*円/.test(await g.innerText('#plSheet')) || /円/.test(await g.innerText('.pl-price'))) bad.push(gt + '形を選ぶ前に、印刷の値段が出ている');
        await g.click('#plPvOpen'); await g.waitForTimeout(600);
        if (!(await g.$('.pl-pv [data-want]'))) bad.push(gt + '見本を大きくしても、下に「この形で印刷する」が無い');
        for (const m of await g.evaluate(LOOKS, '.pl-pv')) bad.push(gt + '印刷の見本（大きく）：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-plan-preview-' + width + '-' + theme + '.png') });
        await g.click('.pl-pv [data-want]'); await g.waitForTimeout(400); const op = await g.innerText('#plSheet');
        if (!/300\s*円/.test(op) || !/1回だけのお支払い/.test(op) || !/計画はこの画面で全部使えます/.test(op) || await g.isDisabled('#plBuy')) bad.push(gt + '「印刷をひらく」に、値段・1回だけ・買わなくても使える、のどれかが無い（またはボタンが押せない）');
        for (const m of await g.evaluate(LOOKS, '#plSheet')) bad.push(gt + '印刷をひらく：' + m);
        if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-plan-open-' + width + '-' + theme + '.png') });
        await g.click('#plOpBack'); await g.waitForTimeout(200); if (!(await g.$('#plWant'))) bad.push(gt + '「形をえらぶ」にもどれない');
      }
      if (pv.startsWith('hplan')) {   // 本入部の計画（1/7 から）：いつまで → 平日・土日 → 休む日 → 教科 → 教材 → 計画。終わったら、つづき
        const look = async (name, sel) => { await g.waitForTimeout(420); const H = await g.evaluate(() => document.documentElement.scrollHeight); await g.setViewportSize({ width, height: Math.max(1400, H + 200) }); await g.evaluate(() => scrollTo(0, 0)); await g.waitForTimeout(120); for (const m of await g.evaluate(LOOKS, sel)) bad.push(gt + name + '：' + m); await g.setViewportSize({ width, height: 1400 }); };
        const HP = () => g.evaluate(() => { const c = IPPlan.current(); return c && { plan: c.plan, days: c.days, start: c.start }; });
        const fits = async name => { const c = await HP(); try { const q = PLAN.cleanPlan(c.plan, { days: c.days, hon: true }); if (JSON.stringify(q.days) !== JSON.stringify(c.plan.days)) bad.push(gt + name + '：受け口が、計画の中身を落としている'); return c; } catch (e) { bad.push(gt + name + '：受け口が計画を断る（' + e.message + ' ' + (e.fields || '') + '）'); return c; } };
        if (pv === 'hplan&state=new') {
          await look('はじめに', '#s-plan'); await g.click('#plNext'); await look('いつまで', '#s-plan');
          await g.click('[data-len="0"]'); await look('テストの日まで', '#s-plan'); await g.selectOption('#plEnd', '20'); await g.waitForTimeout(150); await g.click('#plNext'); await g.waitForTimeout(400);
          await g.click('[data-wk="c"]'); await g.click('[data-ws="wd"][data-d="-30"]'); await look('平日と土日', '#s-plan'); await g.click('#plNext'); await g.waitForTimeout(400);
          await g.click('[data-sunoff]'); await look('休む日', '#s-plan'); await g.click('#plNext'); await g.waitForTimeout(300); await g.click('#plNext'); await g.waitForTimeout(400);
          await g.click('#plSecs button:has-text("英単語ターゲット1900")'); await look('教材', '#s-plan');
          await g.click('#plPicked [data-edit]'); await g.waitForTimeout(350); await g.click('[data-mh="range"]'); await look('教材の画面', '#plSheet');
          if (!/土日 約/.test(await g.textContent('#plMp'))) bad.push(gt + '「こうなります」に、平日と土日の量が出ない');
          await g.click('#plMgo'); await g.waitForTimeout(400); await g.click('#plNext'); await look('できた計画', '#s-planv');
          const c = await fits('新しい計画'), m = c && c.plan.mats.find(x => /1900/.test(x.name));
          if (!c || c.days !== 20 || c.plan.wd !== 90 || c.plan.we !== 240) bad.push(gt + '20日・平日1時間30分・土日4時間の計画にならない');
          if (m && c.plan.days.reduce((a, d) => a + d.filter(x => x.id === m.id).reduce((b, x) => b + x.to - x.from + 1, 0), 0) !== 1900) bad.push(gt + '1900語が、ぴったり割られていない');
          if (await g.$('.pl-price b')) bad.push(gt + '本入部の印刷に、値段が出ている');
        } else if (pv === 'hplan') {
          await look('いまの計画', '#s-planv'); const n = (await g.$$('.pl-days li')).length; await g.click('[data-showpast]'); await g.waitForTimeout(200);
          if (n !== 11 || (await g.$$('.pl-days li')).length !== 14) bad.push(gt + '前の日をたたむ・開くが、うまくいかない（' + n + '日）');
          await g.click('.pl-now [data-ck][aria-pressed="false"]'); if ((await g.$$('.pl-now [data-ck][aria-pressed="true"]')).length !== 2) bad.push(gt + '今日のカードで、やった印が付かない');
          await g.click('#plCarry'); await g.waitForTimeout(500); await fits('配り直した計画');
          await g.click('[data-ptab="mat"]'); await look('教材ごと', '#s-planv'); await g.click('#s-planv [data-guide]'); await look('使い方', '#plSheet'); await g.click('#plSheet [data-x]'); await g.waitForTimeout(400);
          await g.click('#plPrint'); await look('印刷', '#plSheet'); if (!(await g.$('#plGoPrint'))) bad.push(gt + '本入部の人が、印刷ページを開けない');
          await g.click('#plSheet [data-x]'); await g.waitForTimeout(400); await g.click('#plRemake'); await g.waitForTimeout(400); if (!(await g.$('#s-plan.on [data-len]'))) bad.push(gt + '作り直しで「いつまで」が出ない');
          await g.click('#plBack'); await g.waitForTimeout(400); if (!(await g.$('#s-planv.on .pl-now')) || (await HP()).days !== 14) bad.push(gt + '作り直しをやめると、いまの計画にもどらない');
        } else if (pv === 'hplan&state=end&camp=1') {
          await look('終わった時', '#s-planv'); await g.click('[data-peek]'); await look('冬休みの計画を見返す', '#s-planv'); await g.click('[data-day="0"]'); await g.waitForTimeout(200);
          if (await g.$('#plSheet.on')) bad.push(gt + '見返している冬休みの計画が、直せてしまう');
          await g.click('[data-unpeek]'); await g.waitForTimeout(300); await g.click('[data-mk="next"]'); await look('つづき', '#s-plan'); await g.click('#plNext'); await g.waitForTimeout(500);
          const c = await fits('つづきの計画'); if (!c || c.start !== '2027-01-21' || !c.plan.mats.length) bad.push(gt + 'つづきの計画が、今日から始まらない');
        } else await look('画面', /at=home/.test(pv) ? '#s-home' : '#s-planv');
        if (/state=(sun|month)/.test(pv) && !/at=home/.test(pv)) {   // 週の1枚・月の記録：札 → 印刷の画面 → 刷ったら札が消える
          const k = /sun/.test(pv) ? 'week' : 'month', c = '#s-planv [data-give="' + k + '"]';
          if (!(await g.$(c))) bad.push(gt + '「できました」の札が出ない'); else {
            await g.click(c); await look('印刷（' + k + '）', '#plSheet');
            if ((await g.getAttribute('[data-pk="' + k + '"]', 'aria-checked')) !== 'true' || (await g.$$('#plSheet [data-pk]')).length !== 5) bad.push(gt + '印刷の形が5つ出ない・札で選んだ形になっていない');
            const [w] = await Promise.all([g.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), g.click('#plGoPrint')]); if (w) await w.close();
            await g.click('#plSheet [data-x]'); await g.waitForTimeout(400); await g.evaluate(() => IPPlan.view()); await g.waitForTimeout(200); if (await g.$(c)) bad.push(gt + '刷ったのに、札が消えない');
          }
        }
        if (pv === 'hplan&state=lock' && !(await g.$('.pl-lockbar [data-honnyubu]'))) bad.push(gt + 'やめた人に、本入部への入口が出ない');
      }
      if (pv === 'planv&print=paid') {   // 買ったあと：期間をえらぶ → 印刷ページを開く
        await g.click('#plPrint'); await g.waitForTimeout(400); await g.click('[data-pk="range"]'); await g.waitForTimeout(200);
        if (!(await g.$('#plPa')) || !(await g.$('#plPb')) || !(await g.$('#plGoPrint'))) bad.push(gt + '買ったあとの印刷：期間の選ぶ所か、開くボタンが無い');
        for (const m of await g.evaluate(LOOKS, '#plSheet')) bad.push(gt + '印刷（買ったあと）：' + m);
      }
      if (pv === 'camp&plan=1&day=3') {   // 今日の計画：やった印
        const b0 = '#plToday [data-ck]:not([aria-pressed="true"])';
        if (!(await g.$(b0))) bad.push(gt + '今日の計画に、やった印のボタンが出ていない');
        else { await g.click(b0); await g.waitForTimeout(200); if ((await g.$$('#plToday [data-ck][aria-pressed="true"]')).length < 2) bad.push(gt + 'やった印を押しても付かない'); }
        if (!/計画/.test(await g.textContent('.c-ring'))) bad.push(gt + '輪の目標が、今日の計画の時間になっていない');
        for (const m of await g.evaluate(LOOKS, '#plToday')) bad.push(gt + '今日の計画：' + m);
      }
      if (pv === 'camp&plan=1&lock=1&day=14&tab=plan' && (!(await g.$('.pl-tease [data-honnyubu]')) || (await g.$$('.pl-tease li')).length !== 3)) bad.push(gt + '1/7 からの計画のタブに、「あなたの次の2週間」が出ない');
      if (pv === 'camp&plan=1&lock=1&day=14') {   // 1/7 から：見えるが開けない
        await g.click('#plToday [data-plan="lock"]'); await g.waitForTimeout(200);
        if (await g.$('#s-planv.on')) bad.push(gt + '鍵の計画が開いてしまう');
      }
      if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'ippan-real-pv-' + pv.replace(/\W/g, '') + '-' + width + '-' + theme + '.png'), fullPage: true });
      for (const e of gerrs) bad.push(gt + 'エラー ' + e);
      await g.close();
    }

    // 家勉部の有料講座のページ（/app/ippan/kouza/。ログインなしで開ける）：一覧・紹介（ふだん・案つき）・特商法（2026/12/21）
    for (const q0 of ['', '?an=1', '?c=honnyubu', '?c=honnyubu&an=1', '?c=daigaku', '?c=ckyotsu', 'OPEN?c=daigaku', 'OPEN?c=mhou', 'OPEN?c=dshi', '?c=kobun', '?c=kobun&an=1', '?c=sugaku', '?c=sugaku&an=1', '?c=sugaku1a&an=1', '?c=rika&an=1', '?c=butsuri', '?c=seibutsu', '?c=shakai', '?c=nihonshi', '?c=rinri', '?c=chugaku', '?c=chu2', '?c=chuset', 'READY?c=sugaku', 'READY?c=kagaku', 'READY?c=kobun', 'READY', 'tokushoho.html', 'tokushoho.html?an=1', 'OPEN', 'OPEN?c=honnyubu', 'OPEN?c=kobun', 'pamphlet/?mekuri=1&c=sugaku']) {   // OPEN は受付中（サーバーが受付中と返す）
      const rdy = q0.startsWith('READY'), open = rdy || q0.startsWith('OPEN'), q = q0.replace(/^(OPEN|READY)/, '');   // READY は、買った人の部屋も開いた後
      const g = await b.newPage({ viewport: { width, height: 1400 } });
      const gerrs = []; g.on('pageerror', e => gerrs.push(e.message));
      await g.route('https://thinking-online.com/**', r => {
        const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html';
        if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' });
      });
      await g.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
      if (open) await g.route('**/.netlify/functions/ippan', r => r.fulfill({ json: { open: { honnyubu: true, kobun: true, sugaku: true, rika: true, daigaku: true }, room: rdy ? { kobun: true, sugaku1a: true, sugaku2bc: true, sugaku3: true, butsurik: true, kagakuk: true, seibutsuk: true, chigakuk: true, butsuri: true, kagaku: true, seibutsu: true } : {} } }));
      await g.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, theme);
      await g.goto('https://thinking-online.com/app/ippan/kouza/' + q); await g.waitForTimeout(250);
      if (open && q !== '?c=daigaku' && q.startsWith('?c=') && !(await g.$('.kz-bar a.t-btn[href*="kouza="], .kz-bar a.t-btn[href="#kzSubs"]'))) bad.push('講座のページ（受付中 ' + q + '）：申し込むボタンが出ていない');
      const gt = '講座のページ（' + (open ? '受付中・' : '') + (q || '一覧') + '）' + width + 'px・' + (theme === 'light' ? '昼' : '夜') + '：';
      const x = await g.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (x > 0) bad.push(gt + '画面が横に ' + x + 'px はみ出している');
      for (const d of await g.$$('details')) await d.evaluate(e => { e.open = true; });   // よくある質問は開いて調べる
      if (await g.$('.kz-bar')) {   // 下に固定の申込は別に調べ、そのあと流れの中に置いて本文を調べる（固定の帯と本文が重なって見えるのは正しい）
        for (const m of await g.evaluate(LOOKS, '.kz-bar')) bad.push(gt + '下の申込：' + m);
        await g.addStyleTag({ content: '.kz-bar{position:static!important}' });
      }
      if (q.startsWith('pamphlet/')) {   // めくって読むパンフレット：まわりのボタンと、もくじ（紙面は scripts/pamphlet.mjs、めくる動きは check-mekuri.mjs が見る）
        for (const x of ['.mq-top', '.mq-bot']) for (const m of await g.evaluate(LOOKS, x)) bad.push(gt + m);
        await g.click('.mq-no'); for (const m of await g.evaluate(LOOKS, '.mq-toc')) bad.push(gt + 'もくじ：' + m);
        for (const e of gerrs) bad.push(gt + 'エラー ' + e); await g.close(); continue;
      }
      for (const m of await g.evaluate(LOOKS, 'main')) bad.push(gt + m);
      // 大きな絵と、次の文字・カードの間（塾長 2026/12/22：文字と写真の合間がなくて、プロが作ったように見えない）
      for (const m of await g.evaluate(() => [...document.querySelectorAll('.kz-kv')].map(k => { const n = k.nextElementSibling; return n ? Math.round(n.getBoundingClientRect().top - k.getBoundingClientRect().bottom) : 99; }).filter(d => d < 20))) bad.push(gt + '大きな絵と、下の文字の間が ' + m + 'px しかない（20px 以上あける）');
      const shut = !open && /daigaku|ckyotsu/.test(q), hid = shut || q === '?c=daigaku';   // 学部を選ぶ画面：申込のボタンと値段は、学部を選んだ後に出す
      if (shut && await g.evaluate(() => /学部別|39,800/.test(document.body.innerText))) bad.push(gt + '受付のスイッチの前に、大学・学部別が出ている');
      if (hid && !shut && (await g.$$('.kd-p')).length !== 20) bad.push(gt + '20の学部・日程が並んでいない');
      if (!/mhou|dshi|tokushoho/.test(q) && !(open && /daigaku/.test(q)) && await g.evaluate(() => /39,800/.test(document.body.innerText))) bad.push(gt + '一覧などに 39,800 円が出ている（値段は学部の中身のあと）');
      for (const m of await g.$$eval('img', a => a.filter(i => { i.loading = 'eager'; return !i.getAttribute('src'); }).length ? ['絵のアドレスが空'] : [])) bad.push(gt + m);
      if (q.startsWith('?c=') && !hid && !(await g.$('.kz-bar .t-btn'))) bad.push(gt + '下に申込のボタンが出ていない');
      if (q.startsWith('?c=') && !q.includes('an=1') && (await g.$('.kz-an'))) bad.push(gt + 'ふだんの見え方に「案」が出ている');
      if (process.env.SHOTS) await g.screenshot({ path: path.join(process.env.SHOTS, 'kouza-' + (rdy ? 'ready-' : open ? 'open-' : '') + (q.replace(/\W/g, '') || 'list') + '-' + width + '-' + theme + '.png'), fullPage: true });
      for (const e of gerrs) bad.push(gt + 'エラー ' + e);
      await g.close();
    }

  }
  for (const k of ['day&a=3&b=3', 'range&a=0&b=14', 'all&a=0&b=14', 'all&m=h', 'range&m=h&a=0&b=13', 'day&m=h&a=2&b=2', 'week&m=h&state=sun&ws=2027-01-18', 'week&m=h&ws=2027-01-04', 'month&m=h&state=month&ym=2027-01', 'month&m=h&ym=2027-02']) {   // 計画の印刷ページ（見本）：A4 1枚に収まる
    const q = await b.newPage({ viewport: { width: 820, height: 1200 } });
    const qe = []; q.on('pageerror', e => qe.push(e.message));
    await q.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); });
    await q.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await q.goto('https://thinking-online.com/app/ippan/print.html#t=pv&k=' + k); await q.waitForTimeout(300);
    // 紙に出した時：画面の幅に関係なく、紙の左上にぴったり・A4 の大きさ・地の色なし（2026/12/23：広い画面で開くと、画面用の余白が残って紙がずれていた）
    { const v = q.viewportSize(); for (const w of [390, 1440]) { await q.setViewportSize({ width: w, height: 900 }); await q.waitForTimeout(150); await q.emulateMedia({ media: 'print' });
      const r = await q.evaluate(() => [...document.querySelectorAll('.pp-page')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width), Math.round(b.height), getComputedStyle(e).backgroundColor].join(); }));
      if (!r.length || r.some(x => x !== '0,794,1123,rgba(0, 0, 0, 0)')) bad.push('印刷ページ ' + k + '（画面 ' + w + 'px から）：紙に合っていない ' + r[0]);
      await q.emulateMedia({ media: 'screen' }); } await q.setViewportSize(v); await q.waitForTimeout(150); }
    const over = await q.evaluate(() => { const ps = [...document.querySelectorAll('.pp-page')]; if (!ps.length) return 'no'; return ps.some(p => [...p.querySelectorAll('*')].some(c => c.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom + 1)) ? 'over' : ''; });
    if (over === 'no') bad.push('印刷ページ（' + k + '）：中身が出ていない');
    if (over === 'over') bad.push('印刷ページ（' + k + '）：A4 からはみ出している');
    for (const e of qe) bad.push('印刷ページ（' + k + '）：エラー ' + e);
    await q.close();
  }
  for (const k of ['day&a=3&b=3', 'range&a=0&b=14', 'week&m=h&state=sun&ws=2027-01-18']) {   // スマホ：ページの中で PDF を作って「共有」に渡す（2026/12/23：iPhone で window.print が動かなかった）
    const c = await b.newContext({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 844 } });
    const q = await c.newPage(), t = 'スマホの印刷（' + k + '）：';
    await q.route('https://thinking-online.com/**', r => { const f = ROOT + new URL(r.request().url()).pathname; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.css') ? 'text/css' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webp') ? 'image/webp' : 'text/html' }); });
    await q.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await q.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window._pdf = d.files[0]; }; window.print = () => { window._print = 1; }; });
    try {
      await q.goto('https://thinking-online.com/app/ippan/print.html#t=pv&k=' + k);
      await q.waitForFunction(() => document.querySelector('.pp-page') && !document.getElementById('ppGo').disabled, null, { timeout: 60000 });
      await q.click('#ppGo'); await q.waitForTimeout(100);
      const o = await q.evaluate(async () => ({ p: window._print, n: window._pdf && window._pdf.name, k: window._pdf && window._pdf.size, t: window._pdf ? await window._pdf.slice(0, 300).text() : '', pages: document.querySelectorAll('.pp-page').length }));
      if (o.p || !o.n || !/\.pdf$/.test(o.n) || !o.t.startsWith('%PDF') || !o.t.includes('/Count ' + o.pages + ' ') || o.k < 60000 * o.pages) bad.push(t + 'PDF が「共有」に渡っていない ' + JSON.stringify([o.p, o.n, o.k, o.pages]));
      for (const m of await q.evaluate(LOOKS, '#ppBar')) bad.push(t + m);
    } catch (e) { bad.push(t + e.message.split('\n')[0]); }
    await c.close();
  }
  await b.close();
  const k = await kk; if (k.ng) bad.push(k.out.trim()); else console.log(k.out.trim());
  if (bad.length) { console.log('見た目の正：直す所があります'); bad.forEach(x => console.log(' - ' + x)); process.exit(1); }
  console.log('見た目の正：OK（見本帳 390px・320px・昼・夜、色の直書き ' + files.length + 'ファイル）');
})();
