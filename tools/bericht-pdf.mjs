// ── BERICHT ALS PDF (942) ──
// Nutzer 2026-12-18: "das als PDF-Datei direkt runterzuladen ... klassisch eine PDF-Datei mehrere Seiten haben und auf
// jeder Seite einheitliches Design mit dem Logo".
//
// Druckt DIESELBE Ansicht wie das Fenster in der App (js/berichte.js dokHtml im Druckmodus berDruckSeite) mit Chromium
// zu A4: Kopfzeile mit Wortmarke FX Analyst Pro + Berichtsart/Zeitraum, Fusszeile mit Titel und Seite n / N - auf jeder
// Seite gleich. Ergebnis reports/<id>.pdf + "pdf": {seiten, kb} im Eintrag von reports/index.json (die App zeigt den
// Download-Knopf nur, wenn die Datei gebaut ist).
//   node tools/bericht-pdf.mjs <id> [<id> ...]     einzelne Berichte
//   node tools/bericht-pdf.mjs --alle              alle Berichte aus reports/index.json
// Laeuft automatisch am Ende von tools/bericht.mjs. Braucht Playwright + Chromium (in den Cloud-Sitzungen vorhanden).
import fs from 'fs';
import path from 'path';
import http from 'http';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const IDX = path.join(ROOT, 'reports/index.json');
const idx = JSON.parse(fs.readFileSync(IDX, 'utf8'));
let ids = process.argv.slice(2);
if (ids.includes('--alle')) ids = idx.berichte.map(b => b.id);
if (!ids.length) { console.error('Aufruf: node tools/bericht-pdf.mjs <id> | --alle'); process.exit(1); }

// kleiner statischer Server: ES-Module laufen nicht ueber file://
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, a) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; }
  a.writeHead(200, { 'Content-Type': TYP[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Kopf: Wortmarke wie in der App (FX schwer + kursiv in Blau, ANALYST PRO in Navy auf weiss), Verlaufslinie wie der
// Seitenkopf der App (2 px). Chromium zeichnet die Vorlage ohne App-CSS - darum alles inline.
const kopf = m => `<div style="width:100%;margin:0 15mm;font-family:Inter,'Segoe UI',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact">
  <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:5px">
    <span style="display:flex;align-items:center;gap:6px;text-transform:uppercase"><span style="font-size:15px;font-weight:900;font-style:italic;color:#1687F7;letter-spacing:-.4px">FX</span><span style="font-size:9.5px;font-weight:800;color:#0D1A2F;letter-spacing:.7px">Analyst Pro</span></span>
    <span style="font-size:8.5px;font-weight:700;color:#444E65;text-transform:uppercase;letter-spacing:.06em">${esc(m.typ)} · ${esc(m.spanne)}</span>
  </div>
  <div style="height:2px;border-radius:2px;background:linear-gradient(90deg,#128DFF 0%,#7250B8 50%,#1F7F9E 100%)"></div>
</div>`;
const fuss = m => `<div style="width:100%;margin:0 15mm;display:flex;justify-content:space-between;gap:12px;font-family:Inter,'Segoe UI',Arial,sans-serif;font-size:8px;color:#515C74;border-top:1px solid #C9D6E8;padding-top:5px">
  <span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:75%"><b style="color:#141B2E">FX Analyst Pro</b> · ${esc(m.titel)}</span>
  <span style="white-space:nowrap">Page <span class="pageNumber"></span> / <span class="totalPages"></span></span>
</div>`;

const { chromium } = require(process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright');
const b = await chromium.launch();
let fehler = 0;
try {
  const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
  // Feeds von aussen werden nicht gebraucht - nur Dateien dieses Repos
  await p.route(u => !u.href.startsWith(`http://127.0.0.1:${port}/`), r => r.abort());
  await p.addInitScript(() => { try { sessionStorage.setItem('fxpro_unlocked', '1'); localStorage.setItem('fxpro_help_seen', '1'); localStorage.setItem('fxpro_intro_anim_enabled', '0'); } catch (e) { } });
  await p.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof window.berDruckSeite === 'function', null, { timeout: 60000 });
  await p.emulateMedia({ media: 'print' });
  for (const id of ids) {
    try {
      const m = await p.evaluate(id => window.berDruckSeite(id), id);
      await p.evaluate(() => document.fonts.ready);
      const ziel = path.join(ROOT, 'reports', id + '.pdf');
      await p.pdf({ path: ziel, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: kopf(m), footerTemplate: fuss(m),
        margin: { top: '20mm', bottom: '16mm', left: '15mm', right: '15mm' } });
      const roh = fs.readFileSync(ziel, 'latin1');
      const seiten = (roh.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
      if (!seiten) throw new Error('PDF ohne Seiten');
      const e = idx.berichte.find(x => x.id === id); if (e) e.pdf = { seiten, kb: Math.round(fs.statSync(ziel).size / 1024) };
      console.log(`[bericht-pdf] ${id}: ${seiten} Seite(n), ${Math.round(fs.statSync(ziel).size / 1024)} KB`);
    } catch (e) { fehler++; console.error(`[bericht-pdf] FEHLER ${id}: ${e && e.message || e}`); }
  }
} finally { await b.close(); srv.close(); }
fs.writeFileSync(IDX, JSON.stringify(idx, null, 1));
if (fehler) process.exit(2);
