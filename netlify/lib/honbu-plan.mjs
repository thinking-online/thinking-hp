/**
 * 本入部の計画ツール（1/7 からも続けて使える計画）— 受け口 ippan.mjs の op hplan・hplan_save・hplan_done と、印刷（hon: true）から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/22 本入部版の計画ツール）。表は supabase/migrations/0067_honbu_plan.sql。
 * 画面は合宿と同じ app/ippan/plan.js。plan・done の形も同じ（確かめは camp-plan.mjs の cleanPlan）。ちがう所：
 *   - 始まりの日 start（日本の日付）と日数 days（3〜35日。1週間・2週間・4週間・テストの日まで）を、作る時に選ぶ
 *   - plan.wd・plan.we … 平日と土日の1日の時間（分）
 *   - 何回でも作れる。いちばん新しい行が「いまの計画」、前の行は「これまでの計画」（消さない）
 * 作れる・直せるのは、本入部している人だけ（合宿生は 1/7 から。それまでは合宿の計画）。やめた人は見るだけ。
 */
import { db } from './db.mjs';
import { CAMP } from './camp.mjs';
import { cleanPlan, cleanDone, inDay } from './camp-plan.mjs';

export const MIN_DAYS = 3, MAX_DAYS = 35, DAY = 86400e3;
const err = (code, f) => { const e = new Error(code); e.code = code; if (f) e.fields = [f]; return e; };
const at = d => Date.parse(d + 'T00:00:00+09:00');
/** 日本の今日（YYYY-MM-DD） */
export const today = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
const isDate = s => /^20\d\d-\d\d-\d\d$/.test(s) && !isNaN(at(s)) && today(at(s)) === s;
const q = encodeURIComponent, SEL = 'start_date,days,plan,done,updated_at';

const rowsOf = id => db('honbu_plans?select=' + SEL + '&member_id=eq.' + q(id) + '&order=start_date.desc&limit=13');
const cur = (r, can) => r ? { start: r.start_date, days: r.days, plan: r.plan, done: r.done || {}, at: r.updated_at, locked: !can } : null;

/** これまでの計画の1行：計画した時間・やった時間（分）・やった数／全部の数。次の計画が始まった日より後は数えない */
export function summary(r, nextStart) {
  const upto = nextStart ? Math.min(r.days, Math.round((at(nextStart) - at(r.start_date)) / DAY)) : r.days;
  let min = 0, did = 0, n = 0, ok = 0;
  (r.plan.days || []).slice(0, upto).forEach((d, i) => d.forEach(x => {
    const y = ((r.done || {})[i] || []).includes(x.id); min += x.min; n++; if (y) { did += x.min; ok++; }
  }));
  return { start: r.start_date, days: upto, min, did, n, ok };
}

