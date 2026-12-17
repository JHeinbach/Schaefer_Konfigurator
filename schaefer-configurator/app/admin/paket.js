/* =====================================================================
   Admin – Produktordner hochladen
   ---------------------------------------------------------------------
   Ablauf: Ordner, ZIP oder einzelne Dateien ablegen → Server prüft → Vorschau oder sofort veröffentlichen. Kein Deployment.
   Inhalt
     1. Dateien einsammeln (Ordner, ZIP, einzelnes 3D-Modell)
     2. Übertragen (nur Fehlendes, große Dateien in Teilen), alsZip()
     3. Dialog: ablegen, prüfen, als Entwurf oder sofort veröffentlichen
   Dateien werden über ihre SHA-256-Prüfsumme abgelegt; der Server kennt schon Übertragenes und überspringt es.
   ===================================================================== */
// Aufgerufen von: app/admin/admin.js (paketDialog, einsammeln, ausEintraegen, alsZip), app/admin/teile.js (dateienSenden für Varianten).
import { unzipSync, zipSync } from '/app/vendor/three/examples/jsm/libs/fflate.module.js';
import { pfadOk, endung, MAX } from '/gemeinsam/paket.js';
import { $, esc, api, dialog, meldeFehler, befundeHtml, arbeitet, toast, neuesFenster } from './hilfen.js';

/* ---------- 1. Einsammeln ---------- */
// Systemdateien (versteckte Dateien, __MACOSX, Thumbs.db) werden nie hochgeladen
const unsichtbar = p => p.split('/').some(t => t.startsWith('.') || t === '__MACOSX' || t === 'Thumbs.db');
// Ordner aus Drag & Drop rekursiv lesen → [[Pfad, Datei]]
async function ausEintrag(e, pfad = '') {
  if (e.isFile) return [[pfad + e.name, await new Promise((ok, f) => e.file(ok, f))]];
  const leser = e.createReader(), kinder = []; for (;;) { const teil = await new Promise((ok, f) => leser.readEntries(ok, f)); if (!teil.length) break; kinder.push(...teil); }
  return (await Promise.all(kinder.map(k => ausEintrag(k, `${pfad}${e.name}/`)))).flat();
}
// Mehrere Einträge aus Drag & Drop → [[Pfad, Datei]]
export const ausEintraegen = async l => (await Promise.all(l.map(x => ausEintrag(x)))).flat();
// ZIP im Browser entpacken; Abbruch, sobald entpackt mehr als MAX.paket (400 MB) zusammenkommt
async function ausZip(datei) {
  let summe = 0;
  const z = unzipSync(new Uint8Array(await datei.arrayBuffer()), { filter: f => { summe += f.originalSize; if (summe > MAX.paket) throw new Error('Das ZIP ist entpackt größer als 400 MB.'); return !f.name.endsWith('/') && !unsichtbar(f.name); } });
  return Object.entries(z).map(([p, b]) => [p, new File([b], p.split('/').pop())]);
}
/** Liste [Pfad, Datei] → Pfade im Paket: gemeinsamer Oberordner (der mit produkt.json) fällt weg, lose 3D-Modelle kommen nach modelle/, Bilder nach bilder/ */
export async function einsammeln(liste) {
  const alle = (await Promise.all(liste.map(([p, f]) => (/\.zip$/i.test(p) ? ausZip(f) : [[p, f]])))).flat().filter(([p]) => !unsichtbar(p));
  const wurzel = alle.map(([p]) => p).filter(p => /(^|\/)produkt\.json$/.test(p)).sort((a, b) => a.length - b.length)[0]?.replace(/produkt\.json$/, '') || '';
  const aus = new Map();
  for (const [p, f] of alle) {
    let ziel = wurzel && p.startsWith(wurzel) ? p.slice(wurzel.length) : wurzel ? null : p.includes('/') && alle.every(([x]) => x.startsWith(p.split('/')[0] + '/')) ? p.slice(p.indexOf('/') + 1) : p;
    if (ziel === null) ziel = p.split('/').pop();
    if (!ziel.includes('/')) ziel = endung(ziel) === '.glb' ? 'modelle/' + ziel : ['.webp', '.png', '.jpg', '.jpeg'].includes(endung(ziel)) ? 'bilder/' + ziel : ziel;
    aus.set(ziel, f);
  }
  return aus;
}

