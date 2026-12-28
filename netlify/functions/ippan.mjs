/**
 * 一般生ポータル（/app/ippan/）の受け口 — POST /.netlify/functions/ippan
 *
 * 塾生のログイン（auth-line・session.mjs）とは別。通行証も別（netlify/lib/ippan-session.mjs）。
 * 台帳 ippan_members の形は docs/SYSTEM_MAP.md の 3.「人の台帳」。people などの塾生の表は読まない・書かない。
 *
 * だれでも
 *   { op: 'login', idToken }   → { status: 'ok', session, expiresAt, me }
 *                                 { status: 'stopped' } … 先生が止めた人
 *                                 { status: 'error', error } … LINE がトークンを断った等（画面はログインし直す）
 * ログインした人（通行証）
 *   { op: 'me' }                              → { me }
 *   { op: 'profile', nickname?, grade?, target?, role?, level?, answers?, done? } → { me }   done: true で「はじめの質問を終えた」
 *     role・level … どんな人か・学年の番号（保護者はお子さまの）。level_year（答えた年度）はサーバーが入れる
 *     answers … はじめのアンケートの答え（選べる言葉は ANSWERS）。done の時は入れかえ、そうでなければ前の答えに重ねる
 *
 *   { op: 'kouza', kouza }                    → { kouza }  有料講座の申込の画面（受付中か・申込番号・状態・支払いリンク）。netlify/lib/kouza.mjs の view
 *   { op: 'honbu' } / { op: 'honbu_cancel', reason, note } / { op: 'honbu_uncancel' } → { honbu }  本入部の管理と解約（netlify/lib/honbu.mjs）
 *   { op: 'try', kouza } → { try }（ログインなし）・{ op: 'try_log', kouza, step }・{ op: 'try_stats' }（確かめる人）  講座のお試し3問
 *   { op: 'room_mine' }                       → { mine: { 講座: 進み具合 } }  買った講座のカード（完成度・つぎにやる所・今日の復習）
 *   { op: 'room', kouza } / { op: 'room_unit', kouza, u } / { op: 'room_words', kouza } / { op: 'room_pdf', kouza, u, kind } / { op: 'room_save', kouza, u, q, ok }  買った講座の部屋（netlify/lib/kouza-room.mjs）
 *   { op: 'room_naoshi', kouza, u, q, kind, note, mine } → { ok }  「まちがいかも、と知らせる」（netlify/lib/kouza-naoshi.mjs → Slack）
 *   { op: 'naoshi_list' } → { list } / { op: 'naoshi_done', ids, status } → { ok }  その一覧と片づけ（確かめる人・スタッフの合いことばだけ）
 *   { op: 'oya', n, k } → { oya } ・ { op: 'oya_go', n, k, plan } → { url } か { oya }（ログインなし）  保護者のお支払いページ（netlify/lib/kouza-oya.mjs）
 *   { op: 'kouza_apply', kouza, how }         → { kouza, oya }  申し込む（申込番号 K＋6けた。支払いリンクに kz-講座-申込番号 が付く）
 *   { op: 'camp' }                            → { camp }  冬休み合宿の画面の中身（申し込んでいなければ camp: null）。netlify/lib/camp.mjs の view
 *   { op: 'yomu', book }                      → { pages: [30分だけのリンク], secs }  冬休みテキスト（合宿に申し込んだ人だけ。netlify/lib/yomu.mjs）
 *   { op: 'plan_save', plan }                 → { plan }  合宿の計画を残す（netlify/lib/camp-plan.mjs。camp.plan にも入って返る）
 *   { op: 'hplan' } / { op: 'hplan_save', start, days, plan } → { hplan } / { op: 'hplan_done', start, day, k, on } → { cur }  本入部の計画（netlify/lib/honbu-plan.mjs。印刷は print_token・print_view に hon: true）
 *   { op: 'plan_done', day, k, on }           → { plan }  今日やることの「やった」の印
 *   { op: 'words' }                           → { words }  学年別 英単語1000語の印と今日の数（netlify/lib/words.mjs の summary）
 *   { op: 'words_save', book, changes, tested, correct, cards, secs, answers } → { words }  印を直して今日の数を足す（answers はテストの1語ずつの正誤。復習の日を決める）
 *   { op: 'words', book, list: 'due'|'weak' } → { words: { …, list } }  今日 復習する語・苦手な語の番号
 *   { op: 'camp_apply', pen, level, pref, family, given, familyKana, givenKana, ref? } → { camp }  合宿の申込（W番号・自習室の専用リンクを作る）。ref は友だち紹介のコード
 *   { op: 'camp_mission', id, ... }           → { camp }  ミッションを自分で報告する（宣言・Instagram・課題・感想。netlify/lib/camp-mission.mjs の submit）
 *   { op: 'camp_person', k }                 → { person } ランキングの人の詳細（camp.mjs の personView。合宿の画面が見られる人だけ）
 *   { op: 'camp_checks' }                     → { checks } 確かめる人（tester）だけ：Instagram の自己申告の一覧
 *   { op: 'camp_judge', code, mission, status } → { checks } 確かめる人だけ：ok（確かめた）・ng（取り消す）・check（戻す）
 *   { op: 'print_token' }                     → { token }  計画の印刷ページ（LINE の外で開く）の30分の通行証。買った人だけ（netlify/lib/camp-print.mjs）
 *   { op: 'print_view' }                      → { plan, pen, code, lv }  印刷ページの中身（買った人だけ）
 * だれでも
 *   { op: 'irai' } → { irai } / { op: 'irai_add', uni, fac, note } → { no, irai }  大学・学部別の、20セット以外の申し込み（netlify/lib/irai.mjs → Slack）
 *   { op: 'irai_list' } → { list } / { op: 'irai_reply', no, status, deliver, reply } → { ok }  その一覧と返事（確かめる人・スタッフの合いことばだけ）
 *   { op: 'room_kaisetsu', kouza, y } → { pdf: { url } }  大学・学部別の徹底解説
 *   { op: 'kouza_open' } → { open: { 講座: true/false } }  受付中の講座（講座のページ。ログインなし）
 * 塾生ポータルから（通行証は塾生ポータルの物）
 *   { op: 'juku_door' | 'juku_join' | 'juku_open', as?, pref?, pen?, level? } … jukuOp・netlify/lib/juku.mjs
 *   { op: 'zoomcap' } → { zoom }  Zoom の契約で1つの会議に入れる人数（確かめ用・人数だけ）
 *
 * me = { nickname, lineName, picture, grade, role, level, target, onboarded, juku, tester, camp: { can, open, joined, code }, kouza: { 払い済みの講座: true } }
 *   tester … 確かめる人（塾長の LINE）。camp.can … 合宿の画面を出してよいか（全員に開いた後・確かめる人・申し込んだ人）
 *   grade = 今の学年の言葉（4月1日に自動で1つ上がる。保護者は「保護者（お子さま 高2）」）・role・level も今の年度のもの
 */
