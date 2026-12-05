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
async function db(path, init = {}) {
  const r = await fetch(env('SUPABASE_URL') + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: env('SUPABASE_SECRET_KEY'), 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error('db ' + path + ' ' + r.status + ' ' + JSON.stringify(d));
  return d;
}

/**
 * LINE のユーザーID から、その人がだれかを返す。見つからなければ null（＝まだ申込をしていない人）。
 * 先生と保護者を兼ねる人はいない前提。people.kind がそのまま役割になる。
 */
export async function whoIs(lineUserId) {
  const rows = await db('people?select=id,kind,name,students!students_person_id_fkey(code,grade,status),staff(role)&line_user_id=eq.' + encodeURIComponent(lineUserId));
  const p = rows && rows[0];
  if (!p) return null;
  const st = Array.isArray(p.students) ? p.students[0] : p.students;
  if (p.kind === 'student' && (!st || st.status === 'left')) return { pid: p.id, role: 'none', name: p.name, reason: st ? 'left' : 'no_student' };
  if (p.kind === 'staff' && !(Array.isArray(p.staff) ? p.staff[0] : p.staff)) return { pid: p.id, role: 'none', name: p.name, reason: 'no_staff' };
  return { pid: p.id, role: p.kind, name: p.name, code: st ? st.code : null, grade: st ? st.grade : null, status: st ? st.status : null };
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

export function issueSession({ pid, role }, { ttl = 3600, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!['student', 'parent', 'staff'].includes(role)) throw new AuthError('no_role');
  const { kid, key } = signingKey();
  const head = { alg: 'ES256', typ: 'JWT', kid };
  const body = {
    iss: env('SUPABASE_URL') + '/auth/v1', aud: 'authenticated', role: 'authenticated',
    sub: pid, pid, app_role: role, iat: now, exp: now + ttl,
  };
  const data = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body));
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return { token: data + '.' + b64u(sig), expiresAt: (now + ttl) * 1000 };
}
