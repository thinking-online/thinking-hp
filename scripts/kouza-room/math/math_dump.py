# dump.py 単元のフォルダ → q_only.txt（問題だけ）・full.txt（全文）
import json,re,sys
D=sys.argv[1]; U=json.load(open(D+'/0/unit.json')); C='①②③④⑤⑥'
c=lambda t: re.sub('[\u200b\x01\x02]','',t)
def bl(b):
    k=b['k']
    if k=='p': return c(b['t'])
    if k=='h': return '【'+c(b['t'])+'】'
    if k=='m': return '    '+' '.join('$'+x+'$' for x in b['x'])
    if k=='sys': return '    連立: '+' ; '.join('$'+x+'$' for x in b['l'])
    if k=='opt': return '\n'.join('  '+C[i]+' '+c(o) for i,o in enumerate(b['o']))
    if k=='tb': return '\n'.join('  '+c(a)+' … '+c(d) for a,d in b['r'])
    if k=='eq': return '\n'.join('    ↓ '+c(l['n']) if 'n' in l else '    '+l['a']+' '+l['r']+(' …'+l['g'] if l.get('g') else '') for l in b['l'])
    if k=='tab': return '\n'.join('  | '+' | '.join(c(x) for x in r) for r in b['r'])
    if k=='fig': return '  [図：'+svg(b['v'])+(' ／説明 '+c(b['c']) if b.get('c') else '')+']'
    if k=='st': return '\n'.join(f"  [手順の図 {i+1}コマ目：{svg(f['v'])} ／説明 {c(f.get('c',''))}]" for i,f in enumerate(b['f']))
    if k=='mv': return (c(b['l'])+'\n' if b.get('l') else '')+f"  [指で動かす図：{b['n']} を動かす]\n"+'\n'.join(f"    {b['n']}={v} → {c(t)} （図の中の文字 {svg(f)}）" for v,f,t in zip(b['v'],b['f'],b['m']))
def svg(v): return re.search('aria-label="([^"]*)"',v)[1]+' ／図の中の文字 '+' , '.join(re.findall('data-t="([^"]*)"',v))
def rows(q,a):
    o=[]
    for r in q['m']['r']:
        l=c(r['l'])
        if 'x' in r: o.append(f'  {l}: '+' '.join(re.sub(r'\[\[(\d+)\]\]',lambda m:'['+(q['b'][int(m[1])]['v'] if a else ('□' if 'n' in q['b'][int(m[1])] else '不等号'))+']',x) for x in r['x']))
        else: o.append(f'  {l}: '+' / '.join(c(x) for x in r['o'])+('  （先にここを選ぶ。選ぶまで下の欄は見えない）' if r.get('g') else '')+('  → '+c(r['o'][int(q['b'][r['i']]['v'])-1]) if a else ''))
    return '\n'.join(o)
q=[];f=[]
for i,u in enumerate(U,1):
    m=u['m']; h=f"\n===== 問{i} （{u['t']}・{u['lv']}）=====\n"+'\n'.join(map(bl,m['q']))
    q.append(h+'\n答える所（□は整数。分数は約分した形）:\n'+rows(u,0))
    f.append(h+'\n<ことばの意味> '+' ／ '.join(a+'：'+c(x) for a,x in m['w'])+'\n答える所と答え:\n'+rows(u,1)+'\n'+'\n'.join(f'<ヒント{j}> '+bl(x) for j,x in enumerate(m['h'],1))+'\n\n<まず何を見る？>\n'+'\n'.join(map(bl,m['see']))+'\n\n<解き方>\n'+'\n'.join(map(bl,m['sol']))+'\n\n<答え>\n'+'\n'.join(map(bl,m['ans']))+'\n\n<よくあるまちがい>\n'+'\n'.join('× '+c(a)+'\n   '+c(b) for a,b in m['miss'])+'\n\n<ここを覚える>\n'+'\n'.join('・'+c(k) for k in m['key']))
open(D+'/q_only.txt','w').write('\n'.join(q)); open(D+'/full.txt','w').write('\n'.join(f))
