window.__notice = (h) => {
  const U = window.__uni, LINE = 'https://liff.line.me/1656043253-rkMxPZMQ/landing?follow=@499yrupi';
  const d = document.createElement('div'); d.innerHTML = h;
  const H = [...d.querySelectorAll('h2')], find = w => H.find(x => x.textContent.includes(w));
  const mk = html => { const t = document.createElement('div'); t.innerHTML = html; return [...t.children]; };
  const put = (html, at) => mk(html).forEach(e => at.before(e));
  const nendo = !!find('手に入るもの');               // 年度の記事か、まとめ記事か
  const top = nendo ? find('手に入るもの') : H[0], faq = find('よくある質問'), end = nendo ? find('有料部分の中身') : find('書いた人');
  if (!U || !top || !faq || !end) return { html: h, 結果: '入れる場所が見つからない。止めて報告' };
  if (d.textContent.includes('※THINKING が独自に作った解説です')) return { html: h, 結果: 'もう入っている' };
  // 1) はじめの1行
  put('<p>※THINKING が独自に作った解説です。英語の本文の全文は載せていないので、問題冊子を用意して使ってください。</p>', top);
  // 2) 相談の案内（よくある質問の前）
  put('<h3>何から始めるか迷っている人へ</h3><p>THINKING では、志望学部から逆算した勉強の進め方の相談を、公式LINEで受け付けています。過去問を解いた後の「次に何をするか」も聞けます。</p>'
    + '<p><a href="' + LINE + '">▶ THINKING 公式LINEで相談する</a></p>', faq);
  // 3) 出典の1行（同じ注がもうある記事には足さない）
  const old = [...d.querySelectorAll('p')].some(p => p.textContent.includes('の入学試験問題') && p.textContent.includes('からの引用です'));
  if (!old) put('<p>※設問と英文は、' + U + 'の入学試験問題からの引用です（一部を変えています）。解答例・解説は THINKING が作ったもので、大学が公表したものではありません。</p>', end);
  return { html: d.innerHTML, 結果: 'OK' };
};
