/**
 * 毎日 朝8時すぎと夜9時すぎ（日本時間）：講座の「まちがいかも」の知らせのうち、まだ片づいていない物を塾長の LINE へ（塾長 2026/12/22）
 * 1件も無ければ送らない。生徒には送らない。文は netlify/lib/kouza-naoshi.mjs の digest、送り先は netlify/lib/health.mjs の notify（塾長だけ）
 */
import { digest } from '../lib/kouza-naoshi.mjs';
import { notify } from '../lib/health.mjs';

export default async () => {
  try {
    const text = await digest();
    if (text) console.log('naoshi-line', JSON.stringify(await notify(text)));
  } catch (e) { console.error('naoshi-line', e.message); }
  return new Response('ok');
};

export const config = { schedule: '4 23,12 * * *' };
