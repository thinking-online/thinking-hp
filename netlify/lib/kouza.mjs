/**
 * 家勉部の有料講座（本入部・講座）の申込と支払い。2026/12/21（お金の作り方は案A：共通テスト講座と同じ形）。
 *
 * 流れ：家勉部の申込の画面 → apply（申込番号 K＋6けた を決める）→ Stripe の支払いリンクを
 *       client_reference_id=kz-講座-申込番号 を付けて開く → 払い終わると Stripe が今ある Webhook（stripe-kyotsu）へ
 *       → 「kz-」で始まる支払いは paid()（ここ）→ 講座が開く・Slack の売上通知（arc_売上通知）に知らせる
 * 表：kouza_orders（supabase/migrations/0059_kouza.sql）。支払いリンク：settings の kouza_pay { live: {講座: URL}, test: {講座: URL} }
 *   live にリンクがある講座が「受付中」。test のリンクは確かめる人（ippan_members.tester）だけに出し、テストの支払いも確かめる人の分だけ受ける。
 * 本入部は毎月払い（2026/12/21 塾長）：最初の支払いで開き、やめた知らせ（customer.subscription.deleted）で subEnded() が「取り消し」にする。
 *   次の月からの支払い（invoice.paid）は、何もしなくても開いたまま。売上の報告で毎月分も数えるなら、その時に invoice.paid を足す。
 * 売上の報告：paid_at・yen・pay_method・test を残す。日ごと・月ごとの報告は sales()（test は数えない）。
 * 値段・名前は画面の app/ippan/kouza.js の LIST と同じにする（変えたら両方）。
 */
import crypto from 'node:crypto';
import { db, dbAll, setting } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { tellSold } from './uriage.mjs';
import '../../app/ippan/daigaku.js';   // 大学・学部別の20セットの表（画面と同じ1つのファイル）。globalThis.DAIGAKU に入る
import '../../app/ippan/daigaku-irai.js';   // 20セット以外の表（DAIGAKU.chumon）。daigaku.js の後に読む

const DAI = globalThis.DAIGAKU;