import { AuthError } from '../lib/session.mjs';
import { verifyIppanLineToken, issueIppanSession, verifyIppanSession } from '../lib/ippan-session.mjs';
import { db, setting } from '../lib/db.mjs';
import * as Camp from '../lib/camp.mjs';
import * as Tasuke from '../lib/room-tasuke.mjs';
import * as Plan from '../lib/camp-plan.mjs';
import * as Words from '../lib/words.mjs';
import * as Mission from '../lib/camp-mission.mjs';
import * as Semi from '../lib/seminar.mjs';
import * as SemiLog from '../lib/semi-log.mjs';
import * as Print from '../lib/camp-print.mjs';
import { meetingCapacity } from '../lib/zoom.mjs';
import * as Kouza from '../lib/kouza.mjs';
import * as Honbu from '../lib/honbu.mjs';
import * as HPlan from '../lib/honbu-plan.mjs';
import * as HRoom from '../lib/honbu-room.mjs';
import * as Oya from '../lib/kouza-oya.mjs';
import * as Room from '../lib/kouza-room.mjs';
import * as Yomu from '../lib/yomu.mjs';
import * as Juku from '../lib/juku.mjs';
import * as Naoshi from '../lib/kouza-naoshi.mjs';
import * as Irai from '../lib/irai.mjs';
import * as Uni from '../lib/uni.mjs';

const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
export const GRADES = ['中学生', '高1', '高2', '高3', '既卒', 'その他'];
const COLS = 'id,nickname,line_name,picture,grade,target,onboarded_at,person_id,stopped,answers,role,level,level_year,tester,ou_line_id';

