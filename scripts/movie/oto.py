"""紹介動画の曲と効果音を作る（全部ここで計算して作るので、著作権の心配がない）。
   python3 scripts/movie/oto.py 出す所.wav      128 BPM・1小節 1.875秒。場面の始まりは gassyuku.html の AT と同じ"""
import sys, wave
import numpy as np
SR, BAR = 44100, 1.875; B = BAR/4; DUR = 32.6*BAR; N = int(SR*(DUR+.02)); rng = np.random.default_rng(7)
L, Rr = np.zeros(N), np.zeros(N); SC = np.ones(N)          # SC … キックのたびに、和音とベースを引っこませる
def add(x, t, g=1., pan=0.):
    i = int(round(t*SR)); 
    if i >= N or i < 0: return
    x = x[:N-i]; L[i:i+len(x)] += x*g*np.cos((pan+1)*np.pi/4)*1.414; Rr[i:i+len(x)] += x*g*np.sin((pan+1)*np.pi/4)*1.414
T = lambda d: np.arange(int(d*SR))/SR
hz = lambda m: 440*2**((m-69)/12)
def flt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1/SR); g = np.ones_like(f)
    if hi: g /= np.sqrt(1+(f/hi)**6)
    if lo: g *= (f/lo)**2/np.sqrt(1+(f/lo)**4)
    return np.fft.irfft(X*g, len(x))
def saw(f, d, n=7, det=.006):
    t = T(d); o = np.zeros_like(t)
    for k in range(n): p = (f*(1+det*(k-(n-1)/2)/n*2)*t+rng.random())%1; o += 2*p-1
    return o/n
def env(d, a=.005, r=.08):
    t = T(d); return np.minimum(1, t/a)*np.minimum(1, np.maximum(0, d-t)/r)
def kick():
    t = T(.34); ph = 2*np.pi*np.cumsum(46+150*np.exp(-t*38))/SR; return np.tanh(1.7*np.sin(ph)*np.exp(-t*9))+.25*flt(rng.normal(size=len(t)), 2500)*np.exp(-t*220)
def clap():
    t = T(.28); x = flt(rng.normal(size=len(t)), 900, 7500); e = np.exp(-t*20)
    for d in (.011, .022): e += (t > d)*np.exp(-(t-d)*60)*.6
    return x*e*.8
def hat(o=0): t = T(.22 if o else .05); return flt(rng.normal(size=len(t)), 7500)*np.exp(-t*(16 if o else 90))
def boom():
    t = T(1.7); ph = 2*np.pi*np.cumsum(34+70*np.exp(-t*9))/SR; return np.tanh(2*np.sin(ph))*np.exp(-t*2.6)+.35*flt(rng.normal(size=len(t)), 200, 5000)*np.exp(-t*7)
def crash(): t = T(2.2); return flt(rng.normal(size=len(t)), 4200, 15000)*np.exp(-t*2.4)
def whoosh(d=.45): t = T(d); x = flt(rng.normal(size=len(t)), 500, 6000); return x*np.sin(np.pi*(t/d))**3
def riser(d):
    t = T(d); u = t/d; x = flt(rng.normal(size=len(t)), 1500, 12000)*u**2.2*.5; ph = 2*np.pi*np.cumsum(180*2**(u*2.6))/SR; return x+.22*np.sin(ph)*u**2
def bell(m, d=.7): t = T(d); f = hz(m); return (np.sin(2*np.pi*f*t)+.45*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*9)+.25*np.sin(2*np.pi*f*2*t))*np.exp(-t*6.5)*np.minimum(1, t/.002)
def pluck(m, d=.3, c=4200): x = saw(hz(m), d, 5, .009); t = T(d); return flt(x, 180, c)*np.exp(-t*9)*np.minimum(1, t/.003)
def lead(m, d): x = saw(hz(m), d, 7, .012)+.5*saw(hz(m+12), d, 5, .012); return flt(x, 260, 7500)*env(d, .008, .06)
def coin(): return np.concatenate([bell(88, .07), bell(95, .32)])

