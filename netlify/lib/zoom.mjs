/**
 * 自習室（Zoom）を動かす部品 — 塾生ポータルの新しい仕組み用
 *
 * ここでやること
 *   - 自習室の会議を作る（毎日くり返す・登録制・ホストなしで入れる・1リンク1台）
 *   - 生徒を登録して専用リンクをもらう／退塾したら外す
 *   - 50日の期限が近づいたら、次の会議を作って全員を登録し直す（rollover）
 *   - 会議が終わったら、誰が何時何分に入って抜けたかを取り出す（attendance）
 *   - Zoom から届く知らせ（Webhook）が本物か確かめる（verifyWebhook）
 *
 * データの置き場所（生徒の一覧・専用リンク・出入りの記録）はここでは持たない。
 * 呼ぶ側が保存する。だから置き場所が決まっても、この部品はそのまま使える。
 *
 * 必要な環境変数（Netlify の環境変数に入れる。値はリポジトリに書かない）
 *   ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET … Server-to-Server OAuth アプリ「THINKING Portal」
 *   ZOOM_WEBHOOK_SECRET … 同じアプリの Event Subscriptions にある Secret Token
 *
 * 使っている Zoom の権限（アプリの Scopes）
 *   meeting:write:meeting:admin / meeting:read:meeting:admin / meeting:update:meeting:admin / meeting:delete:meeting:admin
 *   meeting:write:registrant:admin / meeting:read:list_registrants:admin / meeting:update:registrant_status:admin
 *   report:read:list_meeting_participants:admin / user:read:user:admin
 *
 * 分かっている Zoom の決まり（2026年12月に実際に試して確認）
 *   - 「日時を決めない会議」(type 3) では登録制が使えない。Zoom が勝手に外す → 毎日くり返す会議 (type 8) を使う
 *   - くり返しは最大50回。毎日なら約7週間 → 期限の前に作り直す
 *   - 手動承認 (approval_type 1) にしても、API で auto_approve: true を付けて登録した人はすぐ承認される
 *     → 会議番号が漏れても、外の人が自分で登録して入ることはできない
 *   - 同じ生徒をもう一度登録しても、同じリンク・同じ登録番号が返る（重ねて登録しても安全）
 *   - プロプランでは、1つのアカウントで同時に開ける会議は1つ
 *   - 同時に入れるのはプロで100人まで（ホストを含む）
 */
import crypto from 'node:crypto';

const API = 'https://api.zoom.us/v2';
const TZ = 'Asia/Tokyo';
const env = k => (globalThis.process && process.env[k]) || '';

