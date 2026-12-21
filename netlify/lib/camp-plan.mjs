/**
 * 冬休み合宿の計画ツール（15日間の勉強の計画）— 家勉部の受け口 ippan.mjs の op plan_save・plan_done から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）。表は supabase/migrations/0055_camp_plan.sql。
 * 画面は app/ippan/plan.js（作る・直すのは画面。サーバーは形を確かめて残すだけ）。
 *
 * plan = {
 *   v: 1, goal: 目標の時間（5〜180）, off: [休む日の番号 0〜14],
 *   subj: [{ k: 'en'|'ma'|'ja'|'sc'|'so'|'ot', w: 重み 1〜5, book: 教材（30文字まで・なくてよい） }],
 *   days: 15日分の [{ k: 教科, m: 分（15分きざみ） }]（1日 24時間まで。12時間をこえる計画も作れる・画面が声かけ）
 * }
 * done = { "日の番号": ['en', …] }  今日やることの「やった」の印。今日と前の日だけ付けられる。
 * 1/7 からは鍵（locked）：見えるが直せない。本入部の印ができたら、本入部した人だけ外す（本入部を作るチャットで）。
 */
import { db } from './db.mjs';
import { CAMP, dayIndex } from './camp.mjs';

export const SUBJ = ['en', 'ma', 'ja', 'sc', 'so', 'ot'];
// 計画に置ける1日の上限は24時間（12時間をこえても作れる。画面が段階の声かけを出す。塾長 2026/12/21）。自習室で数えるのは今までどおり1日12時間（CAMP.capMin）
export const DAYMAX = 1440;
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const bad = f => { const e = new Error('bad_input'); e.code = 'bad_input'; e.fields = [f]; return e; };

/** 1/7 から（本入部していない人は）直せない。honbu … 本入部している（受け口が me.kouza.honnyubu から渡す） */
export const locked = (now = Date.now(), honbu = false) => now >= Date.parse(CAMP.end) && !honbu;

/** 画面から来た計画を確かめて、決まった形だけにする（知らない物は捨てる・形が違えば断る） */
export function cleanPlan(p) {
  if (!p || typeof p !== 'object') throw bad('plan');
  const goal = Number(p.goal);
  if (!Number.isInteger(goal) || goal < 5 || goal > 180) throw bad('goal');
  const off = [...new Set((Array.isArray(p.off) ? p.off : []).map(Number))].filter(i => Number.isInteger(i) && i >= 0 && i < CAMP.days).sort((a, b) => a - b);
  if (off.length >= CAMP.days) throw bad('off');
  const subj = [], seen = new Set();
  for (const s of Array.isArray(p.subj) ? p.subj : []) {
    const k = String(s && s.k), w = Number(s && s.w);
    if (!SUBJ.includes(k) || seen.has(k) || !Number.isInteger(w) || w < 1 || w > 5) continue;
    seen.add(k); subj.push({ k, w, book: clean(s.book, 30) });
  }
  if (!subj.length) throw bad('subj');
  const days = [];
  for (let i = 0; i < CAMP.days; i++) {
    const d = Array.isArray(p.days) && Array.isArray(p.days[i]) ? p.days[i] : [];
    const out = [], ks = new Set();
    for (const x of d) {
      const k = String(x && x.k), m = Number(x && x.m);
      if (!SUBJ.includes(k) || ks.has(k) || !Number.isInteger(m) || m <= 0 || m > DAYMAX || m % 15) continue;
      ks.add(k); out.push({ k, m });
    }
    if (out.reduce((a, x) => a + x.m, 0) > DAYMAX) throw bad('day');
    days.push(off.includes(i) ? [] : out);
  }
  return { v: 1, goal, off, subj, days };
}

function cleanDone(done, plan) {
  const out = {};
  for (const [i, ks] of Object.entries(done && typeof done === 'object' ? done : {})) {
    const day = plan.days[Number(i)];
    if (!day || !Array.isArray(ks)) continue;
    const v = ks.filter(k => day.some(x => x.k === k));
    if (v.length) out[i] = [...new Set(v)];
  }
  return out;
}

const shape = (r, honbu) => r ? { plan: r.plan, done: r.done || {}, at: r.updated_at, locked: locked(Date.now(), honbu) } : null;

/** その人の計画（無ければ null） */
export async function get(memberId, honbu = false) {
  const r = await db('camp_plans?select=plan,done,updated_at&member_id=eq.' + encodeURIComponent(memberId));
  return shape(r && r[0], honbu);
}

/** 計画を残す（作り直し・1日だけ直す、どちらも全体を送る）。「やった」の印は、残っている教科の分だけ残す */
export async function save(memberId, body, honbu = false) {
  if (locked(Date.now(), honbu)) { const e = new Error('locked'); e.code = 'locked'; throw e; }
  const plan = cleanPlan(body && body.plan);
  const have = await get(memberId, honbu);
  const done = cleanDone(have ? have.done : {}, plan);
  const rows = await db('camp_plans?on_conflict=member_id&select=plan,done,updated_at', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ member_id: memberId, plan, done, updated_at: new Date().toISOString() }),
  });
  return shape(rows[0], honbu);
}

/** 今日やることの「やった」の印を付ける・外す（今日と前の日だけ） */
export async function setDone(memberId, body, now = Date.now(), honbu = false) {
  if (locked(now, honbu)) { const e = new Error('locked'); e.code = 'locked'; throw e; }
  const have = await get(memberId, honbu);
  if (!have) throw bad('plan');
  const i = Number(body && body.day), k = String(body && body.k);
  if (!Number.isInteger(i) || i < 0 || i >= CAMP.days || i > dayIndex(now)) throw bad('day');
  if (!have.plan.days[i].some(x => x.k === k)) throw bad('k');
  const cur = new Set(have.done[i] || []);
  if (body.on) cur.add(k); else cur.delete(k);
  const done = { ...have.done, [i]: [...cur] };
  if (!cur.size) delete done[i];
  const rows = await db('camp_plans?member_id=eq.' + encodeURIComponent(memberId) + '&select=plan,done,updated_at', {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ done, updated_at: new Date().toISOString() }),
  });
  return shape(rows[0], honbu);
}
