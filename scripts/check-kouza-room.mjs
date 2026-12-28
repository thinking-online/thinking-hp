// 有料講座の部屋（netlify/lib/kouza-room.mjs・kouza.mjs の科目分け）：入れる人・記録・支払いを、にせのデータベースで確かめる。2026/12/22
// 使い方：node scripts/check-kouza-room.mjs（外には何も送らない）
process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SECRET_KEY = 'x';
import crypto from 'node:crypto';
const SK = 'staff-key-for-test-0123456789';
const reports = [], slack = []; let orders = [], ans = new Map(), signed = 0, open = {};
const pay = { live: { honnyubu: 'https://buy.stripe.com/h', sugaku: 'https://buy.stripe.com/s', rika: 'https://buy.stripe.com/r', kobun: 'https://buy.stripe.com/k', chugaku: 'https://buy.stripe.com/c', chuset: 'https://buy.stripe.com/cs' } };
const files = { 'sugaku-orig/index.json': { units: [{ t: 'M', part: 'P', n: 1 }] }, 'sugaku-orig/0/unit.json': [{ t: 't', lv: '', b: [{ k: '', v: '3', n: 1 }], alt: '', m: { q: [], r: [] } }], 'nihonshi/index.json': { units: [{ t: 'N', part: 'P', n: 1 }] }, 'nihonshi/0/unit.json': [{ t: 't', lv: '', s: '{a→b}', e: 'e', p: 'p', b: [{ k: '答え', v: '2', c: 2 }], alt: '' }], 'kobun/index.json': { units: [{ t: 'A', part: 'P', n: 2 }], words: 3, wimg: true, video: 'v' }, 'kobun/0/unit.json': [{ t: 't', lv: '基礎', q: 10, x: 20, b: [{ k: 'ア', v: '1', c: 3 }], alt: '' }, { t: 't', lv: '', q: 10, x: 20, a: 5, alt: '' }], 'kobun/words.json': [[1, 'a', 'b', 'c'], [2, 'a', 'b', 'c'], [3, 'a', 'b', 'c']], 'sugaku1a/index.json': { units: [{ t: 'B', part: '数学1', n: 1 }] } };
const R = (d, st = 200) => new Response(d == null ? '' : JSON.stringify(d), { status: st });
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url), q = u.searchParams, m = init.method || 'GET', b = init.body ? JSON.parse(init.body) : null, eq = k => (q.get(k) || '').replace(/^eq\./, '');
  if (u.pathname.startsWith('/storage/v1/object/authenticated/kouza/')) { const f = files[u.pathname.split('/authenticated/kouza/')[1]]; return f ? R(f) : R({}, 404); }
  if (u.pathname.endsWith('/object/sign/kouza')) { if (!b.paths.length) return R({}, 400); signed++; return R(b.paths.map(p => ({ path: p, signedURL: '/object/sign/kouza/' + p + '?token=t' }))); }
  const t = u.pathname.replace('/rest/v1/', '');
  if (t === 'settings') return R([{ value: eq('key') === 'kouza_room' ? { open, staffHash: crypto.createHash('sha256').update(SK).digest('hex') } : pay }]);
  if (t === 'rpc/kouza_answer') {   // 0069_kouza_steps.sql と同じ決まり
    const k = [b.p_member, b.p_kouza, b.p_unit, b.p_q].join(), o = ans.get(k), D = n => new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10), up = o && o.step && o.step < 4 && o.due <= D(0);
    const step = !b.p_ok ? 0 : !o || !o.step ? 1 : up ? o.step + 1 : o.step, due = !b.p_ok ? null : !o || !o.step ? D(3) : up ? [0, 0, D(7), D(30), null][step] : o.due;
    ans.set(k, { m: b.p_member, kouza: b.p_kouza, unit: b.p_unit, q: b.p_q, first: o ? o.first : b.p_ok, last: b.p_ok, step, due, updated_at: new Date().toISOString() }); return R(null, 200);
  }
  if (u.host === 'hooks.slack.com') { slack.push(b.text); return R(null, 200); }
  if (t === 'kouza_reports') { if (m === 'POST') { reports.push({ id: reports.length + 1, status: 'new', created_at: new Date().toISOString(), ...b }); return R(null, 201); } if (m === 'PATCH') { reports.forEach(r => { if (q.get('id').includes(String(r.id))) Object.assign(r, b); }); return R(null, 200); } const s = q.get('status'); return R(reports.filter(r => (!q.get('member_id') || r.member_id === eq('member_id')) && (!s || (s === 'eq.new') === (r.status === 'new')))); }
  if (t === 'kouza_days') return R([{ day: '2026-12-22', n: 3, ok: 1 }]);
  if (t === 'kouza_answers') return R([...ans.values()].filter(r => r.m === eq('member_id') && r.kouza === eq('kouza') && (!q.get('unit') || String(r.unit) === eq('unit'))));
  if (t === 'kouza_orders') {
    const rows = orders.filter(o => ['member_id', 'app_no', 'id'].every(k => !q.get(k) || String(o[k]) === eq(k)) && !(q.get('status') === 'neq.paid' && o.status === 'paid'));
    if (m === 'POST') { orders.push({ id: 'o' + orders.length, status: 'applied', updated_at: new Date(Date.now() - 5000 + orders.length).toISOString(), ...b }); return R(null, 201); }
    if (m === 'PATCH') { rows.forEach(o => Object.assign(o, b)); return R(rows); }
    return R(rows.map(o => ({ ...o, ippan_members: { tester: false } })));
  }
  return R([]);
};
const K = await import(new URL('../netlify/lib/kouza.mjs', import.meta.url).href), Room = await import(new URL('../netlify/lib/kouza-room.mjs', import.meta.url).href);
let ng = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) { ng++; process.exitCode = 1; } };
const no = async (f, code, m) => { let e = null; try { await f(); } catch (x) { e = x; } ok(e && e.code === code, m + '（' + (e ? e.code || e.message : '入れてしまった') + '）'); };
const a = { id: 'a' }, z = { id: 'z' }, t = { id: 't', tester: true };
// 入れる人
await no(() => Room.home(a, 'kobun'), 'not_paid', '買っていない人は入れない');
await no(() => Room.unit(a, 'kobun', 0), 'not_paid', '買っていない人に、問題・絵のリンクを渡さない');
await no(() => Room.words(a, { kouza: 'kobun' }), 'not_paid', '買っていない人に、単語帳を渡さない');
await no(() => Room.pdf(a, { kouza: 'kobun', u: 0, kind: 'a' }), 'not_paid', '買っていない人に、プリントを渡さない');
await no(() => Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: true }), 'not_paid', '買っていない人の記録は残さない');
ok(signed === 0, '買っていない人のために、リンクを1つも作っていない');
ok((await Room.home(t, 'kobun')).units.length === 1, '確かめる人は、買わなくても中を見られる');
orders.push({ id: 'p1', member_id: 'a', kouza: 'kobun', app_no: 'K100001', status: 'paid', paid_at: '2026-12-01', updated_at: '1' });
await no(() => Room.home(a, 'kobun'), 'not_ready', '部屋を開く前は「準備中」');
open = { kobun: true, sugaku1a: true };
ok((await Room.home(a, 'kobun')).units[0].n === 2, '買った人は入れる（部屋を開いた後）');
await no(() => Room.home(z, 'kobun'), 'not_paid', 'ほかの人は入れないまま');
await no(() => Room.home(a, 'sugaku1a'), 'not_paid', '買っていない別の講座には入れない');
// ★ 買った講座はずっと見られる（塾長 2026/12/22）：本入部していない・やめた・期間が終わった、のどれでも
const honbu = { id: 'h', member_id: 'a', kouza: 'honnyubu', app_no: 'K100002', status: 'paid', stripe_sub: 'sub_1', updated_at: '0' }; orders.push(honbu);
for (const [s, m] of [[{ status: 'canceled' }, '本入部をやめた'], [{ status: 'paid', cancel_state: 'scheduled', cancel_at: '2026-01-01T00:00:00Z' }, '本入部の期間が終わった'], [{ status: 'applied' }, '本入部の支払いをしていない']]) {
  Object.assign(honbu, { cancel_state: null, cancel_at: null }, s); const p = await K.paidMap('a');
  ok(!p.honnyubu && p.kobun && (await Room.unit(a, 'kobun', 0)).items.length === 2, m + '人も、買った講座は見られる');
}
// 記録：初回の○×は変わらない・○になったら「できた」のまま
await Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: false }); await Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: true }); await Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: false });
const un = await Room.unit(a, 'kobun', 0); ok(JSON.stringify(un.my) === '{"1":[0,0,0,""]}', '初回×・いま×は、段が0にもどる');
ok(/^https:\/\/db\.test\/storage\/v1\/object\/sign\/kouza\/kobun\/0\/1q\.webp\?token=/.test(un.items[0].q[0]) && un.items[1].a, '絵は期限つきのリンク');
await Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: true });
const h = await Room.home(a, 'kobun'); ok(h.my[0][1][0] === 0 && h.my[0][1][2] === 1 && /^\d{4}-\d\d-\d\d$/.test(h.my[0][1][3]) && h.last.q === 1 && h.days[0][1] === 3, 'ホーム：初回の○×は変わらない・できたら1段目・つぎの日が決まる');
await Room.save(a, { kouza: 'kobun', u: 0, q: 1, ok: true }); ok((await Room.home(a, 'kobun')).my[0][1][2] === 1, '同じ日に何回正解しても、段は上がらない');
await Room.save(a, { kouza: 'kobun', u: 100, q: 3, ok: true }); ok((await Room.words(a, { kouza: 'kobun' })).my[3][2] === 1 && (await Room.home(a, 'kobun')).my[100][3][2] === 1 && Object.keys((await Room.home(a, 'kobun')).my[0]).length === 1, '古文単語は、問題の数に混ざらない');
ok(/w\/2\.webp\?token/.test((await Room.words(a, { kouza: 'kobun', ns: [2] })).img[2]), '単語の絵は、使う分だけリンクを渡す');
await no(() => Room.words(z, { kouza: 'kobun', ns: [2] }), 'not_paid', '買っていない人に、単語の絵を渡さない'); await no(() => Room.words(a, { kouza: 'kobun', ns: ['../x'] }), 'bad_input', '変な番号の絵は断る');
ok((await Room.unit(t, 'nihonshi', 0)).items[0].s === '{a→b}', '文字だけの単元（社会）も開ける');
// 見本の部屋（一から作った数学）：確かめる人とスタッフだけ。申し込めない・部屋を開いても買った人には開かない
open = { ...open, 'sugaku-orig': true };
ok((await Room.unit(t, 'sugaku-orig', 0)).items[0].m.r, '見本の数学：確かめる人は開ける（文字と数式の中身が届く）');
await no(() => Room.unit(a, 'sugaku-orig', 0), 'not_paid', '見本の数学：ふつうの人には渡さない'); await no(() => Room.pdf(a, { kouza: 'sugaku-orig', u: 0, kind: 'a' }), 'not_paid', '見本の数学：プリントも渡さない'); await no(() => K.apply(z, 'sugaku-orig'), 'bad_kouza', '見本の数学は申し込めない');
open = { kobun: true, sugaku1a: true };
ok(Object.keys((await Room.unit(t, 'kobun', 0)).my).length === 0, '人の記録は見えない');
for (const [b, m] of [[{ u: 0, q: 3, ok: true }, '無い問題'], [{ u: 5, q: 1, ok: true }, '無い単元'], [{ u: 0, q: 1, ok: 'x' }, '○×でない'], [{ u: '0/../x', q: 1, ok: true }, '変な単元の名前']]) await no(() => Room.save(a, { kouza: 'kobun', ...b }), 'bad_input', m + 'は断る');
await no(() => Room.home(t, '../kyotsu'), 'bad_kouza', '講座の名前でない物は断る'); await no(() => Room.home(t, 'honnyubu'), 'bad_kouza', '本入部に部屋は無い');
// 「まちがいかも、と知らせる」：買った人とスタッフだけ・問の番号と種類を確かめる・同じ物は1回・Slack に名前を出さない
const { report } = await import('../netlify/lib/kouza-naoshi.mjs'); process.env.SLACK_SALES_WEBHOOK_URL = 'https://hooks.slack.com/services/T/B/x'; const rp = { kouza: 'kobun', u: 0, q: 1, kind: 'ans', note: '<b>答え</b>', mine: '3' };
ok((await report(a, rp)).ok && (await report(a, rp)).ok && reports.length === 1 && slack.length === 1 && /問1/.test(slack[0]) && !/<b>/.test(slack[0]), 'まちがいの知らせ：1回だけ残り、Slack に届く');
await no(() => report(z, rp), 'not_paid', 'まちがいの知らせ：買っていない人は送れない'); await no(() => report(a, { ...rp, q: 99 }), 'bad_input', 'まちがいの知らせ：無い問題は断る'); await no(() => report(a, { ...rp, kind: 'x' }), 'bad_input', 'まちがいの知らせ：変な種類は断る');
const Nk = await import('../netlify/lib/kouza-naoshi.mjs'), li = await Nk.list(t); ok(li.length === 1 && li[0].t && li[0].ans !== undefined && li[0].status === 'new', 'まちがいの一覧：確かめる人に、単元の名前と今の正解つきで出る');
await no(() => Nk.list(a), 'not_staff', 'まちがいの一覧：ふつうの人には出さない'); await no(() => Nk.done(a, { ids: [1], status: 'ok' }), 'not_staff', 'まちがいの一覧：ふつうの人は片づけられない'); await no(() => Nk.done(t, { ids: ['1);drop'], status: 'ok' }), 'bad_input', 'まちがいの一覧：変な番号は断る');
ok(/問1/.test(await Nk.digest()) && !/答え<|<b>/.test(await Nk.digest()), '朝と夜の LINE の文：問の番号が入り、生徒が書いた文は入れない'); await Nk.done(t, { ids: [1], status: 'fixed' }); ok((await Nk.digest()) === '', '片づいたら、LINE は送らない');
// スタッフの確認（ログインなし・合いことば）：見るだけ
await no(() => Room.staffLook('x'.repeat(30)), 'bad_staff_key', 'ちがう合いことばでは見られない'); await no(() => Room.staffLook(undefined), 'bad_staff_key', '合いことば無しでは見られない');
const st = await Room.staffLook(SK), before = ans.size; await Room.save(st, { kouza: 'kobun', u: 0, q: 1, ok: true });
ok((await Room.home(st, 'kobun')).units.length === 1 && ans.size === before, 'スタッフは中を見られて、記録は残らない');
const H = (await import(new URL('../netlify/functions/ippan.mjs', import.meta.url).href)).default, call = async b => { const r = await H(new Request('https://x/', { method: 'POST', body: JSON.stringify(b) })); return [r.status, await r.json()]; };
ok((await call({ op: 'room', kouza: 'kobun', sk: SK }))[1].room.units.length === 1, '受け口：合いことばで部屋が開く');
ok((await call({ op: 'room', kouza: 'kobun', sk: 'bad' }))[1].error === 'bad_staff_key' && (await call({ op: 'me', sk: SK }))[0] === 401 && (await call({ op: 'kouza_apply', kouza: 'kobun', sk: SK }))[0] === 401, '受け口：合いことばで使えるのは部屋を見る事だけ');
// 歯止め：もとが Dr.okke の講座は、live にリンクがあっても受付中にならない・申し込めない（kouza.mjs の okke。塾長 2026/12/22）
{ const L = Object.keys(K.COURSES).filter(k => K.COURSES[k].okke), om = await K.openMap(), keep = pay.live;
  console.log('   もとが Dr.okke の講座（まだ売れない）：' + (L.join('・') || 'なし'));
  for (const k of L) { const n = orders.length; await no(() => K.apply(z, k), 'not_open', k + '：live にリンクがあっても申し込めない'); ok(om[K.COURSES[k].link || k] === false && !(await K.view(z, k)).open && orders.length === n, k + '：受付中にならない'); }
  if (L.length) { const c = await K.payCfg(); c.pre = { ...c.live }; const v = await K.view(t, L[0]); ok(v.open && v.pre, '確かめる人の pre は、今のまま試せる'); c.pre = {};
    if (L.includes('sugaku3') && L.includes('sugaku1a')) { K.COURSES.sugaku1a.okke = false; ok(!(await K.openMap()).sugaku && !(await K.view(z, 'sugaku1a')).open, 'リンクを共用する科目は、全部の印が外れるまで開かない'); } }
  L.forEach(k => { K.COURSES[k].okke = false; }); }   // ここから下は、差しかえが済んだ後の形で確かめる
