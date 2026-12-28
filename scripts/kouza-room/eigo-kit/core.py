import json,re
JP=re.compile('[ぁ-んァ-ヶ一-龥]')
def load(p): return json.load(open(p,encoding='utf-8'))
def items(S):
    for u,U in enumerate(S['units']):
        for i,it in enumerate(U['L']): yield u,i,it
def wn(t): return re.sub(r'\s+',' ',re.sub(r'[.,;:!?"“”()、。]',' ',re.sub('[’‘`´′]',"'",t))).strip().lower()
