#!/usr/bin/env node
// ══ CHART-MARKER BAUEN (Nutzer 2026-12-17, VERSION-CHECK-931) ═══════════════════════════════════════
// Nutzer: "die Marker in einer eigenen Datei speichern mit einer festen Struktur und erst laden, wenn der
// passende Chart geoeffnet wird" + Ebenen "Grob ... Detailliert ... Mittel, ungefaehr alle 4 Tage ein Marker"
// + "Treiber, die mehrere Waehrungen bewegen, als einen Marker" (z. B. Risk-on: AUD/NZD hoch, JPY/CHF runter).
//
// Quelle (von Hand / Routine):  markers/quelle/*.json  -> { "events": [ ... ] }
//   Einzel-Marker:  { id, a:'AUD', d:'YYYY-MM-DD', bis?, b:'bull'|'bear'|'neu', st, t, p:[...], src }
//   Gruppen-Marker: { id, g:'Risk-on', a:{ AUD:'bull', NZD:'bull', JPY:'bear', ... }, d, bis?, st, t, p, src }
//   st = 'grob' (Wochen-Moves, meist mit bis) | 'mittel' (~ alle 4 Tage) | 'detail' (taeglich)
// Ausgabe (von der App gelesen):  markers/<ASSET>.json + markers/index.json
//   Gruppen-Marker stehen in JEDER Datei ihrer Mitglieder (eigene Id <id>_<ASSET>, eigene Richtung, Feld grp),
//   damit jede Datei fuer sich reicht - ein Chart laedt genau eine Datei (Paar: zwei).
// Bricht ab (nichts wird geschrieben), wenn: Id doppelt, Datum/Ebene/Richtung ungueltig, Quelle fehlt,
// Paar-Vergleich im Text (Nutzer 2026-12-02, ausser USD selbst), mehr als 2 Marker je Asset/Tag/Ebene.
//
//   node tools/marker.mjs            bauen
//   node tools/marker.mjs --pruef    nur pruefen (kein Schreiben)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'markers'), QDIR = path.join(DIR, 'quelle');
const PRUEF = process.argv.includes('--pruef');
const STUFEN = ['grob', 'mittel', 'detail'], BIAS = ['bull', 'bear', 'neu'];
const DATUM = /^\d{4}-\d{2}-\d{2}$/, ASSET = /^[A-Z0-9]{2,12}$/;
const PAAR = /\b[A-Z]{3}\/[A-Z]{3}\b|\bvs\.? USD\b|US cents|against the (US )?dollar/i;
const PFEIL = { bull: '▲', bear: '▼', neu: '■' };