/** やった記録（週の1枚・月の記録に使う。いまの計画の前の日の分。70日前まで）：[{ d: 日付, x: [{ k, n: 教材, u: 単位, f, t: 範囲, m: 分, o: やった }] }] */
export function logOf(rows, camp, now = Date.now()) {
  const old = today(now - 70 * DAY), out = [], first = rows.length ? rows[rows.length - 1].start_date : '9999-12-31';
  const add = (r, n, before) => { const ms = {}; (r.plan.mats || []).forEach(m => { ms[m.id] = m; }); (r.plan.days || []).slice(0, n).forEach((d, i) => {
    const day = today(at(r.start_date) + i * DAY); if (day < old || day >= before || !d.length) return;
    out.push({ d: day, x: d.map(y => { const m = ms[y.id] || {}, o = { k: m.k || 'ot', n: m.name || '', u: m.unit || '', m: y.min, o: ((r.done || {})[i] || []).includes(y.id) ? 1 : 0 }; if (y.from != null) { o.f = y.from; o.t = y.to; } return o; }) });
  }); };
  if (camp) add({ ...camp, start_date: today(Date.parse(CAMP.start)) }, CAMP.days, first);
  for (let i = rows.length - 1; i > 0; i--) add(rows[i], rows[i].days, rows[i - 1].start_date);
  return out;
}
/** 英単語帳で覚えた語（日ごと。70日前まで） */
const wordsOf = (id, now) => db('word_days?select=day,learned&member_id=eq.' + q(id) + '&day=gte.' + today(now - 70 * DAY)).then(r => (r || []).filter(x => x.learned > 0).map(x => [x.day, x.learned])).catch(() => []);
/** 印刷を開いた記録（だめでも印刷は止めない） */
export const KINDS = ['week', 'month', 'day', 'range', 'all'];
export const logPrint = (id, kind, hon) => db('print_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: id, kind: KINDS.includes(kind) ? kind : 'all', hon: !!hon }) }).catch(e => console.error('print_log', e.message));

/** 画面に返す形：{ can（作れる・直せる）, cur（いまの計画）, past（これまで。新しい順）, camp（合宿の計画。引きつぎと見返し用） } */
export async function view(memberId, can, now = Date.now()) {
  const [rows, camp, words] = await Promise.all([rowsOf(memberId), db('camp_plans?select=plan,done&member_id=eq.' + q(memberId)).catch(() => []), wordsOf(memberId, now)]);
  return {
    can: !!can, cur: cur(rows[0], can),
    past: rows.slice(1).map((r, i) => summary(r, rows[i].start_date)),
    camp: camp && camp[0] ? { plan: camp[0].plan, done: camp[0].done || {}, locked: true } : null,
    log: logOf(rows, camp && camp[0], now), words,
  };
}

/** 残す：いまの計画と同じ始まりの日なら直す・ちがえば新しい計画（始まりは今日だけ）。joined … 合宿生か */
export async function save(memberId, body, can, joined, now = Date.now()) {
  if (!can) throw err('locked');
  if (joined && now < Date.parse(CAMP.end)) throw err('camp');   // 合宿のあいだは、合宿の計画を使う
  const start = String(body && body.start || ''), days = Number(body && body.days), t = today(now);
  if (!isDate(start)) throw err('bad_input', 'start');
  if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) throw err('bad_input', 'days');
  const rows = await rowsOf(memberId), have = rows[0];
  const same = have && have.start_date === start;
  // 新しく作れるのは、今日から始まる物だけ（日付が変わるころに作った時のために、1日前までは受ける）
  if (!same && ((start !== t && at(t) - at(start) !== DAY) || (have && have.start_date > start))) throw err('bad_input', 'start');
  const plan = cleanPlan(body.plan, { days, hon: true });
  const done = cleanDone(same ? have.done : {}, plan);
  await db('honbu_plans?on_conflict=member_id,start_date', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ member_id: memberId, start_date: start, days, plan, done, updated_at: new Date(now).toISOString() }),
  });
  return view(memberId, can, now);
}

/** 「やった」の印（いまの計画の、今日と前の日だけ） */
export async function setDone(memberId, body, can, now = Date.now()) {
  if (!can) throw err('locked');
  const have = (await rowsOf(memberId))[0];
  if (!have || have.start_date !== String(body && body.start)) throw err('bad_input', 'start');
  const i = Number(body.day), k = String(body.k);
  if (!Number.isInteger(i) || i < 0 || i >= have.days || i > Math.floor((now - at(have.start_date)) / DAY)) throw err('bad_input', 'day');
  if (!inDay(have.plan.days[i], k)) throw err('bad_input', 'k');
  const set = new Set((have.done || {})[i] || []);
  if (body.on) set.add(k); else set.delete(k);
  const done = { ...(have.done || {}), [i]: [...set] };
  if (!set.size) delete done[i];
  const r = await db('honbu_plans?member_id=eq.' + q(memberId) + '&start_date=eq.' + have.start_date + '&select=' + SEL, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ done, updated_at: new Date(now).toISOString() }),
  });
  return cur(r[0], can);
}
