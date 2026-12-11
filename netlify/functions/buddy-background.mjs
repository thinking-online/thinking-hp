/**
 * シンクのひとことを作る — 裏の関数（15分まで動ける）。中身は netlify/lib/buddy.mjs
 * 呼べるのは：毎晩の自動実行（buddy-nightly の署名つき）と、先生（通行証）だけ
 *   先生：{ student?: 生徒の id, force?: true } で、その場で作り直せる
 */
import { verifySession } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';
import { runAll, okSig, jday, analyze, makeLines } from '../lib/buddy.mjs';
import { UUID } from './ai.mjs';
import { beat } from '../lib/health.mjs';

export default async (req) => {
  let b = {};
  try { b = await req.json(); } catch { /* 空 */ }
  const day = jday();
  let opts = {};
  if (b.sig) {
    if (!okSig(day, b.sig)) return;
  } else {
    let who;
    try { who = verifySession(req.headers.get('authorization')); } catch { return; }
    if (who.role !== 'staff' || who.ro) return;
    // 先生の試し：保存せずに作って、ai_jobs に置く（ai?job= で見る）。trial で事実を渡すこともできる
    if (UUID.test(String(b.job || ''))) {
      await db('ai_jobs', { method: 'POST', body: JSON.stringify({ id: b.job, person_id: who.pid, status: 'running' }) });
      let result;
      try {
        const A = b.trial ? { given: '', grade: String(b.trial.grade || ''), dowJ: String(b.trial.dowJ || '月'), facts: (b.trial.facts || []).map(String).slice(0, 20) }
          : UUID.test(String(b.student || '')) ? await analyze(b.student, day) : null;
        if (!A) throw new Error('student がない');
        result = { facts: A.facts, ...(await makeLines(who.pid, day, A)) };
      } catch (e) { result = { error: String(e.message).slice(0, 200) }; }
      await db('ai_jobs?id=eq.' + b.job, { method: 'PATCH', body: JSON.stringify({ status: 'done', http: 200, result }) });
      return;
    }
    opts = { force: !!b.force, only: UUID.test(String(b.student || '')) ? b.student : null };
  }
  try {
    console.log('buddy', day, JSON.stringify(await runAll(day, opts)));
    if (b.sig) await beat('buddy', { day });
  }
  catch (e) { console.error('buddy', e.message); }
};
