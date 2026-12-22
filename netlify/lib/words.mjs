/**
 * 学年別 英単語1000語（家勉部・冬休み合宿）— 家勉部の受け口（netlify/functions/ippan.mjs）から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21「学年別 英単語帳」）。表は supabase/migrations/0056_words.sql。
 * 単語そのものは画面の側のファイル app/ippan/words/<冊>.json（サーバーは番号と印だけを持つ）。
 *
 * - 冊：c1 中1・c2 中2・c3 中3・h1 高1・h2 高2・h3 高3既卒。各1000語。
 * - 印は1語1文字：'0' まだ・'1' うろ覚え・'2' 定着。番号は単語のファイルの並び（出した後で並びを変えない）。
 * - 無料は「合宿の申込の学年」の1冊。ほかの冊は500円（paid_at。Stripe はあとで。今は鍵で見せるだけ）。
 * - 1/7（合宿の終わり）からは、本入部していない人は鍵（記録は消さない・見える）。本入部の印はまだ無いので、作るチャットが honbu() を直す。
 * - ミッション（英単語）は word_days を読む：today() の { learned, tested, correct, tests } が「今日」の数。
 */
import { db, rpc, setting } from './db.mjs';
import { slackSales } from './kyotsu-notify.mjs';
import { CAMP, jstDay } from './camp.mjs';

export const BOOKS = ['c1', 'c2', 'c3', 'h1', 'h2', 'h3'];
export const SIZE = 1000;
/** 学年の番号（7=中1 … 12=高3・13=既卒）→ 冊 */
export function bookOf(level) {
  const n = Number(level);
  return n <= 7 ? 'c1' : n === 8 ? 'c2' : n === 9 ? 'c3' : n === 10 ? 'h1' : n === 11 ? 'h2' : 'h3';
}
/** 本入部（980円）しているか。受け口 ippan.mjs が me.kouza.honnyubu を r.honbu に入れてから呼ぶ（2026/12/21） */
export function honbu(member) { return !!(member && member.honbu); }
/** 1/7 からは本入部していない人に鍵 */
export const locked = (member, now = Date.now()) => now >= Date.parse(CAMP.end) && !honbu(member);

/** その日（日本時間）の数を、冊を合わせて。ミッションのチャットも使う */
export async function today(memberId, day = jstDay()) {
  const rows = await db('word_days?select=book,learned,tested,correct,tests,cards,secs&member_id=eq.' + memberId + '&day=eq.' + day);
  const t = { learned: 0, tested: 0, correct: 0, tests: 0, cards: 0, secs: 0 };
  for (const r of rows || []) for (const k in t) t[k] += r[k] || 0;
  return t;
}

/** 画面に返す形：無料の冊・各冊の印・買った冊・今日の数・鍵 */
export async function summary(member, freeLevel, code = '') {
  const [rows, t, due, st, sp] = await Promise.all([
    db('word_books?select=book,marks,mastered,unsure,paid_at&member_id=eq.' + member.id),
    today(member.id),
    rpc('word_due', { p_member: member.id }).catch(() => []),
    stats(member.id),
    rpc('word_steps', { p_member: member.id }).catch(() => []),
  ]);
  const books = {};
  for (const r of rows || []) books[r.book] = { marks: r.marks, mastered: r.mastered, unsure: r.unsure, paid: !!r.paid_at };
  // 復習：冊ごとの「今日 復習する語」「明日」「テストで1回でも答えた語」
  for (const d of due || []) books[d.book] = Object.assign(books[d.book] || { marks: '' }, { due: d.today, dueNext: d.tomorrow, studied: d.studied });
  // 記憶の階段：1語1文字の復習の段（'0'〜'6'・まだ答えていない語は '-'。0065 の word_steps）。「覚えた語」は印 '2' の数（＝mastered）
  for (const r of sp || []) if (books[r.book]) books[r.book].steps = String(r.steps || '').replace(/-+$/, '');
  const free = bookOf(freeLevel), lk = locked(member);
  // ほかの学年を買うリンク（合宿の番号がある人だけ。鍵の間は出さない）
  const base = code && !lk ? await buyBase() : '';
  const buy = {};
  if (base) for (const b of BOOKS) if (b !== free && !(books[b] && books[b].paid)) buy[b] = base + (base.indexOf('?') < 0 ? '?' : '&') + 'client_reference_id=wordbook_' + code + '_' + b;
  return { free, books, today: t, stats: st, locked: lk, honbu: honbu(member), end: CAMP.end, size: SIZE, yen: WORD_YEN, buy };
}

