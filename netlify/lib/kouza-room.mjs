/**
 * 有料講座の部屋（買った人が中で進める画面）。2026/12/22
 *
 * 入れる人：その講座を払い終わった人（kouza_orders）と、確かめる人（ippan_members.tester）。
 *   ★ 買った講座はずっと見られる（塾長 2026/12/22）。本入部の状態（やめた・していない）は、ここでは見ない。
 *   settings の kouza_room { open: { 講座: true } } に入れた講座だけ、買った人に開く。入れるまでは「準備中」（確かめる人だけ見られる）
 * 中身：非公開バケット kouza の 講座/index.json（単元の一覧）・講座/単元/unit.json（1問ごとの答え）・絵・PDF。
 *   作り方は scripts/kouza-room/。中身とリンクは、このリポジトリ（公開）に入れない。渡すのは期限つきのリンクだけ
 * 記録：kouza_answers（1問1行。初回の○×・できるようになったか）。古文単語帳は unit = 100
 */
import crypto from 'node:crypto';
import { db, dbAll, setting } from './db.mjs';
import { haveMap, paidMap, COURSES, DROOMS, roomOpen } from './kouza.mjs';

const env = k => (globalThis.process && process.env[k]) || '';
export const WORD_UNIT = 100;
const HOURS = 6;   // 絵のリンクの期限（1単元を解き終わるのに十分な長さ）
const err = code => Object.assign(new Error(code), { code });
const MIHON = ['sugaku-orig', 'sugaku2bc-orig', 'sugaku3-orig', 'butsurik-orig', 'kagakuk-orig', 'seibutsuk-orig', 'chigakuk-orig', 'butsuri-orig', 'kagaku-orig', 'seibutsu-orig'];   // 見本の部屋（一から作っている数学・理科。塾長 2026/12/22。古典は、できて本物の部屋 kobun に入れたので外した）：売る講座の表（COURSES）に無いので、申し込めず、買った人にも開かない。入れるのは確かめる人とスタッフの確認だけ
const jk = (member, id) => /^juku/.test(String((member.jkouza || {})[id] || ''));   // 塾生（juku.mjs の gakubu）：学部別の部屋に、1/4 を待たずに入れる
const rooms = Object.keys(COURSES).filter(k => COURSES[k].room).concat(Object.keys(DROOMS), MIHON);   // DROOMS … 大学・学部別の部屋（app/ippan/daigaku.js）。その学部を払った人だけ・1/4 0:00 から

const st = (path, opt) => fetch(env('SUPABASE_URL') + '/storage/v1/object/' + path, {
  ...opt, headers: { apikey: env('SUPABASE_SECRET_KEY'), Authorization: 'Bearer ' + env('SUPABASE_SECRET_KEY'), 'Content-Type': 'application/json' },
});
const cache = new Map();   // 一覧・答えは変わらないので、10分ためる
export async function file(path) {
  const c = cache.get(path);
  if (c && Date.now() - c.at < 600e3) return c.v;
  const r = await st('authenticated/kouza/' + path);
  if (!r.ok) throw err('not_ready');
  const v = await r.json();
  if (cache.size > 200) cache.clear();
  cache.set(path, { at: Date.now(), v });
  return v;
}
export async function sign(paths, secs = HOURS * 3600) {
  if (!paths.length) return {};   // 文字だけの単元（社会）。空のまま頼むと置き場がエラーを返す
  const r = await st('sign/kouza', { method: 'POST', body: JSON.stringify({ expiresIn: secs, paths }) });
  if (!r.ok) throw err('not_ready');
  const o = {};
  for (const x of await r.json()) if (x.signedURL) o[x.path] = env('SUPABASE_URL') + '/storage/v1' + x.signedURL;
  return o;
}

/* スタッフの確認用（塾長 2026/12/22：買った人の画面を、スタッフも本物で確かめられるように）：ログインなし・合いことば（sk）で中を見るだけ。記録は残さない。
   合いことばは塾長がスタッフに送るリンクの中だけにある。ここ（settings の kouza_room.staffHash）には sha256 だけを置く。変えると、前のリンクは使えなくなる */
