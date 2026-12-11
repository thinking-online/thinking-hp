/**
 * 共通テスト講座ポータル（/app/kyotsu/）の受け口 — POST /.netlify/functions/kyotsu
 *
 * 入れる人
 *   ・塾生（生徒）と先生 … LINE でログインするだけ
 *   ・講座を申し込んだ人 … Lステップの申込フォーム → 入金 → スタッフが購入コードを LINE で送る →
 *                           ポータルでコードを1回入れると、その LINE で入れるようになる
 *   ・コードを入れる前 … 入金のご案内（settings の kyotsu_pay）とコードの入力欄だけを見せる
 *   note で買った人の入口（/lesson/kashika/）とは別物。
 *
 * { op: 'login', idToken, code? }  → { status: 'ok', session, me, progress } / { status: 'need_code', pay, error? }
 * { op: 'data' }                   → 単語帳のデータ（試験の英文を含むので、ログインした人にだけ渡す）
 * { op: 'save', vocab?, lessons? } → 進み具合を保存
 * スタッフだけ
 * { op: 'codes' }                  → 発行したコードの一覧
 * { op: 'codes_new', n, memo }     → コードを n 個発行（1〜50）
 * { op: 'code_off', code, off }    → コードを止める・戻す
 */
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { verifyLineIdToken, whoIs, issueKyotsuSession, verifyKyotsuSession, AuthError } from '../lib/session.mjs';
import { db, rpc, setting } from '../lib/db.mjs';

const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 見まちがえやすい I O 0 1 は使わない
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  try {
    if (b.op === 'login') return await login(b);
    const who = verifyKyotsuSession(req.headers.get('authorization'));
    const m = await member(who.id);
    if (!m || !allowed(m)) return json({ error: 'not_allowed' }, 403);
    if (b.op === 'data') return await data();
    if (b.op === 'save') return json(await save(who, b));
    if (!who.staff) return json({ error: 'not_allowed' }, 403);
    if (b.op === 'codes') return json(await codes());
    if (b.op === 'codes_new') return json(await codesNew(m, b));
    if (b.op === 'code_off') return json(await codeOff(b));
    return json({ error: 'unknown_op' }, 400);
  } catch (e) {
    if (e instanceof AuthError) return json({ error: e.code }, 401);
    console.error('kyotsu', b && b.op, e.message);
    return json({ error: 'server' }, 500);
  }
};

async function member(id) {
  const r = await db('kyotsu_members?select=*&id=eq.' + encodeURIComponent(id));
  return r && r[0];
}
function allowed(m) {
  if (m.stopped) return false;
  if (m.via === 'code' && m.until && m.until < today()) return false;
  return true;
}

async function login({ idToken, code }) {
  const line = await verifyLineIdToken(idToken);
  const who = await whoIs(line.lineUserId);
  const rows = await db('kyotsu_members?select=*&line_user_id=eq.' + encodeURIComponent(line.lineUserId));
  let m = rows && rows[0];
  const inside = who && (who.role === 'student' || who.role === 'staff');
  if (inside) {
    // 塾生・先生：名簿に1行つくる（あれば名前などを新しくする）。コードで入った人が塾生になった時もここで塾生扱い
    const row = { line_user_id: line.lineUserId, name: who.name || line.name, picture: line.picture, person_id: who.pid, via: who.role, last_seen_at: new Date().toISOString() };
    const up = await db('kyotsu_members?on_conflict=line_user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
    m = up[0];
  } else if (m && m.via !== 'code') {
    m = null;   // 退塾などで塾生ではなくなった人は、コードがあれば入れる
  }
  let error = '';
  if ((!m || !allowed(m)) && code) {
    const c = normCode(code);
    if (c.length !== 8) error = 'format';
    else {
      const r = await rpc('kyotsu_redeem', { p_code: c, p_line_user_id: line.lineUserId, p_name: line.name, p_picture: line.picture });
      if (r.status === 'ok') m = await member(r.id);
      else error = r.status;   // unknown / used / disabled
    }
  }
  if (!m || !allowed(m)) {
    return json({ status: 'need_code', name: line.name, error: error || (m && m.stopped ? 'stopped' : m ? 'expired' : ''), pay: await setting('kyotsu_pay', null) });
  }
  if (!inside) await db('kyotsu_members?id=eq.' + m.id, { method: 'PATCH', body: JSON.stringify({ last_seen_at: new Date().toISOString(), name: line.name || m.name, picture: line.picture || m.picture }) });
  const staff = m.via === 'staff';
  const s = issueKyotsuSession({ id: m.id, staff });
  const p = await db('kyotsu_progress?select=vocab,lessons,updated_at&member_id=eq.' + m.id);
  return json({ status: 'ok', session: s.token, expiresAt: s.expiresAt, me: { name: m.name || line.name, picture: line.picture, via: m.via, staff, until: m.until }, progress: p[0] || null });
}

/* 単語帳のデータ：kyotsu_assets に gzip を base64 で分けて置いてある。1回読んだら関数の中に持っておく */
let dataCache = null;
async function data() {
  if (!dataCache) {
    const parts = await db('kyotsu_assets?select=part,body&name=eq.vocab&order=part');
    if (!parts.length) return json({ error: 'no_data' }, 404);
    dataCache = Buffer.from(parts.map(p => p.body).join(''), 'base64');
  }
  return new Response(zlib.gunzipSync(dataCache), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=3600' } });
}

async function save(who, b) {
  const row = { member_id: who.id, updated_at: new Date().toISOString() };
  if (b.vocab && typeof b.vocab === 'object') row.vocab = b.vocab;
  if (b.lessons && typeof b.lessons === 'object') row.lessons = b.lessons;
  if (JSON.stringify(row).length > 900000) throw new AuthError('too_big');
  await db('kyotsu_progress?on_conflict=member_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
  return { ok: true, at: row.updated_at };
}

async function codes() {
  const list = await db('kyotsu_codes?select=code,memo,created_at,used_at,disabled,kyotsu_members(name)&order=created_at.desc&limit=500');
  return { codes: list.map(c => ({ code: c.code, memo: c.memo, at: c.created_at, usedAt: c.used_at, usedBy: c.kyotsu_members ? c.kyotsu_members.name : '', off: c.disabled })) };
}
async function codesNew(m, b) {
  const n = Math.max(1, Math.min(50, parseInt(b.n) || 1)), memo = clean(b.memo, 200);
  const rows = [];
  for (let i = 0; i < n; i++) {
    let c = '';
    for (const x of crypto.randomBytes(8)) c += CODE_CHARS[x % CODE_CHARS.length];
    rows.push({ code: c, memo, created_by: m.person_id });
  }
  const r = await db('kyotsu_codes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(rows) });
  return { codes: r.map(c => ({ code: c.code, memo: c.memo, at: c.created_at, usedAt: null, usedBy: '', off: false })) };
}
async function codeOff(b) {
  const c = normCode(b.code);
  await db('kyotsu_codes?code=eq.' + c, { method: 'PATCH', body: JSON.stringify({ disabled: !!b.off }) });
  return { ok: true };
}
