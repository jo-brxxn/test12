'use strict';
// ══ NOTES: VORSCHAU MARKT-GRAFIK / MINDMAP (Nutzer 2026-12-09, VERSION-CHECK-877) ══════════════════════
// Nutzer: "bei der Notes-Kategorie nochmal unten drunter so eine ... Wirtschaftsgrafik bzw. Mindmap ...
// worauf aktuell die Wirtschaft baut ... was aktuell die Maerkte antreibt, was Sorgen sind und worauf gesetzt
// wird ... was wird eingepreist, was nicht ... auf der Grafik ... nur die Ueberschrift ... zu jeder Notiz eine
// Karte". Nach den Mockups: "Ich will nur alle in der App mal sehen ... eine Leiste mit 1 bis 10 ... nicht
// angebunden ... ein paar Platzhalter ... ich sag dir dann, was ich haben will."
//
// ⚠ REINE VORSCHAU: Beispielinhalt, KEINE Daten, KEIN Speichern, KEIN Sync (bewusst - es gibt keinen
// Nutzer-Zustand; die gewaehlte Nummer gilt nur fuer die Sitzung). Sichtbar als "Example content" markiert,
// damit niemand die Zahlen fuer echte Werte haelt (Regel 4). Nach der Wahl des Nutzers wird die gewaehlte
// Variante an eigene Notiz-Karten (Typ, % priced in, Impact, Verknuepfungen) mit Sync angebunden und der Rest
// geloescht.
// Varianten 1-5 = Grafiken, 6-10 = Mindmaps. SVG in echter Groesse (960 breit), schmal -> waagerecht scrollbar.

const C = { navy: '#0D1B2F', navy2: '#1C2E4A', blue: '#0B5FCC', blue2: '#2C64C8', lb: '#8FB4EA', lb2: '#DCE7F7', lb3: '#EEF3FA', grey: '#55617A', grey2: '#A3AFC2', grey3: '#E3E8F0' };
// Beispiel: k = drv (treibt) | wor (Sorge) | bet (Wette), p = eingepreist %, i = Wirkung 1-5
const N = [
  { id: 'fed', t: 'Fed rate cuts', k: 'drv', p: 85, i: 4.9 },
  { id: 'ai', t: 'AI capex boom', k: 'bet', p: 72, i: 4.45 },
  { id: 'con', t: 'Consumer spending', k: 'drv', p: 63, i: 3.55 },
  { id: 'pol', t: 'US politics · Democrats', k: 'wor', p: 27, i: 3.05 },
  { id: 'tar', t: 'Tariffs', k: 'wor', p: 57, i: 4.05 },
  { id: 'inf', t: 'Sticky inflation', k: 'wor', p: 30, i: 4.5 },
  { id: 'lab', t: 'Labour market cooling', k: 'wor', p: 47, i: 3.25 },
  { id: 'cyb', t: 'Cybersecurity risk', k: 'wor', p: 8, i: 1.9 },
  { id: 'oil', t: 'Oil · Middle East', k: 'wor', p: 17, i: 2.55 },
  { id: 'chn', t: 'China stimulus', k: 'bet', p: 23, i: 2.2 },
  { id: 'def', t: 'Deficit · bond yields', k: 'wor', p: 42, i: 3.8 },
];
const by = id => N.find(n => n.id === id);
const LINKS = [['pol', 'def'], ['pol', 'tar'], ['tar', 'inf'], ['inf', 'fed'], ['lab', 'fed'], ['fed', 'con'], ['def', 'fed'], ['oil', 'inf'], ['ai', 'con'], ['chn', 'oil'], ['cyb', 'ai']];
const fill = k => k === 'drv' ? C.blue : k === 'wor' ? C.navy : '#fff';
const ink = k => k === 'bet' ? C.blue : '#fff';
const stroke = k => k === 'bet' ? C.blue2 : 'none';
const tw = (t, fs = 12.5) => t.length * fs * 0.56 + 22;
function pill(x, y, n, o = {}) {
  const fs = o.fs || 12.5, w = o.w || tw(n.t, fs), h = o.h || 26; const ax = o.anchor === 'start' ? x : o.anchor === 'end' ? x - w : x - w / 2;
  return `<g><rect x="${ax}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill(n.k)}" stroke="${stroke(n.k)}" stroke-width="1.4"/><text x="${ax + w / 2}" y="${y + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="${ink(n.k)}">${n.t}</text></g>`;
}
const W = 960, H = 440;
const S = (inner, h = H) => `<svg class="ng-svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img">${inner}</svg>`;
const karte = (tag, titel, sub, svg) => ({ tag, titel, sub, svg });

