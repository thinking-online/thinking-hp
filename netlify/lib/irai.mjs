/**
 * 大学・学部別講座：20セット以外の申し込み。2026/12/28（塾長：申し込み（お金はかからない）→ 24時間以内に返事 → 支払い）
 *   申し込む（add）→ kouza_irai に残す → Slack に「学部・受付番号・時刻」→ 塾長かスタッフが一覧（list）で返事（reply）
 *   → 「作れる」と返事した人だけが支払いに進める（kouza.mjs：講座の名前は irai＋受付番号の6けた。支払いリンクは daigaku と同じ1本）→ 払うと status が paid
 *   徹底解説がある大学・学部は、返事を待たずに、申し込むとすぐ「作れる」になり支払いへ進める（soku。塾長 2026/12/28）
 *   返事をした時も Slack に（塾長 2026/12/28：Slack と連動。申し込み → 返事 → 18時間たって未返事 → 支払い、の全部が届く。支払いは kouza.mjs の paid）
 *   返事が18時間無い時は、Slack にもう一度（remind。irai-hourly.mjs が1時間ごと）
 * ★ Slack には名前・連絡先を書かない。一覧（スタッフだけ）には、返事を送るために LINE の名前を出す
 */
import crypto from 'node:crypto';
import { db, setting } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { openMap } from './kouza.mjs';
import '../../app/ippan/daigaku-irai.js';   // 候補の表（画面と同じ1つのファイル）

const err = code => Object.assign(new Error(code), { code }), clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').trim().slice(0, n);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md = t => { const d = new Date(new Date(t).getTime() + 9 * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
export const HOURS = 24, WARN = 18, MAX = 5;   // 返事の約束・もう一度知らせる時間・1人が返事を待てる数
const LISTURL = 'https://thinking-online.com/app/ippan/?irai=staff';
/* 徹底解説がある大学・学部か（そのまま支払いへ進める）。渡す日（watasu）が決まるまでは、全部「返事のあと」 */
const T = globalThis.DAIGAKU_IRAI, taisho = r => !!T.watasu && [...T.shiritsu, ...T.kokuritsu].some(x => x[0] === r.uni && x[1] === r.fac && x[2].length);
/* 売れ方が、作れる速さを超えそうな時のスイッチ（settings の kouza_irai）。効くのは新しい申し込みだけ（1分もかからない）。何も入れなければ無制限
     { "stop": true }  … 全部を「返事のあと」に　{ "stop": ["tohoku1", "kobe1"] } … その学部だけ（id は daigaku-irai.js）
     { "perDay": 5 }   … すぐ払える申し込みを、1日（日本時間）5件まで。超えた分は「返事のあと」 */
async function soku(r) {
  if (!taisho(r)) return false;
  const c = (await setting('kouza_irai', {}).catch(() => null)) || {}, id = ((globalThis.DAIGAKU.chumon || []).find(x => x.uni === r.uni && x.fac === r.fac) || {}).id;
  if (c.stop === true || (Array.isArray(c.stop) && c.stop.includes(id))) return false;
  if (Number.isInteger(c.perDay)) {
    const day = new Date(Math.floor((Date.now() + 9 * 3600e3) / 864e5) * 864e5 - 9 * 3600e3).toISOString();
    if (((await db('kouza_irai?select=id&deliver=eq.' + encodeURIComponent(T.watasu) + '&created_at=gte.' + day + '&limit=1000')) || []).length >= c.perDay) return false;
  }
  return true;
}
const out = r => ({ no: r.no, uni: r.uni, fac: r.fac, note: r.note, status: r.status, deliver: r.deliver, reply: r.reply, at: r.created_at, replied: r.replied_at });

