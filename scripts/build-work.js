#!/usr/bin/env node
/*
 * 本番の依頼ボード（/app/work/）を、見本からそのまま作る。
 *
 *   元:   preview/frgm5syfp9/_src/work.html（見本。作り物の依頼が入っている）
 *   出力: app/work/index.html（LINEでログインしたスタッフの、本物の依頼を出す）
 *
 * 見た目と動きは見本のまま。変えるのは2つだけ。
 *   1. 見本のデータ（DEMO< から >DEMO までの間）を全部はずす
 *   2. DEMO の印を false にする（ログインして、データベースから読む）
 *
 * 使い方: node scripts/build-work.js
 * 見本（_src/work.html）を直したら、build-preview.js と一緒にこれも実行してから commit する。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'preview', 'frgm5syfp9', '_src', 'work.html');
const OUT = path.join(ROOT, 'app', 'work', 'index.html');

let s = fs.readFileSync(SRC, 'utf8');
const flag = "var DEMO = true;   /*@real: var DEMO = false;*/";
if (s.split(flag).length !== 2) throw new Error('見本の中に、DEMO の印が見つかりません');
s = s.replace(flag, 'var DEMO = false;');
const n = (s.match(/\/\*DEMO<\*\//g) || []).length;
if (n < 2 || n !== (s.match(/\/\*>DEMO\*\//g) || []).length) throw new Error('見本のデータの囲み（DEMO< と >DEMO）の数が合いません');
s = s.replace(/\/\*DEMO<\*\/[\s\S]*?\/\*>DEMO\*\//g, '');
s = s.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
if (/demoBoard|DEMO_ME/.test(s)) throw new Error('見本のデータが残っています');

const html = '<!doctype html>\n<html lang="ja">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
  '<meta name="robots" content="noindex,nofollow">\n' +
  '<title>THINKING 依頼ボード</title>\n</head>\n<body>\n' + s + '</body>\n</html>\n';
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('本番の依頼ボードを作りました: app/work/index.html （' + Math.round(Buffer.byteLength(html) / 1024) + 'KB）');
