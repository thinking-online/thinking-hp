/**
 * 共通テスト講座ポータル（/app/kyotsu/）の受け口 — POST /.netlify/functions/kyotsu
 *
 * 入れる人と流れは supabase/migrations/0045_kyotsu.sql の頭に書いてある。
 * 塾生ポータルの表（people など）は読むだけ。塾生ポータルの通行証とは別の通行証を出す（互いに通らない）。
 *
 * だれでも
 *   { op: 'login', idToken }            → { status: 'ok', session, me, progress, cfg }
 *       me.full … true なら全部見られる（塾生・先生・入金確認済み・コード）。false なら申込〜入金の画面
 * ログインした人（通行証）
 *   { op: 'apply', name, kana, grade, exam_year, target, payer, pay_method } … 申込を確定・書きかえ（申込番号が決まる）
 *   { op: 'report', method, day, payer }  … 「振り込みました」（Slack に知らせるのは最初の1回だけ）
 *   { op: 'unreport' }                    … 報告の取り消し（まだ振り込んでいなかった時）
 *   { op: 'redeem', code }                … 購入コード
 *   { op: 'data' }                        … 単語帳のデータ（全部見られない人には無料の分だけ）
 *   { op: 'asset', name }                 … トレーニングの中身（全部見られる人だけ。name は ASSETS のどれか。中身は kyotsu_assets）
 *   { op: 'save', vocab?, lessons?, tools? } … 進み具合（tools は { iikae: {...} } のように名前ごと。来た名前だけ上書き）
 *   { op: 'me' }                          … 今の状態を読み直す（入金確認を待っている画面が使う）
 *   { op: 'pdf', f }                      … 教材PDFの期限つきリンク（全部見られる人だけ）
 *   { op: 'pay_link' }                    … 保護者の方に送るリンクの鍵 { n: 申込番号, k }（申込済みで未入金の人だけ）
 * 保護者ページ（/app/kyotsu/pay.html。ログインなし。申込番号と鍵 k が合う時だけ）
 *   { op: 'pay', n, k }                   … 名前・今の値段・カードのリンク・振込先・入金済みか（ほかの個人情報は返さない）
 *   { op: 'pay_report', n, k, method, day, payer } … 保護者の方の「払いました」（中身は report と同じ）
 * スタッフだけ
 *   { op: 'list' }                         … 申込者の一覧
 *   { op: 'paid', id, on }                 … 入金確認（on=false で取り消し）
 *   { op: 'cancel', id, on }               … 申込の取り消し
 *   { op: 'memo', id, memo }               … スタッフのメモ
 *   { op: 'codes' } / { op: 'codes_new', n, memo } / { op: 'code_off', code, off }
 *   { op: 'cfg' }                          … 設定を読む
 *   { op: 'cfg_set', cfg }                 … 金額・振込先・カードのリンク・期限・特典など
 *   { op: 'pdf_put', f }                   … 教材PDFを入れるための期限つきリンク
 *   { op: 'learners' }                     … 講座を使える人（塾生・入金確認済み）の一覧と進み具合のまとめ
 *   { op: 'view', id }                     … その人の画面の中身（見るだけ。画面は記録を送らない）
 *
 * 必要な環境変数：ログインと同じもの＋ SLACK_SALES_WEBHOOK_URL（arc_売上通知 の Incoming Webhook。無ければ知らせないだけ）
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { verifyLineIdToken, verifySession, whoIs, issueKyotsuSession, verifyKyotsuSession, AuthError } from '../lib/session.mjs';
import { db, rpc, setting } from '../lib/db.mjs';
import { kyotsuOpened } from '../lib/kyotsu-notify.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const nowIso = () => new Date().toISOString();
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const UUID = /^[0-9a-f-]{36}$/i;
const GRADES = ['中3', '高1', '高2', '高3', '既卒', 'その他'];

export const DEFAULT_CFG = {
  title: '【超直前】共通テスト英語 可視化講座',
  price: 19800,        // early の日まで（申込・支払いとも）の値段
  early: '',           // 'YYYY-MM-DD'。この日までは price、次の日からは priceLate（空なら price だけ）
  priceLate: 0,        // early を過ぎてからの値段（0 なら price のまま）
  cardUrlLate: '',     // priceLate 用の Stripe の支払いリンク
  trust: [],           // 信頼材料のボタン [{t, url}]
  perkPass: '',        // 特典の合言葉（セミナー中に伝える）。空なら合言葉なしで、ログインした人はだれでも開ける

  bank: null,          // { bank, branch, branchCode, type, number, holder, bankCode, note }
  cardUrl: '',         // Stripe の支払いリンク
  dueDays: 3,          // 申込から何日以内に入金してほしいか（目安。過ぎても入れなくなるわけではない）
  perks: [],           // 特典 [{t, d, f}]。f は PERKS のどれか（ログインした人ならだれでも開ける PDF）
  freeWords: 'all10',  // 入金前に試せる単語（10セットすべてに出た語）
  confirmHours: 24,    // 入金確認までの目安
};

/* 講義（大問ごと）。動画・スライド・問題・解説の置き場は塾生用の /lesson/kyotsu-reading と同じ。全部見られる人にだけ渡す */
const LESSONS = [{"n":1,"video":"https://utage-system.com/video/fbxA9oGymcbx","slides":"/app/pdf/0GW3RemI8bJd1xUXxpkQpYgXX.pdf","ps":[["2026年本試験","ダンス部の衣装","/lesson/pdf/2026-main-q1.pdf","/lesson/thinking_kyotsu_q1_2026_honshi_dance_contest.html"],["2026年追試験","ホブストンの校外学習","/lesson/pdf/2026-supp-q1.pdf","/lesson/thinking_kyotsu_q1_2026_tsuishi_hobston_school_trip.html"],["2025年本試験","熱帯魚の水槽","/lesson/pdf/2025-main-q1.pdf","/lesson/thinking_kyotsu_q1_2025_honshi_aquarium.html"]]},{"n":2,"video":"https://utage-system.com/video/LwKi3astAbqp","slides":"/app/pdf/0ziGAATj53ua7tSXal98pBAXX.pdf","ps":[["2026年本試験","キャンパスの寮","/lesson/pdf/2026-main-q2.pdf","/lesson/thinking_kyotsu_q2_r8_honshiken_campus.html"],["2026年追試験","自転車レンタルの終了","/lesson/pdf/2026-supp-q2.pdf","/lesson/thinking_kyotsu_q2_2026_tsuishi_bicycle_hire.html"],["2025年本試験","空飛ぶ車","/lesson/pdf/2025-main-q2.pdf","/lesson/thinking_kyotsu_q2_r7_honshiken_flying.html"]]},{"n":3,"video":"https://utage-system.com/video/4j8wCdZwtVLR","slides":"/app/pdf/0SDiX86YVSyJX90NIQGiXqwXX.pdf","ps":[["2026年本試験","虫のカップ","/lesson/pdf/2026-main-q3.pdf","/lesson/thinking_kyotsu_q3_2026_honshi_the_bug_cup.html"],["2026年追試験","新しい魚の物語","/lesson/pdf/2026-supp-q3.pdf","/lesson/thinking_kyotsu_q3_2026_tsuishi_a_new_fish_tale.html"],["2025年本試験","コンテスト","/lesson/pdf/2025-main-q3.pdf","/lesson/thinking_kyotsu_q3_2025_honshi_the_contest.html"]]},{"n":4,"video":"https://utage-system.com/video/RJn2OHOSNhKe","slides":"/app/pdf/05Iug5F4I2JWuaN6lUXezYwXX.pdf","ps":[["2026年本試験","エコ週間","/lesson/pdf/2026-main-q4.pdf","/lesson/thinking_kyotsu_q4_2026_honshi_eco_week.html"],["2026年追試験","音楽の良い影響","/lesson/pdf/2026-supp-q4.pdf","/lesson/thinking_kyotsu_q4_2026_tsuishi_positive_impacts_of_music.html"],["2025年本試験","スローライフ","/lesson/pdf/2025-main-q4.pdf","/lesson/thinking_kyotsu_q4_2025_honshi_try_a_slow_life.html"]]},{"n":5,"video":"https://utage-system.com/video/uxpJTqFT2hZO","slides":"/lesson/pdf/kyotsu-q5-slides.pdf","ps":[["2026年本試験","図書館のブックフェア","/lesson/pdf/2026-main-q5.pdf","/lesson/thinking_kyotsu_q5_2026_honshi_book_fair.html"],["2026年追試験","日本の落とし物","/lesson/pdf/2026-supp-q5.pdf","/lesson/thinking_kyotsu_q5_2026_tsuishi_lost_and_found.html"],["2025年本試験","会議の計画メール","/lesson/pdf/2025-main-q5.pdf","/lesson/thinking_kyotsu_q5_2025_honshi_event_plan.html"]]},{"n":6,"video":"https://utage-system.com/video/BoDnEHj3z4LZ","slides":"/lesson/pdf/kyotsu-q6-slides.pdf","ps":[["2026年本試験","おにぎり屋の思い出","/lesson/pdf/2026-main-q6.pdf","/lesson/thinking_kyotsu_q6_2026_honshi_the_onigiri_shop.html"],["2026年追試験","ヨガ教室で変わった Ken","/lesson/pdf/2026-supp-q6.pdf","/lesson/thinking_kyotsu_q6_2026_tsuishi_making_a_fresh_start.html"],["2025年本試験","ヒーロー物語への感想","/lesson/pdf/2025-main-q6.pdf","/lesson/thinking_kyotsu_q6_2025_honshi_bluebird_and_melody.html"]]},{"n":7,"video":"https://utage-system.com/video/TO2K2Ql27VZP","slides":"/lesson/pdf/kyotsu-q7-slides.pdf","ps":[["2026年本試験","マインドワンダリング","/lesson/pdf/2026-main-q7.pdf","/lesson/thinking_kyotsu_q7_2026_honshi_mind_wandering.html"],["2026年追試験","蚊の制御","/lesson/pdf/2026-supp-q7.pdf","/lesson/thinking_kyotsu_q7_2026_tsuishi_controlling_mosquitoes.html"],["2025年本試験","動物の睡眠パターン","/lesson/pdf/2025-main-q7.pdf","/lesson/thinking_kyotsu_q7_2025_honshi_animal_sleep_patterns.html"]]},{"n":8,"video":"https://utage-system.com/video/A7eD1MENV7Mw","slides":"/lesson/pdf/kyotsu-q8-slides.pdf","ps":[["2026年本試験","スポーツとテクノロジー","/lesson/pdf/2026-main-q8.pdf","/lesson/thinking_kyotsu_q8_2026_honshi_sports_and_technology.html"],["2026年追試験","オンライン投票","/lesson/pdf/2026-supp-q8.pdf","/lesson/thinking_kyotsu_q8_2026_tsuishi_online_voting.html"],["2025年本試験","宇宙探査","/lesson/pdf/2025-main-q8.pdf","/lesson/thinking_kyotsu_q8_2025_honshi_space_exploration.html"]]}];

