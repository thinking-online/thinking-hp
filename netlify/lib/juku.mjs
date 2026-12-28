/**
 * 塾生が、塾生ポータル（/app/）から冬休み合宿・講座へ入る所（2026/12/23 塾長）— 家勉部の受け口 ippan.mjs から使う
 *
 * LINE の番号は塾生と家勉部でちがうので、ログインはしない。ポータルの通行証（verifySession。読むだけ）を確かめて、家勉部の台帳にその塾生の行を作り、家勉部の通行証を渡す。
 *   ★ 塾生のログイン（auth-line・session.mjs）と people・students は、読むだけで書きかえない。
 * - 台帳の行：person_id で結ぶ。LINE でつないだ行が無い塾生は ou_line_id = 'juku:<people.id>'（LINE の番号は U で始まるので重ならない）。
 * - 出してよい人：features の fuyu（合宿）・jkouza（講座）。beta は見本の生徒（students.beta）だけ。
 * - 先生が入れるのは、見本の生徒の画面からだけ（ほかの生徒では断る＝本人の記録を作らない）。
 * - 見本の生徒は camp_members.mihon。本物のランキング・人数には数えない（0079）。
 */
import { AuthError, verifySession } from './session.mjs';
import { db, setting } from './db.mjs';
import * as Camp from './camp.mjs';
import { COURSES } from './kouza.mjs';
import { stopCampers, camperEmail } from './zoom.mjs';

const GRADE = { 中1: 7, 中2: 8, 中3: 9, 高1: 10, 高2: 11, 高3: 12, 既卒: 13 };
export const levelOf = grade => GRADE[grade] || null;
const roleOf = lv => (!lv ? '' : lv <= 9 ? '中学生' : lv <= 12 ? '高校生' : '既卒生');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const jstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

/** 在籍の塾生（退塾した人・自習室だけの期限が過ぎた人は null）。full … 自習室だけの人ではない（講座は full の人だけ） */
export async function student(pid) {
  const r = await db('students?select=person_id,grade,pen_name,status,beta,membership,room_until,pref,people!students_person_id_fkey(name,name_kana)&person_id=eq.' + encodeURIComponent(pid));
  const s = r && r[0];
  if (!s || s.status !== 'enrolled' || (s.room_until && s.room_until < jstDay())) return null;
  const p = Array.isArray(s.people) ? s.people[0] : s.people || {};
  return { pid: s.person_id, level: levelOf(s.grade), pen: String(s.pen_name || '').trim().slice(0, 12), beta: !!s.beta, full: !s.membership || s.membership === 'full', pref: Camp.PREFS.includes(s.pref) || s.pref === Camp.ABROAD ? s.pref : '', name: p.name || '', kana: p.name_kana || '' };
}
/** ポータルの通行証 → その塾生。as … 先生が開いている生徒（見本の生徒だけ） */
export async function whose(header, as) {
  const p = verifySession(header);
  if (p.role !== 'student' && !(p.role === 'staff' && !p.ro && UUID.test(String(as || '')))) throw new AuthError('no_role');
  const s = await student(p.role === 'student' ? p.pid : as);
  if (!s || (p.role === 'staff' && !s.beta)) throw new AuthError('no_role');
  return s;
}

let ftCache = null;
async function stages() {
  if (!ftCache || Date.now() - ftCache.at > 30e3) ftCache = { at: Date.now(), v: Object.fromEntries((await db('features?select=key,stage&key=in.(fuyu,jkouza)') || []).map(f => [f.key, f.stage])) };
  return ftCache.v;
}
export async function can(s, key) { const v = (await stages())[key]; return v === 'all' || (v === 'beta' && s.beta); }

