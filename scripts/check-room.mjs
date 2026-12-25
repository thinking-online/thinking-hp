#!/usr/bin/env node
/* 自分専用の自習室リンク（/room/<鍵>。netlify/functions/room.mjs）：塾生・合宿の人・まとめた人・満員・1/7 の後を、にせのデータベースで確かめる。外には何も送らない。
   使い方：node scripts/check-room.mjs */
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x' });
const U = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'), K = n => String(n).repeat(32).slice(0, 32), REAL = Date.now; let NOW = Date.parse('2026-12-26T20:00:00+09:00'), live = 22, paid = [];
Date.now = () => NOW; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) process.exitCode = 1; };
const st = (n, o) => ({ person_id: U(n), room_key: K(n), status: 'enrolled', room_until: null, grade: '高2', pen_name: 'p', people: { name: 'み ほん' }, ...o });
const room = { meeting_id: 11, first_day: '2026-12-01', last_day: '2027-01-24', active: true }, cm = (n, o, i) => ({ member_id: U(n), code: 'W1000' + n % 10, pen_name: 'p', room_key: K(n), juku: false, mihon: false, ippan_members: { person_id: null, stopped: false, tester: false, ...i }, ...o });
const T = { students: [st(1), st(2, { status: 'left' }), st(3, { room_until: '2026-12-25' })], zoom_rooms: [room], zoom_links: [{ student_id: U(1), meeting_id: 11, join_url: 'https://zoom.test/juku1', zoom_rooms: room }], settings: [{ key: 'camp', value: { zoom: { now: 500, capacity: 500 } } }], kouza_orders: [],
  camp_members: [cm(4), cm(5, { juku: true }, { person_id: U(1) }), cm(6, {}, { stopped: true }), cm(7, { mihon: true }), cm(8, { juku: true }, { person_id: U(2) })],
  camp_links: [4, 5].map(n => ({ member_id: U(n), meeting_id: 11, join_url: 'https://zoom.test/camp' + n, revoked_at: n === 5 ? '2026-12-25' : null })) };
globalThis.fetch = async (url, init = {}) => { const u = new URL(url), t = u.pathname.replace('/rest/v1/', ''); if ((init.method || 'GET') !== 'GET' && !t.startsWith('rpc/')) throw new Error('書いた ' + t); if (t === 'rpc/camp_live') return Response.json({ all: live });
  if (t === 'kouza_orders') return Response.json(paid); if (!T[t]) { console.log('知らない表', t); return Response.json([]); }
  return Response.json(T[t].filter(r => [...u.searchParams].every(([k, v]) => { const x = /^(eq|lte|gte)\.(.*)$/.exec(v); if (!x || !(k in r)) return true; return x[1] === 'eq' ? String(r[k]) === x[2] : x[1] === 'lte' ? r[k] <= x[2] : r[k] >= x[2]; }))); };
const H = (await import('../netlify/functions/room.mjs')).default, go = async (k, ua = 'Mozilla') => { const r = await H(new Request('https://x.test/room/' + k, { headers: { 'user-agent': ua } }), { params: { key: k } }); return { s: r.status, to: r.headers.get('location'), t: r.status === 302 ? '' : /<h1>(.*?)<\/h1>/.exec(await r.text())[1] }; };
ok((await go(K(1))).to === 'https://zoom.test/juku1', '塾生：いつもの塾の専用 Zoom へ'); ok((await go(K(4))).to === 'https://zoom.test/camp4', '合宿の人：自分の専用 Zoom へ');
ok((await go(K(5))).to === 'https://zoom.test/juku1', '塾生と合宿をまとめた人：合宿でもらったリンクのままで、塾の Zoom へ（止めた W番号のリンクは使わない）');
ok(/openExternalBrowser=1/.test((await go(K(4), 'x Line/14')).to), 'LINE の中で開いた時は、ふだんのブラウザで開き直す');
for (const [k, m] of [[K(2), '退塾した人'], [K(3), '期限が過ぎた自習室だけの人'], [K(6), '止めた人'], [K(7), '見本'], [K(9), '知らない鍵'], ['../x', '形のちがう鍵']]) ok((await go(k)).s === 404, m + 'は入れない'); ok(!(await go(K(8))).to, '合宿とまとめた後に退塾した人は入れない');
const back = Date.now; NOW += 120e3; live = 460; ok((await go(K(4))).t === 'いま満員です' && (await go(K(1))).to, '満員の時：合宿の人は待つ・塾生は入れる（塾生の席を残す）'); live = 22;
NOW = Date.parse('2027-01-07T10:00:00+09:00'); let r = await go(K(4)); ok(r.s === 403 && !r.to && !/本入部/.test(r.t), '1/7 から：合宿だけの人は入れない'); ok((await go(K(1))).to, '1/7 からも、塾生は入れる');
Date.now = REAL; console.log(process.exitCode ? 'NGあり' : '自分専用のリンク：全部OK');
