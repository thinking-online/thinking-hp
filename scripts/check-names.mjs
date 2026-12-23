// 自習室（Zoom）に出る名前を「番号＋ペンネーム」にそろえる所（netlify/lib/zoom-names.mjs・studyroom.mjs）を、にせのデータベースと Zoom で確かめる。
// 使い方：node scripts/check-names.mjs（外には何も送らない）
Object.assign(process.env, { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEY: 'x', ZOOM_CLIENT_ID: 'x', ZOOM_CLIENT_SECRET: 'x', ZOOM_ACCOUNT_ID: 'x' });
const R = (d, s = 200) => new Response(d == null ? null : JSON.stringify(d), { status: s });
let T, regs, sent, stops, keepsName, n = 0, names;
const reset = () => {
  regs = [{ id: 'a1', email: 't1001@students.thinking-online.com', name: 'T1001 本名 花子' }, { id: 'a2', email: 't1002@students.thinking-online.com', name: 'T1002 本名 次郎' }, { id: 'c1', email: 'w10001.99@camp.thinking-online.com', name: 'W10001 花子' }];
  T = { zoom_links: [{ student_id: 's1', meeting_id: 11, registrant_id: 'a1', join_url: 'u/a1', zname: null, reg_email: null, old_regs: [] }, { student_id: 's2', meeting_id: 11, registrant_id: 'a2', join_url: 'u/a2', zname: null, reg_email: null, old_regs: [] }],
    camp_links: [{ member_id: 'm1', meeting_id: 11, registrant_id: 'c1', join_url: 'u/c1', zname: null, reg_email: null, old_regs: [] }], zoom_rooms: [{ meeting_id: 11, first_day: '2026-12-01', last_day: '2099-01-01', active: true }],
    students: [{ person_id: 's1', code: 'T1001', pen_name: 'よるのとら', status: 'enrolled' }, { person_id: 's2', code: 'T1002', pen_name: null, status: 'enrolled' }], camp: [{ member_id: 'm1', code: 'W10001', pen: 'みかん' }], staff: [], staff_zoom: [], room_meetings: [] };
  sent = []; stops = []; keepsName = false; names = { on: true };
};
const todo = only => [...T.zoom_links.map(l => { const s = T.students.find(x => x.person_id === l.student_id); return { tbl: 'zoom_links', owner: l.student_id, ...l, code: s.code, pen: s.pen_name || '塾生' }; }), ...T.camp_links.map(l => { const s = T.camp.find(x => x.member_id === l.member_id); return { tbl: 'camp_links', owner: l.member_id, ...l, code: s.code, pen: s.pen }; })]
  .filter(t => t.zname !== t.code + ' ' + t.pen && (!only || only.includes(t.code)));
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), m = init.method || 'GET', b = init.body && String(init.body)[0] === '{' ? JSON.parse(init.body) : null;
  if (u.host === 'zoom.us') return R({ access_token: 't', expires_in: 3600 });
  if (u.host === 'api.zoom.us') {
    if (m === 'POST') { sent.push(b); const nm = b.first_name + ' ' + b.last_name; let r = regs.find(x => x.email === b.email); if (r) { if (!keepsName) r.name = nm; } else regs.push(r = { id: 'n' + ++n, email: b.email, name: nm }); return R({ registrant_id: r.id, join_url: 'u/' + r.id }, 201); }
    if (m === 'PUT') { stops.push(...b.registrants); return R(null, 204); }
    return R({ registrants: regs.map(r => { const i = r.name.indexOf(' '); return { id: r.id, email: r.email, first_name: r.name.slice(0, i), last_name: r.name.slice(i + 1), join_url: 'u/' + r.id }; }) });
  }
  const t = u.pathname.replace('/rest/v1/', ''), q = u.searchParams;
  if (t === 'settings') return R([{ value: { enabled: true, names } }]);
  if (t === 'rpc/zoom_name_todo') return R(todo(b.p_only)); if (t.startsWith('rpc/')) return R([]);
  const rows = (T[t] || []).filter(r => [...q].every(([k, v]) => { const x = /^(eq|is)\.(.*)$/.exec(v); return !x || ['select', 'order'].includes(k) || String(r[k]) === x[2]; }));
  if (m === 'PATCH') { rows.forEach(r => Object.assign(r, b)); return R(null, 204); }
  if (m === 'DELETE') { T[t] = T[t].filter(r => !rows.includes(r)); return R(null, 204); }
  if (m === 'POST') { T[t].push(b); return R([b], 201); }
  return R(rows);
};
const { syncNames } = await import(new URL('../netlify/lib/zoom-names.mjs', import.meta.url).href), { tick } = await import(new URL('../netlify/lib/studyroom.mjs', import.meta.url).href), Z = await import(new URL('../netlify/lib/zoom.mjs', import.meta.url).href);
let ng = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) { ng++; process.exitCode = 1; } }, L = id => T.zoom_links.find(l => l.student_id === id), nameOf = id => regs.find(r => r.id === id).name;