/** その学年に合う講座（塾長 2026/12/23：学年に合う物だけ）：中学生はその学年の1つ、高校生・既卒・学年の決まっていない人は高校の講座の全部 */
export function forLevel(lv) {
  const all = Object.keys(COURSES).filter(k => COURSES[k].room && !COURSES[k].hidden);
  return lv && lv <= 9 ? all.filter(k => k === 'chu' + (lv - 6)) : all.filter(k => !/^chu\d$/.test(k));
}
/** 塾生に無料で開いている講座 { 講座: true }。在籍している間（退塾すると student() が null になり閉じる）。受付・支払い（kouza_pay）とは関係しない */
export async function courses(s) {
  if (!s.full || !(await can(s, 'jkouza'))) return {};
  return { ...Object.fromEntries(forLevel(s.level).map(k => [k, true])), ...(await gakubu(s)) };
}
/** 大学・学部別講座（英語）：今の塾生には追加のお金なしで、今すぐ見せる（塾長 2026/12/28「塾生には学部別講座は見れるようにしてしまっていいよ」）。1/4 も、申込の受付のスイッチも関係しない
    出すのは「全部の巻の部屋がそろい、全部の部屋に開く印（settings の kouza_room.open ＝ 点検ずみの印）がある」学部だけ。作りかけは出さない・そろうと自動で出る。中学生には出さない
    値 … 'juku'（塾生として開いている印。画面は、値段も「準備中」も出さない）。志望校の大学が合うと 'juku1'、学部まで合うと 'juku2'（一覧の並び順）。読めない時は出さないだけで、ログインは止めない */
export async function gakubu(s) {
  if (s.level && s.level <= 9) return {};
  try {
    const on = ((await setting('kouza_room', {})) || {}).open || {}, L = globalThis.DAIGAKU.sets.filter(x => x.kaisetsu.length && x.rooms.every(r => on[r.id]) && x.vols.every((v, i) => x.rooms.some(r => r.vols.includes(i))));
    if (!L.length) return {};
    const T = ((await db('targets?select=university,faculty&student_id=eq.' + s.pid).catch(() => [])) || []).map(t => (String(t.university || '') + String(t.faculty || '')).replace(/[\s　]/g, '').replace(/慶応/g, '慶應')), o = {};
    for (const x of L) {
      const [u, ...f] = x.name.split(' '), uni = { 青学: '青山' }[u] || u, hit = Math.max(0, ...T.map(t => (!t.includes(uni) ? 0 : t.includes(f.join('')) ? 2 : 1)));
      for (const k of [x.id, ...x.rooms.map(r => r.id)]) o[k] = 'juku' + (hit || '');
    }
    return o;
  } catch (e) { console.error('juku gakubu', e.message); return {}; }
}

const rowOf = async (pid, cols) => ((await db('ippan_members?select=' + cols + '&person_id=eq.' + pid)) || [])[0] || null;
export const find = rowOf;
/** 台帳の行（無ければ作る。2回押しても1行） */
export async function ensure(s, cols) {
  const have = await rowOf(s.pid, cols);
  if (have) return have;
  const now = new Date();
  const r = await db('ippan_members?on_conflict=ou_line_id&select=' + cols, {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ ou_line_id: 'juku:' + s.pid, person_id: s.pid, nickname: s.pen, role: roleOf(s.level), level: s.level,
      level_year: s.level ? Camp.schoolYearOf(now) : null, onboarded_at: now.toISOString(), notify: false }),
  });
  return r[0];
}

/** 同じ名前で、もう自分の LINE で合宿に申し込んでいる人（1人が2人に数えられるのを防ぐ） */
async function sameName(s) {
  const nm = v => String(v || '').replace(/[\s　]/g, ''), [f, ...g] = String(s.name).trim().split(/[\s　]+/);
  if (!f) return [];
  const rows = await db('camp_members?select=member_id,code,family_name,given_name,given_kana,pen_name,level,pref&juku=is.false&family_name=like.' + encodeURIComponent(f.slice(0, 1)) + '*');
  // 塾の記録の下の名前がひらがなだけの人は、申込のふりがなでも合わせる（申込は漢字で書くため。2026/12/25）
  return (rows || []).filter(r => nm(r.family_name + r.given_name) === nm([f, ...g].join('')) || (g.length && /^[ぁ-ん]+$/.test(nm(g.join(''))) && nm(r.family_name) === nm(f) && nm(r.given_kana) === nm(g.join(''))));
}

/** 自分の LINE で申し込んだ合宿の行を、塾生の行としてまとめる（塾長 2026/12/23：塾生の方を正として）。王冠・ミッション・計画・英単語は、そのまま引きつぐ。
    本人と決めるのは、名前とペンネームの両方が同じ人が、ちょうど1人の時だけ。まとめたら true。塾生の行がもうある時は何もしない（join が止めて、先生が見る） */