CH = [[45, 57, 60, 64, 69], [41, 57, 60, 65, 69], [48, 55, 60, 64, 72], [43, 55, 59, 62, 71]]     # Am F C G
def pads(b0, b1, c, g, stab=True):
    global SC
    for b in range(b0, b1):
        ch = CH[(b-2)%4]
        if stab:
            for s in (0, .75, 1.5, 2.5, 3.25):
                for i, m in enumerate(ch[1:]): add(flt(saw(hz(m+12), .3, 7, .012), 220, c)*env(.3, .004, .12)*np.exp(-T(.3)*4), b*BAR+s*B, g, (-.5, .5, -.25, .25)[i])
        for i, m in enumerate(ch[1:]): add(flt(saw(hz(m), BAR, 7, .014), 160, c*.6)*env(BAR, .02, .1), b*BAR, g*.42, (-.7, .7, -.35, .35)[i])
def bass(b0, b1, g=.3):
    for b in range(b0, b1):
        r = CH[(b-2)%4][0]-12
        for s in range(8):
            t = T(B/2*.92); m = r+(12 if s in (3, 6) else 0); x = np.tanh(1.8*(np.sin(2*np.pi*hz(m)*t)+.35*flt(saw(hz(m), B/2*.92, 3), None, 700)))
            add(x*env(B/2*.92, .004, .03), b*BAR+s*B/2, g)
def duck(t): i = int(t*SR); d = int(.24*SR); e = np.linspace(0, 1, d)**1.6; j = min(N, i+d); SC[i:j] = np.minimum(SC[i:j], .22+.78*e[:j-i])
drums = []
def beatbar(b, k=(0, 1, 2, 3), c=(1, 3), h=True):
    for x in k: drums.append((kick(), b*BAR+x*B, .92, 0)); duck(b*BAR+x*B)
    for x in c: drums.append((clap(), b*BAR+x*B, .55, 0))
    if h:
        for x in range(4): drums.append((hat(1), b*BAR+(x+.5)*B, .2, .2))
        for x in range(16): drums.append((hat(), b*BAR+x*B/4, .1+.06*(x % 4 == 2), -.25))
def tune(b, ns, g=.17):    # ns … (拍, 音, 長さ)
    for s, m, d in ns: add(lead(m, d*B*.95), b*BAR+s*B, g); add(lead(m, d*B*.95)*.5, b*BAR+s*B+B*.75, g*.45, .6)

# --- 和音とベース（引っこむ組） ---
pads(4, 6, 5200, .085); bass(4, 6); pads(6, 9, 2400, .068); bass(6, 9, .25); pads(9, 11, 3000, .072); bass(9, 11, .28); pads(11, 13, 3600, .076); bass(11, 13); pads(13, 15, 4000, .078); bass(13, 15, .3)
pads(15, 17, 4400, .082); bass(15, 17, .32); pads(17, 19, 7000, .098); bass(17, 19, .32); pads(19, 21, 4800, .085); bass(19, 21, .32); pads(21, 23, 5200, .085); bass(21, 23); pads(23, 26, 6400, .092); bass(23, 26, .32); pads(28, 32, 6800, .095); bass(28, 32, .32)
A = [(0, 76, 1), (1, 74, .5), (1.5, 72, 1), (2.5, 74, .5), (3, 76, 1)]; A2 = [(0, 77, 1), (1, 76, .5), (1.5, 72, 1), (2.5, 69, 1.5)]; A3 = [(0, 79, 1), (1, 77, .5), (1.5, 76, 1), (2.5, 79, 1.5)]
tune(4, A); tune(5, A2); tune(17, [(1, 84, .5), (1.5, 83, .5), (2, 81, .5), (2.5, 83, .5), (3, 86, 1)], .18); tune(18, A3, .18); tune(29, A, .18); tune(30, A2, .18); tune(31, A3, .19)
for b in (6, 7, 8, 9, 10, 11, 12, 13, 14, 19, 20, 21, 22, 23, 24, 25):
    ch = CH[(b-2)%4]
    for x in range(16): add(pluck(ch[1+[0, 1, 2, 3, 2, 1, 3, 2][x % 8]]+12, c=2600 if b < 9 else 4200), b*BAR+x*B/4, .07 if b < 9 else .085, .5*np.sin(x*1.3))
