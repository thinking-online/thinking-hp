/**
 * 自習室の見回り（1時間に1回、Netlify が自動で動かす）
 * 中身は netlify/lib/studyroom.mjs の tick。settings の zoom.enabled がオフの間は何もしない。
 */
import { tick } from '../lib/studyroom.mjs';
import { beat } from '../lib/health.mjs';

export default async () => {
  try {
    const log = await tick();
    console.log('studyroom', JSON.stringify(log));
    await beat('room');
  } catch (e) {
    console.error('studyroom', e.message);
  }
};

export const config = { schedule: '@hourly' };