/* ---------- 鍵（アクセストークン）：1時間使えるので、切れる5分前まで使い回す ---------- */
let tokenCache = null;
export async function getToken() {
  if (tokenCache && tokenCache.exp > Date.now() + 5 * 60e3) return tokenCache.token;
  const basic = Buffer.from(env('ZOOM_CLIENT_ID') + ':' + env('ZOOM_CLIENT_SECRET')).toString('base64');
  const r = await fetch('https://zoom.us/oauth/token?grant_type=account_credentials&account_id=' + encodeURIComponent(env('ZOOM_ACCOUNT_ID')), {
    method: 'POST', headers: { Authorization: 'Basic ' + basic },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new ZoomError('鍵を受け取れませんでした', r.status, d);
  tokenCache = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return tokenCache.token;
}

export class ZoomError extends Error {
  constructor(msg, status, body) { super(msg + '（' + status + '）' + (body && body.message ? '：' + body.message : '')); this.status = status; this.body = body; }
}

/* Zoom への問い合わせ。混み合い（429）と一時的な不調（5xx）は、少し待って3回までやり直す */
export async function call(method, path, body, { quick } = {}) {   // quick … 画面を開いた人を待たせない時：やり直さず、4秒で切り上げる
  for (let i = 0; ; i++) {
    const r = await fetch(API + path, {
      method,
      headers: { Authorization: 'Bearer ' + (await getToken()), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined, ...(quick ? { signal: AbortSignal.timeout(4000) } : {}),
    });
    if (r.status === 204) return null;
    const d = await r.json().catch(() => ({}));
    if (r.ok) return d;
    if (!quick && (r.status === 429 || r.status >= 500) && i < 3) { await sleep((i + 1) * 1500); continue; }
    if (r.status === 401 && i === 0) { tokenCache = null; continue; }
    throw new ZoomError(method + ' ' + path + ' に失敗しました', r.status, d);
  }
}
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

/* ---------- 自習室の会議 ---------- */
export const ROOM_SETTINGS = {
  approval_type: 1,            // 手動承認。自分で登録しに来た人は入れない。こちら（API）が登録した生徒だけ auto_approve で通す
  registration_type: 1,        // 1回の登録で、50日分すべてに入れる
  join_before_host: true,      // ホストがいなくても入れる
  jbh_time: 0,                 // いつでも
  waiting_room: false,         // 待機室なし（あると「ホストの前の参加」が効かない）
  allow_multiple_devices: false, // 1つのリンクで入れるのは1台だけ
  mute_upon_entry: true,       // 入った時は全員ミュート（うっかり音が出ないように）。入ったあと自分で解除はできる
  host_video: false,
  participant_video: true,
  meeting_authentication: false,
  registrants_email_notification: false, // 登録してもZoomからメールを出さない（リンクはポータルで渡す）
  registrants_confirmation_email: false,
};
export const MAX_OCCURRENCES = 50;

/** 自習室の会議を作る。startDate は 'YYYY-MM-DD'（日本時間）。そこから毎日50回 */
export async function createStudyRoom({ topic = 'THINKING 自習室', startDate, startTime = '06:00', userId = 'me' } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '')) throw new Error('startDate は YYYY-MM-DD で');
  const m = await call('POST', '/users/' + userId + '/meetings', {
    topic, type: 8, timezone: TZ, start_time: startDate + 'T' + startTime + ':00', duration: 60,
    recurrence: { type: 1, repeat_interval: 1, end_times: MAX_OCCURRENCES },
    settings: ROOM_SETTINGS,
  });
  // Zoom が設定を勝手に変えていないか確かめる（type 3 で登録制が外れた時のように）
  const bad = checkRoom(m);
  if (bad.length) throw new Error('自習室の設定が思ったとおりになっていません：' + bad.join('、'));
  return summarizeRoom(m);
}

/** 会議の設定が自習室として正しいか。おかしい所を日本語で返す（空なら問題なし） */
export function checkRoom(m) {
  const s = m.settings || {}, bad = [];
  if (m.type !== 8) bad.push('毎日くり返す会議になっていない');
  if (s.approval_type !== 1) bad.push('外の人が自分で登録できてしまう（手動承認になっていない）');
  if (!s.join_before_host) bad.push('ホストの前に入れない');
  if (s.waiting_room) bad.push('待機室がオン');
  if (s.allow_multiple_devices) bad.push('1つのリンクで複数台入れる');
  return bad;
}

/** 今ある会議の設定を、決まりどおりに直す（入った時のミュートなど）。直した項目と、直したあとの問題を返す */
export async function ensureRoomSettings(meetingId) {
  const m = await call('GET', '/meetings/' + meetingId);
  const s = m.settings || {}, fix = {};
  if (s.mute_upon_entry !== true) fix.mute_upon_entry = true;
  if (Object.keys(fix).length) await call('PATCH', '/meetings/' + meetingId, { settings: fix });
  const after = Object.keys(fix).length ? await call('GET', '/meetings/' + meetingId) : m;
  const problems = checkRoom(after);
  if ((after.settings || {}).mute_upon_entry !== true) problems.push('入った時にミュートになっていない');
  return { fixed: Object.keys(fix), problems };
}

export async function getRoom(meetingId) { return summarizeRoom(await call('GET', '/meetings/' + meetingId)); }

function summarizeRoom(m) {
  const occ = (m.occurrences || []).filter(o => o.status !== 'deleted');
  return {
    meetingId: m.id,
    topic: m.topic,
    firstDay: occ.length ? jstDate(occ[0].start_time) : null,
    lastDay: occ.length ? jstDate(occ[occ.length - 1].start_time) : null,
    occurrences: occ.length,
    problems: checkRoom(m),
  };
}

/** 期限が近いか。lastDay まで daysLeft 日を切ったら作り直す */
export function needsRollover(room, today = jstToday(), daysLeft = 7) {
  if (!room || !room.lastDay) return true;
  return diffDays(today, room.lastDay) < daysLeft;
}

export async function deleteRoom(meetingId) { return call('DELETE', '/meetings/' + meetingId); }

/* ---------- 生徒の登録 ---------- */
/**
 * 生徒を登録して専用リンクをもらう。
 * code は生徒番号（T1001）、name はペンネーム（本名は渡さない。塾長 2026/12/23）。Zoom の表示名は「T1001 ペンネーム」になる。
 * email は Zoom が登録に必須。実在のアドレスでなくてよい（メールは出さない設定）。番号から作る。
 */
export async function registerStudent(meetingId, { code, name }) {
  if (!/^T\d{4,}$/.test(code || '')) throw new Error('生徒番号は T1001 の形で');
  const r = await call('POST', '/meetings/' + meetingId + '/registrants', {
    first_name: code, last_name: String(name || '').slice(0, 60) || '塾生',
    email: studentEmail(code), auto_approve: true,
  });
  return { code, registrantId: r.registrant_id || r.id, joinUrl: r.join_url };
}
export const studentEmail = code => code.toLowerCase() + '@students.thinking-online.com';
/** 番号から登録のメール。tag を付けると、同じ人の別の登録（新しいリンク）になる */
export const emailOf = (code, tag) => (code + (tag ? '.' + tag : '')).toLowerCase() + (/^T/.test(code) ? '@students.thinking-online.com' : '@camp.thinking-online.com');
/** 「番号＋ペンネーム」で登録する。同じメールなら同じリンク（zoom-names.mjs が使う） */
export async function registerNamed(meetingId, { code, pen, email }) {
  if (!/^(T\d{4,}|W\d{5})$/.test(code || '') || !pen) throw new Error('番号かペンネームがありません');
  const r = await call('POST', '/meetings/' + meetingId + '/registrants', { first_name: code, last_name: String(pen).slice(0, 30), email, auto_approve: true });
  return { registrantId: r.registrant_id || r.id, joinUrl: r.join_url, email };
}
/** いまの登録の名前とメール：Map(登録番号 → { name, email }) */
export async function registrantNames(meetingId) {
  const out = new Map(); let next = '';
  do {
    const d = await call('GET', '/meetings/' + meetingId + '/registrants?status=approved&page_size=300' + (next ? '&next_page_token=' + encodeURIComponent(next) : ''));
    for (const r of d.registrants || []) out.set(r.id, { name: ((r.first_name || '') + ' ' + (r.last_name || '')).trim(), email: r.email });
    next = d.next_page_token || '';
  } while (next);
  return out;
}
export const codeFromEmail = e => { const m = /^(t\d{4,})(?:\.[a-z0-9]+)?@students\.thinking-online\.com$/i.exec(e || ''); return m ? m[1].toUpperCase() : null; };

/** コーチ（スタッフ）を登録して、専用リンクを返す。Zoom の名前は「THINKINGコーチ 名字」 */
export async function registerCoach(meetingId, { pid, name }) {
  const fam = String(name || '').trim().split(/[\s　]+/)[0] || 'スタッフ';
  const r = await call('POST', '/meetings/' + meetingId + '/registrants', {
    first_name: 'THINKINGコーチ', last_name: fam.slice(0, 30), email: coachEmail(pid), auto_approve: true,
  });
  return { registrantId: r.registrant_id || r.id, joinUrl: r.join_url };
}
export const coachEmail = pid => 'coach-' + String(pid).replace(/-/g, '').slice(0, 12) + '@staff.thinking-online.com';
export async function unregisterCoach(meetingId, { pid, registrantId }) {
  return call('PUT', '/meetings/' + meetingId + '/registrants/status', {
    action: 'cancel', registrants: [{ id: registrantId, email: coachEmail(pid) }],
  });
}

/**
 * 冬休み合宿の人（家勉部・一般の世界）を登録して、専用リンクを返す。2026/12/21 に足した（塾生の登録には触らない）。
 * Zoom の名前は「W12345 ペンネーム」（pen。前は下の名前。塾長 2026/12/23）。メールは番号から作る（実在しない・メールは出さない設定）。
 * 会議の後のレポートでは登録番号が消えるので、名前の頭の W番号で見分ける（supabase/migrations/0054_camp.sql の camp_who）。
 */
export async function registerCamper(meetingId, { code, pen, again, quick }) {   // again … 前に止めたリンクを出し直す時（止めた時刻）。別のメールにして、新しい登録にする
  if (!/^W\d{5}$/.test(code || '')) throw new Error('合宿の番号は W12345 の形で');
  const r = await call('POST', '/meetings/' + meetingId + '/registrants', {
    first_name: code, last_name: String(pen || '').slice(0, 30) || '部員',
    email: camperEmail(again ? code + '.' + Math.floor(again / 1000) : code), auto_approve: true,
  }, { quick });
  return { registrantId: r.registrant_id || r.id, joinUrl: r.join_url, name: code + ' ' + (String(pen || '').slice(0, 30) || '部員') };
}
export const camperEmail = code => code.toLowerCase() + '@camp.thinking-online.com';

/** 合宿・本入部の人の登録（メールが @camp.thinking-online.com の物だけ）：[{ id, email }] */
export async function listCampers(meetingId) {
  const out = [];
  let next = '';
  do {
    const d = await call('GET', '/meetings/' + meetingId + '/registrants?status=approved&page_size=300' + (next ? '&next_page_token=' + encodeURIComponent(next) : ''));
    for (const r of d.registrants || []) if (/@camp\.thinking-online\.com$/i.test(r.email || '')) out.push({ id: r.id, email: r.email });
    next = d.next_page_token || '';
  } while (next);
  return out;
}
/** その人たちの専用リンクを止める（1回に30人まで）。塾生・コーチの登録は、まちがって渡しても断る */
export async function stopCampers(meetingId, people) {
  if (!people.length || people.length > 30 || people.some(p => !p.id || !/@camp\.thinking-online\.com$/i.test(p.email || ''))) throw new Error('止められるのは、合宿・本入部の登録だけ（1回に1〜30人）');
  return call('PUT', '/meetings/' + meetingId + '/registrants/status', { action: 'cancel', registrants: people.map(p => ({ id: p.id, email: p.email })) });
}

/** Zoom の契約で、1つの会議に入れる人数（大規模ミーティングの追加があればその人数）。確かめられない時は null */
export async function meetingCapacity() {
  const out = {};
  try {
    const s = await call('GET', '/users/me/settings');
    const f = s.feature || {};
    out.meeting = f.meeting_capacity || null;
    out.large = !!f.large_meeting;
    out.largeCapacity = f.large_meeting_capacity || null;
  } catch (e) { out.error = e.message; }
  try { const u = await call('GET', '/users/me'); out.userType = u.type; } catch (e) { /* 種類だけ */ }
  out.capacity = Math.max(out.meeting || 0, out.large ? out.largeCapacity || 0 : 0) || null;
  return out;
}

/** 退塾した生徒を外す（専用リンクが使えなくなる） */
export async function unregisterStudent(meetingId, { code, registrantId, email }) {
  return call('PUT', '/meetings/' + meetingId + '/registrants/status', {
    action: 'cancel', registrants: [{ id: registrantId, email: email || studentEmail(code) }],
  });
}

/** 登録されている生徒の一覧（approved のみ） */
export async function listRegistrants(meetingId) {
  const out = [];
  let token = '';
  do {
    const d = await call('GET', '/meetings/' + meetingId + '/registrants?status=approved&page_size=300' + (token ? '&next_page_token=' + encodeURIComponent(token) : ''));
    for (const r of d.registrants || []) out.push({ code: codeFromEmail(r.email) || r.first_name, registrantId: r.id, joinUrl: r.join_url });
    token = d.next_page_token || '';
  } while (token);
  return out;
}

/**
 * 在籍している生徒の一覧と、会議の登録をそろえる。
 * 足りない人は登録し、いなくなった人は外す。何回呼んでも同じ結果になる（やり直しても安全）。
 * students: [{code, name}]。返り値の links を、呼ぶ側がポータル用に保存する。
 */
export async function syncRegistrants(meetingId, students) {
  const now = await listRegistrants(meetingId), byCode = new Map(now.map(r => [r.code, r]));
  const want = new Set(students.map(s => s.code));
  const links = [], added = [], removed = [], failed = [];
  for (const s of students) {
    const had = byCode.get(s.code);
    if (had) { links.push(had); continue; }
    try { const r = await registerStudent(meetingId, s); links.push(r); added.push(s.code); }
    catch (e) { failed.push({ code: s.code, error: e.message }); }
  }
  for (const r of now) {
    if (want.has(r.code)) continue;
    try { await unregisterStudent(meetingId, r); removed.push(r.code); }
    catch (e) { failed.push({ code: r.code, error: e.message }); }
  }
  return { links, added, removed, failed };
}

/**
 * 期限が近い自習室を作り直す。新しい会議を作って全員を登録し、新しいリンクを返す。
 * 古い会議は消さない（切り替えの日の夜に、呼ぶ側が deleteRoom する。今入っている生徒を追い出さないため）。
 */
export async function rollover(students, { topic, startDate } = {}) {
  const room = await createStudyRoom({ topic, startDate });
  const res = await syncRegistrants(room.meetingId, students);
  return { room, ...res };
}

/* ---------- 出入りの記録 ---------- */
/**
 * 終わった会議の回（Webhook の meeting.ended に入っている uuid）から、出入りを取り出す。
 * 1行＝1回の出入り。抜けて入り直したら2行になる。生徒番号が分からない行（ホストなど）は code=null。
 */
export async function attendance(meetingUuid) {
  const id = encodeURIComponent(encodeURIComponent(meetingUuid)); // uuid に / が入る時は2回エンコードが必要
  const rows = [];
  let token = '';
  do {
    const d = await call('GET', '/report/meetings/' + id + '/participants?page_size=300' + (token ? '&next_page_token=' + encodeURIComponent(token) : ''));
    for (const p of d.participants || []) rows.push({
      code: codeOf(p), name: p.name, registrantId: p.registrant_id || null,
      join: p.join_time, leave: p.leave_time, seconds: p.duration || 0,
    });
    token = d.next_page_token || '';
  } while (token);
  return rows;
}

/** 生徒番号の見つけ方：登録のメール → 表示名の頭の T番号 の順。どちらもなければ null */
export function codeOf(p) {
  return codeFromEmail(p.user_email || p.email) || (/^(T\d{4,})\b/.exec(p.name || p.user_name || '') || [])[1] || null;
}

/** 出入りを生徒ごとにまとめる（重なった時間は二重に数えない） */
export function totalsByStudent(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.code || !r.join || !r.leave) continue;
    (by.get(r.code) || by.set(r.code, []).get(r.code)).push([Date.parse(r.join), Date.parse(r.leave)]);
  }
  const out = [];
  for (const [code, iv] of by) {
    iv.sort((a, b) => a[0] - b[0]);
    let total = 0, cs = -1, ce = -1;
    for (const [s, e] of iv) { if (s > ce) { if (ce > cs) total += ce - cs; cs = s; ce = e; } else ce = Math.max(ce, e); }
    if (ce > cs) total += ce - cs;
    out.push({ code, first: new Date(iv[0][0]).toISOString(), last: new Date(Math.max(...iv.map(x => x[1]))).toISOString(), minutes: Math.round(total / 60000), visits: iv.length });
  }
  return out.sort((a, b) => a.code.localeCompare(b.code));
}

