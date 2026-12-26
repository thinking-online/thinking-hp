/**
 * 冬休み合宿（全国対抗！冬休み追い込み合宿・2026/12/23〜2027/1/6）の計算と申込 — 家勉部（一般の世界）の受け口から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21）。表は supabase/migrations/0054_camp.sql。
 *
 * - 自習室は塾生と同じ Zoom の会議。合宿生にも1人ずつ専用のリンク（Zoom の名前は「W番号 下の名前」）。
 *   塾生の登録（zoom_links）・記録・ログインには触らない。合宿生のリンクは camp_links に別で持つ。
 * - 時間は room_sessions から camp_days()（重なりは二重に数えない・日本時間の日ごと）で数える。
 * - 1日に数えるのは12時間まで（つけっぱなし対策。個人・都道府県・東西のどれも同じ）。
 * - 王冠：自習6分で1個（1時間で10個）。呼び名は画面の CAMP_UNIT（塾長が決めたら、そこだけ変える）。
 * - スタンプ：1日に30分以上で1つ。連続はスタンプの続いた日数。
 * - ミッション（次々に届く）は netlify/lib/camp-mission.mjs。クリアでメダル1つ＋王冠（ランキングに入る）。
 * - メダルの数は personStats の medals（ミッション・宣言の達成・時間・連続）。都道府県・東西の「メダルの数」もこれを数える。
 * - 都道府県：1人あたりの王冠の平均。ただし、どの県にも「全国平均の助っ人」が helper 人いるとして計算する（塾長 2026/12/23：人数の少ない県が有利になるのをなくす）。
 *   (県の王冠の合計 ＋ helper×全国の平均) ÷ (県の人数 ＋ helper)。1人の県から参加でき、県のだれかが合計30分勉強したら順位が付く。人数と1位になりやすさの試算は docs/SYSTEM_MAP.md の 5.
 * - 東西：都道府県の番号の順（北海道→沖縄）で、申込の人数が半分ずつに近くなる所で分ける。
 *   12/24 0時（日本時間）に境目を決めて settings の camp.split に残す（それまでは今の人数で動く）。1人あたりの王冠の平均で競う。
 * - 1/7 からの鍵（本入部していない人）は画面の側。記録は消さない。
 */
import * as Z from './zoom.mjs';
import { db, rpc, setting } from './db.mjs';
import * as M from './camp-mission.mjs';
import { createHash } from 'node:crypto';

export const CAMP = {
  start: '2026-12-23T00:00:00+09:00', end: '2027-01-07T00:00:00+09:00', days: 15,
  capMin: 720, minPerCrown: 6, stampMin: 30, prefMin: 1, helper: 7,
};
// 都道府県（番号の順：北海道 → 沖縄）。東西はこの順で前から k 県が東
export const PREFS = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川',
  '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山',
  '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];
export const ABROAD = '海外';   // 個人戦だけ（都道府県・東西には入らない）
export const schoolYearOf = d => { const j = new Date(d.getTime() + 9 * 3600e3); return j.getUTCMonth() < 3 ? j.getUTCFullYear() - 1 : j.getUTCFullYear(); };   // 年度（4月1日に変わる・日本時間）
export const LEVELS = [7, 8, 9, 10, 11, 12, 13];   // 中1〜高3・既卒
// メダルの一覧（画面の並び順）。ミッションのメダルは m_<ミッションの id>、宣言した時間を全部できたら goal
export const MEDALS = [
  ...M.MISSIONS.map(m => ({ id: 'm_' + m.id, kind: 'mission', day: m.day })),
  { id: 'goal', kind: 'goal' },
  { id: 'h15', kind: 'hour', need: 15 }, { id: 'h30', kind: 'hour', need: 30 }, { id: 'h50', kind: 'hour', need: 50 },
  { id: 'h100', kind: 'hour', need: 100 }, { id: 'h150', kind: 'hour', need: 150 }, { id: 'h200', kind: 'hour', need: 200 },
  { id: 's3', kind: 'streak', need: 3 }, { id: 's7', kind: 'streak', need: 7 }, { id: 's15', kind: 'stamps', need: 15 },
  { id: 'r5', kind: 'ref', need: 5 }, { id: 'r10', kind: 'ref', need: 10 },
];

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const startMs = () => Date.parse(CAMP.start);
export const jstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
/** 合宿の何日目か（0〜14）。始まる前は -1、終わったら 15 */
export function dayIndex(ms = Date.now()) {
  const d = Math.floor((Date.parse(jstDay(ms) + 'T00:00:00+09:00') - startMs()) / 86400e3);
  return d < 0 ? -1 : Math.min(d, CAMP.days);
}
const dayOf = i => jstDay(startMs() + i * 86400e3 + 3600e3);

