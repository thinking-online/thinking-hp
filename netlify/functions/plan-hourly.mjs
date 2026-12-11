/**
 * 日割り → 生徒の「やること」（1時間に1回、Netlify が自動で動かす）
 * データベースの日割り（plan_days）から、今週と来週の分を在籍している生徒それぞれに作る。
 * 何回動いても同じ結果。済んだ印は消さない。新しく入った生徒も、1時間以内にやることが出る。
 * シートは読まない（シート → データベースは別。だからポータルは重くならない）。
 */
import { rpc } from '../lib/db.mjs';
import { beat } from '../lib/health.mjs';

const jst = (n = 0) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);

export default async () => {
  try {
    const dow = (new Date(jst() + 'T00:00:00Z').getUTCDay() + 6) % 7;
    const from = jst(-dow), to = jst(13 - dow);
    const n = await rpc('make_tasks', { p_from: from, p_to: to });
    console.log('plan', from, to, n);
    await beat('plan', { n });
  } catch (e) {
    console.error('plan', e.message);
  }
};

export const config = { schedule: '@hourly' };
