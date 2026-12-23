#!/usr/bin/env python3
"""公開中の年度記事の原稿（v5・慶應型など）を v2 に作り直す（NOTE_TEMPLATE.md「さかのぼりの直し」）。

使い方:
  python3 retro_v2.py <無料部分.html> <有料部分.html> <patch.json> <出力フォルダ>
  python3 retro_v2.py --matome <まとめ記事.html> <patch.json> <出力フォルダ>   （まとめ記事タブ H列の原稿。matome.html・changes.md・check.txt を出す）

入力の html は、DB の O列・P列の Google ドキュメントを「HTML で書き出した」もの（Drive の書き出し）。
出力:
  free.html・paid.html … v2 の原稿（Google ドキュメントに上げる版）
  changes.md            … 直す所の一覧（前の原稿と比べて、足した・消した・変えた段落）。確かめる係と Chrome の確認に使う
  check.txt             … 密度・古くなる言葉・禁止の言葉の検査（mknote.py と同じ）
patch.json（記事ごとに書く係が書く）:
  title, hashtags, summary（本文の最初の段落。名前の紐づけの1文は道具が足す）, free_items, paid_items,
  matome_url（まとめ記事の公開中の URL）, faq_other, basic_data（無料部分に足す基本データ。有料部分から写す）,
  basic_img（F07a の要点）, paid_numbers（有料ラインの直前の1段落）, replace（[前の文, 新しい文] の並び。
  「解いた」などの直し）, magazines（[URL, マガジンの名前] の並び）・magazine_text（マガジンがある学部だけ。値段は書かない）, check（正解の確かめ方の1文目）
まとめ記事の patch.json:
  univ, faculty, title, hashtags, replace, card_labels（{年度記事の URL: カードの文字}）, magazine_text・magazine_text_one・magazines（年度別の節の最後に1つ目〔文は magazine_text_one〕、記事の最後に全部）,
  siblings_head・siblings_text・siblings（ほかの大学の同じ系統の学部のまとめ記事 [URL, 文字]。組み合わせは塾長が決める）, memo_extra
"""
import sys, re, json, html, difflib, pathlib
from urllib.parse import urlparse, parse_qs, unquote

MARK = 'background:#fff2a8'
SUBHEADS = ['考え方の手順', 'どこを読むか', '何に気づくか', 'どう絞るか', 'どう確かめるか', '解説PDFの見本',
            'その選択肢を選ぶ人は、何を見ていないか', 'この問題で落とす人は、何を見ていないか', '選びがちな誤答は、何を見ていないか', 'その書き方をする人は、何を見ていないか', '差がつく設問', '自己採点と復習の進め方']
STALE = [('（2026年12月時点）', ''), ('（2026年12月時点。', '（'), ('・2026年12月時点', ''), ('2026年12月時点', '')]
SERIES_A = ('THINKING 学部別徹底解説シリーズは、学部別・逆算個別戦略塾 THINKING が、大学・学部・年度ごとに過去問の全問を1問ずつ解説する'
            'シリーズです。英語の過去問から1年度ずつ記事にしていて、対象の大学・学部は順に増やしています（第1号：早稲田大学 商学部 英語 2026）。'
            '公開中の記事は、THINKING の過去問解説の一覧にまとめています。THINKING の塾長は「受験の王様」（朝倉徹大）。note・SNS の「受験の王様」と同じ運営です。')
CHECK2 = '解説は、書いた担当とは別の担当が、解説データと1問ずつ照らして確かめています。'


def real_href(h):
    if 'google.com/url' in h:
        q = parse_qs(urlparse(html.unescape(h)).query).get('q')
        if q:
            return unquote(q[0])
    return html.unescape(h)


def parse(path):
    """Google ドキュメントの HTML を (種類, 文, リンク) の並びにする。"""
    h = open(path, encoding='utf-8').read()
    body = h[h.index('<body'):]
    out = []
    for m in re.finditer(r'<(p|h[1-6]|li)([^>]*)>(.*?)</\1>|<hr[^>]*>', body, flags=re.S):
        if m.group(0).startswith('<hr'):
            out.append(['hr', '', None]); continue
        inner = m.group(3)
        t = html.unescape(re.sub(r'<[^>]+>', '', inner)).replace('\xa0', ' ').strip()
        if not t:
            continue
        a = re.search(r'<a[^>]*href="([^"]+)"', inner)
        out.append([m.group(1), t, real_href(a.group(1)) if a else None])
    return out


