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

/** text … ふつうの文（blocks がある時は、電話の通知などに出る短い文）。blocks … Slack の並び（netlify/lib/uriage.mjs）。並びが断られた時は、文だけで送り直す（売れた知らせを落とさない） */
export async function slackSales(text, blocks) {
  const hook = env('SLACK_SALES_WEBHOOK_URL');
  if (!/^https:\/\/hooks\.slack\.com\/services\//.test(hook)) return;
  const post = b => fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try { const r = await post(blocks ? { text, blocks } : { text }); if (blocks && r.status >= 400 && r.status < 500) { console.error('slack blocks', r.status); await post({ text }); } }
  catch (e) { console.error('kyotsu slack', e.message); }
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
  // 売上の通知は「売上が確定した時」だけ（カードの決済完了・スタッフの振込確認）。累計と今日の分も添える
  let sum = null;
  try {
    const rows = await db('kyotsu_members?select=report,paid_at&status=eq.paid&via=in.(apply,code)');
    const day = t => new Date(Date.parse(t) + 9 * 3600e3).toISOString().slice(0, 10), today = day(new Date().toISOString());
    sum = { n: 0, yen: 0, tn: 0, tyen: 0 };
    for (const r of rows) {
      const y = Number(r.report && r.report.yen) || 0;
      sum.n++; sum.yen += y;
      if (r.paid_at && day(r.paid_at) === today) { sum.tn++; sum.tyen += y; }
    }
  } catch { /* 数えられなくても送る */ }
  await slackSales(`:moneybag: *共通テスト講座｜売れました！　+${yen(info.yen)}円*\n`
    + `${slackEsc(m.name)} さん（${slackEsc(m.grade)}）・申込番号 ${slackEsc(m.app_no)}・${info.card ? 'クレジットカード' : '銀行振込'}\n`
    + (sum ? `:chart_with_upwards_trend: 累計 *${sum.n}件　${yen(sum.yen)}円*　（今日 ${sum.tn}件　${yen(sum.tyen)}円）\n` : '')
    + (info.card ? '講座は自動で開きました。\n' : '講座を開きました。\n')
    + (line.sent === 'live' && line.ok ? '本人の LINE に「講座が開きました」を送りました'
      : (line.sent === 'test' && line.ok ? '（試しの送信：スタッフにだけ届きました）\n' : line.sent === 'live' ? 'LINE を自動で送れませんでした。\n' : '')
        + `:point_right: Lステップで *LINE名「${slackEsc(m.line_name)}」* を探して、下の文を送ってください\n\`\`\`${slackEsc(msg)}\`\`\``));
}