/* 特典PDF（セミナーの参加者など、ログインした人ならだれでも。置き場は教材PDFと同じ入れ物）*/
const PERKS = [
  { f: 'perk1.pdf', t: '特典① の PDF' },
  { f: 'perk2.pdf', t: '特典② の PDF' },
  { f: 'perk3.pdf', t: '特典③ の PDF' },
];
/* 教材PDF（非公開の入れ物 kyotsu に置く。スタッフの画面から入れる）*/
const MATERIALS = [
  { f: 'core.pdf', t: '絶対おさえる 英単語・熟語', d: '5セット以上に出た単語341・熟語84' },
  { f: 'freq.pdf', t: '頻出順 英単語・熟語（全部）', d: '10セットに出た語を、出た回数の多い順に' },
  { f: 'y2026.pdf', t: '2026年 本試験・追試験に出た語', d: '年度別' },
  { f: 'y2025.pdf', t: '2025年 本試験・追試験に出た語', d: '年度別' },
  { f: 'y2024.pdf', t: '2024年 本試験・追試験に出た語', d: '年度別' },
  { f: 'y2023.pdf', t: '2023年 本試験・追試験に出た語', d: '年度別' },
  { f: 'y2022.pdf', t: '2022年 本試験・追試験に出た語', d: '年度別' },
];

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  try {
    if (b.op === 'login') return await login(b);
    if (b.op === 'login_portal') return await loginPortal(req.headers.get('authorization'));
    if (b.op === 'pay' || b.op === 'pay_report') return json(await parentPay(b));
    const who = verifyKyotsuSession(req.headers.get('authorization'));
    const m = await member(who.id);
    if (!m || m.stopped) return json({ error: 'not_allowed' }, 403);
    switch (b.op) {
      case 'me': return json(await state(m));
      case 'apply': return json(await apply(m, b));
      case 'report': return json(await report(m, b));
      case 'unreport': return json(await unreport(m));
      case 'redeem': return json(await redeem(m, b));
      case 'data': return await data(full(m));
      case 'asset': if (!full(m)) return json({ error: 'not_allowed' }, 403); return await asset(b.name);
      case 'save': return json(await save(m, b));
      case 'pdf': if (!full(m) && !(PERKS.some(x => x.f === b.f) && perkOk(m, await cfg()))) return json({ error: 'not_allowed' }, 403); return json(await pdf(b));
      case 'pay_link': return json(payLink(m));
      case 'perk_pass': return json(await perkPass(m, b));
    }
    if (!who.staff || m.via !== 'staff') return json({ error: 'not_allowed' }, 403);
    switch (b.op) {
      case 'list': return json(await list());
      case 'paid': return json(await markPaid(m, b));
      case 'cancel': return json(await cancel(b));
      case 'memo': return json(await memo(b));
      case 'codes': return json(await codes());
      case 'codes_new': return json(await codesNew(m, b));
      case 'code_off': return json(await codeOff(b));
      case 'cfg': return json({ cfg: await cfg(), perkFiles: PERKS, wired: { slack: /^https:\/\/hooks\.slack\.com\/services\//.test(env('SLACK_SALES_WEBHOOK_URL')), stripe: !!env('STRIPE_WEBHOOK_SECRET') } });   // 鍵そのものは返さない。入っているかだけ
      case 'cfg_set': return json(await cfgSet(b));
      case 'pdf_put': return json(await pdfPut(b));
      case 'learners': return json(await learners());
      case 'view': return json(await viewAs(b));
    }
    return json({ error: 'unknown_op' }, 400);
  } catch (e) {
    if (e instanceof AuthError && b && (b.op === 'login' || b.op === 'login_portal')) console.warn('kyotsu login', e.message);
    if (e instanceof AuthError) return json({ error: e.code }, e.code === 'expired' || e.code === 'bad_session' || e.code === 'no_session' ? 401 : 400);
    console.error('kyotsu', b && b.op, e.message);
    return json({ error: 'server' }, 500);
  }
};

/* ---------- だれか・何が見られるか ---------- */
async function member(id) {
  if (!UUID.test(id || '')) return null;
  const r = await db('kyotsu_members?select=*&id=eq.' + id);
  return r && r[0];
}
function full(m) {
  if (m.stopped) return false;
  if (m.until && m.until < today()) return false;
  return m.via === 'student' || m.via === 'staff' || m.status === 'paid';
}
async function cfg() { return { ...DEFAULT_CFG, ...((await setting('kyotsu_pay', null)) || {}) }; }
/* 今日の値段とカードのリンク（early を過ぎたら priceLate）。画面に渡す時はこれを price / cardUrl に入れる */
export function priceNow(c, day = today()) {
  const late = !!(c.early && c.priceLate && day > c.early);
  return { price: late ? c.priceLate : c.price, cardUrl: late ? (c.cardUrlLate || '') : c.cardUrl, late, early: c.early || '', priceEarly: c.price, priceLate: c.priceLate || 0 };
}
const pub = c => ({ title: c.title, perks: c.perks, trust: c.trust });
/* 特典を開けるか：合言葉がない時・合言葉が合った人・全部見られる人 */
function perkOk(m, c) { return !c.perkPass || !!m.perk_at || full(m); }
const normPass = v => String(v || '').normalize('NFKC').toLowerCase().replace(/\s+/g, '').replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 96));   // ひらがなはカタカナに（さくら＝サクラ）
async function perkPass(m, b) {
  const c = await cfg();
  if (perkOk(m, c)) return state(m);
  if ((m.perk_tries || 0) >= 10) throw new AuthError('too_many');   // 10回まちがえたら止める（LIVEに最後まで参加した人だけの特典）
  if (!normPass(b.pass) || normPass(b.pass) !== normPass(c.perkPass)) {
    await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', body: JSON.stringify({ perk_tries: (m.perk_tries || 0) + 1 }) });
    throw new AuthError('wrong_pass');
  }
  const r = await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ perk_at: nowIso() }) });
  return state(r[0]);
}
function meOf(m) {
  return {
    full: full(m), staff: m.via === 'staff', via: m.via, lineName: m.line_name, picture: m.picture,
    appNo: m.app_no, name: m.name, kana: m.kana, grade: m.grade, examYear: m.exam_year, target: m.target, payer: m.payer,
    payMethod: m.pay_method, status: m.status, appliedAt: m.applied_at, reportedAt: m.reported_at, report: m.report, paidAt: m.paid_at,
    perkOpen: !!m.perk_at,
  };
}
async function state(m) {
  // 設定と進み具合を同時に読む（サーバーとデータベースの往復を減らす）
  const [c, p] = await Promise.all([cfg(), db('kyotsu_progress?select=*&member_id=eq.' + m.id)]);
  const progress = (p && p[0]) || null;
  if (full(m)) return { me: meOf(m), cfg: pub(c), lessons: LESSONS, materials: MATERIALS.map(x => ({ f: x.f, t: x.t, d: x.d })), progress };
  return { me: meOf(m), cfg: { ...c, ...priceNow(c), cardUrlLate: undefined, perkPass: undefined, perkLock: !perkOk(m, c) }, progress };
}