/* ---------- 1人分の記録 ----------
   ex = { marks（camp_marks を mission ごとに）, refs（紹介で申し込んだ人数）, words（英単語帳で覚えた語の数） }。王冠 = 自習の王冠 ＋ ミッションの王冠 */
export function personStats(mins, today, ex = {}) {
  const capped = mins.map(m => Math.min(m || 0, CAMP.capMin));
  const total = capped.reduce((a, b) => a + b, 0);
  const stamp = capped.map(m => m >= CAMP.stampMin);
  const last = Math.min(today, CAMP.days - 1);
  let streak = 0;
  if (last >= 0) { let i = stamp[last] ? last : last - 1; while (i >= 0 && stamp[i]) { streak++; i--; } }
  let best = 0, run = 0;
  for (const s of stamp) { run = s ? run + 1 : 0; best = Math.max(best, run); }
  const stamps = stamp.filter(Boolean).length;
  const p = { mins: capped, total, marks: ex.marks || {}, refs: ex.refs || 0, words: ex.words || 0 };
  const missions = M.missionStates(p, today), bonus = M.bonusOf(missions, p.refs);
  const medals = [...M.missionMedals(missions, p), ...MEDALS.filter(m => m.kind === 'hour' ? total >= m.need * 60
    : m.kind === 'streak' ? best >= m.need : m.kind === 'stamps' ? stamps >= m.need : m.kind === 'ref' ? p.refs >= m.need : false).map(m => m.id)];
  const study = Math.floor(total / CAMP.minPerCrown);
  return { mins: capped, total, study, bonus, crowns: study + bonus, stamp, streak, best, stamps, medals, missions, refs: p.refs, words: p.words };
}

/* ---------- 東西の境目 ---------- */
export function autoSplit(counts) {   // counts[i] = その県の人数。前から k 県を東にした時、人数の差がいちばん小さい k
  const all = counts.reduce((a, b) => a + b, 0);
  let best = 22, bd = Infinity, acc = 0;
  for (let k = 1; k < PREFS.length; k++) {
    acc += counts[k - 1];
    if (k < 8 || k > 40) continue;   // 北と南の端で切らない
    const d = Math.abs(all - 2 * acc);
    if (d < bd || (d === bd && Math.abs(k - 22) < Math.abs(best - 22))) { bd = d; best = k; }
  }
  return best;
}

/* ---------- みんなの記録 ----------
   合宿2,000人・同時に開く人500人でも止まらない作り（2026/12/22。supabase/migrations/0077_camp_board.sql）：
   - 要る物は camp_source が1回・同じ時点でまとめて返す（1000行で切れない・途中で失敗したら、欠けた順位を出さずに前の結果のまま）
   - 計算した結果はデータベースに1つ。60秒たったら、印を取れた1台だけが作り直す。ほかの台は、待たずに前の結果を返す
   - 1人が見るのは、みんなで同じ物（上位・都道府県・東西）と自分の行だけ。自分のミッション・英単語・申込は、いつもその場の値 */
const FRESH = 60;   // 秒
const dayAt = day => Math.round((Date.parse(day + 'T00:00:00+09:00') - startMs()) / 86400e3);

