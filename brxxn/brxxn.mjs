#!/usr/bin/env node
// Brxxn — Register-Werkzeug. Einzige Stelle, die register.json ändert. Regeln: brxxn/REGELN.md
// Aufruf: node brxxn/brxxn.mjs <befehl> [...]  (Datum für Tests: BRXXN_HEUTE=2027-01-05)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATEI = process.env.BRXXN_REGISTER || path.join(path.dirname(fileURLToPath(import.meta.url)), 'register.json');
const heute = () => process.env.BRXXN_HEUTE || new Date().toISOString().slice(0, 10);
const plusTage = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const lesen = () => JSON.parse(fs.readFileSync(DATEI, 'utf8'));
const fehler = (m) => { console.error('FEHLER: ' + m); process.exit(1); };
function schreiben(r, ereignis) {
  if (ereignis) r.verlauf.push({ datum: heute(), ereignis });
  r.stand = heute();
  const p = pruefe(r);
  if (p.length) fehler('Register wäre ungültig:\n- ' + p.join('\n- '));
  fs.writeFileSync(DATEI, JSON.stringify(r, null, 2) + '\n');
  if (ereignis) console.log(ereignis);
}
const summe = (l) => (l || []).filter((e) => e.bestaetigt).reduce((s, e) => s + e.betrag, 0);
const netto = (w) => Math.round((summe(w.einnahmen) - summe(w.kosten)) * 100) / 100;
const lebend = (r) => r.worker.filter((w) => w.status !== 'geloescht');
const finde = (r, id) => r.worker.find((w) => w.id === id) || fehler('Worker ' + id + ' unbekannt');
const findeBund = (r, id) => r.buende.find((b) => b.id === id) || fehler('Bund ' + id + ' unbekannt');
const offeneRunde = (b) => b.runden[b.runden.length - 1];
const flag = (args, n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; };

function pruefe(r) {
  const p = [];
  const ids = new Set();
  for (const w of r.worker) {
    if (ids.has(w.id)) p.push('doppelte ID ' + w.id);
    ids.add(w.id);
    if (!['aktiv', 'profitabel', 'geloescht'].includes(w.status)) p.push(w.id + ': Status ' + w.status);
    for (const e of [...(w.einnahmen || []), ...(w.kosten || [])]) {
      if (typeof e.betrag !== 'number' || !(e.betrag > 0)) p.push(w.id + ': Betrag muss > 0 sein');
      if (e.bestaetigt && !e.beleg) p.push(w.id + ': bestätigter Eintrag ohne Beleg');
    }
    if (w.status === 'profitabel' && netto(w) <= 0) p.push(w.id + ': profitabel ohne verifizierten Netto-Ertrag');
    if (w.status === 'geloescht' && !w.geloescht) p.push(w.id + ': gelöscht ohne Datum/Grund');
  }
  const aktiv = lebend(r).filter((w) => w.status === 'aktiv').length;
  if (aktiv > r.einstellungen.max_worker) p.push('mehr aktive Worker (' + aktiv + ') als max_worker');
  for (const b of r.buende) {
    if (b.gruender.length < r.einstellungen.min_bund) p.push(b.id + ': weniger als ' + r.einstellungen.min_bund + ' Gründer');
    for (const id of b.mitglieder) {
      const w = r.worker.find((x) => x.id === id);
      if (!w) p.push(b.id + ': Mitglied ' + id + ' unbekannt');
      else if (w.status === 'geloescht') p.push(b.id + ': gelöschtes Mitglied ' + id);
      else if (w.bund !== b.id) p.push(b.id + ': ' + id + ' verweist nicht auf den Bund');
    }
    for (const rd of b.runden) for (const [von, s] of Object.entries(rd.stimmen)) {
      if (von === s.gegen) p.push(b.id + ': Selbstwahl von ' + von);
      if (!rd.teilnehmer.includes(von) || !rd.teilnehmer.includes(s.gegen)) p.push(b.id + ': Stimme außerhalb der Runde (' + von + ')');
      if (!s.grund) p.push(b.id + ': Stimme ohne Begründung (' + von + ')');
    }
  }
  return p;
}

