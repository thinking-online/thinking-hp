/**
 * LINE のつなぎ直し — POST /.netlify/functions/line-relink  { idToken, relink }
 *
 * 生徒が LINE アカウントを作り直した時に使う。管理画面で作ったリンク（/app/?relink=…）を、
 * 本人が新しい LINE の中で開くと呼ばれる。その LINE を、リンクの生徒につなぐ（前の LINE ではもう入れない）。
 *   status: 'ok'      … つないだ（すでに同じ LINE がつながっている時も ok）
 *   status: 'bad'     … そんなリンクはない・取り消された
 *   status: 'used'    … もう使われた（ほかの LINE で）
 *   status: 'expired' … 期限切れ
 *   status: 'taken'   … この LINE は、ほかの生徒・保護者・スタッフとして登録されている
 */
import { verifyLineIdToken } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';

const enc = encodeURIComponent;

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = await req.json(); } catch { /* 下で断る */ }
  const token = String(b.relink || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return Response.json({ status: 'bad' });
  try {
    const line = await verifyLineIdToken(b.idToken);
    const rl = (await db('line_relinks?select=*&token=eq.' + enc(token)))[0];
    if (!rl || rl.revoked_at) return Response.json({ status: 'bad' });
    const who = (await db('people?select=id,name,line_user_id&id=eq.' + rl.person_id))[0];
    if (!who) return Response.json({ status: 'bad' });
    if (who.line_user_id === line.lineUserId) return Response.json({ status: 'ok', name: who.name });
    if (rl.used_at) return Response.json({ status: 'used' });
    if (Date.parse(rl.expires_at) < Date.now()) return Response.json({ status: 'expired' });
    const mine = (await db('people?select=id&line_user_id=eq.' + enc(line.lineUserId)))[0];
    if (mine) return Response.json({ status: 'taken' });

    // 先に「使った」にする（同時に2回開いても、1回だけ通る）
    const got = await db('line_relinks?token=eq.' + enc(token) + '&used_at=is.null&revoked_at=is.null', {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ used_at: new Date().toISOString() }) });
    if (!got || !got.length) return Response.json({ status: 'used' });
    try {
      await db('people?id=eq.' + who.id, { method: 'PATCH', body: JSON.stringify({ line_user_id: line.lineUserId }) });
    } catch (e) {
      await db('line_relinks?token=eq.' + enc(token), { method: 'PATCH', body: JSON.stringify({ used_at: null }) }).catch(() => {});
      throw e;
    }
    await db('audit_log', { method: 'POST', body: JSON.stringify({ actor: who.id, action: 'line_relink', target: who.id, detail: { had_line: !!who.line_user_id } }) }).catch(() => {});
    await db('unknown_logins?line_user_id=eq.' + enc(line.lineUserId), { method: 'DELETE' }).catch(() => {});
    return Response.json({ status: 'ok', name: who.name });
  } catch (e) {
    if (e.code) return Response.json({ status: 'error', reason: e.code }, { status: 401 });
    console.error('line-relink', e.message);
    return Response.json({ status: 'error', reason: 'server' }, { status: 500 });
  }
};
