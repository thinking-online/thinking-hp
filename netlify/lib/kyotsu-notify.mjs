/**
 * 共通テスト講座：申込・入金確認の知らせ（Slack の arc_売上通知 と、申込者の LINE）
 *
 * LINE は「受験の王様」の公式アカウントから送る（塾生LINEとは別）。設定は settings の 'kyotsu_line'：
 *   { mode: 'off' | 'test' | 'live', channel_id: '...', test_to: ['U...'] }
 *   off  … 送らない（はじめはこれ。Lステップから手で送る）
 *   test … test_to の人にだけ届く（頭に【試し：○○さん宛て】）
 *   live … 本人に届く
 * トークンは、チャネルIDとシークレット（環境変数 KYOTSU_LINE_SECRET）から15分だけ使えるものを毎回出す。
 * Lステップが使っているトークンには触らない（これを出しても、ほかのトークンは止まらない）。
 * 送れるのは、講座のログインと受験の王様LINEが同じプロバイダーの時だけ（LINE の userId がプロバイダーごとに違うため）。
 * 送れなくても、申込や入金確認は止めない（知らせだけの失敗にする）。
 */
import { db, setting } from './db.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const URL_KYOTSU = 'https://thinking-online.com/app/kyotsu/';
const yen = n => Number(n || 0).toLocaleString('ja-JP');
const slackEsc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 売上通知を送る。text だけ … ふつうの文（注意など）。
    x = { top, detail } … 売れた知らせ：チャンネルには top（2〜3行）だけ、くわしい物（detail）はスレッドに（塾長 2026/12/23：長くて見づらいため）。
      スレッドには「投稿する鍵」が要る：環境変数 SLACK_SALES_BOT_TOKEN（xoxb-…・chat:write）と SLACK_SALES_CHANNEL（チャンネルのID）。作り方は docs/SLACK_URIAGE.md。
      鍵が無い間・送れなかった時は、今までの Incoming Webhook で、detail を下の灰色の枠（長いと Slack が自動でたたむ）に入れて送る。それも断られたら、文だけで送る（売れた知らせを落とさない） */
export async function slackSales(text, x) {
  const say = t => ({ type: 'section', text: { type: 'mrkdwn', text: String(t).slice(0, 2900) } }), J = { 'Content-Type': 'application/json; charset=utf-8' };
  const top = x && x.top.map(l => (typeof l === 'object' ? { type: 'context', elements: [{ type: 'mrkdwn', text: l.small.slice(0, 1900) }] } : say(l)));
  const bot = env('SLACK_SALES_BOT_TOKEN'), ch = env('SLACK_SALES_CHANNEL');
  if (x && /^xoxb-/.test(bot) && ch) {
    const api = async b => { const r = await fetch('https://slack.com/api/chat.postMessage', { method: 'POST', headers: { ...J, Authorization: 'Bearer ' + bot }, body: JSON.stringify({ channel: ch, unfurl_links: false, ...b }) }), d = await r.json().catch(() => ({})); if (!d.ok) throw new Error(d.error || 'http' + r.status); return d; };
    let sent = null;
    try { sent = await api({ text, blocks: top }); } catch (e) { console.error('slack bot', e.message); }
    if (sent) { try { await api({ text: 'くわしい内訳', thread_ts: sent.ts, blocks: x.detail.map(say) }); } catch (e) { console.error('slack thread', e.message); } return true; }
  }
  const hook = env('SLACK_SALES_WEBHOOK_URL');
  if (!/^https:\/\/hooks\.slack\.com\/services\//.test(hook)) return false;
  const post = b => fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try {
    const r = await post(x ? { text, blocks: top, attachments: [{ color: '#d5dbe3', mrkdwn_in: ['text'], fallback: 'くわしい内訳', text: x.detail.join('\n\n') }] } : { text });
    if (x && r.status >= 400 && r.status < 500) { console.error('slack blocks', r.status); return (await post({ text })).status < 300; }
    return r.status < 300;
  } catch (e) { console.error('kyotsu slack', e.message); return false; }
}

async function token(ch) {
  const r = await fetch('https://api.line.me/oauth2/v3/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: ch, client_secret: env('KYOTSU_LINE_SECRET') }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error('token ' + r.status);
  return d.access_token;
}

/** 申込者の LINE に送る。返り値 { sent: 'off'|'test'|'live', ok, error? } */
export async function kyotsuLine(m, text, kind) {
  const conf = await setting('kyotsu_line', { mode: 'off' });
  if (!conf || !['test', 'live'].includes(conf.mode) || !conf.channel_id || !env('KYOTSU_LINE_SECRET')) return { sent: 'off', ok: true };
  const test = conf.mode === 'test';
  const to = test ? (conf.test_to || []) : [m.line_user_id].filter(Boolean);
  const body = test ? '【試し：' + (m.name || m.line_name || '') + 'さん宛て】\n' + text : text;
  let ok = true, error = null;
  try {
    const t = await token(conf.channel_id);
    for (const uid of to) {
      const r = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: uid, messages: [{ type: 'text', text: body.slice(0, 5000) }] }),
      });
      if (!r.ok) { ok = false; error = r.status + ' ' + (await r.text()).slice(0, 200); }
    }
  } catch (e) { ok = false; error = String(e.message || e).slice(0, 200); }
  try { await db('line_sends', { method: 'POST', body: JSON.stringify({ mode: conf.mode, person_id: null, sent_to: to.join(',').slice(0, 200), kind: 'kyotsu_' + kind, body, ok, error }) }); } catch { /* 記録できなくても続ける */ }
  return { sent: conf.mode, ok, error };
}