/** 計算だけ（データベースに触らない）。src = camp_source の形 → { shared, people: [{ id, k, body }], full（確かめ用：全員の細かい値） } */
export function compute(src, now = Date.now()) {
  const today = dayIndex(now), refs = new Map();
  for (const m of src.members) if (m.ref) refs.set(m.ref, (refs.get(m.ref) || 0) + 1);
  const people = src.members.map(m => {
    const mins = new Array(CAMP.days).fill(0);
    for (const [day, min] of Object.entries((src.days || {})[m.id] || {})) { const i = dayAt(day); if (i >= 0 && i < CAMP.days) mins[i] += min; }
    const marks = {};
    for (const [id, x] of Object.entries((src.marks || {})[m.id] || {})) marks[id] = { status: x.status, value: { hours: x.hours } };
    return { id: m.id, k: keyOf(m.id), pen: m.pen, lv: m.lv, pref: m.pref, ...personStats(mins, today, { marks, refs: refs.get(m.id) || 0, words: (src.words || {})[m.id] || 0 }) };
  });
  // 個人の順位（王冠 → 時間 → 申し込んだ順）。同じ王冠は同じ順位
  const ranked = people.slice().sort((a, b) => b.crowns - a.crowns || b.total - a.total);
  ranked.forEach((p, i) => { p.rank = i && ranked[i - 1].crowns === p.crowns ? ranked[i - 1].rank : i + 1; });
  // 都道府県
  const of = new Map(PREFS.map(p => [p, []]));
  for (const x of people) if (of.has(x.pref)) of.get(x.pref).push(x);
  const counts = PREFS.map(p => of.get(p).length);
  const all = PREFS.flatMap(p => of.get(p)), mean = all.length ? all.reduce((a, x) => a + x.crowns, 0) / all.length : 0, H = CAMP.helper;   // mean … 全国の1人あたり（海外はのぞく）
  const prefs = PREFS.map(p => {
    const xs = of.get(p), sum = xs.reduce((a, x) => a + x.crowns, 0);
    return { p, n: xs.length, avg: xs.length ? Math.round((sum + H * mean) / (xs.length + H) * 10) / 10 : 0, on: xs.some(x => x.total >= CAMP.stampMin), r: null, medals: xs.reduce((a, x) => a + x.medals.length, 0) };
  });
  const rp = prefs.filter(x => x.n >= CAMP.prefMin && x.on).sort((a, b) => b.avg - a.avg);
  rp.forEach((x, i) => { x.r = i && rp[i - 1].avg === x.avg ? rp[i - 1].r : i + 1; });
  // 東西
  const cfg = src.cfg || {}, fixed = Number.isInteger(cfg.split) ? cfg.split : null, split = fixed || autoSplit(counts);
  const side = (a, z) => {
    const xs = PREFS.slice(a, z).flatMap(p => of.get(p)), c = xs.reduce((t, x) => t + x.crowns, 0), md = xs.reduce((t, x) => t + x.medals.length, 0);
    return { n: xs.length, crowns: c, avg: xs.length ? Math.round(c / xs.length * 10) / 10 : 0, medals: md, medalAvg: xs.length ? Math.round(md / xs.length * 100) / 100 : 0 };
  };
  const row = p => ({ k: p.k, r: p.rank, pen: p.pen, lv: p.lv, crowns: p.crowns, min: p.total });
  return {
    shared: { n: people.length, live: src.live || { all: 0, camp: 0 }, top: ranked.slice(0, 10).map(row), prefs,
      ew: { e: side(0, split), w: side(split, PREFS.length), split, fixed: fixed != null, eastLast: PREFS[split - 1], westFirst: PREFS[split] } },
    people: ranked.map((p, i) => ({ id: p.id, k: p.k, body: { mins: p.mins, refs: p.refs, rank: p.rank, near: i >= 10 ? ranked.slice(Math.max(10, i - 1), i + 2).map(row) : [] } })),
    full: ranked, counts,
  };
}
/** みんなの記録を作り直して、データベースに置く */
export async function rebuild(now = Date.now()) {
  const src = await rpc('camp_source', { p_from: CAMP.start, p_to: CAMP.end });
  if (!src || !Array.isArray(src.members)) throw new Error('camp_source');
  const b = compute(src, now);
  await rpc('camp_board_put', { p_shared: b.shared, p_people: b.people });
  return b;
}
/** 1人が見る分：{ shared, person }。memberId … 本人、k … ランキングで押した人。古くなっていて、印を取れた時だけ作り直す */
export async function read(memberId = null, k = null) {
  const get = () => rpc('camp_board_get', { p_member: memberId, p_k: k, p_secs: FRESH });
  let r = await get();
  if (r.claim) {
    try { await rebuild(); r = await get(); }
    catch (e) { console.error('camp board', e.message); }   // 作り直しに失敗：前の結果のまま（30秒後に、ほかの台がやり直す）
  }
  for (let i = 0; !r.shared && i < 8; i++) { await new Promise(ok => setTimeout(ok, 700)); r = await get(); if (r.claim) await rebuild().catch(e => console.error('camp board', e.message)); }   // いちばん初めの1回だけ：できるのを待つ
  if (!r.shared) throw new Error('camp board empty');
  return r;
}
/** 見本の生徒（camp_members.mihon）が見る分：本物の記録に、その場で自分だけを足して計算する。どこにも残さないので、ほかの人の画面・順位・人数には出ない（30秒ためる） */
const mihonCache = new Map();
export async function readMihon(cm, k = null) {
  let c = mihonCache.get(cm.member_id);
  if (!c || Date.now() - c.at > 30e3) {
    const [src, mine] = await Promise.all([rpc('camp_source', { p_from: CAMP.start, p_to: CAMP.end }), rpc('camp_juku_days', { p_from: CAMP.start, p_to: CAMP.end, p_member: cm.member_id })]);
    if (!src || !Array.isArray(src.members)) throw new Error('camp_source');
    const b = compute({ ...src, members: [...src.members, { id: cm.member_id, pen: cm.pen_name, lv: cm.level, pref: cm.pref, ref: null }], days: { ...src.days, ...mine } });
    c = { at: Date.now(), b }; mihonCache.set(cm.member_id, c);
  }
  // 自分のミッションの印・英単語は、いつもその場の値
  const p = c.b.people.find(x => (k ? x.k === k : x.id === cm.member_id)); if (!p) return { shared: c.b.shared, person: null };
  return { shared: c.b.shared, person: { ...(await rpc('camp_person_row', { p_member: p.id })), ...p.body, k: p.k } };
}
/** その人の細かい値（いまの日にち・本人の印で計算） */
export function personOf(x, now = Date.now()) {
  if (!x) return null;
  return { code: x.code, pen: x.pen, lv: x.lv, pref: x.pref, k: x.k, rank: x.rank || null, near: x.near || [],
    ...personStats(x.mins || new Array(CAMP.days).fill(0), dayIndex(now), { marks: x.marks, refs: x.refs || 0, words: Number(x.words) || 0 }) };
}

