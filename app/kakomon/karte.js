/* 過去問カルテの「見せ方」（2026/12/25）。計算は core.js のまま。ここは、計算の結果を見せるだけで、保存も判定の変更もしない。
   見方は1つだけ：柱＝取れた点、点線＝ボーダー（合格最低点）。薄い柱が前の回、濃い柱が今回。科目も、スタッフの一覧も、管理画面の「生徒の状態」も同じ見方にそろえる。
   柱の高さは「取れた点 ÷ ボーダー」（年度でボーダーが違うので、ボーダーを同じ高さにそろえる。0 から）。点線は柱の後ろを通し、文字は柱の外に置く。 */
const KT = (() => {
  const e0 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TN = { k: '空所・語彙・文法', r: '内容一致・主旨', w: '記述' };
  // 答案を升目にする。g：その1問が取れた時に、得点率が何％ぶん上がるか（calc と同じ重みで出す）
  const sheet = (r, c) => {
    const v = calc(r, c); if (!v.done) return null;
    const subs = [];
    const byRows = (x, per, pt) => x.rows.map((q, i) => {
      if (q.t === 'e') return { lab: '大問' + (i + 1), cells: [{ ok: q.c >= q.n, part: q.c / q.n, t: 'w', g: pt * (q.n - q.c) }] };
      const mix = q.w != null && q.w > 0 && q.w < q.n && q.cw != null, cells = [], one = t => c.w[t];
      if (mix) { for (let j = 0; j < q.n - q.w; j++) cells.push({ ok: j < q.c - q.cw, t: 'k', g: one('k') * per }); for (let j = 0; j < q.w; j++) cells.push({ ok: j < q.cw, t: 'w', g: one('w') * per }); }
      else { const W = q.w != null ? ((q.n - q.w) * c.w.k + q.w * c.w.w) / q.n : c.w[q.t], t = q.w != null ? (q.w === q.n && q.n ? 'w' : 'k') : q.t; for (let j = 0; j < q.n; j++) cells.push({ ok: j < q.c, t, g: W * per }); }
      return { lab: x.one ? '全体' : '大問' + (i + 1), cells };
    });
    const sumW = x => x.rows.reduce((a, q) => a + (q.t === 'e' ? 0 : q.w != null ? (q.n - q.w) * c.w.k + q.w * c.w.w : q.n * c.w[q.t]), 0);
    const eN = x => x.rows.reduce((a, q) => a + (q.t === 'e' ? q.n : 0), 0);   // 得点で入れた大問の配点
    if (v.L) for (const x of v.L) {
      const k = (v.adj === 1 && x.m != null ? c.coef : 1) * (x.s.x || 1) / v.full * 100, sc = { got: x.a * (x.s.x || 1), of: x.s.p * (x.s.x || 1) }, n = x.s.o ? r.ch : x.s.n, one = (x.s.x || 1) / v.full * 100, cl = v.adj === 1 && x.m != null ? { at: (c.coef * (x.raw - x.m) + x.s.p / 2) * one, max: x.s.p * one } : null;
      if (x.s.d) {
        const m = new Map(); for (const g of GS(r.u, r.f, r.y)) { const got = qv(r, g) ?? 0, one = gf(g, c) * v.e.k * k; if (!m.has(g[0])) m.set(g[0], []);
          if (g[5] === 'e') m.get(g[0]).push({ ok: got >= gm(g), part: got / gm(g), t: 'w', g: one * (1 - got / gm(g)), q: g[2] }); else for (let j = 0; j < g[4]; j++) m.get(g[0]).push({ ok: j < got, t: g[5], g: one / g[4], q: g[2] }); }
        subs.push({ n, cl, ...sc, rows: [...m].map(([a, cells]) => ({ lab: '大問' + a, cells })) });
      } else { const y = r.vr?.[x.s.k]; subs.push(y?.m === 'q' ? { n, cl, ...sc, rows: byRows(y, (x.s.p - eN(y)) * k / sumW(y), k) } : { n, ...sc }); }
    } else { const P = v.l.reduce((a, x) => a + (x.skip ? 0 : x.s.p), 0);
      for (const x of v.l) { if (x.skip) continue; const k = (v.std ? c.coef : 1) / P * 100, man = x.via === '英検換算', cl = v.std ? { at: (c.coef * (x.rate * x.s.p - v.std[2][x.s.n]) + x.s.p / 2) / P * 100, max: x.s.p / P * 100 } : null; subs.push(!man && x.s.m === 'q' ? { n: x.s.n, cl, got: x.a ?? x.rate * x.s.p, of: x.s.p, rows: byRows(x.s, (x.s.p - eN(x.s)) * k / sumW(x.s), k) } : { n: x.s.n + (man ? '（英検換算）' : ''), got: x.a ?? x.rate * x.s.p, of: x.s.p }); } }
    return { r, v, subs };
  };
  // 種類ごとの、ふだんの取れ方（同じ志望校・形式の記録ぜんぶで数える）
  const habit = L => { const m = {}; for (const s of L) for (const u of s.subs) for (const w of u.rows || []) for (const x of w.cells) { const o = m[u.n + '|' + x.t] ??= { n: u.n, t: x.t, ok: 0, all: 0 }; o.all++; if (x.ok) o.ok++; } return m; };
  // 合格ラインに届くまで、落とした問題を選ぶ。ふだん取れている種類から先に選ぶ
  const aim = (s, h) => {
    const need = -s.v.diff; if (need <= 0) return { n: 0, need };
    const lost = []; s.subs.forEach((u, a) => (u.rows || []).forEach((w, b) => w.cells.forEach((x, d) => { if (!x.ok && x.g > 0) { const o = h[u.n + '|' + x.t]; lost.push({ x, a, b, d, u: u.n, w: w.lab, p: o ? o.ok / o.all : 0 }); } })));
    lost.sort((p, q) => q.p - p.p || q.x.g - p.x.g || p.a - q.a || p.b - q.b || p.d - q.d);
    // 換算のある大学は、科目ごとに 0点〜配点 の間に収まる（core.js の adj）。その上限・下限も入れて足す
    const add = {}, fit = (u, t) => u.cl ? Math.max(0, Math.min(u.cl.max, u.cl.at + t)) - Math.max(0, Math.min(u.cl.max, u.cl.at)) : t;
    let t = 0; const pick = []; for (const l of lost) { if (t >= need - .001) break; const u = s.subs[l.a], b = add[l.a] || 0; if (u.cl && u.cl.at + b >= u.cl.max) continue; add[l.a] = b + l.x.g; const up = fit(u, b + l.x.g) - fit(u, b); pick.push(l); l.x.aim = Math.min(12, pick.length); t += up; }
    // 届いた（n=0）は「差が0以上」の時だけ。問ごとの入力が無い記録（大問の得点・合計点）は升目が無く pick が空になるが、まだ届いていないので「あと約◯点」にする（2026/12/25）
    return { n: pick.length || 1, need, pick, ok: pick.length > 0 && t >= need - .001 };
  };
  const make = (rs, c) => { const L = rs.filter(r => !short(r)).sort(byDate).map(r => sheet(r, c)).filter(Boolean), h = habit(L); return { L, h, a: L.map(s => aim(s, h)) }; };
  const pts = s => { const full = s.v.full || (s.v.l || []).reduce((a, x) => a + (x.skip ? 0 : x.s.p), 0); return Math.abs(s.v.diff) * full / 100; };
  const line = s => s.v.hasCut ? '合格最低点' : '目安の' + r1(s.v.bd) + '%';

  const left = (s, a) => a.n ? a.ok ? `あと<b class="num">${a.n}</b>問` : `あと約<b class="num">${Math.max(1, Math.round(pts(s)))}</b>点` : '<b>届いた</b>';

  // 柱の絵。v：[{ r 取れた点÷ボーダー, now }]。h：高さ(px)
  const bars = (v, h) => { const top = Math.max(1.06, ...v.map(x => x.r + .02)), H = r => Math.max(3, Math.round(r / top * h)); return `<span class="kt-ch" style="height:${h}px"><span class="kt-bo" style="bottom:${H(1)}px"></span>${v.map(x => `<i class="${x.now ? 'now' : ''}" style="height:${H(x.r)}px"></i>`).join('')}</span>`; };
  const lv = s => s.v.rate / s.v.bd, bn = s => s.v.hasCut ? 'ボーダー' : '目安の' + r1(s.v.bd) + '%';
  // この科目の、どの大問で何問取り返すか
  const memo = (a, i) => { const m = new Map(); for (const p of a.pick || []) if (p.a === i) m.set(p.w, (m.get(p.w) || 0) + 1); const l = [...m].sort((x, y) => y[1] - x[1]), n = l.reduce((t, x) => t + x[1], 0); return !n ? '' : l.length > 2 ? `${l[0][0]}などで あと${n}問` : l.map(x => `${x[0]}で あと${x[1]}問`).join('、'); };

  // 科目ごと：この科目がボーダーと同じ割合で取れていたか。同じ科目の前の回も並べる
  const subs = (k, i0) => { const L = k.L.slice(0, 4), s = k.L[0], a = k.a[0]; return `<div class="kt-sj">${s.subs.map((u, i) => { const bd = u.of * s.v.bd / 100, d = u.got - bd, m = memo(a, i), hs = L.map((t, j) => { const w = t.subs.find(x => x.n === u.n); return w && { r: w.got / (w.of * t.v.bd / 100), now: !j }; }).filter(Boolean).reverse(), n = Math.round(Math.abs(d));
    return `<div class="${d >= -.5 ? 'up' : 'dn'}"><p>${e0(u.n)}</p>${bars(hs, 74)}<b>${n ? `<span class="num">${n}</span>点 ${d > 0 ? '上' : '足りない'}` : 'ちょうど'}</b><small class="num">${Math.round(u.got)} / ${r1(u.of)}点</small>${m ? `<em>${m}</em>` : ''}</div>`; }).join('')}</div>`; };

  // いちばん上：いまの状態を言葉で → 柱（右がいちばん新しい）。H：{ tag, name, btn }
  const hero = (rs, c, o, el, H) => {
    const k = make(rs, c); if (!k.L.length) return '';
    const s = k.L[0], a = k.a[0], over = a.n === 0, p = Math.max(1, Math.round(pts(s))), of = s.subs.reduce((t, u) => t + u.of, 0), L = k.L.slice(0, 4).reverse(), A = k.a.slice(0, 4).reverse(), oo = s.v.hasCut;
    return `<div class="kt-na"><small>${H.tag}</small><h2>${H.name}</h2></div>
    <p class="kt-say ${over ? 'up' : ''}"><span>${bn(s)}${over ? 'を' : 'まで'}</span><strong>${over ? '' : 'あと'}<b class="num">${over || !a.ok ? p : a.n}</b>${over ? '点 こえた' : a.ok ? '問' : '点'}</strong></p>
    <p class="kt-now">今回 <b class="num">${Math.round(s.v.rate * of / 100)}</b>点<i></i>${bn(s)} <b class="num">${Math.round(s.v.bd * of / 100)}</b>点${o ? `<i></i>${el || JN[o.j]}` : ''}</p>
    <div class="kt-big ${over ? 'up' : ''}"><div class="kt-wrap">${bars(L.map((x, i) => ({ r: lv(x), now: i === L.length - 1 })), 230)}<div class="kt-yr">${L.map((x, i) => `<button class="${i === L.length - 1 ? 'now' : ''}" data-kr="${x.r.id}"><b class="num">${x.r.y}</b><span class="${A[i].n ? '' : 'kt-ok'}">${left(x, A[i])}</span></button>`).join('')}</div></div><span class="kt-bl" style="bottom:${Math.round(230 / Math.max(1.06, ...L.map(x => lv(x) + .02)))}px">${oo ? 'ボーダー' : '目安' + r1(s.v.bd) + '%'}</span></div>
    ${H.btn || ''}
    <section class="kt-se"><h2>科目ごと</h2><p class="kt-ex">点線は、${oo ? 'ボーダー' : '目安'}と同じ割合で取れた時の高さ</p>${subs(k)}${s.v.adj === 1 || s.v.std ? '<p class="kt-fn">点は、大学の方法で換算したあとの点です。</p>' : ''}${!over && !a.ok && s.subs.some(u => !u.rows) ? '<p class="kt-fn">大問ごとの正答数を入れると、「あと何問」で出ます。</p>' : ''}</section>`;
  };

  // 問題の種類ごと（くわしい画面だけ）
  const types = (rs, c) => {
    const k = make(rs, c), l = Object.values(k.h).filter(x => x.all >= 5).sort((a, b) => a.ok / a.all - b.ok / b.all).slice(0, 6); if (!l.length) return '';
    return `<section class="kt-se"><h2>10問あったら、何問取れる</h2><div class="kt-ty">${l.map(x => { const n = Math.round(x.ok / x.all * 10); return `<div><p>${e0(x.n)}　${TN[x.t]}</p><span class="kt-te">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'y' : ''}"></i>`).join('')}</span><b><span class="num">${n}</span>問</b></div>`; }).join('')}</div></section>`;
  };
  return { make, left, bars, lv, hero, types, sheet, pts };
})();