class W:
    def __init__(self): self.h = []; self.run = 0; self.inq = False
    def esc(self, t): return html.escape(t)
    def p(self, t, href=None, bold=False):
        n = len(re.sub(r'\s|https?://\S+', '', t))
        if not self.inq and not href and self.run + n > 300 and n > 60:  # 文字だけが続きすぎる時は囲みに（1スクロールの密度）
            self.quote(split_sent(t)); return
        self.run += n
        x = f'<a href="{html.escape(href)}">{self.esc(t)}</a>' if href else self.esc(t)
        self.h.append(f'<p>{"<b>" + x + "</b>" if bold else x}</p>')
    def h2(self, t): self.h.append(f'<h2>{self.esc(t)}</h2>'); self.run = 0
    def h3(self, t): self.h.append(f'<h3>{self.esc(t)}</h3>'); self.run = 0
    def mark(self, t): self.h.append(f'<p style="{MARK}">{self.esc(t)}</p>'); self.run = 0
    def ul(self, items, plain=False):
        if plain:  # 基本データなど、囲みにしない箇条書き
            self.h.append('<ul>' + ''.join(f'<li>{self.esc(i)}</li>' for i in items) + '</ul>'); self.run = 0; return
        tot = sum(len(i) for i in items)
        long_ = any(len(i) > 40 for i in items) and (tot > 250 or self.run + tot > 350)
        if long_:  # 長い箇条書きは1つずつ囲みに（1スクロールの密度）
            for i in items:
                self.quote([i])
        else:
            self.h.append('<ul>' + ''.join(f'<li>{self.esc(i)}</li>' for i in items) + '</ul>')
            self.run = 0 if all(len(i) <= 40 for i in items) else self.run + tot
    def quote(self, paras):
        self.mark('［引用ここから］'); self.inq = True
        for t in paras: self.p(t)
        self.inq = False; self.mark('［引用ここまで］')
    def hr(self): self.h.append('<hr>')
    def card(self, url, label):
        self.mark(f'［カード：{url} だけを1行に打って Enter］')
        self.p('▶ ' + label, href=url)
    def html(self, title):
        return f'<html><head><meta charset="utf-8"><title>{html.escape(title)}</title></head><body>' + '\n'.join(self.h) + '</body></html>'


def split_sent(t, n=200):
    parts, cur = [], ''
    for x in re.split(r'(?<=。)', t):
        if cur and len(cur) + len(x) > n:
            parts.append(cur); cur = ''
        cur += x
    if cur:
        parts.append(cur)
    return parts


def caption(fname, P):
    if fname in P.get('captions', {}):
        return P['captions'][fname]
    base = re.sub(r'^[FP]\d+[a-z]?_', '', fname).replace('.png', '').replace('_', ' ')
    m = re.match(r'^[FP]\d+([ab])_', fname)
    if m and 'ステップ' in base:  # 2枚に分けた画像は前半・後半を書く
        base += '（前半）' if m.group(1) == 'a' else '（後半）'
    base = re.sub(r'^書いた人 この教材を作った人$', '書いた人（この教材を作った人）', base)
    return f'{P["year"]}年度 {P["univ"]} {P["faculty"]} 英語：{base}。'


def fix(t, P):
    for a, b in STALE:
        t = t.replace(a, b)
    for a, b in P.get('replace', []):
        t = t.replace(a, b)
    return t


