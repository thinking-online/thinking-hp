/**
 * 自習室の使える人（塾長 2026/12/22）：冬休み（1/6 まで）は合宿の人に無料で開放、1/7 からは本入部した人だけ。
 *
 * - 本入部した人の専用リンク：合宿に申し込んだ人は、合宿の番号とリンク（camp_links）をそのまま使う。
 *   合宿に申し込んでいない人には、番号（honbu_rooms）とリンク（honbu_links）を作る。Zoom の名前は「W番号 呼び名」（合宿の人はペンネーム。呼び名が無い人は「部員」。LINE の名前は本名の人がいるので出さない）。
 * - 1/7 から：本入部していない合宿の人・本入部をやめた人のリンクは、画面に出さず、Zoom の登録も止める（closeLinks。1時間に1回）。
 *   行は消さない（revoked_at を入れるだけ）。もう一度本入部したら、linkFor が新しいリンクを出す。
 * - 塾生（zoom_links）・コーチの登録には触らない。止めるのは、この2つの表にあって、メールが @camp.thinking-online.com の登録だけ。
 * - 時間は、入った時の知らせ（room_sessions）から camp_days と同じ数え方で出す。合宿のランキングには混ざらない。
 */
import crypto from 'node:crypto';
import { db, dbAll, rpc } from './db.mjs';
import * as Camp from './camp.mjs';
import * as Z from './zoom.mjs';
import { honbuIds } from './kouza.mjs';

const DAY = 86400e3;
/** 自習室の番号と名前。合宿の人は合宿の番号、ほかの人は1回だけ作る */
async function who(member) {
  const cm = await Camp.memberOf(member.id);
  if (cm) return { id: cm.member_id, code: cm.code, pen: cm.pen_name, table: 'camp_links' };
  const pen = String(member.nickname || '').trim().slice(0, 12), get = () => db('honbu_rooms?select=code&member_id=eq.' + member.id).then(r => r && r[0]);
  let row = await get();
  for (let i = 0; !row && i < 8; i++) {
    const code = 'W' + crypto.randomInt(10000, 100000);
    if ((await db('camp_members?select=code&code=eq.' + code)).length) continue;   // 合宿の番号と重ねない
    try { await db('honbu_rooms', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: member.id, code }) }); }
    catch (e) { if (!/23505|409/.test(e.message)) throw e; }   // 番号が重なった・同時に2回開いた
    row = await get();
  }
  if (!row) throw new Error('honbu room code');
  return { id: member.id, code: row.code, pen, table: 'honbu_links' };
}

/** 本入部した人の自習室：{ link, code, name, live（いま入っている人数）, today, week（この7日。分） }。本入部しているかは、呼ぶ側が先に確かめる */
export async function view(member, now = Date.now()) {
  const w = await who(member), from = Camp.jstDay(now - 6 * DAY);
  const [link, live, days] = await Promise.all([
    Camp.linkFor(w, w.table).catch(e => { console.error('honbu room', e.message); return null; }),
    rpc('camp_live').catch(() => null),
    rpc('camp_days_of', { p_member: w.id, p_from: from + 'T00:00:00+09:00' }).catch(() => null),
  ]);
  const cap = m => Math.min(m || 0, Camp.CAMP.capMin), d = days || {};
  const { full } = await Camp.seats(live && live.all);
  return { link: full ? null : link, full: full || undefined, code: w.code, name: w.code + ' ' + (w.pen || '部員'), live: live ? live.all : null,
    today: days ? cap(d[Camp.jstDay(now)]) : null, week: days ? Object.values(d).reduce((a, m) => a + cap(m), 0) : null };
}

/** 1/7 から：本入部していない人の専用リンクを止める。本入部の台帳が読めない時は、何もせず止まる */
export async function closeLinks({ now = Date.now(), budgetMs = 20000 } = {}) {
  if (Camp.roomFree(now)) return { skip: 'winter' };
  const deadline = Date.now() + budgetMs, log = { stopped: 0, failed: 0 }, keep = await honbuIds(now);
  const testers = new Set((await dbAll('ippan_members?select=id&tester=is.true&order=id')).map(r => r.id));   // 確かめる人は残す
  for (const table of ['camp_links', 'honbu_links']) {
    const by = new Map();
    for (const r of await dbAll(table + '?select=member_id,meeting_id,registrant_id,old_regs&revoked_at=is.null&order=member_id,meeting_id')) {
      if (keep.has(r.member_id) || testers.has(r.member_id)) continue;
      by.set(r.meeting_id, [...(by.get(r.meeting_id) || []), r]);
    }
    for (const [meeting, rows] of by) {
      let zoom;
      try { zoom = new Map((await Z.listCampers(meeting)).map(x => [x.id, x.email])); }
      catch (e) { if (e.status !== 404) { log.failed += rows.length; console.error('close list', e.message); continue; } zoom = new Map(); }   // 会議がもう無い時は、印だけ付ける
      for (let i = 0; i < rows.length; i += 30) {
        if (Date.now() > deadline) { log.unfinished = true; return log; }   // つづきは次の回
        const part = rows.slice(i, i + 30), ids = part.flatMap(r => [r.registrant_id, ...(r.old_regs || []).map(o => o.id)]).filter(x => zoom.has(x));   // 名前を変える前のリンクも止める
        try {
          for (let j = 0; j < ids.length; j += 30) await Z.stopCampers(meeting, ids.slice(j, j + 30).map(id => ({ id, email: zoom.get(id) })));
          await db(table + '?meeting_id=eq.' + meeting + '&member_id=in.(' + part.map(r => r.member_id).join(',') + ')', { method: 'PATCH', body: JSON.stringify({ revoked_at: new Date(now).toISOString() }) });
          log.stopped += part.length;
        } catch (e) { log.failed += part.length; console.error('close links', e.message); }
      }
    }
  }
  return log;
}