// 科目分け：数学・理科は科目を選んでから。支払いリンクは共用・申込番号と講座の名前で科目がわかる
await no(() => K.apply(z, 'sugaku'), 'bad_kouza', '「数学」のままでは申し込めない（科目を選ぶ）');
ok((await K.view(z, 'sugaku')).choose === true, 'まだ申し込んでいない時は、科目を選ぶ画面');
const v1 = await K.apply(z, 'sugaku1a'), v2 = await K.apply(z, 'sugaku3');
ok(v1.price === 4980 && v1.cardUrl === 'https://buy.stripe.com/s?client_reference_id=kz-sugaku1a-' + v1.appNo && v1.appNo !== v2.appNo, '数学1A と 数学3 は、別々の申込番号・同じ支払いリンク');
ok(K.refOf({ client_reference_id: 'kz-sugaku1a-' + v1.appNo }).kouza === 'sugaku1a', '支払いから科目がわかる');
await K.paid({ id: 'cs_1', client_reference_id: 'kz-sugaku1a-' + v1.appNo, amount_total: 4980 }, true);
const pm = await K.paidMap('z'); ok(pm.sugaku1a && !pm.sugaku3 && !pm.sugaku2bc, '払った科目だけが開く');
ok((await Room.home(z, 'sugaku1a')).units[0].t === 'B', '払った科目の部屋に入れる');
ok((await K.view(z, 'sugaku')).id === 'sugaku1a', '支払いから戻ると、その科目の画面');
const om = await K.openMap(); ok(om.sugaku && !('sugaku1a' in om), '受付中の一覧は、今までの名前のまま');
const h0 = await Room.home(st, 'kobun'); ok(!Object.keys(h0.my).length && !h0.days.length, 'スタッフには、だれの記録も渡さない');
// お試し（ログインなし）：選んだ問題だけ。番号は受け取らない
{ files['kobun/try.json'] = { w: [files['kobun/words.json'][0][0]], q: [[0, 1]] };
  const w = await Room.trial('kobun', null); ok(w.words.list.length === 1 && Object.keys(w.words.img).length === 1 && Object.keys(w).sort().join() === 'id,items,words' && w.items.length === 1 && w.items[0].u === 0 && w.items[0].it.b, 'お試し：古典は、選んだ単語とその絵・選んだ問題だけ');
  files['kagaku/try.json'] = { s: [{ t: '見本', b: [], q: 90, x: 80 }] }; files['kagaku/index.json'] = { units: [] }; const g = await Room.trial('kagaku', null); ok(g.own && g.items.length === 1 && /kagaku\/try\/1q\.webp/.test(g.items[0].it.q[0]), 'お試し：見本の1問（数学・理科）');
  ok(Room.trial.length === 2, 'お試しは、問題の番号を受け取らない'); K.COURSES.nihonshi.hidden = true; await no(() => Room.trial('nihonshi', null), 'bad_kouza', '隠している講座のお試しは、ふつうの人には出ない'); await no(() => Room.trial('sugaku1a', null), 'not_ready', 'お試しを選んでいない講座は出ない'); await no(() => Room.trial('../kobun', null), 'bad_kouza', '変な名前は受けない');
  files['nihonshi/try.json'] = { q: [[0, 1]] }; const q = await Room.trial('nihonshi', t); ok(q.items.length === 1 && q.items[0].it.e === 'e', 'お試し：解説まで全部（確かめる人）'); await no(() => Room.trialLog('nihonshi', 'start'), 'bad_input', '隠している講座の数は数えない'); delete K.COURSES.nihonshi.hidden; ok((await Room.trial('nihonshi', null)).items.length === 1, '一覧に並べた社会は、だれでもお試しができる'); await no(() => Room.trialLog('kobun', 'x'), 'bad_input', '決まった3つのほかは数えない'); await no(() => Room.trialStats(a), 'bad_input', '数は、確かめる人だけ'); }