export async function staffLook(sk) {
  const v = await setting('kouza_room', {}).catch(() => ({})), want = String((v && v.staffHash) || '');
  const got = crypto.createHash('sha256').update(String(sk || '')).digest('hex');
  if (!/^[0-9a-f]{64}$/.test(want) || !/^[\w-]{24,80}$/.test(String(sk || '')) || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(got))) throw err('bad_staff_key');
  return { id: '00000000-0000-0000-0000-000000000000', tester: true, look: true };
}

/* 入ってよいか。だめな時は止める */
export async function enter(member, id) {
  if (!rooms.includes(id)) throw err('bad_kouza');
  if (member.tester) return;
  const [paid, cfg] = await Promise.all([haveMap(member), setting('kouza_room', {}).catch(() => ({}))]);
  if (!paid[id]) throw err('not_paid');
  if (!roomOpen(cfg, id, jk(member, id) ? Infinity : undefined)) throw err('not_ready');
}
const int = (v, a, z) => { const n = Number(v); if (!Number.isInteger(n) || n < a || n > z) throw err('bad_input'); return n; };
const rowsOf = async (m, id, unit) => {
  if (m.look) return [];   // スタッフの確認：記録はその端末の中だけ（画面の側で重ねる）
  const out = [];
  for (let from = 0; ; from += 1000) {   // PostgREST は1回に1000行まで
    const r = (await db('kouza_answers?select=unit,q,first,last,step,due,updated_at&member_id=eq.' + m.id + '&kouza=eq.' + id + (unit == null ? '' : '&unit=eq.' + unit) + '&order=unit,q&limit=1000&offset=' + from)) || [];
    out.push(...r);
    if (r.length < 1000) return out;
  }
};
/* 1問の記録を画面に渡す形：[初回, いま, 段, つぎに解き直す日]。段の決まりは supabase/migrations/0069_kouza_steps.sql（画面の kouza-room.js の upd と同じ） */
const cell = r => [r.first ? 1 : 0, r.last ? 1 : 0, r.step || 0, r.due || ''];

/* 学部別：1冊まとめた印刷の本（部屋/hon巻-q.pdf・-a.pdf。印刷の係が作る）の、ある物だけの名前 ['1q','1a'…]。無い部屋・読めない時は空（画面はボタンを出さない） */
async function hons(id) {
  if (!globalThis.DAIGAKU || !globalThis.DAIGAKU.sets.some(s => s.rooms.some(r => r.id === id))) return [];
  const c = cache.get('hon:' + id); if (c && Date.now() - c.at < 600e3) return c.v;
  try {
    const r = await st('list/kouza', { method: 'POST', body: JSON.stringify({ prefix: id + '/', search: 'hon', limit: 40 }) }); if (!r.ok) return [];
    const v = (await r.json()).map(x => /^hon(\d+)-([qa])\.pdf$/.exec(x.name || '')).filter(Boolean).map(m => m[1] + m[2]);
    cache.set('hon:' + id, { at: Date.now(), v }); return v;
  } catch { return []; }
}
/* 講座のホーム：単元の一覧と、自分の記録（全部の問題の分。1講座で多くて600ほど） */
export async function home(member, id) {
  await enter(member, id);
  const [ix, rows, days, hon] = await Promise.all([file(id + '/index.json'), rowsOf(member, id), member.look ? [] : db('kouza_days?select=day,n,ok&member_id=eq.' + member.id + '&kouza=eq.' + id + '&order=day&limit=1000'), hons(id)]);
  const my = {};
  for (const r of rows) (my[r.unit] = my[r.unit] || {})[r.q] = cell(r);
  const last = rows.filter(x => x.unit < WORD_UNIT).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0];
  return { id, units: ix.units.map(u => ({ t: u.t, part: u.part, n: u.n })), my, days: (days || []).map(d => [d.day, d.n, d.ok]), last: last ? { u: last.unit, q: last.q } : null, words: ix.words || 0, ...(hon.length ? { hon } : {}) };
}

