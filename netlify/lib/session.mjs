/**
 * ログイン：LINE で入った人を、データベースの「だれか」につなぐ部品
 *
 * 流れ
 *   1. ポータル（LIFF）が LINE の IDトークンをサーバーに送る
 *   2. verifyLineIdToken で、LINE に「本物のトークンか」を確かめる → LINE のユーザーID が分かる
 *   3. whoIs で、データベースの people からその人を探す（生徒・保護者・先生）
 *   4. issueSession で、Supabase が信用する通行証（JWT）を出す
 *      中身は pid（people.id）と app_role（student / parent / staff）。1時間で切れる
 *   5. ポータルはこの通行証で Supabase を読む。見られる範囲はデータベースの行の守り（RLS）が決める
 *
 * 必要な環境変数（Netlify に入れる。値はリポジトリに書かない）
 *   LINE_LOGIN_CHANNEL_ID      … 2010454771（塾生ポータルの LINE ログイン。秘密ではない）
 *   SUPABASE_URL               … https://kfjewvmwflpusoofigsj.supabase.co（秘密ではない）
 *   SUPABASE_SECRET_KEY        … sb_secret_…（サーバー用。people を探す時だけ使う）
 *   SUPABASE_JWT_PRIVATE_KEY   … 通行証に押す印の秘密の鍵（JWK の JSON）。Supabase に公開側を登録済み
 */
import crypto from 'node:crypto';
import { db } from './db.mjs';

const env = k => (globalThis.process && process.env[k]) || '';

/* ---------- LINE の IDトークンを確かめる ---------- */
export async function verifyLineIdToken(idToken, channelId = env('LINE_LOGIN_CHANNEL_ID')) {
  if (!idToken) throw new AuthError('no_token');
  const r = await fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ id_token: idToken, client_id: channelId }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.sub) throw new AuthError('line_rejected', d.error_description || d.error);
  return { lineUserId: d.sub, name: d.name || '', picture: d.picture || '' };
}

export class AuthError extends Error {
  constructor(code, detail) { super(code + (detail ? '：' + detail : '')); this.code = code; }
}

/* ---------- データベースでだれかを探す ---------- */
/**
 * LINE のユーザーID から、その人がだれかを返す。見つからなければ null（＝まだ申込をしていない人）。
 * 先生と保護者を兼ねる人はいない前提。people.kind がそのまま役割になる。
 */
export async function whoIs(lineUserId) {
  const rows = await db('people?select=id,kind,name,students!students_person_id_fkey(code,grade,status,membership,room_until),staff(role)&line_user_id=eq.' + encodeURIComponent(lineUserId));
  const p = rows && rows[0];
  if (!p) return null;
  const st = Array.isArray(p.students) ? p.students[0] : p.students;
  if (p.kind === 'student' && (!st || st.status === 'left')) return { pid: p.id, role: 'none', name: p.name, reason: st ? 'left' : 'no_student' };
  // 自習室だけの人：使える最後の日（日本時間）を過ぎたら入れない
  if (p.kind === 'student' && st.room_until && st.room_until < new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)) return { pid: p.id, role: 'none', name: p.name, reason: 'expired' };
  const sf = Array.isArray(p.staff) ? p.staff[0] : p.staff;
  if (p.kind === 'staff' && !sf) return { pid: p.id, role: 'none', name: p.name, reason: 'no_staff' };
  // ro … 見るだけのスタッフ（生徒の画面は見られるが、書きかえはできない）
  return { pid: p.id, role: p.kind, name: p.name, code: st ? st.code : null, grade: st ? st.grade : null, status: st ? st.status : null, member: st ? st.membership : null, until: st ? st.room_until : null, ro: p.kind === 'staff' && sf.role === 'viewer' };
}

/** まだ登録のない人が開いた記録を残す（失敗してもログインの返事は止めない） */
export async function noteUnknown({ lineUserId, name, picture }) {
  try { await db('rpc/note_unknown_login', { method: 'POST', body: JSON.stringify({ p_line_user_id: lineUserId, p_name: name, p_picture: picture }) }); }
  catch (e) { console.error('noteUnknown', e.message); }
}

/* ---------- 通行証（JWT）を出す ---------- */
const b64u = b => Buffer.from(b).toString('base64url');
let keyCache = null;
function signingKey() {
  if (keyCache) return keyCache;
  const jwk = JSON.parse(env('SUPABASE_JWT_PRIVATE_KEY') || '{}');
  if (!jwk.d || !jwk.kid) throw new Error('SUPABASE_JWT_PRIVATE_KEY がありません');
  keyCache = { kid: jwk.kid, key: crypto.createPrivateKey({ key: jwk, format: 'jwk' }) };
  return keyCache;
}

