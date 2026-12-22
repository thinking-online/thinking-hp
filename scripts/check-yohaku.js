#!/usr/bin/env node
/*
 * 余白しらべ：家勉部・合宿の画面で、文字が箱（カード・ボタン・札）のふちや区切り線に近すぎる所を見つける（塾長 2026/12/22）。
 *   node scripts/check-yohaku.js [320,390,1280] [dark|light] [写真を置くフォルダ]     ONLY=room,plan1 で画面をしぼる
 * カード（140×60px 以上）は左右 16px・上下 14px、札とボタンは左右 8px より近いと「直す所」。余白の決まりは thinking-ui.css の --pad など。
 * 画面を足したら P に1行。わざと近い物（飾りの見本・横に流れる棚・省略の「…」）は OK に書く。
 */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), W = (process.argv[2] || '320,390,1280').split(',').map(Number), TH = process.argv[3] || 'dark', SD = process.argv[4];
const P = [['hogo1','hogosha/?c=sugaku1a'],['hogo2','hogosha/?c=chuset'],['oya1','shiharai/?pv=open'],['oya2','shiharai/?pv=open&c=honnyubu&test=1'],['oya3','shiharai/?pv=thanks&c=honnyubu'],['oya4','shiharai/?pv=slow'],['oya5','shiharai/?pv=going&c=chuset&has=1'],['kzoya','pv=kouza&c=sugaku1a&st=applied&wait=oya'],['kzsent','pv=kouza&c=honnyubu&st=applied&sent=1'],['iri','pv=iri'],['hroom','pv=hplan&at=home'],['hroom-camp','pv=camp&day=14&plan=1&over=1&lock=1&honbu=1'],['iri-out','pv=iri&out=1'],['kzbu','pv=kouza&c=honnyubu&st=paid&back=1&camp=1'],['campjoin','pv=campjoin'],['apply','pv=apply'],['room','pv=camp&day=5&plan=1'],['room-pre','pv=camp&day=-1&tester=1'],['room-end','pv=camp&day=14'],['room-zero','pv=camp&day=5&zero=1'],
 ['ms','pv=camp&day=5&tab=ms'],['md','pv=camp&day=5&tab=md'],['words','pv=camp&day=5&tab=words'],['rank','pv=camp&day=5&tab=rank'],['rank-pref','pv=camp&day=5&tab=rank',"document.querySelector('[data-rk=pref]').click()"],['rank-ew','pv=camp&day=5&tab=rank',"document.querySelector('[data-rk=ew]').click()"],
 ['person','pv=camp&day=5&tab=rank',"document.querySelector('.c-rk li[data-cmp]').click()"],['share','pv=camp&day=5&tab=md',"document.querySelector('[data-cm=share]').click()"],['task','pv=camp&day=5&tab=ms',"document.querySelector('[data-cm=task]').click()"],
 ['plan0','pv=camp&day=5&tab=plan'],['plan1','pv=camp&day=5&plan=1&tab=plan'],['planmake','pv=plan'],['planv','pv=planv'],['tease','pv=camp&plan=1&lock=1&day=14&tab=plan'],['hsun','pv=hplan&state=sun'],['hprint','pv=hplan&state=month',"document.querySelector('#s-planv .pl-give').click()"],['hstart','pv=hplan&state=none&camp=1'],['hnew','pv=hplan&state=new',"document.querySelector('#plNext').click()"],['hplan','pv=hplan'],['hend','pv=hplan&state=end&camp=1'],['hnext','pv=hplan&state=end',"document.querySelector('[data-mk=next]').click()"],['hhome','pv=hplan&at=home'],['planguide','pv=planv',"document.querySelector('#s-planv [data-guide]').click();document.querySelector('[data-hq=\"1\"]').click()"],['planmat','pv=planv',"document.querySelector('[data-ptab=mat]').click();document.querySelector('[data-medit]').click()"],['planbuy','pv=planv&print=buy'],['planlock','pv=camp&plan=1&lock=1&day=14'],
 ['plus','pv=camp&day=5&tab=plus'],['own1','pv=camp&day=5&plan=1&tab=plus&own=one'],['own2','pv=camp&day=5&plan=1&tab=plus&own=part'],['own3','pv=camp&day=5&plan=1&tab=plus&own=many'],['own4','pv=camp&day=5&plan=1&tab=plus&own=part&ready=0'],['kznew','pv=kouza&c=sugaku1a&st=paid&back=1&own=part'],['kzslow','pv=kouza&c=sugaku1a&st=applied&wait=slow'],['chu1','pv=room&c=chu1&step=home&zero=1'],['try1','pv=tryv&c=nihonshi&step=end&open=1'],['try2','pv=tryv&c=kobun&step=end'],['chu2','pv=room&c=chu2&step=home'],['tango','pv=tango'],['tangolock','pv=tango&lock=1'],['akasheet','pv=tango',"[...document.querySelectorAll('.on button')].find(b=>b.textContent.trim()==='赤シート').click()"],['tangotest','pv=tango',"[...document.querySelectorAll('.on button')].find(b=>b.textContent.trim()==='テスト').click()"],['kouza','pv=kouza&c=sugaku&st=open'],['kouzapaid','pv=kouza&c=sugaku&st=paid'],['honnyubu','pv=kouza&c=honnyubu&st=open'],['honbu','pv=honbu'],['honbur','pv=honbu&step=reason'],['me','pv=me'],['home','pv=home'],['ev','pv=ev']];
