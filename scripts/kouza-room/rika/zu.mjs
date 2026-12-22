/* 図だけを（コマ送り・動く図の全部のコマも）1枚にならべて撮る。2026/12/22　使い方：node zu.mjs unit.json 出す.png（Q=1 で問題の図だけ＝答えを見ない担当に渡す） */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), [src, out] = process.argv.slice(2), R = 'file://' + path.join(path.dirname(new URL(import.meta.url).pathname), '../../../app/');
let h = ''; const box = (n, v) => { h += `<div><b>${n}</b>${v}</div>`; };
const walk = (b, q) => { if (Array.isArray(b)) return b.forEach(x => walk(x, q)); if (!b) return; if (b.k === 'fig') box(q, b.v); if (b.k === 'st') b.f.forEach((x, i) => box(`${q} 手順${i + 1}`, x.v)); if (b.k === 'mv') b.f.forEach((x, i) => box(`${q} 動${i + 1}`, x)); };
JSON.parse(fs.readFileSync(src)).forEach((u, i) => (process.env.Q ? ['q'] : ['q', 'h', 'see', 'sol', 'ans']).forEach(k => walk(u.m[k], i + 1)));
const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zu-')), 'a.html');
fs.writeFileSync(f, `<!doctype html><meta charset="utf-8">${['vendor/katex-0.16.22/katex.min.css', 'ui/thinking-ui.css', 'ippan/kouza-math.css'].map(x => `<link rel="stylesheet" href="${R}${x}">`).join('')}<body class="rm" style="background:var(--surface)"><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:end">${h}</div>`);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 500 } }); await p.goto(f.startsWith('/') ? 'file://' + f : f); await p.waitForTimeout(500); await p.screenshot({ path: out, fullPage: true }); await b.close();
