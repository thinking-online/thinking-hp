/**
 * 冬休み合宿のミッション（次々に届く）とメダル — netlify/lib/camp.mjs から使う
 *
 * 決めたことは docs/SYSTEM_MAP.md の 5.（2026/12/21 ミッションとメダル）。表は supabase/migrations/0057_camp_mission.sql。
 *
 * - ミッションは day（合宿の何日目。-1 は申し込んだ日から）に届き、届いた後はずっと挑戦できる（until がある物だけ締め切り）。
 * - クリアするとメダル1つ＋王冠 BONUS 個。友だち紹介だけは、申し込んだ友だち1人ごとに BONUS 個（上限なし。塾長 2026/12/21）。紹介した人数はランキングに出さない。
 *   王冠はランキング（個人・都道府県・東西）にそのまま入る。届く前のミッションは数えない。
 * - 数え方の種類：auto（自習の記録から自動）・self（自分で報告）・link（ほかの記録とつなぐ：紹介・英単語帳）
 * - 自分で報告する Instagram は「check（確かめ待ち）」で入り、すぐクリアとして数える。塾長が確かめて違ったら ng（取り消し）。
 * - 英単語帳は、英単語帳のチャットが作った word_books の mastered（覚えた語の数）を全部の本で足して数える（WORDS 語でクリア）。
 * - 画面の言葉（題・説明）は app/ippan/camp-mission.js の MS。id をそろえる。
 */
import { db, dbAll } from './db.mjs';

export const BONUS = 10;     // ミッション1つで王冠10個（自習1時間ぶん）
export const REF_MAX = Infinity;   // 紹介の王冠の上限（2026/12/21 塾長：上限なし）
export const WORDS = 50;     // 英単語：覚えた語の数
export const MISSIONS = [
  { id: 'first', day: -1, kind: 'auto' },              // 自習室で30分（数えるのは 12/23 から）
  { id: 'decl', day: -1, kind: 'self' },               // 15日間の目標時間を宣言する
  { id: 'invite', day: -1, kind: 'link' },             // 友だちを誘う（紹介コードで1人申し込む）
  { id: 'words', day: 1, kind: 'link' },               // 英単語帳で50語を「覚えた」にする
  { id: 'h3', day: 2, kind: 'auto' },                  // 1日で3時間
  { id: 'insta', day: 3, kind: 'self' },               // メダルの画像をストーリーに（@king_of_juken をメンション）
  { id: 'week', day: 4, kind: 'auto', until: 6 },      // 1週目（12/23〜12/29）で15時間
  { id: 'task', day: 5, kind: 'self' },                // 年内にやり切る課題を決めて、やり切る
  { id: 'nye', day: 8, kind: 'auto', until: 9 },       // 12/31 と 1/1 に30分ずつ
  { id: 'half', day: 10, kind: 'auto' },               // 宣言した時間の半分
  { id: 'last3', day: 12, kind: 'auto', until: 14 },   // 最後の3日間、毎日スタンプ
  { id: 'review', day: 13, kind: 'self' },             // 合宿の感想を書く
];
const BY = Object.fromEntries(MISSIONS.map(m => [m.id, m]));

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const sum = (a, i, j) => a.slice(i, j + 1).reduce((x, y) => x + (y || 0), 0);

/**
 * 1人分のミッションの状態。p = { mins（日ごとの分・上限つき）, total, marks: { id: { status, value } }, refs（紹介で申し込んだ人数） }
 * 返す state：lock（まだ届いていない）・open・wip（途中）・done・check（確かめ待ち・クリアと数える）・ng（取り消し）・miss（締め切りを過ぎた）
 */
