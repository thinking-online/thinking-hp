/**
 * LINE（生徒用の公式アカウント）から知らせを送る部品
 *
 * 送り方は settings の 'line' で決まる（supabase/migrations/0007_line_send.sql）
 *   off  … 何も送らない
 *   test … だれ宛ての知らせも test_to の人にだけ届く。頭に【試し：○○さん宛て】を付ける
 *   live … 本人に届く
 *
 * トークンは「チャネルアクセストークン v2.1」を、秘密の鍵（LINE_MSG_PRIVATE_JWK）で署名して自分で出す。
 * Lステップが使っている長期のトークンには触らない（作り直すと Lステップが止まるため）。
 * 出したトークンは line_tokens に置いて使い回す（出しすぎると上限に当たる）。
 */
import { createSign, createPrivateKey } from 'node:crypto';
import { db, setting } from './db.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const b64u = b => Buffer.from(b).toString('base64url');

function assertion(channelId, kid, now = Math.floor(Date.now() / 1000)) {
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const body = b64u(JSON.stringify({ iss: channelId, sub: channelId, aud: 'https://api.line.me/', exp: now + 1800, token_exp: 60 * 60 * 24 * 7 }));
  const key = createPrivateKey({ key: JSON.parse(env('LINE_MSG_PRIVATE_JWK')), format: 'jwk' });
  const sig = createSign('RSA-SHA256').update(head + '.' + body).sign(key).toString('base64url');
  return head + '.' + body + '.' + sig;
}

/** 使えるトークン（残り1日を切ったら出し直す） */
export async function lineToken(conf) {
  const { channel_id: ch, kid } = conf;
  if (!ch || !kid || !env('LINE_MSG_PRIVATE_JWK')) throw new Error('line: channel_id / kid / 秘密の鍵 がそろっていない');
  const rows = await db('line_tokens?select=token,expires_at&channel_id=eq.' + encodeURIComponent(ch));
  if (rows[0] && Date.parse(rows[0].expires_at) - Date.now() > 86400e3) return rows[0].token;
  const r = await fetch('https://api.line.me/oauth2/v2.1/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer', client_assertion: assertion(ch, kid) }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error('line token ' + r.status + ' ' + JSON.stringify(d).slice(0, 200));
  await db('line_tokens', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ channel_id: ch, token: d.access_token, key_id: d.key_id, expires_at: new Date(Date.now() + d.expires_in * 1000).toISOString() }),
  });
  return d.access_token;
}

/**
 * 1人に送る。to = { personId, lineUserId, name }、text = 本文
 * 返り値 { sent: 'off' | 'test' | 'live', ok }
 */
export async function sendLine(to, text, { kind = 'other' } = {}) {
  const conf = await setting('line', { mode: 'off' });
  if (!conf || !['test', 'live'].includes(conf.mode)) return { sent: 'off', ok: true };
  const test = conf.mode === 'test';
  const targets = test ? (conf.test_to || []) : [to.lineUserId].filter(Boolean);
  const body = test ? '【試し：' + (to.name || '（名前なし）') + 'さん宛て】\n' + text : text;
  let ok = true;
  for (const uid of targets) {
    let err = null;
    try {
      const r = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + await lineToken(conf), 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: uid, messages: [{ type: 'text', text: body.slice(0, 5000) }] }),
      });
      if (!r.ok) err = r.status + ' ' + (await r.text()).slice(0, 200);
    } catch (e) { err = String(e.message || e).slice(0, 200); }
    if (err) ok = false;
    await db('line_sends', { method: 'POST', body: JSON.stringify({ mode: conf.mode, person_id: to.personId || null, sent_to: uid, kind, body, ok: !err, error: err }) });
  }
  return { sent: conf.mode, ok };
}