def emit_blocks(w, blocks, P, i0=0, stop=None):
    """blocks を v2 の決まりで書き出す（画像にキャプション・小見出し・長い箇条書きの囲み）。"""
    i = i0; lis = []
    def flush():
        nonlocal lis
        if lis:
            w.ul(lis); lis = []
    while i < len(blocks) and (stop is None or not stop(blocks[i])):
        k, t, href = blocks[i]; t = fix(t, P)
        if k != 'li':
            flush()
        if k == 'li':
            if 'フォロワー' in t:
                i += 1; continue
            lis.append(t)
        elif k == 'h2':
            w.h2(t)
        elif k == 'h3':
            w.h3(t)
        elif k == 'hr':
            w.hr()
        elif t.startswith('［画像 '):
            w.mark(t)
            f = t.strip('［］').split()[-1]
            nxt = blocks[i + 1][1] if i + 1 < len(blocks) else ''
            if not nxt.startswith('キャプション'):
                w.mark('キャプション：' + caption(f, P))
        elif t.startswith('［') or t.startswith('キャプション'):
            w.mark(t)
        elif t in SUBHEADS or any(t.startswith(x + '（') for x in SUBHEADS) or t.startswith('Q. ') or re.match(r'\d回目：', t):
            w.h3(t)
        elif re.match(r'設問\S*\s*正解：', t):  # 有料部分の差がつく設問：正解の行から次の設問・画像・見出しまでを1つの囲みに
            grp = [t]; i += 1
            while i < len(blocks) and blocks[i][0] == 'p' and not re.match(r'設問\S*\s*正解：', blocks[i][1]) \
                    and not blocks[i][1].startswith('［') and not blocks[i][1].endswith('：') and blocks[i][1] not in SUBHEADS:
                grp.append(fix(blocks[i][1], P)); i += 1
            w.quote(grp); continue
        elif len(t) > 300 or t.startswith('次に同じ間違いをしないために'):  # 長い段落・決め手の1文は囲みに（1スクロールの密度）
            w.quote(split_sent(t))
        else:
            w.p(t, href=href)
        i += 1
    flush()
    return i


