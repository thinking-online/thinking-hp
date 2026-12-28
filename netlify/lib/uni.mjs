/**
 * 学部ごとの、推測できないアドレス（https://thinking-online.com/uni-◯◯◯◯◯◯◯◯）。2026/12/28（塾長：学部の名前が分からないアドレスに）
 *   開く（netlify/functions/uni.mjs）→ 家勉部（/app/ippan/?u=番号）→ ログインの後、見られる人だけに「どの学部か」を答える → 学部のホーム（gakubu.js）
 * ★ 番号と学部の対応は、settings の kouza_uni { codes: { 番号: 学部の id } } だけにある。公開リポジトリ・コミット・報告に書かない
 * ★ 見られる人は、部屋に入れる人と同じ（kouza.mjs の haveMap：払った人。中身が開く日も今のまま）。人を足す時は haveMap（塾生なら juku.mjs の courses）の1か所
 */
import { setting } from './db.mjs';
import { haveMap } from './kouza.mjs';

const err = code => Object.assign(new Error(code), { code });
export const FORM = /^[a-hjkmnp-z2-9]{8}$/;   // まぎらわしい 0・o・1・l・i を抜いた8文字（約8,500億通り）
let cache = null;
async function codes() {
  if (!cache || Date.now() - cache.at > 60e3) { const v = await setting('kouza_uni', {}); cache = { at: Date.now(), v: (v && v.codes) || {} }; }
  return cache.v;
}
/* まちがった番号：少し待たせる。同じ所から続くほど長く（1秒 → 最長6秒） */
const miss = new Map();
async function wrong(ip) {
  const k = String(ip || '-'), m = miss.get(k), n = m && Date.now() - m.at < 600e3 ? m.n + 1 : 1; if (miss.size > 500) miss.clear(); miss.set(k, { n, at: Date.now() });
  await new Promise(r => setTimeout(r, Math.min(6, n) * (globalThis.UNI_WAIT == null ? 1000 : globalThis.UNI_WAIT)));
}
async function idOf(code, ip) {
  const c = FORM.test(String(code || '')) ? await codes() : {}, id = Object.hasOwn(c, code) ? c[code] : '';
  if (!id) { await wrong(ip); throw err('not_found'); }
  return id;
}
export const exists = (code, ip) => idOf(code, ip).then(() => true, e => { if (e.code === 'not_found') return false; throw e; });
/* 番号 → 学部。見られない人には、学部を答えない */
export async function open(member, code, ip) {
  const id = await idOf(code, ip);
  if (!member.tester && !(await haveMap(member))[id]) throw err('not_paid');
  return { id };
}
/* 自分が見られる学部の番号（アドレス欄に出すため）{ 学部: 番号 } */
export async function mine(member) {
  const c = await codes(), have = member.tester ? null : await haveMap(member), o = {};
  for (const k in c) if (!have || have[c[k]]) o[c[k]] = k;
  return o;
}
export async function codeOf(id) { const c = await codes().catch(() => ({})); return Object.keys(c).find(k => c[k] === id) || ''; }
/* スタッフの一覧：番号・学部・できあがり具合（部屋のある巻の数・開く印の入った部屋の数） */
export async function list(member) {
  if (!member.tester) throw err('not_staff');
  const [c, room] = await Promise.all([codes(), setting('kouza_room', {})]), by = Object.fromEntries(Object.keys(c).map(k => [c[k], k])), on = (room && room.open) || {};
  return globalThis.DAIGAKU.sets.map(s => ({ id: s.id, name: s.name, code: by[s.id] || '', vols: s.vols.length, done: new Set(s.rooms.flatMap(r => r.vols)).size, rooms: s.rooms.length, open: s.rooms.filter(r => on[r.id]).length, kaisetsu: s.kaisetsu.length }));
}
