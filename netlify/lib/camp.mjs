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
 * - 都道府県：1人あたりの王冠の平均。3人以上の県だけ順位。
 * - 東西：都道府県の番号の順（北海道→沖縄）で、申込の人数が半分ずつに近くなる所で分ける。
 *   12/24 0時（日本時間）に境目を決めて settings の camp.split に残す（それまでは今の人数で動く）。1人あたりの王冠の平均で競う。
 * - 1/7 からの鍵（本入部していない人）は画面の側。記録は消さない。
 */
import * as Z from './zoom.mjs';
import { db, dbAll, rpc, setting } from './db.mjs';
import * as M from './camp-mission.mjs';
import { createHash } from 'node:crypto';

export const CAMP = {
  start: '2026-12-23T00:00:00+09:00', end: '2027-01-07T00:00:00+09:00', days: 15,
  capMin: 720, minPerCrown: 6, stampMin: 30, prefMin: 3,
};
// 都道府県（番号の順：北海道 → 沖縄）。東西はこの順で前から k 県が東
export const PREFS = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川',
  '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山',
  '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];
export const ABROAD = '海外';   // 個人戦だけ（都道府県・東西には入らない）
export const LEVELS = [7, 8, 9, 10, 11, 12, 13];   // 中1〜高3・既卒
// メダルの一覧（画面の並び順）。ミッションのメダルは m_<ミッションの id>、宣言した時間を全部できたら goal
export const MEDALS = [
  ...M.MISSIONS.map(m => ({ id: 'm_' + m.id, kind: 'mission', day: m.day })),
  { id: 'goal', kind: 'goal' },
  { id: 'h15', kind: 'hour', need: 15 }, { id: 'h30', kind: 'hour', need: 30 }, { id: 'h50', kind: 'hour', need: 50 },
  { id: 'h100', kind: 'hour', need: 100 }, { id: 'h150', kind: 'hour', need: 150 }, { id: 'h200', kind: 'hour', need: 200 },
  { id: 's3', kind: 'streak', need: 3 }, { id: 's7', kind: 'streak', need: 7 }, { id: 's15', kind: 'stamps', need: 15 },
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
    : m.kind === 'streak' ? best >= m.need : m.kind === 'stamps' ? stamps >= m.need : false).map(m => m.id)];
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

/* ---------- みんなの記録（60秒ためておく） ---------- */
let boardCache = null;
export async function board({ fresh = false, now = Date.now() } = {}) {
  if (!fresh && boardCache && now - boardCache.at < 60e3) return boardCache;
  const [members, days, live, cfg, marks, words] = await Promise.all([
    dbAll('camp_members?select=member_id,code,pen_name,level,pref,created_at,ref_by&order=created_at,member_id'),
    rpc('camp_days_all', { p_from: CAMP.start, p_to: CAMP.end }),   // 行で受け取ると1000行で切れる（人数×日数）。{ member_id: { 日付: 分 } } の1つの値で受け取る（0076）
    rpc('camp_live').catch(() => ({ all: 0, camp: 0 })),
    setting('camp', {}),
    M.allMarks(),
    M.allWords(),
  ]);
  const today = dayIndex(now);
  const by = new Map(members.map(m => [m.member_id, new Array(CAMP.days).fill(0)]));
  for (const [id, ds] of Object.entries(days || {})) {
    const a = by.get(id); if (!a) continue;   // 合宿に申し込んでいない本入部の人の時間は、ランキングに入れない
    for (const [day, min] of Object.entries(ds)) { const i = Math.round((Date.parse(day + 'T00:00:00+09:00') - startMs()) / 86400e3); if (i >= 0 && i < CAMP.days) a[i] += min; }
  }
  const refs = new Map();
  for (const m of members) if (m.ref_by) refs.set(m.ref_by, (refs.get(m.ref_by) || 0) + 1);
  const people = members.map(m => ({ id: m.member_id, k: keyOf(m.member_id), code: m.code, pen: m.pen_name, lv: m.level, pref: m.pref,
    ...personStats(by.get(m.member_id), today, { marks: marks.get(m.member_id), refs: refs.get(m.member_id) || 0, words: words.get(m.member_id) || 0 }) }));
  // 個人の順位（王冠 → 時間 → 申し込んだ順）。同じ王冠は同じ順位
  const ranked = people.slice().sort((a, b) => b.crowns - a.crowns || b.total - a.total);
  ranked.forEach((p, i) => { p.rank = i && ranked[i - 1].crowns === p.crowns ? ranked[i - 1].rank : i + 1; });
  // 都道府県
  const counts = PREFS.map(p => people.filter(x => x.pref === p).length);
  const prefs = PREFS.map((p, i) => {
    const xs = people.filter(x => x.pref === p), sum = xs.reduce((a, x) => a + x.crowns, 0);
    return { p, i, n: xs.length, avg: xs.length ? Math.round(sum / xs.length * 10) / 10 : 0, medals: xs.reduce((a, x) => a + x.medals.length, 0) };
  });
  const rp = prefs.filter(x => x.n >= CAMP.prefMin).sort((a, b) => b.avg - a.avg);
  rp.forEach((x, i) => { x.rank = i && rp[i - 1].avg === x.avg ? rp[i - 1].rank : i + 1; });
  // 東西
  const fixed = Number.isInteger(cfg && cfg.split) ? cfg.split : null;
  const split = fixed || autoSplit(counts);
  const side = k => {
    const xs = people.filter(x => { const i = PREFS.indexOf(x.pref); return i >= 0 && (k === 'e' ? i < split : i >= split); });
    const c = xs.reduce((a, x) => a + x.crowns, 0), md = xs.reduce((a, x) => a + x.medals.length, 0);
    return { n: xs.length, crowns: c, avg: xs.length ? Math.round(c / xs.length * 10) / 10 : 0, medals: md, medalAvg: xs.length ? Math.round(md / xs.length * 100) / 100 : 0 };
  };
  boardCache = { at: now, today, people, ranked, prefs, ew: { e: side('e'), w: side('w'), split, fixed: fixed != null, eastLast: PREFS[split - 1], westFirst: PREFS[split] },
    live: live || { all: 0, camp: 0 }, n: people.length };
  return boardCache;
}
export const forgetBoard = () => { boardCache = null; };

