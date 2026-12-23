/**
 * note の売上の受け口 — POST /.netlify/functions/note-sales
 *   { key, all: [[注文ID, 題, 金額 か null, 日時, マガジンか], …] 売上シートの全部, news: [{ id, buyer }] いま売れた物 } → { ok, count, told: [通知した注文ID] }
 *
 * 受験の王様の GAS（kakomon-portal/sales-gas/Tsuchi.gs）が、note の購入メールを見つけた時に呼ぶ。GAS は知らせるだけで、累計・見せ方・Slack はこちら。
 * だから、通知の形を直す時は netlify/lib/uriage.mjs を直して本番に出すだけでよい（GAS は貼りかえない。塾長 2026/12/23）。
 * - 正はいつも売上シート（マガジンの金額の補い・重複の整理はそちらでする）。累計は、届いた全部から計算する。表 note_sales はその写し（月のまとめ用）。
 * - 合いことば：環境変数 NOTE_SALES_KEY（GAS のスクリプト プロパティにも同じ物）。無い間は、だれも使えない。
 * - news が空なら、写しをそろえるだけ（Slack に出さない。つながったかの確かめ）。told に入らなかった物は、GAS が前の形で送る。
 * - 買った人の名前は、通知に出すだけで残さない。
 */
import { timingSafeEqual, createHash } from 'node:crypto';
import { db, dbAll } from '../lib/db.mjs';
import { tell } from '../lib/uriage.mjs';

const env = k => (globalThis.process && process.env[k]) || '', h = s => createHash('sha256').update(String(s)).digest();
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n), esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** 通知に出す短い題：【大学 学部 科目 年度】があれば中身だけ。無ければ頭から28文字 */
export function shortTitle(t) { const m = /^【([^】]{4,40})】/.exec(t), s = m && /大学|共通テスト|\d{4}/.test(m[1]) ? m[1].replace(/大学(?=[ 　])/, '') : t.replace(/^【[^】]*】/, '') || t; return s.length > 28 ? s.slice(0, 27) + '…' : s; }

/** 写しをそろえる。シートから消えた行（重複の整理など）は写しからも消す。ただし、届いた数が写しの9割より少ない時は、読みそこないとみて消さない */
async function sync(L) {
  const old = await dbAll('note_sales?select=id&order=id'), ids = new Set(L.map(x => x.id)), gone = old.filter(r => !ids.has(r.id));
  for (let i = 0; i < L.length; i += 500) await db('note_sales?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(L.slice(i, i + 500).map(x => ({ id: x.id, title: x.title, yen: x.yen || 0, est: x.est, sold_at: new Date(x.t).toISOString() }))) });
  if (gone.length && L.length >= old.length * 0.9) for (let i = 0; i < gone.length; i += 100) await db('note_sales?id=in.(' + gone.slice(i, i + 100).map(r => '"' + encodeURIComponent(r.id) + '"').join(',') + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

export default async req => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {}; try { b = (await req.json()) || {}; } catch { return Response.json({ error: 'bad_json' }, { status: 400 }); }
  const key = env('NOTE_SALES_KEY');
  if (key.length < 20 || !timingSafeEqual(h(b.key || ''), h(key))) return Response.json({ error: 'key' }, { status: 401 });
  try {
    const by = new Map();
    for (const r of Array.isArray(b.all) ? b.all.slice(0, 20000) : []) {
      if (!Array.isArray(r)) continue;
      const title = clean(r[1], 200), t = Date.parse(r[3]), yen = r[2] === null || r[2] === '' ? null : Math.round(Number(r[2])), id = clean(r[0], 80).toLowerCase() || 'row-' + h(title + t).toString('hex').slice(0, 20);
      if (title && t > Date.parse('2020-01-01') && t < Date.now() + 864e5 && (yen === null || (yen >= 0 && yen < 1e6)) && /^[\w:.-]+$/.test(id)) by.set(id, { id, title, yen, t, est: !!r[4] });
    }
    const all = [...by.values()], news = (Array.isArray(b.news) ? b.news : []).slice(-10).map(n => ({ ...by.get(clean(n && n.id, 80).toLowerCase()), buyer: clean(n && n.buyer, 40) })).filter(x => x.id).sort((x, y) => x.t - y.t), told = [];
    for (let i = 0; i < news.length; i++) {
      const x = news[i], later = new Set(news.slice(i + 1).map(n => n.id)), rows = all.filter(r => !later.has(r.id)), s = shortTitle(x.title), un = rows.filter(r => r.yen === null).length;
      const sent = await tell({ icon: x.est ? ':gem:' : '', item: (x.est ? 'note マガジン｜' : 'note｜') + s, yen: x.yen, name: x.buyer, noName: !x.buyer, at: x.t, text: `note　${x.yen === null ? '金額は確かめ中' : '+' + x.yen.toLocaleString('ja-JP') + '円'}　${s}`,
        lines: [(x.est ? 'マガジン　' : '記事　') + esc(x.title), x.est ? '金額は、note の公開価格からの推定です' : '', un ? `金額がわからない ${un}件は、累計の金額に入っていません` : ''].filter(Boolean) },
      async () => rows.map(r => ({ name: shortTitle(r.title), yen: r.yen || 0, at: r.t })), 'note');
      if (sent) told.push(x.id);
    }
    if (all.length) await sync(all).catch(e => console.error('note sync', e.message));   // 写しがだめでも、通知はもう出ている
    return Response.json({ ok: true, count: all.length, told });
  } catch (e) { console.error('note-sales', e.message); return Response.json({ error: 'server' }, { status: 500 }); }
};