export function issueSession({ pid, role, ro }, { ttl = 3600, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!['student', 'parent', 'staff'].includes(role)) throw new AuthError('no_role');
  const { kid, key } = signingKey();
  const head = { alg: 'ES256', typ: 'JWT', kid };
  const body = {
    iss: env('SUPABASE_URL') + '/auth/v1', aud: 'authenticated', role: 'authenticated',
    sub: pid, pid, app_role: role, iat: now, exp: now + ttl,
  };
  if (ro) body.ro = true;
  const data = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body));
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return { token: data + '.' + b64u(sig), expiresAt: (now + ttl) * 1000 };
}

/**
 * タスクボード（/app/tasks/）専用の通行証。塾生ポータルの通行証とは別物。
 * pid を入れないので、生徒・保護者・お金などの表は行の守り（RLS）で1行も読めない。
 * 読めるのは taskboard_* 関数だけ（中で app_role と tb を確かめる）。verifySession も通らない（pid が無い）。
 */
export function issueTaskboardSession({ id, uid }, { ttl = 12 * 3600, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!id || !uid) throw new AuthError('no_role');
  const { kid, key } = signingKey();
  const head = { alg: 'ES256', typ: 'JWT', kid };
  const body = { iss: env('SUPABASE_URL') + '/auth/v1', aud: 'authenticated', role: 'authenticated', sub: uid, app_role: 'taskboard', tb: id, iat: now, exp: now + ttl };
  const data = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body));
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return { token: data + '.' + b64u(sig), expiresAt: (now + ttl) * 1000 };
}

/* ---------- 通行証を確かめる（ポータルから書き込みが来た時） ---------- */
let pubCache = null;
function verifyKey() {
  if (pubCache) return pubCache;
  const { kid, key } = signingKey();
  pubCache = { kid, key: crypto.createPublicKey(key) };
  return pubCache;
}

/** Authorization: Bearer <通行証> を確かめて { pid, role } を返す。だめなら AuthError */
export function verifySession(header, now = Math.floor(Date.now() / 1000)) {
  const t = String(header || '').replace(/^Bearer\s+/i, '');
  const [h, b, s] = t.split('.');
  if (!h || !b || !s) throw new AuthError('no_session');
  const head = JSON.parse(Buffer.from(h, 'base64url'));
  const { kid, key } = verifyKey();
  if (head.alg !== 'ES256' || head.kid !== kid) throw new AuthError('bad_session');
  const ok = crypto.verify('sha256', Buffer.from(h + '.' + b), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  if (!ok) throw new AuthError('bad_session');
  const body = JSON.parse(Buffer.from(b, 'base64url'));
  if (!body.exp || body.exp < now) throw new AuthError('expired');
  if (body.aud !== 'authenticated' || !body.pid) throw new AuthError('bad_session');
  return { pid: body.pid, role: body.app_role, ro: !!body.ro };
}

/** 書きかえてよい人か（見るだけのスタッフは断る） */
export function mustWrite(who) { if (who && who.ro) throw new AuthError('read_only'); }

/* ---------- 共通テスト講座ポータル（/app/kyotsu/）の通行証 ----------
 * 塾生ポータルの通行証とは別物。pid を入れないので、生徒・保護者・お金などの表は1行も読めない。
 * 中身は app_role = 'kyotsu'・km（kyotsu_members.id）・st（スタッフなら true）だけ。
 * 読み書きは netlify/functions/kyotsu.mjs だけで、そこで verifyKyotsuSession を通す。 */
export function issueKyotsuSession({ id, staff }, { ttl = 12 * 3600, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!id) throw new AuthError('no_role');
  const { kid, key } = signingKey();
  const head = { alg: 'ES256', typ: 'JWT', kid };
  const body = { iss: env('SUPABASE_URL') + '/auth/v1', aud: 'authenticated', role: 'authenticated', sub: id, app_role: 'kyotsu', km: id, iat: now, exp: now + ttl };
  if (staff) body.st = true;
  const data = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body));
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return { token: data + '.' + b64u(sig), expiresAt: (now + ttl) * 1000 };
}

export function verifyKyotsuSession(header, now = Math.floor(Date.now() / 1000)) {
  const t = String(header || '').replace(/^Bearer\s+/i, '');
  const [h, b, s] = t.split('.');
  if (!h || !b || !s) throw new AuthError('no_session');
  const head = JSON.parse(Buffer.from(h, 'base64url'));
  const { kid, key } = verifyKey();
  if (head.alg !== 'ES256' || head.kid !== kid) throw new AuthError('bad_session');
  const ok = crypto.verify('sha256', Buffer.from(h + '.' + b), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  if (!ok) throw new AuthError('bad_session');
  const body = JSON.parse(Buffer.from(b, 'base64url'));
  if (!body.exp || body.exp < now) throw new AuthError('expired');
  if (body.app_role !== 'kyotsu' || !body.km) throw new AuthError('bad_session');
  return { id: body.km, staff: !!body.st };
}
