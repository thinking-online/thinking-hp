/**
 * 自習室（Zoom）とデータベースをつなぐ — 自動で回す部分
 *
 * handleEvent(ev) … Zoom からの知らせ（入った・抜けた・始まった・終わった）をデータベースに書く
 * tick()          … 1時間ごとに動く見回り
 *   1. 終わった会議の回を、Zoom のレポートで確定させる（知らせの取りこぼしもここで直る）
 *   2. 期限（最終日）が過ぎた会議を片づける
 *   3. 期限が近づいたら、次の会議を前もって作る（最終日の翌日から始まる）
 *   4. 在籍している生徒と会議の登録をそろえる（入塾した人は登録して専用リンクを保存、退塾した人は外す）
 *   （3のあと）今ある会議の設定を確かめて、ずれていたら直す（入った時のミュートなど）
 *
 * スイッチ：settings の zoom.enabled が true の時だけ動く。切り替えの日まではオフ。
 *         zoom.only（番号の並び）があると、その生徒だけを登録する（試し用。外すと在籍の全員）
 * 何回動いても同じ結果になるように作ってある（途中で止まっても、次の見回りで続きをやる）。
 */
import * as Z from './zoom.mjs';
import { db, rpc, setting } from './db.mjs';

/* ---------- 知らせ ---------- */
export async function handleEvent(ev) {
  const id = Number(ev.meetingId);
  if (ev.kind === 'in' || ev.kind === 'out') {
    return rpc(ev.kind === 'in' ? 'zoom_joined' : 'zoom_left', {
      p_meeting_id: id, p_uuid: ev.meetingUuid, p_registrant: ev.registrantId || null,
      p_code: ev.code || null, p_name: ev.name || null, p_at: ev.at, p_pid: ev.pid || null,
    });
  }
  if (ev.kind === 'started') return rpc('zoom_started', { p_meeting_id: id, p_uuid: ev.meetingUuid, p_at: ev.at });
  if (ev.kind === 'ended') return rpc('zoom_ended', { p_meeting_id: id, p_uuid: ev.meetingUuid, p_at: ev.at || new Date().toISOString() });
  return 'ignored';
}

/* ---------- 見回り ---------- */
const DEFAULTS = { enabled: false, topic: 'THINKING 自習室', start_time: '06:00', rollover_days: 7 };
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);

