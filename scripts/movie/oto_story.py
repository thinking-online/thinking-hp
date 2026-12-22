"""ストーリー動画（story.html）の曲と効果音。楽器は oto.py と同じ物を使う。
   python3 scripts/movie/oto_story.py 出す所.wav      128 BPM・1小節 1.875秒・22小節"""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'oto.py'), encoding='utf-8').read()
exec(src[:src.index('# --- 和音とベース（引っこむ組） ---')].replace('32.6*BAR', '22*BAR'))
def fill(b):
    for i in range(8): drums.append((clap(), b*BAR-B+i*B/8, .13+.05*i, 0))
# 和音とベース
pads(3, 5, 2200, .062); pads(5, 7, 2800, .068); bass(5, 7, .24); pads(7, 9, 3400, .074); bass(7, 9, .27); pads(9, 11, 4800, .085); bass(9, 11, .31); pads(11, 13, 7200, .1); bass(11, 13, .32); pads(13, 16, 5400, .086); bass(13, 16, .3)
pads(18, 19, 7000, .0); pads(19, 22, 7000, .097); bass(19, 22, .32)
A = [(0, 76, 1), (1, 74, .5), (1.5, 72, 1), (2.5, 74, .5), (3, 76, 1)]; A2 = [(0, 77, 1), (1, 76, .5), (1.5, 72, 1), (2.5, 69, 1.5)]; A3 = [(0, 79, 1), (1, 77, .5), (1.5, 76, 1), (2.5, 79, 1.5)]
tune(11, [(0, 84, .5), (.5, 83, .5), (1, 81, .5), (1.5, 83, .5), (2, 86, 1), (3, 84, 1)], .18); tune(12, A3, .18); tune(19, A, .18); tune(20, A2, .18); tune(21, A3, .19)
for b in (5, 6, 7, 8, 9, 10, 13, 14, 15):
    ch = CH[(b-2)%4]
    for x in range(16): add(pluck(ch[1+[0, 1, 2, 3, 2, 1, 3, 2][x % 8]]+12, c=2600 if b < 7 else 4200), b*BAR+x*B/4, .075, .5*np.sin(x*1.3))
L *= SC; Rr *= SC
# 出だし → 差は75時間
for i, m in enumerate([69, 64, 60, 64, 65]): add(bell(m, 1.1), i*B, .16, -.3+.6*(i % 2))
add(flt(saw(hz(33), 2.3, 5), 30, 260)*env(2.3, .4, .1), 0, .16); add(riser(1.1), BAR+B-1.12, .35)
c = BAR+B; add(boom(), c, .8); add(crash(), c, .3); add(flt(saw(hz(33), 2.6, 7), 30, 900)*env(2.6, .004, .3)*np.exp(-T(2.6)*1.1), c, .3)
for k, x in enumerate((69, 76, 81)): add(bell(x, 1.4), c+k*.04, .13, -.3+.3*k)
for i in range(3): add(hat(), c+(i+1)*B, .12, .3)
add(riser(1.5), 3*BAR-1.52, .3)
# 太鼓
for b in (3, 4): beatbar(b, (0, 2), (1, 3), False)
for b in (5, 6, 7, 8): beatbar(b, (0, 2), (1, 3))
for b in (9, 10, 11, 12, 13, 14): beatbar(b)
beatbar(15, (0, 1), (1,)); fill(5); fill(9); fill(11); fill(13); beatbar(18, (2, 3), (3,), False)
for b in (19, 20, 21): beatbar(b)
for d in drums: add(*d)
# 効果音：時計・吹き出し・スマホ
for n, b in enumerate((3, 5, 7)):
    for i in range(8): add(flt(hat(), 2500), b*BAR+i*.06, .22, .2*(-1)**i)
    add(bell(91, .5), b*BAR+.5, .14); add(flt(kick(), None, 1200)*.5, b*BAR+B*1.2, .3); add(whoosh(.4), b*BAR+B*2.5-.05, .35, .3)
    for i, m in enumerate((72, 76, 79, 84)): add(bell(m+n, .5), b*BAR+B*3+i*.06, .11, .2+.1*i)
for b in (3, 9, 13): add(whoosh(), b*BAR-.22, .45)
D = B*3
for i in range(2): add(whoosh(.34), 9*BAR+.35+i*D+D*.1, .5, .4-.3*i); add(bell(79+3*i, .5), 9*BAR+.35+i*D+D*.5, .22); add(flt(kick(), None, 900), 9*BAR+.35+i*D+D*.5, .3)
add(riser(BAR*.9), 11*BAR-BAR*.9, .4); add(boom(), 11*BAR, .8); add(crash(), 11*BAR, .36)
for i, m in enumerate((81, 84, 88, 93)): add(bell(m, 1.5), 11*BAR+i*.05, .16, -.4+.27*i)
# 王冠が積まれる：段の数だけ、音が上がる
for i in range(11): t0 = 13*BAR+B*1.5+BAR*2.2*i/11+.24; add(bell(72+[0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 19][i], .4), t0, .13, .4); add(flt(kick(), None, 800)*.5, t0, .2, .3)
c = 13*BAR+B*1.5+BAR*2.2; add(boom(), c, .5); add(crash(), c, .22); add(coin(), c, .12)
# 1/7 の朝：しずかに
for i, m in enumerate([69, 64, 60, 64, 65, 60]): add(bell(m, 1.3), 16*BAR+i*B, .16, -.3+.6*(i % 2))
add(flt(saw(hz(33), 4.4, 5), 30, 300)*env(4.4, .5, .1), 16*BAR, .2); add(boom(), 16*BAR+6*B, .45); add(bell(81, 1.6), 16*BAR+6*B, .16); add(bell(88, 1.6), 16*BAR+6*B+.05, .12); add(riser(BAR*1.0), 18.5*BAR-BAR-.08, .5)
for i in range(8): add(clap(), 18.5*BAR-2*B-.06+i*B/4, .1+.04*i)
# 題 → 0円 → 申込
add(boom(), 18.5*BAR, .9); add(crash(), 18.5*BAR, .36); add(boom(), 18.5*BAR+B, .4); add(boom(), 19.5*BAR, .7); add(crash(), 19.5*BAR, .28)
for i, m in enumerate((69, 76, 81, 88)): add(bell(m, 1.6), 18.5*BAR+i*.04, .14, -.4+.27*i); add(bell(m+3, 1.2), 19.5*BAR+i*.04, .12, .4-.27*i)
for i in range(4): add(bell((81, 84, 88, 93)[i], .6), 18.5*BAR+(6+i)*B, .13)
exec(src[src.index('# 仕上げ：'):])
