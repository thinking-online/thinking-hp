// 学部別講座の1冊の画面に出す「何問・約何分」の表（app/ippan/gakubu-su.js）を、置き場の全部の単元から作る。2026/12/28
// 使い方：node scripts/kouza-room/su.mjs 単元の JSON を置くフォルダ（無い物は置き場から取る。鍵は環境のプロキシが付ける）
// 数え方は gakubu-tan.js の su() の1か所だけ。中身（問題）は書かない。部屋の単元や問題の数を変えた時は、作り直す（古い部屋は、画面が自動で「何問」だけにもどす）
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..'), O = process.argv[2]; if (!O) { console.log('フォルダを書いてください'); process.exit(1); } fs.mkdirSync(O, { recursive: true });
await import('../../app/ippan/daigaku.js');
globalThis.window = globalThis; globalThis.document = { addEventListener() {} }; (0, eval)(fs.readFileSync(path.join(ROOT, 'app/ippan/gakubu-tan.js'), 'utf8'));
const get = p => new Promise(ok => { const f = path.join(O, p.replace(/\//g, '_')); if (fs.existsSync(f)) return ok(JSON.parse(fs.readFileSync(f))); execFile('curl', ['-s', '-m', '30', '-H', 'apikey: d', '-H', 'Authorization: Bearer d', 'https://kfjewvmwflpusoofigsj.supabase.co/storage/v1/object/kouza/' + p], { maxBuffer: 5e7 }, (e, o) => { try { const j = JSON.parse(o); if (j.error || j.statusCode) return ok(null); fs.writeFileSync(f, o); ok(j); } catch { ok(null); } }); });
const R = DAIGAKU.sets.flatMap(s => s.rooms.map(r => r.id)), out = {}, q = [...R], ng = [];
await Promise.all(Array.from({ length: 12 }, async () => { while (q.length) { const id = q.shift(), ix = await get(id + '/index.json'); if (!ix) { ng.push(id); continue; } const a = []; for (let i = 0; i < ix.units.length; i++) { const x = await get(id + '/' + i + '/unit.json'); if (!x) { a.length = 0; ng.push(id + '/' + i); break; } a.push(GakubuTan.su(x).join(':')); } if (a.length) out[id] = a.join(','); } }));
fs.writeFileSync(path.join(ROOT, 'app/ippan/gakubu-su.js'), '/* 学部別講座の単元ごとの [答える所:めやすの分]。scripts/kouza-room/su.mjs が作る（手で直さない） */\nwindow.GAKUBU_SU = {\n' + R.filter(id => out[id]).map(id => "  '" + id + "': '" + out[id] + "'").join(',\n') + '\n};\n');
console.log('部屋', Object.keys(out).length, '/', R.length, ng.length ? '読めなかった物 ' + ng.join(' ') : '');
