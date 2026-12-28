/**
 * セミナーの、1人ずつの入口 — GET /live/<鍵>（合宿の人。塾長 2026/12/28：だれが参加したかを残したい）
 * 始まる5分前から終わりまで、押した人を記録して Zoom へ飛ばす。学年に合う回を、開いた時に設定（camp.semi）から選ぶ。
 * 記録や名前入りのリンクがだめでも、共通の URL で必ず入れる。塾生には出さない。
 */
import { db, setting } from '../lib/db.mjs';
import { goZoom } from '../lib/golink.mjs';
import { pick, MAE } from '../lib/seminar.mjs';
import { goLink } from '../lib/semi-log.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = t => { const d = new Date(t + 9 * 3600e3); return d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
function page(title, body, status = 200) {
  return new Response('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(title) + '</title>' +
    '<style>body{margin:0;font:16px/1.7 system-ui,sans-serif;background:#f6f4ef;color:#1d1d1f;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:0 16px}main{max-width:420px;background:#fff;border-radius:14px;padding:28px 24px}h1{font-size:20px;margin:0 0 8px}p{margin:0;color:#444}</style></head>' +
    '<body><main><h1>' + esc(title) + '</h1><p>' + body + '</p></main></body></html>', { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default async (req, ctx) => {
  const key = String((ctx && ctx.params && ctx.params.key) || new URL(req.url).pathname.split('/').pop() || '');
  if (!/^[a-f0-9]{16,40}$/.test(key)) return page('リンクが違います', '家勉部の画面から、もう一度開いてください。', 404);
  try {
    const [rows, cfg] = await Promise.all([db('camp_members?select=member_id,code,pen_name,level,juku,mihon,ippan_members!inner(person_id,stopped,tester)&room_key=eq.' + key), setting('camp', {})]);
    const cm = rows && rows[0], i = cm && (Array.isArray(cm.ippan_members) ? cm.ippan_members[0] : cm.ippan_members);
    if (!cm || cm.mihon || !i || i.stopped) return page('このリンクは使えません', '家勉部の画面から、もう一度開いてください。', 404);
    const s = pick(cfg, { lv: cm.level, juku: !!(cm.juku || i.person_id), tester: !!i.tester });
    if (!s) return page('いまは開いていません', 'セミナーが終わったか、まだ準備ができていません。');
    if (!s.url) { const a = Date.parse(s.start) - MAE; return page(Date.now() < a ? hm(a) + 'から入れます' : 'いま、入口を準備しています', '少したってから、もう一度開いてください。'); }
    const ua = req.headers.get('user-agent') || '';
    if (/\bLine\//i.test(ua) && !/openExternalBrowser/.test(req.url)) return goZoom(req, s.url, page);   // LINE から外へ開き直す1回目は数えない
    return goZoom(req, await goLink(cm, s.id, s.url, ua).catch(() => s.url), page);
  } catch (e) {
    console.error('live', e.message);
    return page('うまく開けませんでした', '少したってから、もう一度開いてください。', 500);
  }
};
export const config = { path: '/live/:key' };