const befehle = {
  status(r) {
    console.log('Stand ' + r.stand + ' · Koordinator-Session: ' + (r.koordinator.session_id || '—'));
    for (const w of r.worker) {
      const tage = w.frist ? Math.round((new Date(w.frist) - new Date(heute())) / 864e5) : null;
      console.log([w.id.padEnd(6), w.status.padEnd(10), ('netto ' + netto(w).toFixed(2) + ' €').padEnd(18),
        w.status === 'aktiv' ? 'Frist ' + w.frist + ' (' + tage + ' T)' : '', w.bund ? 'Bund ' + w.bund : '', '· ' + w.auftrag].join(' '));
    }
    for (const b of r.buende) { const rd = offeneRunde(b); console.log(b.id + ': ' + b.mitglieder.join(', ') + (rd && !rd.ergebnis ? ' · Abstimmung ab ' + rd.abstimmung_ab : '')); }
    const offen = r.freigaben.filter((f) => f.status === 'offen');
    if (offen.length) console.log('Offene Freigaben: ' + offen.map((f) => f.id + ' (' + f.von + ') ' + f.was).join(' | '));
  },
  pruefen(r) { const p = pruefe(r); if (p.length) fehler(p.join('\n- ')); console.log('Register gültig.'); },
  neu(r, a) {
    const auftrag = flag(a, 'auftrag') || fehler('--auftrag fehlt');
    if (lebend(r).filter((w) => w.status === 'aktiv').length >= r.einstellungen.max_worker) fehler('max_worker erreicht');
    const id = 'W-' + String(r.worker.length + 1).padStart(3, '0');
    r.worker.push({ id, session_id: null, auftrag, start: heute(), frist: plusTage(heute(), r.einstellungen.frist_tage), status: 'aktiv', bund: null, einnahmen: [], kosten: [] });
    schreiben(r, id + ' erschaffen, Frist ' + plusTage(heute(), r.einstellungen.frist_tage) + ': ' + auftrag);
  },
  session(r, [id, sid]) { if (id === 'koordinator') r.koordinator.session_id = sid; else finde(r, id).session_id = sid; schreiben(r, id + ' Session ' + sid); },
  einnahme(r, a) { buchen(r, a, 'einnahmen'); },
  kosten(r, a) { buchen(r, a, 'kosten'); },
  faellig(r) {
    const f = lebend(r).filter((w) => w.status === 'aktiv' && w.frist < heute() && netto(w) <= 0);
    console.log(f.length ? 'Zu löschen (Frist ohne verifizierten Ertrag): ' + f.map((w) => w.id + ' (Frist ' + w.frist + ')').join(', ') : 'Nichts fällig.');
  },
  bund(r) {
    const frei = lebend(r).filter((w) => w.status === 'profitabel' && !w.bund);
    const offen = r.buende.find((b) => b.mitglieder.length > 0);
    if (offen && frei.length) { // Beitritt → neue Runde
      for (const w of frei) { w.bund = offen.id; offen.mitglieder.push(w.id); }
      offen.runden.push(neueRunde(r, offen.mitglieder));
      return schreiben(r, frei.map((w) => w.id).join(', ') + ' treten ' + offen.id + ' bei → neue Runde, Abstimmung ab ' + offeneRunde(offen).abstimmung_ab);
    }
    if (frei.length < r.einstellungen.min_bund) return console.log('Kein Bund: ' + frei.length + ' profitable ohne Bund (mindestens ' + r.einstellungen.min_bund + ').');
    const id = 'B-' + String(r.buende.length + 1).padStart(3, '0');
    const m = frei.map((w) => w.id);
    frei.forEach((w) => (w.bund = id));
    r.buende.push({ id, gruender: m, mitglieder: [...m], start: heute(), runden: [neueRunde(r, m)] });
    schreiben(r, id + ' gebildet aus ' + m.join(', ') + ', Abstimmung ab ' + plusTage(heute(), r.einstellungen.beratung_tage));
  },
  stimme(r, [bid, von, gegen, grund]) {
    const rd = offeneRunde(findeBund(r, bid));
    if (!rd || rd.ergebnis) fehler('keine offene Runde');
    if (heute() < rd.abstimmung_ab) fehler('Beratung läuft bis ' + rd.abstimmung_ab);
    rd.stimmen[von] = { gegen, grund, datum: heute() };
    schreiben(r, bid + ': Stimme von ' + von);
  },
  auszaehlen(r, [bid]) {
    const b = findeBund(r, bid); const rd = offeneRunde(b);
    if (!rd || rd.ergebnis) fehler('keine offene Runde');
    const fehlt = rd.teilnehmer.filter((id) => !rd.stimmen[id] && r.worker.find((w) => w.id === id).status !== 'geloescht');
    if (fehlt.length) fehler('Stimmen fehlen: ' + fehlt.join(', '));
    const n = {}; rd.teilnehmer.forEach((id) => (n[id] = 0));
    Object.values(rd.stimmen).forEach((s) => n[s.gegen]++);
    const rang = rd.teilnehmer.map((id) => ({ id, stimmen: n[id], netto: netto(finde(r, id)), beitritt: rd.teilnehmer.indexOf(id) }))
      .sort((x, y) => y.stimmen - x.stimmen || x.netto - y.netto || y.beitritt - x.beitritt);
    rd.ergebnis = { geloescht: rang[0].id, auszaehlung: n, datum: heute() };
    console.log('Auszählung: ' + rang.map((x) => x.id + '=' + x.stimmen).join(', ') + ' → ' + rang[0].id + ' wird gelöscht (Abschlussbericht, dann archive_session + loeschen).');
    schreiben(r, bid + ': Abstimmung → ' + rang[0].id + ' wird gelöscht');
  },
  loeschen(r, a) {
    const w = finde(r, a[0]); const grund = flag(a, 'grund') || fehler('--grund fehlt');
    if (w.status === 'geloescht') fehler(w.id + ' ist schon gelöscht');
    if (!fs.existsSync(path.join(path.dirname(DATEI), 'wissen', w.id + '.md')) && !a.includes('--ohne-bericht')) fehler('Abschlussbericht wissen/' + w.id + '.md fehlt (Notfall: --ohne-bericht)');
    w.status = 'geloescht'; w.geloescht = { datum: heute(), grund };
    if (w.bund) { const b = findeBund(r, w.bund); b.mitglieder = b.mitglieder.filter((x) => x !== w.id); }
    schreiben(r, w.id + ' gelöscht: ' + grund + ' → neuen Worker erschaffen');
  },
  freigabe(r, [von, was]) { const id = 'F-' + String(r.freigaben.length + 1).padStart(3, '0'); r.freigaben.push({ id, von, was, datum: heute(), status: 'offen' }); schreiben(r, id + ' offen: ' + was); },
  entscheid(r, [fid, status]) { const f = r.freigaben.find((x) => x.id === fid) || fehler('unbekannt'); if (!['ja', 'nein'].includes(status)) fehler('ja|nein'); f.status = status; schreiben(r, fid + ' → ' + status); },
};
function neueRunde(r, teilnehmer) { return { start: heute(), abstimmung_ab: plusTage(heute(), r.einstellungen.beratung_tage), teilnehmer: [...teilnehmer], stimmen: {}, ergebnis: null }; }
function buchen(r, a, feld) {
  const w = finde(r, a[0]); const betrag = Number(a[1]); const beleg = a[2];
  if (!(betrag > 0)) fehler('Betrag > 0 nötig');
  if (!a.includes('--bestaetigt')) fehler('nur mit --bestaetigt (Nutzer hat den Beleg bestätigt) — sonst zählt es nicht');
  w[feld].push({ datum: heute(), betrag, beleg, bestaetigt: true });
  if (w.status === 'aktiv' && netto(w) > 0) w.status = 'profitabel';
  if (w.status === 'profitabel' && netto(w) <= 0) w.status = 'aktiv';
  schreiben(r, w.id + ' ' + feld + ' ' + betrag + ' € (' + beleg + ') → netto ' + netto(w) + ' €, ' + w.status);
}

const [cmd, ...args] = process.argv.slice(2);
if (!befehle[cmd]) { console.log('Befehle: ' + Object.keys(befehle).join(', ')); process.exit(cmd ? 1 : 0); }
befehle[cmd](lesen(), args);
