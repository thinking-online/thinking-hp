/**
 * note の売上の受け口 — POST /.netlify/functions/note-sales
 *   { key, sales: [{ id 注文ID, title 記事の題, yen, at 日時, buyer? 買った人の表示名, est? 金額が推定 }], quiet? }
 *
 * 受験の王様の GAS が、note の購入メールを見つけた時に呼ぶ。GAS は知らせるだけで、累計・見せ方・Slack はこちら。
 * だから、通知の形を直す時は netlify/lib/uriage.mjs を直して本番に出すだけでよい（GAS は貼りかえない。塾長 2026/12/23）。
 * - 合いことば：環境変数 NOTE_SALES_KEY（GAS のスクリプト プロパティにも同じ物）。無い間は、だれも使えない。
 * - 同じ注文IDは1回だけ。過去分を入れる時は quiet: true（Slack に出さない）。2日より前の売上も、Slack には出さない。
 * - 買った人の名前は、通知に出すだけで残さない。
 */
import { timingSafeEqual, createHash } from 'node:crypto';
import { db, dbAll } from '../lib/db.mjs';
import { tell } from '../lib/uriage.mjs';

const env = k => (globalThis.process && process.env[k]) || '', h = s => createHash('sha256').update(String(s)).digest();
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
/** 通知に出す短い題：【大学 学部 科目 年度】があれば中身だけ。無ければ頭から28文字 */
export function shortTitle(t) { const m = /^【([^】]{4,40})】/.exec(t), s = m && /大学|共通テスト|\d{4}/.test(m[1]) ? m[1].replace(/大学(?=[ 　])/, '') : t.replace(/^【[^】]*】/, '') || t; return s.length > 28 ? s.slice(0, 27) + '…' : s; }
const all = async () => (await dbAll('note_sales?select=id,title,yen,sold_at&order=id')).map(r => ({ name: shortTitle(r.title), yen: r.yen, at: r.sold_at }));

export default async req => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {}; try { b = (await req.json()) || {}; } catch { return Response.json({ error: 'bad_json' }, { status: 400 }); }
  const key = env('NOTE_SALES_KEY');
  if (key.length < 20 || !timingSafeEqual(h(b.key || ''), h(key))) return Response.json({ error: 'key' }, { status: 401 });
  try {
    const list = (Array.isArray(b.sales) ? b.sales : []).slice(0, 200).map(x => ({ id: clean(x && x.id, 64), title: clean(x && x.title, 200), yen: Math.round(Number(x && x.yen)), est: !!(x && x.est), t: Date.parse(x && x.at), buyer: clean(x && x.buyer, 40) }))
      .filter(x => /^[\w-]{6,64}$/.test(x.id) && x.title && x.yen >= 0 && x.yen < 1e6 && x.t > Date.parse('2020-01-01') && x.t < Date.now() + 864e5).sort((a, c) => a.t - c.t);
    if (!list.length) return Response.json({ ok: true, added: 0 });
    const uniq = [...new Map(list.map(x => [x.id, x])).values()];
    const got = await db('note_sales?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(uniq.map(x => ({ id: x.id, title: x.title, yen: x.yen, est: x.est, sold_at: new Date(x.t).toISOString() }))) });
    const ids = new Set((got || []).map(r => r.id)), fresh = uniq.filter(x => ids.has(x.id));
    if (!b.quiet) for (const x of fresh.filter(x => x.t > Date.now() - 2 * 864e5).slice(-10)) {
      await tell({ item: 'note｜' + shortTitle(x.title), yen: x.yen, name: x.buyer, noName: !x.buyer, at: x.t, lines: ['記事　' + x.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), x.est ? '金額は、公開価格からの推定です' : ''].filter(Boolean), text: `note　+${x.yen.toLocaleString('ja-JP')}円　${shortTitle(x.title)}` }, all, 'note');
    }
    return Response.json({ ok: true, added: fresh.length });
  } catch (e) { console.error('note-sales', e.message); return Response.json({ error: 'server' }, { status: 500 }); }
};
