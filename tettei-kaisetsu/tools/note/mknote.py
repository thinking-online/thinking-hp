#!/usr/bin/env python3
"""年度記事（note）の原稿と画像の中身を、解説データ（BOOK）と記事の設定ファイルから作る（NOTE_TEMPLATE.md v2）。

使い方:
  python3 mknote.py <data.py> <partsフォルダ> <article.json> <出力フォルダ>

出力:
  free.html  … 無料部分の原稿（Google ドキュメントに上げる。黄色い行＝note で作る目印）
  paid.html  … 有料部分の原稿
  cards.json … 画像の中身（noteimg.py に渡す）
  check.txt  … 無料部分の字数・ハッシュタグの数・画像の数などの検査

数字（問数・答え・目安時間・配点の行）はデータから入れる。文章（要約・大問ごとの説明・1問まるごと）は
書く係が article.json に書く。article.json の書き方は README.md。ID・URL は article.json と出力にだけ置き、
リポジトリには入れない。
"""
import sys, json, re, html, importlib.util, pathlib

MARK = 'background:#fff2a8'


def load_book(datafile, partsdir):
    sys.path.insert(0, partsdir)
    spec = importlib.util.spec_from_file_location('bk', datafile)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    sys.path.pop(0)
    return m.BOOK


def plain(s):
    s = re.sub(r'\{\{(.+?)\}\}', r'\1', str(s))
    s = s.replace('\u2060', '').replace('**', '').replace('【推定】', '（THINKING の推定）')
    return s


def esc(s):
    s = html.escape(plain(s))
    return s


def strip_marks(s):
    return re.sub(r'[〔〕]|[①-⑳]', '', s)


class Doc:
    def __init__(self):
        self.h = []

    def p(self, t, bold=False):
        t = esc(t)
        self.h.append(f'<p>{"<b>" + t + "</b>" if bold else t}</p>')

    def raw(self, x):
        self.h.append(x)

    def h2(self, t): self.h.append(f'<h2>{esc(t)}</h2>')
    def h3(self, t): self.h.append(f'<h3>{esc(t)}</h3>')

    def ul(self, items):
        self.h.append('<ul>' + ''.join(f'<li>{esc(i)}</li>' for i in items) + '</ul>')

    def mark(self, t):
        self.h.append(f'<p style="{MARK}">{html.escape(t)}</p>')

    def img(self, f, cap):
        self.mark(f'［画像 {f.split("_")[0]} {f}］')
        self.mark(f'キャプション：{cap}')

    def link(self, label, url):
        self.h.append(f'<p><a href="{html.escape(url)}">{esc(label)}</a></p>')

    def hr(self): self.h.append('<hr>')

    def quote(self, paras):
        self.mark('［引用ここから］')
        for t in paras:
            self.p(t)
        self.mark('［引用ここまで］')

    def html(self, title):
        return f'<html><head><meta charset="utf-8"><title>{html.escape(title)}</title></head><body>' + '\n'.join(self.h) + '</body></html>'


def note_text_len(h):
    """note に表示される文字数（目印・生の URL・空白を除く）の目安。"""
    h = re.sub(r'<p style="background[^"]*">.*?</p>', '', h, flags=re.S)
    h = h.split('<hr>', 1)[1] if '<hr>' in h else h
    t = html.unescape(re.sub(r'<[^>]+>', '', h))
    t = re.sub(r'https?://\S+', '', t)
    return len(re.sub(r'\s', '', t))


def answer_lines(B, kind):
    out = []
    for part in B['parts']:
        items = []
        for q in part['questions']:
            qid = plain(q['id'])
            if kind == 'kokkouritsu':
                written = bool(q.get('rubric'))  # 採点基準がある設問＝記述。無い設問（選択）は答えの語句まで見せる
                a = strip_marks(plain(q['answer'])) if written else with_word(q)
                items.append((qid, a, q.get('type', ''), written))
            else:
                a = plain(q.get('answer_display') or q.get('answer', ''))
                items.append((qid, a, q.get('type', '')))
        out.append((part['no'], part.get('title', ''), items))
    return out


def with_word(q):
    """選択の答え。記号だけの時は、短い選択肢の語句を足す（「(い)」→「(い) halt」）。"""
    a = plain(q.get('answer_display') or q.get('answer', ''))
    for c in q.get('choices') or []:
        if isinstance(c, dict) and c.get('key') == a and plain(c.get('en', '')) != a and 0 < len(c.get('en', '')) <= 40:  # 選択肢の記号が語そのものの時は重ねない
            return f'{a} {plain(c["en"])}'
    return a


def miss_where(B, key):
    """失点の型ごとに、この年度で当てはまる設問（データの miss_types）。"""
    out = []
    for part in B['parts']:
        ids = [str(q['id']) for q in part['questions'] if key in (q.get('miss_types') or [])]
        if ids:
            out.append(f'大問{part["no"]} ' + '・'.join(ids))
    return '、'.join(out)