/** 積み上げの記録：勉強した日数・続けた日数・覚えた語・正解・時間と、この14日の毎日の数（冊を合わせて） */
export async function stats(memberId, now = Date.now()) {
  const rows = await db('word_days?select=day,learned,tested,correct,cards,secs&member_id=eq.' + memberId + '&order=day').catch(() => []);
  const by = new Map();
  for (const r of rows || []) {
    const x = by.get(r.day) || { learned: 0, tested: 0, correct: 0, cards: 0, secs: 0 };
    for (const k in x) x[k] += r[k] || 0;
    by.set(r.day, x);
  }
  const days = [...by.keys()].filter(d => { const x = by.get(d); return x.tested || x.cards; });
  const tot = { learned: 0, tested: 0, correct: 0, secs: 0 };
  for (const x of by.values()) for (const k in tot) tot[k] += x[k];
  const set = new Set(days), dayMs = 86400e3;
  let streak = 0, d = jstDay(now);
  if (!set.has(d)) d = jstDay(now - dayMs);   // 今日まだでも、昨日まで続いていれば数える
  while (set.has(d)) { streak++; d = jstDay(Date.parse(d + 'T12:00:00+09:00') - dayMs); }
  const series = [];
  for (let i = 13; i >= 0; i--) { const k = jstDay(now - i * dayMs), x = by.get(k); series.push({ d: k, learned: x ? x.learned : 0, correct: x ? x.correct : 0 }); }
  return { days: days.length, streak, first: days[0] || '', ...tot, series };
}

/** 復習する語（due）か苦手な語（weak）の番号。テストに使う */
export async function list(memberId, book, kind) {
  if (!BOOKS.includes(book)) return [];
  const q = kind === 'weak'
    ? 'word_reviews?select=idx,ok,ng,step&member_id=eq.' + memberId + '&book=eq.' + book + '&ng=gt.0&order=ng.desc,step.asc&limit=30'
    : 'word_reviews?select=idx,ok,ng,step,due&member_id=eq.' + memberId + '&book=eq.' + book + '&due=lte.' + jstDay() + '&order=due.asc,step.asc&limit=200';
  const rows = await db(q).catch(() => []);
  return (rows || []).map(r => ({ i: r.idx, ok: r.ok, ng: r.ng, step: r.step }));
}

/** 使ってよい冊か（無料の冊か、買った冊）。鍵の間は書けない */
export async function canUse(member, freeLevel, book) {
  if (!BOOKS.includes(book)) return false;
  if (locked(member)) return false;
  if (book === bookOf(freeLevel)) return true;
  const r = await db('word_books?select=paid_at&member_id=eq.' + member.id + '&book=eq.' + book);
  return !!(r && r[0] && r[0].paid_at);
}

const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
/** 印を直して、今日の数を足す。changes = [[番号, '0'|'1'|'2'], …] */
export async function save(member, b) {
  const changes = (Array.isArray(b.changes) ? b.changes : []).slice(0, 200)
    .map(c => [int(c && c[0], SIZE - 1), String(c && c[1])]).filter(c => ['0', '1', '2'].includes(c[1]));
  const tested = int(b.tested, 50), correct = Math.min(int(b.correct, 50), tested);
  const r = await rpc('word_save', {
    p_member: member.id, p_book: b.book, p_changes: changes,
    p_tested: tested, p_correct: correct, p_tests: tested ? 1 : 0, p_cards: int(b.cards, 200), p_secs: int(b.secs, 7200),
  });
  const row = Array.isArray(r) ? r[0] : r;
  // テストの答え（1語ずつ）：忘れる前にもう一度出す日を決める（0062 の word_review）
  const answers = (Array.isArray(b.answers) ? b.answers : []).slice(0, 50)
    .map(a => [int(a && a[0], SIZE - 1), !!(a && a[1])]);
  if (answers.length) await rpc('word_review', { p_member: member.id, p_book: b.book, p_answers: answers });
  return { marks: row ? row.marks : '', learned: row ? row.learned : 0 };
}