/* ---------- Webhook（Zoom からの知らせ）---------- */
/**
 * 届いた知らせが Zoom から来た本物か確かめる。
 * headers: x-zm-signature と x-zm-request-timestamp、rawBody: 受け取ったままの文字列
 * 5分より古い知らせは使い回しの可能性があるので断る。
 */
export function verifyWebhook(headers, rawBody, secret = env('ZOOM_WEBHOOK_SECRET'), now = Date.now()) {
  const get = k => headers.get ? headers.get(k) : headers[k];
  const sig = get('x-zm-signature') || '', ts = get('x-zm-request-timestamp') || '';
  if (!secret || !sig || !ts) return false;
  if (Math.abs(now / 1000 - Number(ts)) > 300) return false;
  const want = 'v0=' + crypto.createHmac('sha256', secret).update('v0:' + ts + ':' + rawBody).digest('hex');
  const a = Buffer.from(sig), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Zoom が受け取り口を登録する時の確認（endpoint.url_validation）への返事 */
export function urlValidationReply(plainToken, secret = env('ZOOM_WEBHOOK_SECRET')) {
  return { plainToken, encryptedToken: crypto.createHmac('sha256', secret).update(plainToken).digest('hex') };
}

/** 知らせを、ポータルで使う形にそろえる。自習室と関係ない知らせは null */
export function parseEvent(body) {
  const ev = body && body.event, o = body && body.payload && body.payload.object;
  if (!ev || !o) return null;
  if (ev === 'meeting.participant_joined' || ev === 'meeting.participant_left') {
    const p = o.participant || {};
    // 抜けた知らせにも join_time が入っていることがある。抜けた時は leave_time を先に見る（入った時刻で「抜けた」にしない）
    const joined = ev.endsWith('joined'), t = joined ? (p.join_time || p.leave_time) : (p.leave_time || p.join_time);
    return { kind: joined ? 'in' : 'out', meetingId: String(o.id), meetingUuid: o.uuid, code: codeOf(p), name: p.user_name, registrantId: p.registrant_id || null,
      // 1回の接続ごとの番号。同じ名前で何台も入っても、入った回と抜けた回を正しく結べる
      pid: p.user_id != null && p.user_id !== '' ? String(p.user_id) : (p.participant_uuid || null), at: t || new Date(body.event_ts || Date.now()).toISOString() };
  }
  if (ev === 'meeting.ended') return { kind: 'ended', meetingId: String(o.id), meetingUuid: o.uuid, at: o.end_time };
  if (ev === 'meeting.started') return { kind: 'started', meetingId: String(o.id), meetingUuid: o.uuid, at: o.start_time };
  return null;
}

/* ---------- 日付（日本時間）---------- */
export const jstDate = iso => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 10);
export const jstToday = () => jstDate(new Date().toISOString());
export const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400e3);
