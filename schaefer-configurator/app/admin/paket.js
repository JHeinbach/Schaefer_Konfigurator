/* =====================================================================
   Admin – Produktordner hochladen
   ---------------------------------------------------------------------
   Ablauf: Ordner, ZIP oder einzelne Dateien ablegen → Server prüft → Vorschau oder sofort veröffentlichen. Kein Deployment.
   Inhalt: 1. Dateien einsammeln (Ordner, ZIP, einzelnes 3D-Modell)  2. Dialog: hochladen, prüfen, übernehmen
   ===================================================================== */
import { unzipSync } from '/app/vendor/three/examples/jsm/libs/fflate.module.js';
import { pfadOk, endung, MAX } from '/gemeinsam/paket.js';
import { $, esc, api, dialog, meldeFehler, befundeHtml, arbeitet, toast } from './hilfen.js';

/* ---------- 1. Einsammeln ---------- */
const unsichtbar = p => p.split('/').some(t => t.startsWith('.') || t === '__MACOSX' || t === 'Thumbs.db');
async function ausEintrag(e, pfad = '') {
  if (e.isFile) return [[pfad + e.name, await new Promise((ok, f) => e.file(ok, f))]];
  const leser = e.createReader(), kinder = []; for (;;) { const teil = await new Promise((ok, f) => leser.readEntries(ok, f)); if (!teil.length) break; kinder.push(...teil); }
  return (await Promise.all(kinder.map(k => ausEintrag(k, `${pfad}${e.name}/`)))).flat();
}
export const ausEintraegen = async l => (await Promise.all(l.map(x => ausEintrag(x)))).flat();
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

/* ---------- 2. Dialog ---------- */
/** @param {{ fertig: () => void, start?: Map<string, File> }} o */
export function paketDialog({ fertig, start }) {
  const dateien = start || new Map();
  let eingang = '', ergaenzen = true, stand = null, laeuft = false;
  const d = dialog(`<div class="pk-kopf"><h2>Produkt hochladen</h2><button class="zu" type="button" data-zu aria-label="Schließen">×</button></div>
    <label class="ablage" id="ablage"><input type="file" id="ordner" webkitdirectory multiple hidden><b>Produktordner hierher ziehen</b><span>oder klicken und den Ordner wählen. Auch als ZIP; 3D-Modelle und Bilder können einzeln dazu.</span></label>
    <p class="pk-einzeln"><label class="link"><input type="file" id="einzeln" multiple hidden accept=".zip,.glb,.webp,.png,.jpg,.jpeg,.js,.json,.css,.md">ZIP oder einzelne Dateien wählen</label></p>
    <div id="pkStand" aria-live="polite"></div>`, 'breit');
  const ort = $('#pkStand', d), balken = (t, a) => { ort.innerHTML = `<div class="lauf"><span>${esc(t)}</span><progress max="1" value="${a}"></progress></div>`; };
  async function hochladen(neu) {
    if (laeuft) return; laeuft = true;
    try {
      for (const [p, f] of neu) dateien.set(p, f);
      const gut = [...neu].filter(([p]) => pfadOk(p)), schlecht = [...neu.keys()].filter(p => !pfadOk(p));
      eingang ||= (await api('/pakete', { methode: 'POST' })).eingang;
      for (const [i, [p, f]] of gut.entries()) { balken(`${p} wird übertragen …`, i / gut.length); await api(`/pakete/${eingang}/datei?pfad=${encodeURIComponent(p)}`, { methode: 'PUT', roh: f }); }
      await pruefen(schlecht);
    } catch (e) { ort.innerHTML = ''; meldeFehler(e); if (e.code === 'eingang_fehlt') eingang = ''; }
    finally { laeuft = false; }
  }
  async function pruefen(schlecht = []) {
    balken('Paket wird geprüft …', 1);
    const r = stand = await api(`/pakete/${eingang}/pruefen`, { methode: 'POST', daten: { ergaenzen } }), p = r.produkt;
    const extra = schlecht.map(x => ({ art: 'hinweis', datei: x, text: 'wurde ausgelassen (Dateiart oder Dateiname nicht erlaubt: keine Leerzeichen, keine Umlaute).' }));
    ort.innerHTML = `${p ? `<div class="pk-produkt"><div><b>${esc(p.name || 'Ohne Namen')}</b><span>/${esc(p.adresse || '?')}</span></div><em>${r.vorhanden ? `Neue Version ${r.vorhanden.version + 1}` : 'Neues Produkt'}</em></div>
        <p class="leise">${r.anzahl} Dateien · ${p.merkmale.map(m => `${esc(m.name)} (${m.werte})`).join(', ')}${r.modelle.length ? ` · ${r.modelle.length} 3D-Modell${r.modelle.length > 1 ? 'e' : ''}` : ''}</p>` : ''}
      ${r.vorhanden ? `<label class="haken"><input type="checkbox" id="erg" ${ergaenzen ? 'checked' : ''}> Nicht mitgeschickte Dateien aus Version ${r.vorhanden.version} übernehmen${r.uebernommen.length ? ` (${r.uebernommen.length})` : ''}</label>` : ''}
      ${befundeHtml([...r.befunde, ...extra])}
      ${r.ok ? `<label class="feld">Notiz zur Version <input id="notiz" maxlength="300" placeholder="z. B. Farbe RAL 5010 ergänzt"></label>
      <div class="knoepfe"><button class="btn" type="button" data-als="entwurf">Als Entwurf speichern und ansehen</button><button class="btn voll" type="button" data-als="live">Sofort veröffentlichen</button></div>`
    : '<p class="leise">Fehlt nur eine Datei, zieh sie einfach noch dazu. Die Fehlerliste kannst du so an Claude geben: <button class="link" type="button" data-kopie>Liste kopieren</button></p>'}`;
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
      const live = b.dataset.als === 'live', fenster = window.open('', '_blank');
      arbeitet(b, async () => { try { const r = await api(`/pakete/${eingang}/uebernehmen`, { methode: 'POST', daten: { live, ergaenzen, notiz: $('#notiz', d).value } }); if (fenster) fenster.location = `/${r.adresse}${live ? '' : '?entwurf=1'}`; toast(live ? `${r.name} ist online: /${r.adresse}` : `${r.name}: Version ${r.version} als Entwurf gespeichert`); d.close(); fertig(); } catch (x) { fenster?.close(); throw x; } });
    }
  });
  if (start) hochladen(new Map(start));
}
