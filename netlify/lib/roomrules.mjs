/**
 * 自習室のルール（判定と LINE の知らせ）。データベースにも LINE にも触らない、ただの計算。
 * 同じ入力なら必ず同じ答えになるので、全部のパターンを前もって試せる（node scripts/sim-room.mjs）。
 *
 * ルール
 *   - Boost：毎日 21:00〜22:00、全員参加
 *       遅刻   … 21:05 を過ぎて入った
 *       途中退室 … 1回で10分を超えて抜けた／抜けた時間が合わせて20分を超えた／21:55 より前に抜けて戻らなかった
 *       2分以内の抜けは数えない（通信の切れ・入り直し・スマホからパソコンへの持ちかえ）
 *   - 積み上げ：その日（朝5時〜翌朝5時）に合わせて30分以上いた
 *   - 休む・遅れる・途中で抜ける時は、その日の 20:00 までに連絡（連絡があれば知らせも送らない）
 *   - 迷ったら送らない：夜遅く（22:00〜7:00）、休みの週、Zoom の知らせが届いていない疑いがある時は送らない
 *   - 20:30 の知らせは、ここ3日に Boost を休んだ・遅れた・途中で抜けた生徒にだけ（毎日来ている生徒には送らない）
 *   - 保護者へは段階で（記録は全部、保護者ページでいつでも見られる）
 *       1回目 本人だけ ／ 同じ週の2回目 本人と先生 ／ 同じ週の3回目か2日続けて 保護者にも ／ 毎週日曜の夜 保護者に週のまとめ1通
 *       保護者の LINE は、生徒とは別の公式アカウント（送る鍵も別）
 *   - 「10回で退塾」の回数への入れ方は、まだ決めていない。ここでは判定だけを出す
 */
export const RULES = {
  dayStart: '05:00',   // 1日の区切り（深夜の自習は前の日）
  boostFrom: '21:00',  // Boost
  boostTo: '22:00',
  lateOk: 5,           // 21:05 までに入れば遅刻ではない
  blip: 2,             // これ以下の抜けは数えない（通信の切れ・入り直し・端末の持ちかえ）
  awayOne: 10,         // 1回の抜けはここまでなら出席（トイレなど）
  awayTotal: 20,       // 抜けた時間の合計はここまでなら出席
  endOk: 5,            // 終わりの5分前（21:55）からなら、抜けてもよい
  minMinutes: 30,      // この分数いたら「積み上げ」
  nudgeAt: '20:30',    // まだ入っていない人へ（ここ3日に休んだ・遅れた・抜けた生徒だけ）
  startedAt: '21:06',  // Boost が始まっても入っていない人へ
  awayAfter: 5,        // Boost 中に抜けて、この分数たっても戻らない人へ
  quietFrom: '22:00',  // ここから朝までは送らない
  quietTo: '07:00',
  maxPerDay: 2,        // 1人1日に送る数の上限
  longSession: 300,    // 1回のつながりがこれを超えたら、先生が確かめる印（つないだまま寝た・抜けた知らせが来ない）
};

