import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
sr=44100;D=68;N=sr*D;rng=np.random.default_rng(3);L=np.zeros(N+sr*4);Rr=np.zeros(N+sr*4)
def put(x,t,g=1,p=0):
    i=int(t*sr);L[i:i+len(x)]+=x*g*np.sqrt((1-p)/2)*1.4;Rr[i:i+len(x)]+=x*g*np.sqrt((1+p)/2)*1.4
f=lambda m:440*2**((m-69)/12);T=lambda d:np.arange(int(d*sr))/sr
lp=lambda x,c,o=2:sosfilt(butter(o,c,'low',fs=sr,output='sos'),x);hp=lambda x,c:sosfilt(butter(2,c,'high',fs=sr,output='sos'),x);bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=sr,output='sos'),x)
def pad(m,d,c):
    t=T(d);x=sum(((t*f(m)*k+rng.random())%1*2-1) for k in(1,1.004,.996,2.003))/4;e=np.minimum(1,t/.25)*np.minimum(1,(d-t)/.3);return lp(x,c)*e
def pluck(m,d=.5):
    t=T(d);x=np.sin(2*np.pi*f(m)*t)+.5*np.sin(4*np.pi*f(m)*t)*np.exp(-t*9)+.22*np.sin(6*np.pi*f(m)*t)*np.exp(-t*16);return x*np.exp(-t*6.5)*np.minimum(1,t/.004)
def bass(m,d):
    t=T(d);return (np.sin(2*np.pi*f(m)*t)+.35*np.sin(4*np.pi*f(m)*t))*np.exp(-t*2.2)*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.02)
def kick():
    t=T(.38);return np.sin(2*np.pi*(46*t+ (110/28)*(1-np.exp(-28*t))))*np.exp(-t*9)
def clap():
    t=T(.25);return bp(rng.normal(size=len(t)),900,4200)*(np.exp(-t*24)+.6*np.exp(-np.abs(t-.012)*260))
def hat(o=0):
    t=T(.2 if o else .06);return hp(rng.normal(size=len(t)),7500)*np.exp(-t*(20 if o else 75))
def whoosh(d=.7):
    t=T(d);n=rng.normal(size=len(t));return (lp(n,900)*(1-t/d)+hp(lp(n,6000),1500)*(t/d))*np.sin(np.pi*t/d)**2
def hit():
    t=T(3);return np.sin(2*np.pi*(38*t+5*(1-np.exp(-9*t))))*np.exp(-t*1.9)+.22*lp(rng.normal(size=len(t)),2600)*np.exp(-t*4)
def click():
    t=T(.07);return np.sin(2*np.pi*1500*t)*np.exp(-t*90)
CH={'Am':(57,60,64),'F':(53,57,60),'C':(55,60,64),'G':(55,59,62)};RT={'Am':45,'F':41,'C':48,'G':43}
seq=['Am','Am','F','Am','F','C','G']+['F','G','Am','C']*50
prog={}
for b in range(34):
    if b<3:c='Am'
    elif b<7:c=['F','C','G','G'][b-3]
    elif b<30:c=['F','C','G','Am'][(b-7)%4]
    else:c=['F','G','C','C'][b-30]
    prog[b]=c
for b,c in prog.items():
    t=b*2;lift=0 if b<7 else 1 if b<24 else 2;d=2.05 if b<33 else 2.0
    for j,m in enumerate(CH[c]): put(pad(m,d,[650,1500,2300][lift] if b<30 else 2000),t,[.075,.075,.09][lift],[-.5,0,.5][j])
    if b>=30: put(pad(CH[c][0]+12,d,2400),t,.05)
    if b>=3:
        for k in range(4 if b<7 else 8):
            q=.5 if b<7 else .25
            put(bass(RT[c]-(12 if RT[c]>45 else 0),q*.95),t+k*q,.24 if b<7 else .2) if b<30 or k%4==0 else None
    if b>=7:   # 分散和音
        n=[*CH[c],CH[c][0]+12];pt=[0,2,1,3,2,1,3,2]
        for k in range(8): put(pluck(n[pt[k]]+12+(0 if b<24 else 0)),t+k*.25,.085 if b<30 else .07,(-1)**k*.45)
        if b>=24: put(pluck([72,76,79,76][b%4],1.2),t,.07)
    if 7<=b<30:
        for k in range(4):
            put(kick(),t+k*.5,.5); put(hat(1),t+k*.5+.25,.05,.3)
            if k%2: put(clap(),t+k*.5,.17)
        for k in range(16): put(hat(),t+k*.125,.022,-.3)
if 1:
    for k in range(12): put(click(),k*.5,.05,(-1)**k*.6)       # 時計
for i in range(4): put(kick(),2+i*.5,.3);put(pluck([69,72,71,76][i]),2+i*.5,.12,[-.6,.6,-.4,.4][i])
put(hit(),4,.4)
for i in range(3): put(pluck(76+i*2),7+i*.75,.1);put(whoosh(.4),6.85+i*.75,.05,.5)
put(hit(),10,.45)
for a in(14,22,29,37,43,48,54): put(whoosh(.9),a-.6,.09)
put(hit(),14,.5);put(hit(),54,.4)
t=T(2);n=rng.normal(size=len(t));put(hp(n,1200)*(t/2)**2.5,58,.13);put(hit(),60,.6);put(pluck(84,2),60,.09)   # 夜明けへ
put(whoosh(.9),64.05,.06)
for a in(30.6,31.8,40,44.9): put(click(),a,.22)
for a,m in((64.95,91),(64.95,96),(61,79),(61.5,83),(62,84),(62.6,88)): put(pluck(m,1.6),a,.07,.2)
def rev(x):
    y=x.copy()
    for d,g in((.031,.22),(.047,.2),(.073,.17),(.113,.13),(.171,.1),(.257,.07)): k=int(d*sr);y[k:]+=lp(x,4200)[:-k]*g
    return y
S=np.stack([rev(L),rev(Rr)],1)[:N];S=np.tanh(S*1.25);e=np.ones(N);k=int(2.6*sr);e[-k:]=np.linspace(1,0,k)**1.4;S*=e[:,None];S*=.84/np.abs(S).max()
wavfile.write('m.wav',sr,(S*32767).astype(np.int16));print(np.sqrt((S**2).mean()),[round(float(np.sqrt((S[a*sr:(a+4)*sr]**2).mean())),3) for a in range(0,68,6)])
