/**
 * 講座の「まちがいかも、と知らせる」。2026/12/22（塾長：買った人から「ミスでは？」と来たら、すぐ確かめて直す）
 *   買った人・確かめる人・スタッフの確認（合いことば）が、1問ごとに送れる → kouza_reports に残す → Slack に「どの講座の何問目か」を知らせる
 *   直し方は docs/IEBENBU.md。★ Slack には、名前・連絡先を書かない
 */
import { db } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { enter, file } from './kouza-room.mjs';
import { COURSES } from './kouza.mjs';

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
  await slackSales(`:pencil2: *講座：まちがいかも、の知らせ*${member.look ? '（スタッフ）' : ''}\n${esc((COURSES[id] || {}).name || id)}　${esc(ix.units[u].t)}　*問${q}*\n${KIND[kind]}${row.note ? '：' + esc(row.note) : ''}${row.mine ? '\nこの人が入れた答え：' + esc(row.mine) : ''}`);
  return { ok: true };
}
