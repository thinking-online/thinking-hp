// セミナーの1人ずつのリンク（/live/…）と参加の記録を確かめる。使い方：node scripts/check-live.mjs（外には何も送らない。Zoom もデータベースも偽物）
process.env.SUPABASE_URL = 'http://db'; process.env.SUPABASE_SECRET_KEY = 'x'; process.env.ZOOM_ACCOUNT_ID = 'a'; process.env.ZOOM_CLIENT_ID = 'b'; process.env.ZOOM_CLIENT_SECRET = 'c';
const live = (await import('../netlify/functions/live.mjs')).default, L = await import('../netlify/lib/semi-log.mjs');
let ng = 0; const ok = (c, m) => { if (!c) { ng++; process.exitCode = 1; console.log('NG', m); } };
const U = 'https://us06web.zoom.us/j/11122233344?pwd=x', K = 'a'.repeat(32), base = Date.now();
let st, log, realNow = Date.now;
const start = min => new Date(base + min * 60e3).toISOString();
const reset = o => { L._reset(); log = []; st = { cm: { member_id: 'm1', code: 'W12345', pen_name: 'ひなた', level: 10, juku: false, mihon: false, ippan_members: { person_id: null, stopped: false, tester: false } }, start: 3, zoom: 'ok', logDown: false, ...o }; };
globalThis.fetch = async (u, i = {}) => {
  u = String(u); const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  if (u.startsWith('http://db')) {
    if (u.includes('/camp_members?select=member_id&')) return J([{ member_id: 'm1' }]);
    if (u.includes('/camp_members')) return J(st.cm ? [st.cm] : []);
    if (u.includes('/settings')) return J([{ value: { semi: { on: true, list: [{ id: 's', lv: [10], title: 't', start: start(st.start), end: start(st.start + 60), url: U }] } } }]);
    if (u.includes('/semi_log')) { if (st.logDown) return st.logDown === 'slow' ? new Promise(() => {}) : J({ m: 'x' }, 500); if (i.method === 'POST') { log.push(JSON.parse(i.body)); return new Response('', { status: 201 }); } return J(log.filter(r => r.named)); }
  }
  if (u.includes('oauth/token')) return st.zoom === 'down' ? J({}, 500) : J({ access_token: 't', expires_in: 3600 });
  if (u.includes('/invite_links')) { if (st.zoom === 'slow') return new Promise(() => {}); return st.zoom === 'ok' ? J({ attendees: [{ name: JSON.parse(i.body).attendees[0].name, join_url: 'https://us06web.zoom.us/w/1?tk=9' }] }, 201) : J({ message: 'scope' }, 400); }
  if (u.includes('/registrants')) return st.zoom === 'slow' ? new Promise(() => {}) : st.zoom === 'reg' ? J({ registrant_id: 'r', join_url: 'https://us06web.zoom.us/w/2?tk=reg' }, 201) : J({ message: 'Registration has not been enabled' }, 400);
  throw new Error('知らない先 ' + u);
};
const go = (ua = 'Mozilla/5.0 (iPhone) Safari', q = '') => live(new Request('https://thinking-online.com/live/' + K + q, { headers: { 'user-agent': ua } }), { params: { key: K } });
console.error = () => {};
reset(); { const r = await go(); ok(r.status === 302 && /\/w\/1\?tk=9/.test(r.headers.get('location')), '名前入りのリンクへ'); ok(log.length === 1 && log[0].kind === 'go' && log[0].member_id === 'm1' && log[0].named && log[0].name === 'W12345 ひなた', '押した人が残る'); st.zoom = 'ng'; ok(/tk=9/.test((await go()).headers.get('location')), '2回目は同じリンク'); }
reset({ zoom: 'reg' }); ok(/tk=reg/.test((await go()).headers.get('location')) && log[0].named, '名前入りのリンクがだめなら、自習室と同じ登録の方法で');
for (const z of ['ng', 'down', 'slow']) { reset({ zoom: z }); const t = realNow(), r = await go(); ok(r.headers.get('location') === U && log.length === 1 && log[0].named === false && log[0].err, 'Zoom が ' + z + '：共通の URL で入れる・記録も残る'); ok(realNow() - t < 2000, z + '：待たせすぎない ' + (realNow() - t)); }
for (const d of [true, 'slow']) { reset({ logDown: d }); const t = realNow(); ok((await go()).status === 302 && realNow() - t < 2000, '記録ができなくても・遅くても入れる ' + d); }
reset({ logDown: 'slow', zoom: 'slow' }); { const t = realNow(); ok((await go()).headers.get('location') === U && realNow() - t < 2000, '全部が遅くても、2秒以内に共通の URL ' + (realNow() - t)); }
reset({ start: 6 }); { const r = await go(), x = await r.text(); ok(r.status === 200 && /から入れます/.test(x) && !x.includes('zoom.us') && !log.length, '5分前より前：時刻を出す・URL は出さない'); }
reset({ start: -61 }); ok(!/zoom/.test(await (await go()).text()), '終わった後：入れない');
for (const [n, o] of [['ポータルから', { juku: true }], ['家勉部のLINEから', { ippan_members: { person_id: 'p', stopped: false } }]]) { reset(); Object.assign(st.cm, o); const r = await go(); ok(r.status === 200 && !(await r.text()).includes('zoom.us') && !log.length, '塾生（' + n + '）：入口を出さない'); }
reset({ cm: null }); ok((await go()).status === 404, '知らない鍵');
reset(); { const r = await go('iPhone Line/14'); ok(/openExternalBrowser=1/.test(r.headers.get('location')) && !log.length, 'LINE の中：外のブラウザで開き直す・まだ数えない'); await go('iPhone Line/14', '?openExternalBrowser=1'); ok(log.length === 1, '開き直した後に数える'); }
reset(); { const ev = { kind: 'in', meetingId: '11122233344', meetingUuid: 'u', name: 'W12345 ひなた', pid: '1', at: start(0) }; ok(await L.zoomEvent(ev) === true && log[0].member_id === 'm1' && log[0].kind === 'in', 'Zoom に入った人が残る'); ok(await L.zoomEvent({ ...ev, name: 'さくら', kind: 'out' }) && log[1].member_id === null && log[1].name === 'さくら', 'LINE の URL から入った人は、Zoom の名前で残る'); ok(await L.zoomEvent({ ...ev, meetingId: '999888777' }) === false && log.length === 2, '自習室の会議には何もしない'); }
console.log(ng ? 'セミナーの入口と記録：' + ng + 'か所' : 'セミナーの入口と記録：OK'); process.exit(process.exitCode || 0);
