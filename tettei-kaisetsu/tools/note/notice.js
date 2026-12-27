window.__notice = (h) => {
  const U = window.__uni, LINE = 'https://liff.line.me/1656043253-rkMxPZMQ/landing?follow=@499yrupi';
  const d = document.createElement('div'); d.innerHTML = h;
  const H = [...d.querySelectorAll('h2')], find = w => H.find(x => x.textContent.includes(w));
  const mk = html => { const t = document.createElement('div'); t.innerHTML = html; return [...t.children]; };
  const put = (html, at) => mk(html).forEach(e => at.before(e));
  const nendo = !!find('手に入るもの');               // 年度の記事か、まとめ記事か
  const top = nendo ? find('手に入るもの') : H[0], faq = find('よくある質問'), end = nendo ? find('有料部分の中身') : find('書いた人');
  if (!U || !top || !faq || !end) return { html: h, 結果: '入れる場所が見つからない。止めて報告' };
  if (d.textContent.includes('はじめにお読みください')) return { html: h, 結果: 'もう入っている' };
  // 1) はじめの注意書き
  put('<p>［引用ここから］</p><p><strong>はじめにお読みください</strong></p>'
    + '<p>・この記事と解説PDFは、THINKING が独自に作った解説です。' + U + 'が作成・公認したものではありません。</p>'
    + '<p>・英語の本文の全文は載せていません。問題冊子を用意して、並べて使ってください。</p><p>［引用ここまで］</p>', top);
  // 2) 相談の案内（よくある質問の前）
  put('<h3>何から始めるか迷っている人へ</h3><p>THINKING では、志望学部から逆算した勉強の進め方の相談を、公式LINEで受け付けています。過去問を解いた後の「次に何をするか」も聞けます。</p>'
    + '<p><a href="' + LINE + '">▶ THINKING 公式LINEで相談する</a></p>', faq);
  // 3) 終わりの注（出典・権利・連絡先）
  const old = [...d.querySelectorAll('p')].some(p => p.textContent.includes('の入学試験問題') && p.textContent.includes('からの引用です'));
  put('<p>［引用ここから］</p>'
    + (old ? '' : '<p>設問と英文は、' + U + 'の入学試験問題からの引用です。原本どおりに載せていない所（抜粋・強調・番号など）は改変しています。解答例・採点基準・解説は THINKING が作った物で、' + U + 'が公表したものではありません。</p>')
    + '<p>掲載内容について、著作権をお持ちの方や大学からご連絡をいただいた時は、すぐに確認し、公開の停止や修正の対応をします。ご連絡は <a href="https://note.com/king_of_juken/message">note のお問い合わせ</a> へお願いします。</p><p>［引用ここまで］</p>', end);
  return { html: d.innerHTML, 結果: 'OK' };
};