/** 画面に返す形（その人の分＋上位＋都道府県＋東西） */
export function view(b, memberId, extra = {}, now = Date.now()) {
  const s = b.shared, me = personOf(b.person, now), mine = memberId ? keyOf(memberId) : '', mark = p => p.k === mine ? { ...p, me: true } : p;
  return {
    today: dayIndex(now), days: CAMP.days, start: CAMP.start, end: CAMP.end, n: s.n, live: s.live,
    rules: { capMin: CAMP.capMin, minPerCrown: CAMP.minPerCrown, stampMin: CAMP.stampMin, prefMin: CAMP.prefMin, helper: CAMP.helper },
    me: me ? { code: me.code, pen: me.pen, lv: me.lv, pref: me.pref, mins: me.mins, total: me.total, crowns: me.crowns, stamp: me.stamp,
      streak: me.streak, best: me.best, stamps: me.stamps, medals: me.medals, rank: me.rank || s.n,
      study: me.study, bonus: me.bonus, missions: me.missions, refs: me.refs, ...extra } : null,
    top: s.top.map(mark), near: me ? me.near.map(mark) : [],
    prefs: s.prefs, ew: s.ew,
    medals: MEDALS,
    mission: { bonus: M.BONUS, refMax: M.REF_MAX, words: M.WORDS },
  };
}

/** ランキングの人の見分け（台帳の番号から作る短い印。W番号や台帳の番号は画面に出さない） */
export const keyOf = id => createHash('sha256').update('camp-person:' + id).digest('hex').slice(0, 12);

/** ランキングの人を押した時の詳細（だれでも見てよい物だけ：ペンネーム・学年・順位・王冠の内訳・日ごとの時間・連続・英単語・メダル）。
    都道府県・紹介した人数・W番号は出さない（塾長 2026/12/21） */
export function personView(b, k, now = Date.now()) {
  const p = personOf(b.person, now);
  if (!p) return null;
  return { k, pen: p.pen, lv: p.lv, r: p.total || p.crowns ? p.rank : null, n: b.shared.n, crowns: p.crowns, study: p.study, bonus: p.bonus,
    min: p.total, mins: p.mins, today: dayIndex(now), start: CAMP.start, stamps: p.stamps, streak: p.streak, best: p.best, words: p.words || 0, medals: p.medals.filter(m => !/^r\d/.test(m)) };   // 仲間5人・10人のメダルは、何人誘ったか分かるので出さない
}