/* ---------- ほかの学年の1冊を買う（500円・2026/12/21 塾長） ----------
   Stripe の支払いリンクは settings の camp.wordUrl（公開リポジトリに書かない。塾長・親チャットが入れる。無い間は「準備中」）。
   リンクに client_reference_id=wordbook_W番号_冊 をつけて開く。払い終わると Stripe の知らせが netlify/functions/stripe-kyotsu.mjs に届き、
   ここの paid() がその冊の word_books.paid_at を入れる（1冊ずつ）。 */
export const WORD_YEN = 500;
export const REF = /^wordbook_(W\d{5})_(c1|c2|c3|h1|h2|h3)$/;
let urlCache = null;
async function buyBase() {
  if (!urlCache || Date.now() - urlCache.at > 60e3) {
    const cfg = await setting('camp', {}).catch(() => ({}));
    urlCache = { at: Date.now(), v: String(cfg && cfg.wordUrl || '') };
  }
  return /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\//.test(urlCache.v) ? urlCache.v : '';
}
const NAMES = { c1: '中1', c2: '中2', c3: '中3', h1: '高1', h2: '高2', h3: '高3・既卒' };
const slackEsc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Stripe の知らせ（checkout.session.completed）。client_reference_id が wordbook_W番号_冊 の時だけ呼ばれる */
export async function paid(s) {
  const m = REF.exec(String(s.client_reference_id || '')), code = m && m[1], book = m && m[2], yen = Number(s.amount_total || 0);
  const who = (s.customer_details && (s.customer_details.name || s.customer_details.email)) || '';
  const rows = code ? await db('camp_members?select=member_id,code,pen_name&code=eq.' + code) : [];
  const cm = rows && rows[0];
  if (!cm) {
    await slackSales(':warning: 家勉部：英単語帳（ほかの学年）が払われましたが、合宿の番号が見つかりません\n番号 ' + slackEsc(code) + '・冊 ' + slackEsc(book) + '　金額：' + yen.toLocaleString('ja-JP') + '円　名前・メール：' + slackEsc(who) + '\nStripe の入金一覧で確かめてください。');
    return { ok: true, unknown: true };
  }
  const have = await db('word_books?select=paid_at,paid_stripe&member_id=eq.' + cm.member_id + '&book=eq.' + book);
  if (have && have[0] && have[0].paid_at) {
    if (have[0].paid_stripe !== s.id) await slackSales(':warning: 家勉部：英単語帳 ' + NAMES[book] + ' を、もう買っている人がもう1回払いました（2回払いの可能性）\n' + cm.code + '　金額：' + yen.toLocaleString('ja-JP') + '円　名前・メール：' + slackEsc(who) + '\nStripe の入金一覧で確かめて、2回目の分を返金してください。');
    return { ok: true, already: true };
  }
  await db('word_books?on_conflict=member_id,book', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ member_id: cm.member_id, book, paid_at: new Date().toISOString(), paid_stripe: s.id }) });
  await slackSales(':books: 家勉部：英単語帳 ' + NAMES[book] + ' が売れました（' + yen.toLocaleString('ja-JP') + '円' + (yen !== WORD_YEN ? '・値段が ' + WORD_YEN + '円と違います' : '') + '）\n' + cm.code + '（ペンネーム ' + slackEsc(cm.pen_name) + '）。その冊を使えるようにしました。');
  return { ok: true };
}
