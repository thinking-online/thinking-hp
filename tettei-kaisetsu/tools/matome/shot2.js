// まとめ v2 の画像を撮って調べる（v5_shot.js を強くしたもの）。
// node shot2.js <cards.html> <out_dir> <check.json> [ids...]
// 1文字ずつの位置から「行」を出し、次を失敗にする：
//  ・短い言葉（12字以下のまとまり）やラベル・箱の中の文字が2行以上
//  ・単語の途中の改行（Intl.Segmenter の単語の切れ目でない所、数字と単位・英数字どうしの間）
//  ・最後の行が1〜2字だけ
//  ・はみ出し、重なり、色の差3未満、最小の文字（不透明な文字で、note の本文幅343pxで11px未満）
const {chromium} = require('playwright');
const fs = require('fs');
(async () => {
  const [html, outDir, outJson, ...only] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1280, height: 900}, deviceScaleFactor: 2});
  await p.goto('file://' + html);
  await p.waitForSelector('body[data-ready]', {state: 'attached', timeout: 30000});
  await p.waitForTimeout(800);
  const res = await p.evaluate((only) => {
    const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]) };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
    const hexrgb = h => { h = h.replace('#', ''); return `rgb(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)})` };
    const seg = new Intl.Segmenter('ja', {granularity: 'word'});
    const LABEL = '.box,.gc,.gh,.yr,.mchip,.pill,.chip,.seg,.m,.m2,td.v,td.lab,th,.dl,.v,.tag,.nw,.num,.lab1,.vs,.cap1';
    const out = [];
    for (const card of document.querySelectorAll('.card')) {
      if (only.length && !only.includes(card.id)) continue;
      const cr = card.getBoundingClientRect();
      const issues = [];
      let minFont = 999, minFontEl = '', minRatio = 99, minRatioEl = '';
      const opac = e => { let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o };
      const bgOf = e => { for (let x = e; x; x = x.parentElement) { if (x.dataset && x.dataset.bg) return hexrgb(x.dataset.bg); const bc = getComputedStyle(x).backgroundColor; if (bc && !/rgba\(0, 0, 0, 0\)|transparent/.test(bc) && !/rgba\([^)]*, 0\)$/.test(bc)) return bc; if (x === card) break } return 'rgb(255,255,255)' };
      const blockOf = n => { let x = n.parentElement; while (x && x !== card && getComputedStyle(x).display.startsWith('inline') && getComputedStyle(x).display !== 'inline-block' && getComputedStyle(x).display !== 'inline-flex') x = x.parentElement; return x };
      // 1文字ずつ
      const blocks = new Map();
      const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let n;
      while ((n = tw.nextNode())) {
        if (n.nodeType === 1) { if (n.tagName === 'BR') { const bb = blockOf(n); if (blocks.has(bb)) blocks.get(bb).push({ch: ' ', top: null}) } continue }
        if (!n.textContent.trim()) continue;
        const el = n.parentElement; if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') continue;
        if (el.closest('svg,.mihon,script,style')) continue;
        const blk = blockOf(n);
        if (!blocks.has(blk)) blocks.set(blk, []);
        const arr = blocks.get(blk);
        const r = document.createRange();
        for (let i = 0; i < n.textContent.length; i++) {
          const ch = n.textContent[i];
          r.setStart(n, i); r.setEnd(n, i + 1);
          const rs = [...r.getClientRects()].filter(x => x.width > 0.5);
          if (!rs.length) { if (/\s/.test(ch)) arr.push({ch: ' ', top: null}); continue }
          const q = rs[rs.length - 1];
          arr.push({ch, top: q.top, bottom: q.bottom, h: q.height});
        }
        // 文字の大きさ・色
        const cs = getComputedStyle(el), fsz = parseFloat(cs.fontSize), label = (el.className || el.tagName) + '「' + el.textContent.trim().slice(0, 16) + '」';
        const o = opac(el);
        if (o > .99) {
          if (fsz < minFont) { minFont = fsz; minFontEl = label }
          const rr = ratio(cs.color, bgOf(el)); if (rr < minRatio) { minRatio = rr; minRatioEl = label } if (rr < 3) issues.push('色の差' + rr.toFixed(2) + '：' + label)
        }
        const er = el.getBoundingClientRect();
        if (er.left < cr.left - 1 || er.right > cr.right + 1 || er.bottom > cr.bottom + 1) issues.push('画像の外にはみ出し：' + label);
        if (el.scrollWidth > el.clientWidth + 1 && !cs.display.startsWith('inline')) issues.push('箱からはみ出し：' + label);
      }
      for (const [blk, arr] of blocks) {
        const cs = arr.filter(c => c.top !== null);
        if (!cs.length) continue;
        // 行に分ける
        const lines = []; let cur = null;
        arr.forEach((c, i) => { if (c.top === null) return; if (!cur || c.top > cur.bottom - c.h * .5) { cur = {start: i, bottom: c.bottom, n: 0}; lines.push(cur) } cur.n += c.ch.trim() ? 1 : 0; cur.bottom = Math.max(cur.bottom, c.bottom) });
        if (lines.length < 2) continue;
        const s = arr.map(c => c.ch).join('');
        const label = (blk.className || blk.tagName) + '「' + s.trim().slice(0, 18) + '」';
        const total = s.replace(/\s/g, '').length;
        const isLabel = blk.matches(LABEL) || blk.closest(LABEL);
        if (total <= 12 || isLabel) { issues.push('短い言葉・ラベルが' + lines.length + '行：' + label); continue }
        const bounds = new Set([0]); for (const g of seg.segment(s)) { bounds.add(g.index); bounds.add(g.index + g.segment.length) }
        for (const L of lines.slice(1)) {
          let k = L.start; while (k < s.length && s[k] === ' ') k++;
          let j = L.start - 1; while (j >= 0 && s[j] === ' ') j--;
          if (j < 0) continue;
          const a = s[j], c = s[k] || '';
          const ws = s[L.start - 1] === ' ' || s[L.start] === ' ';
          let bad = '';
          if (!ws && !bounds.has(k) && !bounds.has(j + 1)) bad = '単語の途中';
          if (/[0-9０-９,.]/.test(a) && /[0-9０-９A-Za-z年度問語分秒字点人%％ページ]/.test(c)) bad = '数字と単位の間';
          if (/[A-Za-z]/.test(a) && /[A-Za-z]/.test(c) && !ws) bad = '英単語の途中';
          if (/[約第全各]/.test(a)) bad = '「' + a + '」の後';
          if (/(大問|設問|段落|発話|第)$/.test(s.slice(Math.max(0, j - 1), j + 1)) && /^[IVX0-9０-９(（]/.test(c)) bad = '「大問IV」などの途中';
          if (/[0-9]/.test(a) && c === '(' && !ws) bad = '番号とかっこの間';
          if (bad) issues.push(bad + 'で改行（' + s.slice(Math.max(0, j - 5), j + 1) + '／' + s.slice(k, k + 5) + '）：' + label);
        }
        lines.forEach((L, li) => { if (L.n <= 2) issues.push((li === lines.length - 1 ? '最後の行' : (li + 1) + '行目') + 'が' + L.n + '字だけ：' + label) });
        for (const L of lines.slice(1)) {
          let k = L.start; while (k < s.length && s[k] === ' ') k++;
          let j = L.start - 1; while (j >= 0 && s[j] === ' ') j--;
          if (j < 0) continue;
          const a = s[j], c = s[k] || '', c2 = s[k + 1] || '';
          if (/[のはがをにへとでもや]/.test(c) && /[)）A-Za-z0-9」』]/.test(a)) issues.push('記号・英数字と助詞の間で改行（' + s.slice(Math.max(0, j - 5), j + 1) + '／' + s.slice(k, k + 5) + '）：' + label);
          if (/[(（「『]/.test(a)) issues.push('かっこの直後で改行：' + label);
          if (a === '〜' || c === '〜') issues.push('「〜」の前後で改行（' + s.slice(Math.max(0, j - 5), j + 1) + '／' + s.slice(k, k + 5) + '）：' + label);
          { const o = s.lastIndexOf('（', j), oc = s.lastIndexOf('）', j), cl = s.indexOf('）', k);
            if (o >= 0 && o > oc && cl > 0 && cl - o <= 12) issues.push('短いかっこの中で改行（' + s.slice(o, cl + 1) + '）：' + label); }
          if (/[のはがをにへとで]/.test(c) && !/[぀-ゟ一-鿿ァ-ヿ]/.test(c2)) issues.push('助詞だけが次の行に：' + label);
        }
      }
      // 箱・ラベル全体で1行か（中の span が縦に積まれて「条件を／書く」になっていないか）。番号 .n と、わざと積む .stackok は除く
      for (const e of card.querySelectorAll('.box,.gc,.gh,.mchip,.pill,.chip,.yr,.tag,.dl,.lab1,.vs,.pl,.pr')) {
        if (e.closest('.stackok')) continue;
        const tops = [];
        const w2 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t;
        while ((t = w2.nextNode())) { if (!t.textContent.trim() || t.parentElement.closest('.n,svg')) continue; const r = document.createRange(); r.selectNodeContents(t); for (const q of r.getClientRects()) if (q.width > 1) tops.push([q.top, q.bottom]) }
        tops.sort((a, b) => a[0] - b[0]);
        let L = 0, bot = -1e9; for (const [tp, bt] of tops) { if (tp > bot - (bt - tp) * .5) { L++; } bot = Math.max(bot, bt) }
        if (L > 1) issues.push('箱・ラベルの文字が' + L + '行：' + e.className + '「' + e.textContent.trim().slice(0, 16) + '」');
        { const er = e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e); const cr2 = [...rg.getClientRects()].filter(q => q.width > 1);
          if (e.scrollWidth > e.clientWidth + 1 || cr2.some(q => q.left < er.left - 1 || q.right > er.right + 1)) issues.push('箱・ラベルの文字が箱からはみ出し：' + e.className + '「' + e.textContent.trim().slice(0, 16) + '」'); }
      }
      // 文字が箱の縁に当たっていないか（左右の余白 8px 未満）
      for (const e of card.querySelectorAll('.box,.gc,.mchip,.pill,.chip,.yr,.seg,.tile,.note,.tx[data-hd],.qa .tx,.def .tx,.step .tx,.yb,.band,.pl,.pr')) {
        const er = e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e);
        const rs = [...rg.getClientRects()].filter(q => q.width > 1 && q.height > 1 && q.width < er.width - 0.5);
        if (!rs.length) continue;
        const l = Math.min(...rs.map(q => q.left)) - er.left, r = er.right - Math.max(...rs.map(q => q.right));
        if (l < 8 || r < 8) issues.push('文字が箱の縁に近い（左' + Math.round(l) + 'px・右' + Math.round(r) + 'px）：' + e.className + '「' + e.textContent.trim().slice(0, 14) + '」');
      }
      // 同じ列の箱：左右の余白が、列のほかの箱（中央値）の半分以下になっていないか／右端がそろっているか
      { const sideGap = (e) => { const er = e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e);
          const rs = [...rg.getClientRects()].filter(q => q.width > 1 && q.height > 1 && q.width < er.width - 0.5); if (!rs.length) return null;
          return Math.min(Math.min(...rs.map(q => q.left)) - er.left, er.right - Math.max(...rs.map(q => q.right))) };
        for (const sel of ['.def>.box', '.def>.tx', '.qa>.box', '.qa>.tx', '.step>.box', '.step>.tx', '.pick>.pl', '.pick>.pr', '.tl3>.tile']) {
          const els = [...card.querySelectorAll(sel)]; if (els.length < 2) continue;
          const cols = {}; for (const x of els) { const k = Math.round(x.getBoundingClientRect().left / 4); (cols[k] = cols[k] || []).push(x) }
          for (const col of Object.values(cols)) { if (col.length < 2) continue;
            const rights = col.map(x => x.getBoundingClientRect().right); if (Math.max(...rights) - Math.min(...rights) > 2) issues.push('同じ列で箱の右端がそろっていない（' + sel + '：' + Math.round(Math.max(...rights) - Math.min(...rights)) + 'px）');
            if (/\.tx$/.test(sel)) continue;
            const gs = col.map(sideGap); const v = gs.filter(g => g !== null).sort((a, b) => a - b); if (v.length < 2) continue; const med = v[Math.floor(v.length / 2)];
            col.forEach((x, i) => { if (gs[i] !== null && gs[i] < med * 0.5) issues.push('箱の左右の余白が同じ列のほかの箱の半分以下（' + Math.round(gs[i]) + 'px・列の中央値' + Math.round(med) + 'px）：' + sel + '「' + x.textContent.trim().slice(0, 12) + '」') }) } } }
      // 行の右の列と、下の注（.note）の右端がそろっているか
      { const nt = card.querySelector('.note'); if (nt) { const nr = nt.getBoundingClientRect().right;
          for (const sel of ['.pick>.pr', '.def>.tx', '.qa>.tx', '.step>.tx']) for (const x of card.querySelectorAll(sel)) { const d = Math.abs(x.getBoundingClientRect().right - nr); if (d > 2) { issues.push('右の列と下の注の右端がそろっていない（' + sel + '：' + Math.round(d) + 'px）'); break } } } }
      // 横に並んだタイルの大きい数字の高さがそろっているか
      { const rows = {}; for (const t of card.querySelectorAll('.tile')) { const b = t.querySelector('b'); if (!b) continue; const k = Math.round(t.getBoundingClientRect().top / 4); (rows[k] = rows[k] || []).push(b.getBoundingClientRect().top) }
        for (const r of Object.values(rows)) if (r.length > 1 && Math.max(...r) - Math.min(...r) > 4) issues.push('並んだタイルの大きい数字の高さがずれている（' + Math.round(Math.max(...r) - Math.min(...r)) + 'px）') }
      // 行ごとの左の箱の幅がそろっているか（.def・.qa・.step・.pick の左の箱）
      for (const sel of ['.def>.box', '.qa>.box', '.step>.box', '.pick>.pl']) {
        const ws = [...card.querySelectorAll(sel)].map(x => Math.round(x.getBoundingClientRect().width));
        if (ws.length > 1 && Math.max(...ws) - Math.min(...ws) > 2) issues.push('左の箱の幅がそろっていない（' + sel + '：' + Math.min(...ws) + '〜' + Math.max(...ws) + 'px）');
      }
      for (const e of card.querySelectorAll('.box,.tile,.seg,.chip,.row,.cell,.frame,.mchip,.gc')) {
        const r = e.getBoundingClientRect(), pr = e.parentElement.getBoundingClientRect();
        if (r.right > pr.right + 1 || r.left < pr.left - 1) issues.push('箱が親からはみ出し：' + (e.className) + '「' + e.textContent.trim().slice(0, 12) + '」');
      }
      const texts = [...card.querySelectorAll('*')].filter(e => [...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim()) && e.offsetParent !== null);
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i], c = texts[j];
        if (a.contains(c) || c.contains(a) || a.closest('.mihon') || c.closest('.mihon') || (a.closest('.ovl') && c.closest('.ovl'))) continue;
        const hit = [...a.getClientRects()].some(x => [...c.getClientRects()].some(y => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 4 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 4));
        if (hit) issues.push('文字が重なる：「' + a.textContent.trim().slice(0, 10) + '」と「' + c.textContent.trim().slice(0, 10) + '」');
      }
      if (cr.height / cr.width > 1.75) issues.push('縦÷横が1.75を超える（' + (cr.height / cr.width).toFixed(2) + '）');
      const at343 = Math.round(minFont * 343 / cr.width * 10) / 10;
      if (at343 < 11) issues.push('いちばん小さい文字が note の本文幅343pxで' + at343 + 'px（11px未満）：' + minFontEl);
      out.push({id: card.id, name: card.dataset.name, w: Math.round(cr.width), h: Math.round(cr.height), minFont, minFontAt343: at343, minFontEl, minRatio: Math.round(minRatio * 100) / 100, minRatioEl, issues});
    }
    return out;
  }, only);
  fs.mkdirSync(outDir, {recursive: true});
  for (const r of res) { await (await p.$('#' + r.id)).screenshot({path: outDir + '/' + r.name + '.png'}); }
  fs.writeFileSync(outJson, JSON.stringify(res, null, 1));
  console.log(res.map(r => `${r.name} ${r.w}x${r.h} 最小${r.minFont}px→343幅で${r.minFontAt343}px 色の差${r.minRatio} 問題${r.issues.length}` + (r.issues.length ? '\n   ' + r.issues.join('\n   ') : '')).join('\n'));
  await b.close();
})();