/* ---------- 申込 ---------- */
const KANA = /^[\u3041-\u309f\u30a0-\u30ffー・\s　]+$/;
export function applyPatch(b) {
  const p = {
    pen_name: clean(b.pen, 12), level: Number(b.level), pref: clean(b.pref, 4),
    family_name: clean(b.family, 20), given_name: clean(b.given, 20),
    family_kana: clean(b.familyKana, 30), given_kana: clean(b.givenKana, 30),
  };
  const bad = [];
  if (!p.pen_name) bad.push('pen');
  if (!LEVELS.includes(p.level)) bad.push('level');
  if (!PREFS.includes(p.pref) && p.pref !== ABROAD) bad.push('pref');
  if (!p.family_name) bad.push('family');
  if (!p.given_name) bad.push('given');
  if (!p.family_kana || !KANA.test(p.family_kana)) bad.push('familyKana');
  if (!p.given_kana || !KANA.test(p.given_kana)) bad.push('givenKana');
  if (bad.length) { const e = new Error('bad_input'); e.code = 'bad_input'; e.fields = bad; throw e; }
  return p;
}

export async function memberOf(id) {
  const q = 'camp_members?select=member_id,code,pen_name,level,pref,given_name';
  const r = await db(q + ',invite,juku,mihon,room_key&member_id=eq.' + encodeURIComponent(id)).catch(() => db(q + '&member_id=eq.' + encodeURIComponent(id)));   // invite は 0057
  return r && r[0];
}

/** 自分専用の自習室リンク（ずっと変わらない。開くと room.mjs が、その時の専用 Zoom へ）。本人にだけ返す */
export const goUrl = cm => (cm && cm.room_key ? 'https://thinking-online.com/room/' + cm.room_key : undefined);

// 紹介で申し込んだ人数（だめでも画面は出す）
export async function refsOf(id) { return ((await db('camp_members?select=code&ref_by=eq.' + encodeURIComponent(id)).catch(() => [])) || []).length; }

const newCode = () => 'W' + String(10000 + Math.floor(Math.random() * 90000));
export async function apply(member, body, extra = {}) {   // extra … 塾生の印（juku・mihon。netlify/lib/juku.mjs だけが渡す。画面から来た body では付かない）
  const have = await memberOf(member.id);
  if (have) return have;
  const p = applyPatch(body);
  const ref = body.ref ? await M.inviter(body.ref) : null;   // 友だち紹介のコード（あれば）
  if (ref && ref !== member.id) p.ref_by = ref;
  for (let i = 0; i < 8; i++) {
    try {
      const rows = await db('camp_members?select=member_id,code,pen_name,level,pref,given_name,invite,juku,mihon', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ member_id: member.id, code: newCode(), invite: M.newInvite(), line_name: clean(member.line_name, 100), ...p, ...extra }),
      });
      return rows[0];
    } catch (e) {
      if (/camp_members_pkey/.test(e.message)) return memberOf(member.id);   // 2回押した
      if (!/camp_members_(code|invite)_key/.test(e.message)) throw e;        // 番号・紹介コードがたまたま重なった時だけ、もう一度
    }
  }
  throw new Error('code');
}

/* ---------- 自習室の専用リンク ---------- */
let roomCache = null;
export const activeRooms = async () => {   // 会議はめったに変わらないので、1分ためる
  if (!roomCache || Date.now() - roomCache.at > 60e3) roomCache = { at: Date.now(), v: await db('zoom_rooms?select=meeting_id,first_day,last_day&active=is.true&last_day=gte.' + jstDay() + '&order=first_day') };
  return roomCache.v;
};

/* 塾生の席を残す（塾長の自習室は塾生と同じ Zoom）：いま入っている人が「契約の人数 − 残す席」になったら、合宿・本入部の人には新しく入るボタンを出さない。
   契約の人数は settings の camp.zoom（見回りが10分ごとに読み直す capacity。now は、いま開いている会議で使える人数）、残す席は camp.reserve（無ければ50）。人数が読めない時は止めない。塾生のリンク・入り方には触らない */
/** いま開いている会議で使える人数：人数を増やす前から開いている会議には、増えた分が効かないことがあるので、開き直されるまで前の人数で数える（塾生が入れなくなるのを防ぐ） */
export function roomCap(zoom, open) {
  const at = open && open[0] && Date.parse(open[0].started_at);
  return zoom.was && zoom.since && at && at < Date.parse(zoom.since) ? Math.min(zoom.was, zoom.capacity) : zoom.capacity || null;
}
let cfgCache = null;
export async function seats(live) {
  if (!cfgCache || Date.now() - cfgCache.at > 60e3) cfgCache = { at: Date.now(), v: (await setting('camp', {}).catch(() => null)) || {} };
  const z = cfgCache.v.zoom || {}, cap = z.now || z.capacity, keep = Number.isInteger(cfgCache.v.reserve) ? cfgCache.v.reserve : 50;
  return { full: !!cap && live != null && live >= cap - keep };
}