/* 20セット以外の申し込み（irai.mjs）に「作れる」と返事した物。講座の名前は irai＋受付番号の6けた。表には並べず（Object.keys には出ない）、名前で引いた時だけこれを返す */
const IRAI = { name: '大学・学部別講座（お申し込みの学部） 英語', price: DAI.price, link: 'daigaku', dai: true, irai: true }, isIrai = id => /^irai\d{6}$/.test(String(id));
export const COURSES = new Proxy({
  honnyubu: { name: '家勉部 本入部', price: 980, plans: { month: { price: 980, link: 'honnyubu', label: '月払い' }, year: { price: 9800, link: 'honnyubu_year', label: '年払い' } } },
  daigaku: { name: '大学・学部別講座', price: DAI.price, group: true },   // まとめの名前。申込は学部ごと（下で足す）。1セット 39,800円・買い切り（塾長 2026/12/28）。受付は kouza_pay.live に daigaku のリンクを入れるまで開かない
  kobun: { name: '古典講座', price: 4980, room: true },   // 2026/12/22 一から作った物に差しかえて、okke の印を外した（受付は、まだ開けていない）
  sugaku: { name: '数学講座', price: 4980, group: true },   // まとめの名前。申込は下の科目ごと（塾長 2026/12/21：それぞれ 4,980円）
  rika: { name: '理科講座', price: 4980, group: true },
  // link … 支払いリンク（settings の kouza_pay の名前）。値段が同じなので、数学・理科で1本ずつを科目で共用。どの科目かは申込番号でわかる
  sugaku1a: { name: '数学1A', price: 4980, link: 'sugaku', room: true },
  sugaku2bc: { name: '数学2BC', price: 4980, link: 'sugaku', room: true },
  sugaku3: { name: '数学3', price: 4980, link: 'sugaku', room: true },
  butsurik: { name: '物理基礎', price: 4980, link: 'rika', room: true },
  kagakuk: { name: '化学基礎', price: 4980, link: 'rika', room: true },
  seibutsuk: { name: '生物基礎', price: 4980, link: 'rika', room: true },
  chigakuk: { name: '地学基礎', price: 4980, link: 'rika', room: true },
  butsuri: { name: '物理', price: 4980, link: 'rika', room: true },
  kagaku: { name: '化学', price: 4980, link: 'rika', room: true },
  seibutsu: { name: '生物', price: 4980, link: 'rika', room: true },
  shakai: { name: '社会講座', price: 4980, group: true },   // 社会：値段は1科目 4,980円（塾長 2026/12/22）。同じ日に一覧へ並べた（塾長）。受付は kouza_pay.live に shakai のリンクを入れるまで開かない
  nihonshi: { name: '日本史', price: 4980, link: 'shakai', room: true },
  sekaishi: { name: '世界史', price: 4980, link: 'shakai', room: true },
  chiri: { name: '地理', price: 4980, link: 'shakai', room: true },
  seikei: { name: '政治経済', price: 4980, link: 'shakai', room: true },
  rinri: { name: '倫理', price: 4980, link: 'shakai', room: true },
  // 中学生（塾長 2026/12/22）：学年ごとに1つ 4,980円・3学年セット 9,800円。支払いリンクは、学年が chugaku（3学年で共用）・セットが chuset。2026/12/22 に一覧へ並べた（塾長）。受付は kouza_pay.live にリンクを入れるまで開かない
  chugaku: { name: '中学生講座', price: 4980, group: true },
  chu1: { name: '中1講座', price: 4980, link: 'chugaku', room: true },
  chu2: { name: '中2講座', price: 4980, link: 'chugaku', room: true },
  chu3: { name: '中3講座', price: 4980, link: 'chugaku', room: true },
  chuset: { name: '中学 3学年セット', price: 9800, grants: ['chu1', 'chu2', 'chu3'] },   // grants … 払うと、この3つが開く
}, { get: (o, k) => o[k] || (isIrai(k) ? IRAI : undefined) });   // room … 買った人の部屋がある講座（kouza-room.mjs）
/* 大学・学部別の20セット（表は app/ippan/daigaku.js だけ）：支払いリンクは daigaku の1本を共用。grants … 払うと、その学部の部屋が全部開く（部屋を足すと、もう払った人にも自動で加わる） */
for (const s of DAI.sets) COURSES[s.id] = { name: s.name + ' 英語', price: DAI.price, link: 'daigaku', dai: true, grants: s.rooms.map(r => r.id) };
/* 学部の部屋（申し込む物ではないので COURSES には入れない）{ 部屋の id: 名前 } */
export const DROOMS = Object.fromEntries([...DAI.sets, ...DAI.chumon].flatMap(s => s.rooms.map(r => [r.id, s.name + ' ' + r.name])));
const CHROOM = new Set(DAI.chumon.flatMap(s => s.rooms.map(r => r.id)));   // 20セット以外の部屋は、1/4 を待たずに開く
export const chumonOf = x => DAI.chumon.find(s => s.uni === x.uni && s.fac === x.fac) || null;
/* 買った人に部屋を開くか（cfg … settings の kouza_room）。学部の部屋は、open に入れてあっても DAI.open（1/4 0:00）までは開かない */
export const roomOpen = (cfg, id, now = Date.now()) => !!(cfg && cfg.open && cfg.open[id]) && (!DROOMS[id] || CHROOM.has(id) || now >= Date.parse(DAI.open));
/* okke … 中身のもとが Dr.okke の解説の講座（塾長 2026/12/22：塾生以外に売ってよいと確かめていない）。印がある間は、kouza_pay.live にリンクがあっても受付中にならず、申し込めない（確かめる人の pre・test は今のまま）。
   オリジナルに差しかえて、別の担当の確かめが0件になってから外す（手順は scripts/kouza-room/SASHIKAE.md）。リンクを共用する科目（数学・理科）は、全部の印が外れるまで1つも開かない */
export const mada = link => Object.entries(COURSES).some(([id, c]) => c.okke && (c.link || id) === link);
const IDS = Object.keys(COURSES);
/* 払い方の種類（本入部だけ月払い・年払い。2026/12/21 塾長：年払い 9,800円・途中でやめても返金なし・期間の終わりまで使える）
   支払いリンクの名前は plans の link（月払い＝honnyubu・年払い＝honnyubu_year）。client_reference_id は年払いだけ最後に -y */
