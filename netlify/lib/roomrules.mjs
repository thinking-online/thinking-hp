/**
 * 自習室のルール（判定と LINE の知らせ）。データベースにも LINE にも触らない、ただの計算。
 * 同じ入力なら必ず同じ答えになるので、全部のパターンを前もって試せる（scripts/sim-room.mjs）。
 *
 * 1日の区切りは朝5時。深夜（0:00〜4:59）の自習は前の日に数える。
 * 迷ったら送らない：Zoom からの知らせが届いていない疑いがある時、休みの週、夜遅く（22:00〜7:00）は送らない。
 */
export const RULES = {
  dayStart: '05:00',   // 1日の区切り
  deadline: '21:00',   // 入室の締め切り
  nudgeAt: '20:30',    // まだ入っていない人に知らせる時刻
  minMinutes: 30,      // この分数いたら「積み上げた日」
  grace: 10,           // 抜けてもこの分数のうちに戻れば、つながっている扱い（通信の切れ・入り直し）
  quietFrom: '22:00',  // この時刻から朝までは送らない
  quietTo: '07:00',
  returnWindow: 30,    // 戻る知らせで示す「◯時◯分までに戻ろう」の長さ
  lateLead: 30,        // 「遅れて入る」連絡がある日は、その時刻のこの分数前に知らせる
  maxPerDay: 2,        // 1人1日に送る数の上限
  longSession: 300,    // 1回のつながりがこの分数を超えたら、先生が確かめる印を付ける（つないだまま寝た・抜けた知らせが来ない）
};

const MIN = 60e3;
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const fmt = t => { const d = new Date(t + 9 * 3600e3); return d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };

/** その自習日（YYYY-MM-DD）の、日本時間の時刻 → ミリ秒。'21:00' はその日、'01:00' は翌日の深夜 */
export function at(day, time, R = RULES) {
  const base = Date.parse(day + 'T00:00:00+09:00');
  let m = hm(time); if (m < hm(R.dayStart)) m += 24 * 60;
  return base + m * MIN;
}

/** 出入り（重なり・入り直しを合わせる）→ その日の中の区間 */
function spans(sessions, day, now, R) {
  const a0 = at(day, R.dayStart, R), a1 = a0 + 24 * 60 * MIN;
  const xs = sessions.map(s => [Math.max(+new Date(s.join), a0), Math.min(s.leave ? +new Date(s.leave) : now, a1, now)])
    .filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of xs) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
}

/**
 * ある時刻（now）での、その日の状態と、今送るべき知らせ。
 * sessions: [{join, leave|null}]  excuse: null | {kind:'off'} | {kind:'late', time:'22:00'}
 * sent: その日にもう送った知らせの種類 ['nudge', 'return']
 * opts: { holiday, unsure }  unsure = Zoom の知らせが届いていない疑い
 */
export function evaluate({ day, sessions, excuse = null, sent = [], now, holiday = false, unsure = false }, R = RULES) {
  const sp = spans(sessions, day, now, R);
  const total = Math.floor(sp.reduce((n, [a, b]) => n + (b - a), 0) / MIN);
  const raw = sessions.filter(s => !s.leave || +new Date(s.leave) > +new Date(s.join));
  const isIn = raw.some(s => !s.leave && +new Date(s.join) <= now);
  const first = sp.length ? sp[0][0] : null;
  const lastLeave = !isIn && sp.length ? sp[sp.length - 1][1] : null;
  const deadline = excuse && excuse.kind === 'late' ? at(day, excuse.time, R) : at(day, R.deadline, R);

  let status;
  if (holiday) status = '休みの週';
  else if (excuse && excuse.kind === 'off') status = 'お休み（連絡あり）';
  else if (first == null) status = now >= deadline ? '未入室' : 'まだ';
  else if (first > deadline) status = '遅れて入室';
  else if (total >= R.minMinutes) status = '積み上げ';
  else status = '短い';
  const check = sp.some(([a, b]) => b - a > R.longSession * MIN);

  const send = [];
  const quiet = (() => { const m = (new Date(now + 9 * 3600e3).getUTCHours() * 60 + new Date(now + 9 * 3600e3).getUTCMinutes()); return m >= hm(R.quietFrom) || m < hm(R.quietTo); })();
  const can = !holiday && !(excuse && excuse.kind === 'off') && !unsure && !quiet && sent.length < R.maxPerDay;

  // 1. まだ入っていない（20:30。遅れる連絡がある日は、その時刻の30分前）
  const nudgeAt = excuse && excuse.kind === 'late' ? deadline - R.lateLead * MIN : at(day, R.nudgeAt, R);
  if (can && !sent.includes('nudge') && first == null && !isIn && now >= nudgeAt && now < deadline) {
    send.push({ kind: 'nudge', text: '入室の締め切りは' + fmt(deadline) + '。今日の分、ここから始めよう' });
  }
  // 2. 入ったのに、30分に届かないまま抜けた（10分待って戻らなければ）
  if (can && !sent.includes('return') && !send.length && lastLeave && total < R.minMinutes && first <= deadline && now >= lastLeave + R.grace * MIN) {
    const need = R.minMinutes - total;
    const latest = at(day, R.quietFrom, R) - need * MIN;            // 夜遅くになる前に届く、いちばん遅い戻り
    const by = Math.min(now + R.returnWindow * MIN, latest);
    if (by >= now + 5 * MIN) send.push({ kind: 'return', text: '今日はあと' + need + '分で積み上げ。' + fmt(by) + 'までに戻ろう' });
  }
  return { status, total, isIn, check, send };
}

/** 1日を1分ずつ進めて、いつ何を送るかを全部出す（試すため） */
export function simulate({ day, sessions, excuse, holiday, unsureAt = [] }, R = RULES) {
  const a0 = at(day, R.dayStart, R), sent = [], log = [];
  for (let t = a0; t < a0 + 24 * 60 * MIN; t += MIN) {
    const unsure = unsureAt.some(([a, b]) => t >= at(day, a, R) && t < at(day, b, R));
    const r = evaluate({ day, sessions: sessions.filter(s => +new Date(s.join) <= t).map(s => ({ join: s.join, leave: s.leave && +new Date(s.leave) <= t ? s.leave : null })), excuse, sent, now: t, holiday, unsure }, R);
    for (const m of r.send) { sent.push(m.kind); log.push(fmt(t) + ' ' + m.text); }
  }
  const end = evaluate({ day, sessions, excuse, sent, now: a0 + 24 * 60 * MIN - MIN, holiday }, R);
  return { status: end.status, total: end.total, check: end.check, messages: log };
}
