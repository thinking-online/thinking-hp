/** 1時間ごと：大学・学部別講座の申し込みで、18時間たっても返事をしていない物を Slack に知らせる（1件につき1回）。中身は netlify/lib/irai.mjs */
import { remind } from '../lib/irai.mjs';

export default async () => {
  try { const n = await remind(); if (n) console.log('irai', n); } catch (e) { console.error('irai', e.message); }
  return new Response('ok');
};

export const config = { schedule: '@hourly' };
