/**
 * 自習室に入れない人を助ける（塾長 2026/12/26）。合宿の人だけ（塾生は塾の側）。
 *   note()   … 入ろうとした印（room_tries。0087）。だめでも、入る方は止めない
 *   stuck()  … 入ろうとしたのに、まだ入れていない人か（画面に「入れない時は」を大きく出す）
 *   remake() … 自分専用の Zoom のリンクを作り直す（10分に1回・1日3回まで）。前のリンクは止めない（old_regs に残す）
 * 押した人に気づけるよう、作り直した時は Slack に番号と端末だけ知らせる（名前は出さない）
 */
import { db, rpc } from './db.mjs';
import * as Z from './zoom.mjs';
import { activeRooms } from './camp.mjs';
import { slackSales } from './kyotsu-notify.mjs';

const err = code => Object.assign(new Error(code), { code });
export function devOf(ua) {
  ua = String(ua || '');
  const d = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android' : 'Androidタブレット') : /CrOS/.test(ua) ? 'Chromebook' : /Macintosh/.test(ua) ? 'Mac・iPad' : /Windows/.test(ua) ? 'Windows' : 'その他';
  return d + (/\bLine\//i.test(ua) ? '（LINEの中）' : '');
}
export const isBot = ua => !ua || /bot|curl|facebookexternalhit|line-poker|preview|python|compatible\)$/i.test(ua);
export async function note(memberId, kind, ua) {
  if (!['push', 'go', 'help', 'new'].includes(kind) || isBot(ua)) return;
  await db('room_tries', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: memberId, kind, dev: devOf(ua) }) }).catch(e => console.error('room try', e.message));
}
export const stuck = memberId => rpc('room_stuck', { p_hours: 48, p_member: memberId }).then(r => !!(r && r.length)).catch(() => false);

export async function remake(cm, ua, now = Date.now()) {
  if (!cm || cm.juku || cm.mihon) throw err('not_camp');
  const past = await db('room_tries?select=at&kind=eq.new&member_id=eq.' + cm.member_id + '&at=gt.' + encodeURIComponent(new Date(now - 864e5).toISOString()) + '&order=at.desc');
  if (past.length >= 3 || (past[0] && now - Date.parse(past[0].at) < 600e3)) throw err('too_many');
  const rows = new Map((await db('camp_links?select=meeting_id,registrant_id,reg_email,old_regs&revoked_at=is.null&member_id=eq.' + cm.member_id)).map(l => [Number(l.meeting_id), l])), pen = String(cm.pen_name || '').trim() || '部員';
  let link = null;
  for (const r of await activeRooms()) {
    const old = rows.get(Number(r.meeting_id)), z = await Z.registerNamed(r.meeting_id, { code: cm.code, pen, email: Z.emailOf(cm.code, 'n' + now.toString(36)) });
    if (!z.joinUrl) throw err('zoom');
    await db('camp_links?on_conflict=member_id,meeting_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ member_id: cm.member_id, meeting_id: r.meeting_id, registrant_id: z.registrantId, join_url: z.joinUrl, revoked_at: null, zname: cm.code + ' ' + pen, reg_email: z.email,
        old_regs: old ? [...(old.old_regs || []), { id: old.registrant_id, email: old.reg_email || Z.emailOf(cm.code) }] : [] }) });
    link = link || z.joinUrl;
  }
  if (!link) throw err('not_ready');
  await note(cm.member_id, 'new', ua);
  await slackSales(`:sos: *自習室に入れない人がいます*\n番号 *${cm.code}*　端末 ${devOf(ua)}\n新しいリンクは自動で渡しました。10分たっても入れていなければ、公式LINEで声をかけてください`).catch(e => console.error('tasuke slack', e.message));
  return link;
}
