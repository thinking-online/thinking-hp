/**
 * セミナーの、1人ずつのリンクと参加の記録（塾長 2026/12/28）。表は semi_log（0090）。
 *   liveUrl()  … 合宿の人の自分専用のリンク（/live/<鍵>。鍵は自習室と同じ room_key）
 *   linkFor()  … Zoom の名前入りのリンク（「W番号 ペンネーム」。自習室と同じ名前）。作れない時は、設定の共通の URL。どちらでも必ず入れる
 *   zoomEvent()… Zoom の出入りの知らせのうち、セミナーの会議の分だけを残す。だめでも、自習室の記録には何も起きない
 */
import { db, setting } from './db.mjs';
import * as Z from './zoom.mjs';
import { devOf, isBot } from './room-tasuke.mjs';

export const liveUrl = cm => (cm && cm.room_key && !cm.mihon ? 'https://thinking-online.com/live/' + cm.room_key : undefined);
export const meetingOf = url => { const m = /\/(?:j|w|s)\/(\d{9,12})(?:[/?#]|$)/.exec(String(url || '')); return m ? Number(m[1]) : null; };
const add = row => db('semi_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

/* 待たせない：リンク作りは全部で1.2秒まで。過ぎたら共通の URL（塾長・司令塔 2026/12/28：どれが失敗しても2秒以内に入れる） */
let dame = 0;   // 名前入りのリンクが作れないと分かったら、10分は聞かない（時間切れの時は20秒だけ）
const LINK_MS = 1200;
export async function linkFor(cm, url, now = Date.now()) {
  const id = meetingOf(url), name = cm.code + ' ' + (String(cm.pen_name || '').trim().slice(0, 30) || '部員');
  if (!id || now < dame) return { link: url, named: false, err: id ? 'yasumi' : 'no_id' };
  const good = u => /^https:\/\/[\w.-]*zoom\.us\//.test(u || ''), make = async () => {   // 会議の設定は変えない（登録制にすると、LINE の共通の URL の人が入れなくなる）
    try {
      const r = await Z.call('POST', '/meetings/' + id + '/invite_links', { attendees: [{ name }], ttl: 14400 }, { quick: true }), j = r && r.attendees && r.attendees[0] && r.attendees[0].join_url;
      if (!good(j)) throw new Error('no_link'); return j;
    } catch (e) {   // 会議がもともと登録制の時だけ、自習室と同じ「登録」でできる
      const z = await Z.registerCamper(id, { code: cm.code, pen: cm.pen_name, quick: true }).catch(x => { throw new Error(e.message + ' / ' + x.message); });
      if (!good(z.joinUrl)) throw e; return z.joinUrl;
    }
  };
  try { return { link: await within(make(), LINK_MS), named: true, name }; }
  catch (e) { dame = now + (e.message === 'timeout' ? 20e3 : 600e3); console.error('semi link', e.message); return { link: url, named: false, err: String(e.message).slice(0, 300) }; }
}
/** 押した印。前に作った名前入りのリンクがあれば、それを使う */
export async function goLink(cm, semi, url, ua) {
  const old = await within(db('semi_log?select=link&kind=eq.go&named=is.true&semi=eq.' + encodeURIComponent(semi) + '&member_id=eq.' + cm.member_id + '&at=gt.' + encodeURIComponent(new Date(Date.now() - 3 * 3600e3).toISOString()) + '&order=at.desc&limit=1'), 300).catch(() => []);
  const r = old && old[0] && old[0].link ? { link: old[0].link, named: true } : await linkFor(cm, url);
  if (!isBot(ua)) await within(add({ semi, kind: 'go', member_id: cm.member_id, name: r.name || null, meeting_id: meetingOf(url), named: r.named, link: r.named ? r.link : null, err: r.err || null, dev: devOf(ua) }), 400).catch(e => console.error('semi go', e.message));
  return r.link;
}

let cache = null;
async function meetings(now) {   // 会議の番号 → セミナーの id
  if (!cache || now - cache.at > 60e3) {
    const c = await setting('camp', {}), M = new Map();
    for (const x of (c && c.semi && Array.isArray(c.semi.list) ? c.semi.list : [])) { const id = x && meetingOf(x.url); if (id && !M.has(id)) M.set(id, String(x.start || x.id || '').slice(0, 25)); }
    cache = { at: now, M };
  }
  return cache.M;
}
export async function zoomEvent(ev, now = Date.now()) {
  if (!ev || (ev.kind !== 'in' && ev.kind !== 'out')) return false;
  const id = Number(ev.meetingId), semi = (await meetings(now)).get(id); if (!semi) return false;
  const code = (/^(W\d{5})\b/i.exec(ev.name || '') || [])[1], cm = code && ((await db('camp_members?select=member_id&code=eq.' + code.toUpperCase())) || [])[0];
  await db('semi_log?on_conflict=meeting_uuid,pid,kind,at', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ semi, kind: ev.kind, member_id: cm ? cm.member_id : null, name: String(ev.name || '').slice(0, 80), meeting_id: id, meeting_uuid: ev.meetingUuid || null, pid: ev.pid || null, at: ev.at }) });
  return true;
}
export const _reset = () => { dame = 0; cache = null; };