// 「あなたの講座」のカードの進み具合（room_mine）
{ const D = '2026-12-22', I = { units: [{ t: 'A', n: 2 }, { t: 'B', n: 10 }] }, R = (unit, q, step, due, at) => ({ unit, q, step, due, updated_at: at });
  const e = Room.sum(I, [], D, false); ok(e.d === 0 && e.n === 12 && !e.at && e.next.kind === 'new' && e.next.t === 'A' && e.next.q === 1, 'はじめての人：最初の単元の1問目');
  const g = Room.sum(I, [R(0, 1, 1, D, '1'), R(0, 2, 0, null, '2'), R(1, 1, 2, '2026-12-30', '3')], D, false); ok(g.d === 2 && g.x === 1 && g.due === 1 && g.fin === 0 && g.next.u === 1 && g.next.q === 2, 'とちゅうの人：最後にやった単元の続き・今日の復習・やり直し');
  const w = Room.sum(I, [R(0, 1, 1, '2027-01-01', '1'), R(0, 2, 0, null, '2'), ...Array.from({ length: 10 }, (_, i) => R(1, i + 1, 1, '2027-01-01', '3'))], D, false); ok(w.next.kind === 'redo' && w.next.u === 0 && w.next.q === 1, '全部解いて×が残る人：やり直し');
  const y = Room.sum(I, [R(1, 4, 1, '2027-01-01', '9')], D, false); ok(y.next.u === 0 && y.d === 1, 'お試しで解いただけの単元は「続き」にしない'); const f = Room.sum({ units: [I.units[0]] }, [R(0, 1, 4, null, '1'), R(0, 2, 4, null, '1')], D, false); ok(!f.next && f.fin === 1, '全部できた人：つぎは無い');
  const c = Room.sum({ units: [{ t: 'A', n: 10 }, { t: 'B', n: 10 }] }, Array.from({ length: 5 }, (_, i) => R(0, i + 1, 1, '2027-01-01', '1')), D, true); ok(c.next.u === 1 && c.next.of === 5, '中学生：きほん5問が済んだら、次の単元のきほんへ');
  ok(Object.keys(await Room.mine({ id: 'none' })).length === 0, '買っていない人には、何も返さない'); const m = await Room.mine(a); ok(m.kobun && !m.sugaku1a, '買った講座の分だけ返す'); }
