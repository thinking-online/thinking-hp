/**
 * 自習室に入れない人を助ける（塾長 2026/12/26）。合宿の人だけ（塾生は塾の側）。
 *   note()   … 入ろうとした印（room_tries。0087）。だめでも、入る方は止めない
 *   stuck()  … 入ろうとしたのに、まだ入れていない人か（画面に「入れない時は」を大きく出す）
 *   remake() … 自分専用の Zoom のリンクを作り直す（10分に1回・1日3回まで）。前のリンクは止めない（old_regs に残す）
 *   sagasu() … 5分ごとの見回りから。入ろうとして10分たっても入れていない人を、塾長の Slack の DM に知らせる（番号・LINE の名前・端末。塾長 2026/12/26）
 *     送り先は環境変数 SLACK_TETTA_WEBHOOK_URL（塾長の DM あての Incoming Webhook。作り方は docs/SLACK_URIAGE.md の下）。無い間は送らない（売上通知には出さない）
 */
import { db, rpc } from './db.mjs';
import * as Z from './zoom.mjs';
import { activeRooms } from './camp.mjs';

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
  return link;
}

/** 塾長の Slack の DM へ。送れたら true */
async function toTetta(text) {
  const hook = (globalThis.process && process.env.SLACK_TETTA_WEBHOOK_URL) || '';
  if (!/^https:\/\/hooks\.slack\.com\/services\//.test(hook)) return false;
  try { return (await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })).status < 300; } catch (e) { console.error('tetta slack', e.message); return false; }
}
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 最後に入ろうとしてから 10〜15分の人を見る（5分ごとに1回ずつ見るので、同じ人を何度も知らせない。時刻は5分のきりにそろえる＝動き出しが数秒ずれても、もれ・重なりが出ない） */
export async function sagasu(now = Math.floor(Date.now() / 300e3) * 300e3) {
  const iso = m => encodeURIComponent(new Date(now - m * 60e3).toISOString()), log = { seen: 0, told: 0 };
  const rows = await db('room_tries?select=member_id,kind,dev,at&at=gte.' + iso(24 * 60) + '&order=at.desc&limit=1000') || [], by = new Map();
  for (const r of rows) by.set(r.member_id, [...(by.get(r.member_id) || []), r]);
  for (const [id, L] of by) {
    const last = L.find(x => x.kind !== 'help'), age = last && (now - Date.parse(last.at)) / 60e3;
    if (!last || age < 10 || age >= 15) continue;
    log.seen++;
    const cm = (await db('camp_members?select=code,juku,mihon,ippan_members!inner(line_name)&member_id=eq.' + id))[0]; if (!cm || cm.juku || cm.mihon) continue;
    // このひと続き（30分以上あかない間）で最初に押した時より後に入ったか・いま中にいるか
    let from = Date.parse(last.at); for (const x of L) if (from - Date.parse(x.at) < 1800e3) from = Math.min(from, Date.parse(x.at));
    const ses = await db('room_sessions?select=joined_at,left_at&source=in.(webhook,report)&display_name=ilike.' + encodeURIComponent(cm.code + '*') + '&order=joined_at.desc&limit=5') || [];
    if (ses.some(s => Date.parse(s.joined_at) >= from - 180e3 || !s.left_at)) continue;
    const i = Array.isArray(cm.ippan_members) ? cm.ippan_members[0] : cm.ippan_members, n = L.filter(x => Date.parse(x.at) >= from && x.kind !== 'help' && x.kind !== 'new').length, neu = L.some(x => Date.parse(x.at) >= from && x.kind === 'new');
    if (await toTetta(`:sos: *自習室に入れていない人がいます*\nLINEの名前 *${esc(i && i.line_name || '（なし）')}*　番号 ${cm.code}\n端末 ${esc(last.dev)}　${n}回押して、10分たっても入れていません${neu ? '\n新しいリンクも、もう作りました' : ''}\n${ses.length ? '前は入れていた人です' : 'まだ一度も入れたことがない人です'}`)) log.told++;
  }
  return log;
}
