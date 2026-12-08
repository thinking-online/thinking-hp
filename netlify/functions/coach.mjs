/**
 * コーチの「いつもここから入る」リンク — GET /coach/<key>
 *
 * 大学生アルバイトなどのコーチに、1人1つずつ決まったリンクを渡す。
 * 開くと、その日の自習室（Zoom）の、その人専用の参加リンクへ飛ぶ。
 * Zoom の会議は数週間ごとに作り直されて参加リンクも変わるが、このリンクは変わらない。
 * 専用リンクがまだ無い時（足したばかり・会議を作り直した直後）は、ここで Zoom に登録してから飛ぶ。
 * Zoom では「THINKINGコーチ 名字」の名前で入る。LINE のログインはいらない。
 */
import * as Z from '../lib/zoom.mjs';
import { db } from '../lib/db.mjs';

const enc = encodeURIComponent;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

function page(title, body, status = 200) {
  return new Response('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(title) + '</title>' +
    '<style>body{margin:0;font:16px/1.7 system-ui,sans-serif;background:#f6f4ef;color:#1d1d1f;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:0 16px}main{max-width:420px;background:#fff;border-radius:14px;padding:28px 24px;box-shadow:0 2px 12px rgba(0,0,0,.06)}h1{font-size:20px;margin:0 0 8px}p{margin:0;color:#444}</style></head>' +
    '<body><main><h1>' + esc(title) + '</h1><p>' + body + '</p></main></body></html>',
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default async (req, ctx) => {
  const key = String((ctx && ctx.params && ctx.params.key) || new URL(req.url).pathname.split('/').pop() || '');
  if (!/^[a-f0-9]{16,40}$/.test(key)) return page('リンクが違います', 'もらったリンクを、そのまま開いてください。', 404);
  try {
    const st = (await db('staff?select=person_id,zoom_coach,people!staff_person_id_fkey(name)&coach_key=eq.' + enc(key)))[0];
    if (!st || !st.zoom_coach) return page('このリンクは使えません', 'リンクが新しくなったか、使えなくなっています。塾長に聞いてください。', 404);
    const today = jday();
    const room = (await db('zoom_rooms?select=meeting_id&active=eq.true&first_day=lte.' + today + '&last_day=gte.' + today + '&order=first_day.asc&limit=1'))[0];
    if (!room) return page('いまは自習室が開いていません', '少したってから、もう一度このリンクを開いてください。');
    let link = (await db('staff_zoom?select=join_url&person_id=eq.' + st.person_id + '&meeting_id=eq.' + room.meeting_id))[0];
    if (!link) {
      const r = await Z.registerCoach(room.meeting_id, { pid: st.person_id, name: st.people && st.people.name });
      await db('staff_zoom', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ person_id: st.person_id, meeting_id: room.meeting_id, registrant_id: r.registrantId, join_url: r.joinUrl }) });
      link = { join_url: r.joinUrl };
    }
    return new Response(null, { status: 302, headers: { Location: link.join_url, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  } catch (e) {
    console.error('coach', e.message);
    return page('うまく開けませんでした', '少したってから、もう一度このリンクを開いてください。続く時は塾長に知らせてください。', 500);
  }
};

export const config = { path: '/coach/:key' };