// 売り出す時の外し忘れ：隠す印（hidden）は、サーバー（kouza.mjs）と画面（kouza.js）で同じ・まとめと中の科目で同じ
{ const js = (await import('node:fs')).readFileSync(new URL('../app/ippan/kouza.js', import.meta.url), 'utf8'), C = K.COURSES;
  for (const [g, ids] of [['shakai', ['nihonshi', 'sekaishi', 'chiri', 'seikei', 'rinri']], ['chugaku', ['chu1', 'chu2', 'chu3', 'chuset']]]) {
    const f = new RegExp("id: '" + g + "',[^\\n]*hidden: true").test(js), all = [g, ...ids].map(k => !!C[k].hidden); ok(all.every(x => x === f), '隠す印がそろっている：' + g + '（いま ' + (f ? '隠している' : '出している') + '）'); } }
// 中学生：学年ごと（4,980円）と 3学年セット（9,800円）
{ const c = await K.payCfg(), L = c.live; c.live = {}; const m0 = await K.openMap(); for (const k of ['chu1', 'chuset', 'nihonshi']) await no(() => K.apply(z, k), 'not_open', '一覧に並べても、支払いリンクを開けるまで申し込めない：' + k); ok(!m0.shakai && !m0.chugaku && !m0.chuset, '支払いリンクを開けるまで、社会・中学生は受付中にならない'); c.live = L; }
{ const ids = ['chugaku', 'chu1', 'chu2', 'chu3', 'chuset'], j = { id: 'j' }; 
  const v1 = await K.apply(j, 'chu1'); ok(v1.open && v1.price === 4980 && v1.cardUrl.startsWith('https://buy.stripe.com/c?client_reference_id=kz-chu1-K'), '中1講座：4,980円・学年のリンク');
  const v = await K.apply(j, 'chuset'); ok(v.open && v.price === 9800 && v.cardUrl.startsWith('https://buy.stripe.com/cs?client_reference_id=kz-chuset-K'), '3学年セット：9,800円・セットのリンク');
  await K.paid({ id: 'cs_set', client_reference_id: 'kz-chuset-' + v.appNo, amount_total: 9800, customer_details: {} }, true);
  const p = await K.paidMap('j'); ok(p.chuset && p.chu1 && p.chu2 && p.chu3 && !p.nihonshi, 'セットを払うと、3学年とも開く（ほかは開かない）');
  const w = await K.view(j, 'chu2'), n = orders.length, w2 = await K.apply(j, 'chu2'); ok(w.status === 'paid' && !w.cardUrl && w2.status === 'paid' && orders.length === n, 'セットの人に、学年の支払いをもう一度させない');
  await no(() => K.apply(j, 'chugaku'), 'bad_kouza', '学年を選ばないと申し込めない');
  const q1 = { id: 'j1' }, x = await K.apply(q1, 'chu3'); await K.paid({ id: 'cs_1', client_reference_id: 'kz-chu3-' + x.appNo, amount_total: 4980, customer_details: {} }, true); const q2 = await K.paidMap('j1'); ok(q2.chu3 && !q2.chu1 && !q2.chu2, '中3だけ買った人は、中3だけ');
  ok((await K.view(q1, 'chugaku')).id === 'chu3', '支払いから戻った時、どの学年かがわかる');
  }
