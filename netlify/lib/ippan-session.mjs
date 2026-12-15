/**
 * 一般生ポータル（/app/ippan/）の通行証。塾生ポータルの通行証（session.mjs）とは別物で、互いに通らない。
 *
 * - LINE の IDトークンは「受験の王様ポータル」のチャネルで確かめる（塾生ポータルのチャネルではない）。
 * - 通行証は Supabase に出さない形にする（aud = 'ippan'・role = 'anon'・pid を入れない）。
 *   読み書きは netlify/functions/ippan.mjs だけで、そこで verifyIppanSession を通す。
 * - session.mjs は読むだけ（verifyLineIdToken を借りる）。ここから session.mjs を書きかえない。
 *
 * 必要な環境変数（塾生のログインと同じものを使う。新しく入れる物は無い）
 *   SUPABASE_JWT_PRIVATE_KEY … 印を押す鍵（JWK）
 *   IPPAN_LINE_CHANNEL_ID    … 無ければ下の IPPAN_CHANNEL（秘密ではない。docs/SYSTEM_MAP.md の 1.）
 */
import crypto from 'node:crypto';
import { verifyLineIdToken, AuthError } from './session.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
export const IPPAN_CHANNEL = '2013201392';
const AUD = 'ippan';

export function verifyIppanLineToken(idToken) {
  return verifyLineIdToken(idToken, env('IPPAN_LINE_CHANNEL_ID') || IPPAN_CHANNEL);
}

const b64u = b => Buffer.from(b).toString('base64url');
let keys = null;
function getKeys() {
  if (keys) return keys;
  const jwk = JSON.parse(env('SUPABASE_JWT_PRIVATE_KEY') || '{}');
  if (!jwk.d || !jwk.kid) throw new Error('SUPABASE_JWT_PRIVATE_KEY がありません');
  const key = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  keys = { kid: jwk.kid, key, pub: crypto.createPublicKey(key) };
  return keys;
}

/** 台帳の id（ippan_members.id）で通行証を出す */
export function issueIppanSession(id, { ttl = 12 * 3600, now = Math.floor(Date.now() / 1000) } = {}) {
  if (!id) throw new AuthError('no_role');
  const { kid, key } = getKeys();
  const head = { alg: 'ES256', typ: 'JWT', kid };
  const body = { iss: 'thinking-ippan', aud: AUD, role: 'anon', app_role: 'ippan', sub: id, im: id, iat: now, exp: now + ttl };
  const data = b64u(JSON.stringify(head)) + '.' + b64u(JSON.stringify(body));
  const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
  return { token: data + '.' + b64u(sig), expiresAt: (now + ttl) * 1000 };
}

/** Authorization: Bearer <通行証> を確かめて { id } を返す。だめなら AuthError */
export function verifyIppanSession(header, now = Math.floor(Date.now() / 1000)) {
  const t = String(header || '').replace(/^Bearer\s+/i, '');
  const [h, b, s] = t.split('.');
  if (!h || !b || !s) throw new AuthError('no_session');
  let head, body;
  try { head = JSON.parse(Buffer.from(h, 'base64url')); body = JSON.parse(Buffer.from(b, 'base64url')); } catch { throw new AuthError('bad_session'); }
  const { kid, pub } = getKeys();
  if (head.alg !== 'ES256' || head.kid !== kid) throw new AuthError('bad_session');
  const ok = crypto.verify('sha256', Buffer.from(h + '.' + b), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  if (!ok) throw new AuthError('bad_session');
  if (!body.exp || body.exp < now) throw new AuthError('expired');
  if (body.aud !== AUD || body.app_role !== 'ippan' || !body.im || body.pid) throw new AuthError('bad_session');
  return { id: body.im };
}
