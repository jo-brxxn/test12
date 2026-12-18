# Grob/Mittel-Marker (Phasen) aus markers/spec/phasen.json -> markers/quelle/2026-phasen.json
# Aufruf: python3 tools/marker_phasen.py ; danach node tools/marker.mjs. Spec: {k,st:grob|mittel,d,bis?,n,t,p?,src,th?,ids?,nur?}
import json,math,sys,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+'/'
P=json.load(open(R+'price_data.json')); B=json.load(open(R+'bond_data.json'))
FX=['USD','EUR','GBP','CHF','JPY','CAD','AUD','NZD']
YC={'USYIELD':'USD','DEYIELD':'EUR','GBYIELD':'GBP','CHYIELD':'CHF','JPYIELD':'JPY','CAYIELD':'CAD','AUYIELD':'AUD','NZYIELD':'NZD'}
GR={'risk':['SP500','NAS','RUSSELL','DAX','NIKKEI','AAPL','MSFT','GOOGL','AMZN','NVDA','META','TSLA','AVGO','ORCL','AMD','INTC','PLTR','CRWV','MU','TSM','JPM','BAC','GS','MS','SPCX','RKLB','ASTS','LUNR','PL'],
 'ai':['NAS','NVDA','AVGO','AMD','INTC','ORCL','CRWV','MSFT','GOOGL','META','PLTR','NIKKEI','SP500','MU','TSM'],
 'met':['GOLD','SILVER','PLATINUM','COPPER'],'cry':['BTC','SOL'],'en':['OIL'],'fx':FX,'yld':list(YC)}
C={k:{r[0][:10]:r[1] for r in P[k]['series']} for k in P if isinstance(P[k],dict) and 'series' in P[k]}
def at(k,d):
    m=C.get(k,{}); ds=[x for x in m if x<=d]; return m[max(ds)] if ds else None
def ch(k,a,b):
    x,y=at(k,a),at(k,b); return (math.log(y/x)) if x and y else None
def fxs(a,b):
    r={}
    for c in FX[1:]:
        x=ch(c,a,b); r[c]=-x if P[c].get('invert') else x
    r['USD']=0; m=sum(r.values())/8; return {c:(r[c]-m)*100 for c in FX}
def ybp(c,a,b):
    m={r[0][:10]:float(r[1]) for r in B[c]['10Y Bond Yield']['series']}
    da=[x for x in m if x<=a]; db=[x for x in m if x<=b]
    return (m[max(db)]-m[max(da)])*100 if da and db else None
def ypct(c,a,b):
    m={r[0][:10]:float(r[1]) for r in B[c]['10Y Bond Yield']['series']}
    da=[x for x in m if x<=a]; db=[x for x in m if x<=b]
    return (m[max(db)]/m[max(da)]-1)*100 if da and db and m[max(da)] else None
def richt(v,s): return 'bull' if v>s else 'bear' if v<-s else 'neu'
out=[]
for i,g in enumerate(json.load(open(sys.argv[1] if len(sys.argv)>1 else R+'markers/spec/phasen.json'))):
    a0=g['d'];b0=g.get('bis',g['d'])
    # Vortag als Basis
    import datetime
    # Grob-Phase mit bis: ab Schluss des Wendetags. Mittel-Block (941, 4 Handelstage) und Einzeltag: ab Vortagesschluss,
    # sonst fehlt die Bewegung des ersten Blocktags.
    base=a0 if (g.get('bis') and g['st']=='grob') else (datetime.date.fromisoformat(a0)-datetime.timedelta(days=1)).isoformat()
    k=g['k']
    if k=='fx':
        v=fxs(base,b0); th=g.get('th',0.5); a={c:richt(x,th) for c,x in v.items()}; mv='Vs basket: '+' · '.join(f'{c} {x:+.1f}%' for c,x in sorted(v.items(),key=lambda x:-x[1]))
    elif k=='yld':
        v={y:ybp(c,base,b0) for y,c in YC.items()}; v={y:x for y,x in v.items() if x is not None}; a={y:richt(x,g.get('th',10)) for y,x in v.items()}
        pc={y:ypct(YC[y],base,b0) for y in v}; mv='10Y: '+' · '.join(f'{YC[y]} {pc[y]:+.1f}%' for y,x in sorted(v.items(),key=lambda x:-(pc[x[0]] or 0)) if pc[y] is not None)
    else:
        L=g.get('ids') or GR[k]; v={x:ch(x,base,b0) for x in L}; v={x:y*100 for x,y in v.items() if y is not None}
        a={x:richt(y,g.get('th',2)) for x,y in v.items()}; mv=' · '.join(f'{x} {y:+.1f}%' for x,y in sorted(v.items(),key=lambda x:-x[1]))
    if g.get('nur'): a={x:y for x,y in a.items() if x in g['nur']}
    e={'id':f"bf_{g['st'][:1]}_{a0}_{k}{i}",'g':g['n'],'a':a,'d':a0,'st':g['st'],'t':g['t'],'p':g.get('p',[])+[mv],'src':g['src']}
    if g.get('bis'): e['bis']=g['bis']
    if len(a)==1:
        (x,y),=a.items(); e={'id':e['id'],'a':x,'b':y,'d':a0,'st':g['st'],'t':g['t'],'p':e['p'],'src':g['src'],**({'bis':g['bis']} if g.get('bis') else {})}
    out.append(e)
json.dump({'v':1,'hinweis':'Grob/Mittel-Backfill 936 (Sep-Dez 2026); Mittel seit 941 in festen Bloecken a 4 Handelstage (FX-Kalender) ab 2026-09-14. Phasen aus Wendepunkten der Kurse (Zickzack), Richtung je Asset gemessen ueber die Phase (FX vs Korb, Renditen 10Y), Text/Quelle aus Recherche und Nachrichten-Archiv.','events':out},open(sys.argv[2] if len(sys.argv)>2 else R+'markers/quelle/2026-phasen.json','w'),ensure_ascii=False,indent=0)
print(len(out))