L *= SC; Rr *= SC
# --- 出だし（しずか） ---
for i, m in enumerate([69, 64, 60, 64, 65, 60, 57, 60]): add(bell(m, 1.1), i*B, .15, -.3+.6*(i % 2))
for i in range(6): add(hat(), i*B, .12, .3); add(hat(), i*B+B/2, .06, -.3)
add(flt(saw(hz(33), 3.6, 5), 30, 260)*env(3.6, .8, .2), 0, .16); add(riser(1.4), 2*BAR-1.42, .35)
# --- 75時間：1拍目に式 → 数が回る → どん ---
add(boom(), 2*BAR, .5); add(crash(), 2*BAR, .2)
for i in range(16): add(bell(76+i, .2), 2*BAR+2*B+i*B/8, .06+.004*i, .4*np.sin(i))
add(boom(), 3*BAR, .8); add(crash(), 3*BAR, .3); add(flt(saw(hz(33), 1.8, 7), 30, 900)*env(1.8, .004, .3)*np.exp(-T(1.8)*1.2), 3*BAR, .3); add(riser(1.6), 4*BAR-1.62, .5)
for i in range(8): add(clap(), 4*BAR-2*B+i*B/4, .1+.045*i)
# --- 太鼓 ---
def fill(b):
    for i in range(8): drums.append((clap(), b*BAR-B+i*B/8, .13+.05*i, 0))