/** 講座が開いた時に本人へ送る文（自動の LINE と、Lステップから手で送る時の見本で同じもの） */
export function openedText(m) {
  return `${m.name || ''} さん\n\nお支払いを確認しました。ありがとうございます！\n「【超直前】共通テスト英語 可視化講座」が、今から全部見られます。\n\n▼ 講座はこちら（いつでも開けます）\n${URL_KYOTSU}\n\nいつものLINEでログインすると、そのまま講座が開きます。\n本番まで、いっしょに走りきりましょう。`;
}

/** 共通テスト講座ではないカード払い（申込番号がなく、金額も講座の値段と違う）。講座の話にせず、決済があったことだけ知らせる */
export async function cardPaidOther(info = {}) {
  await slackSales(`:credit_card: *クレジット決済がありました　+${yen(info.yen)}円*\n`
    + `名前・メール：${slackEsc(info.who || 'なし')}\n`
    + 'Stripe の入金一覧で、何の支払いかを確かめてください。');
}

/** 入金確認（カードの自動確認・スタッフの「入金確認」）のあとに呼ぶ。m が null なら「だれのかわからないカード払い」 */
export async function kyotsuOpened(m, info = {}) {
  if (!m) {
    await slackSales(':warning: 共通テスト講座：申込番号がわからないカード払いがありました\n'
      + `Stripe の入力：${slackEsc(info.no || 'なし')}　金額：${yen(info.yen)}円　名前・メール：${slackEsc(info.who)}\n`
      + 'Stripe の入金一覧で確かめて、講座ページの「スタッフ」→ 未入金 から、その人の「入金確認」を押してください → ' + URL_KYOTSU + '#staff');
    return;
  }
  const msg = openedText(m);
  const line = await kyotsuLine(m, msg, 'opened');
  // 売上の通知は「売上が確定した時」だけ（カードの決済完了・スタッフの振込確認）。形は家勉部と同じ（netlify/lib/uriage.mjs）
  const auto = line.sent === 'live' && line.ok, { tell } = await import('./uriage.mjs');
  await tell({ item: '共通テスト講座', yen: info.yen, name: m.name, grade: m.grade,
    todo: auto ? '' : 'LINEを1通送ってください（文はくわしい内訳に）',
    lines: ['申込番号　*' + slackEsc(m.app_no) + '*', '支払い　' + (info.card ? 'クレジットカード（講座は自動で開きました）' : '銀行振込（講座を開きました）'),
      auto ? '本人の LINE に「講座が開きました」を送りました' : (line.sent === 'live' ? 'LINE を自動で送れませんでした\n' : '') + `Lステップで *LINE名「${slackEsc(m.line_name)}」* を探して、この文を送ってください\n\`\`\`${slackEsc(msg)}\`\`\``],
    text: `共通テスト講座　+${yen(info.yen)}円　${slackEsc(m.name)} さん` },
  async () => (await db('kyotsu_members?select=report,paid_at&status=eq.paid&via=in.(apply,code)')).map(r => ({ name: '共通テスト講座', yen: Number(r.report && r.report.yen) || 0, at: r.paid_at })).filter(r => r.at), '共通テスト講座');
}