reset(); names = undefined; ok((await syncNames()).skip === 'off' && !sent.length, 'スイッチが無い間：何もしない');
reset(); names = { on: ['T1001'] }; let r = await syncNames(); ok(r.same === 1 && sent.length === 1 && nameOf('a1') === 'T1001 よるのとら' && nameOf('a2').includes('本名'), '試し：書いた番号の人だけ直る');
reset(); r = await syncNames(); ok(r.same === 3 && !r.failed && nameOf('a1') === 'T1001 よるのとら' && nameOf('a2') === 'T1002 塾生' && nameOf('c1') === 'W10001 みかん', '全員：番号＋ペンネーム。ペンネームが無い塾生は「塾生」（本名は使わない）');
ok(L('s1').join_url === 'u/a1' && T.camp_links[0].join_url === 'u/c1' && regs.length === 3, 'リンクは同じまま・登録も増えない（出し直したリンクの合宿生も）');
sent = []; r = await syncNames(); ok(!sent.length && r.left === 0, '次の回：もう直した人には何もしない');
T.students[0].pen_name = 'ひるのとら'; await syncNames(); ok(nameOf('a1') === 'T1001 ひるのとら', 'ペンネームを変えた人：次の見回りで直る');
reset(); keepsName = true; r = await syncNames(); const a = L('s1'), old = a.old_regs[0];
ok(r.fresh === 3 && a.registrant_id !== 'a1' && nameOf(a.registrant_id) === 'T1001 よるのとら' && a.join_url === 'u/' + a.registrant_id, 'Zoom が名前を変えてくれない時：新しいリンクにする');
ok(!stops.length && old.id === 'a1' && old.email === 't1001@students.thinking-online.com' && T.camp_links[0].old_regs[0].email === 'w10001.99@camp.thinking-online.com', '前のリンクは止めない（保存している人も入れる）。番号は残しておく');
ok(Z.codeFromEmail(a.reg_email) === 'T1001' && Z.codeOf({ name: 'T1001 よるのとら' }) === 'T1001' && Z.codeFromEmail('t1001@students.thinking-online.com') === 'T1001', '新しいメールからも、名前からも、塾生の番号がわかる（時間の記録がずれない）');
T.students[0].status = 'left'; await tick({ syncOnly: true }); ok(stops.map(x => x.id).sort().join() === ['a1', a.registrant_id].sort().join() && !L('s1'), '退塾した人：前のリンクも新しいリンクも止める');
sent = []; T.students.push({ person_id: 's3', code: 'T1003', pen_name: 'しろくま', status: 'enrolled' }); await tick({ syncOnly: true }); ok(sent.length === 1 && sent[0].first_name === 'T1003' && sent[0].last_name === 'しろくま' && L('s3').zname === 'T1003 しろくま', '新しく入った塾生：はじめから番号＋ペンネーム');
console.log(ng ? 'NG ' + ng : '全部 OK');
