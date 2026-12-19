// ══ PLATZ-AUDIT (949, Nutzer 2026-12-19) ═══════════════════════════════════════════════════════════════════
// "Die KI soll einmal durch die Webseite gehen und freie Zeilen finden oder Verbesserungen vorschlagen, dass man
// Woerter woanders hinschreibt, sodass diese Zeilen geschlossen werden oder man mehr Platz spart. Generell auch
// Schwaechen herausfinden." Misst jede Seite + Asset-Seiten bei 1440/820/390 px:
//   W  Witwe: mehrzeiliger Text, dessen letzte Zeile nur ein Wort traegt (< 18 % der Breite)
//   Z  zusammenlegbar: zwei aufeinanderfolgende einzeilige Geschwister, die zusammen in eine Zeile passen
//   L  leerer Raum: Karte mit > 90 px freier Hoehe unter dem letzten Inhalt
//   A  abgeschnitten: Text mit overflow hidden/ellipsis, scrollWidth > clientWidth
//   D  doppelt: gleiches Wort zweimal direkt hintereinander in einer Zeile ("USD USD")
// Aufruf: node tools/platz-audit.mjs [--json datei]   (Testserver auf Port 8935)
import {createRequire} from 'module';const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW_PATH||'/opt/node22/lib/node_modules/playwright');
const {wartenBisDatenDa}=require('../check/warten.js');
import fs from 'fs';
const PORT=process.env.PORT||8935;
const SEITEN=['dash','cal','reports','notiz','chk','journal','gameplan','trends','cot','sent','seas','data','rate','carry','mx','regime','news','econ','charts'];
const ASSETS=['EUR','GOLD','NVDA','SP500'];
const out=[];
const messen=()=>{
  const F=[],vis=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05;};
  const pfad=e=>{const t=[];let x=e;for(let i=0;i<4&&x&&x!==document.body;i++){t.unshift(x.id?'#'+x.id:(x.className&&typeof x.className==='string'?'.'+x.className.trim().split(/\s+/).slice(0,2).join('.'):x.tagName.toLowerCase()));if(x.id)break;x=x.parentElement;}return t.join(' > ');};
  const root=[...document.querySelectorAll('.pc')].find(p=>p.style.display!=='none')||document.body;
  const txt=e=>(e.innerText||'').replace(/\s+/g,' ').trim();
  // W: Witwen
  root.querySelectorAll('p,li,span,div,b,i,a,button,td,th,h3,h4').forEach(e=>{
    if(!vis(e)||e.children.length>3)return;const t=txt(e);if(t.length<25||t.length>400)return;
    const tn=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());if(!tn.length)return;
    const last=tn[tn.length-1],rg=document.createRange();rg.selectNodeContents(e);const rects=[...rg.getClientRects()].filter(r=>r.width>1);
    if(rects.length<2)return;const lines={};rects.forEach(r=>{const k=Math.round(r.top/4);lines[k]=lines[k]||{l:r.left,r:r.right};lines[k].l=Math.min(lines[k].l,r.left);lines[k].r=Math.max(lines[k].r,r.right);});
    const ks=Object.keys(lines).map(Number).sort((a,b)=>a-b);if(ks.length<2)return;
    const L=lines[ks[ks.length-1]],w=e.getBoundingClientRect().width,lw=L.r-L.l;
    const lastWord=t.split(' ').pop();
    if(lw<w*0.18&&!/\s/.test(t.slice(-Math.max(3,lastWord.length+1)).trim()))F.push({k:'W',p:pfad(e),t:t.slice(-60),info:`last line ${Math.round(lw)} of ${Math.round(w)} px, ${ks.length} lines`});
  });
  // Z: zusammenlegbare Geschwister (beide einzeilig, gleicher Elternblock, Spalten-Layout)
  root.querySelectorAll('div,section').forEach(par=>{
    if(!vis(par))return;const s=getComputedStyle(par);const col=s.display==='block'||(s.display.includes('flex')&&s.flexDirection==='column')||(s.display.includes('grid')&&s.gridTemplateColumns.split(' ').length===1);
    if(!col)return;const kids=[...par.children].filter(vis);const pw=par.getBoundingClientRect().width;if(pw<200)return;
    for(let i=0;i+1<kids.length;i++){const a=kids[i],b=kids[i+1];const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();
      if(ra.height>30||rb.height>30||ra.height<10||rb.height<10)continue;
      const sa=getComputedStyle(a),sb=getComputedStyle(b);
      if(/^inline/.test(sa.display)&&sa.display!=='inline-flex'&&sa.display!=='inline-block'||/^inline$/.test(sb.display))continue;   // stehen ohnehin in einer Zeile
      if(/absolute|fixed/.test(sa.position)||/absolute|fixed/.test(sb.position))continue;   // Achsen, Overlays
      if(rb.top<ra.bottom-2)continue;   // schon nebeneinander
      const wa=inhaltBreite(a),wb=inhaltBreite(b);if(!wa||!wb)continue;
      if(wa+wb+24<pw*0.85&&txt(a)&&txt(b)&&!a.matches('button,input,select')&&!b.matches('button,input,select'))F.push({k:'Z',p:pfad(a),t:txt(a).slice(0,40)+' ┃ '+txt(b).slice(0,40),info:`${Math.round(wa)}+${Math.round(wb)} px content in ${Math.round(pw)} px, saves ${Math.round(Math.min(ra.height,rb.height))} px`});}
  });
  function inhaltBreite(e){const rg=document.createRange();rg.selectNodeContents(e);const r=[...rg.getClientRects()].filter(x=>x.width>1);if(!r.length)return 0;const tops=new Set(r.map(x=>Math.round(x.top/4)));if(tops.size>1)return 0;return Math.max(...r.map(x=>x.right))-Math.min(...r.map(x=>x.left));}
  // L: leerer Raum in Karten
  root.querySelectorAll('.ab-tile,.ab-ntile,.ngp-karte,.db-sek,.dx-sek,.card,.rep-karte').forEach(c=>{
    if(!vis(c))return;const r=c.getBoundingClientRect();let unten=r.top;
    c.querySelectorAll('*').forEach(x=>{if(!vis(x)||x.children.length)return;const q=x.getBoundingClientRect();if(q.bottom<=r.bottom+1)unten=Math.max(unten,q.bottom);});
    const frei=r.bottom-unten;if(frei>90)F.push({k:'L',p:pfad(c),t:txt(c.querySelector('.ab-tile-t,.ngp-kt,h3,.db-t')||c).slice(0,40),info:`${Math.round(frei)} px empty below content (card ${Math.round(r.height)} px)`});
  });
  // A: abgeschnitten
  root.querySelectorAll('*').forEach(e=>{if(!vis(e)||e.children.length>1)return;const s=getComputedStyle(e);
    if((s.textOverflow==='ellipsis'||s.overflow==='hidden'||s.overflowX==='hidden')&&e.scrollWidth>e.clientWidth+2&&txt(e).length>2&&e.clientWidth>0)F.push({k:'A',p:pfad(e),t:txt(e).slice(0,60),info:`${e.scrollWidth} > ${e.clientWidth} px`});});
  // D: doppelte Woerter
  root.querySelectorAll('div,span,td,button,a').forEach(e=>{if(!vis(e)||e.children.length>4)return;const t=txt(e);const m=t.match(/\b([A-Za-z]{2,})\s+\1\b/);
    if(m&&t.length<80&&e.getBoundingClientRect().height<40)F.push({k:'D',p:pfad(e),t:t.slice(0,60),info:`"${m[0]}"`});});
  // eindeutig je Pfad+Art
  const seen=new Set();return F.filter(f=>{const k=f.k+f.p+f.t;if(seen.has(k))return false;seen.add(k);return true;});
};
(async()=>{
  const b=await chromium.launch();
  for(const W of [1440,820,390]){
    const ctx=await b.newContext({viewport:{width:W,height:W<500?844:900},serviceWorkers:'block'});
    const p=await ctx.newPage();
    await p.addInitScript(()=>{try{localStorage.setItem('fxpro_help_seen','1');localStorage.setItem('fxpro_intro_anim_enabled','0');}catch(e){}});
    await p.goto('http://127.0.0.1:'+PORT+'/index.html');await wartenBisDatenDa(p);await p.waitForTimeout(2500);
    await p.evaluate(()=>{['lockScreen','introOv'].forEach(x=>{const e=document.getElementById(x);if(e)e.remove();});});
    const ziele=[...SEITEN.map(s=>['tab',s]),...ASSETS.map(a=>['sym',a])];
    for(const [art,id] of ziele){
      try{
        await p.evaluate(([art,id])=>{document.querySelectorAll('.ov').forEach(x=>{x.style.display='none';});if(art==='tab')showTab(id);else gotoSym(id);},[art,id]);
        await p.waitForTimeout(1600);
        const f=await p.evaluate(messen);f.forEach(x=>out.push(Object.assign({w:W,seite:art==='tab'?id:'asset:'+id},x)));
      }catch(e){out.push({w:W,seite:id,k:'ERR',p:'',t:String(e.message).slice(0,80),info:''});}
    }
    await ctx.close();
  }
  await b.close();
  const i=process.argv.indexOf('--json');if(i>0)fs.writeFileSync(process.argv[i+1],JSON.stringify(out,null,1));
  const z={};out.forEach(x=>{z[x.k]=(z[x.k]||0)+1;});console.log('Befunde je Art:',JSON.stringify(z));
})();