/* 「あなたの講座」のカード：買った講座ごとの進み具合（問題は渡さない）。{ 講座: { d できた・n 全部・x やり直し・due 今日の復習・fin 完成した単元・un 単元・at 最後にやった時・next つぎにやる所 } }
   部屋を開いていない講座（kouza_room.open）は入れない → 画面は「準備中」。つぎにやる所の決め方は kouza-room.js の nextOf と同じ */
export async function mine(member) {
  const [paid, cfg] = await Promise.all([haveMap(member), setting('kouza_room', {}).catch(() => ({}))]);
  const ids = rooms.filter(id => paid[id] && roomOpen(cfg, id, jk(member, id) ? Infinity : undefined));
  if (!ids.length) return {};
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = (await db('kouza_answers?select=kouza,unit,q,last,step,due,updated_at&member_id=eq.' + member.id + '&order=kouza,unit,q&limit=1000&offset=' + from)) || [];
    rows.push(...r); if (r.length < 1000) break;
  }
  const o = {}, today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  await Promise.all(ids.map(async id => { try { o[id] = sum(await file(id + '/index.json'), rows.filter(r => r.kouza === id), today, id.startsWith('chu')); if (id.endsWith('-senryaku')) o[id].due = 0; /* 戦略編（読む部屋）は、復習を出さない */ } catch (e) { console.error('kouza mine', id, e.message); } }));   // 1つ読めなくても、ほかは出す
  return o;
}
const HALF = 5;   // 中学生の講座の「きほん」（kouza-room.js の KH）
export function sum(ix, rows, today, chu) {
  const C = ix.units.map(u => ({ n: u.n, a: 0, d: 0, x: 0, b: 0 })), t = { d: 0, x: 0, due: 0 };
  let last = null, at = '';
  for (const r of rows) {
    const c = C[r.unit]; if (r.unit !== WORD_UNIT && !c) continue;
    if (r.step) t.d++; else if (c) t.x++;
    if (c) { if (r.q === 1) c.s = 1; c.a++; if (r.step) c.d++; else c.x++; if (r.q <= HALF) c.b++; if (r.step && r.step < 4 && r.due && r.due <= today) t.due++; if (!last || r.updated_at > last.updated_at) last = r; }
    if (r.updated_at > at) at = r.updated_at;
  }
  if (last && !C[last.unit].s) last = null;   // お試しで解いただけの単元は、「続き」にしない
  const n = C.length, N = C.reduce((s, c) => s + c.n, 0) + (ix.words || 0), pos = (i, kind) => ({ u: i, t: ix.units[i].t, kind, q: kind === 'redo' ? C[i].x : C[i].a + 1, of: chu && C[i].a < HALF ? HALF : C[i].n });
  let next = null;
  if (chu) {
    if (last && C[last.unit].a > HALF && C[last.unit].a < C[last.unit].n) next = pos(last.unit, 'go');
    for (let i = 0; i < n && !next; i++) if (C[i].b < Math.min(HALF, C[i].n)) next = pos(i, C[i].a ? 'go' : 'new');
  } else if (last && C[last.unit].a < C[last.unit].n) next = pos(last.unit, 'go');
  for (let i = 0; i < n && !next; i++) { const k = last && !chu ? (last.unit + 1 + i) % n : i; if (C[k].a < C[k].n) next = pos(k, C[k].a ? 'go' : 'new'); }
  for (let i = 0; i < n && !next; i++) if (C[i].x) next = pos(i, 'redo');
  return { d: t.d, n: N, x: t.x, due: t.due, fin: C.filter(c => c.d >= c.n).length, un: n, at, next };
}

/* お試し（塾長 2026/12/22：1科目3問・登録もカードもなし・解説まで全部）：講座/try.json に選んだ問題（{ q: [[単元, 問], …] }、古文単語は { w: [番号, …] }（両方あれば、単語 → 問題の順）、見本は { s: [問題, …] }）だけを返す。
   ★ 番号は受け取らない（変えても、ほかの問題・解説・プリントは取れない）。数を変える時は try.json だけを直す。まだ隠している講座は、確かめる人とスタッフだけ */