export function missionStates(p, today) {
  const mk = p.marks || {}, goal = mk.decl && mk.decl.status === 'ok' ? Number(mk.decl.value && mk.decl.value.hours) || 0 : 0;
  return MISSIONS.map(m => {
    const r = { id: m.id, day: m.day, until: m.until, state: 'open' };
    if (today < m.day) { r.state = 'lock'; return r; }
    const mark = mk[m.id];
    let done = false;
    if (m.id === 'first') { r.cur = Math.min(p.total, 30); r.need = 30; done = p.total >= 30; }
    else if (m.id === 'h3') { r.cur = Math.min(Math.max(0, ...p.mins), 180); r.need = 180; done = r.cur >= 180; }
    else if (m.id === 'week') { r.cur = Math.min(sum(p.mins, 0, 6), 900); r.need = 900; done = r.cur >= 900; }
    else if (m.id === 'nye') { r.cur = (p.mins[8] >= 30 ? 1 : 0) + (p.mins[9] >= 30 ? 1 : 0); r.need = 2; done = r.cur >= 2; }
    else if (m.id === 'last3') { r.cur = [12, 13, 14].filter(i => p.mins[i] >= 30).length; r.need = 3; done = r.cur >= 3; }
    else if (m.id === 'half') { r.need = goal ? Math.ceil(goal * 30) : 0; r.cur = Math.min(p.total, r.need); done = !!goal && p.total >= r.need; if (!goal) r.noGoal = true; }
    else if (m.id === 'words') { r.cur = Math.min(p.words || 0, WORDS); r.need = WORDS; done = r.cur >= WORDS; }
    else if (m.id === 'invite') { r.cur = p.refs || 0; r.need = 1; done = r.cur >= 1; }
    else if (mark) {
      r.at = mark.updated_at;
      if (mark.status === 'ng') r.state = 'ng';
      else if (mark.status === 'wip') r.state = 'wip';
      else done = true;
      if (mark.status === 'check') r.state = 'check';
      r.value = publicValue(m.id, mark.value);
    }
    if (done && r.state !== 'check') r.state = 'done';
    if (r.state === 'open' && m.until != null && today > m.until) r.state = 'miss';
    return r;
  });
}

// 画面に返してよい中身だけ（本人の画面にだけ出る）
function publicValue(id, v) {
  v = v || {};
  if (id === 'decl') return { hours: v.hours };
  if (id === 'insta') return { ig: v.ig };
  if (id === 'task') return { plan: v.plan, note: v.note };
  if (id === 'review') return { text: v.text, ok: !!v.ok };
  return {};
}

/** ミッションでもらった王冠の数（クリアと確かめ待ち。紹介は人数ぶん） */
export function bonusOf(states, refs) {
  let b = 0;
  for (const s of states) {
    if (s.state !== 'done' && s.state !== 'check') continue;
    b += s.id === 'invite' ? BONUS * Math.min(refs || 0, REF_MAX) : BONUS;
  }
  return b;
}
/** ミッションのメダル（クリアと確かめ待ち）。宣言した時間を全部できたら goal も */
export function missionMedals(states, p) {
  const out = states.filter(s => s.state === 'done' || s.state === 'check').map(s => 'm_' + s.id);
  const d = p.marks && p.marks.decl;
  if (d && d.status === 'ok' && d.value && d.value.hours && p.total >= d.value.hours * 60) out.push('goal');
  return out;
}

/* ---------- 記録の読み書き ---------- */
/** みんなの記録（board でまとめて読む）。表がまだ無い時も止めない */
export async function allMarks() {
  const rows = await dbAll('camp_marks?select=member_id,mission,status,value,updated_at&order=member_id,mission').catch(e => { console.error('camp_marks', e.message); return []; });
  const by = new Map();
  for (const r of rows || []) { if (!by.has(r.member_id)) by.set(r.member_id, {}); by.get(r.member_id)[r.mission] = r; }
  return by;
}

/** 英単語帳で覚えた語の数（全部の本の合計）。表がまだ無い時も止めない */
export async function allWords() {
  const rows = await dbAll('word_books?select=member_id,mastered&order=member_id,book').catch(() => []);
  const by = new Map();
  for (const r of rows || []) by.set(r.member_id, (by.get(r.member_id) || 0) + (r.mastered || 0));
  return by;
}

/** ほかの画面からミッションの記録をつける（今は使っていない。あとで足すミッション用）。合宿に申し込んでいない人は何もしない */
export async function mark(memberId, mission, value = {}, status = 'ok') {
  if (!BY[mission]) throw new Error('bad_mission');
  const r = await db('camp_marks?on_conflict=member_id,mission', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ member_id: memberId, mission, status, value, updated_at: new Date().toISOString() }),
  }).catch(e => { if (/camp_marks_member_id_fkey/.test(e.message)) return null; throw e; });
  return r;
}

function bad(field) { const e = new Error('bad_input'); e.code = 'bad_input'; e.fields = [field]; return e; }

/**
 * 自分で報告する（受け口の op camp_mission）。届いたミッションだけ・取り消された物は出し直せない。
 *   decl   { hours }            宣言（10〜180時間。12/25 までは直せる）
 *   insta  { ig }               Instagram の名前（@ なし）→ check（確かめ待ち）
 *   task   { plan } → wip、{ done: true, note? } → ok
 *   review { text, ok }         感想（20〜400字）。ok は「ペンネームで紹介してよい」
 */