/** 画面に返す形（その人の分＋上位＋都道府県＋東西） */
export function view(b, memberId, extra = {}) {
  const me = b.people.find(p => p.id === memberId);
  const row = p => ({ k: p.k, r: p.rank, pen: p.pen, lv: p.lv, crowns: p.crowns, min: p.total, me: p.id === memberId || undefined });
  const top = b.ranked.slice(0, 10).map(row);
  let near = [];
  if (me && me.rank > 10) { const i = b.ranked.indexOf(me); near = b.ranked.slice(Math.max(10, i - 1), i + 2).map(row); }
  return {
    today: b.today, days: CAMP.days, start: CAMP.start, end: CAMP.end, n: b.n, live: b.live,
    rules: { capMin: CAMP.capMin, minPerCrown: CAMP.minPerCrown, stampMin: CAMP.stampMin, prefMin: CAMP.prefMin },
    me: me ? { code: me.code, pen: me.pen, lv: me.lv, pref: me.pref, mins: me.mins, total: me.total, crowns: me.crowns, stamp: me.stamp,
      streak: me.streak, best: me.best, stamps: me.stamps, medals: me.medals, rank: me.rank,
      study: me.study, bonus: me.bonus, missions: me.missions, refs: me.refs, ...extra } : null,
    top, near,
    prefs: b.prefs.map(x => ({ p: x.p, n: x.n, avg: x.avg, r: x.rank || null, medals: x.medals })),
    ew: b.ew,
    medals: MEDALS,
    mission: { bonus: M.BONUS, refMax: null, words: M.WORDS },   // refMax：null は上限なし
  };
}

/** ランキングの人の見分け（台帳の番号から作る短い印。W番号や台帳の番号は画面に出さない） */
export const keyOf = id => createHash('sha256').update('camp-person:' + id).digest('hex').slice(0, 12);

/** ランキングの人を押した時の詳細（だれでも見てよい物だけ：ペンネーム・学年・順位・王冠の内訳・日ごとの時間・連続・英単語・メダル）。
    都道府県・紹介した人数・W番号は出さない（塾長 2026/12/21） */
export function personView(b, k) {
  const p = b.people.find(x => x.k === k);
  if (!p) return null;
  return { k: p.k, pen: p.pen, lv: p.lv, r: p.total || p.crowns ? p.rank : null, n: b.n, crowns: p.crowns, study: p.study, bonus: p.bonus,
    min: p.total, mins: p.mins, today: b.today, start: CAMP.start, stamps: p.stamps, streak: p.streak, best: p.best, words: p.words || 0, medals: p.medals };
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
  const r = await db(q + ',invite&member_id=eq.' + encodeURIComponent(id)).catch(() => db(q + '&member_id=eq.' + encodeURIComponent(id)));   // invite は 0057
  return r && r[0];
}

