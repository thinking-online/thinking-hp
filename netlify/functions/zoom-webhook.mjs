/**
 * Zoom からの知らせ（Webhook）の受け取り口 — /.netlify/functions/zoom-webhook
 *
 * Zoom のアプリ「THINKING Portal」の Event Subscriptions にこの URL を登録する。
 * 受け取る知らせ：meeting.participant_joined / meeting.participant_left / meeting.started / meeting.ended
 *
 * 本物の知らせか確かめてから使う（verifyWebhook）。偽物や古い知らせは 401 で断る。
 * 受け取った出入りの保存先は、新しい仕組みのデータの置き場所が決まったら onEvent につなぐ。
 * それまでは記録（Netlify の関数ログ）に残すだけ。
 */
import { verifyWebhook, urlValidationReply, parseEvent } from '../lib/zoom.mjs';

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const raw = await req.text();
  if (!verifyWebhook(req.headers, raw)) return new Response('', { status: 401 });
  let body;
  try { body = JSON.parse(raw); } catch { return new Response('', { status: 400 }); }

  // Zoom が受け取り口を登録する時の確認
  if (body.event === 'endpoint.url_validation') {
    return Response.json(urlValidationReply(body.payload && body.payload.plainToken));
  }

  const ev = parseEvent(body);
  if (ev) await onEvent(ev);
  return new Response('', { status: 204 });
};

/* 出入りの保存先（データの置き場所が決まったらここをつなぐ） */
async function onEvent(ev) {
  console.log('zoom', JSON.stringify(ev));
}