def build_free(B, P):
    w = W(); w.inq = True  # 公開用メモは密度の囲みにしない
    w.p('【公開用メモ（ここから下の線まではnoteに貼らない）】', bold=True)
    w.p('v2（NOTE_TEMPLATE.md「さかのぼりの直し」2026-12-23。シリーズ紹介の動画は、最初の段落のすぐ下に入れる）')
    w.p('タイトル：' + P['title'])
    w.p('価格：DB「徹底解説」タブの W列（note価格）の値段（変えない）')
    w.p('ハッシュタグ：' + ' '.join(P['hashtags']))
    for k, t, h in B:
        if t.startswith('画像フォルダ') or t.startswith('見出し画像'):
            w.p(t)
        if k == 'hr':
            break
    w.p('有料ライン：この文書の最後まで無料部分（位置は変えない）。有料部分は「有料部分」の文書をそのまま続けて貼る。')
    w.hr(); w.inq = False; w.run = 0
    start = next(i for i, b in enumerate(B) if b[0] == 'hr') + 1
    body = B[start:]
    i = 0
    if body[0][1].startswith('［見出し画像'):
        w.mark(body[0][1]); i = 1
    w.p(P['summary'] + 'この記事は、学部別・逆算個別戦略塾 THINKING（運営：受験の王様）が作る「THINKING 学部別徹底解説シリーズ」の1本です。')
    w.mark('［シリーズ紹介の動画：Chrome が DB の設定タブから、ここ（最初の段落のすぐ下）に入れる］')
    has_box = any(t.startswith('【この記事を書いているのは】') for _, t, _ in body)
    if not has_box:
        w.mark('［引用ここから］'); w.inq = True
        w.p('【この記事を書いているのは】')
        w.p('学部別・逆算個別戦略塾 THINKING（運営：受験の王様）')
        for t in ['・英語の個別指導講座の受講者は累計2,000名超', '・全落ちから早慶に全勝した生徒を指導',
                  '・2026年度入試の受験生で、河合塾の全統模試・私立志望者の全国1位になった生徒を指導']:
            w.p(t)
        w.p('合格者との対談動画と受講生の手書きの感想は、記事の後半の「書いた人」から見られます。')
        w.p('【無料部分でわかること】（約{FREELEN}字）')
        for t in P['free_items']: w.p('・' + t)
        w.p('【有料部分でわかること】')
        for t in P['paid_items']: w.p('・' + t)
        w.inq = False; w.mark('［引用ここまで］')
    # 冒頭のだれ向け・まとめ記事の段落
    while i < len(body) and body[i][0] != 'h2':
        k, t, h = body[i]
        if t.startswith('学部のまとめ記事'):
            w.p('学部のまとめ記事（傾向と対策・時間配分・失点の型）は、下のカードから読めます。')
            w.card(P['matome_url'], P['matome_label'])
        elif t.startswith('［カード：https://thinking-online.com/kaisetsu/') or t.startswith('▶ THINKING の過去問解説'):
            pass
        elif t.startswith('［') or (k == 'p' and t.startswith('【') and has_box):
            w.mark(t) if t.startswith('［') else w.p(fix(t, P))
        else:
            w.p(fix(t, P), href=h)
        i += 1
    # 本文の節
    while i < len(body):
        k, t, h = body[i]
        if k == 'h2' and t.startswith('大問ごとの目安時間'):
            w.h2(f'{P["year"]}年度の基本データ')
            bd = P['basic_data']; half = (len(bd) + 1) // 2
            w.ul(bd[:half], plain=True)
            w.mark('［画像 F07a F07a_基本データ.png］')
            w.mark(f'キャプション：{P["year"]}年度 {P["univ"]} {P["faculty"]} 英語の基本データの要点（出どころは本文）。')
            w.ul(bd[half:], plain=True)
            w.h2(t); i += 1
            # 大問ごとの箇条書きは見出しと文に
            while i < len(body) and body[i][0] != 'h2':
                k2, t2, h2_ = body[i]
                if k2 == 'li' and '：' in t2 and t2.startswith('大問'):
                    a, _, b = t2.partition('：'); w.h3(a); w.p(b)
                elif t2.startswith('［画像 '):
                    cap = i + 1 < len(body) and body[i + 1][1].startswith('キャプション')
                    emit_blocks(w, body[i:i + 2] if cap else [body[i]], P, 0, None)
                    if cap:
                        i += 1
                else:
                    w.p(fix(t2, P), href=h2_)
                i += 1
            continue
        if k == 'h2' and t.startswith('解答一覧'):
            w.h2(t); i += 1
            while i < len(body) and body[i][0] != 'h2':
                k2, t2, h2_ = body[i]
                if re.fullmatch(r'大問[IVX]+.*', t2) and i + 1 < len(body):
                    w.quote([t2 + '：' + body[i + 1][1]]); i += 2; continue
                if t2.startswith('［画像 '):
                    emit_blocks(w, [body[i]], P)
                elif '全' in t2 and '問の解答です' in t2:
                    w.p(fix(t2, P))
                    w.quote([P['check'], CHECK2])
                else:
                    w.p(fix(t2, P), href=h2_)
                i += 1
            continue
        if k == 'h2' and t.startswith('買う前によくある質問'):
            w.h2(t); i += 1
            while i < len(body) and body[i][0] != 'h2':
                k2, t2, h2_ = body[i]
                if t2.startswith('Q. ほかの年度'):
                    w.h3(t2); w.p('A. ' + P['faq_other']); w.card(P['matome_url'], P['matome_label']); i += 1
                    while i < len(body) and not body[i][1].startswith('Q. ') and body[i][0] != 'h2':
                        i += 1
                    continue
                if t2.startswith('Q. THINKING 学部別徹底解説シリーズ'):
                    i += 1
                    while i < len(body) and not body[i][1].startswith('Q. ') and body[i][0] != 'h2':
                        i += 1
                    continue
                if t2.startswith('Q. '):
                    w.h3(t2)
                else:
                    w.p(fix(t2, P), href=h2_)
                i += 1
            w.h3('Q. THINKING 学部別徹底解説シリーズとは？')
            w.p('A. ' + SERIES_A)
            w.card('https://thinking-online.com/kaisetsu/', 'THINKING の過去問解説')
            continue
        if k == 'h2' and t.startswith('有料部分の中身'):
            w.h2(t); i += 1
            j = i
            while j < len(body) and body[j][0] != 'hr':
                j += 1
            emit_blocks(w, body[i:j], P)
            w.p(P['paid_numbers'])
            if P.get('magazines'):
                w.p(P['magazine_text'])
                for u, lb in P['magazines']:
                    w.card(u, lb)
            i = j
            continue
        if k == 'h2' and t.startswith('書いた人'):
            w.h2(t); i += 1
            j = i
            while j < len(body) and body[j][0] != 'h2':
                j += 1
            seg = [b for b in body[i:j]]
            for b in seg:
                if 'も同じ運営です' in b[1] and 'note・SNS' not in b[1]:
                    b[1] = 'THINKING の塾長は「受験の王様」（朝倉徹大）。note・SNS の「受験の王様」と同じ運営です。Instagram「受験の王様」、YouTube「英語の王様」も運営しています。'
            emit_blocks(w, seg, P)
            i = j
            continue
        if k == 'h2':
            w.h2(fix(t, P)); i += 1; continue
        i = emit_blocks(w, body, P, i, stop=lambda b: b[0] == 'h2')
    return w


