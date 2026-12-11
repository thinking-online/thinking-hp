/**
 * 毎朝 7:35（日本時間）の見回り。中身は netlify/lib/health.mjs
 * 止まっていそうな所があれば、その朝に塾長の LINE へ。何もなければ送らない（月曜だけ「異常なし」を送る）
 */
import { check, notify, message } from '../lib/health.mjs';

export default async () => {
  try {
    const r = await check();
    const monday = new Date(Date.now() + 9 * 3600e3).getUTCDay() === 1;
    const text = message(r, { weekly: monday });
    console.log('health', JSON.stringify(r));
    if (text) console.log('health sent', JSON.stringify(await notify(text)));
  } catch (e) {
    console.error('health', e.message);
  }
  return new Response('ok');
};

export const config = { schedule: '35 22 * * *' };
