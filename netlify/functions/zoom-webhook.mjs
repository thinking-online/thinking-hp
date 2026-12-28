/**
 * Zoom からの知らせ（Webhook）の受け取り口 — /.netlify/functions/zoom-webhook
 *
 * Zoom のアプリ「THINKING Portal」の Event Subscriptions にこの URL を登録する。
 * 受け取る知らせ：meeting.participant_joined / meeting.participant_left / meeting.started / meeting.ended
 *
 * 本物の知らせか確かめてから使う（verifyWebhook）。偽物や古い知らせは 401 で断る。
 * 出入りはデータベースの room_sessions に書く（handleEvent）。
 * 自習室として作った会議（zoom_rooms にあるもの）以外の知らせは、データベースの側で無視する。
 */
import { verifyWebhook, urlValidationReply, parseEvent } from '../lib/zoom.mjs';
import { handleEvent } from '../lib/studyroom.mjs';
import { zoomEvent } from '../lib/semi-log.mjs';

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
  if (ev) {
    try { await onEvent(ev); } catch { return new Response('', { status: 500 }); }
  }
  return new Response(null, { status: 204 }); // 204 は本文なし（'' を渡すと Node では作れず、関数ごと落ちて 502 になっていた）
};

/* 書けなかった時は 500 を返す。Zoom は少し後にもう一度送ってくる。それでもだめでも、会議の後のレポートで直る */
async function onEvent(ev) {
  try { await handleEvent(ev); }
  catch (e) { console.error('zoom', ev.kind, e.message); throw e; }
  await zoomEvent(ev).catch(e => console.error('semi zoom', e.message));   // セミナーの会議の出入り（だめでも、自習室の記録はもう済んでいる）
}
