r"""理科の講座の、原稿の書き方。2026/12/22。決まりは ../RIKA_GUIDE.md
原稿（有料の中身）は、リポジトリの外の .py に書く：from rika_src import *（文は r'…' で書く）
数学と同じ形（Q・H・EQ・TB・OPT・M）＋ 理科だけの物。文の中の式は $…$、強調は **…**、単位は \un{m/s}、化学式は \ce{H2SO4}"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../math'))
from math_src import Node, H, EQ, TB, TAB, OPT, M, C, N
import math_src
from rika_fig import Fig
import math

def Q(t, lv, goal, s, a, h, see, sol, ans, miss, key, env=None, facts=None, w=()):
    r"""lv … 'やさしい'・'標準'・'入試の入口'　env … 文字の値 {'v_0': '2.0 m/s', 'a': '9.8/6 m/s^2'}（式の確かめ用）
    facts … 別のやり方で計算して正しいはずの Python の式（math・np と env の値が使える。例 'close(v, 2.0+sum([3.0*0.001]*4000), 1e-3)'）　w … ことばの意味 [(言葉, 意味)]"""
    return Node(t=t, lv=lv, goal=goal, s=s, a=a, h=h, see=see, sol=sol, ans=ans, miss=miss, key=key, w=list(w), env=env or {}, facts=facts or [])
def T(tex, l=''): return Node(k='T', x=tex, l=l)                    # [[14]]・[[2.0]]・[[-3]] が入れる箱（整数か小数）。単位は箱の外に書く：'v=[[14]]\un{m/s}'
def SVG(fig, cap=None): v = fig.svg(); return Node(k='svg', v=v, ng=fig.ng, cap=cap, fig=fig)      # 図。cap … 図の下の1行（何が分かる図か）
def even(F):
    a, b = min(x['fig'].draw()[1] for x in F), max(x['fig'].draw()[2] for x in F)
    for x in F: x['v'] = x.pop('fig').svg(a, b)
    return F
def ST(*figs, al=1): return Node(k='st', al=al, f=even(list(figs)))                    # コマ送り。SVG を順に（高さは自動でそろう。cap がその手順の説明）。プリントには全部のコマがならぶ（al=0 で最後の1枚だけ）
def MV(name, values, fn, i=0, pr=None, lead=None):
    r"""指で動かす図。name … 動かす物（TeX 'v_0'）・values … 値の一覧（文字。単位つきでよい r'2.0\un{m/s}'）・fn(値) → (Fig, 下に出す文)。5〜13 こま。プリントには出ない（同じ事が分かる図か文を本文にも置く。pr=番号 でそのコマだけ出せる）。lead … 図の前の文「〜を動かして見てみましょう」（プリントには出ない）"""
    F = [fn(v) for v in values]; return Node(k='mv', var=name, v=[str(v) for v in values], f=even([SVG(f) for f, _ in F]), m=[m for _, m in F], i=i, pr=pr, lead=lead)
def CE(s): return Node(k='ce', x=s)                                 # 真ん中に出す反応式 '2H2 + O2 -> 2H2O'（長ければ → の前で折る）
