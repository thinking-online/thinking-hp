/**
 * 冬休み合宿の計画ツール（15日間の勉強の計画）— 家勉部の受け口 ippan.mjs の op plan_save・plan_done から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 計画ツール）。表は supabase/migrations/0055_camp_plan.sql。
 * 画面は app/ippan/plan.js（作る・直すのは画面。サーバーは形を確かめて残すだけ）。
 *
 * plan（v2。2026/12/21 に教材ごとの形にした。塾長：途中で足せる・教材とページまで書けるように）= {
 *   v: 2, goal: 目標の時間（5〜180）, off: [休む日の番号 0〜14],
 *   mats: [{ id, k: 教科, name: 教材の名前, how: 'range'（範囲を終わらせる）|'daily'（毎日つづける）|'once'（1回だけ）,
 *            unit: 'p'|'q'|'w'|'u'|'c'|'t'|''（ページ・問・語・講・章・回）, from, to: 範囲, min: 1日の時間（分）, a, b: 期間（日の番号）, note: メモ }]（30こまで）,
 *   days: 15日分の [{ id: 教材, min: 分（15分きざみ）, from?, to?: その日の範囲 }],
 *   mine: [{ k, name, unit, total, how, min }]（自分で足した教材。その人の候補にだけ出る。50こまで）（1日 24時間まで。12時間をこえる計画も作れる・画面が声かけ）
 * }
 * done = { "日の番号": [教材の id, …] }  今日やることの「やった」の印。今日と前の日だけ付けられる。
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

const HOW = ['range', 'daily', 'once'], UNITS = ['p', 'q', 'w', 'u', 'c', 't', ''];
const ID = /^[a-z0-9]{1,8}$/;
const int = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };

/** 画面から来た計画を確かめて、決まった形だけにする（知らない物は捨てる・形が違えば断る） */
export function cleanPlan(p, { days: DAYS = CAMP.days, hon = false } = {}) {   // hon … 本入部の計画（honbu-plan.mjs。日数を選べる・平日と土日の時間）
  if (!p || typeof p !== 'object') throw bad('plan');
  const goal = Number(p.goal);
  if (!Number.isInteger(goal) || goal < (hon ? 1 : 5) || goal > (hon ? 840 : 180)) throw bad('goal');
  const off = [...new Set((Array.isArray(p.off) ? p.off : []).map(Number))].filter(i => Number.isInteger(i) && i >= 0 && i < DAYS).sort((a, b) => a - b);
  if (off.length >= DAYS) throw bad('off');
  const mats = [], ids = new Set();
  for (const m of (Array.isArray(p.mats) ? p.mats : []).slice(0, 30)) {
    const id = String(m && m.id), k = String(m && m.k), how = String(m && m.how);
    if (!ID.test(id) || ids.has(id) || !SUBJ.includes(k) || !HOW.includes(how)) continue;
    const min = int(m.min, 15, DAYMAX), a = int(m.a, 0, DAYS - 1), b = int(m.b, 0, DAYS - 1);
    if (min == null || min % 15 || a == null || b == null || a > b) continue;
    const o = { id, k, name: clean(m.name, 30), how, unit: UNITS.includes(m.unit) ? m.unit : '', min, a, b, note: clean(m.note, 40) };
    const f = int(m.from, 0, 99999), t = int(m.to, 0, 99999);
    if (f != null && t != null && f <= t) { o.from = f; o.to = t; } else if (how === 'range') continue;
    ids.add(id); mats.push(o);
  }
  if (!mats.length) throw bad('mats');
  const days = [];
  for (let i = 0; i < DAYS; i++) {
    const d = Array.isArray(p.days) && Array.isArray(p.days[i]) ? p.days[i] : [];
    const out = [], seen = new Set();
    for (const x of d.slice(0, 20)) {
      const id = String(x && x.id), min = int(x && x.min, 15, DAYMAX);
      if (!ids.has(id) || seen.has(id) || min == null || min % 15) continue;
      const o = { id, min }, f = int(x.from, 0, 99999), t = int(x.to, 0, 99999);
      if (f != null && t != null && f <= t) { o.from = f; o.to = t; }
      seen.add(id); out.push(o);
    }
    if (out.reduce((a, x) => a + x.min, 0) > DAYMAX) throw bad('day');
    days.push(out);
  }
  // 自分の教材（その人の候補にだけ出す。全員の候補は app/ippan/plan-books.js）
  const mine = [], names = new Set();
  for (const x of (Array.isArray(p.mine) ? p.mine : []).slice(-50)) {
    const k = String(x && x.k), name = clean(x && x.name, 30);
    if (!SUBJ.includes(k) || !name || names.has(name)) continue;
    names.add(name);
    mine.push({ k, name, unit: UNITS.includes(x.unit) ? x.unit : '', total: int(x.total, 1, 99999), how: HOW.includes(x.how) ? x.how : 'range', min: int(x.min, 15, DAYMAX) || 60 });
  }
  const o = { v: 2, goal, off, mats, days, mine };
  if (hon) {
    const wd = int(p.wd, 15, DAYMAX), we = int(p.we, 15, DAYMAX);
    if (wd == null || we == null) throw bad('goal');
    o.wd = wd; o.we = we;
  }
  return o;
}

export const inDay = (day, k) => (day || []).some(x => (x.id || x.k) === k);
export function cleanDone(done, plan) {
  const out = {};
  for (const [i, ks] of Object.entries(done && typeof done === 'object' ? done : {})) {
    const day = plan.days[Number(i)];
    if (!day || !Array.isArray(ks)) continue;
    const v = ks.filter(k => inDay(day, k));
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
  if (!inDay(have.plan.days[i], k)) throw bad('k');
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
