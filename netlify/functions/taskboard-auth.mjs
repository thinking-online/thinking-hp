/**
 * タスクボードのログインの受け口 — POST /.netlify/functions/taskboard-auth  { idToken, invite? }
 *
 * 塾生ポータルのログイン（auth-line）とは別。名簿（tb_people）にいる人だけに、タスクボード専用の通行証を出す。
 * この通行証では、生徒・保護者・お金などの表は1行も読めない（pid が無く、app_role が 'taskboard' のため）。
 *   status: 'ok'    … 名簿にいる人。session（通行証）と profile を返す
 *   status: 'new'   … 名簿にいない人（招待リンクから開いてもらう）
 *   status: 'used'  … その招待は、ほかのLINEがもう使った（または、そんな招待はない）
 *   status: 'error' … トークンが偽物・期限切れなど
 * 招待（invite）は1回だけ使える。開いた人のLINEが、その名簿の行に結びつく。
 */
import { verifyLineIdToken, issueTaskboardSession } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';

const enc = encodeURIComponent;
const COLS = 'id,name,uid';

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = await req.json(); } catch { /* 下で断る */ }
  const invite = /^[A-Za-z0-9_-]{16,80}$/.test(String(b.invite || '')) ? String(b.invite) : '';
  try {
    const line = await verifyLineIdToken(b.idToken);
    let me = (await db('tb_people?select=' + COLS + '&line_user_id=eq.' + enc(line.lineUserId)))[0];
    if (!me && invite) {
      // まだ誰も使っていない招待だけ通す（同時に2人が開いても、1人だけ）
      const got = await db('tb_people?select=' + COLS + '&invite=eq.' + enc(invite) + '&line_user_id=is.null', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ line_user_id: line.lineUserId, invite: null }) });
      me = got && got[0];
      if (!me) return Response.json({ status: 'used' });
    }
    if (!me) return Response.json({ status: 'new', lineName: line.name });
    const s = issueTaskboardSession({ id: me.id, uid: me.uid }, { ttl: 12 * 3600 });
    return Response.json({ status: 'ok', session: s.token, expiresAt: s.expiresAt, profile: { id: me.id, name: me.name, role: 'taskboard' } },
      { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e.code) return Response.json({ status: 'error', reason: e.code }, { status: 401 });
    console.error('taskboard-auth', e.message);
    return Response.json({ status: 'error', reason: 'server' }, { status: 500 });
  }
};