const OK = /ip-qtop|ip-shelf|w-scr|w-sheet|pl-behind|t-tabbar|c-md |pl-dt|箱 li.me |箱 span.st|札 li|箱 li |ul\.tg-sheet \S+ 右11/;
const AUDIT = () => {
  const out = [], vis = e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && +c.opacity > .05; };
  const root = document.querySelector('.t-sheet.on') ? [...document.querySelectorAll('.t-sheet.on')].pop() : document.body;
  const clear = c => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
  const nm = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '');
  const boxOf = e => { for (; e && e !== root.parentElement; e = e.parentElement) { const c = getComputedStyle(e); const bd = parseFloat(c.borderLeftWidth) > 0 && !clear(c.borderLeftColor) && parseFloat(c.borderRightWidth) > 0; const bg = !clear(c.backgroundColor) || c.backgroundImage !== 'none'; const sh = /inset/.test(c.boxShadow); if ((bd || bg || sh) && c.display !== 'inline') return e; if (c.overflowX === 'auto' || c.overflowX === 'scroll') return null; } return null; };
  const agg = new Map(), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (!n.data.trim()) continue; const pe = n.parentElement; if (!pe || pe.closest('svg,script,style,option,[hidden]') || !pe.checkVisibility || !pe.checkVisibility() || !vis(pe)) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) { if (r.width < 2) continue; const b = boxOf(pe); 
      // 線との間
      let q = pe; for (let i = 0; i < 6 && q && q !== root; i++, q = q.parentElement) { const c = getComputedStyle(q), R = q.getBoundingClientRect(), fs = parseFloat(getComputedStyle(pe).fontSize), slack = Math.max(0, (r.height - fs) / 2);
        if (parseFloat(c.borderBottomWidth) > 0 && !clear(c.borderBottomColor)) { const d = R.bottom - r.bottom + slack; if (d < 9 && R.width > 120) out.push('線 ' + nm(q) + ' 下 ' + d.toFixed(0) + '「' + n.data.trim().slice(0, 14) + '」'); break; } }
      if (!b || b === document.body || b.classList.contains('ip-scr')) continue; const R = b.getBoundingClientRect(); const a = agg.get(b) || { l: 1e3, r: 1e3, t: 1e3, b: 1e3, x: n.data.trim().slice(0, 14) };
      const fs = parseFloat(getComputedStyle(pe).fontSize), sl = Math.max(0, (r.height - fs) / 2);
      if (r.left - R.left < a.l) a.x = n.data.trim().slice(0, 14);
      a.l = Math.min(a.l, r.left - R.left); a.r = Math.min(a.r, R.right - r.right); a.t = Math.min(a.t, r.top + sl - R.top); a.b = Math.min(a.b, R.bottom - r.bottom + sl); agg.set(b, a); } }
  for (const [b, a] of agg) { const R = b.getBoundingClientRect(); if (/auto|scroll/.test(getComputedStyle(b).overflowY) && b.scrollHeight > b.clientHeight + 1) a.b = 1e3;   /* 中でスクロールする箱の下は、切れていてよい */ if (R.width >= innerWidth - 2) { if (a.l < 15 || a.r < 15) out.push('画面のふち ' + nm(b) + ' 左' + a.l.toFixed(0) + ' 右' + a.r.toFixed(0) + '「' + a.x + '」'); continue; }
    const round = R.width < 72 && Math.abs(R.width - R.height) < 6, big = R.width >= 140 && R.height >= 60; if (round) { if (Math.min(a.l, a.r) < 4) out.push('丸 ' + nm(b) + ' ' + R.width.toFixed(0) + 'px 左' + a.l.toFixed(0) + ' 右' + a.r.toFixed(0) + '「' + a.x + '」'); continue; }
    const H = big ? 16 : 8, V = big ? 14 : 4; const bad = []; if (a.l < H - .6) bad.push('左' + a.l.toFixed(0)); if (a.r < H - .6) bad.push('右' + a.r.toFixed(0)); if (a.t < V - .6) bad.push('上' + a.t.toFixed(0)); if (a.b < V - .6) bad.push('下' + a.b.toFixed(0));
    if (bad.length) out.push((big ? '箱 ' : '札 ') + nm(b) + ' ' + R.width.toFixed(0) + 'x' + R.height.toFixed(0) + ' ' + bad.join(' ') + '「' + a.x + '」'); }
  return [...new Set(out)];
};
(async () => { const b = await chromium.launch(); const all = {};
  const jobs = []; for (const w of W) for (const [name, q, ev] of P) if (!process.env.ONLY || process.env.ONLY.split(',').includes(name)) jobs.push([w, name, q, ev]);
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) { const [w, name, q, ev] = jobs.shift();
    const g = await b.newPage({ viewport: { width: w, height: w > 800 ? 900 : 1500 } });
    await g.route('https://thinking-online.com/**', r => { const u = new URL(r.request().url()); let f = ROOT + u.pathname; if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      const x = path.extname(f); r.fulfill({ body: fs.readFileSync(f), contentType: { '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.jpg': 'image/jpeg' }[x] || 'text/html' }); });
    await g.addInitScript(t => { try { localStorage.setItem('tui_theme', t); } catch (e) {} }, TH);
    await g.goto('https://thinking-online.com/app/ippan/' + (/^(shiharai|hogosha)/.test(q) ? '' : '?') + q); await g.waitForTimeout(500); if (ev) { await g.evaluate(ev + ';0').catch(e => console.log(name, e.message.slice(0, 80))); await g.waitForTimeout(700); }
    for (const m of await g.evaluate(AUDIT)) { const k = m.replace(/「.*/, '').replace(/ \d+x\d+/, ''); (all[k] = all[k] || { m, at: [] }).at.push(name + w); }
    if (SD) await g.screenshot({ path: path.join(SD, name + '-' + w + '.png'), fullPage: !ev });
    await g.close(); } }));
  const bad = Object.keys(all).sort().filter(k => !OK.test(all[k].m));
  for (const k of bad) console.log(' - ' + all[k].m + '  @' + all[k].at.slice(0, 5).join(',') + (all[k].at.length > 5 ? '…' + all[k].at.length : ''));
  console.log(bad.length ? '余白：直す所があります' : '余白：OK（' + W.join('・') + 'px）');
  await b.close(); process.exit(bad.length ? 1 : 0); })();
