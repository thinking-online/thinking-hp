/**
 * 毎月1日 9:05（日本時間）に、前の月のシンクの利用をまとめて先生の LINE に送る
 * 手で送りたいときは ai-report に POST（先生の通行証）。決まった時刻に動く関数は URL から呼べないため
 */
import { sendReport, lastMonth } from '../lib/aireport.mjs';

export default async () => {
  try {
    console.log('ai-monthly', JSON.stringify(await sendReport(lastMonth())));
    return new Response('ok');
  } catch (e) {
    console.error('ai-monthly', e.message);
    return new Response('error', { status: 500 });
  }
};

export const config = { schedule: '5 0 1 * *' };