export async function trial(id, member) {
  if (!rooms.includes(id) || ((!COURSES[id] || COURSES[id].hidden) && !(member && member.tester))) throw err('bad_kouza');
  const [t, ix] = await Promise.all([file(id + '/try.json'), file(id + '/index.json')]);
  const pick = async () => Promise.all(t.q.map(async ([u, q]) => ({ u, q, t: ix.units[u].t, it: out((await file(id + '/' + u + '/unit.json'))[q - 1], {}, '') })));
  if (t.w) {
    const all = await file(id + '/words.json'), u = await sign(t.w.map(n => id + '/w/' + n + '.webp')), img = {};
    for (const n of t.w) img[n] = u[id + '/w/' + n + '.webp'];
    return { id, words: { list: t.w.map(n => all.find(w => w[0] === n)), img }, ...(t.q ? { items: await pick() } : {}) };
  }
  if (t.s) {   // 紹介のために書いた見本（オリジナルの作り直しができるまでの数学・理科。塾長 2026/12/22）。絵は 講座/try/番号q.webp・x.webp
    const p = id + '/try/', url = await sign(t.s.flatMap((q, i) => ['q', 'x'].filter(k => q[k]).map(k => p + (i + 1) + k + '.webp')));
    return { id, own: true, items: t.s.map((q, i) => ({ u: 0, q: i + 1, t: q.t, it: out(q, url, p + (i + 1)) })) };
  }
  return { id, items: await pick() };
}
/* お試しの数（だれかは残さない）：start 始めた・done 終えた・apply 申込へ進んだ */
export async function trialLog(id, step) {
  if (!rooms.includes(id) || !COURSES[id] || COURSES[id].hidden || !['start', 'done', 'apply'].includes(step)) throw err('bad_input');
  await db('rpc/kouza_try_add', { method: 'POST', body: JSON.stringify({ p_kouza: id, p_step: step }) });
  return { ok: true };
}
export async function trialStats(member) {
  if (!member.tester) throw err('bad_input');
  return dbAll('kouza_try?select=kouza,step,n&day=gte.' + new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) + '&order=day,kouza,step');
}
function out(q, url, p) {   // 1問を画面に渡す形
  const o = { t: q.t, lv: q.lv, b: q.b, alt: q.alt };
  for (const k of ['s', 'cs', 'e', 'p', 'ps', 'fg', 'm']) if (q[k]) o[k] = q[k];   // 文字の問題：文・選択肢・解説・覚えるポイント・本文・図（SVG）。m … 数学（文字と数式。形は app/ippan/kouza-math.js）
  for (const k of ['q', 'x', 'a']) if (q[k]) o[k] = [url[p + k + '.webp'], q[k]];   // [リンク, 高さ]
  return o;
}

/* 1単元：問題・答え・絵のリンクと、自分の結果 */
export async function unit(member, id, u) {
  await enter(member, id);
  const ix = await file(id + '/index.json'); u = int(u, 0, ix.units.length - 1);
  const p = id + '/' + u + '/', [qs, rows] = await Promise.all([file(p + 'unit.json'), rowsOf(member, id, u)]);
  const paths = [];
  qs.forEach((q, i) => { for (const k of ['q', 'x', 'a']) if (q[k]) paths.push(p + (i + 1) + k + '.webp'); });
  const url = await sign(paths), my = {};
  for (const r of rows) my[r.q] = cell(r);
  return { id, u, t: ix.units[u].t, part: ix.units[u].part, k: ix.units[u].k, my, items: qs.map((q, i) => out(q, url, p + (i + 1))) };
}

