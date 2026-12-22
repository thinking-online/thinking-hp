"""
数学の講座（一から書いた問題）の、原稿の書き方。2026/12/22。書き方の決まりは ../SUGAKU_GUIDE.md
原稿（有料の中身）は、このリポジトリの外の Python のファイルに書く：
    from math_src import *
    ITEMS = [Q('題', 'やさしい', '何ができるようになるか', s=[…], a=[…], h=[…], see=[…], sol=[…], ans=[…], miss=[…], key=[…]), …]
文の中の数式は $…$（TeX）、強調は **…**。
"""
class Node(dict): pass

def Q(t, lv, goal, s, a, h, see, sol, ans, miss, key, env=None, facts=None):
    """env … 文字の中身（機械の確かめ用。例 {'f': 'x**2-2*x'}）　facts … 正しいはずの式（sympy。1つでも違えば止まる）"""
    # w … ことばの意味 [(言葉, 意味)]。1問だけ開いても止まらないように、その問題に出る用語を付ける
    return Node(t=t, lv=lv, goal=goal, s=s, a=a, h=h, see=see, sol=sol, ans=ans, miss=miss, key=key, w=[], env=env or {}, facts=facts or [])

# ---- 文の間に置く物 ----
def H(t): return Node(k='h', t=t)                                   # 小さい見出し
def EQ(lines, **chk): return Node(k='eq', l=lines, chk=chk)         # 式の変形。'左辺&=右辺'・'&=右辺'・'>何をしたか'。末尾の ' #①' は式の番号。wide=1 は左辺が長い時（左辺を上の行に出し、= を左に寄せる）
def TB(rows): return Node(k='tb', r=rows)                           # 2列の表 [(左, 右)]
def OPT(items): return Node(k='opt', o=items)                       # 問題文の中の選択肢 ①②③…
def M(tex): return Node(k='m', x=tex)                                # 1行で見せる式。'|' で折ってよい所
def SYS(lines): return Node(k='sys', l=lines)                       # 連立
def FIG(f=None, cv=None, dom=None, **o):                            # グラフ。f … 式（x の Python の式）・dom … 定義域（外は点線）。jiku=('n', 'y') で軸の名前を変えられる（1文字だけ。式の中の文字は x のまま）
    o['cv'] = cv or [(f, dom, 'main')]
    return Node(k='fig', o=o)
def NL(marks, rows, both=None, cap=None, var='x'): return Node(k='nl', o=dict(marks=marks, rows=rows, both=both or [], cap=cap, var=var))   # var … 何の数直線か。 数直線 (左, 右, 左を含む, 右を含む)。None は端なし

def TAB(rows, head=1): return Node(k='tab', r=rows, head=head)     # 何列もの表（増減表・度数・確率分布など）。1行目が見出し。320px に入る列の数に（7列くらいまで）
# グラフのほかの図（くわしい書き方は math_fig2.py の各関数）。cap … 説明
def GEO(P, **o): return Node(k='geo', o=dict(P=P, **o))             # 図形。P 点・seg 線分・circ 円と弧・ang 角・poly 面・tick 同じ長さの印・dot 点・nm 点の名前・chk 図が条件に合うか
def VENN(sets, **o): return Node(k='venn', o=dict(sets=sets, **o))
def TREE(t, n, **o): return Node(k='tree', o=dict(t=t, n=n, **o))
def BOX(rows, ax, **o): return Node(k='box', o=dict(rows=rows, ax=ax, **o))
def HIST(bins, f, **o): return Node(k='hist', o=dict(bins=bins, f=f, **o))
def SCAT(d, x, y, **o): return Node(k='scat', o=dict(d=d, x=x, y=y, **o))

def ST(*figs): return Node(k='st', f=list(figs))                    # 手順ごとに変わる図。FIG・NL を順に（それぞれの cap がその手順の説明。軸の範囲はそろえる）。プリントには最後の1枚が出る
def MV(var, values, fn, i=0, cap=None, pr=None, lead=None):
    """指で動かす図。values … 動かす値（'1/2' のような文字か整数）・fn(値) → (FIG(…), 下に出す文)。
    全部の値の図を先に作って1枚ずつ確かめるので、途中の形も式と合う。プリントには出ないので、同じ事が分かる図か文を本文にも置く。
    pr=番号 を付けると、そのコマがプリントに出る。lead='…' は図の前に出す文（「〜を動かして見てみましょう」など。プリントには出ない。本文に書くと、紙で「図が無い」になる）"""
    return Node(k='mv', var=var, v=[str(v) for v in values], f=[fn(v) for v in values], i=i, cap=cap, pr=pr, lead=lead)

# ---- 答える所 ----
def T(tex, l=''): return Node(k='T', x=tex, l=l)                    # [[答え]] が入れる箱（整数か不等号）。'|' で折ってよい所
def C(l, opts, v, gate=0): return Node(k='C', l=l, o=opts, v=v, gate=gate)   # 言葉から選ぶ。gate=1 … これを選ぶまで、下の答えの欄を出さない（欄の形で、場合分けの数などがわかってしまう時に）
def N(l, n, v): return Node(k='N', l=l, n=n, v=v)                   # 問題文の ①〜 から選ぶ