// 大学・学部別の20セット（表は app/ippan/daigaku.js）：リンクを開けるまで申し込めない・学部ごとの申込番号・部屋は 1/4 まで開かない・ほかの学部は開かない
{ const D = globalThis.DAIGAKU, sql = (await import('node:fs')).readFileSync(new URL('../supabase/migrations/0088_kouza_daigaku.sql', import.meta.url), 'utf8'), rs = D.sets.flatMap(x => x.rooms.map(r => r.id));
  ok(D.sets.length === 20 && D.sets.every(x => /^[a-z]{4,8}$/.test(x.id) && sql.includes("'" + x.id + "'") && K.COURSES[x.id].price === 39800 && !K.COURSES[x.id].room), '20セット：データベースに名前がある・39,800円');
  ok(new Set(rs).size === rs.length && D.sets.every(x => x.rooms.every(r => r.id.startsWith(x.id + '-') && /^[a-z0-9-]+$/.test(r.id) && r.name && r.vols.every(v => x.vols[v]))), '部屋の表：id は「学部の id-名前」・重なりなし・巻の番号がある');
  await no(() => K.apply(z, 'daigaku'), 'bad_kouza', '学部を選ばないと申し込めない'); await no(() => K.apply(z, 'mhou'), 'not_open', '支払いリンクを開けるまで、学部別は申し込めない'); ok(om.daigaku === false, '支払いリンクを開けるまで、学部別は受付中にならない');
  const c = await K.payCfg(); c.live.daigaku = 'https://buy.stripe.com/d'; const w = { id: 'w' }, x = await K.apply(w, 'wsho'), y = await K.apply(w, 'mhou');
  ok((await K.openMap()).daigaku && x.price === 39800 && x.cardUrl === 'https://buy.stripe.com/d?client_reference_id=kz-wsho-' + x.appNo && x.appNo !== y.appNo, '学部ごとに別の申込番号・同じ支払いリンク');
  slack.length = 0; await K.paid({ id: 'cs_w', client_reference_id: 'kz-wsho-' + x.appNo, amount_total: 39800, customer_details: {} }, true); const p = await K.paidMap('w');
  ok(p.wsho && p['wsho-kaiwa'] && !p.mhou && slack.length === 1 && /早稲田 商学部/.test(slack[0]), '払った学部だけが開く・売上の通知に学部の名前が出る'); ok((await K.view(w, 'daigaku')).id === 'wsho', '支払いから戻ると、その学部の画面');
  files['wsho-kaiwa/index.json'] = { units: [{ t: 'W', part: 'P', n: 1 }] }; const keep = open, now = Date.now; open = { ...open, 'wsho-kaiwa': true };
  Date.now = () => Date.parse('2027-01-03T23:59:00+09:00'); await no(() => Room.home(w, 'wsho-kaiwa'), 'not_ready', '1/4 の前は、部屋の印があっても開かない'); ok(!(await K.roomMap())['wsho-kaiwa'] && !(await Room.mine(w))['wsho-kaiwa'], '1/4 の前は「ひらいています」と出さない');
  Date.now = () => Date.parse('2027-01-04T00:00:01+09:00'); ok((await Room.home(w, 'wsho-kaiwa')).units.length === 1 && (await Room.mine(w))['wsho-kaiwa'], '1/4 0:00 から、払った人に開く'); await no(() => Room.home(w, 'wsho-goi'), 'not_ready', 'まだできていない部屋は「準備中」'); await no(() => Room.home(a, 'wsho-kaiwa'), 'not_paid', '1/4 の後も、払っていない人は入れない'); Date.now = now;
  await no(() => Room.trial('wsho-kaiwa', null), 'bad_kouza', '学部の部屋を、お試しで外に出さない'); open = keep; }
ok(JSON.stringify(await K.roomMap()) === '{"kobun":true,"sugaku1a":true}', '部屋を開いた講座の一覧');
console.log(ng ? 'NG ' + ng : '全部 OK');
