/**
 * 講座の「まちがいかも、と知らせる」。2026/12/22（塾長：買った人から「ミスでは？」と来たら、すぐ確かめて直す）
 *   買った人・確かめる人・スタッフの確認（合いことば）が、1問ごとに送れる → kouza_reports に残す → Slack に「どの講座の何問目か」を知らせる
 *   直し方は docs/IEBENBU.md。★ Slack には、名前・連絡先を書かない
 */
import { db } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { enter, file } from './kouza-room.mjs';
import { COURSES, DROOMS } from './kouza.mjs';

const err = code => Object.assign(new Error(code), { code }), KIND = { ans: '答えがちがうかも', exp: '解説がおかしいかも', view: '文字や図の見え方', etc: 'そのほか' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const DAY = 30;   // 1人が1日に送れる数

export async function report(member, b) {
  const id = String(b.kouza || ''), u = Number(b.u), q = Number(b.q), kind = String(b.kind || ''); await enter(member, id);
  const ix = await file(id + '/index.json');
  if (!KIND[kind] || !Number.isInteger(u) || !ix.units[u] || !Number.isInteger(q) || q < 1 || q > ix.units[u].n) throw err('bad_input');
  const row = { member_id: member.look ? null : member.id, kouza: id, unit: u, q, kind, note: clean(b.note, 300), mine: clean(b.mine, 200) };
  if (!member.look) {
    const t = (await db('kouza_reports?select=kouza,unit,q,kind,note&member_id=eq.' + member.id + '&created_at=gte.' + new Date(Date.now() - 864e5).toISOString() + '&limit=100')) || [];
    if (t.some(x => x.kouza === id && x.unit === u && x.q === q && x.kind === kind && x.note === row.note)) return { ok: true };   // 同じ物を2回押した
    if (t.length >= DAY) throw err('too_many');
  }
  await db('kouza_reports', { method: 'POST', body: JSON.stringify(row) });
  await slackSales(`:pencil2: *講座：まちがいかも、の知らせ*${member.look ? '（スタッフ）' : ''}\n${esc(nameOf(id))}　${esc(ix.units[u].t)}　*問${q}*\n${KIND[kind]}${row.note ? '：' + esc(row.note) : ''}${row.mine ? '\nこの人が入れた答え：' + esc(row.mine) : ''}`);
  return { ok: true };
}

/* ---------- 一覧と片づけ（確かめる人・スタッフの合いことばだけ） ---------- */
const staff = m => { if (!m.tester) throw err('not_staff'); };
const OUT = 'select=id,kouza,unit,q,kind,note,mine,status,created_at,done_at';
const nameOf = id => (COURSES[id] || {}).name || DROOMS[id] || id;

export async function list(member) {
  staff(member);
  const [a, z] = await Promise.all([db('kouza_reports?' + OUT + '&status=eq.new&order=created_at.desc&limit=300'), db('kouza_reports?' + OUT + '&status=neq.new&order=done_at.desc&limit=60')]);
  return Promise.all([...(a || []), ...(z || [])].map(async r => {
    const ix = await file(r.kouza + '/index.json').catch(() => null), qs = await file(r.kouza + '/' + r.unit + '/unit.json').catch(() => null), it = qs && qs[r.q - 1];
    return { id: r.id, kouza: r.kouza, name: nameOf(r.kouza), u: r.unit, t: ix && ix.units[r.unit] ? ix.units[r.unit].t : '単元' + (r.unit + 1), q: r.q, kind: r.kind, note: r.note, mine: r.mine, ans: it ? it.b.map(b => b.v).join(' , ') : '', status: r.status, at: r.created_at, done: r.done_at };
  }));
}
export async function done(member, b) {
  staff(member);
  const ids = Array.isArray(b.ids) ? b.ids.map(Number) : [];
  if (!ids.length || ids.length > 100 || ids.some(n => !Number.isSafeInteger(n) || n < 1) || !['new', 'fixed', 'ok'].includes(b.status)) throw err('bad_input');
  await db('kouza_reports?id=in.(' + ids.join(',') + ')', { method: 'PATCH', body: JSON.stringify({ status: b.status, done_at: b.status === 'new' ? null : new Date().toISOString() }) });
  return { ok: true };
}

/* 朝と夜に、塾長の LINE へ送る文（まだ片づいていない物がある時だけ。生徒には送らない） */
export async function digest(now = Date.now()) {
  const L = (await db('kouza_reports?' + OUT + '&status=eq.new&order=created_at.desc&limit=300')) || [];
  if (!L.length) return '';
  const G = new Map(); for (const r of L) { const k = [r.kouza, r.unit, r.q].join(); G.has(k) ? G.get(k).push(r) : G.set(k, [r]); }
  const fresh = L.filter(r => now - Date.parse(r.created_at) < 13.5 * 3600e3).length, rows = [];
  for (const g of [...G.values()].slice(0, 5)) { const r = g[0], ix = await file(r.kouza + '/index.json').catch(() => null); rows.push('・' + nameOf(r.kouza) + '　' + (ix && ix.units[r.unit] ? ix.units[r.unit].t : '') + '　問' + r.q + '（' + KIND[r.kind] + (g.length > 1 ? '・' + g.length + '人' : '') + '）'); }
  return '【家勉部の講座】まちがいかも、の知らせ\n\nまだ確かめていない問題：' + G.size + '問' + (fresh ? '（新しい知らせ ' + fresh + '件）' : '') + '\n' + rows.join('\n') + (G.size > 5 ? '\n・ほか ' + (G.size - 5) + '問' : '') + '\n\n一覧を見て、直す：\nhttps://thinking-online.com/app/ippan/?naoshi=1\n\n一覧の「Claude に直してもらう文をコピー」を押して貼ると、そのまま直せます。';
}
