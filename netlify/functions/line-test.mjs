/**
 * LINE の試し送り — POST /.netlify/functions/line-test  { student: 'T1001' など（なくてもよい） }
 * 先生の通行証だけ受け付ける。settings 'line' の送り方（off / test / live）にそのまま従う。
 * test の間は、生徒の名前を宛て先にした知らせが、てったさんの LINE にだけ届く。
 */
import { verifySession } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';
import { sendLine } from '../lib/line.mjs';

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let who;
  try { who = verifySession(req.headers.get('authorization')); } catch { return Response.json({ error: 'auth' }, { status: 401 }); }
  if (who.role !== 'staff' || who.ro) return Response.json({ error: 'not_allowed' }, { status: 403 });
  let b = {};
  try { b = await req.json(); } catch { /* 空でよい */ }
  let to = { personId: who.pid, name: '先生' };
  try {
    if (b.student) {
      const r = await db('students?select=person_id,code,people!students_person_id_fkey(name,line_user_id)&code=eq.' + encodeURIComponent(b.student));
      if (!r[0]) return Response.json({ error: 'no_student' }, { status: 404 });
      to = { personId: r[0].person_id, lineUserId: r[0].people.line_user_id, name: r[0].people.name };
    }
    const res = await sendLine(to, 'THINKING の新しいポータルからの、送り方の試しです。\nこの知らせが届いていれば、設定は正しくできています。', { kind: 'test' });
    return Response.json(res);
  } catch (e) {
    console.error('line-test', e.message);
    return Response.json({ error: 'server', detail: e.message }, { status: 500 });
  }
};