def build_paid(B, P):
    w = W(); i = 0
    while i < len(B):
        k, t, h = B[i]
        if k == 'h2' and t.startswith('ほかの年度'):
            w.h2(t)
            w.p('ほかの年度の解説は、学部のまとめ記事（傾向と対策・時間配分・失点の型）からまとめて読めます。')
            w.card(P['matome_url'], P['matome_label'])
            if P.get('magazines'):
                w.p(P['magazine_text']); w.card(*P['magazines'][0])
            i += 1
            while i < len(B) and B[i][0] != 'h2':
                i += 1
            continue
        if k == 'h2':
            w.h2(fix(t, P)); i += 1; continue
        i = emit_blocks(w, B, P, i, stop=lambda b: b[0] == 'h2')
    return w


def build_matome(B, P):
    """まとめ記事（全部無料）を v2 に。今の原稿の決まり（【画像: …】（説明）・［引用ここから］…）を v2 の書き方にそろえる。"""
    w = W(); w.inq = True  # 公開用メモは密度の囲みにしない
    w.p('【公開用メモ（ここから下の線まではnoteに貼らない）】', bold=True)
    w.p('v2（NOTE_TEMPLATE.md「さかのぼりの直し」2026-12-23。シリーズ紹介の動画は、最初の段落のすぐ下に入れる）')
    w.p('タイトル：' + P['title'])
    w.p('価格：無料（有料ラインなし。この記事は全部無料）')
    w.p('ハッシュタグ：' + ' '.join(P['hashtags']))
    start = next(i for i, b in enumerate(B) if b[0] == 'hr')
    for k, t, h in B[:start]:
        if t.startswith('画像フォルダ') or t.startswith('見出し画像') or t.startswith('コードブロック'):
            w.p(t.replace('本文の【画像: …】の番号', '本文の［画像 …］の番号'), href=h if t.startswith('画像フォルダ') else None)
    w.p('画像：［画像 …］の行に、その名前の画像を貼る。次の「キャプション：」の行の文は、画像のキャプションに入れる（本文には残さない）。')
    w.p('リンクのカード：［カード：…］の行の URL だけを1行に打って Enter でカードにし、黄色い行は消す。')
    if P.get('memo_extra'):
        for t in P['memo_extra']: w.p(t)
    w.hr(); w.inq = False; w.run = 0
    body = B[start + 1:]
    i = 0; first = True; in_years = False
    while i < len(body):
        k, t, h = body[i]; t = fix(t, P)
        m = re.match(r'【画像: ([^】]+)】(?:（(.*)）)?$', t)
        if m:
            f = m.group(1)
            if f.startswith('M01'):  # 見出し画像（サムネ）は触らない。本文には貼らない
                w.mark(f'［見出し画像：{f}（今のまま。触らない）］'); i += 1; continue
            w.mark(f'［画像 {f.split("_")[0]} {f}］')
            cap = (m.group(2) or '').split('。')[0]
            cap = re.sub(r'下の(箇条書き|囲み|コードブロック|5行)と同じ中身', '', cap).rstrip('。、 ')
            w.mark(f'キャプション：{P["univ"]} {P["faculty"]} 英語：{cap}。'); i += 1; continue
        if first and k == 'p' and not t.startswith('［'):
            w.p(P.get('summary', t)); first = False
            w.mark('［シリーズ紹介の動画：Chrome が DB の設定タブから、ここ（最初の段落のすぐ下）に入れる］'); i += 1; continue
        if t.startswith('［引用ここから］'):
            w.mark('［引用ここから］'); w.inq = True; i += 1; continue
        if t.startswith('［引用ここまで］'):
            w.inq = False; w.mark('［引用ここまで］'); i += 1; continue
        if t.startswith('［コードここから］') or t.startswith('［コードここまで］') or t.startswith('［目次'):
            w.mark(t); i += 1; continue
        if t.startswith('［カード：'):
            url = body[i + 1][1].strip(); w.card(url, P.get('card_labels', {}).get(url, url)); i += 2; continue
        if 'フォロワー' in t:
            t = re.sub(r'。?Instagram フォロワー[^）]*', '', t)
        if t.startswith('【この記事でわかること】'):
            t = re.sub(r'（約[\d,]+字', '（約{FREELEN}字', t)
        if k == 'h2' and in_years and P.get('magazines'):
            w.p(P.get('magazine_text_one', P['magazine_text'])); w.card(*P['magazines'][0]); in_years = False
        if k == 'h2':
            in_years = t.startswith('年度別の徹底解説')
            w.h2(t)
        elif k == 'h3' or t.startswith('Q. '):
            w.h3(t)
        elif k == 'li':
            lis = [t]; i += 1
            while i < len(body) and body[i][0] == 'li':
                lis.append(fix(body[i][1], P)); i += 1
            if any(body[j][2] for j in range(i - len(lis), i)):
                for j in range(i - len(lis), i):
                    w.p('・' + fix(body[j][1], P), href=body[j][2])
            else:
                w.ul(lis)
            continue
        elif len(t) > 300 and not w.inq:
            w.quote(split_sent(t))
        else:
            w.p(t, href=h)
        i += 1
    if P.get('magazines'):  # 最後のひと押し：記事の最後にもう1つ（MATOME_BRIEF）
        w.p(P['magazine_text'])
        for u, lb in P['magazines']:
            w.card(u, lb)
    if P.get('siblings'):
        w.mark('［ここから記事の最後まで：同じ系統のほかの学部のまとめ記事へのカード。塾長が OK した時だけ入れる。OK が無ければ、この黄色い行から最後まで入れない］')
        w.h2(P['siblings_head'])
        w.p(P['siblings_text'])
        for u, lb in P['siblings']:
            w.card(u, lb)
    return w


