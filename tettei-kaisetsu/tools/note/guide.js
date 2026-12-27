window.__guide = (h) => {
  const LIST = 'https://thinking-online.com/kaisetsu/';
  const d = document.createElement('div'); d.innerHTML = h; let n = 0;
  const link = () => { const p = document.createElement('p'); p.innerHTML = '<a href="' + LIST + '">▶ THINKING の過去問解説の一覧</a>'; return p; };
  [...d.querySelectorAll('p')].filter(p => /^\s*［カード：［URL：/.test(p.textContent)).forEach(p => {
    const a = p.previousElementSibling, t = a ? a.textContent.trim() : '';
    n++;
    if (/^A\. /.test(t)) {                                   // よくある質問の答え
      const keep = t.slice(3).split(/(?<=。)/).filter(s => !/まとめ記事|カード|まとめています/.test(s)).join('');
      a.textContent = 'A. 公開中の年度は、下の一覧から探せます。' + keep; p.replaceWith(link()); return;
    }
    const b = a && a.previousElementSibling, c = p.nextElementSibling;
    if (/カードから読めます。$/.test(t)) a.remove();
    const only = b && b.tagName === 'H2' && (!c || c.tagName === 'H2');   // その見出しの中身が空になる時
    if (only) { const q = document.createElement('p'); q.textContent = 'ほかの年度は、下の一覧から探せます。'; p.before(q); p.replaceWith(link()); } else p.remove();
  });
  [...d.querySelectorAll('p')].forEach(p => { const x = p.nextElementSibling; if (/下のカードから/.test(p.textContent) && !p.querySelector('a') && x && x.tagName === 'P' && /^▶/.test(x.textContent)) p.innerHTML = p.innerHTML.replace('下のカードから', '下のリンクから'); });
  return { html: d.innerHTML, 直した数: n, 残り: (d.innerHTML.match(/［URL：[^］]*/g) || []).length };
};