const newCode = () => 'W' + String(10000 + Math.floor(Math.random() * 90000));
export async function apply(member, body) {
  const have = await memberOf(member.id);
  if (have) return have;
  const p = applyPatch(body);
  const ref = body.ref ? await M.inviter(body.ref) : null;   // 友だち紹介のコード（あれば）
  if (ref && ref !== member.id) p.ref_by = ref;
  for (let i = 0; i < 8; i++) {
    try {
      const rows = await db('camp_members?select=member_id,code,pen_name,level,pref,given_name,invite', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ member_id: member.id, code: newCode(), invite: M.newInvite(), line_name: clean(member.line_name, 100), ...p }),
      });
      forgetBoard();
      return rows[0];
    } catch (e) {
      if (/camp_members_pkey/.test(e.message)) return memberOf(member.id);   // 2回押した
      if (!/camp_members_(code|invite)_key/.test(e.message)) throw e;        // 番号・紹介コードがたまたま重なった時だけ、もう一度
    }
  }
  throw new Error('code');
}

/* ---------- 自習室の専用リンク ---------- */
const activeRooms = () => db('zoom_rooms?select=meeting_id,first_day,last_day&active=is.true&last_day=gte.' + jstDay() + '&order=first_day');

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
      const z = await Z.registerCamper(r.meeting_id, { code: who.code, given: who.given, again: old ? Date.parse(old.revoked_at) : 0 });
      await db(table + '?on_conflict=member_id,meeting_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ member_id: who.id, meeting_id: r.meeting_id, registrant_id: z.registrantId, join_url: z.joinUrl, revoked_at: null }) });
      have.set(Number(r.meeting_id), z.joinUrl);
    } catch (e) { console.error('camp link', who.code, e.message); }
  }
  const first = rooms.find(r => have.has(Number(r.meeting_id)));
  return first ? have.get(Number(first.meeting_id)) : null;
}
export const ensureLink = cm => linkFor({ id: cm.member_id, code: cm.code, given: cm.given_name });
/** 冬休み（1/6 まで）は合宿の人に開放、1/7 からは本入部した人だけ（塾長 2026/12/22） */
export const roomFree = (now = Date.now()) => now < Date.parse(CAMP.end);

/** 1時間ごと：まだリンクの無い人・新しい会議を、まとめて登録する。12/24 0時を過ぎたら東西の境目を決める */
export async function hourly({ budgetMs = 20000 } = {}) {
  const deadline = Date.now() + budgetMs, log = { added: 0, failed: 0 };
  const rooms = await activeRooms();
  const members = await dbAll('camp_members?select=member_id,code,given_name&order=created_at,member_id');
  for (const r of rooms) {
    const links = await dbAll('camp_links?select=member_id&order=member_id&meeting_id=eq.' + r.meeting_id);
    const have = new Set(links.map(l => l.member_id));
    for (const m of members) {
      if (have.has(m.member_id)) continue;
      if (Date.now() > deadline) { log.unfinished = true; break; }
      try {
        const z = await Z.registerCamper(r.meeting_id, { code: m.code, given: m.given_name });
        await db('camp_links', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ member_id: m.member_id, meeting_id: r.meeting_id, registrant_id: z.registrantId, join_url: z.joinUrl }) });
        log.added++;
      } catch (e) { log.failed++; console.error('camp hourly', m.code, e.message); }
    }
  }
  const cfg = await setting('camp', {});
  if (!Number.isInteger(cfg.split) && Date.now() >= Date.parse('2026-12-24T00:00:00+09:00')) {
    const b = await board({ fresh: true });
    const counts = PREFS.map(p => b.people.filter(x => x.pref === p).length);
    const split = autoSplit(counts);
    await db('settings?key=eq.camp', { method: 'PATCH', body: JSON.stringify({ value: { ...cfg, split } }) });
    log.split = split;
  }
  if (!cfg.zoom || Date.now() - Date.parse(cfg.zoom.at || 0) > 86400e3) {   // Zoom の契約の人数（1日1回）
    const cap = await Z.meetingCapacity();
    const now = await setting('camp', {});
    await db('settings?key=eq.camp', { method: 'PATCH', body: JSON.stringify({ value: { ...now, zoom: { ...cap, at: new Date().toISOString() } } }) });
    log.zoom = cap;
  }
  return log;
}
