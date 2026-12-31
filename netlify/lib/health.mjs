/**
 * 裏の機能の見回り（健康チェック）
 *
 * - beat(name)：決まった時刻に動く機能が、うまく終わった時に「動いた印」を settings の beat_<name> に置く
 * - check()：毎朝、印の古さとデータの様子から「止まっていそうな物」を集める
 * - notify(text)：塾長（staff.role = owner）の LINE に送る。settings 'line' の off/test/live には従わない
 *   （生徒への知らせのスイッチとは別物。塾長あての見回りの知らせだけなので、いつでも届ける）
 *
 * 止まっていても画面にエラーが出ない物（夜のシンクのひとこと・1時間ごとの処理・Zoom の知らせ・
 * 裏で考える AI・サーバーの場所）を、ここで気づけるようにする。
 */
import { db } from './db.mjs';

const H = 3600e3;
const jday = (n = 0) => new Date(Date.now() + 9 * H + n * 86400e3).toISOString().slice(0, 10);

/** 動いた印。失敗しても本体の処理は止めない */
export async function beat(name, info = null) {
  try {
    await db('settings?on_conflict=key', {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ key: 'beat_' + name, value: { at: new Date().toISOString(), info }, updated_at: new Date().toISOString() }),
    });
  } catch (e) { console.error('beat', name, e.message); }
}

/* 印ごとの「これより古ければおかしい」時間 */
const BEATS = [
  { name: 'plan', label: '日割り → やることを作る処理（1時間ごと）', maxH: 3 },
  { name: 'room', label: '自習室の見回り（1時間ごと）', maxH: 3 },
  { name: 'buddy', label: 'シンクのひとことを作る処理（毎晩 3:30）', maxH: 28 },
];

