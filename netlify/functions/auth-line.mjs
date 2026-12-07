/**
 * ログインの受け口 — POST /.netlify/functions/auth-line  { idToken }
 *
 * LINE の IDトークンを確かめて、その人がだれかを返す。
 *   status: 'ok'   … 生徒・保護者・先生。session（通行証）と profile を返す
 *   status: 'new'  … まだ申込をしていない人（入塾の手続きへ案内する）
 *   status: 'left' … 退塾した人
 *   status: 'error'… トークンが偽物・期限切れなど（ポータルはログインし直す）
 */
import { verifyLineIdToken, whoIs, issueSession, noteUnknown } from '../lib/session.mjs';

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let idToken = '';
  try { idToken = (await req.json()).idToken; } catch { /* 下で断る */ }
  try {
    const line = await verifyLineIdToken(idToken);
    const who = await whoIs(line.lineUserId);
    if (!who) { await noteUnknown(line); return Response.json({ status: 'new', lineName: line.name }); }
    if (who.role === 'none') return Response.json({ status: 'left', name: who.name });
    // スタッフは PC の管理画面で長く使うので24時間。生徒・保護者は1時間（LINE の中で開けば、切れても自動で入り直す）
    const s = issueSession(who, { ttl: who.role === 'staff' ? 24 * 3600 : 3600 });
    return Response.json({
      status: 'ok',
      session: s.token, expiresAt: s.expiresAt,
      profile: { pid: who.pid, role: who.role, ro: !!who.ro, name: who.name, code: who.code, grade: who.grade, studentStatus: who.status, member: who.member || null, until: who.until || null, picture: line.picture },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e.code) return Response.json({ status: 'error', reason: e.code }, { status: 401 });
    console.error('auth-line', e);
    return Response.json({ status: 'error', reason: 'server' }, { status: 500 });
  }
};
