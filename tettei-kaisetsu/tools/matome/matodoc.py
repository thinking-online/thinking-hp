"""まとめ記事（型v2）の原稿 HTML（note 用の黄色い目印入り）と画像の中身 cards.json を作る部品。

使い方：記事ごとの設定スクリプト（作業フォルダに置く。ID・URL があるのでリポジトリに入れない）から
  from matodoc import Mato; m = Mato(univ=…, fac=…, years=[…], nq={…}); m.p(…); m.quote([…]); m.code([…]); m.img(名前, 説明, card); … m.save(出力フォルダ)
画像は `python3 ../note/noteimg.py cards.json img --font-dir …`。番号 M01〜 は記事に出る順に自動でふる。
save() は、文字だけの区間・コードの幅・禁止の言葉・FAQ の数・見出しの長さ・「THINKING の推定」の回数を調べる。
"""
import html, json, pathlib, re, sys, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'note'))
from mknote import MARK, esc

NG = ['円）', '定価', '最高', '日本一', 'No.1', '業界初', '唯一', '解いた', 'AI', '生成', '旺文社', '教学社', '駿台', '東進', '代ゼミ', 'Z会', '12月', '本番まで', 'フォロワー', '赤本より', '公表していない', '公表されていない']


class Mato:
    def __init__(self, univ, fac, short, years, nq):
        self.u, self.f, self.s, self.years, self.nq = univ, fac, short, years, nq
        self.name = f'{univ} {fac} 英語'
        self.b, self.cards, self.log = [], [], []   # b: (種類, html, 文字)
        self.n, self.faqs, self.pre = 0, 0, []

    def url(self, y): return f'［URL：徹底解説タブ {self.u} {self.f} {y}年度 の M列］'
    def label(self, y): return f'▶ {self.u}{self.f} 英語 {y}年度の徹底解説（{self.nq[y]}）'
    def add(self, k, h, t=''): self.b.append((k, h, t))
    def mark(self, t, k='M'): self.add(k, f'<p style="{MARK}">{html.escape(t)}</p>')

    def rich(self, t):
        """[[2025]] → その年度の記事への文中リンク。"""
        h = esc(t)
        return re.sub(r'\[\[(\d{4})\]\]', lambda m: f'<a href="{html.escape(self.url(int(m[1])))}">{esc(self.label(int(m[1])))}</a>{html.escape(self.url(int(m[1])))}', h)

    def p(self, t, bold=False):
        h = self.rich(t); self.add('T', f'<p><b>{h}</b></p>' if bold else f'<p>{h}</p>', re.sub(r'\[\[\d{4}\]\]', 'リンク', t))

    def h2(self, t): self.add('H2', f'<h2>{esc(t)}</h2>', t)
    def h3(self, t): self.add('H3', f'<h3>{esc(t)}</h3>', t)

    def quote(self, ps):
        self.mark('［引用ここから］', 'QS')
        for t in ps: self.add('Q', f'<p>{self.rich(t)}</p>', re.sub(r'\[\[\d{4}\]\]', 'リンク', t))
        self.mark('［引用ここまで］', 'QE')

    def code(self, lines):
        self.pre.append(lines)
        self.mark('［コードここから］（ここから下、［コードここまで］の前までの行を、note の「＋」→「コード」に1行ずつそのまま入れる。（空き行）は何も書かない行）', 'QS')
        for l in lines: self.add('Q', f'<p>{esc(l) if l else "（空き行）"}</p>', l)
        self.mark('［コードここまで］', 'QE')

    def img(self, name, cap, card, body=True):
        self.n += 1; f = f'M{self.n:02d}_{name}.png'
        if card: self.cards.append(dict(file=f, mid=True, **card))
        if body:
            self.mark(f'［画像 M{self.n:02d} {f}］', 'I'); self.mark(f'キャプション：{self.name}：{cap}')
        return f

    def card(self, url, label=None):
        self.mark(f'［カード：{url} だけを1行に打って Enter］', 'L')
        if label: self.add('T', f'<p><a href="{html.escape(url)}">{esc(label)}</a></p>', label)

    def faq(self, q, a, extra=None):
        self.faqs += 1; self.h3(f'Q. {q}'); self.quote([f'A. {a}'])

    def text(self): return '\n'.join(t for k, _, t in self.b if t)

    def save(self, out, memo, title, floor100=False):
        """memo: 公開用メモの行（本文には出ない）。{CHARS} は字数に置きかえる。"""
        out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
        n = len(re.sub(r'\s', '', self.text()))
        chars = f'{n // 100 * 100:,}' if floor100 else f'{round(n / 500) * 500:,}'  # floor100：百の位で切り捨て（NOTE_TEMPLATE の書き方）
        body = '\n'.join(h for _, h, _ in self.b).replace('{CHARS}', chars).replace('{FAQS}', str(self.faqs))
        head = '\n'.join(f'<p>{html.escape(x)}</p>' for x in memo)
        (out / 'matome.html').write_text(f'<html><head><meta charset="utf-8"><title>{html.escape(title)}</title></head><body>{head}\n<hr>\n{body}</body></html>', encoding='utf-8')
        (out / 'cards.json').write_text(json.dumps(self.cards, ensure_ascii=False, indent=1), encoding='utf-8')
        (out / 'matome.txt').write_text('\n'.join({'H2': '\n## ', 'H3': '### ', 'Q': '> ', 'I': '[画] ', 'L': '[カード] '}.get(k, '') + (t or re.sub('<[^>]+>', '', h)) for k, h, t in self.b).replace('{CHARS}', chars).replace('{FAQS}', str(self.faqs)), encoding='utf-8')
        w = lambda s: sum(2 if unicodedata.east_asian_width(c) in 'WFA' else 1 for c in s)
        r = [f'字数 {n}・画像 {self.n}・FAQ {self.faqs}・コード {len(self.pre)}・引用 {sum(k == "QS" for k, _, _ in self.b) - len(self.pre)}']
        run, first = 0, ''
        for k, _, t in self.b + [('I', '', '')]:
            if k in ('T', 'H2', 'H3'):
                run += len(t); first = first or t
            elif k != 'M':
                if run > 300: r.append(f'NG 文字だけの区間 {run}字：{first[:30]}')
                run, first = 0, ''
        for k, _, t in self.b:
            if k in ('T', 'Q') and len(t) > 250 and 'シリーズは、' not in t: r.append(f'NG 段落 {len(t)}字：{t[:30]}')
            if k == 'H3' and not t.startswith('Q.') and len(t) > 24: r.append(f'NG H3 {len(t)}字：{t}')
        r += [f'NG コード幅 {w(l)}：{l}' for c in self.pre for l in c if w(l) > 32]
        r += [f'NG 言葉「{x}」：{self.text()[max(0, self.text().find(x) - 15):self.text().find(x) + 15]!r}' for x in NG if x in self.text()]
        for sec in re.split(r'\n(?=## )', (out / 'matome.txt').read_text(encoding='utf-8')):
            if sec.count('THINKING の推定') > 1: r.append(f'注意 「THINKING の推定」{sec.count("THINKING の推定")}回：{sec[:25]!r}')
        if len(self.pre) > 3: r.append('NG コードブロックは3つまで')
        (out / 'check.txt').write_text('\n'.join(r), encoding='utf-8'); print('\n'.join(r))
