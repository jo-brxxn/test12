# Detail-Marker (taeglich) aus markers/spec/detail.json -> markers/quelle/<Jahr>-detail.json
# Aufruf: python3 tools/marker_detail.py [markers/spec/detail.json] ; danach node tools/marker.mjs
# Spec je Tag: {"d":"YYYY-MM-DD","g":[{"k":"fx|risk|met|en|cry|yld","n":Name,"t":Text,"p":[...],"src":"Quelle, Mon D"}],
#              "s":[{"a":ASSET,"b":"bull|bear|neu","t":..,"p":[..],"src":..}]}  (g = Gruppe, s = Einzel-Marker)
# Richtung je Asset wird GEMESSEN (FX vs Korb +-0,15 %, sonst +-0,5 %, Renditen +-3 bp); Renditen-Text in % wie TradingView.
# Kein belegter Ausloeser = "No single headline found" + Quelle "TradingView price data" (Regel 4: nie raten).
import json,math,sys,os,datetime
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+'/'
P=json.load(open(R+'price_data.json')); B=json.load(open(R+'bond_data.json'))
FX=['USD','EUR','GBP','CHF','JPY','CAD','AUD','NZD']
YC={'USYIELD':'USD','DEYIELD':'EUR','GBYIELD':'GBP','CHYIELD':'CHF','JPYIELD':'JPY','CAYIELD':'CAD','AUYIELD':'AUD','NZYIELD':'NZD'}
RISK=['SP500','NAS','RUSSELL','DAX','NIKKEI','AAPL','MSFT','GOOGL','AMZN','NVDA','META','TSLA','AVGO','ORCL','AMD','INTC','PLTR','CRWV','MU','TSM','JPM','BAC','GS','MS','SPCX','RKLB','ASTS','LUNR','PL']
MET=['GOLD','SILVER','PLATINUM','COPPER','IRONORE']; EN=['OIL','NATGAS']; CRY=['BTC','SOL']
C={k:{r[0][:10]:r[1] for r in P[k]['series']} for k in P if isinstance(P[k],dict) and 'series' in P[k]}
def r1(k,d):
    m=C.get(k,{});
    if d not in m: return None
    # 2026-12-21: Sonntags-Kurs (Futures-Oeffnung, z. B. GOLD 20.12.) ist kein Vortagesschluss -> ausser Krypto nur Mo-Fr
    ds=sorted(x for x in m if x<d and (k in CRY or k=='ETH' or datetime.date.fromisoformat(x).weekday()<5)); return math.log(m[d]/m[ds[-1]]) if ds else None
def fxs(d):
    r={}
    for c in FX[1:]:
        x=r1(c,d)
        if x is None: return {}
        r[c]=-x if P[c].get('invert') else x
    r['USD']=0; m=sum(r.values())/8; return {c:(r[c]-m)*100 for c in FX}
def ybp(c,d):
    try:
        m={r[0][:10]:float(r[1]) for r in B[c]['10Y Bond Yield']['series']}; ds=sorted(x for x in m if x<d)
        return (m[d]-m[ds[-1]])*100 if d in m and ds else None
    except Exception: return None
def ypct(c,d):
    try:
        m={r[0][:10]:float(r[1]) for r in B[c]['10Y Bond Yield']['series']}; ds=sorted(x for x in m if x<d)
        return (m[d]/m[ds[-1]]-1)*100 if d in m and ds and m[ds[-1]] else None
    except Exception: return None
def richt(v,s): return 'bull' if v>s else 'bear' if v<-s else 'neu'
def grp(kind,d,ids=None):
    a={}
    if kind=='fx':
        f=fxs(d); a={c:richt(v,0.15) for c,v in f.items()}
        top=sorted(f.items(),key=lambda x:-x[1]); mv='Vs basket: '+' · '.join(f'{c} {v:+.2f}%' for c,v in top)
    elif kind=='yld':
        v={y:ybp(c,d) for y,c in YC.items()}; v={k:x for k,x in v.items() if x is not None}
        a={k:richt(x,3) for k,x in v.items()}; pc={k:ypct(YC[k],d) for k in v}; mv='10Y: '+' · '.join(f'{YC[k]} {pc[k]:+.2f}%' for k,x in sorted(v.items(),key=lambda x:-(pc[x[0]] or 0)) if pc[k] is not None)
    else:
        L={'risk':RISK,'met':MET,'en':EN,'cry':CRY}.get(kind,ids)
        if ids: L=ids
        v={k:r1(k,d) for k in L}; v={k:x*100 for k,x in v.items() if x is not None}
        a={k:richt(x,0.5) for k,x in v.items()}
        mv=' · '.join(f'{k} {x:+.1f}%' for k,x in sorted(v.items(),key=lambda x:-x[1]))
    return a,mv
out=[]
spec=json.load(open(sys.argv[1] if len(sys.argv)>1 else R+'markers/spec/detail.json'))
for day in spec:
    d=day['d']
    for i,g in enumerate(day.get('g',[])):
        a,mv=grp(g['k'],d,g.get('ids'))
        if g.get('nur'): a={k:v for k,v in a.items() if k in g['nur']}
        if g.get('ohne'): a={k:v for k,v in a.items() if k not in g['ohne']}
        if g.get('ohne') and g['k']=='yld':  # weggelassene Rendite (unplausibler Feed-Wert) auch nicht in der Zahlenzeile
            weg={YC[k] for k in g['ohne']}; mv='10Y: '+' · '.join(t for t in mv[5:].split(' · ') if t[:3] not in weg)
        if len(a)<2: continue
        out.append({'id':f"dt_{d}_{g['k']}{i}",'g':g['n'],'a':a,'d':d,'st':'detail','t':g['t'],'p':g.get('p',[])+[mv],'src':g['src']})
    for i,s in enumerate(day.get('s',[])):
        e={'id':f"dt_{d}_{s['a']}_{i}",'a':s['a'],'d':d,'b':s['b'],'st':'detail','t':s['t'],'p':s.get('p',[]),'src':s['src']}
        out.append(e)
jahre=sorted({e['d'][:4] for e in out})
for j in jahre:
    ev=[e for e in out if e['d'][:4]==j]
    json.dump({'v':1,'hinweis':'Detail-Marker (taeglich), gebaut von tools/marker_detail.py aus markers/spec/detail.json. Richtung je Asset aus den gemessenen Tageswerten (FX vs Korb ±0,15 %, sonst ±0,5 %, Renditen ±3 bp); Text und Quelle aus Nachrichten-Archiv, Kalender und Recherche. Kein Ausloeser gefunden = steht so im Text.','events':ev},open(R+f'markers/quelle/{j}-detail.json','w'),ensure_ascii=False,indent=0)
    print(j,len(ev))
