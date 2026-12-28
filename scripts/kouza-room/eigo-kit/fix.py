# 直しを1か所ずつ当てる。使い方：fix.py src0.json src1.json naoshi1.json naoshi2.json …（当たらない物が0になるまで）
import sys,re,copy
from core import *
S=load(sys.argv[1]);by={it['id']:it for _,_,it in items(S)};log=[];ng=[]
SK={'id','k','kind','n','once','tp','bu','no'}
def walk(o,f,key=''):
    if isinstance(o,str): return f(o)
    if isinstance(o,list): return [walk(x,f) for x in o]
    if isinstance(o,dict): return {a:(x if a in SK or (a=='v' and isinstance(x,str) and len(x)==1) else walk(x,f)) for a,x in o.items()}
    return o
def E(id,why,old,new):
    m=re.match(r'(.*)#(\d+)$',id);I=m[1] if m else id
    if re.match(r'単元\d+$',I): U=S['units'][int(I[2:])];o=U;tgt={'t':U['t'],'kk':U.get('k','')}
    elif I not in by: ng.append((id,'ID が無い'));return
    else: o=by[I];tgt=o
    r=o['m']['q'][int(m[2])-1] if m else None
    if why=='札':
        k=old.strip('()');log.append([id,'札 '+k,r['w'][k][0],new]);r['w'][k][0]=new;return
    if why=='訳' and re.match(r'\d*$',str(old)):   # 訳が空の所に書く。old=何番目か（0から）
        if isinstance(o['m'].get('ja',''),str): o['m']['ja']=new
        else: o['m']['ja'][int(old or 0)]=new
        log.append([id,why,old,new]);return
    if why=='別解': r.setdefault('alt',[]).append(new);log.append([id,why,'',new]);return
    if why=='正解':
        if r['k'] in 'MUT' and r['v']==old.strip('()'): log.append([id,why,old,new]);r['v']=new.strip('()');return
    if why=='選択肢の理由':   # 記号ごと入れかえ・足す。old=記号 new=[札, 理由]（消す時は null）
        k=old.strip('()');log.append([id,why+' '+k,r['w'].get(k),new])
        if new is None: r['w'].pop(k,None)
        else: r['w'][k]=new
        return
    if why=='語群': r['g']=new if isinstance(new,list) else new.split(' / ');log.append([id,why,old,new]);return
    if r is not None and why!='題全体': tgt=r
    n=[0]
    def c(t): n[0]+=t.count(old);return t
    walk(tgt,c)
    if n[0]==0 and r is not None: tgt=o;walk(tgt,c)
    if n[0]!=1: ng.append((id,n[0],old));return
    x=walk(tgt,lambda t:t.replace(old,new))
    if tgt is o or tgt is r: tgt.clear();tgt.update(x)
    else: o.update({('k' if k=='kk' else k):v for k,v in x.items() if v})
    log.append([id,why,old,new])
for f in sys.argv[3:]:
    for a in load(f): E(*a)
json.dump(S,open(sys.argv[2],'w'),ensure_ascii=False,indent=1);json.dump(log,open(sys.argv[2].replace('src1','seigo') if 'src1' in sys.argv[2] else sys.argv[2]+'.log','w'),ensure_ascii=False,indent=1)
print('直した',len(log),'当たらない',len(ng));[print(' ',*x) for x in ng]