async function login({ idToken }) {
  const line = await verifyLineIdToken(idToken);
  return enter(line);
}
/* 塾生ポータルの中から開いた時：ポータルの通行証（サーバーが署名したもの）で入る。
   LINE のログインを使わないので、LINE の中の iframe でも止まらない。ポータルの通行証は読むだけで、書きかえない */
async function loginPortal(header) {
  const p = verifySession(header);
  if (p.role !== 'student' && p.role !== 'staff') throw new AuthError('no_role');
  const rows = await db('people?select=line_user_id&id=eq.' + encodeURIComponent(p.pid));
  const lineUserId = rows && rows[0] && rows[0].line_user_id;
  if (!lineUserId) throw new AuthError('no_role');
  return enter({ lineUserId });
}
async function enter(line) {
  // 塾生ポータルと同じ判定（読むだけ）と、講座の記録を同時に読む
  const [who, rows] = await Promise.all([whoIs(line.lineUserId), db('kyotsu_members?select=*&line_user_id=eq.' + encodeURIComponent(line.lineUserId))]);
  const inside = who && (who.role === 'student' || who.role === 'staff');
  let m = rows && rows[0];
  let write = null;
  const seen = { last_seen_at: nowIso() };
  if (line.name) seen.line_name = line.name;
  if (line.picture) seen.picture = line.picture;
  if (!m) {
    const row = { line_user_id: line.lineUserId, via: inside ? who.role : 'apply', person_id: inside ? who.pid : null, name: inside ? who.name : '', ...seen };
    m = (await db('kyotsu_members?on_conflict=line_user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) }))[0];
  } else {
    // 塾生になった・塾生でなくなった時は via を合わせる（申込・入金の記録は残す）
    let via = m.via;
    if (inside) via = who.role;
    else if (via === 'student' || via === 'staff') via = m.status === 'paid' ? 'code' : 'apply';
    const ch = { ...seen, via, person_id: inside ? who.pid : m.person_id };
    m = { ...m, ...ch };
    write = db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', body: JSON.stringify(ch) });
  }
  if (m.stopped) { if (write) await write; return json({ status: 'stopped' }); }
  const s = issueKyotsuSession({ id: m.id, staff: m.via === 'staff' });
  const [st] = await Promise.all([state(m), write]);
  return json({ status: 'ok', session: s.token, expiresAt: s.expiresAt, ...st });
}

/* ---------- 申込 ---------- */
async function newAppNo() {
  for (let i = 0; i < 20; i++) {
    const n = String(10000 + crypto.randomInt(90000));
    const r = await db('kyotsu_members?select=id&app_no=eq.' + n);
    if (!r.length) return n;
  }
  throw new Error('app_no');
}
const KANA = /^[ァ-ヶー　 ・]+$/;
async function apply(m, b) {
  if (full(m) && m.via !== 'apply' && m.via !== 'code') throw new AuthError('no_need');
  const row = {
    name: clean(b.name, 60), kana: clean(b.kana, 60).replace(/\s+/g, ' '), grade: GRADES.includes(b.grade) ? b.grade : '',
    exam_year: parseInt(b.exam_year) || null, target: clean(b.target, 120), payer: clean(b.payer, 60).replace(/\s+/g, ' '),
    pay_method: b.pay_method === 'card' ? 'card' : 'bank',
  };
  if (!row.name || !KANA.test(row.kana) || !row.grade || !row.exam_year || row.exam_year < 2026 || row.exam_year > 2035) throw new AuthError('bad_form');
  if (row.payer && !KANA.test(row.payer)) throw new AuthError('bad_payer');
  if (!m.app_no) { row.app_no = await newAppNo(); row.applied_at = nowIso(); }
  if (m.status === 'none' || m.status === 'canceled') row.status = 'applied';
  const r = await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) });
  return state(r[0]);
}