/* ---------- どんな人か・学年（毎年4月1日に自動で繰り上がる）。形は supabase/migrations/0052_ippan_level.sql ---------- */
export const ROLES = ['小学生', '中学生', '高校生', '既卒生', '大学生', '社会人', '保護者', 'その他'];
const STUDENT = ['小学生', '中学生', '高校生', '既卒生'];
// role ごとに選べる学年の番号
export const LEVELS = {
  小学生: [1, 2, 3, 4, 5, 6], 中学生: [7, 8, 9], 高校生: [10, 11, 12], 既卒生: [13, 14],
  大学生: [21, 22, 23, 24, 25], 保護者: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 社会人: [], その他: [],
};
export function levelLabel(n) {
  if (n >= 1 && n <= 6) return '小' + n;
  if (n >= 7 && n <= 9) return '中' + (n - 6);
  if (n >= 10 && n <= 12) return '高' + (n - 9);
  if (n === 13) return '既卒1年目';
  if (n === 14) return '既卒2年目以上';
  if (n >= 21 && n <= 24) return '大学' + (n - 20) + '年';
  if (n === 25) return '大学院';
  return '';
}
// 年度（4月1日に変わる。日本時間）
export function schoolYear(now = Date.now()) {
  const d = new Date(now + 9 * 3600e3);
  return d.getUTCMonth() < 3 ? d.getUTCFullYear() - 1 : d.getUTCFullYear();
}
// 今の学年の番号：答えた時の番号 ＋ 年度の差。既卒は 14、大学は 24 で止まる。大学院（25）は動かない
export function nowLevel(level, year, now = Date.now()) {
  if (!level) return null;
  const d = Math.max(0, schoolYear(now) - (year || schoolYear(now)));
  if (level <= 14) return Math.min(14, level + d);
  if (level <= 24) return Math.min(24, level + d);
  return level;
}
// 小中高・既卒の人は、学年が上がると role も変わる（小6 → 中1 で中学生に）
export function nowRole(role, lv) {
  if (!STUDENT.includes(role) || !lv) return role || '';
  return lv <= 6 ? '小学生' : lv <= 9 ? '中学生' : lv <= 12 ? '高校生' : '既卒生';
}
// 古い grade 列（中学生・高1・高2・高3・既卒・その他）に入れる値
function legacyGrade(role, lv) {
  if (!STUDENT.includes(role)) return 'その他';
  return lv >= 7 && lv <= 9 ? '中学生' : lv === 10 ? '高1' : lv === 11 ? '高2' : lv === 12 ? '高3' : lv >= 13 ? '既卒' : 'その他';
}
// はじめのアンケートで選べる言葉（画面 /app/ippan/ の Q と同じにする）。ここに無い言葉は入れない
// from（知ったきっかけ）だけはいくつでも選べる（配列）。ほかは1つ
export const ANSWERS = {
  examE: ['受験する', 'まだ迷っている', '受験しない'],                                   // 小学生：中学受験
  examJ: ['公立が第一志望', '私立が第一志望', '中高一貫で高校受験なし', 'まだ決めていない'],  // 中学生：高校受験
  track: ['文系', '理系', 'まだ決めていない'],                                          // 高校生・既卒生
  aim: ['国公立大学', '私立大学', 'まだ決めていない'],                                    // 高校生・既卒生
  focus: ['単語・熟語', '長文読解', '文法', '英作文', 'リスニング', 'まだわからない'],      // 高校生・既卒生
  goalU: ['英語の力をのばしたい', 'TOEIC・英検など', '教える側として学びたい', 'その他'],   // 大学生
  goalA: ['英語の学び直し', 'TOEIC・英検など', '子どもの受験のため', 'その他'],            // 社会人
  want: ['家での勉強の進め方', '志望校・入試の情報', '塾・講座のこと', '子どもとの関わり方'], // 保護者
  from: ['YouTube', 'X（Twitter）', 'Instagram', 'TikTok', '友だち・先輩', '学校・塾の先生', '検索', 'その他'],
};

export function meOf(r, now = Date.now()) {
  const lv = nowLevel(r.level, r.level_year, now), role = nowRole(r.role, lv);
  let grade = r.grade || '';
  if (role) grade = role === '保護者' ? '保護者' + (lv ? '（お子さま ' + levelLabel(lv) + '）' : '') : (lv ? levelLabel(lv) : role);
  return {
    nickname: r.nickname || '', lineName: r.line_name || '', picture: r.picture || '',
    grade, role, level: lv, target: r.target || '', onboarded: !!r.onboarded_at, juku: !!r.person_id, tester: !!r.tester,
  };
}

async function upsertByLine(line) {
  // 1人1行：同じ LINE の番号なら同じ行（名前と写真だけ新しくする。呼び名・学年などは消さない）
  const rows = await db('ippan_members?on_conflict=ou_line_id&select=' + COLS, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ ou_line_id: line.lineUserId, line_name: clean(line.name, 100), picture: clean(line.picture, 500), last_seen_at: new Date().toISOString() }),
  });
  return rows && rows[0];
}

async function readMe(id) {
  const rows = await db('ippan_members?select=' + COLS + '&id=eq.' + encodeURIComponent(id));
  return withJuku(rows && rows[0]);
}
/* 塾生と結んだ行だけ：いまも在籍しているか・開いている講座を足す（結んでいない人は、何も読まない）。塾生ポータルから作った行（juku:…）で、もう在籍していない人は入れない */
async function withJuku(r) {
  if (!r || !r.person_id) return r;
  r.jk = await Juku.student(r.person_id);
  if (r.jk) r.jkouza = await Juku.courses(r.jk);
  else if (String(r.ou_line_id).startsWith('juku:')) return null;
  return r;
}

export function profilePatch(b) {
  const p = {};
  if ('nickname' in b) p.nickname = clean(b.nickname, 20);
  if ('grade' in b) { const g = clean(b.grade, 10); if (g && !GRADES.includes(g)) throw new AuthError('bad_grade'); p.grade = g; }
  if ('target' in b) p.target = clean(b.target, 60);
  if ('role' in b) {
    const role = clean(b.role, 10); if (role && !ROLES.includes(role)) throw new AuthError('bad_role');
    const lv = b.level == null || b.level === '' ? null : Number(b.level);
    if (lv != null && !(LEVELS[role] || []).includes(lv)) throw new AuthError('bad_level');
    p.role = role; p.level = lv; p.level_year = lv == null ? null : schoolYear();
    p.grade = role ? legacyGrade(role, lv) : '';
  }
  if (b.done) p.onboarded_at = new Date().toISOString();
  return p;
}

