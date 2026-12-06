/**
 * シンクに、時間のかかる質問（写真の解説・添削など）を裏で考えてもらう — 裏の関数（15分まで動ける）
 * ai.mjs が預かった中身（ai_jobs.request）を読み、答えを ai_jobs.result に置く。画面は ai.mjs?job= で取りに来る
 * ふつうの口だと、考えている途中で通信が切れることがあるため、この形にしている
 */
import { verifySession } from '../lib/session.mjs';
import { db } from '../lib/db.mjs';
import { handle, UUID } from './ai.mjs';

export default async (req) => {
  let who, b;
  try { who = verifySession(req.headers.get('authorization')); b = await req.json(); } catch { return; }
  if (!UUID.test(String(b.job || ''))) return;
  const set = v => db('ai_jobs?id=eq.' + b.job + '&person_id=eq.' + who.pid, { method: 'PATCH', body: JSON.stringify({ ...v, updated_at: new Date().toISOString() }) });
  const rows = await db('ai_jobs?select=request,status&id=eq.' + b.job + '&person_id=eq.' + who.pid);
  if (!rows[0] || rows[0].status !== 'queued') return;
  await set({ status: 'running' });
  try {
    const r = await handle(who, { ...rows[0].request, kind: 'json' });
    const d = await r.json().catch(() => ({ error: 'server' }));
    await set({ status: 'done', http: r.status, result: d, request: null });
  } catch (e) {
    console.error('ai-background', e.message);
    await set({ status: 'error', http: 500, result: { error: 'server' }, request: null });
  }
  // 古い預かりは消す（2日より前）
  await db('ai_jobs?created_at=lt.' + encodeURIComponent(new Date(Date.now() - 2 * 86400e3).toISOString()), { method: 'DELETE' }).catch(() => {});
};
