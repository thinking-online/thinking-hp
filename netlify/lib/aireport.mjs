/**
 * シンク（AI）の月のレポート — 集計とページ（PDF で保存できる形）
 *
 * 数字のもと：ai_calls（シンクを使うたびに残す記録）。金額はトークン数 × 単価（settings 'ai_budget'）で出す見込み。
 * 残高の見込み：ai_budget.base_usd（てったさんが Console で見た残高）−（その時刻より後に、塾の鍵で使った分）
 *   ※ 同じ Claude の組織でほかの用途にも使うと、その分は入らない。ずれたら base_usd / base_at を入れ直す
 * リンクは月ごとの署名つき（PORTAL_SECRET）。ログインなしで開けるのは、その月のページだけ
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db, setting } from './db.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const key = () => { const k = env('PORTAL_SECRET') || env('SUPABASE_SECRET_KEY'); if (!k) throw new Error('ai-report: 署名の鍵がない'); return k; };
export const sign = month => createHmac('sha256', key()).update('ai-report:' + month).digest('base64url').slice(0, 32);
export function okSig(month, sig) {
  const a = Buffer.from(sign(month)), b = Buffer.from(String(sig || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}
export const reportUrl = month => 'https://thinking-online.com/.netlify/functions/ai-report?m=' + month + '&s=' + sign(month);

const jst = d => new Date(Date.parse(d) + 9 * 3600e3);
export function lastMonth(now = new Date()) {
  const d = jst(now.toISOString()); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
}
const range = m => { const [y, mo] = m.split('-').map(Number); return [new Date(Date.UTC(y, mo - 1, 1) - 9 * 3600e3), new Date(Date.UTC(y, mo, 1) - 9 * 3600e3)]; };

async function all(path) {
  const out = [];
  for (let off = 0; ; off += 1000) {
    const r = await db(path + '&limit=1000&offset=' + off);
    out.push(...r); if (r.length < 1000) return out;
  }
}

const TASK_JA = { ask: '写真の質問（解説）', verify: '解説の確かめ', tie: '解き直し', ten: '添削', read: '答案の文字起こし', drill: '問題集づくり', chat: '会話', line: 'ひとこと' };
export async function compute(month) {
  const B = { usd_jpy: 155, in_per_m: 4, out_per_m: 20, ...(await setting('ai_budget', {})) };
  // 単価（100万トークンあたりのドル）。AI ごとに違う。分からないものは Opus の値で見積もる
  const PRICE = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], ...(B.prices || {}) };
  const usd = c => { const p = PRICE[c.model] || [B.in_per_m, B.out_per_m]; return (c.input_tokens * p[0] + c.output_tokens * p[1]) / 1e6; };
  const [a, z] = range(month), [pa] = range(prevMonth(month));
  const rows = await all('ai_calls?select=at,person_id,kind,task,model,route,input_tokens,output_tokens&at=gte.' + encodeURIComponent(pa.toISOString()) + '&at=lt.' + encodeURIComponent(z.toISOString()) + '&order=at');
  const cur = rows.filter(r => Date.parse(r.at) >= +a), prev = rows.filter(r => Date.parse(r.at) < +a);
  const sum = L => L.reduce((s, c) => s + usd(c), 0);
  const people = new Map();
  for (const c of cur) { const p = people.get(c.person_id) || { n: 0, usd: 0 }; p.n++; p.usd += usd(c); people.set(c.person_id, p); }
  const ids = [...people.keys()];
  const names = ids.length ? await db('people?select=id,name,kind&id=in.(' + ids.join(',') + ')') : [];
  const nm = new Map(names.map(p => [p.id, p.name + (p.kind === 'staff' ? '（先生）' : '')]));
  const days = new Array(range(month)[1].getTime() - a.getTime() > 0 ? Math.round((z - a) / 86400e3) : 30).fill(0);
  for (const c of cur) days[jst(c.at).getUTCDate() - 1] += usd(c);
  const kinds = {}; for (const c of cur) { const k = TASK_JA[c.task] || (c.kind === 'chat' ? '会話' : c.kind === 'json' ? '聞く・添削など' : 'そのほか'); kinds[k] = kinds[k] || { n: 0, usd: 0 }; kinds[k].n++; kinds[k].usd += usd(c); }
  // 残高の見込み（塾の鍵で払った分だけ引く）
  const spentSince = await all('ai_calls?select=model,input_tokens,output_tokens,route&route=eq.own&at=gte.' + encodeURIComponent(B.base_at || '2000-01-01'));
  const balance = B.base_usd != null ? B.base_usd - sum(spentSince) : null;
  return {
    month, B, total: sum(cur), calls: cur.length, prevTotal: sum(prev), prevCalls: prev.length,
    own: sum(cur.filter(c => c.route === 'own')), gateway: sum(cur.filter(c => c.route && c.route !== 'own')),
    users: people.size, kinds, days,
    top: [...people.entries()].sort((x, y) => y[1].usd - x[1].usd).slice(0, 10).map(([id, p]) => ({ name: nm.get(id) || '（不明）', ...p })),
    balance, baseUsd: B.base_usd, baseAt: B.base_at,
  };
}
function prevMonth(m) { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 2, 1)); return d.toISOString().slice(0, 7); }

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const yen = (u, B) => '¥' + Math.round(u * B.usd_jpy).toLocaleString('ja-JP');
export const dol = u => '$' + u.toFixed(2);

export function summaryText(R) {
  const B = R.B, d = R.total - R.prevTotal;
  return '【シンクの利用 ' + R.month.replace('-', '年') + '月】\n' +
    '使った額：' + yen(R.total, B) + '（' + dol(R.total) + '）／' + R.calls + '回・' + R.users + '人\n' +
    '前の月より：' + (d >= 0 ? '+' : '−') + yen(Math.abs(d), B) + '\n' +
    (R.balance != null ? '残高の見込み：' + dol(R.balance) + '（約' + yen(R.balance, B) + '）\n' : '') +
    '詳しいレポート（PDFで保存できます）\n' + reportUrl(R.month);
}

export function page(R) {
  const B = R.B, max = Math.max(...R.days, 0.0001), [y, m] = R.month.split('-');
  const W = 640, H = 140, bw = W / R.days.length;
  const bars = R.days.map((v, i) => '<rect x="' + (i * bw + 1).toFixed(1) + '" y="' + (H - v / max * (H - 16)).toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + (v / max * (H - 16)).toFixed(1) + '" rx="1.5"/>').join('');
  const ticks = [1, 10, 20, R.days.length].map(d => '<text x="' + ((d - 0.5) * bw).toFixed(1) + '" y="' + (H + 17) + '" text-anchor="middle">' + d + '日</text>').join('');
  const d = R.total - R.prevTotal;
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>シンクの利用レポート ${y}年${+m}月</title>
<style>
:root{--ink:#0f1b2d;--ink2:#3c4a5e;--muted:#6b778a;--line:#dfe4ea;--accent:#1f4fd1;--soft:#eef3ff;--good:#127a4a;--warn:#b5560b}
*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:var(--ink);font:15px/1.6 "Hiragino Sans","Noto Sans JP",system-ui,sans-serif}
.pg{max-width:760px;margin:0 auto;padding:32px max(5vw,16px) 48px;background:#fff;min-height:100vh}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-bottom:2px solid var(--ink);padding-bottom:12px}
h1{margin:0;font-size:28px;letter-spacing:-.01em}header small{display:block;color:var(--muted);font-size:13px}
.btn{border:none;border-radius:8px;background:var(--accent);color:#fff;font:inherit;font-weight:700;padding:10px 16px;cursor:pointer;white-space:nowrap}
.kpi{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:24px 0}
.kpi div{border:1px solid var(--line);border-radius:12px;padding:12px 14px}.kpi span{display:block;font-size:12px;color:var(--muted)}
.kpi b{display:block;font-size:26px;font-variant-numeric:tabular-nums;line-height:1.25}.kpi em{font-style:normal;font-size:12px;color:var(--ink2)}
h2{font-size:16px;margin:28px 0 8px}
svg{width:100%;height:auto;display:block}svg rect{fill:var(--accent)}svg text{font-size:13px;fill:var(--muted)}svg line{stroke:var(--line)}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:8px 6px;border-bottom:1px solid var(--line);text-align:right;font-size:14px}
th:first-child,td:first-child{text-align:left}th{font-size:12px;color:var(--muted);font-weight:600}
.note{font-size:12px;color:var(--muted);line-height:1.7;margin-top:24px}
@media (max-width:520px){.kpi{grid-template-columns:1fr 1fr}.kpi div:first-child{grid-column:1/3}header{flex-direction:column;align-items:flex-start}}
@media print{body{background:#fff}.pg{padding:0;max-width:none}.btn{display:none}}
</style></head><body><div class="pg">
<header><div><small>オンライン塾 THINKING ／ 塾生ポータル</small><h1>シンクの利用レポート　${y}年${+m}月</h1></div><button class="btn" onclick="print()">PDFで保存</button></header>
<section class="kpi">
<div><span>使った額（見込み）</span><b>${yen(R.total, B)}</b><em>${dol(R.total)}・前の月より ${d >= 0 ? '+' : '−'}${yen(Math.abs(d), B)}</em></div>
<div><span>使った回数</span><b>${R.calls.toLocaleString('ja-JP')}回</b><em>${R.users}人が使った</em></div>
<div><span>残高の見込み</span><b>${R.balance != null ? dol(R.balance) : '—'}</b><em>${R.balance != null ? '約' + yen(R.balance, B) : '残高が未登録'}</em></div>
</section>
<h2>日ごとの使った額</h2>
<svg viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="日ごとの使った額"><line x1="0" x2="${W}" y1="${H}" y2="${H}"/>${bars}${ticks}</svg>
<h2>使い方ごと</h2>
<table><thead><tr><th>使い方</th><th>回数</th><th>額</th></tr></thead><tbody>
${Object.entries(R.kinds).map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + v.n + '回</td><td>' + yen(v.usd, B) + '</td></tr>').join('') || '<tr><td colspan="3">この月は使われていません</td></tr>'}
</tbody></table>
<h2>よく使った人（上位10人）</h2>
<table><thead><tr><th>名前</th><th>回数</th><th>額</th></tr></thead><tbody>
${R.top.map(p => '<tr><td>' + esc(p.name) + '</td><td>' + p.n + '回</td><td>' + yen(p.usd, B) + '</td></tr>').join('') || '<tr><td colspan="3">—</td></tr>'}
</tbody></table>
<p class="note">
・額は、使ったトークン数 × AI ごとの単価（100万トークンあたり、Opus 5.5 は入力 $4・出力 $20、Sonnet 5.5 は $2・$10、Haiku 5.5 は $0.10・$0.50）で出した見込みです。1ドル ${B.usd_jpy}円で計算しています。<br>
・このうち塾の Claude API の鍵で払った分：${dol(R.own)}${R.gateway > 0.005 ? '／Netlify 側の鍵で払った分：' + dol(R.gateway) : ''}<br>
・残高の見込みは、${R.baseAt ? esc(jst(R.baseAt).toISOString().slice(0, 10)) : '—'} に Claude Console で見た残高 ${R.baseUsd != null ? dol(R.baseUsd) : '—'} から、塾の鍵で使った分を引いたものです。同じ組織でほかの用途にも使うと、実際の残高はこれより少なくなります。正しい残高は Claude Console のダッシュボードで確かめてください。<br>
・作成：${esc(jst(new Date().toISOString()).toISOString().slice(0, 16).replace('T', ' '))}（日本時間）
</p></div></body></html>`;
}

/** 先生全員の LINE に、その月のまとめを送る（settings 'line' の off / test / live に従う） */
export async function sendReport(month) {
  const { sendLine } = await import('./line.mjs');
  const R = await compute(month), text = summaryText(R);
  const staff = await db('people?select=id,name,line_user_id&kind=eq.staff');
  const sent = [];
  for (const p of staff) sent.push(await sendLine({ personId: p.id, lineUserId: p.line_user_id, name: p.name }, text, { kind: 'ai_report' }));
  return { month, total: R.total, calls: R.calls, sent };
}