const MIN = 60e3;
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const jstMin = t => { const d = new Date(t + 9 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export const fmt = t => { const m = jstMin(t); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };

/** その自習日の、日本時間の時刻 → ミリ秒。'21:00' はその日、'01:00' は翌日の深夜 */
export function at(day, time, R = RULES) {
  let m = hm(time); if (m < hm(R.dayStart)) m += 24 * 60;
  return Date.parse(day + 'T00:00:00+09:00') + m * MIN;
}

/** 出入り（重なりを合わせる）→ [from, to] の区間。まだ入っている回は now まで */
function spans(sessions, a0, a1, now) {
  const xs = sessions.map(s => [Math.max(+new Date(s.join), a0), Math.min(s.leave ? +new Date(s.leave) : now, a1, now)])
    .filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const [a, b] of xs) { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}
const covered = (sp, a, b) => sp.reduce((n, [x, y]) => n + Math.max(0, Math.min(y, b) - Math.max(x, a)), 0);

/**
 * ある時刻（now）での、その日の状態と、今送るべき知らせ。
 * excuse: null | {kind:'off'}（休む） | {kind:'late', time:'21:30'}（遅れて入る） | {kind:'leave', time:'21:30'}（途中で抜ける）
 * sent: その日にもう送った知らせの種類
 */
export function evaluate({ day, sessions, excuse = null, sent = [], now, holiday = false, unsure = false, atRisk = false }, R = RULES) {
  const a0 = at(day, R.dayStart, R), a1 = a0 + 24 * 60 * MIN;
  const b0 = at(day, R.boostFrom, R), b1 = at(day, R.boostTo, R);
  const sp = spans(sessions, a0, a1, now);
  const total = Math.floor(covered(sp, a0, a1) / MIN);
  const isIn = sessions.some(s => !s.leave && +new Date(s.join) <= now);
  const check = sp.some(([a, b]) => b - a > R.longSession * MIN);
  const ex = excuse ? excuse.kind : null;

  // Boost の判定（22:00 を過ぎてから決まる。それまでは「途中」）
  let boost;
  const bsp = sp.filter(([a, b]) => b > b0 && a < b1);
  if (holiday) boost = '休みの週';
  else if (ex === 'off') boost = '欠席（連絡あり）';
  else if (now < b0) boost = 'これから';
  else {
    const end = Math.min(now, b1);
    const firstIn = bsp.length ? Math.max(bsp[0][0], b0) : null;
    const lateBy = firstIn == null ? null : Math.floor((firstIn - b0) / MIN);
    // 抜けた時間：入ってから今（または22:00）までのすき間。2分以内は数えない
    const gaps = [];
    if (firstIn != null) {
      const c = bsp.map(([a, b]) => [Math.max(a, firstIn), Math.min(b, end)]);
      for (let i = 0; i < c.length; i++) {
        const gEnd = i + 1 < c.length ? c[i + 1][0] : end;
        if (gEnd > c[i][1]) gaps.push({ min: Math.floor((gEnd - c[i][1]) / MIN), toEnd: i + 1 >= c.length, from: c[i][1] });
      }
    }
    const real = gaps.filter(g => g.min > R.blip);
    const away = real.reduce((n, g) => n + g.min, 0);
    const leftEarly = now >= b1 && real.some(g => g.toEnd && g.from < b1 - R.endOk * MIN);   // 21:55 より前に抜けて戻らなかった
    const late = lateBy != null && lateBy > R.lateOk;
    const out = real.some(g => g.min > R.awayOne && !(g.toEnd && now >= b1)) || away > R.awayTotal || leftEarly;
    if (firstIn == null) boost = now >= b1 ? '欠席' : (now >= b0 + R.lateOk * MIN ? 'まだ入っていない' : 'これから');
    else boost = [late ? '遅刻' + (ex === 'late' ? '（連絡あり）' : '') : '', out ? '途中退室' + (ex === 'leave' ? '（連絡あり）' : '') : ''].filter(Boolean).join('・') || (now >= b1 ? '出席' : '出席中');
    boost = { label: boost, lateBy, away };
  }
  if (typeof boost === 'string') boost = { label: boost, lateBy: null, away: 0 };

  const day_ = holiday ? '休みの週' : total >= R.minMinutes ? '積み上げ' : total ? '短い' : (ex === 'off' ? 'お休み（連絡あり）' : '未入室');

  // 知らせ
  const send = [], m = jstMin(now);
  const quiet = m >= hm(R.quietFrom) || m < hm(R.quietTo);
  const can = !holiday && ex !== 'off' && !unsure && !quiet && sent.length < R.maxPerDay;
  const lateUntil = ex === 'late' ? at(day, excuse.time, R) : null;
  if (can) {
    // 1. 20:30 まだ今日1回も入っていない（遅れる連絡がある日は送らない）
    if (atRisk && !sent.includes('nudge') && !isIn && !isIn && ex !== 'late' && now >= at(day, R.nudgeAt, R) && now < b0) {
      send.push({ kind: 'nudge', text: '21:00からBoost。21:05までに入ろう' });
    }
    // 2. Boost が始まったのに入っていない（遅れる連絡がある日は、その時刻を過ぎても入っていない時）
    const startAt = lateUntil ? lateUntil + R.lateOk * MIN : at(day, R.startedAt, R);
    if (!send.length && !sent.includes('started') && !isIn && now >= startAt && now < b1 && !bsp.some(([, b]) => b > (lateUntil || b0))) {
      send.push({ kind: 'started', text: 'Boostが始まってるよ。今から入ろう' });
    }
    // 3. Boost 中に抜けて、5分たっても戻らない（抜ける連絡がある日は送らない）
    const lastOut = !isIn && bsp.length ? bsp[bsp.length - 1][1] : null;
    if (!send.length && !sent.includes('away') && ex !== 'leave' && lastOut && lastOut < b1 && now >= lastOut + R.awayAfter * MIN && now < b1) {
      const left = Math.max(0, R.awayOne - Math.floor((now - lastOut) / MIN));
      const by = now + left * MIN;
      send.push({ kind: 'away', text: left > 0 ? 'Boost中だよ。' + fmt(by) + 'までに戻れば出席のまま' : 'Boost中だよ。今から戻ろう' });
    }
  }
  return { day: day_, boost: boost.label, total, isIn, check, send };
}

/** 1日を1分ずつ進めて、いつ何を送るかを全部出す（試すため） */
export function simulate({ day, sessions, excuse, holiday, unsureAt = [], atRisk = false }, R = RULES) {
  const a0 = at(day, R.dayStart, R), sent = [], log = [];
  for (let t = a0; t < a0 + 24 * 60 * MIN; t += MIN) {
    const unsure = unsureAt.some(([a, b]) => t >= at(day, a, R) && t < at(day, b, R));
    const now = sessions.filter(s => +new Date(s.join) <= t).map(s => ({ join: s.join, leave: s.leave && +new Date(s.leave) <= t ? s.leave : null }));
    const r = evaluate({ day, sessions: now, excuse, sent, now: t, holiday, unsure, atRisk }, R);
    for (const x of r.send) { sent.push(x.kind); log.push(fmt(t) + ' ' + x.text); }
  }
  const end = evaluate({ day, sessions, excuse, sent, now: a0 + 24 * 60 * MIN - MIN, holiday }, R);
  return { day: end.day, boost: end.boost, total: end.total, check: end.check, messages: log };
}
