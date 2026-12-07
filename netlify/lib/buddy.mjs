/**
 * シンクのひとこと（毎晩つくる）
 *
 * 1. 生徒ごとに、本当の記録（課題・自習室・志望校）をプログラムで分析して「事実」を出す（AI は使わない）
 *    例：「この4週、火曜日の達成率は40%で、ほかの日（平均78%）より低い」「自習室に入るのはたいてい20時台」
 * 2. その事実だけを Haiku に渡して、場面（朝・昼・夜・深夜・自習室にいる時・全部終えた後）ごとのひとことを作らせる
 * 3. 決まり（長さ・飾りなし・事実にない数字を使わない）に合わないひとことは捨てる
 * 4. buddy_lines に置く。アプリを開いた時はそれを出すだけなので、何回開いてもお金は増えない
 *
 * 1人1日1回・Haiku で約0.05円。小テストの点数は、記録する仕組みができたらここに足す。
 */
import Anthropic from '@anthropic-ai/sdk';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from './db.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
const MODEL = 'claude-haiku-5-5';
const DOW = ['日', '月', '火', '水', '木', '金', '土'];
export const SLOTS = ['morning', 'day', 'evening', 'night', 'room', 'done'];

/* ---------- 日付（日本時間） ---------- */
const J = 9 * 3600e3;
export const jday = (d = new Date()) => new Date(+new Date(d) + J).toISOString().slice(0, 10);
const jhour = d => new Date(+new Date(d) + J).getUTCHours();
const dow = ymd => new Date(ymd + 'T00:00:00Z').getUTCDay();
const addD = (ymd, n) => new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
const diffD = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400e3);
const pct = (d, t) => Math.round(d / t * 100);

