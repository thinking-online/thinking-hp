"""
古文法・漢文の、原稿の書き方。2026/12/22。書き方の決まりは ../KOTEN_GUIDE.md
原稿（有料の中身）は、このリポジトリの外の Python のファイルに書く：
    from koten_src import *
    UNIT = dict(t='単元の名前', part='古文法', intro=…, items=[Q(…), …])
文の中：{…} が古文・漢文の字（明朝）、漢字《よみ》で読みがな、**…** が強調。
"""
def Q(t, lv, goal, s, a, h, see, sol, ans, miss, key, w=(), src=(), memo=''):
    """src … 使った原文の番号（出典の一覧）　memo … 先生に見てほしい所（画面には出ない）"""
    return dict(t=t, lv=lv, goal=goal, s=s, a=a, h=h, see=see, sol=sol, ans=ans, miss=miss, key=key, w=list(w), src=list(src), memo=memo)
def INTRO(say, blocks): return dict(say=say, b=blocks)
# ---- 文の間に置く物 ----
def H(t): return dict(k='h', t=t)
def OPT(o): return dict(k='opt', o=o)
def TB(rows): return dict(k='tb', r=rows)
def KO(t, ref): return dict(k='ko', t=t, ref=ref)          # 古文の1文（縦書き）。漢字《よみ》・【傍線】・【ア:傍線】・| で列を変える
def KN(t, kaki, ref, n=0): return dict(k='kan', t=t, kaki=kaki, ref=ref, n=n)   # 漢文（koten_gram.kan の書き方）。kaki … 書き下し文（返り点から計算した物と照らす）。n=1 … 読む順の数字と「光らせる」
def YAKU(*rows): return dict(k='yaku', r=rows)              # [(見出し, 文)]（訳・書き下し文など）
def BK(of, rows): return dict(k='bk', of=of, r=rows)        # 文の分解 [(語, 文法, 訳, 見せたい所なら1)]。of … もとの文（つなげると同じになるか照らす）。文法は koten_gram.parse の書き方
def CJ(words, hi=(), blank=None, cap=None): return dict(k='cj', w=words, hi=hi, blank=blank or {}, cap=cap)   # 活用表。words … [(見出し, '助動:つ' か 'カ変:来')]、hi … [(列, '未')]、blank … {(列, '未'): 'ア'}
def CON(rows, cap=None): return dict(k='con', g=rows, cap=cap)   # つながり [(形の名前, 例, [助動詞…], 強調)]
def FL(*steps): return dict(k='fl', s=steps)                # 見分ける順番 [(問い, 答え, 強調)]
def TL(*rows): return dict(k='tl', r=rows)                  # 時間の線 [(名前, 'dot'|'bar'|'go', 説明)]
def KY(*rows, cap=None): return dict(k='ky', r=rows, cap=cap)   # 敬語の向き [(敬語, 尊敬・謙譲・丁寧, だれから, だれへ, なぜ)]
# ---- 答える所 ----
def C(l, opts, v, f=0): return dict(k='C', l=l, o=opts, v=v, f=f)   # 選ぶ。f=1 … 選ぶ物が古文・漢文の字
def O(l, kn): return dict(k='O', l=l, kn=kn)                        # 漢文の字を、読む順に押す