export async function tick({ budgetMs = 20000, today = Z.jstToday(), now = Date.now(), force = false, syncOnly = false } = {}) {
  const cfg = { ...DEFAULTS, ...(await setting('zoom', {})) };
  if (!cfg.enabled && !force) return { skipped: 'off' };
  const deadline = Date.now() + budgetMs, left = () => deadline - Date.now() > 0;
  const log = { finalized: [], retired: [], created: null, added: 0, removed: 0, failed: [], unfinished: false };

  // 1. レポートで確定（終わってから30分以上たった回。レポートができるまで少しかかる）
  //    syncOnly … 招待から登録した直後など、4（登録をそろえる）だけ急いでやる時
  const ended = syncOnly ? [] : await db('room_meetings?select=meeting_uuid,tries&finalized_at=is.null&ended_at=lt.' +
    encodeURIComponent(new Date(now - 30 * 60e3).toISOString()) + '&tries=lt.24&order=ended_at&limit=5');
  for (const m of ended) {
    if (!left()) { log.unfinished = true; break; }
    try {
      const rows = await Z.attendance(m.meeting_uuid);
      const n = await rpc('zoom_finalize', { p_uuid: m.meeting_uuid, p_rows: rows.map(r => ({ registrant_id: r.registrantId, code: r.code, name: r.name, join: r.join, leave: r.leave })) });
      log.finalized.push({ uuid: m.meeting_uuid, rows: n });
    } catch (e) {
      await db('room_meetings?meeting_uuid=eq.' + encodeURIComponent(m.meeting_uuid), { method: 'PATCH', body: JSON.stringify({ tries: m.tries + 1 }) });
      if (e.status !== 404 && e.status !== 400) log.failed.push({ step: 'report', error: e.message });
    }
  }

  // 2. 最終日が過ぎた会議を片づける（生徒のリンクも消える。出入りの記録は残る）
  let rooms = await db('zoom_rooms?select=meeting_id,first_day,last_day&active=is.true&order=first_day');
  for (const r of syncOnly ? [] : rooms.filter(r => r.last_day < today)) {
    try { await Z.deleteRoom(r.meeting_id); } catch (e) { if (e.status !== 404 && !(e.body && e.body.code === 3001)) { log.failed.push({ step: 'retire', error: e.message }); continue; } }
    await db('zoom_links?meeting_id=eq.' + r.meeting_id, { method: 'DELETE' });
    await db('zoom_rooms?meeting_id=eq.' + r.meeting_id, { method: 'PATCH', body: JSON.stringify({ active: false }) });
    log.retired.push(r.meeting_id);
  }
  rooms = rooms.filter(r => r.last_day >= today);

  // 3. 次の会議を前もって作る
  const latest = rooms[rooms.length - 1];
  if (!syncOnly && (!latest || Z.needsRollover({ lastDay: latest.last_day }, today, cfg.rollover_days))) {
    const startDate = latest ? addDays(latest.last_day, 1) : today;
    const room = await Z.createStudyRoom({ topic: cfg.topic, startDate, startTime: cfg.start_time });
    await db('zoom_rooms', { method: 'POST', body: JSON.stringify({ meeting_id: room.meetingId, topic: room.topic, first_day: room.firstDay, last_day: room.lastDay }) });
    rooms.push({ meeting_id: room.meetingId, first_day: room.firstDay, last_day: room.lastDay });
    log.created = room;
  }

  // 3.5 今ある会議の設定を確かめる。ずれていたら直して、結果を zoom_rooms に残す（管理側で確かめられるように）
  if (!syncOnly) for (const r of rooms) {
    if (!left()) { log.unfinished = true; break; }
    try {
      const c = await Z.ensureRoomSettings(r.meeting_id);
      if (c.fixed.length) log.fixedSettings = (log.fixedSettings || []).concat(c.fixed);
      await db('zoom_rooms?meeting_id=eq.' + r.meeting_id, { method: 'PATCH', body: JSON.stringify({ checked_at: new Date().toISOString(), problems: c.problems }) });
    } catch (e) { log.failed.push({ step: 'settings', error: e.message }); }
  }

  // 4. 登録をそろえる
  //    zoom.only に番号の並び（例 ["T0001"]）があれば、その生徒だけ登録する（切り替え前の試し用）
  //    自習室だけの人は、使える最後の日（room_until）を過ぎたら外す
  let students = (await db('students?select=person_id,code,room_until,pen_name&status=eq.enrolled&order=code'))
    .filter(s => !s.room_until || s.room_until >= today);
  if (Array.isArray(cfg.only)) students = students.filter(s => cfg.only.includes(s.code));
  const enrolled = new Map(students.map(s => [s.person_id, s]));
  for (const room of rooms) {
    const links = await db('zoom_links?select=student_id,registrant_id,reg_email,old_regs&meeting_id=eq.' + room.meeting_id);
    const have = new Set(links.map(l => l.student_id));
    for (const s of students) {
      if (have.has(s.person_id)) continue;
      if (!left()) { log.unfinished = true; break; }
      try {
        const pen = String(s.pen_name || '').trim() || '塾生', r = await Z.registerStudent(room.meeting_id, { code: s.code, name: pen });   // 本名は出さない（塾長 2026/12/23）
        await db('zoom_links', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ student_id: s.person_id, meeting_id: room.meeting_id, registrant_id: r.registrantId, join_url: r.joinUrl, zname: s.code + ' ' + pen, reg_email: null, old_regs: [] }) });
        log.added++;
      } catch (e) { log.failed.push({ step: 'register', code: s.code, error: e.message }); }
    }
    for (const l of links) {
      if (enrolled.has(l.student_id)) continue;
      if (!left()) { log.unfinished = true; break; }
      try {
        const code = await codeOfPerson(l.student_id);
        for (const o of l.old_regs || []) await Z.unregisterStudent(room.meeting_id, { code, registrantId: o.id, email: o.email });   // 名前を変える前のリンクも止める
        await Z.unregisterStudent(room.meeting_id, { code, registrantId: l.registrant_id, email: l.reg_email });
        await db('zoom_links?meeting_id=eq.' + room.meeting_id + '&student_id=eq.' + l.student_id, { method: 'DELETE' });
        log.removed++;
      } catch (e) { log.failed.push({ step: 'unregister', error: e.message }); }
    }
  }

  // 5. コーチ（staff.zoom_coach）の専用リンクもそろえる。会議を作り直した時も、ここで登録し直す
  if (!Array.isArray(cfg.only)) {
    const coaches = await db('staff?select=person_id,people!staff_person_id_fkey(name)&zoom_coach=eq.true');
    const want = new Map(coaches.map(c => [c.person_id, c]));
    for (const room of rooms) {
      const links = await db('staff_zoom?select=person_id,registrant_id&meeting_id=eq.' + room.meeting_id);
      const have = new Set(links.map(l => l.person_id));
      for (const c of coaches) {
        if (have.has(c.person_id)) continue;
        if (!left()) { log.unfinished = true; break; }
        try {
          const r = await Z.registerCoach(room.meeting_id, { pid: c.person_id, name: c.people && c.people.name });
          await db('staff_zoom', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify({ person_id: c.person_id, meeting_id: room.meeting_id, registrant_id: r.registrantId, join_url: r.joinUrl }) });
          log.coaches = (log.coaches || 0) + 1;
        } catch (e) { log.failed.push({ step: 'coach', error: e.message }); }
      }
      for (const l of links) {
        if (want.has(l.person_id)) continue;
        if (!left()) { log.unfinished = true; break; }
        try {
          await Z.unregisterCoach(room.meeting_id, { pid: l.person_id, registrantId: l.registrant_id });
          await db('staff_zoom?meeting_id=eq.' + room.meeting_id + '&person_id=eq.' + l.person_id, { method: 'DELETE' });
        } catch (e) { log.failed.push({ step: 'coach_remove', error: e.message }); }
      }
    }
  }
  return log;
}

async function codeOfPerson(pid) {
  const r = await db('students?select=code&person_id=eq.' + pid);
  return r[0] ? r[0].code : '';
}