const plansOf = id => COURSES[id].plans || { one: { price: COURSES[id].price, link: COURSES[id].link || id, label: '' } };
const refFor = (id, no, plan) => 'kz-' + id + '-' + no + (plan === 'year' ? '-y' : '');
const yenStr = n => Number(n || 0).toLocaleString('ja-JP');
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const err = code => Object.assign(new Error(code), { code });   // 受け口が { error: code } で返す
const STRIPE = u => /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\//.test(String(u || ''));

/* 支払いリンク（1分ためる） */
let cfgCache = null;
export async function payCfg() {
  if (!cfgCache || Date.now() - cfgCache.at > 60e3) {
    const v = await setting('kouza_pay', {}).catch(() => ({}));
    cfgCache = { at: Date.now(), v: { live: (v && v.live) || {}, pre: (v && v.pre) || {}, test: (v && v.test) || {} } };
  }
  return cfgCache.v;
}
/* その人に出す支払いリンク：確かめる人はテストのリンクがあればそちら、ほかの人は本番のリンクだけ */
function linkFor(c, id, tester) {
  if (tester && STRIPE(c.test[id])) return { url: c.test[id], test: true };
  if (tester && STRIPE(c.pre[id])) return { url: c.pre[id], test: false, pre: true };   // 本番のリンクを、全員に開く前に確かめる人だけに
  if (STRIPE(c.live[id]) && !mada(id)) return { url: c.live[id], test: false };
  return null;
}
/* ログインなしで見られる「受付中」の講座（講座のページが使う） */
/* 部屋を開いた講座（settings の kouza_room.open。画面が「準備中」と「ひらく」を分ける） */
export async function roomMap() { const v = await setting('kouza_room', {}).catch(() => ({})), o = {}; for (const id of [...IDS.filter(k => COURSES[k].room), ...Object.keys(DROOMS)]) if (roomOpen(v, id)) o[id] = true; return o; }
export async function openMap() {
  const c = await payCfg(), o = {};
  for (const id of IDS) if (!COURSES[id].link) for (const p of Object.values(plansOf(id))) o[p.link] = !COURSES[id].hidden && !mada(p.link) && STRIPE(c.live[p.link]);
  return o;   // { honnyubu, honnyubu_year, daigaku, … }
}

async function ordersOf(memberId) {
  return (await db('kouza_orders?select=*&member_id=eq.' + encodeURIComponent(memberId))) || [];
}
/* 解約を予約して、払った期間が終わったか（Webhook が来なくても、日付で分かる） */
export const ended = (r, now = Date.now()) => !!(r && r.status === 'paid' && r.cancel_state === 'scheduled' && r.cancel_at && Date.parse(r.cancel_at) <= now);
/* 前の解約の印を消す（もう一度本入部した時。残っていると、払っても鍵が開かない） */
const CLEAR_CANCEL = { cancel_state: null, cancel_at: null, cancel_requested_at: null, cancel_reason: null, cancel_note: null, cancel_done: false, cancel_lock_at: null, period_end: null };
/* me.kouza：払い済みの講座 { honnyubu: true, … }。表がまだ無い時なども、ログインを止めないよう {} を返す */
export async function paidMap(memberId) {
  try {
    const o = {};
    const now = Date.now();
    // 解約を予約した人は、払った期間の終わり（cancel_at）までは本入部のまま。過ぎたら Webhook が来なくても外す
    for (const r of await ordersOf(memberId)) if (r.status === 'paid' && !ended(r, now)) for (const k of [r.kouza, ...((COURSES[r.kouza] || {}).grants || [])]) o[k] = true;   // セットは、中の講座も開く
    const ir = Object.keys(o).filter(isIrai);
    if (ir.length) try {   // 20セット以外：払った大学・学部の中身（できた物）を開く。読めなくても、ほかの講座は開いたまま
      const at = Object.fromEntries((await ordersOf(memberId)).map(r => [r.kouza, r.paid_at]));
      for (const x of (await db('kouza_irai?select=no,uni,fac,deliver&member_id=eq.' + encodeURIComponent(memberId) + '&no=in.(' + ir.map(k => 'R' + k.slice(4)).join() + ')')) || []) {
        const s = chumonOf(x); o['irai' + x.no.slice(1)] = { n: x.uni + ' ' + x.fac + ' 英語', c: s ? s.id : '', d: x.deliver, p: at['irai' + x.no.slice(1)] };
        if (s) for (const k of [s.id, ...s.rooms.map(r => r.id)]) o[k] = true;
      }
    } catch (e) { console.error('kouza chumon', e.message); }
    return o;
  } catch (e) { console.error('kouza paidMap', e.message); return {}; }
}

