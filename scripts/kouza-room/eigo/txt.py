import warnings;warnings.simplefilter('ignore')
import pymupdf,sys,glob
for f in sorted(glob.glob(sys.argv[1]+'/pdf/v?.pdf')):
    d=pymupdf.open(f);t=[p.get_text() for p in d];open(f[:-3]+'txt','w').write('\n'.join('=====p%d\n'%(n+1)+x for n,x in enumerate(t)));print(f,len(d),sum(map(len,t)),[(a[1],a[2]) for a in d.get_toc() if a[0]==1][:24])