def koku_answers(B, no, items, mark):
    """国公立の解答例の一覧。採点基準（rubric）のある設問は1問ずつ、選択・正誤などの設問は組ごとに1行にまとめる。
    mark：{'I/Question 1(D)': '※'} のように、答えの後ろに付ける印（手元に無い資料がある設問など）。"""
    part = next(p for p in B['parts'] if p['no'] == no)
    big = B.get('_big', {}).get(str(no), f'大問{no}')  # 冊子が2つある大学は「経法・医 大問1」のように、データの label を使う（part_labels）
    kij = {plain(q['id']) for q in part['questions'] if q.get('rubric')}
    out, grp = [], None
    raw = {plain(q['id']): plain(q.get('answer_display') or q.get('answer', '')) for q in part['questions']}
    for qid, a, typ, *_ in items:
        a = (a if qid in kij else raw[qid]) + mark.get(f'{no}/{qid}', '')  # 組にまとめる時は、大学の書き方のまま記号だけ
        if qid in kij:
            if (len(items) > 1 or (B.get('_ql') and qid.isdigit())) and re.fullmatch(r'\w{1,3}', qid) and not re.search(r'[ぁ-ん一-龥]', qid):
                lab = f'{big} {B["_ql"]}{qid}' if B.get('_ql') else f'{no}-{qid}'
            elif len(items) == 1 or re.fullmatch(r'[ぁ-ん一-龥]+', qid):
                lab = big
            elif qid.startswith(f'{no}-'):  # 「III-1」のように、大問の番号が入っている名前
                lab = f'大問{qid}'
            else:
                lab = f'{big} {qid}'
            ty = re.sub(r'（(.*)）$', r'・\1', plain(typ)) if B.get('_ql') else plain(typ)  # かっこを二重にしない
            out.append(f'{lab}（{ty}）：{a}'); grp = None
            continue
        m = re.fullmatch(r'(.+?)\s*([(（]\w+[)）])', qid) or (B.get('_big') and re.fullmatch(r'(問\d+) (\S{1,3})', qid))
        head, sub = (m.group(1), m.group(2)) if m else ('', qid)
        seq = B.get('_big') and re.fullmatch(r'(?:問|Question )\d+', qid)  # 冊子が2つある大学は、選択・空所をまとめて短くする
        if m is None and not seq and not re.fullmatch(r'Q\.?\s*\d+|\d+' + ('|[①-⑳]' if B.get('_ql') else ''), qid):
            out.append(f'{big} {qid}（{plain(typ)}）：{a}'); grp = None
            continue
        if not m:  # 「Q.1」のような通し番号は、大問ごとに1行
            head, typ = '', '選択・空所など' if seq else re.sub(r'（.*）$', '', plain(typ)) if B.get('_ql') else '選択'
        a = f'{sub}＝{a}' if seq and not m else f'{sub} {a}'
        if grp and grp[0] == (head or typ):
            grp[1].append(a); out[grp[2]] = grp[3] + ' ／ '.join(grp[1])
        else:
            grp = [head or typ, [a], len(out), f'{big} {head}（{plain(typ)}）：' if head else f'{big}（{plain(typ)}）：']
            out.append(grp[3] + grp[1][0])
    return out


def pts(p):
    """「12【推定】」→「12点（THINKING の推定）」。数字でない物（「0（加えてよい）」）はそのまま。"""
    p = str(p); est = '【推定】' in p; n = p.replace('【推定】', '')
    if re.fullmatch(r'\d+', n):
        return f'{n}点' + ('（THINKING の推定）' if est else '')
    if '加えてよい' in n:
        return '加えてよい要素。点はなし'
    return n


def ans_label(a):
    """解答一覧に出す答え。16字までは answer_display のまま、長い物は記号だけ（文字と画像で同じ）。"""
    if len(a) <= 16:
        return a
    marks = re.findall(r'([ア-ン]?\s?\([a-z]\))', a)  # 「ア (a) had・イ (d) our way」→「ア(a)・イ(d)」
    if marks:
        return '・'.join(m.replace(' ', '') for m in marks)
    return a.split('　')[0][:16]  # 「i　you can't …」→「i」


def note_url(key, label):
    """下書きで取った番号（n…）から本物の URL。番号がまだ無い時は仮置きの目印（NOTE_TEMPLATE「公開までの順番」の2）。"""
    if key and key.startswith('http'):  # note 以外のページ（過去問解説の一覧など）はそのまま
        return key
    if key:
        return 'https://note.com/king_of_juken/n/' + (key if key.startswith('n') else 'n' + key)
    return f'［URL：{label} の下書きの番号（n…）。番号を取ってから作り直す］'


def text_runs(h):
    """画像・カード・引用・短い箇条書き・見出しで区切った「文字だけの区間」の字数（1スクロールの密度）。"""
    body = h.split('<hr>', 1)[1] if '<hr>' in h else h
    body = re.sub(r'(［引用ここから］</p>).*?(<p style="[^"]*">［引用ここまで］)', r'\1\2', body, flags=re.S)  # 引用の囲みは1つの区切り
    parts = re.split(r'(<h[23]>.*?</h[23]>|<p style="background[^"]*">.*?</p>|<ul>.*?</ul>)', body, flags=re.S)
    runs, cur, head = [], 0, ''
    for x in parts:
        if not x:
            continue
        brk = x.startswith('<h') or x.startswith('<p style=')
        if x.startswith('<ul>'):
            items = re.findall(r'<li>(.*?)</li>', x, flags=re.S)
            brk = all(len(re.sub(r'<[^>]+>', '', i)) <= 40 for i in items)
            if not brk:
                cur += len(re.sub(r'\s|<[^>]+>', '', html.unescape(x)))
                continue
        if brk:
            if cur:
                runs.append((cur, head))
            cur = 0
            if x.startswith('<h'):
                head = re.sub(r'<[^>]+>', '', x)
        else:
            t = html.unescape(re.sub(r'<[^>]+>', '', x))
            cur += len(re.sub(r'\s|https?://\S+', '', t))
    if cur:
        runs.append((cur, head))
    return runs


