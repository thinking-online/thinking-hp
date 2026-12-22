/*
  講座の1問ごとの「まちがいかも、と知らせる」。2026/12/22（塾長）。形は kouza-naoshi.css（.nk-）
  解説の下に置く。kouza-room.js・kouza-math.js が答え合わせの後に mount() を呼ぶだけ。お試し（買っていない人）には出さない
  o … kouza 講座・u 単元・q 問・mine 入れた答え・send(中身) → Promise（見本では送らない）
*/
(function () {
  'use strict';
  var KIND = [['ans', '答えがちがう'], ['exp', '解説がわからない・おかしい'], ['view', '文字や図が見えない'], ['etc', 'そのほか']];
  function mount(el, o) {
    var d = document.createElement('section'), kind = ''; d.className = 'nk'; d.setAttribute('aria-label', 'まちがいかも、と知らせる'); el.appendChild(d);
    function shut() { d.innerHTML = '<button type="button" class="nk-open">ここ、まちがいかも？</button>'; d.querySelector('button').onclick = open; }
    function open() {
      d.innerHTML = '<p class="nk-h">どこが気になりましたか？</p><div class="nk-ks">' + KIND.map(function (k) { return '<button type="button" data-k="' + k[0] + '" aria-pressed="false">' + k[1] + '</button>'; }).join('') + '</div>' +
        '<label class="nk-l" for="nkT">くわしく（書かなくても送れます）</label><textarea class="t-input" id="nkT" rows="2" maxlength="300"></textarea><p class="nk-e" role="alert" hidden>送れませんでした。もう一度押してください</p><div class="nk-b"><button type="button" class="t-btn ghost" data-no>やめる</button><button type="button" class="t-btn" data-go disabled>送る</button></div>';
      var go = d.querySelector('[data-go]');
      d.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { kind = b.dataset.k; d.querySelectorAll('[data-k]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); go.disabled = false; }; });
      d.querySelector('[data-no]').onclick = shut;
      go.onclick = function () {
        go.disabled = true; d.querySelector('.nk-e').hidden = true;
        o.send({ kouza: o.kouza, u: o.u, q: o.q, kind: kind, note: d.querySelector('#nkT').value.trim(), mine: o.mine || '' }).then(function () { d.innerHTML = '<p class="nk-ok" role="status"><b>知らせてくれて、ありがとうございます</b><span>すぐに確かめて、まちがっていたら直します。</span></p>'; }, function () { go.disabled = false; d.querySelector('.nk-e').hidden = false; });
      };
    }
    shut();
  }
  window.KouzaNaoshi = { mount: mount };
})();
