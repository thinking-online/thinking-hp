/*
  講座の1問ごとの「まちがいかも、と知らせる」。2026/12/22（塾長）。形は kouza-naoshi.css（.nk-）
  解説の下に、ひかえめな入口が1つ。押すと下から出る画面で、どこが気になるかを1つ選ぶだけで送れる（くわしく書くのは、選んだ後に出る。書かなくてよい）
  kouza-room.js・kouza-math.js が答え合わせの後に mount() を呼ぶだけ。お試し（買っていない人）には出さない
  o … kouza 講座・u 単元・q 問・name 単元の名前・mine 入れた答え・send(中身) → Promise（見本では送らない）
  届いた後：Slack ／ 塾長の LINE（朝と夜）／ 一覧の画面（naoshi-kanri.js）
*/
(function () {
  'use strict';
  var I = { flag: '<path d="M5 21V4"/><path d="M5 5h11l-2 3.5L16 12H5"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', ans: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>', exp: '<path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-1 .6-1.5 1.1-1.5 2.2"/><path d="M12 17.6v.1"/><circle cx="12" cy="12" r="9"/>', view: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', etc: '<path d="M6 12v.1M12 12v.1M18 12v.1"/>' };
  function ic(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var KIND = [['ans', '答えがちがう気がする'], ['exp', '解説がわからない・おかしい'], ['view', '文字や図が見えない・くずれている'], ['etc', 'そのほか']];

  function mount(el, o) {
    var d = document.createElement('div'); d.className = 'nk'; el.appendChild(d);
    d.innerHTML = '<button type="button" class="nk-open">' + ic(I.flag) + '<span>ここ、まちがいかも？</span></button>';
    d.querySelector('button').onclick = function () { open(o, function () { d.innerHTML = '<p class="nk-done">' + ic(I.ok) + '<span>知らせました。すぐに確かめます</span></p>'; }); };
  }

  function open(o, sent) {
    var back = document.activeElement, kind = '', busy = false, sc = document.createElement('div'), s = document.createElement('section');
    sc.className = 't-scrim'; s.className = 't-sheet nk-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', 'nkH');
    s.innerHTML = '<div class="t-grab"></div><p class="nk-at">' + esc(o.name || '') + ' 問' + o.q + '</p><h3 id="nkH">どこが気になりましたか？</h3><div class="t-choices nk-ks">' + KIND.map(function (k) { return '<button type="button" class="t-choice" data-k="' + k[0] + '" aria-pressed="false"><i class="nk-i">' + ic(I[k[0]]) + '</i><span>' + k[1] + '</span><em class="t-mk">' + ic(I.ok) + '</em></button>'; }).join('') + '</div>' +
      '<div class="nk-more" hidden><label for="nkT">気づいたこと<small>書かなくても送れます</small></label><textarea class="t-input" id="nkT" rows="3" maxlength="300" placeholder="例：3行目の計算が合わない"></textarea></div>' +
      '<p class="nk-e" role="alert" hidden>送れませんでした。電波を確かめて、もう一度押してください</p><button type="button" class="t-btn" data-go disabled>1つ選んでください</button><button type="button" class="t-btn ghost nk-no" data-no>やめる</button>';
    document.body.appendChild(sc); document.body.appendChild(s); void s.offsetWidth; sc.classList.add('on'); s.classList.add('on');
    var go = s.querySelector('[data-go]'), er = s.querySelector('.nk-e'); s.querySelector('[data-k]').focus({ preventScroll: true });
    function shut() { if (busy) return; document.removeEventListener('keydown', key); sc.classList.remove('on'); s.classList.remove('on'); setTimeout(function () { sc.remove(); s.remove(); }, 320); if (back && document.body.contains(back)) back.focus({ preventScroll: true }); }
    function key(e) {
      e.stopPropagation(); if (e.key === 'Escape') return shut(); if (e.key !== 'Tab') return;   // 下の画面へ、キーで抜けない
      var F = [].filter.call(s.querySelectorAll('button, textarea'), function (x) { return !x.disabled && x.offsetParent; }), a = F[0], z = F[F.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    document.addEventListener('keydown', key); s.addEventListener('keydown', function (e) { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); }); sc.onclick = shut; s.querySelector('[data-no]').onclick = shut;
    s.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { kind = b.dataset.k; s.querySelectorAll('[data-k]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); s.querySelector('.nk-more').hidden = false; go.disabled = false; go.textContent = '送る'; }; });
    go.onclick = function () {
      if (busy) return; busy = true; go.disabled = true; go.textContent = '送っています'; er.hidden = true;
      o.send({ kouza: o.kouza, u: o.u, q: o.q, kind: kind, note: s.querySelector('#nkT').value.trim(), mine: o.mine || '' }).then(function () {
        busy = false; sent();
        s.innerHTML = '<div class="t-grab"></div><div class="nk-thx" role="status"><img class="t-ou" src="/app/img/0c0cc18e59.webp" width="112" height="112" alt=""><h3>見つけてくれて、ありがとうございます</h3><p>すぐに確かめて、まちがっていたら直します。</p></div><button type="button" class="t-btn" data-no>勉強にもどる</button>';
        s.querySelector('[data-no]').onclick = shut; s.querySelector('[data-no]').focus({ preventScroll: true });
      }, function () { busy = false; go.disabled = false; go.textContent = 'もう一度送る'; er.hidden = false; });
    };
  }
  window.KouzaNaoshi = { mount: mount };
})();
