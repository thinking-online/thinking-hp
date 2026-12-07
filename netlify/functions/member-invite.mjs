/**
 * 自習室の招待を受ける — POST /.netlify/functions/member-invite  { idToken, join }
 *
 * 管理画面で作った招待リンク（/app/?join=…）を、本人が LINE の中で開くと呼ばれる。
 * LINE の IDトークンで本人を確かめて、その LINE を「自習室だけ使う人」として登録する。
 * 番号（T番号）は自動。専用の Zoom リンクは、すぐあとに自習室の見回り（毎時）と同じ処理で作る。
 *   status: 'ok'      … 登録できた（すでに同じ人が登録済みの時も ok）
 *   status: 'bad'     … そんな招待はない・取り消された
 *   status: 'used'    … ほかの人がもう使った
 *   status: 'expired' … リンクの期限切れ
 *   status: 'taken'   … この LINE はもう塾生・保護者・スタッフとして登録されている
 */
import { verifyLineIdToken } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';
import { tick } from '../lib/studyroom.mjs';

const enc = encodeURIComponent;

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = await req.json(); } catch { /* 下で断る */ }
  const token = String(b.join || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return Response.json({ status: 'bad' });
  try {
    const line = await verifyLineIdToken(b.idToken);
    const inv = (await db('member_invites?select=*&token=eq.' + enc(token)))[0];
    if (!inv || inv.revoked_at) return Response.json({ status: 'bad' });
    const mine = (await db('people?select=id,kind,students!students_person_id_fkey(status)&line_user_id=eq.' + enc(line.lineUserId)))[0];
    if (inv.used_at) return Response.json({ status: mine && mine.id === inv.used_by ? 'ok' : 'used' });
    if (Date.parse(inv.expires_at) < Date.now()) return Response.json({ status: 'expired' });
    if (mine) return Response.json({ status: 'taken' });

    // 先に「使った」にする（同時に2人が開いても、1人だけ通る）
    const got = await db('member_invites?token=eq.' + enc(token) + '&used_at=is.null', {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ used_at: new Date().toISOString() }) });
    if (!got || !got.length) return Response.json({ status: 'used' });
    let pid = null;
    try {
      const p = await db('people', { method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ kind: 'student', name: inv.name, line_user_id: line.lineUserId }) });
      pid = p[0].id;
      await db('students', { method: 'POST', body: JSON.stringify({
        person_id: pid, grade: inv.grade || '未設定', status: 'enrolled', enrolled_at: new Date().toISOString(),
        membership: 'room', room_until: inv.room_until, memo: inv.memo }) });
      await db('member_invites?token=eq.' + enc(token), { method: 'PATCH', body: JSON.stringify({ used_by: pid }) });
      await db('audit_log', { method: 'POST', body: JSON.stringify({ actor: pid, action: 'invite_join', target: pid, detail: { name: inv.name } }) }).catch(() => {});
      await db('unknown_logins?line_user_id=eq.' + enc(line.lineUserId), { method: 'DELETE' }).catch(() => {});
    } catch (e) {
      // 途中で失敗したら、作りかけを消して、招待を使える状態に戻す
      if (pid) await db('people?id=eq.' + pid, { method: 'DELETE' }).catch(() => {});
      await db('member_invites?token=eq.' + enc(token), { method: 'PATCH', body: JSON.stringify({ used_at: null }) }).catch(() => {});
      throw e;
    }
    // 専用の Zoom リンクを作る（失敗しても、毎時の見回りでもう一度作る）
    try { await tick({ budgetMs: 8000, syncOnly: true }); } catch (e) { console.error('member-invite zoom', e.message); }
    return Response.json({ status: 'ok', name: inv.name });
  } catch (e) {
    if (e.code) return Response.json({ status: 'error', reason: e.code }, { status: 401 });
    console.error('member-invite', e.message);
    return Response.json({ status: 'error', reason: 'server' }, { status: 500 });
  }
};