/* ---------- 保護者の方に送るリンク ----------
   リンクは「申込番号＋鍵」だけ。鍵は申込番号にサーバーの秘密で印を押したもの（推測できない・保存しない）。
   値段はリンクを開いた時点のもの（priceNow）。払うのは Stripe（client_reference_id＝申込番号）か振込で、照合は申込番号 */
function payKey(no) {
  const secret = env('KYOTSU_PAY_SECRET') || (JSON.parse(env('SUPABASE_JWT_PRIVATE_KEY') || '{}').d || '');
  if (!secret) throw new Error('no secret');
  return crypto.createHmac('sha256', 'kyotsu-pay|' + secret).update(String(no)).digest('base64url').slice(0, 22);
}
function payLink(m) {
  if (!m.app_no || !['applied', 'reported'].includes(m.status)) throw new AuthError('not_applied');
  return { n: m.app_no, k: payKey(m.app_no) };
}
async function parentPay(b) {
  const n = String(b.n || ''), k = String(b.k || '');
  if (!/^\d{5}$/.test(n) || !/^[\w-]{22}$/.test(k)) throw new AuthError('bad_link');
  const want = Buffer.from(payKey(n)), got = Buffer.from(k);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw new AuthError('bad_link');
  const r = await db('kyotsu_members?select=*&app_no=eq.' + n);
  let m = r && r[0];
  if (!m || m.stopped || m.status === 'canceled') throw new AuthError('bad_link');
  if (b.op === 'pay_report' && m.status !== 'paid') { await report(m, b); m = await member(m.id); }
  const c = await cfg(), p = priceNow(c);
  return {
    title: c.title, appNo: m.app_no, name: m.name, grade: m.grade, payer: m.payer || m.kana || '',
    status: m.status, report: m.status === 'reported' ? m.report : null,
    price: p.price, late: p.late, cardUrl: p.cardUrl, bank: c.bank, confirmHours: c.confirmHours,
  };
}

