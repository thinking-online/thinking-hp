/**
 * 冬休み合宿の見回り（5分に1回、Netlify が自動で動かす。申込が集中して Zoom が混んでも、残りをすぐ取り直すため）。中身は netlify/lib/camp.mjs の patrol。
 *   - 自習室の専用リンクがまだ無い合宿生・新しく作られた会議を、まとめて Zoom に登録する
 *   - 12/24 0時（日本時間）を過ぎたら、東西の境目を決めて settings の camp.split に残す
 *   - Zoom の契約で1つの会議に入れる人数を、10分に1回 settings の camp.zoom に残す
 * 合宿が終わったら（1/7 以降）は、本入部していない人の専用リンクを止める（honbu-room.mjs の closeLinks）だけ。塾生の自習室の見回り（studyroom-hourly）とは別。
 */
import { patrol, roomFree } from '../lib/camp.mjs';
import { closeLinks } from '../lib/honbu-room.mjs';
import { linkAll } from '../lib/juku.mjs';
import { syncNames } from '../lib/zoom-names.mjs';
import { sagasu } from '../lib/room-tasuke.mjs';

export default async () => {
  const t0 = Date.now();
  try { console.log('camp', JSON.stringify(roomFree() ? await patrol() : await closeLinks())); }
  catch (e) { console.error('camp', e.message); }
  // 合宿と塾生を1人にまとめた人の、まとめる前の時間を塾生の記録につなぐ
  try { const r = await linkAll(); if (r.linked) console.log('juku link', JSON.stringify(r)); }
  catch (e) { console.error('juku link', e.message); }
  // 自習室に出る名前を「番号＋ペンネーム」にそろえる（塾生・合宿生。直す人がいない時は何もしない）
  try { console.log('names', JSON.stringify(await syncNames({ budgetMs: Math.max(3000, 24000 - (Date.now() - t0)) }))); }
  catch (e) { console.error('names', e.message); }
  // 入ろうとして10分たっても入れていない人を、塾長の Slack の DM に知らせる
  try { console.log('tasuke', JSON.stringify(await sagasu())); }
  catch (e) { console.error('tasuke', e.message); }
};

export const config = { schedule: '*/5 * * * *' };
