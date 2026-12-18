// ── VORSCHLAEGE FUER DIE CENTRAL-BANK-KARTE SAMMELN (944) ──
// Nutzer 2026-12-18: "Punkt 1 kannst du umsetzen und hol das auch nach für alle letzten Notenbanksitzungen" (Punkt 1 =
// Central-bank-Karte nach Sitzung/Protokoll/Rede automatisch mit Stichpunkten je Saeule vorbefuellen, per Klick uebernehmen).
//
// Quelle sind die GEBAUTEN Berichte (reports/<id>.json): jeder Zentralbank-Block mit `sitzung` + `vorschlaege` (Ids vom
// Builder, belegt durch die Quellen des Blocks). Reden/Protokolle stehen dort als eigener Block derselben Waehrung mit
// `sitzung` = Tag des letzten Entscheids - sie landen in derselben Sitzung. Kein eigener Text hier, keine Zahl erfunden.
// Ergebnis: zb_vorschlaege.json { stand, ccy: { USD: [ { m, bank, entscheid, berichte:[id], q:[{t,s,u,d}], v:[{id,s,b,t}] } ] } }
// neueste Sitzung zuerst. Die App laedt die Datei erst, wenn eine Central-bank-Karte gezeichnet wird.
//   node tools/zb-vorschlaege.mjs        (laeuft automatisch am Ende von tools/bericht.mjs)
import fs from 'fs';
const dateien = fs.readdirSync('reports').filter(f => /^\d{4}-\d{2}-\d{2}-[a-z]+\.json$/.test(f)).sort();
const ccy = {};
for (const f of dateien) {
  let r; try { r = JSON.parse(fs.readFileSync('reports/' + f, 'utf8')); } catch (e) { continue; }
  for (const z of r.zentralbanken || []) {
    if (!z.ccy || !/^\d{4}-\d{2}-\d{2}$/.test(z.sitzung || '') || !(z.vorschlaege || []).length) continue;
    const liste = ccy[z.ccy] || (ccy[z.ccy] = []);
    let s = liste.find(x => x.m === z.sitzung);
    if (!s) { s = { m: z.sitzung, bank: '', entscheid: '', berichte: [], q: [], v: [] }; liste.push(s); }
    // Der Entscheid-Block (kein "speakers"/"minutes" im Namen) gibt Bank + Entscheid vor
    const istRede = /speaker|minutes|speech|testimony/i.test(z.bank);
    if (!s.bank || (!istRede && /speaker|minutes|speech|testimony/i.test(s.bank))) { s.bank = z.bank; s.entscheid = z.entscheid || ''; }
    if (!s.berichte.includes(r.id)) s.berichte.push(r.id);
    (z.q || []).slice(0, 3).forEach(q => { if (q && q.u && !s.q.some(x => x.u === q.u)) s.q.push({ t: q.t, s: q.s, u: q.u, d: q.d }); });
    z.vorschlaege.forEach(v => { if (!s.v.some(x => x.id === v.id)) s.v.push({ id: v.id, s: v.s, b: v.b, t: v.t, von: istRede ? z.bank : '' }); });
  }
}
Object.values(ccy).forEach(l => l.sort((a, b) => b.m.localeCompare(a.m)));
const out = { stand: new Date().toISOString(), ccy };
fs.writeFileSync('zb_vorschlaege.json', JSON.stringify(out));
const n = Object.values(ccy).reduce((s, l) => s + l.reduce((t, x) => t + x.v.length, 0), 0);
console.log(`[zb-vorschlaege] ${Object.keys(ccy).length} Banken, ${Object.values(ccy).reduce((s, l) => s + l.length, 0)} Sitzungen, ${n} Vorschlaege`);
