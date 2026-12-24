/* 冬期特訓（12/26〜1/7）の画面。受け口は netlify/functions/tokkun.mjs。
   ログインはしない：塾生ポータル（/app/）が端末に置いた通行証（tp.sess）を使い、無い・切れた時はポータルに行って、入り直してからここへ戻る（/app/?to=tokkun）。 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); };
  var AS = (location.search.match(/[?&]s=([0-9a-f-]{36})/i) || [])[1] || '';
  var WD = '日月火水木金土', DAY = 864e5, D = null, open = null, last = null;
  var COL = { 英: '--s-en', 現: '--s-ja', 古: '--s-ja', 数: '--s-ma', 日: '--s-so', 世: '--s-so' };
  function col(s) { return '--c:var(' + (COL[s.charAt(0)] || '--ink2') + ')'; }
  function dt(i) { return new Date(Date.parse(D.start + 'T00:00:00Z') + i * DAY); }
  function md(i) { var d = dt(i); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate(); }
  function wd(i) { return WD[dt(i).getUTCDay()]; }
  /* 単元の名前は塾長が決めたまま。長い古文法の「各論（…）/各論（…）」だけ、かっこの中をつないで短く見せる */
  function nm(t) {
    var p = String(t).split('｜');
    if (p.length === 2 && /各論（|総論（/.test(p[1])) p = [p[0] + '（' + p[1].split('/').map(function (x) { return x.replace(/^(各論|総論)（(.*)）$/, '$2').replace(/（.*?）/g, ''); }).join('・') + '）'];
    return p.join(' ');
  }
  function hm(m) { var h = Math.floor(m / 60), x = m % 60; return (h ? '<b>' + h + '</b><span>時間</span>' : '') + (x || !h ? '<b>' + x + '</b><span>分</span>' : ''); }
  function ht(m) { return (m >= 60 ? Math.floor(m / 60) + '時間' : '') + (m % 60 || m < 60 ? m % 60 + '分' : ''); }
  function link(u) { return esc(u + (u.indexOf('?') < 0 ? '?' : '&') + 'openExternalBrowser=1'); }   // LINE の中では、ふつうのブラウザで開く（戻ってきた時にこの画面が残る）
  var CK = '<span class="ck"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="完成"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  var AR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var BK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  /* ---------- 通行証 ---------- */
  function sess() { try { var v = JSON.parse(localStorage.getItem('tp.sess') || 'null'); return v && v.token && v.exp > Date.now() + 60e3 ? v : null; } catch (e) { return null; } }
  function msg(h, p, btn) { $('#app').innerHTML = '<div class="t-wrap msg"><img src="/app/img/bfe5302c08.webp" alt=""><h1>' + h + '</h1><p>' + p + '</p>' + btn + '</div>'; }
  var toPortal = '<a class="t-btn" href="/app/">塾生ポータルを開く</a>';
  function login() {
    var n = 0; try { n = +sessionStorage.getItem('tk.re') || 0; } catch (e) {}
    if (Date.now() - n < 60e3) return msg('開けませんでした', '塾生LINEのメニューからポータルを開いて、「冬期特訓」を押してください。', toPortal);   // 行ったり来たりをくり返さない
    try { sessionStorage.setItem('tk.re', Date.now()); } catch (e) {}
    location.replace('/app/?to=tokkun' + (AS ? '&s=' + AS : ''));
  }
  function api(b) {
    var S = sess(); if (!S) { login(); return new Promise(function () {}); }
    return fetch('/.netlify/functions/tokkun', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token }, body: JSON.stringify(b) }).then(function (r) {
      if (r.status === 401) { try { localStorage.removeItem('tp.sess'); } catch (e) {} login(); return new Promise(function () {}); }
      return r.json().then(function (d) { if (!r.ok || d.error) throw new Error(d.error || r.status); return d; });
    });
  }

  /* ---------- お知らせ・下から出る画面 ---------- */
  var tt;
  function toast(t, undo) { $('#ts span').textContent = t; $('#un').hidden = !undo; $('#ts').classList.add('on'); clearTimeout(tt); tt = setTimeout(hideToast, 4500); }
  function hideToast() { $('#ts').classList.remove('on'); }
  function sheet(id) { hideToast(); $('#sc').classList.add('on'); $(id).classList.add('on'); }
  function shut() { $$('.t-scrim,.t-sheet').forEach(function (e) { e.classList.remove('on'); }); }
  $('#sc').onclick = shut; document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  function up() { scrollTo({ top: 0, behavior: 'smooth' }); }

  /* ---------- 生徒の画面 ---------- */
  function today() { return Math.round((Date.parse(D.today + 'T00:00:00Z') - Date.parse(D.start + 'T00:00:00Z')) / DAY); }
  function set(u, on, quiet) {
    if (D.ro) return toast('見るだけのスタッフは、変えられません');
    u.done = on; open = null; if (on) last = u; draw(); if (!quiet) toast(on ? '復習完成にしました' : '復習完成を取り消しました', on); up();
    api({ op: on ? 'done' : 'undo', id: u.id }).catch(function () { u.done = !on; draw(); toast('保存できませんでした。電波を確かめて、もう一度押してください'); });
  }
  $('#un').onclick = function () { if (last) set(last, false, true); hideToast(); };
  function unitCard(u, T) {
    var many = u.m.length > 2, L = u.i < T ? md(u.i) + 'の分' : u.i > T ? md(u.i) + 'の分' : '今日の' + (D.units.filter(function (x) { return x.i === T; }).indexOf(u) + 1) + 'つ目', n = nm(u.n);
    return '<section class="t-card now-u" style="' + col(u.s) + '"><div class="hd"><span class="sj">' + esc(u.s) + '</span><span>' + L + '</span></div><h2 class="' + (n.length > 18 ? 'long' : '') + '">' + esc(n) + '</h2>' +
      '<div class="hist">' + (u.h.length ? '前の小テスト ' + u.h.map(function (x) { return '<b>' + x[1] + '%</b>'; }).join('<span aria-label="から">→</span>') : 'この範囲の小テストは、まだ受けていません') + '</div>' +
      (u.m.length ? '<div class="stp"><div class="k">' + (/^\d+$/.test(u.m[0].t) ? '正誤特訓を開く' : '教材を開く') + '</div><div class="mats' + (many ? ' many' : '') + '">' + u.m.map(function (x) { return '<a class="t-btn ghost" target="_blank" rel="noopener" href="' + link(x.u) + '">' + esc(x.t) + '</a>'; }).join('') + '</div></div>' : '') +
      (u.done ? '<button type="button" class="t-btn ghost fin" data-undo="' + u.id + '">復習完成を取り消す</button>' : '<button type="button" class="t-btn fin" data-done="' + u.id + '">理由まで説明できた（復習完成）</button>') + '</section>';
  }
  function rowOf(u, T) {
    return '<button type="button" class="next' + (u.done ? ' ok' : '') + '" data-o="' + u.id + '" style="' + col(u.s) + '"><span class="x"><span class="sj">' + esc(u.s) + (u.i < T && !u.done ? '・' + md(u.i) + 'の分' : '') + '</span><b>' + esc(nm(u.n)) + '</b></span>' + (u.done ? CK : AR) + '</button>';
  }
  function draw() {
    var T = today(), N = D.zoom.length, U = D.units, n = U.filter(function (u) { return u.done; }).length, by = function (i) { return U.filter(function (u) { return u.i === i; }); };
    var late = U.filter(function (u) { return u.i < T && !u.done; }), td = by(T), left = late.concat(td.filter(function (u) { return !u.done; }));
    var pick = open != null && U.filter(function (u) { return u.id === open; })[0], cur = pick || left[0], rest = late.concat(td).filter(function (u) { return u !== cur; }), nu = U.filter(function (u) { return u.i > T && !u.done; })[0];
    var go = N - 1 - T, d0 = new Date(Date.parse(D.today + 'T00:00:00Z')), h = '';
    h += '<div class="t-band"><div class="t-brandline"><a class="bk" href="' + (D.staff ? '/app/tokkun/' : '/app/') + '">' + BK + (D.staff ? '全員の進み' : 'ポータル') + '</a><span class="t-nw">' + (go > 0 ? '1/7のテストまで あと' + go + '日' : go === 0 ? '今日は修了テスト' : '冬期特訓') + '</span></div>' +
      '<div class="bn"><h1><span class="sr-only">冬期特訓 </span>' + (d0.getUTCMonth() + 1) + '/' + d0.getUTCDate() + '（' + WD[d0.getUTCDay()] + '）</h1><span class="c">完成した単元<b>' + n + '</b>/ ' + U.length + '</span></div><div class="path" role="img" aria-label="日ごとの進み">' +
      D.zoom.map(function (z, i) { var a = by(i); return '<div class="' + (a.length ? '' : 'rest') + (i === T ? ' now' : '') + '"><i style="--w:' + (a.length ? Math.round(a.filter(function (u) { return u.done; }).length / a.length * 100) : 0) + '%"></i><b>' + dt(i).getUTCDate() + '</b></div>'; }).join('') + '</div></div>';
    if (D.staff) h += '<div class="who"><b>' + esc(D.name) + ' さんの画面</b><span class="t-badge">先生が見ています</span></div>';
    if (cur) h += unitCard(cur, T);
    else {
      var all = n === U.length, t = all ? '全部の単元、完成！' : T < 0 ? '冬期特訓は12/26（土）から' : td.length ? '今日の' + td.length + 'つ、完成！' : '今日はお休み',
        p = all ? (go >= 0 ? '1/7の修了テストで、どれだけ伸びたか見よう。' : 'おつかれさま！') : T < 0 ? 'あなた専用の' + U.length + '単元を、1/7までに仕上げよう。' : 'あと' + (U.length - n) + '単元。このペースなら1/7に間に合うよ。';
      h += '<section class="t-card clear"><img src="/app/img/' + (T < 0 || !td.length && !all ? 'ecf627ba2a' : '847a77fff6') + '.webp" alt=""><h2 class="t-pop">' + t + '</h2><p>' + p + '</p>' + (nu ? '<button type="button" class="t-btn ' + (T < 0 ? '' : 'line') + '" data-o="' + nu.id + '">' + (T < 0 ? '先に始める' : md(nu.i) + 'の分を先にやる') + '</button>' : '') + '</section>';
    }
    // おくれた分が多い時は、3つだけ見せる（長い一覧で、やる気をなくさないように）
    var fold = rest.length > 4 ? 3 : rest.length, ro = function (u) { return rowOf(u, T); };
    h += rest.slice(0, fold).map(ro).join('') + (fold < rest.length ? '<details class="past"><summary>ほかの' + (rest.length - fold) + '単元を見る</summary>' + rest.slice(fold).map(ro).join('') + '</details>' : '');
    if (T >= 0 && T < N) { var z = D.zoom[T], m = D.mine[T];
      h += '<div class="t-sec"><span>今日の勉強時間</span></div><div class="t-card"><div class="tm"><span class="v">' + hm(z + m) + '</span>' + (D.staff ? '' : '<button type="button" class="t-btn sm ghost" id="add">時間を足す</button>') + '</div><div class="sp">' + (z + m ? (z ? '<i style="flex:' + z + '"></i>' : '') + '<i class="o" style="flex:' + (m || .001) + '"></i>' : '') + '</div><div class="sl"><span><i></i>Zoom自習室 <b>' + ht(z) + '</b></span><span><i></i>それ以外 <b>' + ht(m) + '</b></span></div></div>'; }
    var o = '', i, rs = -1;
    for (i = Math.max(T + 1, 0); i < N; i++) {
      var a = by(i);
      if (!a.length && i < N - 1) { if (rs < 0) rs = i; if (i + 1 < N - 1 && !by(i + 1).length) continue; o += '<div class="dy rest"><span class="d">' + md(rs) + (rs < i ? '<small>〜 ' + md(i) + '</small>' : '<small>' + wd(rs) + '</small>') + '</span><span>お休み（たまった分を進めてもOK）</span></div>'; rs = -1; continue; }
      o += '<div class="dy"><span class="d">' + md(i) + '<small>' + wd(i) + '</small></span><ul>' + a.map(function (u) { return '<li style="' + col(u.s) + '"><span class="sj">' + esc(u.s) + '</span><span>' + esc(nm(u.n)) + (u.done ? '<span class="t-badge good" style="margin-left:6px">完成</span>' : '') + '</span></li>'; }).join('') + (i === N - 1 ? '<li class="ex"><b>修了テスト（全科目で100分）</b></li>' : '') + '</ul></div>';
    }
    if (o) h += '<div class="t-sec"><span>' + (T < 0 ? '予定' : 'これからの予定') + '</span></div><div class="t-list">' + o + '</div>';
    var old = U.filter(function (u) { return u.done && u.i !== T && u !== cur; });
    if (old.length) h += '<details class="past"><summary>終わった単元を見る（' + old.length + '）</summary>' + old.map(function (u) { return rowOf(u, T); }).join('') + '</details>';
    $('#app').className = 't-wrap'; $('#app').innerHTML = h;
    var get = function (id) { return U.filter(function (u) { return u.id === +id; })[0]; };
    $$('[data-done]').forEach(function (b) { b.onclick = function () { set(get(b.dataset.done), true); }; });
    $$('[data-undo]').forEach(function (b) { b.onclick = function () { set(get(b.dataset.undo), false); }; });
    $$('[data-o]').forEach(function (b) { b.onclick = function () { open = +b.dataset.o; draw(); up(); }; });
    if ($('#add')) $('#add').onclick = function () { ti = T; pm(D.mine[T]); $$('#dd button')[1].disabled = T < 1; sheet('#sh'); };
  }
  var mv = 0, ti = 0;
  function pm(v) { mv = Math.max(0, Math.min(900, v)); $('#mv').innerHTML = hm(mv); $$('#dd button').forEach(function (b, i) { b.setAttribute('aria-selected', (i ? today() - 1 : today()) === ti); }); }
  $$('[data-m]').forEach(function (b) { b.onclick = function () { pm(+b.dataset.m ? mv + +b.dataset.m : 0); }; });
  $$('#dd button').forEach(function (b, i) { b.onclick = function () { ti = today() - i; pm(D.mine[ti]); }; });
  $('#ok').onclick = function () {
    var i = ti, was = D.mine[i], v = mv, day = dt(i).toISOString().slice(0, 10); D.mine[i] = v; shut(); draw(); toast((i === today() ? '今日' : 'きのう') + 'の時間を保存しました');
    api({ op: 'time', day: day, min: v }).catch(function () { D.mine[i] = was; draw(); toast('保存できませんでした。電波を確かめて、もう一度入れてください'); });
  };

  /* ---------- 先生の画面 ---------- */
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function staff() {
    var T = today(), N = D.people[0] ? D.people[0].d.length : 0, P = D.people.map(function (p) {
      var t = sum(p.d.map(function (c) { return c[0]; })), all = sum(p.d.map(function (c) { return c[1]; })), plan = sum(p.d.map(function (c, i) { return i < T ? c[1] : 0; })), mn = p.zoom.map(function (z, i) { return z + p.mine[i]; });
      var idle = 0; for (var i = Math.min(T, N - 1); i >= 0 && !mn[i]; i--) idle++;
      return { p: p, t: t, all: all, lag: plan - t, mn: mn, min: sum(mn), idle: idle };
    }).sort(function (a, b) { return b.lag - a.lag || a.min - b.min; });
    var work = []; for (var i = 0; i < N; i++) if (D.people.some(function (p) { return p.d[i][1]; })) work.push(i);
    var d0 = new Date(Date.parse(D.now) + 9 * 36e5), late = P.filter(function (x) { return T >= 0 && (x.lag > 0 || x.idle > 1); });
    var why = function (x) { return [x.lag > 0 ? x.lag + '単元おくれ' : '', x.idle > 1 ? x.idle + '日間、勉強の記録なし' : x.idle && x.lag > 0 ? '今日はまだ記録なし' : ''].filter(Boolean).join('・'); };
    var h = '<a class="bk" href="/app/admin/">' + BK + '管理画面</a><h1>冬期特訓の進み</h1><p class="sub1">' + (d0.getUTCMonth() + 1) + '/' + d0.getUTCDate() + '（' + WD[d0.getUTCDay()] + '）' + d0.toISOString().slice(11, 16).replace(/^0/, '') + ' 時点・' + P.length + '人' + (T < 0 ? '・12/26（土）から' : '') + '</p>';
    if (T >= 0) h += '<div class="t-sec" style="margin-top:0"><span>声をかける人</span></div><div class="t-card" style="padding:0">' + (late.length ? late.map(function (x) { return '<div class="call"><div><b>' + esc(x.p.name) + '</b><p>' + why(x) + '</p></div><button type="button" class="t-btn sm line" data-l="' + x.p.id + '">LINEの文を作る</button></div>'; }).join('') : '<div class="call"><p>今は、いません。みんな予定どおりです</p></div>') + '</div>';
    h += '<div class="t-sec"><span>全員</span><span class="lg"><span><i class="q" style="background:var(--good)"></i>完成</span><span><i class="q" style="background:var(--warn-soft);box-shadow:inset 0 0 0 1.5px var(--warn)"></i>おくれ</span></span></div><div class="t-card" style="padding:0"><div class="sr"><span>生徒</span><span class="cells">' + work.map(function (i) { return '<i class="h">' + md(i) + '</i>'; }).join('') + '</span><span>完成</span><span>予定との差</span><span>勉強時間</span><span></span></div>' +
      P.map(function (x) { return '<div class="sr"><b>' + esc(x.p.name) + '</b><span class="cells cw">' + work.map(function (i) { var c = x.p.d[i], full = c[1] && c[0] === c[1]; return '<i class="' + (!c[1] ? '' : full ? 'c2' : c[0] ? 'c1' + (i < T ? ' hl' : '') : i < T ? 'ms' : '') + '" title="' + md(i) + '：' + c[0] + ' / ' + c[1] + '">' + (full ? c[0] : '') + '</i>'; }).join('') + '</span><span><span class="v"><b>' + x.t + '</b><span>/ ' + x.all + '</span></span></span><span>' +
        (x.t === x.all && x.all ? '<span class="t-badge good">全部完成</span>' : x.lag > 0 ? '<span class="t-badge warn">' + x.lag + '単元おくれ</span>' : x.lag < 0 ? '<span class="t-badge good">' + -x.lag + '単元先</span>' : '<span class="t-badge">予定どおり</span>') + '</span><span class="hm"><span class="kk">勉強時間</span><b class="pct">' + (x.min / 60).toFixed(1) + '</b>時間</span><span class="bt"><a class="t-btn sm ghost" href="/app/tokkun/?s=' + x.p.id + '">画面を見る</a></span></div>'; }).join('') + '</div>';
    $('#app').className = 'sw'; $('#app').innerHTML = h;
    $$('[data-l]').forEach(function (b) { b.onclick = function () {
      var x = P.filter(function (y) { return y.p.id === b.dataset.l; })[0], f = String(x.p.name).trim().split(/[\s　]+/)[0];
      $('#lh').textContent = x.p.name + ' さんへの文';
      $('#lt').value = f + 'さん、冬期特訓おつかれさま！\n今、完成した単元は' + x.t + 'こ（全部で' + x.all + 'こ）です。' + (x.lag > 0 ? '\n予定より' + x.lag + 'こ分うしろなので、今日はまず1こだけ完成させよう。' : '\n今日は30分だけでも、進めてみよう。') + '\n順番を入れかえても、1/7までに終われば大丈夫。\nわからない所があれば、いつでも聞いてください！';
      sheet('#ls'); }; });
  }
  $('#lc').onclick = function () { var t = $('#lt'), done = function () { shut(); toast('コピーしました'); }, old = function () { t.focus(); t.select(); try { document.execCommand('copy'); } catch (e) {} done(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, old); else old(); };

  /* ---------- はじめ・画面に戻った時に読み直す ---------- */
  var at = 0;
  function load() {
    var S = sess(); if (!S) return login();
    var teacher = S.profile && S.profile.role === 'staff';
    return api(teacher && !AS ? { op: 'all' } : { op: 'get', student: AS || undefined }).then(function (d) {
      at = Date.now(); try { sessionStorage.removeItem('tk.re'); } catch (e) {}
      if (d.none) return msg('冬期特訓は、参加する人だけの画面です', '参加しているのに開けない時は、塾生LINEで教えてください。', toPortal);
      D = d; d.people ? staff() : draw();
    }).catch(function (e) { console.error(e); if (!D) { msg('読み込めませんでした', '電波を確かめて、もう一度開いてください。', '<button type="button" class="t-btn" id="re">もう一度読み込む</button>'); $('#re').onclick = load; } });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && D && Date.now() - at > 60e3 && !$('.t-sheet.on')) load(); });
  load();
})();