for b in (4, 5): beatbar(b)
for b in (6, 7, 8): beatbar(b, (0, 2), (1, 3), b > 6)
for b in (9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25): beatbar(b)
beatbar(19, (2, 3), (3,)); fill(9); fill(15); fill(17); fill(21)
beatbar(28, (0, 1), (1,)); fill(29)
for b in (29, 30, 31): beatbar(b)
for d in drums: add(*d)
# --- 効果音（絵に合わせる） ---
add(boom(), 4*BAR, .55); add(crash(), 4*BAR, .3); add(boom(), 4*BAR+B, .4)
for b in (6, 9, 11, 13, 15, 19, 21, 23): add(whoosh(), b*BAR-.22, .45, .3 if b % 2 else -.3)
add(flt(kick(), None, 1500)*.6, 7*BAR, .4); add(bell(88, .5), 7*BAR, .2)     # 自習室に入る
for i in range(6): add(bell(72+[0, 4, 7, 12, 16, 19][i], .4), 7*BAR+.1+i*.08, .1, .2+i*.1)
for i in range(14): add(bell(79+i % 5*2, .16), 7*BAR+.35+i*.15, .035, .3*np.sin(i))
add(whoosh(.5), 9*BAR+.7, .22, .5)
for i in range(18): add(bell(76+i, .16), 11*BAR+.5+i*.14, .045, .4*np.sin(i))
add(bell(93, .9), 11*BAR+.4+BAR*1.6, .16); add(bell(86, .7), 14*BAR, .2); add(bell(91, .7), 14*BAR+.08, .16)
for i in range(24): add(bell(69+i, .18), 23*BAR+2*B+i*BAR*1.75/24, .035+.0022*i, .5*np.sin(i))
add(riser(BAR*1.6), 23*BAR+2*B+.15, .22); add(boom(), 24.75*BAR+2*B, .6); add(crash(), 24.75*BAR+2*B, .26); [add(bell(x, 1.3), 24.75*BAR+2*B+k*.04, .13, -.4+.27*k) for k, x in enumerate((81, 84, 88, 93))]
D = B*4/3
for i in range(6): add(whoosh(.34), 15*BAR+i*D+D*.08, .5, .5-.2*i); add(bell(76+2*i, .5), 15*BAR+i*D+D*.42, .2); add(flt(kick(), None, 900), 15*BAR+i*D+D*.42, .3)
add(riser(BAR*.9), 17*BAR-BAR*.9, .3); add(boom(), 17*BAR+.5, .6); add(crash(), 17*BAR+.5, .3)
for i, m in enumerate((81, 84, 88, 93)): add(bell(m, 1.4), 17*BAR+.5+i*.05, .15, -.4+.27*i)
add(boom(), 19*BAR+2*B, .7); add(crash(), 19*BAR+2*B, .25)
for f in (1870, 2930, 4210): t = T(.5); add(np.sin(2*np.pi*f*t)*np.exp(-t*13), 19*BAR+2*B, .07)     # 鉛筆がカチン
for i in range(8): add(coin(), 21*BAR+1.5*B+i*B/2, .07, .6*np.sin(i*2.1))        # メダル
add(bell(93, 1.2), 21*BAR+5*B, .2)
# --- 1/7 の朝：いちど静かに ---
for i, m in enumerate([69, 64, 60, 64, 65, 60, 57, 60]): add(bell(m, 1.2), 26*BAR+i*B, .16, -.3+.6*(i % 2))
add(flt(saw(hz(33), 3.7, 5), 30, 300)*env(3.7, .5, .1), 26*BAR, .2); add(riser(BAR*1.2), 28*BAR-BAR*1.2-.08, .5)
for i in range(8): add(clap(), 28*BAR-2*B-.06+i*B/4, .1+.04*i)
# --- 0円 → 申込 ---
add(boom(), 28*BAR, .5); add(boom(), 28*BAR+B, .95); add(crash(), 28*BAR+B, .36)
for i, m in enumerate((69, 76, 81, 88)): add(bell(m, 1.6), 28*BAR+B+i*.04, .14, -.4+.27*i)
add(whoosh(), 29.5*BAR-.2, .4); add(boom(), 29.5*BAR, .4)
for i in (1, 2, 3): add(bell((81, 84, 88)[i-1], .8), 29.5*BAR+i*B, .16)
for i, m in enumerate((45, 57, 64, 69, 72, 76, 81)): add(flt(saw(hz(m), 1.12, 7, .012), 60, 6000)*np.exp(-T(1.12)*2.6), 32*BAR, .12, -.6+.2*i)
add(boom(), 32*BAR, .8); add(crash(), 32*BAR, .3)
# 仕上げ：低い音の掃除 → 広がり → 音の大きさをそろえる → われないように
X = np.stack([L, Rr]); X = np.stack([flt(x, 28) for x in X])
r = np.zeros_like(X)
for k, (d, g) in enumerate(((.031, .16), (.047, .13), (.071, .1), (.113, .07))): i = int(d*SR); r[k % 2, i:] += flt(X[(k+1) % 2], 400, 6000)[:-i]*g
X += r; w = int(.05*SR); e = np.sqrt(np.convolve((X**2).mean(0), np.ones(w)/w, 'same'))+1e-6; th = np.percentile(e, 60); X *= np.where(e > th, (e/th)**-.25, 1); X = np.tanh(X*.95/np.percentile(np.abs(X), 99.6)*.82); X /= np.abs(X).max()/.93
n = int(.18*SR); X[:, -n:] *= np.linspace(1, 0, n)
with wave.open(sys.argv[1], 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((X.T*32767).astype('<i2').tobytes())
print('%.2f秒' % (X.shape[1]/SR), 'いちばん大きい音 %.2f' % np.abs(X).max())
