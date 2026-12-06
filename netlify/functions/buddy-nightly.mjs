/**
 * 毎晩 3:30（日本時間）に、その日のシンクのひとことを全員分つくる
 * 決まった時刻に動く関数は30秒までしか動けないので、15分動ける裏の関数（buddy-background）に頼むだけ
 */
import { sign, jday } from '../lib/buddy.mjs';

export default async () => {
  const day = jday();
  const base = process.env.URL || 'https://thinking-online.com';
  const r = await fetch(base + '/.netlify/functions/buddy-background', { method: 'POST', body: JSON.stringify({ sig: sign(day) }) })
    .catch(e => ({ status: 'error ' + e.message }));
  console.log('buddy-nightly', day, r.status);
  return new Response('ok');
};

export const config = { schedule: '30 18 * * *' };