/* 1問の結果を残す */
export async function save(member, b) {
  const id = String(b.kouza || ''); await enter(member, id);
  const ix = await file(id + '/index.json'), w = Number(b.u) === WORD_UNIT && ix.words;
  const u = w ? WORD_UNIT : int(b.u, 0, ix.units.length - 1), q = int(b.q, 1, w ? ix.words : ix.units[u].n);
  if (typeof b.ok !== 'boolean') throw err('bad_input');
  if (member.look) return { ok: true, look: true };   // スタッフの確認：残さない
  await db('rpc/kouza_answer', { method: 'POST', body: JSON.stringify({ p_member: member.id, p_kouza: id, p_unit: u, p_q: q, p_ok: b.ok }) });
  return { ok: true };
}

/* 大学・学部別：過去問の徹底解説（PDF）。その学部を払った人に、1/4 0:00 から（確かめる人・スタッフは前から）。表は app/ippan/daigaku.js の KAISETSU。y … '2026' か '2026-0201' */
export async function kaisetsu(member, b) {
  const D = globalThis.DAIGAKU, s = [...D.sets, ...D.chumon].find(x => x.id === String(b.kouza || '')), k = s && s.kaisetsu.find(x => x[0] + (x[1] ? '-' + x[1] : '') === String(b.y || ''));
  if (!k) throw err('bad_kouza');
  if (!member.tester) {
    if (!(await haveMap(member))[s.id]) throw err('not_paid');
    const early = D.sets.includes(s) && Date.now() < Date.parse(D.open), own = !jk(member, s.id) || (await paidMap(member.id))[s.id];
    if (!own && k[3]) throw err('not_ready');   // 塾生には、解答の照合がまだの年度を開かない
    if (early && !jk(member, s.id)) throw err('not_ready');
  }
  const p = 'kaisetsu/' + s.id + '/' + b.y + '.pdf', url = (await sign([p], 1800))[p];
  if (!url) throw err('not_ready');
  return { url };
}

/* 印刷用の PDF（kind … q 問題・a 解答と解説・w 単語の一覧） */
export async function pdf(member, b) {
  const id = String(b.kouza || ''); await enter(member, id);
  const ix = await file(id + '/index.json');
  const all = b.kind === 'allq' || b.kind === 'alla';   // スタッフの確認だけ：全単元を1冊にまとめたプリント（scripts/kouza-room/matome.py が作る）
  if (all && !member.look) throw err('bad_input');
  const hon = b.kind === 'hq' || b.kind === 'ha';   // 1冊まとめ（学部別）：ある本だけ
  if (hon && !(await hons(id)).includes(int(b.vol, 0, 20) + b.kind[1])) throw err('not_ready');
  const p = hon ? id + '/hon' + int(b.vol, 0, 20) + '-' + b.kind[1] + '.pdf' : all ? '_kakunin/' + id + '-' + b.kind.slice(3) + '.pdf' : b.kind === 'w' && ix.words ? id + '/words.pdf' : id + '/' + int(b.u, 0, ix.units.length - 1) + '/' + (b.kind === 'a' ? 'a' : 'q') + '.pdf';
  const url = (await sign([p]))[p];
  if (!url) throw err('not_ready');
  return { url };
}

/* 古文単語帳（塾のオリジナル「イラスト古文単語300」。順番は動画の番号どおり）：[番号, 単語, 漢字, [意味], コアイメージ, [解説], 動画の開始（秒）] と、覚えたか
   絵は重いので、使う語の分だけ（ns）リンクを渡す */
export async function words(member, b) {
  const id = String(b.kouza || ''); await enter(member, id);
  const ix = await file(id + '/index.json');
  if (!ix.words) throw err('bad_kouza');
  if (b.ns) {
    if (!ix.wimg) return { img: {} };
    if (!Array.isArray(b.ns) || b.ns.length > 60) throw err('bad_input');
    const ns = b.ns.map(n => int(n, 1, ix.words)), u = await sign(ns.map(n => id + '/w/' + n + '.webp')), img = {};
    for (const n of ns) img[n] = u[id + '/w/' + n + '.webp'];
    return { img };
  }
  const [list, rows] = await Promise.all([file(id + '/words.json'), rowsOf(member, id, WORD_UNIT)]), my = {};
  for (const r of rows) my[r.q] = cell(r);
  return { list, my, video: ix.video || '', wimg: !!ix.wimg };
}
