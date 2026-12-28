# 校正の直しを当てる。使い方：python3 -I fix.py 部屋の所 → src0.json + k/naoshi*.json → src1.json・seigo.json、k/ans*.json と正解の突き合わせ
import json,re,sys,glob
D=sys.argv[1];U=json.load(open(D+'/src0.json'));by={i['id']:i for u in U for i in u['items']};log=[];ng=[]
SK={'id','k','kind','dr','n','at','once','lack','wc','lv','eigo','go','min'}
def walk(o,f):
    if isinstance(o,str): return f(o)
    if isinstance(o,list): return [walk(x,f) for x in o]
    if isinstance(o,dict): return {k:(x if k in SK or (k=='v' and isinstance(x,str) and len(x)==1) else walk(x,f)) for k,x in o.items()}
    return o
def E(id,why,old,new):
    m=re.match(r'(.*)#(\d+)$',str(id));it=by.get(m[1] if m else id)
    if not it:
        if re.match(r'単元\d+$',str(id)):
            u=U[int(id[2:])]
            for k in('t','k'):
                if u.get(k,'').count(old)==1: u[k]=u[k].replace(old,new);log.append([id,why,old,new]);return
        ng.append((id,'ID',old));return
    o=it['m']['q'][int(m[2])-1] if m else it
    one=[o] if m else it['m'].get('q',[])
    if why=='札':
        k=old.strip('()')
        if one and k in one[0].get('w',{}): log.append([id,'札'+k,one[0]['w'][k][0],new]);one[0]['w'][k][0]=new
        else: ng.append((id,'札',old))
        return
    if why=='正解':   # 本の正解の記号がまちがいの時だけ
        q=one[0]
        if q['k']=='G': q['b'][0][1]=new
        else: q['v']=new
        log.append([id,why,old,new]);return
    if why=='理由を足す':   # w に無い誤答の理由： old=記号、new=[札,理由]
        one[0].setdefault('w',{})[old.strip('()')]=new;log.append([id,why,old,new]);return
    if why=='まとまり':   # 読む章：[ID,'まとまり',何番目,新しい形]
        log.append([id,why,o['m']['y'][int(old)],new]);o['m']['y'][int(old)]=new;return
    if why=='欄':   # 単語カードの欄をまるごと：old=欄（m・y・e・j・x・w）
        v=o['m']['v'];t=v if old in('x','w') else v['s'][0];log.append([id,why,t.get(old,''),new]);t[old]=new;return
    if why=='別解':   # 整序・打つ問題の、ほかの正解
        one[0].setdefault('alt',[]).append(new);log.append([id,why,'',new]);return
    if why.startswith('選択肢') and re.match(r"^\([A-Za-z0-9]{1,2}\)$",old):
        T=[q for q in one if old[1:-1] in q.get('o',{})];T=T[:1] if T and T[0].get('once') else T
        if len(T)!=1: ng.append((id,'選択肢',old));return
        log.append([id,why,T[0]['o'][old[1:-1]],new]);T[0]['o'][old[1:-1]]=new;return
    if why=='語群':
        T=[q for q in one if q.get('g') and ' / '.join(q['g'])==old]
        if len(T)==1: T[0]['g']=new.split(' / ');log.append([id,why,old,new])
        else: ng.append((id,'語群',old))
        return
    n=[0]
    def c(t): n[0]+=t.count(old);return t
    walk(o,c)
    if n[0]!=1: ng.append((id,n[0],old));return
    r=walk(o,lambda t:t.replace(old,new));o.clear();o.update(r);log.append([id,why,old,new])
for f in sorted(glob.glob(D+'/k/naoshi*.json')):
    for a in json.load(open(f)):
        try: E(*a)
        except Exception as e: ng.append((f,a[:2],repr(e)))
for it in by.values():
    if 'v' in it['m']: it['t']=it['m']['v']['w']   # 単語カードの題は、見出し語にそろえる
for f in glob.glob(D+'/k/ja*.json'):   # 本に訳が無い問題の訳
    for i,t in json.load(open(f)).items():
        if i not in by: ng.append((i,'訳のID'));continue
        m=by[i]['m']
        if isinstance(m['ja'],list) and not isinstance(t,list): t=[t]
        if isinstance(t,list) and len(t)!=len(m['p']): ng.append((i,'訳の数'));continue
        m['ja']=t
json.dump(U,open(D+'/src1.json','w'),ensure_ascii=False,indent=1);json.dump(log,open(D+'/seigo.json','w'),ensure_ascii=False,indent=1)
print('直した',len(log),'当たらない',len(ng));[print(' ',x) for x in ng]
K={}
for i,it in by.items():
    q=it['m'].get('q',[])
    for z,r in enumerate(q):
        if r['k'] in 'GUMTSC': K[i if len(q)==1 else '%s#%d'%(i,z+1)]=r['b'][0][1] if r['k']=='G' else r['v']
W={};memo={}
for f in glob.glob(D+'/k/ans*.json'):
    a=json.load(open(f));memo.update(a.pop('_memo',{}));W.update(a)
g=lambda x:re.sub(r'[ .,?!]+',' ',str(x).replace('’',"'")).strip().lower()
miss=[k for k in K if k not in W and k+'#1' not in W];df=[(k,K[k],W[k]) for k in K if k in W and g(W[k])!=g(K[k])]
print('突き合わせ',len(K),'まだ解いていない',len(miss),miss[:8],'ちがう',len(df),df,'メモ',len(memo))