// Die zehn Varianten werden einmal gebaut (statischer Beispielinhalt).
let _V = null;
function varianten() {
  if (_V) return _V;
  const V = [];
  // ── G1 Matrix eingepreist x Wirkung (+ Verbindungen = Hybrid)
  {let g='';const L=70,R=930,T=20,B=400;const X=p=>L+(R-L)*p/100,Y=i=>B-(B-T)*(i-1.5)/3.6;
   g+=`<rect x="${L}" y="${T}" width="${(R-L)/2}" height="${(B-T)/2}" fill="${C.lb3}"/>`;
   [['Blind spots',L+12,T+22],['Consensus',X(50)+12,T+22],['Noise',L+12,B-12],['Old news',X(50)+12,B-12]].forEach(([t,x,y])=>g+=`<text x="${x}" y="${y}" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.grey2}">${t.toUpperCase()}</text>`);
   g+=`<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="${C.grey2}"/><line x1="${L}" y1="${T}" x2="${L}" y2="${B}" stroke="${C.grey2}"/><line x1="${X(50)}" y1="${T}" x2="${X(50)}" y2="${B}" stroke="${C.grey3}" stroke-dasharray="4 4"/><line x1="${L}" y1="${(T+B)/2}" x2="${R}" y2="${(T+B)/2}" stroke="${C.grey3}" stroke-dasharray="4 4"/>`;
   g+=`<text x="${L}" y="${B+24}" font-size="11.5" fill="${C.grey}">Not priced in</text><text x="${R}" y="${B+24}" text-anchor="end" font-size="11.5" fill="${C.grey}">Fully priced in →</text><text x="${L-12}" y="${T+8}" text-anchor="end" font-size="11.5" fill="${C.grey}" transform="rotate(-90 ${L-12} ${T+8})" dy="0">Impact →</text>`;
   LINKS.forEach(([a,b])=>{a=by(a);b=by(b);g+=`<line x1="${X(a.p)}" y1="${Y(a.i)}" x2="${X(b.p)}" y2="${Y(b.i)}" stroke="${C.lb}" stroke-width="1.2"/>`;});
   N.forEach(n=>{const x=X(n.p),y=Y(n.i),rr=6+n.i*1.6;g+=`<circle cx="${x}" cy="${y}" r="${rr}" fill="${fill(n.k)}" stroke="${n.k==='bet'?C.blue2:'#fff'}" stroke-width="2"/><text x="${x+rr+7}" y="${y+4.5}" font-size="12.5" font-weight="600" fill="#141B2E" stroke="#fff" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${n.t}</text>`;});
   V.push(karte('Chart 1 · Hybrid','Priced in vs impact','Each note = one dot (size = impact) · <b>right</b> = already priced in, <b>top</b> = big impact · lines = what affects what · <i>top left = blind spots</i>',S(g)));}
  
  // ── G2 Waage: Sorgen links, Treiber/Wetten rechts, dunkler Teil = eingepreist
  {let g='';const M=480,T=34,rh=34;const ws=N.filter(n=>n.k==='wor').sort((a,b)=>b.i-a.i),ds=N.filter(n=>n.k!=='wor').sort((a,b)=>b.i-a.i);
   g+=`<text x="${M-20}" y="18" text-anchor="end" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.navy}">WORRIES</text><text x="${M+20}" y="18" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.blue}">DRIVING · BETS</text>`;
   const bar=(n,j,side)=>{const len=n.i*76,y=T+j*rh,x0=side<0?M-12-len:M+12,pr=len*n.p/100;
     const base=n.k==='wor'?C.grey3:n.k==='drv'?C.lb2:C.lb3,dark=n.k==='wor'?C.navy:n.k==='drv'?C.blue:C.lb;
     let s=`<rect x="${x0}" y="${y}" width="${len}" height="22" rx="6" fill="${base}"/>`;
     s+=side<0?`<rect x="${M-12-pr}" y="${y}" width="${pr}" height="22" rx="6" fill="${dark}"/>`:`<rect x="${x0}" y="${y}" width="${pr}" height="22" rx="6" fill="${dark}"/>`;
     const tx=side<0?x0-10:x0+len+10;s+=`<text x="${tx}" y="${y+15}" text-anchor="${side<0?'end':'start'}" font-size="12.5" font-weight="600" fill="#141B2E">${n.t}</text>`;
     const innen=pr>44;s+=`<text x="${side<0?(innen?M-18:M-18-pr):(innen?M+18:M+18+pr)}" y="${y+15}" text-anchor="${side<0?'end':'start'}" font-size="11" font-weight="700" fill="${innen?'#fff':C.grey}">${n.p}%</text>`;return s;};
   ws.forEach((n,j)=>g+=bar(n,j,-1));ds.forEach((n,j)=>g+=bar(n,j,1));
   g+=`<line x1="${M}" y1="26" x2="${M}" y2="${T+7*rh}" stroke="${C.grey2}" stroke-width="2"/><circle cx="${M}" cy="${T+7*rh+16}" r="16" fill="${C.navy}"/><text x="${M}" y="${T+7*rh+20}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">MKT</text>`;
   g+=`<text x="${M}" y="${H-20}" text-anchor="middle" font-size="11.5" fill="${C.grey}">Bar length = impact · dark part = share already priced in</text>`;
   V.push(karte('Chart 2','Market scale','<b>Left</b> what worries · <b>right</b> what drives and what is bet on · instantly see which side weighs more',S(g.replace(`y="${H-20}"`,`y="${T+7*rh+60}"`),T+7*rh+70)));}
  
  // ── G3 Orbit/Zielscheibe: Mitte = voll eingepreist, aussen = nicht eingepreist, Sektoren = Typ
  {let g='';const cx=480,cy=222,Rs=[70,135,200];
   [...Rs].reverse().forEach((r,j)=>g+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${j===0?C.lb3:j===1?'#E7EEF8':C.lb2}" stroke="#fff" stroke-width="2"/>`);
   [[-150],[-30],[90]].forEach(([a])=>{const r=a*Math.PI/180;g+=`<line x1="${cx}" y1="${cy}" x2="${cx+215*Math.cos(r)}" y2="${cy+215*Math.sin(r)}" stroke="#fff" stroke-width="3"/>`;});
   [['FULLY PRICED',cy+4,C.blue],['PARTLY',cy-100,C.grey],['NOT PRICED',cy-168,C.grey2]].forEach(([t,y,c])=>g+=`<text x="${cx}" y="${y}" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.2" fill="${c}" opacity=".9">${t}</text>`);
   const sek={drv:[-30,30+180+0],wor:[150,270],bet:[30,150]};
   const sectorA={drv:[-150,-30],bet:[-30,90],wor:[90,210]};
   g+=`<text x="${cx}" y="16" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.blue}">DRIVING</text><text x="${cx+235}" y="${cy+40}" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.blue2}">BETS</text><text x="${cx-235}" y="${cy+150}" text-anchor="end" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.navy}">WORRIES</text>`;
   ['drv','bet','wor'].forEach(k=>{const l=N.filter(n=>n.k===k);const [a0,a1]=sectorA[k];l.forEach((n,j)=>{const a=(a0+(a1-a0)*(j+.5)/l.length)*Math.PI/180,r=28+(100-n.p)/100*185;
     g+=`<circle cx="${cx+r*Math.cos(a)}" cy="${cy+r*Math.sin(a)}" r="5" fill="${fill(n.k)}" stroke="${n.k==='bet'?C.blue2:'#fff'}" stroke-width="1.6"/>`;
     const lx=cx+r*Math.cos(a),ly=cy+r*Math.sin(a);const right=k!=='wor';
     g+=`<text x="${lx+(right?10:-10)}" y="${ly+4}" text-anchor="${right?'start':'end'}" font-size="12" font-weight="600" fill="#141B2E" stroke="#fff" stroke-width="4" paint-order="stroke">${n.t}</text>`;});});
   V.push(karte('Chart 3 · Hybrid','Pricing orbit','<b>Centre</b> = fully priced in · <b>outer ring</b> = nobody prices it yet · three sectors = driving / worries / bets',S(g)));}
  
  // ── G4 Gebaeude: Saeulen = worauf die Wirtschaft baut, Gewichte auf dem Dach = Sorgen
  {let g='';const L=150,R=810,roofY=150,baseY=380;
   const ws=N.filter(n=>n.k==='wor').sort((a,b)=>b.i-a.i);
   // Gewichte auf dem Dach
   let x=L-10;const wy=roofY-54;[ws.slice(0,4),ws.slice(4)].forEach((reihe,ri)=>{const totalW=reihe.reduce((s,n)=>s+tw(n.t,11.5)+8,0)-8;x=(L+R)/2-totalW/2;const yb=roofY-20-ri*38;
    reihe.forEach(n=>{const w=tw(n.t,11.5),h=30;g+=`<rect x="${x}" y="${yb-h}" width="${w}" height="${h}" rx="5" fill="${C.navy}" opacity="${.5+n.i/10}"/><text x="${x+w/2}" y="${yb-h/2+4}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#fff">${n.t}</text>`;x+=w+8;});});
   g+=`<text x="${(L+R)/2}" y="44" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.navy}">PRESSING DOWN · WORRIES</text>`;
   g+=`<path d="M${L-30} ${roofY} L${(L+R)/2} ${roofY-16} L${R+30} ${roofY} L${R+30} ${roofY+22} L${L-30} ${roofY+22} Z" fill="${C.navy2}"/><text x="${(L+R)/2}" y="${roofY+15}" text-anchor="middle" font-size="12" font-weight="800" letter-spacing="1.4" fill="#fff">US ECONOMY</text>`;
   const ps=N.filter(n=>n.k!=='wor');const pw=(R-L)/ps.length;
   ps.forEach((n,j)=>{const x0=L+j*pw+14,w=pw-28;g+=`<rect x="${x0}" y="${roofY+22}" width="${w}" height="${baseY-roofY-22}" fill="${n.k==='drv'?C.blue:C.lb2}" stroke="${n.k==='bet'?C.blue2:'none'}"/>`;
     const ph=(baseY-roofY-22)*n.p/100;g+=`<rect x="${x0}" y="${baseY-ph}" width="${w}" height="${ph}" fill="${n.k==='drv'?C.navy:C.lb}" opacity=".35"/>`;
     const words=n.t.split(' ');g+=`<text x="${x0+w/2}" y="${roofY+60}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${ink(n.k)}">${words.slice(0,2).join(' ')}</text>${words.length>2?`<text x="${x0+w/2}" y="${roofY+77}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${ink(n.k)}">${words.slice(2).join(' ')}</text>`:''}<text x="${x0+w/2}" y="${baseY-12}" text-anchor="middle" font-size="11" font-weight="700" fill="${ink(n.k)}">${n.p}% priced</text>`;});
   g+=`<rect x="${L-50}" y="${baseY}" width="${R-L+100}" height="16" rx="3" fill="${C.grey}"/><rect x="${L-70}" y="${baseY+16}" width="${R-L+140}" height="12" rx="3" fill="${C.grey2}"/>`;
   g+=`<text x="${(L+R)/2}" y="${H-6}" text-anchor="middle" font-size="11.5" fill="${C.grey}">Pillars = what the economy rests on · shaded part = how much is priced in · weights = worries pressing on it</text>`;
   V.push(karte('Chart 4','What the economy rests on','A building as a picture: <b>pillars</b> carry it, <b>weights</b> on the roof press on it',S(g)));}
  
  // ── G5 Preis-Leiter: jede Notiz eine Spur 0-100 % eingepreist
  {let g='';const L=250,R=900,T=34,rh=34;const l=[...N].sort((a,b)=>b.p-a.p);
   g+=`<text x="${L}" y="18" font-size="11" fill="${C.grey}">Not priced</text><text x="${(L+R)/2}" y="18" text-anchor="middle" font-size="11" fill="${C.grey}">Half</text><text x="${R}" y="18" text-anchor="end" font-size="11" fill="${C.grey}">Fully priced</text>`;
   l.forEach((n,j)=>{const y=T+j*rh;g+=`<text x="${L-16}" y="${y+5}" text-anchor="end" font-size="12.5" font-weight="600" fill="#141B2E">${n.t}</text>`;
     g+=`<rect x="${L}" y="${y-3}" width="${R-L}" height="6" rx="3" fill="${C.grey3}"/><rect x="${L}" y="${y-3}" width="${(R-L)*n.p/100}" height="6" rx="3" fill="${n.k==='wor'?C.grey2:C.lb}"/>`;
     g+=`<circle cx="${L+(R-L)*n.p/100}" cy="${y}" r="9" fill="${fill(n.k)}" stroke="${n.k==='bet'?C.blue2:'#fff'}" stroke-width="2"/>`;});
   g+=`<line x1="${(L+R)/2}" y1="26" x2="${(L+R)/2}" y2="${T+l.length*rh-14}" stroke="${C.grey2}" stroke-dasharray="3 4"/>`;
   g=g;V.push(karte('Chart 5','Pricing ladder','One track per note · the dot shows <b>how much the market already prices in</b> · sorted from priced to not priced',S(g,T+l.length*rh)));}
  
  // ── M1 Radial: Mitte Wirtschaft, drei Aeste, Blaetter in festen Spalten (keine Ueberlappung)
  {let g='';const cx=480,cy=215;const HC={drv:C.blue,bet:C.blue2,wor:C.navy};
   const hub={drv:[480,95],bet:[640,300],wor:[320,300]};
   const leafPos={drv:[[255,55],[705,55]],bet:[[800,250],[800,350]],wor:[[110,175],[110,225],[110,275],[110,325],[110,375],[300,420],[520,420]]};
   ['drv','bet','wor'].forEach(k=>{const [hx,hy]=hub[k];const l=N.filter(n=>n.k===k).sort((a,b)=>b.i-a.i);
     l.forEach((n,j)=>{const [lx,ly]=leafPos[k][j];g+=`<path d="M${hx} ${hy} Q ${(hx+lx)/2} ${hy} ${lx} ${ly}" fill="none" stroke="${C.grey2}" stroke-width="1.4"/>`;n._x=lx;n._y=ly;});
     g+=`<line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="${HC[k]}" stroke-width="3"/>`;});
   ['drv','bet','wor'].forEach(k=>{const [hx,hy]=hub[k];N.filter(n=>n.k===k).forEach(n=>g+=pill(n._x,n._y,n,{fs:12}));
     g+=`<rect x="${hx-52}" y="${hy-15}" width="104" height="30" rx="8" fill="#fff" stroke="${HC[k]}" stroke-width="2"/><text x="${hx}" y="${hy+5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${HC[k]}">${k==='drv'?'Driving':k==='bet'?'Bets':'Worries'}</text>`;});
   g+=`<circle cx="${cx}" cy="${cy}" r="46" fill="${C.navy}"/><text x="${cx}" y="${cy-2}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">Economy</text><text x="${cx}" y="${cy+15}" text-anchor="middle" font-size="11" fill="${C.lb}">Dec 2026</text>`;
   V.push(karte('Mind map 1','Classic radial map','<b>Centre</b> = economy now · three branches · every leaf = one note card',S(g)));}
  
  // ── M2 Baum links -> rechts
  {let g='';const x0=70,x1=330,x2=600,ks=['drv','bet','wor'];const HC={drv:C.blue,bet:C.blue2,wor:C.navy};let y=26;const rows={};
   ks.forEach(k=>{const l=N.filter(n=>n.k===k);rows[k]=l.map((n,j)=>({n,y:y+j*32}));y+=l.length*32+14;});
   const rootY=(26+y-14)/2-8;
   ks.forEach(k=>{const r=rows[k],hy=(r[0].y+r[r.length-1].y)/2;
     g+=`<path d="M${x0+140} ${rootY} C ${x0+200} ${rootY}, ${x1-70} ${hy}, ${x1} ${hy}" fill="none" stroke="${HC[k]}" stroke-width="2.4"/>`;
     r.forEach(({n,y})=>{g+=`<path d="M${x1+110} ${hy} C ${x1+170} ${hy}, ${x2-70} ${y}, ${x2} ${y}" fill="none" stroke="${C.grey2}" stroke-width="1.3"/>`;g+=pill(x2,y,n,{anchor:'start',fs:12.5});
       g+=`<text x="${x2+tw(n.t)+14}" y="${y+4}" font-size="11" fill="${C.grey}"><tspan font-weight="700" fill="#141B2E">${n.p}%</tspan> priced</text>`;});
     g+=`<rect x="${x1}" y="${hy-16}" width="110" height="32" rx="8" fill="${k==='bet'?'#fff':HC[k]}" stroke="${HC[k]}" stroke-width="2"/><text x="${x1+55}" y="${hy+5}" text-anchor="middle" font-size="13" font-weight="800" fill="${k==='bet'?HC[k]:'#fff'}">${k==='drv'?'Driving':k==='bet'?'Bets':'Worries'}</text>`;});
   g+=`<rect x="${x0}" y="${rootY-24}" width="140" height="48" rx="12" fill="${C.navy}"/><text x="${x0+70}" y="${rootY-2}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">What moves</text><text x="${x0+70}" y="${rootY+15}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">markets now</text>`;
   V.push(karte('Mind map 2','Tree, left to right','Reads like a list · <b>root</b> → three branches → notes · the % next to each note = priced in',S(g,y)));}
  
  // ── M3 Netz: frei platziert, Linien = Ursache -> Wirkung
  {let g='';const P={pol:[110,90],tar:[300,60],def:[290,200],inf:[520,110],oil:[650,40],fed:[560,250],lab:[360,330],con:[760,300],ai:[820,170],cyb:[840,400],chn:[880,62]};
   g+=`<defs><marker id="ngAr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${C.grey2}"/></marker></defs>`;
   LINKS.forEach(([a,b])=>{const A=P[a],B=P[b];const mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2-30;const strong=['fed','inf'].includes(b);
     const col=strong?C.blue2:C.grey2;g+=`<path d="M${A[0]} ${A[1]} Q ${mx} ${my} ${B[0]} ${B[1]}" fill="none" stroke="${col}" stroke-width="${strong?2.2:1.3}" opacity=".9"/>`;
     const t=.55,px=(1-t)*(1-t)*A[0]+2*(1-t)*t*mx+t*t*B[0],py=(1-t)*(1-t)*A[1]+2*(1-t)*t*my+t*t*B[1],dx=2*(1-t)*(mx-A[0])+2*t*(B[0]-mx),dy=2*(1-t)*(my-A[1])+2*t*(B[1]-my),an=Math.atan2(dy,dx)*180/Math.PI;
     g+=`<path d="M-6 -5 L6 0 L-6 5 z" fill="${col}" transform="translate(${px} ${py}) rotate(${an})"/>`;});
   N.forEach(n=>{const [x,y]=P[n.id];const s=n.id==='fed';g+=pill(x,y,n,{fs:s?14:12.5,h:s?34:26});});
   g+=`<text x="20" y="${H-14}" font-size="11.5" fill="${C.grey}">Arrow = "affects" · blue arrows end at the Fed and inflation – the knots everything runs through</text>`;
   V.push(karte('Mind map 3','Cause & effect network','Notes placed freely · <b>arrows</b> show what affects what',S(g)));}
  
  // ── M4 Cluster: drei weiche Flaechen, Blasen = Groesse nach Wirkung
  {let g='';const HH=500;const cl={drv:[140,250,118,'Driving'],bet:[380,250,113,'Bets'],wor:[730,250,222,'Worries']};
   const zeilen=t=>{const w=t.replace(' · ',' ').split(' ');const out=[];let z='';w.forEach(x=>{if((z+' '+x).trim().length>13&&z){out.push(z);z=x;}else z=(z+' '+x).trim();});if(z)out.push(z);return out;};
   Object.entries(cl).forEach(([k,[x,y,r,t]])=>{g+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${k==='wor'?'#E8ECF3':k==='drv'?C.lb3:'#F4F7FC'}" stroke="${k==='bet'?C.lb:'none'}" stroke-dasharray="5 5"/>`;
     g+=`<text x="${x}" y="${y-r-10}" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.3" fill="${k==='wor'?C.navy:C.blue}">${t.toUpperCase()}</text>`;
     const l=N.filter(n=>n.k===k).sort((a,b)=>b.i-a.i);
     const pos=k==='wor'?[[0,0],...[0,1,2,3,4,5].map(j=>{const a=(-90+j*60)*Math.PI/180;return[.6*Math.cos(a),.6*Math.sin(a)];})]:k==='drv'?[[-.36,-.34],[.38,.36]]:[[-.33,-.3],[.4,.37]];
     l.forEach((n,j)=>{const [dx,dy]=pos[j];const bx=x+dx*r,by2=y+dy*r,zz=zeilen(n.t),br=Math.max(40+n.i*4,(Math.max(...zz.map(z=>z.length))*6.8+14)/2);g+=`<circle cx="${bx}" cy="${by2}" r="${br}" fill="${fill(n.k)}" stroke="${n.k==='bet'?C.blue2:'none'}" stroke-width="1.5" opacity="${.6+n.p/250}"/>`;
       const fs=11.5;zz.forEach((z,zi)=>g+=`<text x="${bx}" y="${by2+4+(zi-(zz.length-1)/2)*14}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="700" fill="${ink(n.k)}">${z}</text>`);});});
   g+=`<text x="480" y="${HH-8}" text-anchor="middle" font-size="11.5" fill="${C.grey}">Bubble size = impact · stronger colour = more priced in</text>`;
   V.push(karte('Mind map 4','Clusters','Three areas · <b>bubble size</b> = impact · calm, almost no lines',S(g,HH)));}
  
  // ── M5 Fluss: Welt -> Wirtschaft -> Zentralbank -> Maerkte
  {let g='';const cols=[[90,'World & politics',['pol','tar','oil','chn','cyb']],[340,'Economy',['inf','lab','con','ai']],[590,'Policy',['def','fed']],[820,'Markets',['BOND','USD','EQ']]];
   const out2={EQ:'Equities',USD:'US dollar',BOND:'Bonds'};const pos={};
   cols.forEach(([x,t,ids])=>{g+=`<text x="${x}" y="20" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.3" fill="${C.grey}">${t.toUpperCase()}</text>`;
     const gap=(H-60)/ids.length;ids.forEach((id,j)=>pos[id]=[x,50+gap*(j+.5)]);});pos.def=[590,52];
   const F=[['pol','def'],['tar','inf'],['oil','inf'],['cyb','ai'],['chn','con'],['inf','fed'],['lab','fed'],['con','EQ'],['ai','EQ'],['fed','EQ'],['fed','USD'],['fed','BOND'],['def','BOND'],['def','USD']];
   F.forEach(([a,b])=>{const A=pos[a],B=pos[b];if(!A||!B)return;const wa=by(a)?tw(by(a).t,12)/2:50,wb=by(b)?tw(by(b).t,12)/2:50;const ax=A[0]+wa,bx=B[0]-wb;
     g+=`<path d="M${ax} ${A[1]} C ${ax+70} ${A[1]}, ${bx-70} ${B[1]}, ${bx} ${B[1]}" fill="none" stroke="${b==='fed'||a==='fed'?C.blue2:C.grey2}" stroke-width="${a==='fed'?2.4:1.4}" opacity=".85"/>`;});
   cols.forEach(([x,t,ids])=>ids.forEach(id=>{const n=by(id);const [px,py]=pos[id];if(n)g+=pill(px,py,n,{fs:12});else g+=`<rect x="${px-50}" y="${py-15}" width="100" height="30" rx="8" fill="${C.grey3}"/><text x="${px}" y="${py+5}" text-anchor="middle" font-size="12.5" font-weight="700" fill="${C.grey}">${out2[id]}</text>`;}));
   V.push(karte('Mind map 5','Flow · from cause to market','Left to right: <b>world</b> → <b>economy</b> → <b>policy</b> → <b>markets</b> · shows the chain behind a move',S(g)));}
  
  _V = V; return V;
}

// Beispiel-Karten: jede Ueberschrift der Grafik = eine Karte mit Stichpunkten
const KARTEN = [
  ['fed', 'Fed rate cuts', ['3 cuts priced for 2027', 'Dot plot: only 2', 'Watch: CPI 15 Dec']],
  ['inf', 'Sticky inflation', ['Core PCE 3.1 % · not falling', 'Tariffs feed goods prices', 'Market ignores it']],
  ['ai', 'AI capex boom', ['Hyperscalers +40 % capex', 'Carries S&P earnings']],
  ['cyb', 'Cybersecurity risk', ['Attack on banks = tail risk', 'Nobody prices it']],
];
const ART = { drv: 'Driving', wor: 'Worry', bet: 'Bet' };

let _wahl = 1; // nur Sitzung - Vorschau ohne Speicherstand
let _info = '';
export function ngHtml(info) {
  _info = info || _info;
  const V = varianten(), v = V[_wahl - 1];
  const knopf = i => `<button type="button" class="ind-hist-range-btn${i === _wahl ? ' on' : ''}" onclick="ngWahl(${i})" title="${V[i - 1].tag} · ${V[i - 1].titel}">${i}</button>`;
  const leg = `<div class="ng-leg"><span><i style="background:${C.blue}"></i>Driving the market</span><span><i style="background:${C.navy}"></i>Worry</span><span><i class="ng-leg-bet"></i>Bet / hope</span></div>`;
  const karten = KARTEN.map(([id, t, l], j) => { const n = by(id); return `<div class="ng-nc${j === 0 ? ' on' : ''}"><div class="ng-nc-t"><i style="background:${fill(n.k)};border-color:${n.k === 'bet' ? C.blue2 : fill(n.k)}"></i><b>${t}</b></div><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul><div class="ng-nc-m"><i>${ART[n.k]} · <b>${n.p} %</b> priced</i></div></div>`; }).join('');
  return `<div class="ab-tile ng-karte" id="ngBox">
    <div class="ab-tile-hd"><span class="ab-tile-t">Market map</span>${info || ''}</div>
    <div class="ng-leiste"><span class="zp ng-seg" role="group" aria-label="Variant">${V.map((x, i) => knopf(i + 1)).join('')}</span><span class="ng-gr"><b>1–5</b> charts · <b>6–10</b> mind maps · <i>example content, preview only</i></span></div>
    <div class="ng-kopf"><span class="ng-tag">${v.tag}</span><b class="ng-ti">${v.titel}</b></div>
    <div class="ng-sub">${v.sub}</div>
    <div class="ng-scroll">${v.svg}</div>
    ${leg}
    <div class="ng-nc-hd"><b>Note cards</b> · <i>the graphic shows only the titles · each title = one card</i></div>
    <div class="ng-ncs">${karten}</div>
  </div>`;
}
function ngWahl(i) {
  const n = Math.max(1, Math.min(10, +i || 1)); _wahl = n;
  const alt = document.getElementById('ngBox'); if (!alt) return;
  const t = document.createElement('div'); t.innerHTML = ngHtml(_info); alt.replaceWith(t.firstElementChild);
}
export const NG_WINDOW = { ngWahl };
Object.assign(window, { ngWahl });