/** 入れる講座：払い済み ＋ 塾生に無料で開いている講座（member.jkouza。netlify/lib/juku.mjs の courses） */
export const haveMap = async member => ({ ...(member.jkouza || {}), ...(await paidMap(member.id)) });

/** 本入部している人の全員（自習室のリンクを止める時に使う）。読めない時は止まる（空と読みちがえて、全員のリンクを止めないように） */
export async function honbuIds(now = Date.now()) {
  return new Set((await dbAll('kouza_orders?select=id,member_id,status,cancel_state,cancel_at&kouza=eq.honnyubu&status=eq.paid&order=id')).filter(r => !ended(r, now)).map(r => r.member_id));
}

/* いま、だれかが支払いの画面を開いているかもしれないか（30分）。'self' 子ども・'oya' 保護者・'' なし。二重払いを防ぐ知らせに使う */
export const goMark = (o, now = Date.now()) => (o && o.status === 'applied' && o.go_at && now - Date.parse(o.go_at) < 30 * 60e3 ? o.go_by || '' : '');

/* その講座が入ったセットを払い済みなら、その申込 */
const owned = (rows, id) => rows.find(r => r.status === 'paid' && ((COURSES[r.kouza] || {}).grants || []).includes(id));

/* 「作れる」と返事した申し込みの行。その人の物だけ・返事の前と「作れない」は支払いに進めない */
const dueOf = t => { const d = new Date(new Date(t).getTime() + (7 * 24 + 9) * 3600e3); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + '日月火水木金土'[d.getUTCDay()] + '）'; };   // 払った日から7日後（日本時間）
async function iraiOf(memberId, id) {
  const r = await db('kouza_irai?select=no,uni,fac,status,deliver&no=eq.R' + id.slice(4) + '&member_id=eq.' + encodeURIComponent(memberId)), x = r && r[0];
  if (!x || !['ok', 'paid'].includes(x.status)) throw err('bad_kouza');
  return { ...x, name: x.uni + ' ' + x.fac + ' 英語' };
}

/* 申込の画面の中身（講座ごと） */
export async function view(member, id) {
  if (!COURSES[id]) throw err('bad_kouza');
  const [c, rows, ir] = await Promise.all([payCfg(), ordersOf(member.id), isIrai(id) ? iraiOf(member.id, id) : null]);
  if (COURSES[id].group) {   // まとめの名前（支払いリンクから戻った時は、数学・理科までしかわからない）→ いちばん新しい申込の科目
    const o = rows.filter(r => COURSES[r.kouza] && COURSES[r.kouza].link === id).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0];
    if (!o) return { id, choose: true };
    id = o.kouza;
  }
  const o = owned(rows, id) || rows.find(r => r.kouza === id) || null;
  const plans = Object.entries(plansOf(id)).map(([plan, p]) => {
    const l = linkFor(c, p.link, !!member.tester);
    return { plan, label: p.label, price: p.price, open: !!l, test: !!(l && l.test), pre: !!(l && l.pre),
      cardUrl: l && o && o.status === 'applied' ? l.url + (l.url.includes('?') ? '&' : '?') + 'client_reference_id=' + encodeURIComponent(refFor(id, o.app_no, plan)) : '' };
  }).filter(p => p.open && !COURSES[id].hidden);
  const first = plans[0] || null;
  return {
    id, name: ir ? ir.name : COURSES[id].name, price: COURSES[id].price, deliver: ir ? ir.deliver : undefined, cid: ir ? (chumonOf(ir) || {}).id : undefined,   // deliver … 渡せる日（申し込みの返事）
    open: !!first, test: plans.some(p => p.test), pre: plans.some(p => p.pre),
    plans: COURSES[id].plans ? plans : undefined,   // 本入部だけ（月払い・年払いのうち受付中の物）
    status: o ? (ended(o) ? 'canceled' : o.status) : 'none', appNo: o ? o.app_no : '', plan: o ? o.plan || '' : '', paidAt: o && o.status === 'paid' && !ended(o) ? o.paid_at : null,
    cardUrl: first ? first.cardUrl : '',
    oyaAt: o && o.status === 'applied' ? o.oya_at || null : null, going: goMark(o) === 'oya',   // 保護者の方に送った日時・保護者がいま支払いの画面を開いているか
  };
}