export async function mine(member) {
  return ((await db('kouza_irai?select=*&member_id=eq.' + encodeURIComponent(member.id) + '&order=created_at.desc&limit=30')) || []).map(out);
}
export async function add(member, b) {
  const row = { member_id: member.id, uni: clean(b.uni, 40), fac: clean(b.fac, 80), note: clean(b.note, 300) };
  if (!row.uni || !row.fac) throw err('bad_input');
  if (!member.tester && !(await openMap()).daigaku) throw err('not_open');
  const M = await mine(member), same = M.find(r => r.uni === row.uni && r.fac === row.fac && r.status !== 'ng');
  if (same) return { no: same.no, irai: M };   // 2回押した・同じ物
  if (M.filter(r => r.status === 'new').length >= MAX || M.length >= 30) throw err('too_many');
  const now = await soku(row); if (now) Object.assign(row, { status: 'ok', deliver: T.watasu, replied_at: new Date().toISOString() });
  let no = '';
  for (let i = 0; i < 6 && !no; i++) {
    const n = 'R' + crypto.randomInt(100000, 1000000);
    try { await db('kouza_irai', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ...row, no: n }) }); no = n; } catch (e) { if (!/409|23505/.test(e.message)) throw e; }
  }
  if (!no) throw err('http');
  await slackSales(now ? `:memo: *大学・学部別講座：申し込み（そのまま支払いへ進めます。まだお金はかかっていません）*\n${esc(row.uni)}　${esc(row.fac)}\n受付番号 *${no}*　受付 ${md(Date.now())}　渡す日 ${esc(T.watasu)}\n問題集は、支払いのあとに作ります`
    : `:memo: *大学・学部別講座：申し込み（まだお金はかかっていません）*\n${esc(row.uni)}　${esc(row.fac)}\n受付番号 *${no}*　受付 ${md(Date.now())}\n:point_right: *24時間以内にお返事*（作れるか・渡せる日）：${LISTURL}`);
  return { no, irai: await mine(member) };
}

/* ---------- 運営の一覧（確かめる人・スタッフの合いことばだけ） ---------- */
const staff = m => { if (!m || !m.tester) throw err('not_staff'); };
export async function list(m) {
  staff(m);
  return ((await db('kouza_irai?select=*,ippan_members(nickname,line_name,level)&order=created_at.desc&limit=500')) || []).map(r => ({ ...out(r), nick: (r.ippan_members || {}).nickname || '', line: (r.ippan_members || {}).line_name || '', lv: (r.ippan_members || {}).level || null }));
}
/* 返事：ok 作れる（渡せる日が要る。その人だけ支払いに進める）・ng 作れない。支払いの済んだ物は変えられない */
export async function reply(m, b) {
  staff(m);
  const no = String(b.no || ''), status = String(b.status || ''), deliver = clean(b.deliver, 60), text = clean(b.reply, 600);
  if (!/^R\d{6}$/.test(no) || !['ok', 'ng'].includes(status) || (status === 'ok' && !deliver)) throw err('bad_input');
  const r = await db('kouza_irai?no=eq.' + no + '&status=neq.paid', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status, deliver: status === 'ok' ? deliver : '', reply: text, replied_at: new Date().toISOString() }) });
  if (!r || !r[0]) throw err('already_paid');
  const x = r[0], n = ((await db('kouza_irai?select=id&status=eq.new&limit=500').catch(() => null)) || []).length;   // のこりの未返事
  await slackSales(`${status === 'ok' ? ':white_check_mark:' : ':no_entry_sign:'} *大学・学部別講座：お返事しました（${status === 'ok' ? '作れる・渡す日 ' + esc(deliver) : '作れない'}）*\n${esc(x.uni)}　${esc(x.fac)}　受付番号 *${no}*\nまだお返事していない申し込み　${n}件`);
  return { ok: true };
}
/* 18時間たっても返事をしていない物を、1回だけ Slack に */
export async function remind(now = Date.now()) {
  const rows = (await db('kouza_irai?select=id,no,uni,fac,created_at&status=eq.new&warned_at=is.null&created_at=lt.' + new Date(now - WARN * 3600e3).toISOString() + '&order=created_at&limit=50')) || [];
  if (!rows.length) return 0;
  const sent = await slackSales(`:alarm_clock: *まだお返事していない申し込みが ${rows.length}件あります*（24時間以内にお返事する約束です）\n` + rows.map(r => `*${r.no}*　${esc(r.uni)}　${esc(r.fac)}　あと${Math.max(0, Math.floor(HOURS - (now - Date.parse(r.created_at)) / 3600e3))}時間`).join('\n') + '\n' + LISTURL);
  if (sent) await db('kouza_irai?id=in.(' + rows.map(r => r.id).join() + ')', { method: 'PATCH', body: JSON.stringify({ warned_at: new Date(now).toISOString() }) });
  return rows.length;
}