/** 見回り。{ problems: [文], facts: [文] } */
export async function check() {
  const problems = [], facts = [];
  const safe = async (label, fn) => { try { await fn(); } catch (e) { problems.push(label + 'を確かめられませんでした（' + String(e.message).slice(0, 80) + '）'); } };

  // 1. 動いた印
  await safe('動いた印', async () => {
    const rows = await db('settings?select=key,value&key=in.(' + BEATS.map(b => 'beat_' + b.name).join(',') + ')');
    const at = Object.fromEntries(rows.map(r => [r.key.slice(5), r.value && r.value.at]));
    for (const b of BEATS) {
      const t = at[b.name] ? Date.parse(at[b.name]) : 0;
      const ageH = t ? (Date.now() - t) / H : Infinity;
      if (ageH > b.maxH) problems.push(b.label + 'が' + (t ? Math.floor(ageH) + '時間' : 'ずっと') + '動いていません');
    }
  });

  // 2. 今日のシンクのひとこと（在籍している生徒がいるのに1件もない）
  await safe('シンクのひとこと', async () => {
    const [lines, st] = await Promise.all([
      db('buddy_lines?select=student_id&day=eq.' + jday()),
      db('students?select=person_id&status=eq.enrolled&beta=eq.false&limit=1'),
    ]);
    if (st.length && !lines.length) problems.push('今日のシンクのひとことが1件もできていません');
    else facts.push('シンクのひとこと：今日 ' + lines.length + '人分');
  });

  // 3. 裏で考える AI（写真の解説など）が、30分以上「考え中」のまま
  await safe('裏で考える AI', async () => {
    const since = new Date(Date.now() - 48 * H).toISOString(), old = new Date(Date.now() - 0.5 * H).toISOString();
    const stuck = await db('ai_jobs?select=id&status=in.(queued,running)&created_at=gte.' + encodeURIComponent(since) + '&updated_at=lt.' + encodeURIComponent(old));
    if (stuck.length) problems.push('裏で考える AI（写真の解説など）が ' + stuck.length + '件、30分以上止まっています');
  });

  // 4. Zoom の知らせ
  //    会議の記録（room_meetings）は Zoom からの知らせでしか作られない。終わった会議は、
  //    あとでレポートが届くと「知らせの入退室」が「レポートの入退室」に置きかわる（知らせ0件は正常）。
  //    なので、見るのは ①終わったのにレポートで確定しない会議 ②始まったのに終わりの知らせが来ない会議
  //    ③自習室の会議があるのに、3日間 会議の知らせが1件もない
  await safe('Zoom の知らせ', async () => {
    const iso = ms => encodeURIComponent(new Date(Date.now() - ms).toISOString());
    const from = jday(-1) + 'T00:00:00+09:00', to = jday() + 'T00:00:00+09:00';
    const [cfg, rooms, unfin, open, recent, yday, rep] = await Promise.all([
      db('settings?select=value&key=eq.zoom'),
      db('zoom_rooms?select=meeting_id,problems&active=eq.true'),
      db('room_meetings?select=meeting_uuid&finalized_at=is.null&ended_at=lt.' + iso(6 * H) + '&ended_at=gte.' + iso(72 * H)),
      db('room_meetings?select=meeting_uuid&ended_at=is.null&started_at=lt.' + iso(31 * H) + '&started_at=gte.' + iso(72 * H)),   // Zoom の会議は30時間で切れて開き直されるので、31時間を過ぎても終わりが来ない時だけ（2026/12/31）
      db('room_meetings?select=meeting_uuid&or=(started_at.gte.' + iso(72 * H) + ',ended_at.gte.' + iso(72 * H) + ')&limit=1'),
      db('room_meetings?select=meeting_uuid&started_at=gte.' + encodeURIComponent(from) + '&started_at=lt.' + encodeURIComponent(to) + '&limit=200'),
      db('room_sessions?select=id&source=eq.report&joined_at=gte.' + encodeURIComponent(from) + '&joined_at=lt.' + encodeURIComponent(to) + '&limit=500')]);
    const on = cfg[0] && cfg[0].value && cfg[0].value.enabled;
    if (on && unfin.length) problems.push('終わった自習室の会議 ' + unfin.length + '件が、6時間たっても Zoom のレポートで確定していません');
    if (on && open.length) problems.push('始まった自習室の会議 ' + open.length + '件に、31時間たっても Zoom から「終わり」の知らせが来ていません');
    if (on && rooms.length && !recent.length) problems.push('自習室の Zoom 会議があるのに、3日間 Zoom からの知らせが1件もありません（使われていないだけかもしれません）');
    const bad = rooms.filter(r => r.problems && r.problems.length);
    if (on && bad.length) problems.push('自習室の Zoom 会議の設定に問題があります（' + bad.length + '件。管理画面の自習室で確かめてください）');
    facts.push('自習室（きのう）：会議 ' + yday.length + '回・入退室の記録 ' + rep.length + '件');
  });

  // 5. サーバーの場所：データベース（東京）までの往復が遅い＝サーバーがアメリカに戻っている
  await safe('サーバーの場所', async () => {
    const ms = [];
    for (let i = 0; i < 3; i++) { const t = Date.now(); await db('settings?select=key&limit=1'); ms.push(Date.now() - t); }
    const best = Math.min(...ms);
    if (best > 90) problems.push('サーバーからデータベースまでが遅くなっています（' + best + 'ミリ秒）。Netlify の Functions region が東京以外に戻っているかもしれません');
    facts.push('データベースまで：' + best + 'ミリ秒');
  });

  return { problems, facts };
}

/** 塾長の LINE に送る（見回りの知らせだけ）。返り値 { ok, to } */
export async function notify(text) {
  const { lineToken } = await import('./line.mjs');
  const [conf, own] = await Promise.all([db('settings?select=value&key=eq.line'), db('staff?select=person_id&role=eq.owner')]);
  const owners = own.length ? await db('people?select=line_user_id&id=in.(' + own.map(o => o.person_id).join(',') + ')') : [];
  const c = conf[0] && conf[0].value;
  const to = owners.map(o => o.line_user_id).filter(Boolean);
  if (!c || !to.length) return { ok: false, to: 0 };
  const token = await lineToken(c);
  let ok = true;
  for (const uid of to) {
    const r = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: uid, messages: [{ type: 'text', text: text.slice(0, 4900) }] }),
    });
    if (!r.ok) { ok = false; console.error('health notify', r.status, (await r.text()).slice(0, 200)); }
  }
  return { ok, to: to.length };
}

/** 知らせの文 */
export function message({ problems, facts }, { weekly = false } = {}) {
  if (problems.length) {
    return '【THINKING 見回り】止まっていそうな所があります\n\n' + problems.map(p => '・' + p).join('\n') +
      '\n\n（参考）\n' + facts.map(f => '・' + f).join('\n') + '\n\nClaude に「見回りの知らせが来た」と伝えてください。';
  }
  if (weekly) return '【THINKING 見回り】今週も異常なし\n\n' + facts.map(f => '・' + f).join('\n') + '\n\n毎朝見回っています。止まっていそうな所があれば、その日のうちに知らせます。';
  return '';
}
