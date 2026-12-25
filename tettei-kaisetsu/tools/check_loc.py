"""根拠・手順で触れた段落（発話）が、全訳の設問欄に入っているか、表示の字数が長すぎないかを、parts から機械で調べる（QA_BRIEF の「マップ・全訳の設問欄」の下調べ）。

使い方: python3 tools/check_loc.py <年度フォルダ> 1 2 3 4   （<年度フォルダ>/content/parts/part1.py〜）
何も出なければ抜けなし。「次の段落」「第4・5段落」のような書き方は見つけられないので、QA でも読む。
"""
import re,runpy,sys
D=sys.argv[1]
for n in sys.argv[2:]:
    P=runpy.run_path(f'{D}/content/parts/part{n}.py')['PART']
    T={}
    for t in P['translation']:
        l=[]
        for x in t['qs'].split('・'):
            m=re.match(r'設問(\d+)\((\d)\)〜\((\d)\)',x)
            l+= [f'設問{m[1]}({i})' for i in range(int(m[2]),int(m[3])+1)] if m else [x]
        m=re.match(r'(?:発話)?(\d+)',str(t['para'])); T[m[1] if m else str(t['para'])]=l
    pat=r'発話(\d+)' if '前書き' in T else r'第(\d+)段落'
    for q in P['questions']:
        if '設問' in str(P['translation'][0]['para']): break
        for src,txt in [('ev',' '.join(e['loc'] for e in q['evidence'])),('step',' '.join(q['steps']))]:
            for x in set(re.findall(pat,txt)):
                if '設問'+q['id'] not in T.get(x,[]): print(n,q['id'],x,src)
    for q in P['questions']:
        if len(q['answer_display'])>19 or len(q['type'])>17: print(n,q['id'],len(q['answer_display']),q['answer_display'],q['type'])
    for m in P['map']:
        if len(m[1])>5 and n!='1': print('role',m[1])
    for t in P['translation']:
        g=re.sub(r'\*\*','',t['gist'])
        if len(g)>50: print(n,'つまり',t['para'],len(g))
    i=re.sub(r'\*\*','',P['identity']); 
    if len(i)>95: print(n,'正体',len(i))
