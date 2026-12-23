# Claude in Chrome で note に入れるためのコード

`NOTE_PUBLISH_CHROME.md` の「4」で使う。2026-12-08 の試し（早稲田商 2025 の【試し】下書き）で、本文の流し込み・本文の画像6枚・見出し画像まで動いたもの。

- 【文書ID】【ID】は、その行の O列・P列・U列のリンクから取る（このファイルには書かない）。
- 「本当のキー操作で」と書いた所は、コードではなく Chrome のキー操作（Cmd+C / Cmd+V、Windows は Ctrl）で押す。
- 終わったら、足した入力欄とイベントは片付ける（各手順のコメントのとおり）。

---

## 本文の流し込み

Google ドキュメントの画面では、Google の制限（Trusted Types）のため HTML を組み立て直せない。組み立ては note のタブで行い、2つのタブの間はクリップボードで受け渡す。

### 手順1：ドキュメントのタブで、書き出しの HTML を読み込む

```js
window.__exp = null;
fetch('/document/d/【文書ID】/export?format=html')
  .then(r => r.text()).then(t => { window.__exp = t; });
```

### 手順2：同じタブで、コピーの中身を書き出しの HTML に差し替える

準備ができたら、本当のキー操作で Cmd+C を押す。

```js
const ta = document.createElement('textarea');
ta.id = '__clipT'; ta.value = 'x';
ta.style.cssText = 'position:fixed;top:0;left:0;width:50px;height:20px;z-index:99999';
document.body.appendChild(ta);
window.__cpH = (e) => {
  if (document.activeElement !== ta) return;
  e.clipboardData.setData('text/html', window.__exp);
  e.clipboardData.setData('text/plain', '__EXPORT__');
  e.preventDefault(); e.stopImmediatePropagation();
};
document.addEventListener('copy', window.__cpH, true);
ta.focus(); ta.select();
// ここで Cmd+C。そのあと片付ける：
// document.removeEventListener('copy', window.__cpH, true); document.getElementById('__clipT').remove();
```

### 手順3：note の編集画面で、仮の入力欄に貼って HTML を受け取る

本文ではなく仮の入力欄に、本当のキー操作で Cmd+V を押す。

```js
const ta = document.createElement('textarea');
ta.id = '__pasteT';
ta.style.cssText = 'position:fixed;top:0;left:0;width:50px;height:20px;z-index:99999';
document.body.appendChild(ta);
window.__pH = (e) => {
  if (document.activeElement !== ta) return;
  window.__raw = e.clipboardData.getData('text/html');
  e.preventDefault(); e.stopImmediatePropagation();
};
document.addEventListener('paste', window.__pH, true);
ta.focus();
// ここで Cmd+V。そのあと片付ける：
// document.removeEventListener('paste', window.__pH, true); document.getElementById('__pasteT').remove();
```

有料部分（P列）の文書でも手順1〜3をもう一度行い、受け取ったものを `window.__raw2` に入れる。

### 手順4：note が受け付ける形の HTML に組み直す

段落・見出し（大・小）・箇条書き・番号付き・区切り線・太字・リンクだけを残す。太字は書き出しの CSS から読み取り、リンクは Google の転送用 URL から本当の URL を取り出す。

- O列の文書は、【公開用メモ】の下の最初の区切り線より後ろだけを使う（`startAfterHr` を true）。
- P列の文書は全部を使い、文中の URL をリンクにする（`linkifyText` を true）。

```js
window.__convert = (raw, startAfterHr, linkifyText) => {
  const d = new DOMParser().parseFromString(raw, 'text/html');
  const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('');
  const bold = new Set();
  css.replace(/\.(c\d+)\{([^}]*)\}/g, (m, c, b) => { if (/font-weight:700/.test(b)) bold.add(c); return m; });
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const unwrap = h => { try { const u = new URL(h); if (u.hostname === 'www.google.com' && u.pathname === '/url') return u.searchParams.get('q'); } catch (e) {} return h; };
  const txt = s => { const x = esc(s.replace(/ /g, ' ')); return linkifyText ? x.replace(/(https?:\/\/[^\s）]+)/g, m => '<a href="' + m + '">' + m + '</a>') : x; };
  const a = n => '<a href="' + esc(unwrap(n.getAttribute('href'))) + '">' + esc(n.textContent) + '</a>';
  const inl = el => {
    let out = '';
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) { out += txt(n.textContent); return; }
      if (n.tagName === 'A') { out += a(n); return; }
      if (n.tagName === 'SPAN') {
        let inner = '';
        n.childNodes.forEach(m => {
          if (m.nodeType === 3) inner += txt(m.textContent);
          else if (m.tagName === 'A') inner += a(m);
          else if (m.tagName === 'BR') inner += '<br>';
          else inner += esc(m.textContent);
        });
        if (!inner) return;
        out += [...n.classList].some(c => bold.has(c)) ? '<strong>' + inner + '</strong>' : inner;
        return;
      }
      out += esc(n.textContent);
    });
    return out;
  };
  let kids = [...d.body.children];
  if (startAfterHr) kids = kids.slice(kids.findIndex(e => e.tagName === 'HR') + 1);
  let html = '';
  kids.forEach(e => {
    const t = e.tagName;
    if (t === 'HR') html += '<hr>';
    else if (t === 'H2' || t === 'H3') html += '<' + t.toLowerCase() + '>' + inl(e) + '</' + t.toLowerCase() + '>';
    else if (t === 'UL' || t === 'OL') html += '<' + t.toLowerCase() + '>' + [...e.children].map(li => '<li><p>' + inl(li) + '</p></li>').join('') + '</' + t.toLowerCase() + '>';
    else if (t === 'P') { const x = inl(e); if (x.trim()) html += '<p>' + x + '</p>'; }
  });
  return html;
};
// window.__free = __convert(window.__raw, true, false);
// window.__paid = __convert(window.__raw2, false, true);
```