def texts(blocks_or_html):
    if isinstance(blocks_or_html, list):
        return [re.sub(r'^(［引用ここ(?:から|まで)］).*', r'\1', t) for k, t, _ in blocks_or_html if k != 'hr']
    h = blocks_or_html
    return [html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in re.findall(r'<(?:p|h2|h3|li)[^>]*>.*?</(?:p|h2|h3|li)>', h, flags=re.S)]


def changes(old, new, name):
    """前と比べた直す所の一覧。文がそのまま新しい原稿のどこかに残る段落は「形を変える（文は残る）」に分ける。"""
    norm = lambda x: re.sub(r'[\s・▶]', '', x)
    whole = norm(''.join(new))
    out = [f'## {name}', '（「消す」は本文から本当に無くなる段落。「形を変える」は、見出し・囲み・箇条書きなどの形だけ変わり、文は新しい原稿に残る段落）']
    sm = difflib.SequenceMatcher(a=old, b=new, autojunk=False)
    for op, a0, a1, b0, b1 in sm.get_opcodes():
        if op == 'equal':
            continue
        if op in ('replace', 'delete'):
            for t in old[a0:a1]:
                t2 = t
                for a_, b_ in STALE:
                    t2 = t2.replace(a_, b_)
                parts = [norm(x) for x in re.split(r'(?<=。)|：', t2) if len(norm(x)) > 3]
                kept = all(x in whole for x in parts) if parts else norm(t2) in whole
                mi = re.match(r'【画像: ([^】]+)】', t)
                if mi:  # 画像の書き方だけ変わる（［画像 …］＋キャプション）
                    kept = norm(mi.group(1)) in whole
                out.append(f'- {"形を変える（文は残る）" if kept else "消す"}：{t[:120]}')
        if op in ('replace', 'insert'):
            anchor = old[a0 - 1][:40] if a0 > 0 else '（いちばん上）'
            for t in new[b0:b1]:
                if t.startswith('［引用ここ'):
                    continue
                out.append(f'- 足す（「{anchor}」の後）：{t[:120]}')
    return '\n'.join(out)


