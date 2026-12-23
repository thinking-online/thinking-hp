/**
 * 自習室（Zoom）に出る名前を「番号＋ペンネーム」にそろえる（塾長 2026/12/23：本名が出るのは嫌な人がいる）。
 *
 * 5分ごとの見回り（camp-hourly）から呼ぶ。直す人の一覧は zoom_name_todo（0083）。ペンネームを変えた人も、次の見回りで直る。
 * スイッチ：settings の zoom.names { on: true（全員）| ["T0001"]（その番号だけ）, way: 'new'（いつも新しいリンクにする） }。無い間は何もしない。
 * やり方：①同じメールでもう一度登録して、名前だけ変える（リンクは同じ） ②Zoom の一覧で名前が変わっていなければ、別のメールで登録し直して新しいリンクにする
 * ★ 前のリンクは止めない（保存している塾生が入れなくならないように）。old_regs に残し、退塾などで止める時にいっしょに止める。
 * 時間の記録は、登録番号か、名前の頭の番号で合わせるので、名前が変わってもずれない。
 */
import { db, rpc, setting } from './db.mjs';
import * as Z from './zoom.mjs';

const KEY = { zoom_links: 'student_id', camp_links: 'member_id', honbu_links: 'member_id' };

export async function syncNames({ budgetMs = 8000 } = {}) {
  const cfg = (await setting('zoom', {})).names || {}, log = { same: 0, fresh: 0, failed: 0, left: 0 };
  if (cfg.on !== true && !(Array.isArray(cfg.on) && cfg.on.length)) return { skip: 'off' };
  const deadline = Date.now() + budgetMs, left = () => Date.now() < deadline;
  const todo = await rpc('zoom_name_todo', { p_only: cfg.on === true ? null : cfg.on, p_limit: 60 }) || [], by = new Map();
  for (const t of todo) by.set(t.meeting_id, [...(by.get(t.meeting_id) || []), t]);
  const each = async (L, f) => { const q = [...L], w = async () => { for (let t; left() && (t = q.shift());) { try { await f(t); } catch (e) { log.failed++; console.error('zoom name', t.code, e.message); } } }; await Promise.all([w(), w(), w(), w()]); };
  for (const [meeting, L] of by) {
    if (!left()) break;
    const now = await Z.registrantNames(meeting), tried = [];
    if (cfg.way !== 'new') await each(L, async t => {
      const email = (now.get(t.registrant_id) || {}).email || t.reg_email || Z.emailOf(t.code);
      tried.push({ t, z: await Z.registerNamed(meeting, { code: t.code, pen: t.pen, email }) });
    });
    else L.forEach(t => tried.push({ t, z: null }));
    const after = tried.some(x => x.z) ? await Z.registrantNames(meeting) : now;
    await each(tried, async ({ t, z }) => {
      const want = t.code + ' ' + t.pen;
      if (z && (after.get(z.registrantId) || {}).name === want) { await save(t, z, want, now); log.same++; return; }
      const n = await Z.registerNamed(meeting, { code: t.code, pen: t.pen, email: Z.emailOf(t.code, 'n' + Date.now().toString(36)) });
      await save(t, n, want, now); log.fresh++;
    });
  }
  log.left = todo.length - log.same - log.fresh;
  return log;
}

async function save(t, z, want, now) {
  const p = { zname: want };
  if (z.registrantId !== t.registrant_id) {
    if (!z.joinUrl) throw new Error('新しいリンクが返らない');
    Object.assign(p, { registrant_id: z.registrantId, join_url: z.joinUrl, reg_email: z.email,
      old_regs: [...(t.old_regs || []), { id: t.registrant_id, email: (now.get(t.registrant_id) || {}).email || t.reg_email || Z.emailOf(t.code) }] });
  }
  await db(t.tbl + '?' + KEY[t.tbl] + '=eq.' + t.owner + '&meeting_id=eq.' + t.meeting_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(p) });
}