/** その人のリンク（無ければ、使える会議に登録して作る）。返すのは今使うリンク（いちばん古い会議）か null。
    who = { id, code, given }、table = camp_links（合宿の人）・honbu_links（合宿に申し込まずに本入部した人。honbu-room.mjs）。
    止めたリンク（revoked_at）は使わず、新しい登録で出し直す（止めた時刻をメールに入れて、別の登録にする） */
export async function linkFor(who, table = 'camp_links') {
  const rooms = await activeRooms();
  const links = await db(table + '?select=meeting_id,join_url,revoked_at&member_id=eq.' + who.id);
  const row = new Map(links.map(l => [Number(l.meeting_id), l])), have = new Map(links.filter(l => !l.revoked_at).map(l => [Number(l.meeting_id), l.join_url]));
  for (const r of rooms) {
    if (have.has(Number(r.meeting_id))) continue;
    try {
      const old = row.get(Number(r.meeting_id));
      const z = await Z.registerCamper(r.meeting_id, { code: who.code, pen: who.pen, again: old ? Date.parse(old.revoked_at) : 0, quick: true });   // 混んでいる時は待たない：申込は通し、リンクは見回りと次の読みこみで取り直す
      await db(table + '?on_conflict=member_id,meeting_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ member_id: who.id, meeting_id: r.meeting_id, registrant_id: z.registrantId, join_url: z.joinUrl, revoked_at: null, zname: z.name, reg_email: null, old_regs: [] }) });
      have.set(Number(r.meeting_id), z.joinUrl);
    } catch (e) { console.error('camp link', who.code, e.message); }
  }
  const first = rooms.find(r => have.has(Number(r.meeting_id)));
  return first ? have.get(Number(first.meeting_id)) : null;
}
export const ensureLink = cm => linkFor({ id: cm.member_id, code: cm.code, pen: cm.pen_name });
/** 冬休み（1/6 まで）は合宿の人に開放、1/7 からは本入部した人だけ（塾長 2026/12/22） */
export const roomFree = (now = Date.now()) => now < Date.parse(CAMP.end);

/** 見回り（5分ごと）：リンクの無い人を登録する（残りがあれば次の回でつづき）。12/24 0時を過ぎたら東西の境目を決める。Zoom の契約の人数は10分ごとに読み直す */
export async function patrol({ budgetMs = 20000 } = {}) {
  const deadline = Date.now() + budgetMs, log = { added: 0, failed: 0 };
  const cfg = await setting('camp', {});
  let zoom = cfg.zoom || {};
  if (!zoom.capacity || Date.now() - Date.parse(zoom.at || 0) > 600e3) {
    const cap = await Z.meetingCapacity();
    if (cap.capacity) zoom = { ...cap, at: new Date().toISOString(), ...(zoom.capacity && cap.capacity > zoom.capacity ? { was: zoom.capacity, since: new Date().toISOString() } : { was: zoom.was, since: zoom.since }) };   // 読めなかった時は、前の値のまま。増えた時は、前の人数と、増えたのを見た時刻を残す
  }
  const now = roomCap(zoom, await db('room_meetings?select=started_at&ended_at=is.null&order=started_at.desc&limit=1'));
  if (now !== zoom.now || zoom.at !== (cfg.zoom || {}).at) { await rpc('camp_setting', { p_patch: { zoom: { ...zoom, now } } }); log.zoom = now; }
  if (!Number.isInteger(cfg.split) && Date.now() >= Date.parse('2026-12-24T00:00:00+09:00')) {
    log.split = autoSplit((await rebuild()).counts);
    await rpc('camp_setting', { p_patch: { split: log.split } });
  }
  const todo = await rpc('camp_unlinked_pen', { p_limit: 400 });
  log.left = todo.length;
  const work = async () => {
    for (let m; Date.now() < deadline && (m = todo.shift());) {
      try {
        const z = await Z.registerCamper(m.meeting_id, { code: m.code, pen: m.pen_name });
        await db('camp_links?on_conflict=member_id,meeting_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ member_id: m.member_id, meeting_id: m.meeting_id, registrant_id: z.registrantId, join_url: z.joinUrl, zname: z.name }) });
        log.added++;
      } catch (e) { log.failed++; console.error('camp patrol', m.code, e.message); }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  log.left -= log.added;
  return log;
}