def main_matome(mh, pj, outd):
    P = json.load(open(pj, encoding='utf-8'))
    out = pathlib.Path(outd); out.mkdir(parents=True, exist_ok=True)
    B = parse(mh); wm = build_matome(B, P)
    sys.path.insert(0, str(pathlib.Path(__file__).parent))
    from mknote import note_text_len
    doc = wm.html(P['title'])
    n = note_text_len(doc)
    doc = doc.replace('{FREELEN}', f'{n // 1000 * 1000:,}')
    (out / 'matome.html').write_text(doc, encoding='utf-8')
    (out / 'changes.md').write_text(changes(texts(B), texts(doc), 'まとめ記事'), encoding='utf-8')
    chk = [f'字数（目安）：{n}', f'ハッシュタグ：{len(P["hashtags"])}個'] + check_doc('まとめ記事', doc)
    (out / 'check.txt').write_text('\n'.join(chk), encoding='utf-8')
    print('\n'.join(chk))


def check_doc(nm, h):
    from mknote import text_runs
    out = []
    body = re.sub(r'<p style="background[^"]*">.*?</p>', '', h.split('<hr>', 1)[-1])
    for n_, head in text_runs(h):
        if n_ > 350:
            out.append(f'密度：{nm}の「{head}」に文字だけの区間が{n_}字')
    for bad in [r'\d+年\d+月時点', '準備中', '作成中', '12月から', 'か月ほど', '別に解いた', '自分で解いた', '解いた答え', '答えを見ずに', 'フォロワー', 'まとめパック', '最新']:
        if re.search(bad, re.sub(r'<[^>]+>', '', body)):
            out.append(f'NG {nm}に「{bad}」')
    return out


def main():
    if sys.argv[1] == '--matome':
        return main_matome(*sys.argv[2:5])
    fh, ph, pj, outd = sys.argv[1:5]
    P = json.load(open(pj, encoding='utf-8'))
    out = pathlib.Path(outd); out.mkdir(parents=True, exist_ok=True)
    F, Pd = parse(fh), parse(ph)
    wf, wp = build_free(F, P), build_paid(Pd, P)
    sys.path.insert(0, str(pathlib.Path(__file__).parent))
    from mknote import note_text_len, text_runs
    free = wf.html(P['title'] + '（無料部分）')
    n = note_text_len(free)
    free = free.replace('{FREELEN}', f'{n // 100 * 100:,}')
    paid = wp.html(P['title'] + '（有料部分）')
    (out / 'free.html').write_text(free, encoding='utf-8')
    (out / 'paid.html').write_text(paid, encoding='utf-8')
    (out / 'changes.md').write_text(changes(texts(F), texts(free), '無料部分') + '\n\n' + changes(texts(Pd), texts(paid), '有料部分'), encoding='utf-8')
    chk = [f'無料部分の字数（目安）：{n}', f'ハッシュタグ：{len(P["hashtags"])}個']
    body = lambda h: re.sub(r'<p style="background[^"]*">.*?</p>', '', h.split('<hr>', 1)[-1])
    for nm, h in [('無料', free), ('有料', paid)]:
        for n_, head in text_runs(h):
            if n_ > 350:
                chk.append(f'密度：{nm}部分の「{head}」に文字だけの区間が{n_}字')
        for bad in [r'\d+年\d+月時点', '準備中', '作成中', '12月から', '別に解いた', '自分で解いた', '解いた答え', '答えを見ずに', 'フォロワー', 'まとめパック']:
            if re.search(bad, re.sub(r'<[^>]+>', '', body(h))):
                chk.append(f'NG {nm}部分に「{bad}」')
    (out / 'check.txt').write_text('\n'.join(chk), encoding='utf-8')
    print('\n'.join(chk))


if __name__ == '__main__':
    main()