export function bauen(quellen) {
  const F = [], ids = new Set(), je = new Map(), tag = new Map();
  const dazu = (A, e) => { if (!je.has(A)) je.set(A, []); je.get(A).push(e);
    const k = A + '|' + e.d + '|' + e.st; tag.set(k, (tag.get(k) || 0) + 1); };
  for (const [datei, evs] of quellen) evs.forEach((e, i) => {
    const wo = `${datei}#${i}${e && e.id ? ' ' + e.id : ''}`;
    if (!e || typeof e !== 'object') return F.push(wo + ': kein Objekt');
    if (!e.id || !/^[A-Za-z0-9_.-]+$/.test(e.id)) F.push(wo + ': Id fehlt/ungueltig');
    else if (ids.has(e.id)) F.push(wo + ': Id doppelt'); else ids.add(e.id);
    if (!DATUM.test(e.d || '')) F.push(wo + ': Datum d ungueltig');
    if (e.bis != null && !(DATUM.test(e.bis) && e.bis > e.d)) F.push(wo + ': bis ungueltig oder nicht nach d');
    if (!STUFEN.includes(e.st)) F.push(wo + `: Ebene st fehlt (${STUFEN.join('/')})`);
    if (!String(e.t || '').trim()) F.push(wo + ': Titel t fehlt');
    if (!String(e.src || '').trim()) F.push(wo + ': Quelle src fehlt');
    if (e.p != null && !Array.isArray(e.p)) F.push(wo + ': p ist keine Liste');
    const text = [e.t, ...(e.p || [])].join(' ');
    const basis = { d: e.d, st: e.st, t: String(e.t || ''), p: (e.p || []).map(String), src: String(e.src || '') };
    if (e.bis) basis.bis = e.bis;
    if (e.a && typeof e.a === 'object') {
      const m = Object.entries(e.a);
      if (!String(e.g || '').trim()) F.push(wo + ': Gruppen-Marker ohne Namen g');
      if (m.length < 2) F.push(wo + ': Gruppe braucht mindestens 2 Assets');
      if (PAAR.test(text)) F.push(wo + `: Paar-Vergleich im Text "${text}"`);
      const zeile = m.map(([A, b]) => A + ' ' + (PFEIL[b] || '?')).join(' · ');
      m.forEach(([A, b]) => {
        if (!ASSET.test(A)) F.push(wo + `: Asset ${A} ungueltig`);
        if (!BIAS.includes(b)) F.push(wo + `: Richtung ${A}=${b} ungueltig`);
        dazu(A, Object.assign({ id: e.id + '_' + A, a: A, b, grp: e.id, g: String(e.g) }, basis, { p: [...basis.p, 'Same driver: ' + zeile] }));
      });
    } else {
      if (!ASSET.test(e.a || '')) F.push(wo + ': Asset a fehlt/ungueltig');
      if (!BIAS.includes(e.b)) F.push(wo + ': Richtung b ungueltig');
      if (PAAR.test(text) && e.a !== 'USD') F.push(wo + `: Paar-Vergleich im Text "${text}"`);
      dazu(e.a, Object.assign({ id: e.id, a: e.a, b: e.b }, basis));
    }
  });
  // Nutzer: "zwei Marker an einem Tag ist auch moeglich" - mehr nicht
  tag.forEach((n, k) => { if (n > 2) F.push(`${k}: ${n} Marker an einem Tag (max. 2 je Asset und Ebene)`); });
  je.forEach(l => l.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : x.id < y.id ? -1 : 1));
  return { F, je };
}

function quellenLesen() {
  if (!fs.existsSync(QDIR)) return [];
  return fs.readdirSync(QDIR).filter(f => f.endsWith('.json')).sort().map(f => {
    const j = JSON.parse(fs.readFileSync(path.join(QDIR, f), 'utf8'));
    return [f, Array.isArray(j.events) ? j.events : []];
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { F, je } = bauen(quellenLesen());
  if (F.length) { console.error('marker: ' + F.length + ' Fehler - nichts geschrieben\n  ' + F.slice(0, 30).join('\n  ')); process.exit(1); }
  const stand = [...je.values()].flat().reduce((m, e) => (e.bis || e.d) > m ? (e.bis || e.d) : m, '');
  if (PRUEF) { console.log(`marker --pruef: ok (${[...je.values()].flat().length} Marker in ${je.size} Assets)`); process.exit(0); }
  const index = { v: 1, stand, regel: 'Je Asset eine Datei, geladen erst beim Oeffnen des Charts. st = grob | mittel | detail. Gebaut von tools/marker.mjs aus markers/quelle/.', assets: {} };
  const alt = new Set(fs.readdirSync(DIR).filter(f => /^[A-Z0-9]+\.json$/.test(f)));
  [...je.keys()].sort().forEach(A => {
    const ev = je.get(A), n = { grob: 0, mittel: 0, detail: 0 }; ev.forEach(e => n[e.st]++);
    index.assets[A] = n;
    fs.writeFileSync(path.join(DIR, A + '.json'), JSON.stringify({ v: 1, asset: A, events: ev }, null, 1) + '\n');
    alt.delete(A + '.json');
  });
  alt.forEach(f => fs.unlinkSync(path.join(DIR, f)));   // Asset ohne Marker mehr -> Datei weg
  fs.writeFileSync(path.join(DIR, 'index.json'), JSON.stringify(index, null, 1) + '\n');
  console.log(`marker: ${[...je.values()].flat().length} Marker in ${je.size} Dateien geschrieben (Stand ${stand})`);
}