/* 申し込む（申込番号を決める）。受付中の講座だけ。2回押しても同じ番号
   how … self 自分で支払いの画面へ進む・oya 保護者の方に送る（リンクは受け口が kouza-oya.mjs の鍵で作る） */
export async function apply(member, id, how) {
  if (!COURSES[id] || COURSES[id].group || COURSES[id].hidden) throw err('bad_kouza');   // 数学・理科は科目を選んでから
  if (isIrai(id)) await iraiOf(member.id, id);
  const c = await payCfg();
  if (!Object.values(plansOf(id)).some(p => linkFor(c, p.link, !!member.tester))) throw err('not_open');
  const rows = await ordersOf(member.id);
  if (owned(rows, id)) return view(member, id);   // もう持っている（セットで買った）人に、もう一度払わせない
  const o = rows.find(r => r.kouza === id);
  if (o && (o.status === 'canceled' || ended(o))) await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ status: 'applied', ...CLEAR_CANCEL, updated_at: new Date().toISOString() }) });
  else if (o && o.status === 'applied') await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ updated_at: new Date().toISOString() }) });   // 支払いから戻った時に、どの科目だったかを見る
  if (!o) {
    for (let i = 0; i < 6; i++) {
      const no = 'K' + String(crypto.randomInt(100000, 1000000));
      try {
        await db('kouza_orders', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: member.id, kouza: id, app_no: no }) });
        break;
      } catch (e) {
        if (!/409|23505/.test(e.message)) throw e;
        if ((await ordersOf(member.id)).some(r => r.kouza === id)) break;   // 同時に2回押した
      }
    }
  }
  const at = new Date().toISOString(), mark = how === 'oya' ? { oya_at: at } : how === 'self' ? { go_at: at, go_by: 'self' } : null;
  if (mark) await db('kouza_orders?member_id=eq.' + encodeURIComponent(member.id) + '&kouza=eq.' + id + '&status=eq.applied', { method: 'PATCH', body: JSON.stringify(mark) });
  return view(member, id);
}

/* ---------- Stripe の支払い（stripe-kyotsu.mjs が「kz-」で始まる支払いをここへ渡す） ----------
   s … checkout.session、live … 本番の支払いか（テストの支払いは確かめる人の分だけ受ける） */