def main():
    datafile, partsdir, art, outdir = sys.argv[1:5]
    B = load_book(datafile, partsdir)
    A = json.load(open(art, encoding='utf-8'))
    if A.get('part_labels'):  # 冊子（試験）が2つある大学：大問の名前をデータの label にする
        B['_big'] = {str(p['no']): p['label'] for p in B['parts']}
    if A.get('q_label'):  # 「設問」など。大問の中の番号だけの設問を「大問1 設問3」のように呼ぶ
        B['_ql'] = A['q_label']
    A['matome_ref'] = note_url(A.get('matome_key'), A.get('matome_where', 'まとめ記事'))
    if A.get('magazine_key'):
        A['magazine_ref'] = A['magazine_key'] if A['magazine_key'].startswith('http') else A['magazine_key']
    out = pathlib.Path(outdir); out.mkdir(parents=True, exist_ok=True)
    kind = A['kind']  # shiritsu / kokkouritsu
    nq = sum(len(p['questions']) for p in B['parts'])
    assert nq == A['n_questions'], f'問数がデータ（{nq}）と設定（{A["n_questions"]}）で違う'
    Y, U, F = A['year'], A['univ'], A['faculty']
    ALL = A.get('n_label') or f'全{nq}問'  # 扱わない大問がある年度は「大問VII以外の45問」のように書く
    ov = B['overview']
    cards = []
    MT = A.get('matome_text', '学部のまとめ記事（傾向と対策・時間配分・失点の型）は、下のカードから読めます。')  # 日程単位の国公立は「◯◯大学 前期 英語のまとめ記事…」

    # ---------- 無料部分 ----------
    d = Doc()
    d.p('【公開用メモ（ここから下の線まではnoteに貼らない）】', bold=True)
    d.p(f'v2（NOTE_TEMPLATE.md 2026-12-23 の形。シリーズ紹介の動画は、最初の段落のすぐ下に入れる）')
    d.p(f'タイトル：{A["title"]}')
    d.p('価格：DB「徹底解説」タブの W列（note価格）の値段（原稿には書かない）')
    d.p('ハッシュタグ：' + ' '.join(A['hashtags']))
    d.p('画像フォルダ：DB「徹底解説」タブの U列（F00〜・P01〜。黄色の［画像 …］の場所に、同じ名前の画像を貼る。すぐ下の「キャプション：…」は画像のキャプション欄に入れて、その行は消す）')
    d.p('見出し画像：Y列が OK ならサムネ（Z列の名前の画像）、まだなら F00_見出し画像.png')
    d.p('有料ライン：この文書の最後まで無料部分。有料部分は「有料部分」の文書をそのまま続けて貼る。')
    d.p('解説データの外の数字・言葉の出どころ（確かめる係が照合する所）：' + A['sources_memo'])
    d.hr()
    d.mark('［見出し画像：本文には貼らず、noteの一番上の「見出し画像」の枠に入れる（上のメモの画像）］')
    sm = A['summary'] if isinstance(A['summary'], list) else [A['summary']]  # 長い時は2段落に分ける（1段落250字まで）
    for t in sm[:-1]:
        d.p(t)
    d.p(sm[-1] + 'この記事は、学部別・逆算個別戦略塾 THINKING（運営：受験の王様）が作る「THINKING 学部別徹底解説シリーズ」の1本です。')
    d.mark('［シリーズ紹介の動画：Chrome が DB の設定タブから、ここ（最初の段落のすぐ下）に入れる］')
    d.mark('［引用ここから］')
    d.p('【この記事を書いているのは】')
    d.p('学部別・逆算個別戦略塾 THINKING（運営：受験の王様）')
    for t in ['英語の個別指導講座の受講者は累計2,000名超', '全落ちから早慶に全勝した生徒を指導',
              '2026年度入試の受験生で、河合塾の全統模試・私立志望者の全国1位になった生徒を指導']:
        d.p('・' + t)
    d.p('合格者との対談動画と受講生の手書きの感想は、記事の後半の「合格者の声」から見られます。')
    d.p('【無料部分でわかること】（約{FREELEN}字）')
    for t in A['free_items']:
        d.p('・' + t)
    d.p('【有料部分でわかること】')
    for t in A.get('box_paid') or A['paid_items']:  # 囲みは短く（下の「手に入るもの」と同じ文を続けて出さない）
        d.p('・' + t)
    d.mark('［引用ここまで］')
    d.p(A['who_for'])
    d.p(MT)
    d.mark(f'［カード：{A["matome_ref"]} だけを1行に打って Enter］')
    d.h2('この記事で手に入るもの')
    f01 = 'F01_この記事で手に入るもの.png'
    d.img(f01, f'{Y}年度 {U} {F} 英語の記事で、無料で読めるものと、購入すると読めるもの。')
    d.ul(['無料：' + t for t in A['f01_free']] + ['有料：' + t for t in A['f01_paid']])  # 画像と同じ短い項目（くわしくは上の囲み）
    cards.append(dict(file=f01, kind='checklist', title='この記事で手に入るもの', sub=f'{Y}年度 {F} 英語・{ALL}',
                      groups=[dict(label='無料で読める', color='y', items=A['f01_free']),
                              dict(label='購入すると読める', color='p', items=A['f01_paid'])]))
    d.mark('［目次を入れる］')
    d.hr()

    # 1問まるごと
    S = A['showcase']
    d.h2(S.get('h2', '1問まるごと解説（見本）'))
    for t in S['lead']:
        d.p(t)
    d.img('F02_1問まるごと_問題の場面.png', S['f02_caption'])
    cards.append(dict(file='F02_1問まるごと_問題の場面.png', **S['f02_card']))
    for t in S.get('after_f02', []):
        d.p(t)
    if S.get('pre_steps'):  # 国公立：F02 → 大学の出題意図 → F03 の順
        d.h3(S['pre_steps']['h'])
        for t in S['pre_steps'].get('p', []):
            d.p(t)
        if S['pre_steps'].get('ul'):  # 根拠の英文など
            d.ul(S['pre_steps']['ul'])
    d.h3(S['steps_heading'])
    d.img('F03_1問まるごと_考え方の手順.png', S['f03_caption'])
    cards.append(dict(file='F03_1問まるごと_考え方の手順.png', kind='steps', title=S['steps_heading'], sub=S['f03_sub'], steps=S['steps']))
    if S.get('steps_ul'):  # 画像と同じ手順の要点を文字でも（AI・検索は画像を読めない）
        d.ul(S['steps_ul'])
    for sec in S['sections']:
        d.h3(sec['h'])
        for t in sec.get('p', []):
            d.p(t)
        if sec.get('ul'):
            d.ul(sec['ul'])
        for qq in sec.get('quotes', []):
            d.quote(qq if isinstance(qq, list) else qq.split('\n'))  # 「…答案…（改行）訳：…（改行）採点：…」と書くと、別の行になる
        if sec.get('img'):
            d.img(sec['img']['file'], sec['img']['caption'])
            cards.append(dict(file=sec['img']['file'], **sec['img']['card']))
    d.h3('解説PDFの見本')
    d.p(S['pdf_note'])
    for f, cap in S['pdf_images']:
        d.img(f, cap)
    d.link('▶ 解説PDFのサンプルを見る', A.get('sample_url') or '［サンプルPDF：R列のリンク］')
    d.p('表紙・目次・この年度の全体像・1問まるごと解説のページを見られます' + (f'（{A["sample_omit"]}は省いています）。' if A.get('sample_omit') else '。'))  # 白くした所があれば sample_omit に名前を書く
    d.mark('［合格者の対談動画：DB の設定タブに URL と説明文の両方がある大学だけ、Chrome がここに入れる（NOTE_PUBLISH_CHROME.md 6.6）］')

    # 解答一覧
    al = answer_lines(B, kind)
    if kind == 'kokkouritsu':  # 設定ファイルで指定した答えの表示（ans_over）は国公立でも使う
        al = [(no, ti, [(it[0], A.get('ans_over', {}).get(f'{no}-{it[0]}') or it[1], *it[2:]) for it in items]) for no, ti, items in al]
    al = [x for x in al if str(x[0]) not in A.get('answers_skip', [])]  # 書き取りの練習文など、先に見せない方がよい大問は出さない（設定で指定）
    if kind == 'kokkouritsu':
        d.h2(f'解答例の一覧（{ALL}）')
        d.p(A['answers_lead'])
        for no, title, items in al:
            d.p(f'{B.get("_big", {}).get(str(no), "大問" + str(no))}：{plain(title)}', bold=True)
            if str(no) in A.get('part_answers', {}):  # 解説を作れない大問（放送文が無いリスニングなど）の、大学公表の答えだけを出す
                d.quote([A['part_answers'][str(no)]])
            if A.get('answers_group'):  # 選択・正誤の設問を組（Question 1 など）ごとに1行へ。採点基準のある設問は1問ずつ
                for q_ in koku_answers(B, no, items, A.get('answer_mark', {})):
                    d.quote([q_])  # 1問ずつ囲みにする（1スクロールの密度）。選択の設問は組ごとに1つ
                continue
            sel = []  # 選択の設問（採点基準が無い設問）は、続く分を1つの囲みにまとめる
            for qid, a, typ, written in items:
                a = A.get('ans_over', {}).get(f'{no}-{qid}') or a  # 全員正解の設問など、書き方を指定したい時だけ
                if re.fullmatch(r'\w{1,3}', qid) and not re.search(r'[ぁ-ん一-龥]', qid):
                    lab = f'大問{no}' if qid == str(no) else f'{no}-{qid}'  # 大問に1問だけ（3A の 3A）は重ねない
                elif re.search(r'\d', qid):  # 「問1」「(1)」など、番号のある名前はそのまま見せる
                    lab = f'大問{no} {qid}'
                else:
                    lab = f'大問{no}'
                typ = re.sub(r'（選択）$', '', plain(typ))
                if not written and A.get('answers_compact'):  # 続く小問（問1(1)(2)…・問4①②…）を1行に
                    if re.fullmatch(r'[(（]\d+[)）]', qid):  # 「(1)」だけの空所が続く大問（会話文の空所20か所など）は10個ずつ1行
                        n_ = len(re.findall('／', sel[-1])) + 1 if sel else 0
                        if sel and sel[-1].startswith(f'大問{no}（空所）') and n_ < 10:
                            sel[-1] += f'／{qid} {a}'
                        else:
                            sel.append(f'大問{no}（空所）：{qid} {a}')
                        continue
                    m = re.fullmatch(r'(.*\d)\s*([(（]\w+[)）]|[①-⑳])', qid)
                    if m and sel and sel[-1].startswith(f'大問{no} {m[1]}（') and sel_typ == typ:
                        sel[-1] += f'／{m[2]} {a}'
                    else:
                        sel.append(f'大問{no} {m[1]}（{re.sub("（.*?）$", "", typ)}）：{m[2]} {a}' if m else f'{lab} {typ}：{a}' if '（' in typ else f'{lab}（{typ}）：{a}')
                    sel_typ = typ
                    continue
                if not written:
                    sel.append(f'{lab} {typ}：{a}' if '（' in typ else f'{lab}（{typ}）：{a}')
                    continue
                if sel:
                    d.quote(sel); sel = []
                d.quote([f'{lab} {typ}：{a}' if '（' in typ else f'{lab}（{typ}）：{a}'])  # 記述は1問ずつ囲みにする（1スクロールの密度）
            if sel:
                d.quote(sel)
        if A.get('answer_mark_note'):
            d.p(A['answer_mark_note'])
    else:
        f06 = 'F06_解答一覧.png'
        d.h2(f"解答一覧（{A.get('ans_heading') or ALL}）")  # ans_heading：答えは全問載せるが解説しない設問がある年度だけ
        d.img(f06, A.get('f06_cap') or f'{Y}年度 {U} {F} 英語 {ALL}の解答（記述の設問は「記述」。解答例の扱いは本文に）。')  # f06_cap：全問マークの年度など
        d.p('「設問番号 → 答え」の順です（画像と同じ内容です）。')
        parts = []
        kij = A.get('kijutsu_label', '記述（解答例は有料部分の解説PDF）')
        for no, title, items in al:
            short, full = [], []
            for q, a, typ in items:
                if f'{no}-{q}' in A.get('kijutsu', []):  # 和訳・英作文など、答えが文の設問（設定ファイルで指定）
                    short.append([q, '記述']); full.append(f'{q} → {kij}')
                    continue
                lab = A.get('ans_over', {}).get(f'{no}-{q}') or ans_label(a)  # 記号がうまく取れない答えだけ、設定ファイルで指定
                short.append([q, lab]); full.append(f'{q} → {lab}')  # 文字と画像は同じ規則（ans_label）で作る
            if not items:  # 手元の資料に問題が載っていない大問（omitted）。空の囲みにしない
                short, full = ['掲載なし（扱わない）'], ['手元の資料に問題の掲載がないため、扱っていません']
            parts.append((f'大問{no}', short))
            d.quote([f'大問{no}：' + ' ／ '.join(full)])  # 大問ごとに囲み（1スクロールの密度）
        cards.append(dict(file=f06, kind='answers', title=f"解答一覧（{A.get('ans_heading') or ALL}）", sub=A['f06_sub'], parts=parts))
        d.p(A['answers_lead'])
    d.quote([A['check_para']])

    # 基本データ
    d.h2(f'{Y}年度の基本データ')
    bd = A['basic_data']; half = (len(bd) + 1) // 2
    d.ul(bd[:half])
    d.img('F07a_基本データ.png', f'{Y}年度 {U} {F} 英語の基本データの要点（出どころは本文）。')
    cards.append(dict(file='F07a_基本データ.png', kind='textbox', title=f'{Y}年度の基本データ', sub=f'{U} {F} 英語',
                      boxes=[dict(paras=['・' + t for t in A.get('basic_img') or [x.split('（')[0] for x in bd if len(x.split('（')[0]) <= 30]])]))  # 画像は要点だけ（詰めすぎない）
    d.ul(bd[half:])
    for g in A.get('basic_groups', []):  # 学部・学類ごとの配点など、短い箇条書きで見せる物（小見出し＋1項目40字まで）
        d.h3(g['h'])
        d.ul(g['items'])

    # 目安時間
    d.h2('大問ごとの目安時間と解く順番')
    tp = ov['time_plan']
    rows = []
    for i, r in enumerate(tp):
        mins = A['time_values'][i] if A.get('time_values') else int(re.sub(r'\D', '', r[2]))  # time_values：データが「約4割」「残り」のように書いてある年度
        nm = plain(r[1]).replace(*A['f07_rename']) if A.get('f07_rename') else plain(r[1])
        rows.append([nm, A['f07_desc'].get(nm, ''), mins])
        if nm not in A['f07_desc']:
            print(f'見る：f07_desc に「{nm}」の説明が無い')
    f07 = 'F07_大問の並びと目安時間.png'
    total = sum(r[2] for r in rows)
    unit = A.get('time_unit', '分')  # 試験時間が確かめられていない年度は '%'（全体を100とした割合）
    if unit == '%':
        d.img(f07, f'{Y}年度 {U} {F} 英語：すすめる解く順番と時間の割合（試験時間全体を100とした割合。THINKING の推定）。')
    else:
        d.img(f07, A.get('f07_caption') or f'{Y}年度 {U} {F} 英語：すすめる解く順番と目安時間（合計{total}分。THINKING の推定）。')
    if A.get('f07_bars'):  # 冊子（試験）が2つある大学：帯を冊子ごとに1本ずつ
        cards.append(dict(file=f07, kind='timebars', title='解く順番と目安時間', sub=A.get('f07_sub') or ('（どちらの冊子も合計90分の練習。THINKING の推定）' if A.get('f07_unknown') else '（どちらの冊子も合計90分。目安は THINKING の推定）'), bars=A['f07_bars'], note=A.get('f07_note', '')))
    else: cards.append(dict(file=f07, kind='timebar', title='解く順番と時間の割合' if unit == '%' else f'解く順番と目安時間（合計{total}分）',
                      sub='（試験時間全体を100とした割合。THINKING の推定）' if unit == '%' else A.get('f07_sub') or '（目安時間は THINKING の推定）', unit=unit,
                      rows=rows, short=A['f07_short']))
    for p_ in A['parts_text']:
        m_ = re.search(r'・(?=\d+点)', p_['head']) if kind == 'kokkouritsu' else None  # 私立は最初の「・」で切る（点の所で切ると、題のかっこの後ろ〔語数・問数〕が消える）。 見出しは短く（大問の名前と形式）、細かい数字は本文へ。題の中に「・」があっても点の所で切る
        h3, rest = (p_['head'][:m_.start()], p_['head'][m_.end():]) if m_ else p_['head'].partition('・')[::2]
        d.h3(h3.split('（')[0])
        d.p((rest + '。' if rest else '') + p_['text'])
    d.p(A['time_note'])

    # 書いた人・合格者の声
    d.h2('書いた人')
    d.img('F08_書いた人_この教材を作った人.png', 'この教材を作った人：学部別・逆算個別戦略塾 THINKING の塾長（受験の王様）。')
    for t in ['学部別・逆算個別戦略塾 THINKING（運営：受験の王様）が作る「THINKING 学部別徹底解説シリーズ」の1本です。',
              'THINKING の塾長は「受験の王様」（朝倉徹大）。note・SNS の「受験の王様」と同じ運営です。Instagram「受験の王様」、YouTube「英語の王様」も運営しています。',
              '受験の王様の英語の個別指導講座は、受講した人が累計2,000名を超えています。',
              '指導した生徒には、全落ちから早慶に全勝した生徒や、2026年度入試の受験生で河合塾の全統模試・私立志望者の全国1位になった生徒もいます。']:
        d.p(t)
    for lab, url in [('▶ THINKING のサイト', 'https://thinking-online.com'), ('▶ 受験の王様（Instagram）', 'https://www.instagram.com/king_of_juken/'),
                     ('▶ 受験の王様（note）', 'https://note.com/king_of_juken'), ('▶ 英語の王様（YouTube）', 'https://www.youtube.com/@eigo-king')]:
        d.link(lab, url)
    d.p('内容を直した時は、ここに日付と直した所を書きます。')
    d.h3('合格者の声')
    d.img('F09_合格者の声.png', 'THINKING で学んだ合格者へのインタビュー（対談動画）より。')
    d.p('THINKING で学んだ合格者へのインタビューです。対談の動画は、下の再生リストから見られます。')
    d.mark('［カード：https://www.youtube.com/playlist?list=PLe1Lus8pQKOSWIKGd1VlF3q12vdsXAxm3 だけを1行に打って Enter］')
    d.link('▶ 合格者との対談動画（YouTube）', 'https://www.youtube.com/playlist?list=PLe1Lus8pQKOSWIKGd1VlF3q12vdsXAxm3')
    d.img('F10_受講生の手書きの感想.png', '英語講座の受講生の手書きの感想（一部）。')
    d.p('英語講座の受講生の手書きの感想（一部）です。')
    d.link('受講生の手書きの感想をもっと見る', 'https://assaaa-blog.com/post_lp/tsakansou/')

    # FAQ
    d.h2('買う前によくある質問')
    for q, a in A['faq']:
        d.h3('Q. ' + q)
        d.p('A. ' + a)
        if A.get('faq_cards', {}).get(q):  # この答えの下に置く、ほかの記事のカード（同じ学部の別の時限の科目など）。[番号か URL, 番号が無い時の場所の名前]
            d.mark(f'［カード：{note_url(*A["faq_cards"][q])} だけを1行に打って Enter］')
    d.h3('Q. ほかの年度は？')
    d.p('A. ' + A['faq_other'])
    d.mark(f'［カード：{A["matome_ref"]} だけを1行に打って Enter］')
    d.h3('Q. THINKING 学部別徹底解説シリーズとは？')
    d.p('A. THINKING 学部別徹底解説シリーズは、学部別・逆算個別戦略塾 THINKING が、大学・学部・年度ごとに過去問の全問を1問ずつ解説するシリーズです。'
        '英語の過去問から1年度ずつ記事にしていて、対象の大学・学部は順に増やしています（第1号：早稲田大学 商学部 英語 2026）。'
        '公開中の記事は、THINKING の過去問解説の一覧にまとめています。THINKING の塾長は「受験の王様」（朝倉徹大）。note・SNS の「受験の王様」と同じ運営です。')
    if A.get('series_extra'):  # この年度で扱わない大問がある時など（別の段落にする）
        d.p(A['series_extra'])
    d.mark('［カード：https://thinking-online.com/kaisetsu/ だけを1行に打って Enter］')
    if A.get('quote_note'):  # 引用の注（どの入試からの引用か・原本どおりでない所・大学の公表ではない）。カードの後ろに置く（前に置くと、カードがこの注の物に見える）
        d.p(A['quote_note'])

    # 有料部分の中身
    d.h2('有料部分の中身')
    f11 = 'F11_有料部分の中身.png'
    d.img(f11, '購入すると読める有料部分の見出しの並び。')
    d.ul(A['paid_toc'])
    cards.append(dict(file=f11, kind='checklist', title='有料部分の中身', sub=f'{Y}年度 {F} 英語・{ALL}',
                      groups=[dict(label='購入すると読める', color='p', items=A['paid_toc'])]))
    if A.get('magazine_ref'):
        d.p(A['magazine_text'])
        d.mark(f'［カード：{A["magazine_ref"]} だけを1行に打って Enter］')
    d.hr()
    d.p(A['last_line'])
    d.mark('［有料ライン：ここに有料エリアの線を引き、この下に「有料部分」の文書を貼る］')
    free = d.html(A['title'] + '（無料部分）')
    n = note_text_len(free)
    free = free.replace('{FREELEN}', f'{n // 100 * 100:,}')
    (out / 'free.html').write_text(free, encoding='utf-8')

    # ---------- 有料部分 ----------
    P = A['paid']
    q = Doc()
    q.h2('解説PDFのリンクと使い方')
    q.p(P['pdf_lead'])
    q.link('▶ 解説PDFを開く', A.get('pdf_folder_url') or '［K列のフォルダのリンク］')
    q.p('リンクは Google ドライブのフォルダです。中の PDF を開いたら、右上の「ダウンロード」で、スマホ・タブレット・パソコンに保存できます。')
    q.h3('おすすめの使い方')
    q.img('P01_解説PDFの使い方の流れ.png', P['p01_caption'])
    cards.append(dict(file='P01_解説PDFの使い方の流れ.png', kind='steps', title='解説PDFの使い方', sub=P['p01_sub'], steps=P['howto']))
    for k, v in P['howto']:
        q.p(k, bold=True); q.p(v)
    q.h2(f'30秒でわかる{Y}年度の要点')
    q.ul(P['points30'])
    q.h2('大問ごとのポイント')
    q.p(P['parts_lead'])
    diffs = [(pp['h'].split('—')[0].strip(), it[0]) for pp in P['parts'] for it in pp.get('diffs', [])]
    if diffs:
        q.img('P03_差がつく設問の一覧.png', f'{Y}年度 {U} {F} 英語で、とくに差がつく設問の一覧。')
        cards.append(dict(file='P03_差がつく設問の一覧.png', kind='checklist', title='差がつく設問の一覧', sub=f'{Y}年度 {F} 英語',
                          groups=[dict(label='とくに差がつく', color='y', items=P.get('p03_items') or P.get('diff_card') or [f'{a.split()[0]} {b[len("差がつく設問："):]}' if b.startswith('差がつく設問：') else f'{a}：{b}' for a, b in diffs])]))
    for pp in P['parts']:
        q.h3(pp['h'])
        q.p(pp['lead'])
        for item in pp.get('diffs', []):
            q.p(item[0], bold=True)
            for t in item[1:]:
                q.quote([t]) if P.get('diff_quote') and t.startswith('直し方') else q.p(t)
        if pp.get('pdf_image'):
            q.p(pp['pdf_image'][1])
            q.img(pp['pdf_image'][0], pp['pdf_image'][1])
    if P.get('rubric_list'):
        q.h2('設問ごとの採点の要素（自己採点の点）')
        q.p(P['rubric_lead'])
        for part in B['parts']:
            for qq in part['questions']:
                if qq.get('rubric'):
                    no, qi = str(part['no']), plain(qq['id'])  # 大問に1問だけ（III・III-1 型）の時は「大問III III」と重ねない
                    if (qi == no and not B.get('_ql')) or qi.startswith(no + '-'):
                        q.h3(f'大問{qi} {re.sub("（(.*)）", chr(12539) + chr(92) + "1", plain(qq.get("type", "")))}・{pts(qq.get("points", ""))}')
                    else:
                        q.h3(f'{B.get("_big", {}).get(no, "大問" + no)} {B.get("_ql", "") if qi.isdigit() else ""}{qi} {re.sub("（(.*)）$", chr(12539) + chr(92) + "1", plain(qq.get("type", "")))}・{pts(qq.get("points", ""))}')  # かっこを二重にしない
                    q.ul([P.get('rubric_over', {}).get(f'{part["no"]}-{qq["id"]}-{k}') or f'{plain(r["element"])}（{pts(r["points"])}）' for k, r in enumerate(qq['rubric'], 1)])  # 本の中の「下の表」などを指す言葉は設定で書き直す
    q.h2('正解の確かめ方')
    for t in P['check']:
        q.p(t)
    q.h2('失点の型と復習の順番')
    q.p(P.get('miss_lead') or plain(B['summary']['review_lead']))
    nmiss = {m['key']: sum(m['key'] in qq.get('miss_types', []) for pp in B['parts'] for qq in pp['questions']) for m in B['summary']['miss_types']}
    for t in P.get('review_order', []):  # この年度の復習の順番（設問番号と数つきで）
        q.p(t)
    if not P.get('miss_examples'):
        q.p('かっこの中は、この年度で当てはまる設問の数と、その設問です。')
    q.img('P04_失点の型.png', f'{Y}年度 {U} {F} 英語の失点の型（足りない力の名前）。')
    cards.append(dict(file='P04_失点の型.png', kind='checklist', title='失点の型', sub=A.get('p04_sub') or f'{Y}年度 {F} 英語',
                      groups=[dict(label='自分の型を数える', color='y', items=[f'{m["key"]} {plain(m["name"])}（{nmiss[m["key"]]}問）' for m in B['summary']['miss_types']])]))
    for m_ in B['summary']['miss_types']:
        if P.get('miss_examples'):  # 設問を全部並べる代わりに、この年度の例を1つ
            ex = P.get('miss_examples', {}).get(m_['key'])  # この年度の例（設問番号つき）
            act = plain(m_['action']).replace('この本の', '解説PDFの')  # 復習のしかたと、ふだんの読み方を行で分ける
            i = act.find('ふだん')
            rows = [f'復習：{act[:i]}', act[i:]] if i > 0 and act[i - 1] in '。）' else [f'復習：{act}']
            q.quote([f'{m_["key"]} {plain(m_["name"])}（{nmiss[m_["key"]]}問）'] + ([f'この年度の例：{ex}'] if ex else []) + rows)
            continue
        w = miss_where(B, m_['key'])
        q.quote([f'{m_["key"]} {plain(m_["name"])}（{nmiss[m_["key"]]}問' + (f'：{w}' if w else '') + f'）：{plain(m_["action"]).replace("この本の", "解説PDFの")}'])
    q.h2('ほかの年度')
    q.p(MT)
    q.mark(f'［カード：{A["matome_ref"]} だけを1行に打って Enter］')
    q.h2('修正があった時・ご利用の注意')
    q.p('解説に直す所が見つかった時は、同じリンクのフォルダの PDF を新しい版に差し替えます（リンクは変わりません）。')
    q.p('解説PDF・この記事の文章や画像の転載・配布・共有はご遠慮ください。')
    q.p('THINKING への学習相談は公式LINEから受け付けています。')
    q.link('▶ THINKING 公式LINE', 'https://liff.line.me/1656043253-rkMxPZMQ/landing?follow=%40499yrupi&lp=zjdeuM&liff_id=1656043253-rkMxPZMQ')
    (out / 'paid.html').write_text(q.html(A['title'] + '（有料部分）'), encoding='utf-8')
    cards += P.get('cards', [])
    cards += S.get('extra_cards', [])
    (out / 'cards.json').write_text(json.dumps(cards, ensure_ascii=False, indent=1), encoding='utf-8')

    if A.get('post_replace'):  # 書き出した後の置きかえ [正規表現, 置きかえ]（科目名に「（Reading）」を足す、など）
        for f_ in ('free.html', 'paid.html', 'cards.json'):
            x_ = (out / f_).read_text(encoding='utf-8')
            for r_, s_ in A['post_replace']:
                x_ = re.sub(r_, s_, x_)
            (out / f_).write_text(x_, encoding='utf-8')
    # ---------- 検査 ----------
    chk = []
    nfaq = len(A['faq']) + 2  # 「ほかの年度は？」「シリーズとは？」は道具が足す
    for t in A['free_items']:
        mm = re.search(r'よくある質問(\d+)個', t)
        if mm and int(mm.group(1)) != nfaq:
            chk.append(f'NG 冒頭の「よくある質問{mm.group(1)}個」が、実際の数（{nfaq}個）と違う')
    for sec in S.get('sections', []):  # 英語の答案の訳と採点の説明が1行につながっていないか
        ws = [x for x in sec.get('quotes', []) if isinstance(x, str)] + [g.get('why', '') for g in ((sec.get('img') or {}).get('card') or {}).get('grades', [])]
        for w_ in ws:
            if any('訳：' in l and re.search('[①-⑳]|→ ?\\d+点', l.split('訳：', 1)[1]) for l in w_.split('\n')):
                chk.append(f'見る：訳と採点の説明が1行につながっている（改行して「採点：」を付ける）：{w_[:24]}…')
    chk.append(f'無料部分の字数（目安）：{n}')
    chk.append(f'ハッシュタグ：{len(A["hashtags"])}個' + ('' if 8 <= len(A['hashtags']) <= 10 else '  ← 8〜10個にする'))
    for t in ['#THINKING', '#受験の王様', '#学部別徹底解説']:
        if t not in A['hashtags']:
            chk.append(f'NG ハッシュタグに {t} がない')
    imgs = re.findall(r'［画像 (\S+) (\S+)］', free + q.html(''))
    chk.append(f'画像の目印：{len(imgs)}（無料 {len(re.findall("［画像 F", free))}）')
    for bad in ['円', '準備中', '近日公開', '解いた', '解き直', '答えを見ずに', '解答を見ずに', '最新', '日本一', '赤本より']:
        for nm, h in [('無料', free), ('有料', q.html(''))]:
            body = re.sub(r'<[^>]+>', '', h)
            for mm in re.finditer(bad, body):
                chk.append(f'見る：{nm}部分に「{bad}」… {body[max(0, mm.start() - 15):mm.end() + 15]}')
    for nm, h in [('無料', free), ('有料', q.html(''))]:
        for n_, head in text_runs(h):
            if n_ > 350:
                chk.append(f'密度：{nm}部分の「{head}」の所に、文字だけの区間が{n_}字（350字まで。画像・短い箇条書きで区切るか削る）')
    for bad in [r'\d+年\d+月時点', '準備中', '作成中', '12月から', r'あと\d+か月']:
        if re.search(bad, re.sub(r'<p style="background[^"]*">.*?</p>', '', free + q.html(''))):
            chk.append(f'NG 古くなる言葉「{bad}」がある（NOTE_TEMPLATE の決まり）')
    for nm, h in [('無料', free), ('有料', q.html(''))]:
        for t in re.findall(r'<p>(.*?)</p>', re.sub(r'(［引用ここから］</p>).*?(<p style="[^"]*">［引用ここまで］)', r'\1\2', h.split('<hr>', 1)[-1], flags=re.S), flags=re.S):
            t = html.unescape(re.sub(r'<[^>]+>', '', t))
            if len(t) > 250:
                chk.append(f'密度：{nm}部分に{len(t)}字の段落（250字まで）… {t[:30]}')
    if len(A['title']) > 60:
        chk.append(f'NG タイトルが長い（{len(A["title"])}字）')
    (out / 'check.txt').write_text('\n'.join(chk), encoding='utf-8')
    print('\n'.join(chk))


if __name__ == '__main__':
    main()