export async function submit(memberId, id, body, today, have) {
  const m = BY[id];
  if (!m || m.kind !== 'self') throw bad('mission');
  if (today < m.day) throw bad('locked');
  const prev = have && have[id];
  if (prev && prev.status === 'ng') throw bad('ng');
  let status = 'ok', value;
  if (id === 'decl') {
    const h = Math.round(Number(body.hours));
    if (!(h >= 10 && h <= 180)) throw bad('hours');
    if (prev && today > 2) throw bad('fixed');   // 12/26 からは直せない（半分のミッションのため）
    value = { hours: h };
  } else if (id === 'insta') {
    const ig = clean(body.ig, 40).replace(/^@/, '');
    if (!/^[A-Za-z0-9._]{1,30}$/.test(ig)) throw bad('ig');
    status = 'check'; value = { ig };
  } else if (id === 'task') {
    const pv = (prev && prev.value) || {};
    if (body.done) {
      if (!pv.plan) throw bad('plan');
      value = { plan: pv.plan, note: clean(body.note, 120) }; status = 'ok';
    } else {
      const plan = clean(body.plan, 60);
      if (!plan) throw bad('plan');
      if (prev && prev.status === 'ok') throw bad('done');
      value = { plan }; status = 'wip';
    }
  } else if (id === 'review') {
    const text = clean(String(body.text || '').replace(/\r?\n/g, ' '), 400);
    if (Array.from(text).length < 20) throw bad('text');
    value = { text, ok: !!body.ok };
  }
  await db('camp_marks?on_conflict=member_id,mission', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ member_id: memberId, mission: id, status, value, updated_at: new Date().toISOString() }),
  });
}

/* ---------- 確かめる人（塾長）：自己申告の確かめ ---------- */
/** 確かめ待ち・取り消した Instagram の報告（新しい順） */
export async function checks() {
  const rows = await db('camp_marks?select=member_id,mission,status,value,updated_at&mission=eq.insta&status=in.(check,ng,ok)&order=updated_at.desc&limit=300');
  if (!rows.length) return [];
  const ids = [...new Set(rows.map(r => r.member_id))];
  const ms = await db('camp_members?select=member_id,code,pen_name,level&member_id=in.(' + ids.join(',') + ')');
  const by = new Map(ms.map(m => [m.member_id, m]));
  return rows.map(r => { const m = by.get(r.member_id) || {}; return { code: m.code, pen: m.pen_name, lv: m.level, ig: r.value && r.value.ig, status: r.status, at: r.updated_at }; });
}
/** 確かめた結果：ok（確かめた）・ng（取り消す）・check（確かめ待ちに戻す） */
export async function judge(code, mission, status) {
  if (mission !== 'insta' || !['ok', 'ng', 'check'].includes(status) || !/^W\d{5}$/.test(String(code))) throw bad('judge');
  const ms = await db('camp_members?select=member_id&code=eq.' + code);
  if (!ms.length) throw bad('code');
  await db('camp_marks?member_id=eq.' + ms[0].member_id + '&mission=eq.' + mission, {
    method: 'PATCH', body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
  });
}

/* ---------- 友だち紹介のコード ---------- */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 見まちがえやすい I・O・0・1 を使わない
export const newInvite = () => Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const cleanInvite = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

/** 紹介コードの人（いなければ null） */
export async function inviter(code) {
  const c = cleanInvite(code);
  if (!/^[A-Z2-9]{6}$/.test(c)) return null;
  const r = await db('camp_members?select=member_id&invite=eq.' + c).catch(() => []);
  return r && r[0] ? r[0].member_id : null;
}

/** その人の紹介コード（無ければ作る。列がまだ無い時は null） */
export async function ensureInvite(cm) {
  if (cm.invite) return cm.invite;
  for (let i = 0; i < 6; i++) {
    const code = newInvite();
    try {
      const r = await db('camp_members?member_id=eq.' + cm.member_id + '&invite=is.null&select=invite', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ invite: code }),
      });
      if (r && r[0]) return r[0].invite;
      const again = await db('camp_members?select=invite&member_id=eq.' + cm.member_id);
      return again && again[0] && again[0].invite;
    } catch (e) {
      if (/invite/.test(e.message) && /unique|duplicate/.test(e.message)) continue;
      console.error('camp invite', e.message); return null;
    }
  }
  return null;
}