### 手順5：note の本文に「貼り付け」として渡す

```js
const ed = document.querySelector('.ProseMirror[contenteditable="true"]');
ed.focus();
const r = document.createRange(); r.selectNodeContents(ed);
const s = getSelection(); s.removeAllRanges(); s.addRange(r);
await new Promise(res => setTimeout(res, 300));
const dt = new DataTransfer();
dt.setData('text/html', window.__free + window.__paid);
dt.setData('text/plain', 'x');
ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
```

### 手順6：元の文書と見比べる（差の数が0なら OK）

```js
const ed = document.querySelector('.ProseMirror[contenteditable="true"]');
const t = document.createElement('div'); t.innerHTML = window.__free + window.__paid;
const norm = s => s.replace(/\s+/g, ' ').trim();
const ex = [...t.children], got = [...ed.children];
const diffs = ex.map((e, i) => (!got[i] || got[i].tagName !== e.tagName || norm(got[i].textContent) !== norm(e.textContent)) ? i : null).filter(x => x !== null);
[ex.length, got.length, diffs.length];
```

目次・引用・カード・画像を入れる「前」に見比べる（入れた後は数がずれる）。

---

## 画像を入れる（本文）

1. U列のフォルダで画像を選び、**プレビューページ**（`https://drive.google.com/file/d/【ID】/view`）を開く。
2. そのページで下のコードを動かし、ページを1回クリックする（クリックした時にクリップボードへ書き込まれる）。

```js
const img = [...document.images].find(i => i.naturalWidth > 500);
fetch(img.src.replace(/=s\d+-rw-v1/, '=s0'), { credentials: 'include' })
  .then(r => r.blob()).then(b => {
    window.__b = b;
    window.addEventListener('pointerdown', () => {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': window.__b })]);
    }, { capture: true, once: true });
  });
```

3. note のタブに戻り、［画像◯］の行の最後で Enter を押して空の行を作り、Cmd+V で貼る。note のサーバー（assets.st-note.com）にアップロードされる。
4. 黄色い［画像◯］の行を消す。

うまくいかない時：画像そのもののページ（drive.usercontent.google.com）では、書き込みが止まったまま進まない。note のタブから Drive の画像を直接読みに行くと「Failed to fetch」になる（Drive が他のサイトからの読み込みを許していない）。

## 見出し画像

「画像をアップロード」はファイルを選ぶ画面を開くので、そのままでは入らない。

1. 上の「画像を入れる」1〜2のやり方で、見出し画像にする画像をクリップボードに入れる。
2. note のタブで「本文の流し込み」手順3の仮の入力欄に貼り、File として受け取る（`e.clipboardData.files[0]` を `window.__thumb` に入れる）。
3. 下のコードを動かしてから、見出し画像のボタン →「画像をアップロード」を押す。ファイルを選ぶ画面の代わりに、受け取った File が渡される。
4. 切り抜きの画面が出たら「保存」。

```js
const orig = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () {
  if (this.type === 'file') {
    const dt = new DataTransfer(); dt.items.add(window.__thumb);
    this.files = dt.files;
    this.dispatchEvent(new Event('input', { bubbles: true }));
    this.dispatchEvent(new Event('change', { bubbles: true }));
    HTMLInputElement.prototype.click = orig;
    return;
  }
  return orig.call(this);
};
```

サムネの大きさが 1280×670 でなくても、縦横の比率がほぼ同じなら切り抜き画面でそのまま保存してよい。

---

## さかのぼりの直し（v2）の確認（NOTE_UPDATE_CHROME.md の 8.4）

「直す所の一覧」の文書から、「消す：」の段落を `window.__del`、「足す（…）：」の段落を `window.__add` に、文字列の並びで入れる（一覧の行は120字で切れているので、各行の頭の30字だけを使う）。黄色い目印（［…］で始まる行）・キャプション・カードの「▶」の行は、入れたあとで消える物なので入れない。