/* ---------- 2. Übertragen ---------- */
// Muss gleich TEIL in server/api.js sein (4 MB); kleiner als die 4,5-MB-Grenze von Vercel je Anfrage
const TEIL = 4 * 1024 * 1024;   // wie server/api.js
// SHA-256 im Browser (liest die ganze Datei in den Speicher; bei 150 MB spürbar)
const pruefsumme = async f => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
// Eine Datei übertragen: bis 4 MB am Stück, sonst in Teilen und danach zusammensetzen lassen
async function uebertragen({ f, sha, endung: e }, dazu, zeigen) {
  const ziel = `/dateien/${sha}?endung=${encodeURIComponent(e)}`;
  if (f.size <= TEIL) { await api(ziel, { methode: 'PUT', roh: f }); dazu(f.size); return; }
  const teile = Math.ceil(f.size / TEIL);
  for (let i = 0; i < teile; i++) { const t = f.slice(i * TEIL, (i + 1) * TEIL); await api(`${ziel}&teil=${i}`, { methode: 'PUT', roh: t }); dazu(t.size); zeigen(); }
  await api(`/dateien/${sha}/zusammensetzen`, { methode: 'POST', daten: { endung: e, teile } });
}
// Rückgabe: [{ pfad, f, endung, sha }]. Nebenwirkung: Netz (nur fehlende Dateien), fortschritt(text, anteil 0–1)
/** Prüfsummen und Übertragung für ganze Pakete und einzelne Varianten. */
export async function dateienSenden(gut, fortschritt) {
  if (!gut.length) return [];
  const gross = gut.find(([, f]) => f.size > MAX.datei); if (gross) throw new Error(`${gross[0]} ist größer als 150 MB.`);
  fortschritt('Dateien werden gelesen …', 0);
  const l = []; for (const [pfad, f] of gut) l.push({ pfad, f, endung: endung(pfad), sha: await pruefsumme(f) });
  // nur übertragen, was der Server noch nicht hat
  const fehlt = new Set((await api('/dateien/fehlen', { methode: 'POST', daten: { dateien: l.map(({ sha, endung: e }) => ({ sha, endung: e })) } })).fehlen), offen = [...new Map(l.filter(x => fehlt.has(x.sha)).map(x => [x.sha + x.endung, x])).values()], summe = offen.reduce((a, x) => a + x.f.size, 0) || 1;
  let fertigB = 0; const weiter = n => { fertigB += n; };
  for (const x of offen) { fortschritt(`${x.pfad} wird übertragen …`, fertigB / summe); await uebertragen(x, weiter, () => fortschritt(`${x.pfad} wird übertragen …`, fertigB / summe)); }
  return l;
}
/** Alle Dateien einer Version als ZIP speichern */
export async function alsZip(p, version = p.neueste) {
  const r = await api(`/produkte/${p.id}/dateien?version=${version}`), z = {};
  await Promise.all(r.dateien.map(async f => { const a = await fetch(r.basis + f.pfad); if (!a.ok) throw new Error(`${f.pfad} konnte nicht geladen werden.`); z[`${p.id}/${f.pfad}`] = [new Uint8Array(await a.arrayBuffer()), { level: /\.(json|js|css|md|txt)$/.test(f.pfad) ? 6 : 0 }]; }));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([zipSync(z)], { type: 'application/zip' })); a.download = `${p.id}-v${r.version}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- 3. Dialog ---------- */
// Dialog „Produkt hochladen“; fertig() wird nach dem Übernehmen aufgerufen, start = schon eingesammelte Dateien (Ziehen auf die Seite)
/** @param {{ fertig: () => void, start?: Map<string, File> }} o */
export function paketDialog({ fertig, start }) {
  const dateien = new Map();   // Pfad → Prüfsumme der schon übertragenen Dateien
  let ergaenzen = true, stand = null, laeuft = false;
  const d = dialog(`<div class="pk-kopf"><h2>Produkt hochladen</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <label class="ablage" id="ablage"><input type="file" id="ordner" webkitdirectory multiple hidden><b>Produktordner hierher ziehen</b><span>oder klicken und den Ordner wählen. Auch als ZIP; 3D-Modelle und Bilder können einzeln dazu.</span></label>
    <p class="pk-einzeln"><label class="link"><input type="file" id="einzeln" multiple hidden accept=".zip,.glb,.webp,.png,.jpg,.jpeg,.js,.json,.css,.md">ZIP oder einzelne Dateien wählen</label></p>
    <div id="pkStand" aria-live="polite"></div>`, 'breit');
  const ort = $('#pkStand', d), balken = (t, a) => { ort.innerHTML = `<div class="lauf"><span>${esc(t)}</span><progress max="1" value="${a}"></progress></div>`; };
  const liste = () => [...dateien].map(([pfad, sha]) => ({ pfad, sha }));
  // Dateien mit gültigem Namen übertragen, danach prüfen; ungültige Namen erscheinen als Hinweis
  async function hochladen(neu) {
    if (laeuft) return; laeuft = true;
    try {
      const gut = [...neu].filter(([p]) => pfadOk(p)), schlecht = [...neu.keys()].filter(p => !pfadOk(p));
      const l = await dateienSenden(gut, balken);
      for (const x of l) dateien.set(x.pfad, x.sha);
      await pruefen(schlecht);
    } catch (e) { ort.innerHTML = ''; meldeFehler(e); }
    finally { laeuft = false; }
  }
  // Paket beim Server prüfen lassen und Ergebnis mit Knöpfen „Entwurf“ / „Sofort veröffentlichen“ zeigen
  async function pruefen(schlecht = []) {
    balken('Paket wird geprüft …', 1);
    const r = stand = await api('/pakete/pruefen', { methode: 'POST', daten: { dateien: liste(), ergaenzen } }), p = r.produkt;
    const extra = schlecht.map(x => ({ art: 'hinweis', datei: x, text: 'wurde ausgelassen (Dateiart oder Dateiname nicht erlaubt: keine Leerzeichen, keine Umlaute).' }));
    ort.innerHTML = `${p ? `<div class="pk-produkt"><div><b>${esc(p.name || 'Ohne Namen')}</b><span>/${esc(p.adresse || '?')}</span></div><em>${r.vorhanden ? `Neue Version ${r.vorhanden.version + 1}` : 'Neues Produkt'}</em></div>
        <p class="leise">${r.anzahl} Dateien · ${p.merkmale.map(m => `${esc(m.name)} (${m.werte})`).join(', ')}${r.modelle.length ? ` · ${r.modelle.length} 3D-Modell${r.modelle.length > 1 ? 'e' : ''}` : ''}</p>` : ''}
      ${r.vorhanden ? `<label class="haken"><input type="checkbox" id="erg" ${ergaenzen ? 'checked' : ''}> Nicht mitgeschickte Dateien aus Version ${r.vorhanden.version} übernehmen${r.uebernommen.length ? ` (${r.uebernommen.length})` : ''}</label>` : ''}
      ${befundeHtml([...r.befunde, ...extra])}
      ${r.ok ? `<label class="feld">Notiz zur Version <input id="notiz" maxlength="300" placeholder="z. B. Farbe RAL 5010 ergänzt"></label>
      <div class="knoepfe"><button class="btn" type="button" data-als="entwurf">Als Entwurf speichern und ansehen</button><button class="btn voll" type="button" data-als="live">Sofort veröffentlichen</button></div>`
    : '<p class="leise">Fehlt nur eine Datei, zieh sie einfach noch dazu. Die Fehlerliste kannst du so an die KI zurückgeben: <button class="link" type="button" data-kopie>Liste kopieren</button></p>'}`;
  }
  const nehmen = async liste => { try { const m = await einsammeln(liste); if (m.size) await hochladen(m); else toast('Darin sind keine Dateien.', true); } catch (e) { meldeFehler(e); } };
  for (const i of ['#ordner', '#einzeln']) $(i, d).addEventListener('change', e => { const l = [...e.target.files].map(f => [f.webkitRelativePath || f.name, f]); e.target.value = ''; nehmen(l); });
  d.addEventListener('dragover', e => { e.preventDefault(); $('#ablage', d).classList.add('an'); });
  d.addEventListener('dragleave', e => { if (!d.contains(e.relatedTarget)) $('#ablage', d).classList.remove('an'); });
  d.addEventListener('drop', async e => { e.preventDefault(); $('#ablage', d).classList.remove('an'); const l = [...e.dataTransfer.items].map(x => x.webkitGetAsEntry?.()).filter(Boolean); nehmen(await ausEintraegen(l)); });
  d.addEventListener('change', e => { if (e.target.id === 'erg') { ergaenzen = e.target.checked; pruefen().catch(meldeFehler); } });
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.kopie !== undefined) navigator.clipboard.writeText(stand.befunde.map(x => `${x.art === 'fehler' ? 'Fehler' : 'Hinweis'}${x.datei ? ` in ${x.datei}` : ''}: ${x.text}`).join('\n')).then(() => toast('Liste kopiert'));
    if (b.dataset.als) {
      // Fenster sofort öffnen (sonst blockt der Browser es nach dem Warten) und danach auf die Vorschau schicken
      const live = b.dataset.als === 'live', fenster = neuesFenster();
      arbeitet(b, async () => { try { const r = await api('/pakete/uebernehmen', { methode: 'POST', daten: { dateien: liste(), live, ergaenzen, notiz: $('#notiz', d).value } }); if (fenster) fenster.location = `/${r.adresse}${live ? '' : '?entwurf=1'}`; d.close(); toast(live ? `${r.name} ist online: /${r.adresse}` : `${r.name}: Version ${r.version} als Entwurf gespeichert`); fertig(); } catch (x) { fenster?.close(); throw x; } });
    }
  });
  if (start) hochladen(new Map(start));
}
