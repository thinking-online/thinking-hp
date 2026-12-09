/**
 * タスクボード → Slack — POST /.netlify/functions/slack-notify  { taskId, to, text }（Authorization: Bearer 通行証）
 *
 * 流れ
 *   1. ボードから届いた通行証のまま、Supabase の taskboard_slack_prepare を呼ぶ
 *      （タスクボードの人か・宛先が Slack にいるかは、データベースが確かめる。通行証の印も Supabase が確かめる）
 *   2. Webhook で、決まった1チャンネルに投稿する（宛先へのメンション＋「タスクを開く」リンク）
 *   3. taskboard_slack_log で記録を残す
 *
 * 必要な環境変数（Netlify に入れる。値はリポジトリに書かない）
 *   SLACK_WEBHOOK_URL … Slack の Incoming Webhook の URL（投稿専用）
 *   SUPABASE_URL      … ログインと同じ（もう入っている）
 * 公開用の鍵（sb_publishable_…）は、ページにも書いてある物で、秘密ではない。
 */
const env = k => (globalThis.process && process.env[k]) || '';
const SB_KEY = 'sb_publishable_-B9fRdTiZcPUVBWXAorIXA_YCEPIvxR';
const BOARD_PATH = '/app/tasks/';

// タスクボードの画面は別のアドレス（別のリポジトリ thinking-online/taskboard）にある。そこからの呼び出しだけを通す
const BOARD_ORIGIN = 'https://thinking-taskboard.netlify.app';
const CORS = { 'Access-Control-Allow-Origin': BOARD_ORIGIN, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '600', Vary: 'Origin' };
const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...CORS } });
// Slack の文の中で特別な意味を持つ & < > を無害にする（勝手なメンションやリンクを作らせない）
const slackEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function rpc(name, body, auth) {
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) { const e = new Error((data && data.message) || String(res.status)); e.status = res.status; throw e; }
  return data;
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const hook = env('SLACK_WEBHOOK_URL');
  if (!/^https:\/\/hooks\.slack\.com\/services\//.test(hook)) return reply(500, { error: 'webhook_not_set' });
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer\s+\S+$/.test(auth)) return reply(401, { error: 'unauthorized' });

  let p = {};
  try { p = await req.json(); } catch { return reply(400, { error: 'bad_json' }); }
  const text = String(p.text || '').trim().slice(0, 500);
  const taskId = String(p.taskId || ''), to = String(p.to || '');
  if (!/^[0-9a-f-]{36}$/i.test(taskId) || !/^[a-z0-9_]{1,40}$/.test(to) || !text) return reply(400, { error: 'missing_fields' });

  let info;
  try { info = await rpc('taskboard_slack_prepare', { p_id: taskId, p_to: to }, auth); }
  catch (e) { return e.status === 401 ? reply(401, { error: 'unauthorized' }) : reply(403, { error: 'forbidden', detail: e.message }); }

  const link = (env('URL') || new URL(req.url).origin) + BOARD_PATH + '#task-' + info.id;
  const quoted = slackEsc(text).split('\n').map(l => '>' + l).join('\n');
  const message = '<@' + info.to_slack + '> 確認です（' + slackEsc(info.from_name) + ' さんから）\n' +
    'タスク：*' + slackEsc(info.title) + '*\n' + quoted + '\n<' + link + '|▶ タスクを開く>';

  const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: message }) });
  if (!res.ok) return reply(502, { error: 'slack_failed', status: res.status });

  // 記録（失敗しても投稿は済んでいるので、成功として返す）
  let task = null;
  try { task = await rpc('taskboard_slack_log', { p_id: taskId, p_to: to, p_text: text }, auth); } catch (e) { console.error('slack-notify log', e.message); }
  return reply(200, { ok: true, task });
};