// アンケートの答え：決まった言葉だけを残す（知らない言葉・知らない問いは黙って捨てる）
export function answersPatch(a, prev, replace) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const out = replace ? {} : Object.assign({}, prev && typeof prev === 'object' ? prev : {});
  let n = 0;
  for (const k of Object.keys(ANSWERS)) {
    if (!(k in a)) continue;
    if (k === 'from') { const v = (Array.isArray(a[k]) ? a[k] : []).map(x => clean(x, 20)).filter(x => ANSWERS.from.includes(x)); out.from = [...new Set(v)]; }
    else { const v = clean(a[k], 30); if (v && !ANSWERS[k].includes(v)) continue; out[k] = v; }
    n++;
  }
  return n ? out : null;
}

/* ---------- 冬休み合宿（netlify/lib/camp.mjs）----------
   見られるのは：合宿を全員に開いた後（settings の camp.open）か、確かめる人（tester）か、申し込んだ人 */
let campCfg = null;
async function campOpen() {
  if (!campCfg || Date.now() - campCfg.at > 60e3) campCfg = { at: Date.now(), v: await setting('camp', {}).catch(() => ({})) };
  return !!(campCfg.v && campCfg.v.open);
}
/* 申込だけ先に受けている間（settings の camp.wait に「12/23（水）の朝」のような文字。塾長 2026/12/22）：申し込んだ人には合宿の中身を出さず、「申込完了・準備ができたら入れます」の画面だけ。wait を消すと、そのまま合宿の画面になる。確かめる人（tester）と塾生（r.jk。自習室はもう使っているため。塾長 2026/12/23）は、待たずに入れる */
async function campWait(r) { await campOpen(); const w = campCfg.v && campCfg.v.wait; return w && typeof w === 'string' && !(r && (r.tester || r.jk || await campEarly(r.id))) ? w.slice(0, 30) : ''; }
/* 待ちの間に、先に入ってもらう人（settings の camp_early に台帳の番号の並び）。待たないだけで、ほかはふつうの合宿生とまったく同じ画面（確かめる人の帯・ボタンは出ない。塾長 2026/12/23）。読めない時・無い時は、だれも先に入れない */
let earlyCache = null;
async function campEarly(id) {
  if (!earlyCache || Date.now() - earlyCache.at > 60e3) earlyCache = { at: Date.now(), v: await setting('camp_early', []).catch(() => []) };
  return !!id && Array.isArray(earlyCache.v) && earlyCache.v.includes(id);
}
/* 冬休みテキスト（ポータルの中だけで読む本）：settings の camp.text を true にすると、申し込んだ人が読める。確かめる人は、いつでも */
const textOk = (cm, r) => !!r.tester || !!(cm && campCfg && campCfg.v && campCfg.v.text === true);
async function campMe(r) {
  const [open, cm] = await Promise.all([campOpen(), Camp.memberOf(r.id).catch(() => null)]);
  const wait = await campWait(r);
  const text = textOk(cm, r) || undefined;   // 冬休みテキストを読めるか（中身は op yomu）
  const refs = cm && wait ? await Camp.refsOf(cm.member_id) : 0;   // 待っている間も、紹介で申し込んだ人数を見せる（塾長 2026/12/22）
  const go = cm && !wait && !cm.mihon && (cm.juku || Camp.roomFree() || await honbuOf(r)) ? Camp.goUrl(cm) : undefined;   // マイページの「自分専用のリンク」
  return { can: open || !!r.tester || !!cm, open, joined: !!cm && !wait, code: cm ? cm.code : '', text, go, ...(wait ? { wait, refs: refs || undefined, invite: cm && cm.invite || undefined, applied: cm ? { code: cm.code, pen: cm.pen_name, given: cm.given_name, pref: cm.pref, lv: cm.level } : undefined } : {}) };
}
// 本入部しているか（有料講座の印 me.kouza.honnyubu）。1/7 からの鍵（計画・英単語帳・合宿）を、本入部した人だけ外す
async function honbuOf(r) { if (r.honbu == null) r.honbu = !!(await Kouza.paidMap(r.id)).honnyubu; return r.honbu; }
async function campView(r, cm, lite) {   // lite … 開いている間の読み直し（時間・順位・人数・リンクだけ。計画・紹介コード・印刷は、画面が持っている物をそのまま使う）
  const hb = await honbuOf(r), may = !cm.juku && (Camp.roomFree() || hb || !!r.tester);   // 塾生（cm.juku）はいつもの塾のリンク（画面がポータルのボタンを呼ぶ）。自習室：冬休みは開放・1/7 からは本入部した人だけ
  const [b, link, plan, invite, pm] = await Promise.all([cm.mihon ? Camp.readMihon(cm) : Camp.read(cm.member_id), may ? Camp.ensureLink(cm).catch(() => null) : cm.juku && r.person_id && !cm.mihon ? Juku.roomLink(r.person_id).catch(() => null) : null,
    lite ? null : Plan.get(cm.member_id, hb).catch(() => null), lite ? cm.invite || null : Mission.ensureInvite(cm).catch(() => null), lite ? null : Print.memberPrint(cm.member_id).catch(() => null)]);
  const { full } = may ? await Camp.seats(b.shared.live && b.shared.live.all) : {};
  const v = Camp.view(b, cm.member_id, { link: full ? null : link, full: full || undefined, invite, tester: !!r.tester || undefined, honbu: hb || undefined, juku: cm.juku || undefined });
  if (!cm.mihon && (may || cm.juku)) v.me.go = Camp.goUrl(cm);
  try { await campOpen(); const semi = Semi.pick(campCfg.v, { lv: cm.level, juku: !!(cm.juku || r.jk || r.person_id), tester: !!r.tester }); if (semi && semi.url && !(campCfg.v.semi.jibun === false)) semi.url = SemiLog.liveUrl(cm) || semi.url; if (semi !== undefined) v.semi = semi; } catch (e) { console.error('semi', e.message); }   // セミナーのお知らせ（学年に合う1件だけ。塾生＝ポータルから・家勉部のLINEから（person_id がある人）には渡さない：塾長 2026/12/28。だめでも合宿の画面は出す）
  if (!lite && may && !cm.mihon && await Tasuke.stuck(cm.member_id)) v.me.stuck = true;   // 入ろうとしたのに、まだ入れていない人：「入れない時は」を大きく出す
  return lite ? { ...v, lite: true } : { ...v, plan, print: pm ? await Print.info(pm) : null };
}
let capCache = null;

