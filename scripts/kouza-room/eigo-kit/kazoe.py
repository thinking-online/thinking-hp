# 徹底解説の解答一覧から、設問ごとの「型」を数える：kazoe.py 学部
import re,sys,collections
d=sys.argv[1]
for y in range(2022,2027):
    L=open(f'kais/{d}/{y}.txt').read().split('\n');n=[i for i,l in enumerate(L) if re.match(r'^ *解答一覧',l)][-1];R=[]
    for l in L[n:]:
        m=re.match(r'^ *大問(I{1,3}V?|IV|V)  +(\S+(?: ?\S+)?)  +(.*)',l)
        if m: R.append((m[1],m[2],re.sub('  +',' ',m[3])[:44]))
    S=collections.OrderedDict()
    for a,b,c in R: S.setdefault((a,b),[]).append(c)
    print('##',y,len(S))
    for k,v in S.items(): print(k[0],k[1],'|',' | '.join(v[-1:]))