/* ---------- 合図（毎晩の自動実行から裏の関数を呼ぶ時の署名） ---------- */
const key = () => { const k = env('PORTAL_SECRET') || env('SUPABASE_SECRET_KEY'); if (!k) throw new Error('buddy: 署名の鍵がない'); return k; };
export const sign = day => createHmac('sha256', key()).update('buddy:' + day).digest('base64url').slice(0, 32);
export function okSig(day, sig) {
  const a = Buffer.from(sign(day)), b = Buffer.from(String(sig || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ---------- 1. 分析（AI なし） ---------- */
export async function analyze(pid, day) {
  const from = addD(day, -28), mon = addD(day, -((dow(day) + 6) % 7));
  const [st, tg, tasks, room] = await Promise.all([
    db('students?select=grade,membership,enrolled_at,people!students_person_id_fkey(name)&person_id=eq.' + pid),
    db('targets?select=rank,university,exam_date&student_id=eq.' + pid + '&order=rank&limit=3'),
    db('tasks?select=day,subject,title,minutes,done_at&mine=is.false&student_id=eq.' + pid + '&day=gte.' + from + '&day=lte.' + addD(mon, 6) + '&order=day,sort&limit=3000'),
    db('room_sessions?select=joined_at,left_at&student_id=eq.' + pid + '&joined_at=gte.' + encodeURIComponent(new Date(Date.parse(addD(day, -56) + 'T00:00:00+09:00')).toISOString()) + '&order=joined_at&limit=3000'),
  ]);
  const s = st[0] || {};
  const given = ((s.people && s.people.name) || '').trim().split(/\s+/).pop() || '';
  const F = [];      // 事実（AI に渡す）
  const W = DOW[dow(day)];

  // 志望校
  const ex = tg.filter(t => t.exam_date && t.exam_date >= day);
  if (ex.length) { const t = ex[0]; F.push('第' + t.rank + '志望の' + t.university + 'の試験まで、あと' + diffD(t.exam_date, day) + '日'); }

  // 今日の課題
  const T0 = tasks.filter(t => t.day === day);
  if (T0.length) {
    const subs = [...new Set(T0.map(t => t.subject).filter(Boolean))];
    const mins = T0.reduce((a, t) => a + (t.minutes || 0), 0);
    F.push('今日の課題は' + T0.length + '個（' + subs.join('・') + '）' + (mins ? '、合わせて約' + mins + '分' : ''));
    F.push('今日の最初の課題は' + T0[0].subject + '「' + String(T0[0].title || '').slice(0, 24) + '」');
  }
  // きのう
  const Y = tasks.filter(t => t.day === addD(day, -1));
  if (Y.length) F.push('きのうの課題は' + Y.length + '個中' + Y.filter(t => t.done_at).length + '個終わった');
  // 今週（月曜から）
  const WK = tasks.filter(t => t.day >= mon && t.day <= addD(mon, 6));
  if (WK.length) {
    const d = WK.filter(t => t.done_at).length, need = Math.max(0, Math.ceil(WK.length * 0.8) - d);
    F.push('今週の課題は全部で' + WK.length + '個、いま' + d + '個終わっている' + (need ? '（80%まであと' + need + '個）' : '（80%はもう達成）'));
  }
  // 過去4週（きのうまで）
  const P = tasks.filter(t => t.day >= from && t.day < day);
  if (P.length >= 8) {
    const all = pct(P.filter(t => t.done_at).length, P.length);
    // 週ごとの達成率（古い順）
    const wr = [];
    for (let w = 4; w >= 1; w--) { const a = addD(mon, -7 * w), b = addD(a, 6), x = P.filter(t => t.day >= a && t.day <= b); if (x.length >= 3) wr.push(pct(x.filter(t => t.done_at).length, x.length)); }
    if (wr.length >= 2) F.push('ここ' + wr.length + '週の課題の達成率は、古い順に' + wr.join('%→') + '%');
    // 曜日の傾向
    const by = {};
    P.forEach(t => { const k = dow(t.day); (by[k] = by[k] || { t: 0, d: 0, days: new Set() }); by[k].t++; if (t.done_at) by[k].d++; by[k].days.add(t.day); });
    const ok = Object.entries(by).filter(([, v]) => v.t >= 4 && v.days.size >= 2).map(([k, v]) => ({ k: +k, r: pct(v.d, v.t) }));
    if (ok.length >= 3) {
      const lo = ok.reduce((a, b) => b.r < a.r ? b : a), hi = ok.reduce((a, b) => b.r > a.r ? b : a);
      const rest = ok.filter(x => x.k !== lo.k), avg = Math.round(rest.reduce((a, x) => a + x.r, 0) / rest.length);
      if (avg - lo.r >= 15) F.push('この4週、' + DOW[lo.k] + '曜日の課題の達成率は' + lo.r + '%で、ほかの曜日（平均' + avg + '%）より低い' + (lo.k === dow(day) ? '。今日がその' + W + '曜日' : ''));
      if (hi.r - all >= 10 && hi.k === dow(day)) F.push(W + '曜日は課題がよく進む曜日（この4週の達成率' + hi.r + '%）');
    }
    // 科目の傾向（2週間）
    const Q = P.filter(t => t.day >= addD(day, -14)), bs = {};
    Q.forEach(t => { if (!t.subject) return; (bs[t.subject] = bs[t.subject] || { t: 0, d: 0 }); bs[t.subject].t++; if (t.done_at) bs[t.subject].d++; });
    const sv = Object.entries(bs).filter(([, v]) => v.t >= 3).map(([k, v]) => ({ k, r: pct(v.d, v.t) }));
    if (sv.length >= 2 && Q.length) {
      const all2 = pct(Q.filter(t => t.done_at).length, Q.length), lo = sv.reduce((a, b) => b.r < a.r ? b : a), hi = sv.reduce((a, b) => b.r > a.r ? b : a);
      if (all2 - lo.r >= 20) F.push('この2週間、' + lo.k + 'の課題の達成率は' + lo.r + '%で、科目の中でいちばん低い');
      if (hi.r >= 90 && hi.k !== lo.k) F.push('この2週間、' + hi.k + 'の課題は' + hi.r + '%終わっている');
    }
    // 残っている前の日の課題
    const left = P.filter(t => !t.done_at && t.day >= addD(day, -7));
    if (left.length >= 2) {
      const c = {}; left.forEach(t => { c[t.subject] = (c[t.subject] || 0) + 1; });
      const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      F.push('この7日で終わっていない課題が' + left.length + '個ある（いちばん多いのは' + top[0] + 'の' + top[1] + '個）');
    }
    // 終わらせる時間帯
    const hs = P.filter(t => t.done_at && t.day >= addD(day, -14)).map(t => jhour(t.done_at)).map(h => h < 4 ? h + 24 : h).sort((a, b) => a - b);
    if (hs.length >= 5) F.push('課題を終わらせる時間は、たいてい' + (hs[hs.length >> 1] % 24) + '時ごろ');
    // 続いている日数
    let run = 0;
    for (let i = 1; i <= 28; i++) { const x = P.filter(t => t.day === addD(day, -i)); if (!x.length) continue; if (x.some(t => t.done_at)) run++; else break; }
    if (run >= 3) F.push('課題を1つ以上終わらせた日が' + run + '日続いている');
  }

  // 自習室（古い記録も含む）
  if (room.length) {
    const days = room.map(r => jday(r.joined_at));
    const uniq = a => [...new Set(a)];
    const d4 = uniq(days.filter(x => x >= addD(day, -28) && x < day)).length, p4 = uniq(days.filter(x => x < addD(day, -28))).length;
    if (d4 || p4) F.push('この4週で自習室に来たのは' + d4 + '日（その前の4週は' + p4 + '日）');
    const hrs = room.map(r => jhour(r.joined_at)), cnt = {};
    hrs.forEach(h => { cnt[h] = (cnt[h] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    if (room.length >= 4 && top[1] / room.length >= 0.25) F.push('自習室に入るのは、たいてい' + top[0] + '時台（この8週で' + top[1] + '回）');
    const dd = uniq(days.filter(x => x < day)).filter(x => dow(x) === dow(day)).length;
    if (dd >= 3) F.push(W + '曜日はよく自習室に来ている（この8週で' + dd + '回）');
    const past = uniq(days.filter(x => x < day)).sort();
    if (past.length) {
      const ago = diffD(day, past[past.length - 1]);
      F.push(ago === 1 ? 'きのうも自習室に来た' : '最後に自習室に来たのは' + ago + '日前');
      let r = 0; for (let i = 1; i <= 56; i++) { if (past.includes(addD(day, -i))) r++; else break; }
      if (r >= 3) F.push('自習室に' + r + '日続けて来ている');
    }
    const m7 = room.filter(r => r.left_at && jday(r.joined_at) >= addD(day, -7) && jday(r.joined_at) < day)
      .reduce((a, r) => { const m = (Date.parse(r.left_at) - Date.parse(r.joined_at)) / 60e3; return a + (m > 0 && m < 1440 ? m : 0); }, 0);
    if (m7 >= 30) F.push('この7日の自習室は、合わせて約' + Math.round(m7 / 60) + '時間');
  }
  // 自習室プラン（自習室だけ使う人）：毎日の継続（30分以上いた日。月〜日で1日までは休んでもつながる）
  const isRoom = s.membership === 'room';
  if (isRoom) {
    const start = [s.enrolled_at ? jday(s.enrolled_at) : '', '2026-12-07'].sort().pop();
    const M = {};
    room.forEach(r => { if (!r.left_at) return; const d = jday(r.joined_at), m = (Date.parse(r.left_at) - Date.parse(r.joined_at)) / 60e3; if (m > 0 && m < 1440) M[d] = (M[d] || 0) + m; });
    const ok = d => (M[d] || 0) >= 30, monOf = d => addD(d, -((dow(d) + 6) % 7));
    let n = 0, d = addD(day, -1); const used = {};
    while (d >= start) { if (ok(d)) n++; else { const w = monOf(d); if (used[w]) break; used[w] = 1; } d = addD(d, -1); }
    if (n >= 1) F.push('自習室に30分以上いた日の連続が、きのうまでで' + n + '日（今日も30分いれば' + (n + 1) + '日連続）');
    else F.push('自習室の連続はまだ0日（今日30分いれば1日目）');
    const y = M[addD(day, -1)] || 0;
    if (y >= 1) F.push('きのうは自習室に' + (y >= 60 ? Math.floor(y / 60) + '時間' + (Math.round(y % 60) ? Math.round(y % 60) + '分' : '') : Math.round(y) + '分') + 'いた');
    const mon = monOf(day); let miss = 0;
    for (let x = mon; x < day; x = addD(x, 1)) if (x >= start && !ok(x)) miss++;
    F.push(miss ? '今週のおやすみ（1日まで休んでも連続が切れない）は、もう使った' : '今週のおやすみ（1日まで休んでも連続が切れない）は、まだ使っていない');
  }
  return { given, grade: s.grade || '', dowJ: W, facts: F, room: isRoom, rich: F.filter(f => !/^第\d志望/.test(f)).length };
}

/* ---------- 2. ひとことを作る（Haiku） ---------- */
const SYSTEM = `あなたはオンライン塾 THINKING の塾生アプリにいる相棒キャラ「シンク」です。大学受験を目指す生徒の、いちばん近くで毎日を見ている友だちのような存在です。
生徒の記録を分析した事実をもとに、アプリを開いた瞬間に吹き出しで出る「ひとこと」を書きます。目標は、読んだ生徒が「よく見てくれてる」と感じて、次の小さな一歩を踏み出せること。`;

function prompt(A, day) {
  if (A.room) return promptRoom(A, day);
  return `日付：${day}（${A.dowJ}曜日）
学年：${A.grade || '不明'}

## 分析（本当の記録から出した事実。これ以外の数字・出来事・予定は使わない）
${A.facts.map(f => '- ' + f).join('\n')}

## 作るもの
場面ごとのひとこと。
- morning：朝（4〜11時）に開いた時。2つ
- day：昼（11〜17時）に開いた時。2つ
- evening：夕方〜夜（17〜23時）に開いた時。2つ
- night：深夜（23〜4時）に開いた時。1つ
- room：いま自習室にいる時。1つ
- done：今日の課題を全部終えた後。1つ

## 決まり
- 1つ20〜34文字。吹き出しで一瞬で読める長さ。言いたいことは1つだけ、数字は多くても1つ。
- 友だちのような短い話し言葉（〜だね、〜しよう）。敬語は使わない。
- 事実を並べるだけにしない。「傾向 → だから今こうしよう」か「できたことを具体的に認める」のどちらかの形にする。
- 理屈が通ることだけ書く。事実と事実を無理につなげない。
- 事実にない科目名・教材名は書かない。
- 説教しない。責めない。「〜しなきゃ」「サボ」のような言い方はしない。
- あいさつ（おはよう等）と名前は書かない（画面が先に付ける）。
- 絵文字・記号の飾り（★♪、！の連続）・アスタリスクは使わない。
- 場面に合わせる：
  - morning：今日の始め方。いちばん小さな最初の1個を示す
  - day：昼のすきま時間に1個進める
  - evening：夜の過ごし方（自習室に入る時間帯・課題を終える時間帯の傾向が使える）
  - night：課題を急かさない。休むことと、明日の最初の1個
  - room：いま自習室に入ったところ。来たことを認めて、最初の1個を示す（「3日ぶり」のような言い方はよい）
  - done：今日の分を全部終えた瞬間。認めて、続いている日数などで気持ちよく締める
- 同じ事実を何度も使い回さない。使える事実が足りない場面は、少なくてよい（空の配列でよい）。

## よい例（言い回しはまねしない）
- 火曜は課題が止まりやすい日。朝のうちに英語を1個だけ
- 9日続いてる。今日の1個目で10日目だよ
- 3日ぶりの自習室だね。まずネクステから片付けよう
## よくない例
- きのう5個中3個終えたね。今日の6個、約150分の中でまず英語から（数字の詰め込みすぎ）
- 火曜の41%をひとつ超えた、いい流れ（意味が通らない）
- 今日もがんばろう（だれにでも言える）

## 出力
JSON だけ：{"morning":["…","…"],"day":["…","…"],"evening":["…","…"],"night":["…"],"room":["…"],"done":["…"]}`;
}

// 自習室プラン（やること・小テストのない、自習室だけ使う人）向け
function promptRoom(A, day) {
  return `日付：${day}（${A.dowJ}曜日）
この生徒は「自習室プラン」です。THINKINGのオンライン自習室（Zoom）だけを使っています。やること・課題・小テストはありません。
毎日の目標は「自習室に30分以上いること」。30分いるとその日はクリアで、連続の日数がふえます。月〜日の1週間で、1日までは休んでも連続は切れません。

## 分析（本当の記録から出した事実。これ以外の数字・出来事・予定は使わない）
${A.facts.map(f => '- ' + f).join('\n')}

## 作るもの
場面ごとのひとこと。
- morning：朝（4〜11時）に開いた時。2つ
- day：昼（11〜17時）に開いた時。2つ
- evening：夕方〜夜（17〜23時）に開いた時。2つ
- night：深夜（23〜4時）に開いた時。1つ
- room：いま自習室に入ったところ。1つ
- done：今日の自習室が30分をこえて、今日がクリアになった後。1つ

## 決まり
- 1つ20〜34文字。吹き出しで一瞬で読める長さ。言いたいことは1つだけ、数字は多くても1つ。
- 友だちのような短い話し言葉（〜だね、〜しよう）。敬語は使わない。
- やること・課題・小テスト・科目・教材の話はしない。自習室に来ること・いた時間・連続の日数・おやすみの話だけ。
- 今日の自習時間はまだ分からないので、今日の時間を書かない（done でも、きのうまでの事実か連続の日数で締める）。
- 説教しない。責めない。「〜しなきゃ」「サボ」のような言い方はしない。おやすみを使うことも責めない。
- あいさつ（おはよう等）と名前は書かない（画面が先に付ける）。
- 絵文字・記号の飾り（★♪、！の連続）・アスタリスクは使わない。
- 場面に合わせる：
  - morning／day：今日のどこで30分を取るか。小さく始める
  - evening：夜に入るきっかけ。連続がかかっている日はそれを使ってよい
  - night：急かさない。おやすみが残っていれば休んでもいいこと、あしたの30分
  - room：来たことを認める。まず30分
  - done：今日のクリアを認めて、連続の日数で気持ちよく締める
- 使える事実が足りない場面は、少なくてよい（空の配列でよい）。

## よい例（言い回しはまねしない）
- 5日連続中。今日も30分だけ、顔を出そう
- きのうは2時間いたね。今日は最初の30分から
- おやすみはまだ使ってない。今日は休んでも大丈夫
## よくない例
- 今日もがんばろう（だれにでも言える）
- 英単語を100個やろう（自習室プランに課題はない）

## 出力
JSON だけ：{"morning":["…","…"],"day":["…","…"],"evening":["…","…"],"night":["…"],"room":["…"],"done":["…"]}`;
}

const z2h = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
export function clean(raw, A) {
  const base = (z2h(A.facts.join(' ')).match(/\d+/g) || []);
  const nums = new Set(base.concat(base.map(n => String(+n + 1))));   // 「9日続いてる → 今日で10日目」は許す
  nums.add('1');                                                        // 「1個だけ」は小さな一歩の言い方
  if (A.room) nums.add('30');                                           // 自習室プランの「30分」
  const facts = A.facts.join(' ');
  const SUBJ = /英語|英文法|英単語|長文|数学|数[IⅠ12ⅡAB]|国語|現代文|現文|古文|漢文|物理|化学|生物|地学|日本史|世界史|地理|政経|政治|倫理|公共|情報|小論文/g;
  const seen = new Set(), out = {};
  for (const k of SLOTS) {
    out[k] = [];
    for (let t of (Array.isArray(raw && raw[k]) ? raw[k] : []).slice(0, 3)) {
      if (typeof t !== 'string') continue;
      t = z2h(t).replace(/\s+/g, ' ').trim();
      if (A.given && t.startsWith(A.given)) t = t.slice(A.given.length).replace(/^[、,。！!\s]+/, '');
      const n = [...t].length;
      if (n < 8 || n > 40) continue;
      if (/^(おはよ|こんにち|こんばん|やあ|ねえ)/.test(t)) continue;
      if (/[*＊#`★☆♪♡]|[!！]{2,}|\p{Extended_Pictographic}|サボ|しなきゃ|ダメ/u.test(t)) continue;
      if ((t.match(/\d+/g) || []).some(x => !nums.has(x))) continue;   // 事実にない数字は使わない
      if ((t.match(SUBJ) || []).some(x => !facts.includes(x))) continue;   // 事実にない科目は使わない
      if (seen.has(t)) continue;
      seen.add(t); out[k].push(t);
    }
  }
  return out;
}

function client() {
  const own = env('THINKING_ANTHROPIC_KEY');
  return own ? { c: new Anthropic({ apiKey: own, baseURL: 'https://api.anthropic.com' }), route: 'own' } : { c: new Anthropic(), route: 'gateway' };
}
function parseJson(t) {
  const s = String(t || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(s); } catch { /* 次へ */ }
  const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a >= 0 && z > a) { try { return JSON.parse(s.slice(a, z + 1)); } catch { /* だめ */ } }
  return null;
}

export async function makeLines(pid, day, A) {
  let { c, route } = client();
  // Haiku 5.5 はふだん考えてから答える。考えすぎないよう low にし、答えの形（JSON）は決めておく
  const schema = { type: 'object', additionalProperties: false, required: SLOTS, properties: Object.fromEntries(SLOTS.map(k => [k, { type: 'array', items: { type: 'string' } }])) };
  const params = { model: MODEL, max_tokens: 8000, system: SYSTEM, messages: [{ role: 'user', content: prompt(A, day) }],
    thinking: { type: 'adaptive' }, output_config: { effort: 'low', format: { type: 'json_schema', schema } } };
  let msg;
  try { msg = await c.messages.create(params); }
  catch (e) {
    if (route === 'own' && (e.status === 401 || e.status === 403) && env('ANTHROPIC_API_KEY')) { c = new Anthropic(); route = 'gateway-fallback'; msg = await c.messages.create(params); }
    else throw e;
  }
  const u = msg.usage || {};
  await db('ai_calls', { method: 'POST', body: JSON.stringify({
    person_id: pid, kind: 'json', route, task: 'line', model: msg.model, stop_reason: msg.stop_reason,
    input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0,
  }) }).catch(e => console.error('buddy log', e.message));
  const text = (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  return { lines: clean(parseJson(text), A), model: msg.model, raw: text.slice(0, 3000), stop: msg.stop_reason, usage: { in: u.input_tokens, out: u.output_tokens } };
}

/* ---------- 3. 1人分・全員分 ---------- */
export async function runOne(pid, day, force = false) {
  if (!force) {
    const have = await db('buddy_lines?select=student_id&student_id=eq.' + pid + '&day=eq.' + day);
    if (have.length) return 'skip';
  }
  const A = await analyze(pid, day);
  if (A.rich < (A.room ? 1 : 2)) return 'thin';      // 記録が少ない子は、画面のプログラムのひとことだけにする（AI は呼ばない）
  const { lines, model } = await makeLines(pid, day, A);
  if (!SLOTS.some(k => lines[k].length)) return 'empty';
  await db('buddy_lines', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ student_id: pid, day, lines, facts: A.facts, model }) });
  return 'ok';
}

export async function runAll(day = jday(), { force = false, only = null } = {}) {
  const st = await db('students?select=person_id&status=eq.enrolled' + (only ? '&person_id=eq.' + only : ''));
  const log = {}, q = st.map(s => s.person_id);
  const worker = async () => {
    while (q.length) {
      const pid = q.shift();
      try { log[pid] = await runOne(pid, day, force); }
      catch (e) { log[pid] = 'error: ' + (e.status || '') + ' ' + String(e.message).slice(0, 120); }
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  // 古いひとことは10日で消す
  await db('buddy_lines?day=lt.' + addD(day, -10), { method: 'DELETE' }).catch(() => {});
  return log;
}