/* ---------- 塾生ポータルから（netlify/lib/juku.mjs）。通行証はポータルの物（Authorization）。as … 先生が見本の生徒を開いている時 ----------
   juku_door … 入口のカードに出す数字と、参加ずみなら合宿の通行証（何も作らない）／ juku_join … 参加する（1回だけ）／ juku_open … 講座へ入る通行証 */
async function jukuOp(b, header) {
  const s = await Juku.whose(header, b.as), [fuyu, kz] = await Promise.all([Juku.can(s, 'fuyu'), s.full && Juku.can(s, 'jkouza')]);
  const on = fuyu && Date.now() < Date.parse(Camp.CAMP.end) && Date.now() >= Date.parse(Camp.CAMP.start);
  const pass = async r => { const x = issueIppanSession(r.id); return { session: x.token, expiresAt: x.expiresAt, me: { ...meOf(r), camp: await campMe(r), kouza: await Kouza.haveMap(r) } }; };
  if (b.op === 'juku_open') {
    if (!kz) return json({ error: 'not_open' }, 403);
    await Juku.claim(s);
    const r = await withJuku(await Juku.ensure(s, COLS));
    return r.stopped ? json({ error: 'stopped' }, 403) : json(await pass(r));
  }
  if (!on) return b.op === 'juku_door' ? json({ on: false }) : json({ error: 'not_open' }, 403);
  if (b.op === 'juku_join') await Juku.claim(s);
  let r = await withJuku(b.op === 'juku_join' ? await Juku.ensure(s, COLS) : await Juku.find(s.pid, COLS));
  if (r && r.stopped) return json({ on: false });
  let cm = r && await Camp.memberOf(r.id);
  if (cm && !cm.juku) { await Juku.own(s, cm); cm = await Camp.memberOf(r.id); }   // 自分の LINE で申し込んだ行と、もう結ばれている人
  if (b.op === 'juku_join' && !cm) cm = await Juku.join(r, s, b);
  if (!cm) { const { shared } = await Camp.read(); return json({ on: true, state: 'new', pre: { level: s.level, pen: s.pen, pref: s.pref }, live: shared.live && shared.live.all, today: Camp.dayIndex() }); }
  if (!cm.mihon) await Juku.stopOld(s, cm).catch(e => console.error('juku stop link', e.message));
  return json({ on: true, state: 'in', ...(await pass(r)), camp: await campView(r, cm) });
}

