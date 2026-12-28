# 例文の中の、見出し語に当たる語を探す（太字にする所）。pack.py が読む
import re
NOHI=[]
IR={'foot':'feet','spin':'spun','sell':'sold','lay':'laid','shrink':'shrank shrunk','take':'took taken','draw':'drew drawn','come':'came','get':'got','run':'ran','fall':'fell fallen','bring':'brought','give':'gave given','lead':'led','stand':'stood','hold':'held','break':'broke broken','catch':'caught','wear':'wore worn','wind':'wound','think':'thought','go':'went gone','stick':'stuck','make':'made','have':'had has','find':'found','tell':'told','keep':'kept','pay':'paid','put':'put','set':'set','cut':'cut','leave':'left','lose':'lost','see':'saw seen','bear':'bore borne','strike':'struck','rise':'rose risen','send':'sent','meet':'met','speak':'spoke spoken','bid':'bid','build':'built','buy':'bought','feel':'felt','say':'said','seek':'sought','teach':'taught','shoot':'shot','withdraw':'withdrew withdrawn','undergo':'underwent undergone','undertake':'undertook undertaken','overcome':'overcame','arise':'arose arisen','foresee':'foresaw','drive':'drove driven','know':'knew known','grow':'grew grown','throw':'threw thrown','be':'is are was were been being','bind':'bound','bend':'bent','hang':'hung','hide':'hid hidden','swell':'swollen','spring':'sprang sprung','steal':'stole','spread':'spread','deal':'dealt','cling':'clung','freeze':'froze frozen','choose':'chose chosen','fly':'flew','write':'wrote written','one':"","win":'won','learn':'learned','spend':'spent','sweep':'swept','shed':'shed','weave':'wove woven','outweigh':'','forgo':'forwent'}
PH={'a','b','do','doing','adj','sb','sth','s','v','o','c','to','the','that','one’s','one','someone','someone’s','n','it','is'}
def forms(w):
    w=w.lower();s={w}
    for x in IR.get(w,'').split(): s.add(x)
    s|={w+'s',w+'es',w+'ed',w+'d',w+'ing',w+'ly',w+w[-1]+'ed',w+w[-1]+'ing',w+'er',w+'’s'}
    if w.endswith('e'): s|={w[:-1]+'ing'}
    if w.endswith('y'): s|={w[:-1]+'ies',w[:-1]+'ied'}
    if w.endswith('ie'): s|={w[:-2]+'ying'}
    if w.endswith('is'): s|={w[:-2]+'es'}
    if w.endswith('on') or w.endswith('um'): s|={w[:-2]+'a'}
    return s
def hi(w,E):
    """例文の中の、見出し語に当たる語"""
    tk=[t for t in re.findall(r"[A-Za-z’\-]+",re.sub('[（(].*?[)）]','',w))];o=[]
    m=re.search(r'(?<![A-Za-z])'+re.escape(w.rstrip('.?!'))+r'(?![A-Za-z])',E,re.I)
    if m: return [m[0]]
    real=[t for t in tk if t.lower() not in PH] or tk;et=re.findall(r"[A-Za-z’\-]+",E)
    for t in real:
        f=forms(t);h=[x for x in et if x.lower() in f]
        if h: o.append(h[0])
    return list(dict.fromkeys(o))
