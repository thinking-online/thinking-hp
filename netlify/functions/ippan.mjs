/**
 * 一般生ポータル（/app/ippan/）の受け口 — POST /.netlify/functions/ippan
 *
 * 塾生のログイン（auth-line・session.mjs）とは別。通行証も別（netlify/lib/ippan-session.mjs）。
 * 台帳 ippan_members の形は docs/SYSTEM_MAP.md の 3.「人の台帳」。people などの塾生の表は読まない・書かない。
 *
 * だれでも
 *   { op: 'login', idToken }   → { status: 'ok', session, expiresAt, me }
 *                                 { status: 'stopped' } … 先生が止めた人
 *                                 { status: 'error', error } … LINE がトークンを断った等（画面はログインし直す）
 * ログインした人（通行証）
 *   { op: 'me' }                              → { me }
 *   { op: 'profile', nickname?, grade?, target?, answers?, done? } → { me }   done: true で「はじめの質問を終えた」
 *     answers = { track?, focus?, from?: [] } … はじめのアンケートの答え（選べる言葉は ANSWERS）。来た分だけ前の答えに重ねる
 *
 * me = { nickname, lineName, picture, grade, target, onboarded, juku }
 */
import { AuthError } from '../lib/session.mjs';
import { verifyIppanLineToken, issueIppanSession, verifyIppanSession } from '../lib/ippan-session.mjs';
import { db } from '../lib/db.mjs';

const json = (d, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
export const GRADES = ['中学生', '高1', '高2', '高3', '既卒', 'その他'];
const COLS = 'id,nickname,line_name,picture,grade,target,onboarded_at,person_id,stopped,answers';
// はじめのアンケートで選べる言葉（画面 /app/ippan/ の Q と同じにする）。ここに無い言葉は入れない
export const ANSWERS = {
  track: ['文系', '理系', 'まだ決めていない'],
  focus: ['単語・熟語', '長文読解', '文法', '英作文', 'リスニング', 'まだわからない'],
  from: ['YouTube', 'X（Twitter）', 'Instagram', 'TikTok', '友だち・先輩', '学校・塾の先生', '検索', 'その他'],
};

export function meOf(r) {
  return {
    nickname: r.nickname || '', lineName: r.line_name || '', picture: r.picture || '',
    grade: r.grade || '', target: r.target || '', onboarded: !!r.onboarded_at, juku: !!r.person_id,
  };
}

async function upsertByLine(line) {
  // 1人1行：同じ LINE の番号なら同じ行（名前と写真だけ新しくする。呼び名・学年などは消さない）
  const rows = await db('ippan_members?on_conflict=ou_line_id&select=' + COLS, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ ou_line_id: line.lineUserId, line_name: clean(line.name, 100), picture: clean(line.picture, 500), last_seen_at: new Date().toISOString() }),
  });
  return rows && rows[0];
}

async function readMe(id) {
  const rows = await db('ippan_members?select=' + COLS + '&id=eq.' + encodeURIComponent(id));
  return rows && rows[0];
}

export function profilePatch(b) {
  const p = {};
  if ('nickname' in b) p.nickname = clean(b.nickname, 20);
  if ('grade' in b) { const g = clean(b.grade, 10); if (g && !GRADES.includes(g)) throw new AuthError('bad_grade'); p.grade = g; }
  if ('target' in b) p.target = clean(b.target, 60);
  if (b.done) p.onboarded_at = new Date().toISOString();
  return p;
}

// アンケートの答え：決まった言葉だけを残す（知らない言葉・知らない問いは黙って捨てる）
export function answersPatch(a, prev) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const out = Object.assign({}, prev && typeof prev === 'object' ? prev : {});
  let n = 0;
  for (const k of Object.keys(ANSWERS)) {
    if (!(k in a)) continue;
    if (k === 'from') { const v = (Array.isArray(a[k]) ? a[k] : []).map(x => clean(x, 20)).filter(x => ANSWERS.from.includes(x)); out.from = [...new Set(v)]; }
    else { const v = clean(a[k], 20); if (v && !ANSWERS[k].includes(v)) continue; out[k] = v; }
    n++;
  }
  return n ? out : null;
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('', { status: 405 });
  let b = {};
  try { b = (await req.json()) || {}; } catch { /* 下で断る */ }
  try {
    if (b.op === 'login') {
      const line = await verifyIppanLineToken(b.idToken);
      const r = await upsertByLine(line);
      if (!r) throw new Error('upsert');
      if (r.stopped) return json({ status: 'stopped' });
      const s = issueIppanSession(r.id);
      return json({ status: 'ok', session: s.token, expiresAt: s.expiresAt, me: meOf(r) });
    }
    const who = verifyIppanSession(req.headers.get('authorization'));
    const r = await readMe(who.id);
    if (!r || r.stopped) return json({ error: 'relogin' }, 401);
    if (b.op === 'me') return json({ me: meOf(r) });
    if (b.op === 'profile') {
      const p = profilePatch(b);
      const ans = answersPatch(b.answers, r.answers);
      if (ans) p.answers = ans;
      if (!Object.keys(p).length) return json({ me: meOf(r) });
      const rows = await db('ippan_members?id=eq.' + encodeURIComponent(r.id) + '&select=' + COLS, {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(p),
      });
      return json({ me: meOf(rows[0]) });
    }
    return json({ error: 'bad_op' }, 400);
  } catch (e) {
    if (e instanceof AuthError || e.code) {
      const auth = ['no_token', 'line_rejected', 'no_session', 'bad_session', 'expired'].includes(e.code);
      return json({ status: 'error', error: e.code }, auth ? 401 : 400);
    }
    console.error('ippan', e);
    return json({ status: 'error', error: 'server' }, 500);
  }
};
