/**
 * スタッフの招待を受ける — POST /.netlify/functions/staff-invite  { idToken, invite }
 *
 * 塾長が送った招待リンク（/app/?invite=…）を、スタッフ本人が LINE の中で開くと呼ばれる。
 * LINE の IDトークンで本人を確かめて、その LINE をスタッフとして登録する。
 *   status: 'ok'      … 登録できた（すでに同じ人が登録済みの時も ok）
 *   status: 'bad'     … そんな招待はない
 *   status: 'used'    … ほかの人がもう使った
 *   status: 'expired' … 期限切れ
 *   status: 'taken'   … この LINE は生徒・保護者として登録されている（スタッフにはしない）
 * 招待は1回だけ使える。名前と権限（見るだけ／書きかえも）は招待を作った時に決まる。
 */
import { verifyLineIdToken } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';

const enc = encodeURIComponent;

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = await req.json(); } catch { /* 下で断る */ }
  const token = String(b.invite || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return Response.json({ status: 'bad' });
  try {
    const line = await verifyLineIdToken(b.idToken);
    const inv = (await db('staff_invites?select=*&token=eq.' + enc(token)))[0];
    if (!inv) return Response.json({ status: 'bad' });
    const mine = (await db('people?select=id,kind&line_user_id=eq.' + enc(line.lineUserId)))[0];
    if (inv.used_at) return Response.json({ status: mine && mine.id === inv.used_by ? 'ok' : 'used' });
    if (Date.parse(inv.expires_at) < Date.now()) return Response.json({ status: 'expired' });
    if (mine && mine.kind !== 'staff') return Response.json({ status: 'taken' });

    // 先に「使った」にする（同時に2人が開いても、1人だけ通る）
    const got = await db('staff_invites?token=eq.' + enc(token) + '&used_at=is.null', {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ used_at: new Date().toISOString() }) });
    if (!got || !got.length) return Response.json({ status: 'used' });
    try {
      let pid = mine && mine.id;
      if (!pid) {
        const p = await db('people', { method: 'POST', headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ kind: 'staff', name: inv.name, line_user_id: line.lineUserId }) });
        pid = p[0].id;
      }
      await db('staff', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ person_id: pid, role: inv.role }) });
      await db('staff_invites?token=eq.' + enc(token), { method: 'PATCH', body: JSON.stringify({ used_by: pid }) });
      await db('unknown_logins?line_user_id=eq.' + enc(line.lineUserId), { method: 'DELETE' }).catch(() => {});
      return Response.json({ status: 'ok', name: inv.name });
    } catch (e) {
      // 途中で失敗したら、招待を使える状態に戻す
      await db('staff_invites?token=eq.' + enc(token), { method: 'PATCH', body: JSON.stringify({ used_at: null }) }).catch(() => {});
      throw e;
    }
  } catch (e) {
    if (e.code) return Response.json({ status: 'error', reason: e.code }, { status: 401 });
    console.error('staff-invite', e.message);
    return Response.json({ status: 'error', reason: 'server' }, { status: 500 });
  }
};