/* 「振り込みました」— 2段階（画面で確かめてから送る）。Slack は最初の1回だけ。取り消して出し直しても、もう知らせない */
async function report(m, b) {
  if (!m.app_no || !['applied', 'reported'].includes(m.status)) throw new AuthError('not_applied');
  const method = b.method === 'card' ? 'card' : 'bank';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') && b.day <= today() ? b.day : today();
  const rep = { method, day, payer: clean(b.payer, 60) || m.payer || m.kana, at: nowIso() };
  const first = !m.reported_at;
  const r = await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'reported', report: rep, reported_at: m.reported_at || rep.at, pay_method: method }) });
  if (first) await slack(r[0], rep);
  return state(r[0]);
}
async function unreport(m) {
  if (m.status !== 'reported') return state(m);
  const r = await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'applied' }) });
  return state(r[0]);
}
async function redeem(m, { code }) {
  const c = normCode(code);
  if (c.length !== 8) throw new AuthError('format');
  const r = await rpc('kyotsu_redeem', { p_code: c, p_line_user_id: m.line_user_id, p_name: m.line_name, p_picture: m.picture });
  if (r.status !== 'ok') throw new AuthError('code_' + r.status);
  return state(await member(m.id));
}

const slackEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function slack(m, rep) {
  const hook = env('SLACK_SALES_WEBHOOK_URL');
  if (!/^https:\/\/hooks\.slack\.com\/services\//.test(hook)) return;
  const c = await cfg();
  // 売上の通知ではない（まだ確定していない）。売上は入金確認・カード決済の完了で kyotsuOpened が知らせる
  const text = `:hourglass_flowing_sand: 共通テスト講座｜「${rep.method === 'card' ? 'カードで払いました' : '振り込みました'}」の報告（入金の確認待ち・まだ売上ではありません）\n`
    + `申込番号 *${m.app_no}*　${slackEsc(m.name)}（${slackEsc(m.grade)}）\n`
    + (rep.method === 'bank' ? `振込名義：${slackEsc(rep.payer)}　振込日：${rep.day}\n` : '')
    + `金額：${Number(priceNow(c).price).toLocaleString('ja-JP')}円\n`
    + `着金を確かめたら、ポータルの「申込者」で入金確認を押してください → https://thinking-online.com/app/kyotsu/#staff`;
  try { await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }); }
  catch (e) { console.error('kyotsu slack', e.message); }
}

