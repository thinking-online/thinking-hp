/**
 * 生徒の「自習室はいつもここから」リンク — GET /room/<key>
 *
 * 開くと、その日の自習室（Zoom）の、その生徒専用の参加リンクへ飛ぶ。
 * Zoom の会議は数週間ごとに作り直されて参加リンクも変わるが、このリンクは変わらない。
 * 生徒として入るので、自習時間はいつもどおり記録される。LINE のログインはいらない。
 * 専用リンクは毎時の見回り（studyroom-hourly）が作る。まだ無い時は、少し待ってもらう。
 */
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
    const st = (await db('students?select=person_id,status,room_until&room_key=eq.' + enc(key)))[0];
    const today = jday();
    if (!st || st.status !== 'enrolled' || (st.room_until && st.room_until < today)) return page('このリンクは使えません', 'リンクが新しくなったか、使えなくなっています。THINKINGに聞いてください。', 404);
    const room = (await db('zoom_rooms?select=meeting_id&active=eq.true&first_day=lte.' + today + '&last_day=gte.' + today + '&order=first_day.asc&limit=1'))[0];
    if (!room) return page('いまは自習室が開いていません', '少したってから、もう一度このリンクを開いてください。');
    const link = (await db('zoom_links?select=join_url&student_id=eq.' + st.person_id + '&meeting_id=eq.' + room.meeting_id))[0];
    if (!link) return page('自習室の準備中です', '1時間ほどで入れるようになります。少したってから、もう一度このリンクを開いてください。');
    return new Response(null, { status: 302, headers: { Location: link.join_url, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  } catch (e) {
    console.error('room', e.message);
    return page('うまく開けませんでした', '少したってから、もう一度このリンクを開いてください。続く時はTHINKINGに知らせてください。', 500);
  }
};

export const config = { path: '/room/:key' };