export default async (req) => {
  const ip = req.headers.get('x-nf-client-connection-ip') || '';
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = (await req.json()) || {}; } catch { /* 下で断る */ }
  try {
    if (b.op === 'login') {
      const line = await verifyIppanLineToken(b.idToken);
      const r = await upsertByLine(line);
      if (!r) throw new Error('upsert');
      if (r.stopped) return json({ status: 'stopped' });
      const s = issueIppanSession(r.id);
      return json({ status: 'ok', session: s.token, expiresAt: s.expiresAt, me: { ...meOf(r), camp: await campMe(r), kouza: await Kouza.haveMap(r) } });
    }
    if (b.op === 'kouza_open') return json({ open: await Kouza.openMap(), room: await Kouza.roomMap() });   // 受付中の講座（講座のページ。ログインなし）
    if (b.op === 'camp_open') return json({ open: await campOpen() && Date.now() < Date.parse(Camp.CAMP.end), wait: await campWait() || undefined });   // 合宿の申込が開いているか（入口の出し分け。ログインなし）
    if (b.op === 'zoomcap') {   // Zoom の契約で1つの会議に入れる人数（人数だけ。1時間ためる）
      if (!capCache || Date.now() - capCache.at > 3600e3) capCache = { at: Date.now(), v: await meetingCapacity() };
      return json({ zoom: { capacity: capCache.v.capacity, meeting: capCache.v.meeting, large: capCache.v.large, largeCapacity: capCache.v.largeCapacity, userType: capCache.v.userType, error: capCache.v.error ? 'unreadable' : undefined } });
    }
    if (b.op === 'oya') return json({ oya: await Oya.look(b) });          // 保護者のお支払いページ（ログインなし。申込番号と鍵が合う時だけ）
    if (b.op === 'oya_go') return json(await Oya.go(b));                  // 払うボタン：もう一度確かめてから、支払いの URL
    if (b.op === 'try') return json({ try: await Room.trial(String(b.kouza || ''), b.sk ? await Room.staffLook(b.sk).catch(() => null) : null) });   // 講座のお試し（ログインなし・選んだ問題だけ）
    if (b.op === 'try_log') return json(await Room.trialLog(String(b.kouza || ''), String(b.step || '')));
    if (b.sk && ['room', 'room_unit', 'room_words', 'room_pdf', 'room_save', 'room_naoshi', 'naoshi_list', 'naoshi_done', 'irai_list', 'irai_reply', 'room_kaisetsu', 'uni', 'uni_mine', 'uni_list'].includes(b.op)) {   // スタッフの確認用（ログインなし・合いことば。見るだけ）
      const m = await Room.staffLook(b.sk), k = String(b.kouza || '');
      if (b.op === 'room') return json({ room: await Room.home(m, k) });
      if (b.op === 'room_unit') return json({ unit: await Room.unit(m, k, b.u) });
      if (b.op === 'room_words') return json({ words: await Room.words(m, b) });
      if (b.op === 'room_pdf') return json({ pdf: await Room.pdf(m, b) });
      if (b.op === 'room_naoshi') return json(await Naoshi.report(m, b));
      if (b.op === 'uni') return json({ uni: await Uni.open(m, b.code, ip) });
      if (b.op === 'uni_mine') return json({ uni: await Uni.mine(m) });
      if (b.op === 'uni_list') return json({ list: await Uni.list(m) });
      if (b.op === 'irai_list') return json({ list: await Irai.list(m) });
      if (b.op === 'irai_reply') return json(await Irai.reply(m, b));
      if (b.op === 'room_kaisetsu') return json({ pdf: await Room.kaisetsu(m, b) });
      if (b.op === 'naoshi_list') return json({ list: await Naoshi.list(m) });
      if (b.op === 'naoshi_done') return json(await Naoshi.done(m, b));
      return json(await Room.save(m, b));
    }
    if (b.op === 'juku_door' || b.op === 'juku_join' || b.op === 'juku_open') return await jukuOp(b, req.headers.get('authorization'));
    const who = verifyIppanSession(req.headers.get('authorization'));
    const r = await readMe(who.id);
    if (!r || r.stopped) return json({ error: 'relogin' }, 401);
    if (b.op === 'me') return json({ me: { ...meOf(r), camp: await campMe(r), kouza: await Kouza.haveMap(r) } });
    if (b.op === 'kouza') return json({ kouza: await Kouza.view(r, String(b.kouza || '')) });
    if (b.op === 'honbu') return json({ honbu: await Honbu.status(r) });                 // 本入部の管理（プラン・次の更新日・積み上げたもの）
    if (b.op === 'honbu_cancel' || b.op === 'honbu_uncancel') {   // 本入部の解約・取り消し（最終確認の画面から本人が押した時だけ）
      // 通行証は Authorization の見出し（Cookie ではない）なので、ほかのサイトからは送れない。念のため、送り元のサイトも確かめる
      const origin = req.headers.get('origin');
      if (origin && !/^https:\/\/((www\.)?thinking-online\.com|main--thinking-hp\.netlify\.app)$/.test(origin)) return json({ error: 'bad_origin' }, 403);
      return json({ honbu: b.op === 'honbu_cancel' ? await Honbu.cancel(r, b) : await Honbu.uncancel(r, b) });
    }          // 有料講座の申込の画面
    if (b.op === 'try_stats') return json({ stats: await Room.trialStats(r) });   // 確かめる人だけ
    if (b.op === 'room_mine') return json({ mine: await Room.mine(r) });   // 「あなたの講座」のカードの進み具合
    if (b.op === 'room') return json({ room: await Room.home(r, String(b.kouza || '')) });   // 買った講座の部屋（ずっと見られる。本入部は見ない）
    if (b.op === 'room_unit') return json({ unit: await Room.unit(r, String(b.kouza || ''), b.u) });
    if (b.op === 'room_words') return json({ words: await Room.words(r, b) });
    if (b.op === 'room_pdf') return json({ pdf: await Room.pdf(r, b) });
    if (b.op === 'room_save') return json(await Room.save(r, b));
    if (b.op === 'room_naoshi') return json(await Naoshi.report(r, b));   // 1問ごとの「まちがいかも、と知らせる」
    if (b.op === 'room_kaisetsu') return json({ pdf: await Room.kaisetsu(r, b) });   // 大学・学部別の徹底解説（PDF）
    if (b.op === 'uni') return json({ uni: await Uni.open(r, b.code, ip) });     // 学部ごとの、推測できないアドレス（番号 → 学部。見られる人だけ）
    if (b.op === 'uni_mine') return json({ uni: await Uni.mine(r) });
    if (b.op === 'irai') return json({ irai: await Irai.mine(r) });              // 20セット以外の申し込み：自分の分
    if (b.op === 'irai_add') return json(await Irai.add(r, b));
    if (b.op === 'irai_list') return json({ list: await Irai.list(r) });          // 運営の一覧（確かめる人だけ）
    if (b.op === 'irai_reply') return json(await Irai.reply(r, b));
    if (b.op === 'naoshi_list') return json({ list: await Naoshi.list(r) });   // その一覧（確かめる人だけ）
    if (b.op === 'naoshi_done') return json(await Naoshi.done(r, b));
    if (b.op === 'kouza_apply') {   // 申し込む（申込番号・支払いリンク）。how: 'oya' … 保護者の方に送るリンクの材料も返す
      const how = b.how === 'oya' ? 'oya' : 'self', k = await Kouza.apply(r, String(b.kouza || ''), how);
      return json({ kouza: k, oya: how === 'oya' && k.status === 'applied' ? { n: k.appNo, k: Oya.keyOf(k.appNo) } : undefined });
    }
    if (b.op === 'camp') {
      const c = await campMe(r);
      if (!c.can) return json({ error: 'not_open' }, 403);
      if (!c.joined) return json({ camp: null, n: (await Camp.read()).shared.n });
      return json({ camp: await campView(r, await Camp.memberOf(r.id), !!b.lite) });
    }
    if (b.op === 'room_try' || b.op === 'room_new') {   // 自習室に入ろうとした印・入れない人のリンクの作り直し（netlify/lib/room-tasuke.mjs。合宿の人だけ）
      const cm = await Camp.memberOf(r.id), ua = req.headers.get('user-agent') || '';
      if (!cm || cm.juku || cm.mihon || await campWait(r) || !(Camp.roomFree() || r.tester || await honbuOf(r))) return json({ error: 'not_open' }, 403);
      if (b.op === 'room_try') { await Tasuke.note(cm.member_id, b.kind === 'help' ? 'help' : 'push', ua); return json({ ok: true }); }
      return json({ link: await Tasuke.remake(cm, ua) });
    }
    if (b.op === 'yomu') {   // 冬休みテキストのページ（30分だけのリンク。申し込んだ人と確かめる人だけ）
      await campOpen();
      if (!textOk(await Camp.memberOf(r.id), r)) return json({ error: 'not_open' }, 403);
      return json(await Yomu.pages(String(b.book || '')));
    }
    if (b.op === 'camp_apply') {
      if (String(r.ou_line_id).startsWith('juku:')) return json({ error: 'not_open' }, 403);   // 塾生は juku_join だけ（ここから入ると、2本目のリンクができて、見本の生徒もランキングに混ざる）
      const c = await campMe(r);
      if (!c.can) return json({ error: 'not_open' }, 403);
      if (Date.now() >= Date.parse(Camp.CAMP.end)) return json({ error: 'closed' }, 400);
      const cm = await Camp.apply(r, b);
      if (c.wait) return json({ camp: null, me: await campMe(r) });   // 申込だけ先に受けている間
      return json({ camp: await campView(r, cm) });
    }
    if (b.op === 'hroom') {   // 本入部した人の自習室（専用リンク・今日とこの7日の時間）
      if (!(await honbuOf(r))) return json({ error: 'not_paid' }, 402);
      return json({ hroom: await HRoom.view(r) });
    }
    if (b.op === 'hplan' || b.op === 'hplan_save' || b.op === 'hplan_done') {   // 本入部の計画（1/7 からも続けて使う。やめた人は見るだけ）
      const hb = await honbuOf(r);
      if (b.op === 'hplan') return json({ hplan: await HPlan.view(r.id, hb) });
      if (b.op === 'hplan_done') return json({ cur: await HPlan.setDone(r.id, b, hb) });
      return json({ hplan: await HPlan.save(r.id, b, hb, !!(await Camp.memberOf(r.id))) });
    }
    if ((b.op === 'print_token' || b.op === 'print_view') && b.hon) {   // 本入部の計画の印刷（本入部のあいだは何回でも）
      if (!(await honbuOf(r))) return json({ error: 'not_paid' }, 402);
      if (b.op === 'print_token') { await HPlan.logPrint(r.id, b.kind, true); return json({ token: issueIppanSession(r.id, { ttl: 1800 }).token }); }
      const v = await HPlan.view(r.id, true), c = v.cur, me = meOf(r);
      return json({ plan: c && c.plan, done: c && c.done, start: c && c.start, days: c && c.days, log: v.log, words: v.words, pen: me.nickname || me.lineName, code: '', lv: me.level });
    }
    if (b.op === 'print_token' || b.op === 'print_view') {   // 計画の印刷（買った人だけ・1/6 まで）
      const pm = await Print.memberPrint(r.id);
      if (!pm) return json({ error: 'not_joined' }, 403);
      if (b.op === 'print_token') { const token = await Print.token(r.id); await HPlan.logPrint(r.id, b.kind, false); return json({ token }); }
      const pi = await Print.info(pm);
      if (!pi.paid) return json({ error: 'not_paid' }, 402);
      const pl = await Plan.get(r.id);
      return json({ plan: pl && pl.plan, pen: pm.pen_name, code: pm.code, lv: pm.level });
    }
    if (b.op === 'plan_save' || b.op === 'plan_done') {   // 合宿の計画（申し込んだ人だけ）
      const cm = await Camp.memberOf(r.id);
      if (!cm) return json({ error: 'not_joined' }, 403);
      const hb = await honbuOf(r);
      return json({ plan: b.op === 'plan_save' ? await Plan.save(cm.member_id, b, hb) : await Plan.setDone(cm.member_id, b, Date.now(), hb) });
    }
    if (b.op === 'words' || b.op === 'words_save') {   // 学年別 英単語1000語（申し込んだ人・本入部した人・確かめる人）
      const cm = await Camp.memberOf(r.id).catch(() => null);
      await honbuOf(r);   // words.mjs の honbu(member) が r.honbu を見る
      if (!cm && !r.tester && !r.honbu) return json({ error: 'not_open' }, 403);   // 本入部した人は、合宿に申し込んでいなくても使える
      const lv = cm ? cm.level : meOf(r).level;
      if (b.op === 'words_save') {
        if (!(await Words.canUse(r, lv, b.book))) return json({ error: 'locked' }, 403);
        await Words.save(r, b);
      }
      const words = await Words.summary(r, lv);
      if (b.list && Words.BOOKS.includes(b.book)) words.list = { book: b.book, kind: b.list === 'weak' ? 'weak' : 'due', items: await Words.list(r.id, b.book, b.list) };
      return json({ words });
    }
    if (b.op === 'camp_mission') {
      const cm = await Camp.memberOf(r.id);
      if (!cm) return json({ error: 'not_joined' }, 403);
      const today = Camp.dayIndex();
      if (today >= Camp.CAMP.days) return json({ error: 'closed' }, 400);
      const have = await Mission.marksOf(cm.member_id);
      await Mission.submit(cm.member_id, String(b.id || ''), b, today, have);
      return json({ camp: await campView(r, cm) });
    }
    if (b.op === 'camp_person') {
      const c = await campMe(r);
      if (!c.can) return json({ error: 'not_open' }, 403);
      const k = String(b.k || '').slice(0, 12), cm = r.jk && r.jk.beta ? await Camp.memberOf(r.id) : null, person = Camp.personView(cm && cm.mihon ? await Camp.readMihon(cm, k) : await Camp.read(null, k), k);
      return person ? json({ person }) : json({ error: 'not_found' }, 404);
    }
    if (b.op === 'camp_checks' || b.op === 'camp_judge') {
      if (!r.tester) return json({ error: 'not_tester' }, 403);
      if (b.op === 'camp_judge') { await Mission.judge(b.code, b.mission, b.status); }
      return json({ checks: await Mission.checks() });
    }
    if (b.op === 'profile') {
      const p = profilePatch(b);
      const ans = answersPatch(b.answers, r.answers, !!b.done);   // はじめて答えた時は入れかえ（前の分かれ道の答えを残さない）
      if (ans) p.answers = ans;
      if (!Object.keys(p).length) return json({ me: meOf(r) });
      const rows = await db('ippan_members?id=eq.' + encodeURIComponent(r.id) + '&select=' + COLS, {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(p),
      });
      return json({ me: meOf(rows[0]) });
    }
    return json({ error: 'bad_op' }, 400);
  } catch (e) {
    if (e instanceof AuthError || e.code) {
      const auth = ['no_token', 'line_rejected', 'no_session', 'bad_session', 'expired'].includes(e.code);
      return json({ status: 'error', error: e.code, fields: e.fields }, auth ? 401 : 400);
    }
    console.error('ippan', e);
    return json({ status: 'error', error: 'server' }, 500);
  }
};
