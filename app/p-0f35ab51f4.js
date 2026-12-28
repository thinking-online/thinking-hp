/*
 * 本番の塾生ポータル：ログインと、本物のデータの用意
 *
 * 画面そのものは見本（Artifact）と同じもの（scripts/build-app.js が app/index.html を作る）。
 * ここでやること
 *   1. LINE でログイン → サーバー（auth-line）が本人か確かめて、通行証（1時間）を出す
 *   2. Supabase から本人のデータを読む（見られる範囲はデータベースの行の守りが決める）
 *   3. 見本が使う形（window.TP）にそろえて、見本の本体（__TP_RUN）を動かす
 *   4. 「終わった」「後にする」は portal-api に送って保存する
 * 先生が開いた時は、上で選んだ生徒の画面を見られる。
 */
(function () {
  // 本当の時刻（通行証の期限は、見本の日付にしても本当の時刻で確かめる）
  var REAL_NOW = Date.now.bind(Date);
  var LIFF_ID = '2010454771-xOstJdRg';
  var JOIN_URL = '';  // 入塾の手続きの住所（決まったら入れる）
  var SB_URL = 'https://kfjewvmwflpusoofigsj.supabase.co';
  var SB_KEY = 'sb_publishable_-B9fRdTiZcPUVBWXAorIXA_YCEPIvxR';  // 公開してよい鍵。読める範囲は通行証と行の守りで決まる

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]; }); }

  /* ---------- 入口の表示 ---------- */
  var gc = $('#gc');
  var ICON = {
    ok: '<path d="M6 12.5l4 4 8-9"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'
  };
  function mark(kind, cls) { return '<div class="gmark ' + (cls || '') + '" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICON[kind] + '</svg></div>'; }
  function show(h) {
    $('#tpStage').hidden = true; $('#gate').hidden = false;
    gc.classList.add('in'); gc.innerHTML = h;
    requestAnimationFrame(function () { requestAnimationFrame(function () { gc.classList.remove('in'); }); });
  }
  function showRetry() {
    show(mark('warn', 'w') + '<h1>確認できませんでした</h1><p>ログインの有効期限が切れている可能性があります。お手数ですが、もう一度ログインしてください。</p>' +
      '<button class="btn" type="button" id="again">もう一度ログインする</button>');
    $('#again').onclick = function () { keep(null); try { liff.logout(); } catch (e) {} location.reload(); };
  }
  function load(src) { return new Promise(function (ok, ng) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); }); }

  var S = null; // { token, exp, profile }

  /* 通行証は1時間。開くたびに LINE の確認をやり直すと遅いので、切れるまでは端末に持っておいて使い回す */
  var KEEP = 'tp.sess';
  function kept() { try { var v = JSON.parse(localStorage.getItem(KEEP) || 'null'); return v && v.exp > REAL_NOW() + 5 * 60e3 ? v : null; } catch (e) { return null; } }
  function keep(v) { try { v ? localStorage.setItem(KEEP, JSON.stringify(v)) : localStorage.removeItem(KEEP); } catch (e) {} }
  var liffReady = null;
  function liffInit() {
    return liffReady || (liffReady = load('https://static.line-scdn.net/liff/edge/2/sdk.js').then(function () { return liff.init({ liffId: LIFF_ID }); }));
  }

  /* 印刷用に端末のブラウザで開いた時（?print=…#s=…）：LINE の中から通行証を受け取っている */
  var Q = new URLSearchParams(location.search), PRINT = Q.get('print');
  if (PRINT) {
    try { S = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent((location.hash.match(/[#&]s=([^&]+)/) || [])[1] || ''))))); } catch (e) { S = null; }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (!S || !(S.exp > REAL_NOW())) S = null;
  } else S = kept();
  /* タスクボード（/app/tasks/）・共通テスト講座（/app/kyotsu/）から LINE のログインに行くと、LINE はこのページ（/app/）に「?liff.state=/tasks/…」を付けて戻してくる。
     ここで塾生ポータルを開いてしまわず、LINE のログインを受け取ってから、元のタスクボードへ送り返す */
  var BACK = Q.get('liff.state') || '';
  /* 冬期特訓（/app/tokkun/）で通行証が切れた時は「?to=tokkun」でここへ来る。入り直して通行証を置けたら、戻す（置けない端末では、ふつうにポータルを開く＝行ったり来たりしない） */
  /* 過去問カルテ（/app/kakomon/）も同じ（?to=kakomon） */
  var TOKKUN = Q.get('to') === 'tokkun' || Q.get('to') === 'kakomon';
  function toTokkun() { if (!TOKKUN || !kept()) return false; if (Q.get('to') === 'kakomon') { var as = Q.get('as') || ''; location.replace('/app/kakomon/' + (/^T\d{4,6}$/.test(as) ? '?as=' + as : '')); return true; } var s = Q.get('s') || ''; location.replace('/app/tokkun/' + (/^[0-9a-f-]{36}$/i.test(s) ? '?s=' + s : '')); return true; }
  if (/^\/(tasks|kyotsu)\/([?#]|$)/.test(BACK)) {
    var goBack = function () { location.replace('/app' + BACK); };
    liffInit().then(goBack, goBack);
  }
  else if (S && toTokkun()) { /* 戻る */ }
  else
  if (PRINT && !S) show(mark('warn', 'w') + '<h1>印刷の画面を開けませんでした</h1><p>時間がたって、ログインの有効期限が切れています。塾生ポータルに戻って、もう一度「印刷する」を押してください。</p>');
  else ((S && !/[?&]relink=/.test(location.search)) ? start().then(function () { liffInit().catch(function () {}); }) : login())
    .catch(function (e) {
      if (e && e.portal) { keep(null); return showRetry(); }
      if (S) { console.error(e); return show(mark('warn', 'w') + '<h1>読み込めませんでした</h1><p>通信の状態を確かめて、少し待ってから開き直してください。</p>'); }
      show(mark('phone') + '<h1>LINEアプリから開いてください</h1><p>このページは、塾生LINEのメニューからご利用いただけます。</p>');
    });

  // LINE の ID トークンは1時間で切れる。ブラウザに古いものが残っていると、ログインが断られる。
  // 切れている（あと1分以内も）時は、一度だけ LINE に入り直す（くり返しはしない）
  function staleTok() {
    var d = null; try { d = liff.getDecodedIDToken(); } catch (e) {}
    if (d && d.exp * 1000 > Date.now() + 60e3) { try { sessionStorage.removeItem('tp_relog'); } catch (e) {} return false; }
    var n = 0; try { n = +sessionStorage.getItem('tp_relog') || 0; sessionStorage.setItem('tp_relog', n + 1); } catch (e) {}
    if (n >= 1) return false;
    try { liff.logout(); } catch (e) {}
    liff.login({ redirectUri: location.href }); return true;
  }
  function login() { return liffInit()
    .then(function () {
      if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }
      if (staleTok()) return;
      return invite().then(function (stop) { return stop || join(); }).then(function (stop) { return stop || relink(); }).then(function (stop) { if (!stop) return signIn(); });
    }); }

  /* スタッフの招待リンク（?invite=…）：開いた人の LINE をスタッフとして登録してから、ふつうに入る */
  function invite() {
    var t = (location.search.match(/[?&]invite=([A-Za-z0-9_-]+)/) || [])[1];
    if (!t) return Promise.resolve(false);
    return fetch('/.netlify/functions/staff-invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: liff.getIDToken(), invite: t }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === 'ok') { try { history.replaceState(null, '', location.pathname); } catch (e) {} return false; }
        var msg = { used: 'この招待リンクは、すでに使われています。', expired: 'この招待リンクは、期限が切れています。', taken: 'このLINEは、生徒・保護者として登録されているため、スタッフにはできません。', bad: 'この招待リンクは使えません。' }[d.status];
        if (!msg) return showRetry(), true;
        show(mark('info') + '<h1>スタッフの登録ができませんでした</h1><p>' + msg + '</p><p class="gnote">お手数ですが、塾長に新しい招待リンクをお願いしてください。</p>');
        return true;
      });
  }

  /* 自習室の招待リンク（?join=…）：開いた人の LINE を「自習室だけ使う人」として登録してから、ふつうに入る */
  function join() {
    var t = (location.search.match(/[?&]join=([A-Za-z0-9_-]+)/) || [])[1];
    if (!t) return Promise.resolve(false);
    show(mark('info') + '<h1>登録しています…</h1><p>そのまま少しお待ちください。</p>');
    return fetch('/.netlify/functions/member-invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: liff.getIDToken(), join: t }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === 'ok') { try { history.replaceState(null, '', location.pathname); } catch (e) {} return false; }
        var msg = { used: 'この招待リンクは、すでに使われています。', expired: 'この招待リンクは、期限が切れています。', taken: 'このLINEは、すでに登録されています。いつものメニューから開いてください。', bad: 'この招待リンクは使えません。' }[d.status];
        if (!msg) return showRetry(), true;
        show(mark('info') + '<h1>登録ができませんでした</h1><p>' + msg + '</p><p class="gnote">お手数ですが、THINKINGに新しい招待リンクをお願いしてください。</p>');
        return true;
      });
  }

  /* LINE のつなぎ直しリンク（?relink=…）：LINE を作り直した生徒が、新しい LINE の中で開く。その LINE をその生徒につないでから、ふつうに入る */
  function relink() {
    var t = (location.search.match(/[?&]relink=([A-Za-z0-9_-]+)/) || [])[1];
    if (!t) return Promise.resolve(false);
    keep(null); S = null;
    show(mark('info') + '<h1>LINEをつないでいます…</h1><p>そのまま少しお待ちください。</p>');
    return fetch('/.netlify/functions/line-relink', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: liff.getIDToken(), relink: t }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.status === 'ok') {
          // つながったことを少し見せてから、ふつうにポータルへ
          try { history.replaceState(null, '', location.pathname); } catch (e) {}
          show(mark('ok', 'g') + '<h1>LINEをつなぎ直しました</h1><p class="gwho">' + esc(d.name || '') + ' さん</p><p>これからは、このLINEからポータルに入れます。ポータルを開いています…</p>');
          return new Promise(function (ok) { setTimeout(function () { ok(false); }, 1800); });
        }
        var msg = { used: 'このリンクは、すでに使われています。', expired: 'このリンクは、期限が切れています。', taken: 'このLINEは、すでにほかの人として登録されています。', bad: 'このリンクは使えません。' }[d.status];
        if (!msg) return showRetry(), true;
        show(mark('info') + '<h1>LINEをつなげませんでした</h1><p>' + msg + '</p><p class="gnote">お手数ですが、THINKINGに新しいリンクをお願いしてください。</p>');
        return true;
      });
  }

  function signIn() {
    return liffInit().then(function () {
      return fetch('/.netlify/functions/auth-line', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: liff.getIDToken() }) })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.status === 'ok') {
            S = { token: d.session, exp: d.expiresAt, profile: d.profile };
            keep(S);
            if (/^(student|staff)$/.test(d.profile.role) && toTokkun()) return;
            if (d.profile.role === 'student' || d.profile.role === 'staff') return start();
            show(mark('ok', 'g') + '<h1>ログインできました</h1><p class="gwho">' + esc(d.profile.name) + ' 様</p>' +
              '<p class="gnote">保護者の方のページは現在準備中です。完成後は、このページからそのままご利用いただけます。</p>');
          } else if (d.status === 'new') {
            show(mark('info') + '<h1>ご登録が見つかりません</h1><p class="gwho">LINEのお名前：' + esc(d.lineName) + '</p>' +
              '<p>入塾のお手続きがお済みでない方は、ご案内したリンクからお申し込みください。お手続きが完了すると、こちらからご利用いただけます。</p>' +
              (JOIN_URL ? '<a class="btn" href="' + JOIN_URL + '">入塾のお手続きへ</a>' : '') +
              '<p class="gnote">お手続きがお済みの方は、お手数ですが塾生LINEにてお知らせください。</p>');
          } else if (d.status === 'left') {
            show(mark('info') + '<h1>ご利用期間が終了しています</h1><p class="gwho">' + esc(d.name) + ' 様</p><p>再開をご希望の場合は、塾生LINEにてご連絡ください。</p>');
          } else {
            showRetry();
          }
        });
    }); }

  /* ---------- 先生（スタッフ）：生徒の切りかえ ----------
     ホームの上に「いま見ている生徒」。押すと全画面で探せる（名前・ふりがな・番号・ペンネーム、学年でしぼる）。
     左右の矢印で、前・次の生徒へ。最近見た生徒は上に出る（この端末だけ） */
  var GRADES = ['高3', '高2', '高1', '既卒'];
  function gradeRank(g) { var i = GRADES.indexOf(g); return i < 0 ? GRADES.length : i; }
  function sNm(s) { return (s.people && s.people.name) || s.code; }
  function sKana(s) { return (s.people && s.people.name_kana) || ''; }
  function sortStudents(rows) {
    return rows.slice().sort(function (a, b) {
      return (b.beta ? 1 : 0) - (a.beta ? 1 : 0) || gradeRank(a.grade) - gradeRank(b.grade) || (sKana(a) || sNm(a)).localeCompare(sKana(b) || sNm(b), 'ja') || (a.code < b.code ? -1 : 1);
    });
  }
  // 探す時の形をそろえる：全角半角・カタカナ→ひらがな・空白なし・小文字
  function fold(t) {
    return String(t || '').normalize('NFKC').replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/\s+/g, '').toLowerCase();
  }
  function recentGet() { try { return JSON.parse(localStorage.getItem('tpa.staff.recent') || '[]'); } catch (e) { return []; } }
  function goStudent(pid, saki) {
    try { sessionStorage.setItem('tp.as', pid); if (saki) sessionStorage.setItem('tp.saki', '1'); else sessionStorage.removeItem('tp.saki'); } catch (x) {}
    try { var r = recentGet().filter(function (x) { return x !== pid; }); r.unshift(pid); localStorage.setItem('tpa.staff.recent', JSON.stringify(r.slice(0, 5))); } catch (x) {}
    location.reload();
  }
  var IC = {
    l: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    s: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>', x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  function staffBar(p, students, view) {
    var i = students.findIndex(function (s) { return s.person_id === view; }), cur = students[i];
    if (!cur) return;
    var bar = document.createElement('div'); bar.className = 'asbar';
    bar.innerHTML = '<button type="button" class="as-nav" data-d="-1" aria-label="前の生徒"' + (i > 0 ? '' : ' disabled') + '>' + IC.l + '</button>' +
      '<button type="button" class="as-who" aria-label="表示する生徒を選ぶ"><span class="t"><small>表示中' + (p.ro ? '<span class="as-ro">見るだけ</span>' : '') + (cur.beta ? '<span class="as-ro as-beta">' + (SAKI ? '先の見本' : '今の画面') + '</span>' : '') + '</small><b>' + esc(sNm(cur)) + '</b><i>' + esc([cur.grade, cur.code, SAKI ? '2/3（水）の画面' : ''].filter(Boolean).join('・')) + '</i></span><span class="s">' + IC.s + '</span></button>' +
      '<button type="button" class="as-nav" data-d="1" aria-label="次の生徒"' + (i < students.length - 1 ? '' : ' disabled') + '>' + IC.r + '</button>';
    var top = document.querySelector('#p-home .top'); top.parentNode.insertBefore(bar, top.nextSibling);
    Array.prototype.forEach.call(bar.querySelectorAll('.as-nav'), function (b) { b.onclick = function () { var s = students[i + +b.dataset.d]; if (s) goStudent(s.person_id); }; });
    bar.querySelector('.as-who').onclick = function () { picker(students, view); };
  }
  function picker(students, view) {
    var g = '', q = '';
    var counts = {}; students.forEach(function (s) { if (s.beta) return; var k = GRADES.indexOf(s.grade) < 0 ? 'その他' : s.grade; counts[k] = (counts[k] || 0) + 1; });
    var nReal = students.filter(function (s) { return !s.beta; }).length;
    var chips = [''].concat(GRADES.filter(function (k) { return counts[k]; }), counts['その他'] ? ['その他'] : []);
    var el = document.createElement('div'); el.className = 'stpk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '生徒を選ぶ');
    el.innerHTML = '<div class="stpk-top"><div class="stpk-h"><b>生徒を選ぶ</b><span>' + nReal + '人</span><button type="button" class="stpk-x" aria-label="閉じる">' + IC.x + '</button></div>' +
      '<label class="stpk-q">' + IC.s + '<input type="search" enterkeyhint="go" autocomplete="off" placeholder="名前・ふりがな・番号で探す" aria-label="生徒を探す"><button type="button" class="clr" aria-label="消す" hidden>' + IC.x + '</button></label>' +
      '<div class="stpk-chips" role="tablist" aria-label="学年">' + chips.map(function (k) { return '<button type="button" role="tab" data-g="' + esc(k) + '">' + (k || 'すべて') + '<em>' + (k ? counts[k] : nReal) + '</em></button>'; }).join('') + '</div></div>' +
      '<div class="stpk-list"></div>';
    document.body.appendChild(el);
    var inp = el.querySelector('input'), list = el.querySelector('.stpk-list'), clr = el.querySelector('.clr'), shown = [];
    var bodyOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function close() { el.classList.remove('on'); document.body.style.overflow = bodyOverflow; document.removeEventListener('keydown', onKey); setTimeout(function () { el.remove(); }, 200); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    function hit(s, f) {
      if (!f) return { ok: true };
      var nm = fold(sNm(s)), kn = fold(sKana(s)), cd = fold(s.code), pn = fold(s.pen_name);
      if (nm.indexOf(f) >= 0) return { ok: true, at: 'nm' };
      if (kn.indexOf(f) >= 0) return { ok: true, at: 'kn' };
      if (cd.indexOf(f) >= 0) return { ok: true, at: 'cd' };
      if (pn && pn.indexOf(f) >= 0) return { ok: true, at: 'pn' };
      return { ok: false };
    }
    // 見本の生徒は2行：今のポータル（塾生と同じ画面）と、先の見本（2/3・まだ出していない機能つき）
    function rows(s) { return s.beta ? row(s, false) + row(s, true) : row(s); }
    function row(s, saki) {
      var on = s.person_id === view && (!s.beta || saki === SAKI), sub = s.beta ? (saki ? '2/3の日付・出す前の機能つき' : '今日の日付・塾生と同じ画面') : s.pen_name ? sKana(s) + (sKana(s) ? '・' : '') + 'ペンネーム ' + s.pen_name : sKana(s);
      return '<button type="button" class="stpk-r' + (on ? ' cur' : '') + '" data-id="' + esc(s.person_id) + '"' + (saki ? ' data-saki="1"' : '') + (on ? ' aria-current="true"' : '') + '><span class="t"><b>' + esc(sNm(s)) + (s.beta ? '<span class="as-ro as-beta">' + (saki ? '先の見本' : '今の画面') + '</span>' : '') + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
        '<span class="m">' + esc(s.grade || '') + '<span>' + esc(s.code) + '</span></span></button>';
    }
    function paint() {
      var f = fold(q);
      Array.prototype.forEach.call(el.querySelectorAll('[data-g]'), function (b) { var on = b.dataset.g === g; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      clr.hidden = !q;
      shown = students.filter(function (s) { var k = GRADES.indexOf(s.grade) < 0 ? 'その他' : s.grade; return (!g || k === g) && hit(s, f).ok; });
      var h = '';
      if (!shown.length) h = '<p class="stpk-empty">' + (q ? '「' + esc(q) + '」に当てはまる生徒はいません' : 'この学年の生徒はいません') + '</p>';
      else if (f) h = '<div class="stpk-sec"><span>見つかった生徒</span><span>' + shown.length + '人</span></div><div class="stpk-g">' + shown.map(rows).join('') + '</div>';
      else {
        var rec = recentGet().map(function (id) { return students.find(function (s) { return s.person_id === id; }); }).filter(function (s) { return s && (!g || s.grade === g || (g === 'その他' && GRADES.indexOf(s.grade) < 0)); }).slice(0, 5);
        // 見本（見本 太郎）は、いつもいちばん上。すぐ戻れるように
        var pin = students.filter(function (s) { return s.beta; });
        if (pin.length && !g) h += '<div class="stpk-sec"><span>見本の生徒</span></div><div class="stpk-g">' + pin.map(rows).join('') + '</div>';
        rec = rec.filter(function (s) { return !s.beta; });
        if (rec.length && !g) h += '<div class="stpk-sec"><span>最近見た生徒</span></div><div class="stpk-g">' + rec.map(function (s) { return row(s); }).join('') + '</div>';
        var groups = {}; shown.forEach(function (s) { if (s.beta) return; var k = GRADES.indexOf(s.grade) < 0 ? 'その他' : s.grade; (groups[k] = groups[k] || []).push(s); });
        chips.slice(1).forEach(function (k) { if (groups[k]) h += '<div class="stpk-sec"><span>' + esc(k) + '</span><span>' + groups[k].length + '人</span></div><div class="stpk-g">' + groups[k].map(function (s) { return row(s); }).join('') + '</div>'; });
      }
      list.innerHTML = h;
    }
    inp.oninput = function () { q = inp.value; paint(); list.scrollTop = 0; };
    inp.onkeydown = function (e) { if (e.key === 'Enter' && shown.length && fold(q)) { e.preventDefault(); pick(shown[0].person_id); } };
    clr.onclick = function (e) { e.preventDefault(); inp.value = q = ''; paint(); inp.focus(); };
    Array.prototype.forEach.call(el.querySelectorAll('[data-g]'), function (b) { b.onclick = function () { g = b.dataset.g; paint(); list.scrollTop = 0; }; });
    el.querySelector('.stpk-x').onclick = close;
    function pick(id, saki) { if (id === view && !!saki === SAKI) return close(); var r = list.querySelector('[data-id="' + id + '"]' + (saki ? '[data-saki]' : '')); if (r) r.classList.add('busy'); goStudent(id, saki); }
    list.onclick = function (e) { var r = e.target.closest('.stpk-r'); if (r) pick(r.dataset.id, !!r.dataset.saki); };
    paint();
    requestAnimationFrame(function () { el.classList.add('on'); });
    var c = list.querySelector('.stpk-r.cur'); if (c && !recentGet().length) c.scrollIntoView({ block: 'center' });
  }

  /* ---------- 読み書き ---------- */
  function sb(path, init) {
    init = init || {};
    return fetch(SB_URL + '/rest/v1/' + path, {
      method: init.method || 'GET',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + S.token, 'Content-Type': 'application/json' },
      body: init.body
    }).then(function (r) {
      if (r.status === 401) { var e = new Error('expired'); e.portal = 1; throw e; }
      if (!r.ok) throw new Error('read ' + r.status);
      return r.json();
    });
  }
  function api(body) {
    // 見るだけのスタッフは、書きかえを送らない（サーバーでも断る）
    if (S.profile && S.profile.ro) { var x = new Error('read_only'); x.code = 'read_only'; return Promise.reject(x); }
    return fetch('/.netlify/functions/portal-api', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) { var e = new Error(d.error || r.status); e.code = d.error; if (r.status === 401) e.portal = 1; throw e; } return d; }); });
  }
  function note(t) { var x = $('#toastTx'), w = $('#toast'); if (!x || !w) return; x.textContent = t; w.classList.add('on'); setTimeout(function () { w.classList.remove('on'); }, 3200); }
  var RO_MSG = '見るだけのアカウントなので、変更は保存されません';
  function writeFail(e) { if (e && e.portal) { keep(null); return showRetry(); } note(e && e.code === 'read_only' ? RO_MSG : '保存できませんでした。通信を確かめて、もう一度お試しください'); }

  /* ---------- 間違いノート（写真の質問・添削・問題集の履歴）：サーバー（ask_notes）にも残す ----------
     前はスマホの中（localStorage の tp.askHist2）だけだった。開いた時にサーバーの分とスマホの分を合わせ（同じ番号はスマホの方を使う）、
     サーバーに無い・中身が変わった物だけ送る。先生が生徒の画面を見ている時はサーバーの分だけを見せ、送らない（スマホにも書かない）。 */
  function notesSetup(server, mine) {
    var TP = window.TP, sent = {};
    var srv = server ? server.map(function (x) { return x.item; }).filter(function (h) { return h && h.id; }) : null;
    TP.notesRO = !mine;
    if (!mine) { TP.notes = srv || []; return; }
    // スマホの分：別の人がこの端末で使った分・見本の分（番号が小さい）は混ぜない。持ち主の印がまだ無ければ（この直しの前から使っていた端末）、今の人の分とみなす
    var local = null, owner = null;
    try { local = JSON.parse(localStorage.getItem('tp.askHist2') || 'null'); owner = localStorage.getItem('tp.askHist2.who'); } catch (e) {}
    if (owner && owner !== S.profile.pid) local = null;
    local = (local || []).filter(function (h) { return h && h.id >= 1.6e12 && ['q', 'ten', 'drill'].indexOf(h.type) >= 0; });
    try { localStorage.setItem('tp.askHist2.who', S.profile.pid); } catch (e) {}
    if (srv) srv.forEach(function (h) { sent[h.id] = JSON.stringify(h); });
    if (!srv) { TP.notes = local; TP.saveNotes = function () {}; return; }   // 読めなかった時は今までどおりスマホの分だけ（送らない）
    // あとからサーバーの答えの記録で足した分（job 印つき）は、同じ質問がスマホにあればスマホの分をその番号にそろえる（2つに分かれないように）
    srv.forEach(function (h) {
      if (!h.job) return;
      for (var i = 0; i < local.length; i++) {
        var l = local[i];
        if (!l.job && l.type === h.type && l.unit === h.unit && Math.abs(l.id - h.id) < 36e5) { l.id = h.id; l.job = h.job; break; }
      }
    });
    var by = {};
    srv.forEach(function (h) { by[h.id] = h; });
    local.forEach(function (h) { by[h.id] = h; });
    TP.notes = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.id - a.id; }).slice(0, 40);
    try { localStorage.setItem('tp.askHist2', JSON.stringify(TP.notes)); } catch (e) {}
    var t = null, busy = false;
    function flush() {
      if (busy) { t = setTimeout(flush, 1500); return; }
      var list = (TP.notesNow || []).filter(function (h) { return h && h.id && sent[h.id] !== JSON.stringify(h); });
      if (!list.length) return;
      var batch = [], size = 0;   // 1回 3MB くらいまで（写真が入るので）
      for (var i = 0; i < list.length && batch.length < 30; i++) { var n = JSON.stringify(list[i]).length; if (batch.length && size + n > 3e6) break; batch.push(list[i]); size += n; }
      var snap = batch.map(function (h) { return JSON.stringify(h); });
      busy = true;
      api({ op: 'notes', items: batch }).then(function () {
        busy = false; batch.forEach(function (h, k) { sent[h.id] = snap[k]; });
        if (list.length > batch.length) t = setTimeout(flush, 300);
      }).catch(function () { busy = false; t = setTimeout(flush, 30000); });   // 通信が切れていたら30秒後にもう一度
    }
    TP.saveNotes = function (list) { TP.notesNow = list; clearTimeout(t); t = setTimeout(flush, 1200); };
    TP.saveNotes(TP.notes);   // スマホにだけあった分を、ここでサーバーに写す
  }

  /* ---------- シンク（AI）：見本の sample(…) / sample.json(…) を、サーバーの /.netlify/functions/ai につなぐ ---------- */
  function aiErr(code) { var e = new Error(code); e.code = code; return e; }
  function toB64(img) {
    // Blob / dataURL を、長い辺 1568px までの JPEG にして base64 で送る（写真が大きすぎると遅くなるため）
    return new Promise(function (ok, ng) {
      var url = typeof img === 'string' ? img : URL.createObjectURL(img), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1568 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        if (typeof img !== 'string') URL.revokeObjectURL(url);
        ok({ type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.88).split(',')[1] });
      };
      im.onerror = function () { ng(aiErr('bad_image')); };
      im.src = url;
    });
  }
  function aiCall(body, o) {
    o = o || {};
    return Promise.all((o.images || []).map(toB64)).then(function (imgs) {
      body.images = imgs; body.tier = o.modelTier === 'complex' ? 'complex' : 'quick'; if (o.effort) body.effort = o.effort; if (o.task) body.task = o.task;
      return fetch('/.netlify/functions/ai', { method: 'POST', signal: o.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token }, body: JSON.stringify(body) });
    }).then(function (r) {
      if (r.status === 503) throw aiErr('sampling_disabled');
      if (r.status === 401) throw aiErr('expired');
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (d) { throw aiErr(d.error || 'server'); });
      return r;
    }, function (e) { throw (e && e.name === 'AbortError') ? aiErr('cancelled') : e; });
  }
  /* 写真の解説・添削のように時間がかかるものは、サーバーの裏で考えてもらい（ai-background）、できたら取りに行く。
     ふつうの口だと、考えている途中で通信が切れることがあるため */
  function aiJob(body, o) {
    var id = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); });
    body.job = id; body.async = true;
    var t0 = Date.now(), H = { Authorization: 'Bearer ' + S.token };
    var wait = function (ms) { return new Promise(function (ok, ng) { var t = setTimeout(ok, ms); if (o.signal) o.signal.addEventListener('abort', function () { clearTimeout(t); ng(aiErr('cancelled')); }, { once: true }); }); };
    function poll() {
      if (o.signal && o.signal.aborted) return Promise.reject(aiErr('cancelled'));
      if (Date.now() - t0 > 300000) return Promise.reject(aiErr('timeout'));
      return fetch('/.netlify/functions/ai?job=' + id, { headers: H, signal: o.signal }).then(function (r) {
        if (r.status === 401) throw aiErr('expired');
        return r.ok ? r.json() : { status: 'waiting' };
      }, function (e) { if (e && e.name === 'AbortError') throw aiErr('cancelled'); return { status: 'waiting' }; }).then(function (d) {
        if (d.status === 'done') { if (d.http === 200 && d.result && d.result.json !== undefined) return d.result.json; throw aiErr((d.result && d.result.error) || 'server'); }
        if (d.status === 'error') throw aiErr('server');
        return wait(Date.now() - t0 < 20000 ? 1500 : 2500).then(poll);
      });
    }
    return aiCall(body, o).then(function () { return wait(2500); }).then(poll);
  }
  function aiBridge() {
    var f = function (m, o) {
      o = o || {};
      var arr = Array.isArray(m), body = arr ? { kind: 'chat', messages: m } : { kind: 'text', prompt: String(m) };
      return aiCall(body, o).then(function (r) {
        var rd = r.body.getReader(), dec = new TextDecoder(), acc = '';
        function pump() {
          return rd.read().then(function (x) {
            if (x.done) { acc += dec.decode(); if (acc.indexOf('\u0000ERR') >= 0) throw aiErr('server'); return arr ? { text: acc } : acc; }
            acc += dec.decode(x.value, { stream: true });
            if (acc.indexOf('\u0000ERR') < 0 && o.onText) try { o.onText({ text: acc }); } catch (e) { /* 画面の都合 */ }
            return pump();
          });
        }
        return pump();
      }).catch(function (e) { if (e && e.name === 'AbortError') throw aiErr('cancelled'); throw e; });
    };
    f.json = function (p, o) { return aiJob({ kind: 'json', prompt: String(p) }, o || {}); };
    f.limits = function () { return Promise.resolve({ images: true }); };
    return f;
  }

  /* ---------- 日付（日本時間） ---------- */
  function jst(d) { return new Date((d == null ? Date.now() : +new Date(d)) + 9 * 3600e3).toISOString().slice(0, 10); }
  function addDays(ymd, n) { return new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10); }
  function dowMon(ymd) { return (new Date(ymd + 'T00:00:00Z').getUTCDay() + 6) % 7; } // 月=0 … 日=6
  function startOf(ymd) { return Date.parse(ymd + 'T00:00:00+09:00'); }

  /* ---------- 見本の生徒（見本 太郎）の見せ方は2つ（塾長 2026/12/28「見本太郎から見ても今のポータルの状態がわかるように」） ----------
     ふつう … 今日の日付で、塾生に出している物（features の all）だけ。塾生と同じ画面
     先の見本（SAKI）… 先生が「先の見本」を選んだ時だけ。日割りが毎日決まっている時期（1/31の後）の日付 SAMPLE_DAY で、まだ出していない機能（beta）も出す。時刻はそのまま */
  var SAMPLE_DAY = '2027-02-03', FAKED = false, SAKI = false;
  function fakeDay(ymd) {
    var off = startOf(ymd) - startOf(jst()), RD = Date;
    if (!off) return;
    FAKED = true;
    function D() {
      var a = Array.prototype.slice.call(arguments);
      if (!(this instanceof D)) return new RD(RD.now() + off).toString();
      if (!a.length) return new RD(RD.now() + off);
      return new (Function.prototype.bind.apply(RD, [null].concat(a)))();
    }
    D.prototype = RD.prototype; D.now = function () { return RD.now() + off; }; D.UTC = RD.UTC; D.parse = RD.parse;
    window.Date = D;
  }

  /* ---------- 科目：見本の科目の印（キー・短い名前・教科）にそろえる ---------- */
  var KNOWN = {
    '英単語': ['eitan', '英単', 'en'], '英熟語': ['eijuku', '英熟', 'en'], '英文法': ['eibun', '文法', 'en'],
    '現代文キーワード': ['gkw', '現キ', 'ja'], '古文単語': ['kotan', '古単', 'ja'], '古文法': ['kobun', '古文', 'ja'],
    '日本史': ['nihon', '日史', 'so'], '世界史': ['sekai', '世史', 'so'], '地理': ['chiri', '地理', 'so'],
    '政経': ['seikei', '政経', 'so'], '政経（私大）': ['seikei', '政経', 'so'], '数学1A': ['su1a', '数IA', 'ma'], '数学2B': ['su2b', '数IIB', 'ma'],
    '英文解釈': ['eikai', '解釈', 'en'], '英語長文': ['choubun', '長文', 'en'], '漢字': ['kanji', '漢字', 'ja'], '現代文読解': ['gendoku', '現読', 'ja'],
    '古文読解': ['kodoku', '古読', 'ja'], '漢文': ['kanbun', '漢文', 'ja'], '漢文知識': ['kanbun', '漢文', 'ja'], '漢文読解': ['kandoku', '漢読', 'ja'],
    '歴史総合': ['rekiso', '歴総', 'so'], '数学3C': ['su3c', '数IIIC', 'ma'], '情報': ['joho', '情報', 'sc'],
    '生物基礎': ['seikiso', '生基', 'sc'], '化学基礎': ['kakiso', '化基', 'sc'], '物理基礎': ['butsukiso', '物基', 'sc'], '地学基礎': ['chikiso', '地基', 'sc']
  };
  function guess(name, i) {
    var g = /英/.test(name) ? 'en' : /国|古|漢|現/.test(name) ? 'ja' : /史|地|政|倫|公/.test(name) ? 'so' : /数/.test(name) ? 'ma' : 'sc';
    return ['x' + i, name.slice(0, 2), g];
  }

  /* ---------- 見本が使う形にそろえる ---------- */
  function build(me, tasks, link, sessions, plan) {
    var today = jst(), mon = addDays(today, -dowMon(today));
    var TP = {
      real: true, today: dowMon(today), dates: [], subj: [], abbr: {}, done: [], later: [], gmap: {}, ids: {},
      given: me.name ? me.name.split(/\s+/).pop() : '', joinUrl: link
    };
    for (var i = 0; i < 7; i++) { var d = addDays(mon, i); TP.dates.push((+d.slice(5, 7)) + '/' + (+d.slice(8, 10))); }

    // やること：科目ごとに1行。同じ日に同じ科目が2つある時は、行を分ける
    var rows = {}, n = 0;
    TP.week = []; for (var w = 0; w < 7; w++) TP.week.push(addDays(mon, w));
    tasks.forEach(function (t) {
      var di = Math.round((Date.parse(t.day) - Date.parse(mon)) / 86400e3); if (di < 0 || di > 6) return;
      // 自分で足したやること：1つずつ別の行（「自分で追加」のまとまり）
      if (t.mine) {
        var mk = 'my_' + t.id.replace(/-/g, '').slice(0, 12), md = ['', '', '', '', '', '', ''];
        md[di] = t.title;
        TP.subj.push({ k: mk, n: t.subject || '自分で追加', g: 'my', d: md, t: '', mine: true, id: t.id });
        TP.abbr[mk] = (t.subject || '自分').slice(0, 2); TP.ids[di + '-' + mk] = t.id;
        if (t.done_at) TP.done.push(di + '-' + mk);
        return;
      }
      var info = KNOWN[t.subject] || guess(t.subject, ++n), base = info[0], k = base, j = 1;
      while (rows[k] && rows[k].d[di]) k = base + '_' + (++j);
      if (!rows[k]) { rows[k] = { k: k, n: t.subject, g: info[2], d: ['', '', '', '', '', '', ''], t: '' }; TP.abbr[k] = info[1]; TP.subj.push(rows[k]); }
      var raw = t.detail ? t.title + '｜' + t.detail : t.title;
      rows[k].d[di] = raw;
      var key = di + '-' + k;
      TP.ids[key] = t.id;
      if (t.genre) TP.gmap[k + '|' + raw] = t.genre;
      if (t.done_at) TP.done.push(key);
      if (t.later && di === TP.today) TP.later.push(key);
    });
    TP.subj = TP.subj.filter(function (x) { return !x.mine; }).concat(TP.subj.filter(function (x) { return x.mine; }));   // 自分で足した物は最後
    TP.genreOf = function (k, raw) { return TP.gmap[k + '|' + raw] || null; };

    // 今週の小テストの範囲と教材（日割りシートから写した物）
    TP.testDay = plan.length ? plan[0].test_day : null;
    TP.planRows = plan;
    plan.forEach(function (w) {
      var info = KNOWN[w.subject], row = TP.subj.filter(function (x) { return x.n === w.subject && !x.mine; })[0];
      if (!row) return;
      row.t = w.test_range || '';
      if (w.pdfs && w.pdfs.length) { row.pdf = w.pdfs; row.pdfk = w.pdf_kinds || []; }
      if (info) TP.abbr[row.k] = info[1];
    });

    var saved = new Set(TP.done);
    TP.save = function (done) {
      done.forEach(function (key) { if (!saved.has(key) && TP.ids[key]) { saved.add(key); api({ op: 'done', id: TP.ids[key] }).catch(function (e) { saved.delete(key); writeFail(e); }); } });
      Array.from(saved).forEach(function (key) { if (!done.has(key) && TP.ids[key]) { saved.delete(key); api({ op: 'undo', id: TP.ids[key] }).catch(function (e) { saved.add(key); writeFail(e); }); } });
    };
    var laterSent = new Set(TP.later);
    TP.setLater = function (list) { list.forEach(function (key) { if (!laterSent.has(key) && TP.ids[key]) { laterSent.add(key); api({ op: 'later', id: TP.ids[key] }).catch(writeFail); } }); };

    // 自習室：日ごとの時間。開き直さなくても、戻ってきた時・入室中は自動で読み直す（roomCalc / TP.refreshRoom）
    TP.weekRoom = []; TP.monthRoom = {};
    roomCalc(TP, sessions, today, mon);
    var ym = today.slice(0, 7);
    TP.dom = +today.slice(8, 10);
    TP.monthDays = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
    TP.firstDow = dowMon(ym + '-01');
    TP.month = +ym.slice(5, 7);
    TP.print = function (kind, mono) {
      if (inLine()) {
        var u = location.origin + '/app/?print=' + kind + '&mono=' + (mono ? 1 : 0) + (S.profile.role === 'staff' && TP.view ? '&as=' + TP.view : '') +
          '#s=' + encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(S)))));
        return openExternal(u, 'ブラウザで印刷の画面を開きます');
      }
      printPages(window.__TP_PAGES(kind, mono));
    };
    TP.openRoom = function () { try { if (window.liff && liff.isInClient && liff.isInClient()) return liff.openWindow({ url: link, external: true }); } catch (e) {} location.href = link; };
    return TP;
  }
  /* 自習室の記録から、今日の合計・入室中か・週と月の時間を出す。
     - 入ったまま（退室なし）の回の後に、同じ人の次の回があれば、次に入った時刻で終わったとみなす（抜けた知らせが届かなかった時）
     - 0時をまたぐ回は日ごとに分ける
     週と月の入れ物は、画面が最初に受け取ったものをそのまま中身だけ入れかえる */
  function roomCalc(TP, sessions, today, mon) {
    var rows = sessions.slice().sort(function (x, y) { return Date.parse(x.joined_at) - Date.parse(y.joined_at); });
    var by = {}, now = Date.now(), open = null, closedToday = 0;
    rows.forEach(function (s, k) {
      var a = Date.parse(s.joined_at), next = rows[k + 1], b;
      if (s.left_at) b = Date.parse(s.left_at);
      else if (next) b = Math.max(a, Date.parse(next.joined_at));
      else if (jst(a) === today) { b = Math.max(a, now); open = s; }
      else b = a;
      while (a < b) {
        var day = jst(a), end = Math.min(b, startOf(addDays(day, 1)));
        by[day] = (by[day] || 0) + (end - a) / 60000;
        if (day === today && s !== open) closedToday += (end - a) / 60000;
        a = end;
      }
    });
    TP.closedMin = Math.round(closedToday);
    // 今日の入室の記録（自習室の画面で開いて見る）：入った順。抜けた知らせが無い回は、次に入った時刻で終わり
    TP.todayRoom = rows.map(function (s, k) {
      var a = Date.parse(s.joined_at), next = rows[k + 1];
      var b = s.left_at ? Date.parse(s.left_at) : s === open ? null : next ? Math.max(a, Date.parse(next.joined_at)) : a;
      return { a: a, b: b, day: jst(a) };
    }).filter(function (x) { return x.day === today; });
    TP.room = open ? { in: true, since: Date.parse(open.joined_at), base: TP.closedMin } : { in: false, since: 0, last: closedToday >= 1 ? Math.round(closedToday) : null };
    TP.weekRoom.length = 0; for (var i = 0; i < 7; i++) TP.weekRoom.push(i === TP.today ? 0 : Math.round(by[addDays(mon, i)] || 0));
    var ym = today.slice(0, 7);
    Object.keys(TP.monthRoom).forEach(function (k) { delete TP.monthRoom[k]; });
    Object.keys(by).forEach(function (day) { if (day.slice(0, 7) === ym && day !== today && by[day] >= 1) TP.monthRoom[+day.slice(8, 10)] = Math.round(by[day]); });
  }
  function hmShort(m) { m = Math.round(m); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }

  /* ---------- 始める ---------- */
  function start() {
    var p = S.profile, students = [], view = p.pid;
    // ポータルを開いた記録（その日に来たか）。生徒本人の時だけ。画面に戻ってきた時も（10分以内はサーバーで1回に数える）
    if (p.role === 'student') {
      var seen = function () { sb('rpc/note_seen', { method: 'POST', body: '{}' }).catch(function () {}); };
      seen(); document.addEventListener('visibilitychange', function () { if (!document.hidden && S && S.exp > Date.now() + 30e3) seen(); });
    }
    var first = Promise.resolve();
    if (p.role === 'staff') {
      first = sb('students?select=person_id,code,grade,pen_name,beta,people!students_person_id_fkey(name,name_kana)&status=eq.enrolled&order=code').then(function (rows) {
        students = sortStudents(rows);
        var want = Q.get('as'); try { want = want || sessionStorage.getItem('tp.as'); } catch (e) {}
        view = rows.some(function (r) { return r.person_id === want; }) ? want : (rows[0] && rows[0].person_id);
        var saki = null; try { saki = sessionStorage.getItem('tp.saki'); } catch (e) {}
        SAKI = saki === '1' && rows.some(function (r) { return r.person_id === view && r.beta; });
        if (SAKI) fakeDay(SAMPLE_DAY);
      });
    }
    return first.then(function () {
      if (!view) return show(mark('ok', 'g') + '<h1>ログインできました</h1><p class="gwho">' + esc(p.name) + ' 様</p><p class="gnote">在籍している生徒がまだいないため、表示できる画面がありません。</p>');
      var today = jst(), mon = addDays(today, -dowMon(today));
      var since = new Date(Math.min(startOf(mon), startOf(today.slice(0, 8) + '01'))).toISOString();
      return Promise.all([
        sb('people?select=name&id=eq.' + view),
        sb('tasks?select=id,day,subject,title,detail,genre,sort,done_at,later,mine&student_id=eq.' + view + '&day=gte.' + mon + '&day=lte.' + addDays(mon, 6) + '&order=day,sort'),
        p.role === 'student' ? sb('rpc/my_study_room', { method: 'POST', body: '{}' })
          : sb('zoom_links?select=join_url,zoom_rooms(first_day,last_day,active)&student_id=eq.' + view),
        sb('room_sessions?select=joined_at,left_at&student_id=eq.' + view + '&source=neq.legacy&joined_at=gte.' + encodeURIComponent(since) + '&order=joined_at.desc&limit=500'),
        sb('rpc/week_plan', { method: 'POST', body: JSON.stringify({ p_student: view, p_week: mon }) }).catch(function () { return []; }),
        sb('targets?select=rank,university,faculty,exam_date&student_id=eq.' + view + '&order=rank').catch(function () { return []; }),
        sb('students?select=grade,track,start_date,enrolled_at,pen_name,sheet_url,beta,subjects,membership,room_until&person_id=eq.' + view).catch(function () { return []; }),
        sb('buddy_lines?select=lines&student_id=eq.' + view + '&day=eq.' + today).catch(function () { return []; }),
        sb('features?select=key,stage').catch(function () { return []; }),
        sb('ask_notes?select=item&student_id=eq.' + view + '&order=cid.desc&limit=40').catch(function () { return null; })
      ]).then(function (r) {
        // 期限は本当の日付で見る（先の見本は画面の日付を2/3にずらしているが、リンクは今の会議のものを使う）
        var realToday = jst(REAL_NOW());
        var links = (r[2] || []).filter(function (x) { return !x.zoom_rooms || (x.zoom_rooms.active && x.zoom_rooms.last_day >= realToday); })
          .sort(function (a, b) { return ((a.zoom_rooms || a).first_day || '') < ((b.zoom_rooms || b).first_day || '') ? -1 : 1; });
        window.TP = build(r[0][0] || {}, r[1], links[0] ? links[0].join_url : null, r[3], r[4] || []);
        window.TP.view = view;
        window.TP.role = p.role;
        // 自習室だけ使う人（招待リンクから登録）：ポータルは自習室とマイページだけ
        var st6 = (r[6] && r[6][0]) || {};
        window.TP.member = st6.membership || (p.role === 'student' && p.member) || 'full';
        window.TP.until = st6.room_until || null;
        // 機能のスイッチ：all は全員、beta は見本の生徒の「先の見本」だけ
        window.TP.beta = !!(r[6] && r[6][0] && r[6][0].beta);
        window.TP.ft = {}; (r[8] || []).forEach(function (f) { window.TP.ft[f.key] = f.stage; });
        window.TP.on = function (k) { var st = window.TP.ft[k]; return st === 'all' || (st === 'beta' && SAKI); };
        // 冬合宿・講座（家勉部の受け口）：ポータルの通行証を渡すだけ。LINE のログインには触らない（netlify/lib/juku.mjs）
        window.TP.fuyu = function (op, body) {
          return fetch('/.netlify/functions/ippan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token }, body: JSON.stringify(Object.assign({}, body || {}, { op: 'juku_' + op, as: p.role === 'staff' ? view : undefined })) })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'http' + r.status); return d; }); });
        };
        window.TP.openExt = openExternal; window.TP.inLine = inLine;
        // シンクのひとこと（毎晩、記録を分析して作っておいたもの）
        window.TP.buddy = r[7] && r[7][0] ? r[7][0].lines : null;
        notesSetup(r[9], p.role === 'student' && view === p.pid);
        // 志望校と試験日（記録の「合格までの道のり」・設定の「志望校」）
        window.TP.targets = (r[5] || []).map(function (t) { return { university: t.university, faculty: t.faculty || '', exam_date: t.exam_date || '' }; });
        window.TP.addMine = function (t) {
          return api({ op: 'add', day: t.day, subject: t.subject, title: t.title, student: p.role === 'staff' ? view : undefined }).then(function (d) {
            if (d.error) { var e = new Error(d.error); e.code = d.error; throw e; }
            return d.task;
          });
        };
        window.TP.removeMine = function (id) { return api({ op: 'remove', id: id }); };
        window.TP.saveTargets = function (list) {
          return api({ op: 'targets', list: list, student: p.role === 'staff' ? view : undefined }).then(function (d) {
            window.TP.targets = (d.list || []).map(function (t) { return { university: t.university, faculty: t.faculty || '', exam_date: t.exam_date || '' }; });
          });
        };
        // THINKINGでの記録（入塾からの日数・チェックした課題・自習室）。少しあとで読む
        window.TP.pen = (r[6] && r[6][0] && r[6][0].pen_name) || '';
        // ペンネームを自分で決める（一度だけ）。使われている名前は 'taken'
        window.TP.savePen = function (v) {
          return fetch(SB_URL + '/rest/v1/rpc/set_my_pen', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + S.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pen: v }) })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { if (!r.ok) { var e = new Error((d && d.message) || 'pen'); e.code = /taken/.test(e.message) ? 'taken' : /already/.test(e.message) ? 'already' : 'error'; throw e; } window.TP.pen = d; return d; }); });
        };
        // 受講科目（入塾の時に決めた科目。null＝まだ決めていない＝全部）。小テストの入力はこの科目だけを並べる
        window.TP.subjects = (r[6] && r[6][0] && r[6][0].subjects) || null;
        // 小テストの正答率を送る（数字＝正答率、null＝受けていない）。送ったあとのその日の記録が返る
        window.TP.quizSubmit = function (day, scores) {
          if (S.profile && S.profile.ro) return Promise.reject(new Error('read_only'));
          return fetch(SB_URL + '/rest/v1/rpc/quiz_submit', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + S.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_student: view, p_day: day, p_scores: scores }) })
            .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error((d && d.message) || ('send ' + r.status)); return (d && d.rows) || []; }); });
        };
        // 既存生だけ：前の THINKING シート（LINE の中ではなく、ふつうのブラウザで開く）
        window.TP.sheetUrl = (r[6] && r[6][0] && r[6][0].sheet_url) || '';
        window.TP.openOut = function (url, msg) { if (/^https:\/\/docs\.google\.com\//.test(url)) openExternal(url, msg); };
        legacy(view, r[6] && r[6][0]);
        // シンクとの前の会話（14日分）。チャットを開いた時にだけ読む（ふだんは軽いまま）
        window.TP.loadChat = function () { return sb('chat_messages?select=role,content,created_at&student_id=eq.' + view + '&created_at=gte.' + encodeURIComponent(new Date(Date.now() - 14 * 86400e3).toISOString()) + '&order=created_at.desc&limit=60'); };
        $('#gate').hidden = true; $('#tpStage').hidden = false;
        // 画面の文字に残っている見本の名前を、本人の名前にする
        var tw = document.createTreeWalker($('#tpStage'), NodeFilter.SHOW_TEXT), nd;
        while ((nd = tw.nextNode())) if (nd.nodeValue.indexOf('ゆうき') >= 0) nd.nodeValue = nd.nodeValue.split('ゆうき').join(window.TP.given || 'あなた');
        window.claude = { use: function (n) { return n === 'sample' ? Promise.resolve(aiBridge()) : Promise.reject(new Error('none')); } };
        window.__TP_RUN();
        Array.prototype.forEach.call(document.querySelectorAll('[data-ft]'), function (e) { if (window.TP.on(e.dataset.ft)) e.hidden = false; });
        // 過去問カルテ：スタッフには出す。生徒には features の kakomon がオンの時だけ
        var kko = document.getElementById('kakomonOpen'); if (kko && (p.role === 'staff' || window.TP.on('kakomon'))) { kko.hidden = false; kko.onclick = function () { var c = p.role === 'staff' && (students.find(function (s) { return s.person_id === view; }) || {}).code; location.href = '/app/kakomon/' + (c ? '?as=' + encodeURIComponent(c) : ''); }; }   // 先生が開いた時は、表示中の生徒の画面をそのまま見せる（全員の一覧は管理画面から）
        after(window.TP, p, students, view, mon);
        if (PRINT) printMode(PRINT, Q.get('mono') === '1');
      });
    });
  }

  /* ---------- LINE の外で開く・印刷 ---------- */
  function inLine() { return /\bLine\//i.test(navigator.userAgent) || !!(window.liff && liff.isInClient && liff.isInClient()); }
  function openExternal(url, msg) {
    if (msg) note(msg);
    liffInit().then(function () { liff.openWindow({ url: url, external: true }); }).catch(function () { location.href = url; });
  }
  /* 見本の印刷用の絵（A4・1枚ずつ）を並べて、印刷の画面を出す */
  function printPages(pages) {
    var box = document.getElementById('tpPrint');
    if (!box) {
      box = document.createElement('div'); box.id = 'tpPrint'; document.body.appendChild(box);
      var st = document.createElement('style');
      st.textContent = '#tpPrint{display:none}@media print{@page{size:A4;margin:0}html,body{background:#fff!important;padding:0!important;margin:0!important;height:auto!important}body>*:not(#tpPrint){display:none!important}#tpPrint{display:block}#tpPrint img{display:block;width:210mm;height:296mm;break-after:page;page-break-after:always}#tpPrint img:last-child{break-after:auto;page-break-after:auto}}';
      document.head.appendChild(st);
    }
    box.innerHTML = '';
    var left = pages.length;
    pages.forEach(function (c) {
      var im = new Image(); im.alt = '';
      im.onload = im.onerror = function () { if (--left === 0) setTimeout(function () { window.print(); }, 50); };
      im.src = c.toDataURL('image/png'); box.appendChild(im);
    });
  }
  function printMode(kind, mono) {
    document.title = 'THINKING やること（印刷）';
    var b = $('#prOpen'); if (b) b.click();
    var k = document.querySelector('[data-pk="' + kind + '"]'); if (k) k.click();
    var m = document.querySelector('[data-pc="' + (mono ? 'mono' : 'color') + '"]'); if (m) m.click();
    printPages(window.__TP_PAGES(kind, mono));
  }

  /* 過去問ポータル（ポータルの中の iframe）からの頼みごと */
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.source) return;
    var src = e.source;
    if (e.data.type === 'kp-need-token') {
      liffInit().then(function () {
        if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }
        var d = liff.getDecodedIDToken();
        if (!d || d.exp * 1000 < REAL_NOW() + 60e3) { keep(null); liff.logout(); liff.login({ redirectUri: location.href }); return; }
        src.postMessage({ type: 'kp-token', token: liff.getIDToken() }, location.origin);
      }).catch(function () { src.postMessage({ type: 'kp-token', token: '' }, location.origin); });
    }
    // 共通テスト講座（ポータルの中の iframe）：ポータルの通行証を渡す。LINE のログインには触らない
    if (e.data.type === 'ky-need-session') src.postMessage({ type: 'ky-session', token: S && S.token && S.exp > REAL_NOW() + 60e3 ? S.token : '' }, location.origin);
    if (e.data.type === 'kp-open' && /^https:\/\//.test(e.data.url || '')) openExternal(e.data.url);
  });

  /* 見本で決め打ちになっている文字を、今日の日付に直す */
  function legacy(view, st) {
    var sub = document.querySelector('#p-more .top .sub');
    if (sub) sub.textContent = window.TP.member === 'room' ? [window.TP.given, '自習室'].filter(Boolean).join('・')
      : [window.TP.given, st && st.grade !== '未設定' && st.grade, st && st.track && st.track !== '未定' ? st.track : ''].filter(Boolean).join('・');
    // 自分専用の自習室リンク（ずっと変わらない /room/<鍵>）：本人の時だけ
    if (window.TP.role === 'student') sb('rpc/my_room_key', { method: 'POST', body: '{}' }).then(function (k) { if (typeof k === 'string' && /^[a-f0-9]{16,40}$/.test(k) && window.__RLK) { window.TP.roomGo = 'https://thinking-online.com/room/' + k; window.__RLK(); } }).catch(function () {});
    // 冬期特訓の入口：参加する生徒だけ（先生が生徒の画面を見ている時も出す）
    sb('tokkun_members?select=student_id&student_id=eq.' + view).then(function (r) {
      var c = $('#tkCard'); if (!c || !r.length || jst() > '2027-01-31') return;
      if (window.TP.role === 'staff') c.href = '/app/tokkun/?s=' + view;
      c.hidden = false;
    }).catch(function () {});
    var from = st && (st.start_date || (st.enrolled_at && jst(st.enrolled_at)));
    Promise.all([
      fetch(SB_URL + '/rest/v1/tasks?select=id&mine=is.false&student_id=eq.' + view + '&done_at=not.is.null', { method: 'HEAD', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + S.token, Prefer: 'count=exact', Range: '0-0' } })
        .then(function (r) { var m = /\/(\d+)/.exec(r.headers.get('content-range') || ''); return m ? +m[1] : 0; }).catch(function () { return 0; }),
      sb('room_sessions?select=joined_at,left_at,source&student_id=eq.' + view + '&limit=5000').catch(function () { return []; }),
      sb('quiz_scores?select=day,subject,pct&student_id=eq.' + view + '&order=day.desc&limit=800').catch(function () { return []; }),
      sb('quiz_schedule?select=day,subject,range,material&order=day').catch(function () { return []; })
    ]).then(function (r) {
      window.TP.quiz = (r[2] || []).filter(function (x) { return x.pct != null; });
      window.TP.sched = r[3] || [];
      // 見本の日付（1/31の後）は小テストの範囲表にまだ無いので、その週の計画の範囲を足す
      if (FAKED) (window.TP.planRows || []).forEach(function (w) {
        if (w.test_day && !window.TP.sched.some(function (q) { return q.day === w.test_day && q.subject === w.subject; }))
          window.TP.sched.push({ day: w.test_day, subject: w.subject, range: w.test_range, material: (w.pdfs || []).join(' ') });
      });
      // 小テストのランキング（ペンネームと学年だけ）。科目・学年を渡すと、その中の順位
      var rk = {};
      window.TP.rank = function (subject, grade) {
        var k = (subject || '') + '|' + (grade || '');
        if (!rk[k]) rk[k] = sb('rpc/quiz_rank', { method: 'POST', body: JSON.stringify({ p_student: view, p_subject: subject || null, p_grade: grade || null }) })
          .catch(function (e) { delete rk[k]; throw e; });
        return rk[k];
      };
      var min = 0, days = {};
      // 前の仕組みの記録（legacy）は入った時刻だけなので、日数にだけ数える
      r[1].forEach(function (s) { days[jst(s.joined_at)] = 1; if (!s.left_at) return; var m = (+new Date(s.left_at) - +new Date(s.joined_at)) / 60000; if (m > 0 && m < 24 * 60) min += m; });
      // 積み上げた時間：新しい自習室の記録が始まった 2026/12/6 から（それより前・前の仕組みの記録は数えない）
      window.TP.accMin = r[1].reduce(function (a, s) { if (!s.left_at || s.source === 'legacy' || jst(s.joined_at) < '2026-12-06') return a; var m = (+new Date(s.left_at) - +new Date(s.joined_at)) / 60000; return a + (m > 0 && m < 24 * 60 ? m : 0); }, 0);
      window.TP.grade = (st && st.grade) || '';
      // マイページの「自習室の時間」「自習室に来た日」：昨日までの分をここで数え、今日の分は自習室の記録（roomCalc）から足す。
      // 時間も日数も、Zoom の新しい記録（12/7〜）だけで数える（前の仕組みの記録は入れない）
      var tdy = jst(), bMin = 0, bDays = {};
      var bDayMin = {};
      r[1].forEach(function (s) { var d = jst(s.joined_at); if (d >= tdy || s.source === 'legacy' || d < '2026-12-07') return; bDays[d] = 1; if (!s.left_at) return; var m = (+new Date(s.left_at) - +new Date(s.joined_at)) / 60000; if (m > 0 && m < 24 * 60) { bMin += m; bDayMin[d] = (bDayMin[d] || 0) + m; } });
      // 日ごとの自習室の分（自習室プランの「毎日の継続」に使う）。昨日までは記録から、今日は入室中の分も足す
      window.TP.roomStart = [st && st.enrolled_at ? jst(st.enrolled_at) : '', '2026-12-07'].sort().pop();
      window.TP.roomDayMin = function () {
        var T = window.TP, o = {}, live = T.room && T.room.in ? Math.max(0, (REAL_NOW() - T.room.since) / 60000) : 0;
        Object.keys(bDayMin).forEach(function (d) { o[d] = bDayMin[d]; });
        o[jst()] = (T.closedMin || 0) + live;
        return o;
      };
      window.TP.legRoom = function () {
        var T = window.TP, live = T.room && T.room.in ? Math.max(0, (REAL_NOW() - T.room.since) / 60000) : 0;
        return { min: Math.round(bMin + (T.closedMin || 0) + live), days: Object.keys(bDays).length + (T.todayRoom && T.todayRoom.length ? 1 : 0) };
      };
      window.TP.legacy = { days: from ? Math.max(1, Math.round((Date.parse(jst()) - Date.parse(from)) / 86400e3) + 1) : 0, tasks: r[0], roomH: Math.round(min / 60), roomDays: Object.keys(days).length };
      if (window.__TP_REFRESH) window.__TP_REFRESH(); else { var k = $('#lgK'); if (k) { k.textContent = 'THINKINGでの記録' + (window.TP.legacy.days ? '・' + window.TP.legacy.days + '日目' : ''); $('#lgTasks').textContent = r[0]; $('#lgRoom').textContent = window.TP.legacy.roomH + '時間'; $('#lgDays').textContent = window.TP.legacy.roomDays; } }
    });
  }

  /* 自習室の記録を、開き直さなくても新しくする。
     - ポータルに戻ってきた時（Zoom から戻った時）はすぐ読み直す
     - 「入る」を押してから5分は15秒ごと、入室中・自習室の画面を見ている時は1分ごと、それ以外は3分ごと（画面が見えている時だけ）
     - 自習室の画面に「○:○○ 時点の記録」と「更新」を出す。生徒が自分で読み直せる */
  function roomSync(TP, view, mon) {
    var card = document.querySelector('#roomCard'); if (!card || !TP.onRoom) return;
    var line = document.createElement('div'); line.className = 'rsync';
    line.innerHTML = '<span></span><button type="button">更新</button>';
    var rule = card.querySelector('.rrule'); card.insertBefore(line, rule || null);
    var lab = line.querySelector('span'), btn = line.querySelector('button'), busy = false, at = REAL_NOW(), acc0 = null, closed0 = TP.closedMin;
    function clock(t) { return new Date(t + 9 * 3600e3).toISOString().slice(11, 16).replace(/^0/, ''); }
    function stamp() { lab.textContent = clock(at) + ' 時点の記録'; }
    function pending() { return TP.pend && REAL_NOW() - TP.pend < 5 * 60e3 && !TP.room.in; }
    function paintPend() { if (pending()) { var c = $('#roomCap'); if (c) c.textContent = 'Zoomに入ると、1分ほどでここが「入室中」に変わります'; } }
    function load() {
      if (busy) return; busy = true; btn.disabled = true; lab.textContent = '記録を読んでいます';
      var today = jst();
      if (today !== addDays(mon, TP.today)) { location.reload(); return; }
      var since = new Date(Math.min(startOf(mon), startOf(today.slice(0, 8) + '01'))).toISOString();
      Promise.all([sb('room_sessions?select=joined_at,left_at&student_id=eq.' + view + '&source=neq.legacy&joined_at=gte.' + encodeURIComponent(since) + '&order=joined_at.desc&limit=500'), presLoad()])
        .then(function (rr) {
          var rows = rr[0];
          if (acc0 == null && TP.accMin != null) acc0 = TP.accMin;
          roomCalc(TP, rows, today, mon);
          if (acc0 != null) TP.accMin = acc0 - closed0 + TP.closedMin;
          if (TP.room.in) TP.pend = 0;
          at = REAL_NOW(); TP.onRoom(); paintPend(); stamp();
        })
        .catch(function () { lab.textContent = '記録を読めませんでした'; })
        .then(function () { busy = false; btn.disabled = false; });
    }
    // いま自習室にいる人（人数・ペンネーム・コーチ）。features の people がオンの時だけ読む
    function presLoad() {
      if (!TP.on || !TP.on('people')) return Promise.resolve();
      return sb('rpc/room_now', { method: 'POST', body: '{}' }).then(function (x) { TP.pres = x || null; }).catch(function () {});
    }
    presLoad().then(function () { if (TP.pres) TP.onRoom(); });
    var open0 = TP.openRoom;
    TP.openRoom = function () { TP.pend = REAL_NOW(); paintPend(); return open0(); };
    btn.onclick = load;
    stamp();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
    setInterval(function () {
      if (document.hidden) return;
      var onRoom = !!document.querySelector('#p-room.on');
      var due = pending() ? 15e3 : (TP.room.in || onRoom) ? 60e3 : 180e3;
      if (REAL_NOW() - at >= due) load();
    }, 5000);
  }

  function after(TP, p, students, view, mon) {
    var DOWJ = ['月', '火', '水', '木', '金', '土', '日'];
    var hd = $('#homeDate'); if (hd) hd.textContent = TP.dates[TP.today].replace('/', '月') + '日（' + DOWJ[TP.today] + '）';
    var ts = document.querySelector('#p-todo .top .sub'); if (ts) ts.textContent = TP.dates[0] + '〜' + TP.dates[6];
    var cal = document.querySelector('#calN'); if (cal && cal.closest('.sec')) { var lab = cal.closest('.sec').querySelector('span'); if (lab) lab.textContent = TP.month + '月の自習室'; }
    // 次の小テスト（日割りの小テストの日）
    if (TP.testDay) {
      var td = TP.testDay, left = Math.round((Date.parse(td) - Date.parse(jst())) / 86400e3);
      $('#qtDay').textContent = (+td.slice(5, 7)) + '/' + (+td.slice(8, 10)) + '（' + DOWJ[dowMon(td)] + '）';
      if (left > 0) $('#qtLeft').textContent = left; else $('#qtVal').textContent = left === 0 ? '今日' : '';
      $('#qtRow').hidden = false;
    }
    if (p.role === 'staff') staffBar(p, students, view);
    roomSync(TP, view, mon);
    // 先生が生徒の画面から「入る」を押すと、その生徒本人として入ってしまい、本人の記録になる。見本 太郎のほかは入れない
    if (p.role === 'staff' && !TP.beta) TP.openRoom = function () {
      var c = $('#roomCap'); if (c) c.textContent = '先生の画面からは入れません。この生徒の専用リンクなので、入ると本人の記録になります。確かめる時は見本 太郎で';
    };
    // 通行証は1時間。切れたあとに戻ってきたら、開き直す
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && (REAL_NOW() > S.exp - 60e3 || jst() !== addDays(mon, TP.today))) location.reload();
    });
  }
})();
