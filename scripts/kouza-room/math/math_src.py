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
def FIG(f=None, cv=None, dom=None, **o):                            # グラフ。f … 式（x の Python の式）・dom … 定義域（外は点線）
    o['cv'] = cv or [(f, dom, 'main')]
    return Node(k='fig', o=o)
def NL(marks, rows, both=None, cap=None, var='x'): return Node(k='nl', o=dict(marks=marks, rows=rows, both=both or [], cap=cap, var=var))   # var … 何の数直線か。 数直線 (左, 右, 左を含む, 右を含む)。None は端なし

# ---- 答える所 ----
def T(tex, l=''): return Node(k='T', x=tex, l=l)                    # [[答え]] が入れる箱（整数か不等号）。'|' で折ってよい所
def C(l, opts, v): return Node(k='C', l=l, o=opts, v=v)             # 言葉から選ぶ
def N(l, n, v): return Node(k='N', l=l, n=n, v=v)                   # 問題文の ①〜 から選ぶ