/* ---------- 単語帳のデータ（試験の英文を含むので、ログインした人にだけ）---------- */
let dataCache = null, freeCache = null;
async function data(isFull) {
  if (!dataCache) {
    const parts = await db('kyotsu_assets?select=part,body&name=eq.vocab&order=part');
    if (!parts.length) return json({ error: 'no_data' }, 404);
    dataCache = zlib.gunzipSync(Buffer.from(parts.map(p => p.body).join(''), 'base64'));
  }
  let body = dataCache;
  if (!isFull) {
    if (!freeCache) {
      const d = JSON.parse(dataCache.toString());
      const ns = x => x.s.filter(v => v).length;
      d.words = d.words.filter(x => x.lv > 1 && ns(x) === 10);
      d.idioms = d.idioms.filter(x => ns(x) === 10);
      d.free = true;
      freeCache = Buffer.from(JSON.stringify(d));
    }
    body = freeCache;
  }
  return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
}

/* ---------- トレーニングの中身（言い換えトレーニングの問題など。公開リポジトリに置かず、kyotsu_assets に gzip＋base64 で分けて入れる）---------- */
const ASSETS = ['iikae'];
const assetCache = {};
async function asset(name) {
  if (!ASSETS.includes(name)) throw new AuthError('bad_name');
  if (!assetCache[name]) {
    const parts = await db('kyotsu_assets?select=part,body&name=eq.' + name + '&order=part');
    if (!parts.length) return json({ error: 'no_data' }, 404);
    assetCache[name] = zlib.gunzipSync(Buffer.from(parts.map(p => p.body).join(''), 'base64'));
  }
  return new Response(assetCache[name], { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
}

async function save(m, b) {
  const row = { member_id: m.id, updated_at: nowIso() };
  if (b.vocab && typeof b.vocab === 'object') row.vocab = b.vocab;
  if (b.lessons && typeof b.lessons === 'object') row.lessons = b.lessons;
  if (b.tools && typeof b.tools === 'object' && !Array.isArray(b.tools)) {
    // トレーニングごとの記録。来た名前だけ入れかえ、ほかのトレーニングの記録は残す
    const add = Object.fromEntries(Object.entries(b.tools).filter(([k, v]) => /^[a-z]{2,20}$/.test(k) && v && typeof v === 'object').slice(0, 8));
    const cur = await db('kyotsu_progress?select=tools&member_id=eq.' + m.id);
    row.tools = { ...((cur[0] && cur[0].tools) || {}), ...add };
  }
  if (JSON.stringify(row).length > 900000) throw new AuthError('too_big');
  await db('kyotsu_progress?on_conflict=member_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
  return { ok: true, at: row.updated_at };
}

/* ---------- 教材PDF（期限つきのリンク）---------- */
const store = (path, body, extra) => fetch(env('SUPABASE_URL') + '/storage/v1/object/' + path, {
  method: 'POST', headers: { apikey: env('SUPABASE_SECRET_KEY'), Authorization: 'Bearer ' + env('SUPABASE_SECRET_KEY'), 'Content-Type': 'application/json', ...(extra || {}) }, body: JSON.stringify(body || {}),
}).then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error('storage ' + r.status + ' ' + JSON.stringify(d).slice(0, 200)); return d; });
async function pdf({ f }) {
  if (!MATERIALS.some(x => x.f === f) && !PERKS.some(x => x.f === f)) throw new AuthError('bad_name');
  try {
    const d = await store('sign/kyotsu/' + f, { expiresIn: 3600 });
    return { url: env('SUPABASE_URL') + '/storage/v1' + d.signedURL };
  } catch (e) { console.error('kyotsu pdf', e.message); return { error: 'not_ready' }; }
}
async function pdfPut({ f }) {
  if (!MATERIALS.some(x => x.f === f) && !PERKS.some(x => x.f === f)) throw new AuthError('bad_name');
  const d = await store('upload/sign/kyotsu/' + f, {}, { 'x-upsert': 'true' });   // 同じ名前で入れ直せる
  return { url: env('SUPABASE_URL') + '/storage/v1' + d.url };
}

/* ---------- スタッフ ---------- */
async function list() {
  const r = await db('kyotsu_members?select=id,app_no,name,kana,grade,exam_year,target,payer,pay_method,status,applied_at,reported_at,report,paid_at,staff_memo,line_name,via,last_seen_at,kyotsu_progress(updated_at)&app_no=not.is.null&order=applied_at.desc&limit=1000');
  return { list: r.map(x => ({ ...x, progressAt: x.kyotsu_progress ? x.kyotsu_progress.updated_at : null, kyotsu_progress: undefined })) };
}
/* 先生が生徒ごとの進み具合を見る（読むだけ）。記録の中身はそのまま返さず、数だけにまとめる */
async function learners() {
  const r = await db('kyotsu_members?select=id,name,line_name,picture,via,status,grade,exam_year,last_seen_at,stopped,kyotsu_progress(lessons,vocab,tools,updated_at)&or=(via.in.(student,staff),status.eq.paid)&limit=1000');
  const t = today(), steps = LESSONS.reduce((n, L) => n + 2 + L.ps.length, 0);
  const addD = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const list = (r || []).filter(x => !x.stopped).map(x => {
    const p = x.kyotsu_progress || {}, ls = p.lessons || {}, v = p.vocab || {}, tl = p.tools || {};
    const done = L => [L.n + 'v', L.n + 's'].concat(L.ps.map((q, i) => L.n + 'p' + i)).filter(k => ls[k]).length;
    const dl = tl.daily || {}, h = dl.h || {};
    let sk = 0, d = h[t] ? t : addD(t, -1); while (h[d] && sk < 400) { sk++; d = addD(d, -1); }
    const ik = tl.iikae || {}, sy = tl.senryaku || {};
    return {
      id: x.id, name: x.name || x.line_name || '', lineName: x.line_name || '', via: x.via, status: x.status, grade: x.grade || '', examYear: x.exam_year || null,
      seenAt: x.last_seen_at, at: p.updated_at || null,
      steps: LESSONS.reduce((n, L) => n + done(L), 0), stepsAll: steps, lessonsDone: LESSONS.filter(L => done(L) >= 2 + L.ps.length).length, lessonsAll: LESSONS.length,
      words: Object.values(v.w || {}).filter(w => w && w.b >= 3).length, wordsToday: (v.log && v.log[t]) || 0,
      iikae: Object.keys(ik.r || {}).length, iikaeToday: (ik.days && ik.days[t] && ik.days[t].n) || 0,
      tests: (sy.tests || []).length,
      todayClear: !!h[t], todayPlan: dl.d === t, streak: sk,
    };
  });
  list.sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.seenAt || '').localeCompare(a.seenAt || ''));
  return { list, today: t };
}
async function viewAs({ id }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  const t = await member(id);
  if (!t) throw new AuthError('not_found');
  const s = await state(t);
  return { ...s, me: { ...s.me, staff: false }, view: { id: t.id } };
}
async function markPaid(staff, { id, on }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  const t = await member(id);
  if (!t || !t.app_no) throw new AuthError('not_found');
  const patch = on === false
    ? { status: t.reported_at ? 'reported' : 'applied', paid_at: null, paid_by: null }
    : { status: 'paid', paid_at: nowIso(), paid_by: staff.person_id, report: { ...(t.report || {}), yen: (t.report && t.report.yen) || priceNow(await cfg(), (t.report && t.report.day) || (t.applied_at ? new Date(Date.parse(t.applied_at) + 9 * 3600e3).toISOString().slice(0, 10) : today())).price } };   // 売上の金額を残す（累計に使う）。値段は振込日（なければ申込日）のもの
  const r = await db('kyotsu_members?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  if (on !== false && t.status !== 'paid') await kyotsuOpened(r[0], { yen: patch.report.yen });
  return list();
}
async function cancel({ id, on }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  const t = await member(id);
  if (!t) throw new AuthError('not_found');
  await db('kyotsu_members?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ status: on === false ? (t.reported_at ? 'reported' : 'applied') : 'canceled' }) });
  return list();
}
async function memo({ id, memo }) {
  if (!UUID.test(id || '')) throw new AuthError('bad_id');
  await db('kyotsu_members?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ staff_memo: clean(memo, 500) }) });
  return { ok: true };
}
async function codes() {
  const list = await db('kyotsu_codes?select=code,memo,created_at,used_at,disabled,kyotsu_members(name,line_name)&order=created_at.desc&limit=500');
  return { codes: list.map(c => ({ code: c.code, memo: c.memo, at: c.created_at, usedAt: c.used_at, usedBy: c.kyotsu_members ? (c.kyotsu_members.name || c.kyotsu_members.line_name) : '', off: c.disabled })) };
}
async function codesNew(staff, b) {
  const n = Math.max(1, Math.min(50, parseInt(b.n) || 1)), memo = clean(b.memo, 200), rows = [];
  for (let i = 0; i < n; i++) {
    let c = '';
    for (const x of crypto.randomBytes(8)) c += CODE_CHARS[x % CODE_CHARS.length];
    rows.push({ code: c, memo, created_by: staff.person_id });
  }
  await db('kyotsu_codes', { method: 'POST', body: JSON.stringify(rows) });
  return codes();
}
async function codeOff({ code, off }) {
  await db('kyotsu_codes?code=eq.' + normCode(code), { method: 'PATCH', body: JSON.stringify({ disabled: !!off }) });
  return codes();
}
async function cfgSet({ cfg: c }) {
  const cur = await cfg(), v = { ...cur };
  if (c && typeof c === 'object') {
    if (c.title != null) v.title = clean(c.title, 80);
    if (c.price != null) v.price = Math.max(0, Math.min(1000000, parseInt(c.price) || 0));
    const stripe = u => /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\//.test(u || '') ? u : '';
    if (c.cardUrl != null) v.cardUrl = stripe(c.cardUrl);
    if (c.cardUrlLate != null) v.cardUrlLate = stripe(c.cardUrlLate);
    if (c.priceLate != null) v.priceLate = Math.max(0, Math.min(1000000, parseInt(c.priceLate) || 0));
    if (c.perkPass != null) v.perkPass = clean(c.perkPass, 40);
    if (c.early != null) v.early = /^\d{4}-\d{2}-\d{2}$/.test(c.early) ? c.early : '';
    if (Array.isArray(c.trust)) v.trust = c.trust.slice(0, 8).map(p => ({ t: clean(p.t, 40), url: /^https:\/\/[^\s<>"']+$/.test(p.url || '') ? String(p.url).slice(0, 400) : '' })).filter(p => p.t && p.url);
    if (c.dueDays != null) v.dueDays = Math.max(1, Math.min(30, parseInt(c.dueDays) || 3));
    if (c.confirmHours != null) v.confirmHours = Math.max(1, Math.min(168, parseInt(c.confirmHours) || 24));
    if (c.bank && typeof c.bank === 'object') v.bank = Object.fromEntries(['bank', 'branch', 'branchCode', 'type', 'number', 'holder', 'bankCode', 'note'].map(k => [k, clean(c.bank[k], 120)]));
    if (Array.isArray(c.perks)) v.perks = c.perks.slice(0, 10).map(p => ({ t: clean(p.t, 60), d: clean(p.d, 300), f: PERKS.some(x => x.f === p.f) ? p.f : '' })).filter(p => p.t);
  }
  await db('settings?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ key: 'kyotsu_pay', value: v }) });
  return { cfg: v };
}