```js
const ed = document.querySelector('.ProseMirror[contenteditable="true"]');
const body = ed.innerText.replace(/\s+/g, '');
const key = s => s.replace(/\s+/g, '').slice(0, 30);
const addKeys = new Set((window.__add || []).map(key));
const stillThere = (window.__del || []).filter(s => body.includes(key(s)) && !addKeys.has(key(s)));   // 0個なら OK
const missing = (window.__add || []).filter(s => !body.includes(key(s)));     // 0個なら OK
const stale = ['フォロワー', '月時点', '作成中', '準備中', '12月から'].filter(w => ed.innerText.includes(w)); // 0個なら OK
[stillThere, missing, stale];
```

文の一部だけを直した段落（頭の30字が「消す」と「足す」で同じ）は、`stillThere` から外してある。そうした段落は、直した所（一覧で「消す」と「足す」を見比べて違う語）が本文で新しい方になっているかを目で見る。

---

## 画像を使い回す（速いやり方。NOTE_UPDATE_CHROME.md の 8.3b）

### 手順A：本文を消す前に、今の画像の URL を順番に控える（note の編集画面）
```js
const ed = document.querySelector('.ProseMirror[contenteditable="true"]');
// 本文の画像だけ（リンクのカードの中の画像・見出し画像は入れない）
const imgs = [...ed.querySelectorAll('figure img')]
  .filter(i => /assets\.st-note\.com/.test(i.src) && !i.closest('[data-embed], .embed, iframe, a[href*="note.com/"]'));
window.__oldImgs = imgs.map(i => i.src.split('?')[0]);
window.__oldImgs.length;   // この数を控える
```
控えた数が、原稿の［画像 …］の目印の数から F07a の数（年度記事は1、まとめ記事は0）を引いた数と同じか確かめる。違えば 8.3 に戻る。

### 手順B：組み直した HTML の［画像 …］の行を、控えた画像に置きかえる（手順4の後、手順5の前）
```js
window.__useOld = (html) => {
  let k = 0, marks = 0;   // 無料部分と有料部分をつないで1回で処理する（別々に動かすと番号が0に戻り、違う画像が入る）
  const out = html.replace(/<p>(?:<strong>)?［画像 ([^］\s]+) ([^］]+)］(?:<\/strong>)?<\/p>/g, (m, no, file) => {
    if (/^F07a/.test(no)) return m;              // F07a は Drive から貼るので目印のまま残す
    const src = window.__oldImgs[k++];
    if (!src) return m;
    if (/^P02/.test(no)) return m;               // P02 は作り直した記事があるので、数だけ数えて Drive から貼る
    marks++;
    // note は figure に id と幅・高さが無いと本文ごと空になる。早稲田法2023 で動いた形：id はランダム、width=620、height は縦横の比で、空の figcaption を付ける
    const im = window.__oldMeta && window.__oldMeta[k - 1] || {};
    const w = Number(im.w) || 620, h = Number(im.h) || 324, H = Math.round(620 * h / w);
    const id = crypto.randomUUID();
    return '<figure name="' + id + '" id="' + id + '"><img src="' + src + '" alt="" width="620" height="' + H + '"><figcaption></figcaption></figure>';
  });
  return { out, used: k, marks };
};
const SEP = '<!--__PAID__-->';
const r = __useOld(window.__free + SEP + (window.__paid || ''));
[r.used, window.__oldImgs.length];   // 2つが同じなら OK。違えば置きかえを使わず 8.3 に戻る
// [window.__free, window.__paid] = r.out.split(SEP);   // 同じだった時だけ動かす
```
手順A で、幅・高さ・id も一緒に控えておく：
```js
window.__oldMeta = imgs.map(i => { const f = i.closest('figure'); return { name: f && (f.getAttribute('name') || f.id) || '', w: i.getAttribute('width') || i.naturalWidth, h: i.getAttribute('height') || i.naturalHeight }; });
```
（Chrome がこの記事で動いた figure の書き方を見つけたら、その形にそろえてこの節を直す。）
- **消してはいけない行**：「解説PDFのサンプルを見る」（サンプルPDFのリンク）は本文の行。黄色い目印・キャプション・「▶ …」の行以外は消さない。

見比べ（手順6）では、置きかえた画像の所（marks の数）は、原稿の［画像 …］の段落が figure になっただけなので差に数えない。

### 手順C：キャプションを入れる
各画像（figure）のすぐ下の「キャプション：…」の段落の文を、その画像のキャプション欄（画像をクリック →「キャプションを入力」）に入れ、段落を消す。全部終わったら、キャプションの数＝画像の数を確かめる。
```js
const ed = document.querySelector('.ProseMirror[contenteditable="true"]');
[ed.querySelectorAll('figure').length, ed.querySelectorAll('figure figcaption').length,
 [...ed.children].filter(e => e.textContent.startsWith('キャプション：')).length];  // 画像の数・キャプションの数・残っている「キャプション：」の行（最後は 0）
```

うまくいかない時：note が貼り付けた img を受け付けず画像が消える／別の画像になる時は、その記事はやり直さずに本文を流し込み直し、8.3（Drive から1枚ずつ）に戻る。
