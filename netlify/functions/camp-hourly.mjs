/**
 * 冬休み合宿の見回り（1時間に1回、Netlify が自動で動かす）。中身は netlify/lib/camp.mjs の hourly。
 *   - 自習室の専用リンクがまだ無い合宿生・新しく作られた会議を、まとめて Zoom に登録する
 *   - 12/24 0時（日本時間）を過ぎたら、東西の境目を決めて settings の camp.split に残す
 *   - Zoom の契約で1つの会議に入れる人数を、1日1回 settings の camp.zoom に残す
 * 合宿が終わったら（1/7 以降）は、本入部していない人の専用リンクを止める（honbu-room.mjs の closeLinks）だけ。塾生の自習室の見回り（studyroom-hourly）とは別。
 */
import { hourly, roomFree } from '../lib/camp.mjs';
import { closeLinks } from '../lib/honbu-room.mjs';

export default async () => {
  try { console.log('camp', JSON.stringify(roomFree() ? await hourly() : await closeLinks())); }
  catch (e) { console.error('camp', e.message); }
};

export const config = { schedule: '@hourly' };
