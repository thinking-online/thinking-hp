"""シートで文字が切れている列を探す（塾長 2026-12-23「みづらくならないように、こだわる」）。
使い方：get_spreadsheet の結果（JSON）を保存して  python3 check_sheet_width.py 結果.json
fields: sheets.properties.title, sheets.data.startRow, sheets.data.startColumn, sheets.data.columnMetadata.pixelSize,
        sheets.data.rowData.values.formattedValue と effectiveFormat の wrapStrategy・horizontalAlignment・textFormat.fontSize・textFormat.bold
見る所：CLIP の列で「短い物」が1件でもあれば、出た数字（必要な幅px）より広くする。長い文・URL は切れてよい（左ぞろえにする）。
幅は文字数からの見積もり。"""
import json,sys,unicodedata,collections
f=sys.argv[1]; c0=int(sys.argv[2]) if len(sys.argv)>2 else 0
d=json.load(open(f)); d=d.get('content',d)
def w(t,fs,b):
    n=sum(1.0 if unicodedata.east_asian_width(c) in'WFA' else .58 for c in t)
    return n*fs*4/3*(1.03 if b else 1)
for sh in d['sheets']:
  for g in sh['data']:
    cm=g.get('columnMetadata',[]); R=g.get('startRow',0); C=g.get('startColumn',c0)
    agg=collections.defaultdict(list); cur=collections.defaultdict(int)
    for i,r in enumerate(g.get('rowData',[])):
      for j,v in enumerate(r.get('values',[])):
        t=v.get('formattedValue')
        if not t: continue
        e=v.get('effectiveFormat',{}); tf=e.get('textFormat',{})
        px=cm[j]['pixelSize'] if j<len(cm) else 0
        line=max(t.split('\n'),key=len)
        need=w(line,tf.get('fontSize',10),tf.get('bold'))+8
        if need>px and px: agg[(j,e.get('wrapStrategy'),e.get('horizontalAlignment'))].append((round(need),R+i+1,t[:26]))
    print(sh.get('properties',{}).get('title'),[c['pixelSize'] for c in cm])
    for k,v in sorted(agg.items(),key=lambda x:(x[0][0],str(x[0]))):
      v.sort(); s=[x for x in v if len(x[2])<=22]
      print(' ',chr(65+C+k[0]) if C+k[0]<26 else 'A'+chr(39+C+k[0]),k[1:],'件',len(v),'短い物',len(s),s[-3:])