export function refOf(s) {
  const m = /^kz-([a-z0-9]+)-(K\d{6})(-y)?$/.exec(String(s.client_reference_id || ''));
  if (!m || !COURSES[m[1]] || (m[3] && !COURSES[m[1]].plans)) return null;
  return { kouza: m[1], appNo: m[2], plan: COURSES[m[1]].plans ? (m[3] ? 'year' : 'month') : null };
}
/* 2回払いの記録（Slack が届かなくても残る）。カード・メール・名前は入れない */
async function twice(o, s, kind) {
  try { await db('kouza_audit', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: o.member_id, order_id: o.id, action: 'paid_twice', result: kind, detail: { session: s.id, yen: s.amount_total, sub: !!s.subscription } }) }); } catch (e) { console.error('kouza twice', e.message); }
}
export async function paid(s, live) {
  const ref = refOf(s), yen = s.amount_total, who = (s.customer_details && (s.customer_details.name || s.customer_details.email)) || '';
  if (!ref) {
    await slackSales(`:warning: *家勉部の講座：申込番号の読めないカード払い　+${yenStr(yen)}円*${live ? '' : '（テスト）'}\n名前・メール：${esc(who || 'なし')}\nStripe の入金一覧で確かめてください。`);
    return { ok: true, unknown: true };
  }
  const rows = await db('kouza_orders?select=*,ippan_members(nickname,line_name,tester,level)&app_no=eq.' + ref.appNo);
  const o = rows && rows[0];
  if (!o || o.kouza !== ref.kouza) {
    await slackSales(`:warning: *家勉部の講座：申込の見つからないカード払い　+${yenStr(yen)}円*${live ? '' : '（テスト）'}\n申込番号 ${ref.appNo}（${ref.kouza}）　名前・メール：${esc(who || 'なし')}\nStripe の入金一覧で確かめてください。`);
    return { ok: true, unknown: true };
  }
  const mem = o.ippan_members || {};
  if (!live && !mem.tester) return { ok: true, skip: 'test_not_tester' };   // テストの支払いで、本物の人の講座は開かない
  if (o.status === 'paid') {
    if (o.stripe_session !== s.id) {
      await twice(o, s, 'same');
      await slackSales(`:warning: *家勉部の講座：もう開いている人から、もう1回カード払いがありました（2回払いの可能性）*${live ? '' : '（テスト）'}\n申込番号 *${o.app_no}*　${esc(COURSES[o.kouza].name)}　金額：${yenStr(yen)}円　名前・メール：${esc(who || 'なし')}\nStripe の入金一覧で確かめて、2回目の分を返金してください。`
        + (s.subscription ? '\n*自動更新の契約も2つになっています。* 返金だけだと、次の更新でまた引き落とされます。2つ目の契約（あとからできた方）も Stripe で止めてください。' : ''));
    }
    return { ok: true, already: true };
  }
  const at = new Date().toISOString();
  const r = await db('kouza_orders?id=eq.' + o.id + '&status=neq.paid', { method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ ...CLEAR_CANCEL, status: 'paid', yen: Number(yen) || 0, pay_method: 'card', test: !live, stripe_session: s.id, stripe_link: s.payment_link || null, stripe_sub: s.subscription || null, stripe_customer: (s.customer && typeof s.customer === 'object' ? s.customer.id : s.customer) || null, plan: ref.plan, paid_at: at, updated_at: at }) });   // stripe_customer は解約の時の本人の確かめに使う（署名つきの知らせの値だけ）
  if (!r || !r[0]) return { ok: true, already: true };
  const mine = (await ordersOf(o.member_id).catch(() => [])).filter(x => x.id !== o.id && x.status === 'paid' && COURSES[x.kouza]), g = COURSES[o.kouza].grants || [];
  const over = mine.filter(x => g.includes(x.kouza) || (COURSES[x.kouza].grants || []).includes(o.kouza)).map(x => COURSES[x.kouza].name);   // セットと学年を重ねて買った（別の申込番号なので、上の「もう開いている」では見つからない）
  if (over.length) await twice(o, s, 'set');
  let c = COURSES[o.kouza];
  if (c.irai) {   // 申し込みを「支払い済み」に。書けなくても、支払いの記録と知らせは止めない
    try { const x = await iraiOf(o.member_id, o.kouza); c = { ...c, name: x.name + '（お申し込み ' + x.no + '・渡す日 ' + x.deliver + (/1週間以内/.test(x.deliver) ? '＝' + dueOf(at) + 'まで' : '') + '）' }; await db('kouza_irai?no=eq.' + x.no, { method: 'PATCH', body: JSON.stringify({ status: 'paid' }) }); } catch (e) { console.error('kouza irai', e.message); }
  }
  const name = mem.nickname || mem.line_name || '', pl = ref.plan ? c.plans[ref.plan] : null, want = pl ? pl.price : c.price;
  const warn = [Number(yen) !== want && `金額が値段（${yenStr(want)}円）と違います。Stripe の値段の設定を確かめてください。`,
    over.length && `同じ中身を、もう持っています（${over.join('・')}）。重ねて払った可能性があります。本人か保護者に確かめてください。`,
    c.group && '科目を選ぶ形になる前の申込です。どの科目がよいかを本人に聞いて、申込の科目を直してください。'].filter(Boolean);
  await tellSold({ item: c.name + (pl ? '（' + pl.label + '）' : ''), yen, name, lv: mem.level, test: !live, warn,
    lines: ['申込番号　*' + o.app_no + '*', ...(c.dai && !c.irai && Date.now() < Date.parse(DAI.open) ? ['部屋　1/4（月）にひらきます（それまでは「受け付けました」の画面）'] : []), '支払い　カード' + (o.go_by === 'oya' ? '（保護者のお支払いページから）' : ''), '名前・メール　' + esc(who || 'なし')],
    text: `家勉部の講座　+${yenStr(yen)}円${live ? '' : '　（テスト環境・売上に数えない）'}　${esc(c.name)}${pl ? '（' + pl.label + '）' : ''}　申込番号 ${o.app_no}`
      + (o.go_by === 'oya' ? '　保護者のお支払いページから' : '') + warn.map(w => '\n:warning: ' + esc(w)).join('') });
  return { ok: true };
}

