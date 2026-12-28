/* 合宿の画面に出す、セミナーのお知らせ（塾長 2026/12/28）。中身は settings の camp.semi（書き方は docs/IEBENBU.md「セミナーのお知らせ」）。
 *   pick(camp の設定, { lv, juku, tester }, いま) … その人の学年に合う1件。
 *     undefined … semi が無い（今までと同じ返事）／ null … 今は出す物が無い（開いたままの画面からも消える）
 * 入口の URL は、始まる5分前から終わりまでの間だけ渡す。どんな値が入っていても、例外は出さない。 */
export const MAE = 5 * 60e3;   // 塾長 2026/12/28：30分前では早い。5分前から
const str = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
const pic = x => (typeof x === 'string' && /^\/app\/img\/[\w-]{1,40}\.webp$/.test(x) ? x : '');   // 画像は app/img の webp だけ
function https(u) { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch { return ''; } }

export function pick(cfg, who, now = Date.now()) {
  try {
    const s = cfg && cfg.semi;
    if (s === undefined || s === null) return undefined;
    if (!(s.on === true || (s.on === 'tester' && who.tester)) || !Array.isArray(s.list)) return null;   // on: 'tester' … 確かめる人だけに出す
    if (who.juku) return null;   // 塾生には出さない（設定でも出せない。塾長 2026/12/28）
    const L = s.list.map(x => {
      const id = str(x && x.id, 20), title = str(x && x.title, 40), a = Date.parse(x && x.start), z = Date.parse(x && x.end);
      return id && title && a < z && now < z && Array.isArray(x.lv) && x.lv.includes(who.lv) ? { x, id, title, a, z } : null;
    }).filter(Boolean).sort((p, q) => p.a - q.a);
    if (!L.length) return null;
    const { x, id, title, a, z } = L[0], url = now >= a - MAE ? https(x.url) : '', img = pic(x.img), icon = pic(x.icon);
    return { id, title, lead: str(x.lead, 120), start: new Date(a).toISOString(), end: new Date(z).toISOString(), now, ...(img ? { img } : {}), ...(str(x.stamp, 8) ? { stamp: str(x.stamp, 8), sub: str(x.sub, 14), call: str(x.call, 14) } : {}), ...(icon ? { icon } : {}), ...(url ? { url } : {}) };
  } catch { return null; }
}