export async function claim(s) {
  if (s.beta || !s.pen || await rowOf(s.pid, 'id')) return false;
  const hit = (await sameName(s)).filter(r => String(r.pen_name).trim() === s.pen);
  if (hit.length !== 1) return false;
  const r = await db('ippan_members?id=eq.' + hit[0].member_id + '&person_id=is.null', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ person_id: s.pid }) });
  if (!r || !r.length) return false;
  await own(s, hit[0]);
  return true;
}
/** まとめた行の学年・ペンネーム・都道府県を塾の記録に合わせ、塾生の印を付ける（途中で切れても、次に開いた時にもう一度） */
export async function own(s, cm) {
  await db('camp_members?member_id=eq.' + cm.member_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ juku: true, pen_name: s.pen || cm.pen_name, level: s.level || cm.level, pref: s.pref || cm.pref }) });
  await linkOld(s.pid, cm.code).catch(e => console.error('juku link old', e.message));
}
/** まとめる前に W番号のリンクで入った時間を、塾生の記録（ポータルの自習室・先生の画面）にもつなぐ。合宿の数え方（camp_juku_days）は、つなぐ前も後も同じ */
export async function linkOld(pid, code) {
  if (!UUID.test(String(pid || '')) || !/^W\d{5}$/.test(String(code || ''))) return 0;
  const r = await db('room_sessions?student_id=is.null&display_name=like.' + code + '*', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ student_id: pid }) });
  return (r || []).length;
}
/** 会議が終わると、入室の記録は Zoom のレポートで置きかわり、つないだ印が外れる。まとめた人の分を、見回り（camp-hourly）でつなぎ直す */
export async function linkAll() {
  const L = (await db('camp_members?select=code,ippan_members!inner(person_id),camp_links!inner(member_id)&juku=is.true&mihon=is.false')) || [];
  let n = 0; for (const c of L) { const i = Array.isArray(c.ippan_members) ? c.ippan_members[0] : c.ippan_members; if (i && i.person_id) n += await linkOld(i.person_id, c.code); }
  return { merged: L.length, linked: n };
}
/** いつもの塾のリンク（家勉部の側から合宿を開いた塾生にも、W番号ではなくこちらを出す） */
export async function roomLink(pid) {
  const r = (await db('zoom_links?select=join_url,zoom_rooms(first_day,last_day,active)&student_id=eq.' + pid)) || [], d = jstDay();
  const L = r.filter(x => x.zoom_rooms && x.zoom_rooms.active && x.zoom_rooms.last_day >= d).sort((a, b) => (a.zoom_rooms.first_day < b.zoom_rooms.first_day ? -1 : 1));
  return L[0] ? L[0].join_url : null;
}

/** まとめた塾生の、前のW番号のリンクを止める（残すと、そこから入った時間が塾の記録に入らず、ずれる）。塾のリンクがある時だけ止める＝入れない時間を作らない。だめでも画面は出し、次に開いた時にもう一度 */
export async function stopOld(s, cm) {
  const L = (await db('camp_links?select=meeting_id,registrant_id,reg_email,old_regs&revoked_at=is.null&member_id=eq.' + cm.member_id)) || [];
  if (!L.length || !(await roomLink(s.pid))) return 0;
  for (const l of L) {
    await stopCampers(l.meeting_id, [{ id: l.registrant_id, email: l.reg_email || camperEmail(cm.code) }, ...(l.old_regs || [])]);
    await db('camp_links?member_id=eq.' + cm.member_id + '&meeting_id=eq.' + l.meeting_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
  }
  return L.length;
}

/** 参加する。学年・ペンネーム・都道府県は塾の記録が正（無い物だけ、本人の答えを使う）。本名は申込の表に残るだけで、画面・ランキングには出さない */
export async function join(member, s, b) {
  if (!s.beta && (await sameName(s)).length) throw Object.assign(new Error('same_name'), { code: 'same_name' });
  const [f, ...g] = String(s.name).trim().split(/[\s　]+/), [fk, ...gk] = String(s.kana).trim().split(/[\s　]+/), fam = f || '塾生', giv = g.join('') || fam;
  return Camp.apply(member, { pen: s.pen || b.pen, level: s.level || b.level, pref: s.pref || b.pref, family: fam, given: giv, familyKana: fk || 'みとうろく', givenKana: gk.join('') || 'みとうろく' }, { juku: true, mihon: s.beta });
}