/* 毎月払い（本入部）をやめた：Stripe の customer.subscription.deleted。その継続の申込を「取り消し」にする（記録は消さない） */
export async function subEnded(sub, live) {
  if (!sub || !sub.id) return { ok: true, skip: 'no_sub' };
  const rows = await db('kouza_orders?select=*&stripe_sub=eq.' + encodeURIComponent(sub.id));
  const o = rows && rows[0];
  if (!o) return { ok: true, skip: 'not_kouza' };   // 家勉部の講座ではない継続（ほかの物）は何もしない
  if (o.status !== 'paid') return { ok: true, already: true };
  if (!live && !o.test) return { ok: true, skip: 'test_for_live' };
  if (o.stripe_customer && (sub.customer && typeof sub.customer === 'object' ? sub.customer.id : sub.customer) !== o.stripe_customer) return { ok: true, skip: 'customer_mismatch' };
  const at = new Date().toISOString();
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify({ status: 'canceled', cancel_lock_at: null, updated_at: at }) });
  await slackSales(`:wave: *家勉部の講座：毎月払いが終わりました*${live ? '' : '（テスト）'}\n${esc(COURSES[o.kouza].name)}　申込番号 *${o.app_no}*`);
  return { ok: true };
}

/* 購読が変わった：Stripe の customer.subscription.updated（Webhook にこのイベントを足した時だけ届く。足すのは塾長の確認の後）。
   家勉部の申込の購読（番号とお客さんが台帳と同じ物）だけ、解約の予約・期間の終わり・状態を台帳にそろえる。Stripe には書かない */
export async function subUpdated(sub, live) {
  if (!sub || !sub.id) return { ok: true, skip: 'no_sub' };
  const rows = await db('kouza_orders?select=*&stripe_sub=eq.' + encodeURIComponent(sub.id));
  const o = rows && rows[0];
  if (!o) return { ok: true, skip: 'not_kouza' };   // THINKING などほかの購読は何もしない
  if (!live && !o.test) return { ok: true, skip: 'test_for_live' };
  const cus = sub.customer && typeof sub.customer === 'object' ? sub.customer.id : sub.customer;
  if (!o.stripe_customer || cus !== o.stripe_customer) return { ok: true, skip: 'customer_mismatch' };
  const t = sub.current_period_end || (sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].current_period_end);
  const end = t ? new Date(t * 1000).toISOString() : null, now = new Date().toISOString();
  const patch = { period_end: end, updated_at: now };
  if (sub.cancel_at_period_end) Object.assign(patch, { cancel_state: 'scheduled', cancel_at: end, cancel_done: true, cancel_requested_at: o.cancel_requested_at || now });
  else if (o.cancel_state === 'scheduled') Object.assign(patch, { cancel_state: null, cancel_at: null, cancel_done: false, cancel_requested_at: null });
  await db('kouza_orders?id=eq.' + o.id, { method: 'PATCH', body: JSON.stringify(patch) });
  try { await db('kouza_audit', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ member_id: o.member_id, order_id: o.id, action: 'webhook_updated', result: 'ok', detail: { status: sub.status, cancel_at_period_end: !!sub.cancel_at_period_end } }) }); } catch (e) { /* 監査ログが書けなくても止めない */ }
  if (sub.status === 'past_due' || sub.status === 'unpaid') await slackSales(`:warning: *家勉部の本入部：支払いが止まっています*（${sub.status}）\n申込番号 *${o.app_no}*　Stripe の管理画面で確かめてください。`);
  return { ok: true };
}

/* ---------- 売上の報告（これから Slack に日ごと・月ごとで出す時に使う） ----------
   from・to は ISO の日時（to はふくまない）。テストの支払いは数えない */
export async function sales(from, to) {
  const rows = (await dbAll('kouza_orders?select=id,kouza,plan,yen,pay_method,paid_at&status=eq.paid&test=eq.false'
    + '&paid_at=gte.' + encodeURIComponent(from) + '&paid_at=lt.' + encodeURIComponent(to) + '&order=paid_at,id')) || [];
  const by = {};
  let total = 0;
  for (const r of rows) { const k = r.kouza + (r.plan === 'year' ? '_year' : ''); by[k] = by[k] || { n: 0, yen: 0 }; by[k].n++; by[k].yen += r.yen || 0; total += r.yen || 0; }
  return { n: rows.length, yen: total, by };
}
