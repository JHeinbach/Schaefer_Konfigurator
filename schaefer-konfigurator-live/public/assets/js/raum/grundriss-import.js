/* =====================================================================
   Grundriss mit externer KI übernehmen
   Inhalt: Prompt kopieren, JSON lesen, validierte Vorschau und ausdrückliche Übernahme.
   ===================================================================== */
import { grundrissPrompt, grundrissLesen } from '/shared/grundriss-import.js';
import { raumGeometrie, oeffnungenGeometrie } from '/shared/raumplan.js';
export function grundrissDialog(app) {
  const d = document.getElementById('dialog'), esc = app.esc;
  d.className = 'rp-dialog breit';
  d.innerHTML = `<div class="kopf"><h2>Grundriss mit Ihrer KI vorbereiten</h2><button data-zu aria-label="Schließen">×</button></div>
    <div class="koerper"><p class="lead">1. Prompt kopieren und zusammen mit dem Plan Ihrer KI geben. 2. Die JSON-Antwort hier einfügen. 3. Maße in der Vorschau prüfen.</p>
    <button class="knopf primaer" id="giKopieren">KI-Prompt kopieren</button>
    <details style="margin:12px 0"><summary>Prompt lesen</summary><textarea id="giPrompt" readonly rows="6" aria-label="KI-Prompt"></textarea></details>
    <label class="feld" for="giJson">JSON-Antwort der KI</label><textarea id="giJson" rows="8" spellcheck="false" placeholder="{ &quot;format&quot;: &quot;schaefer-grundriss&quot;, … }"></textarea>
    <label class="knopf zart" style="margin-top:8px">JSON-Datei öffnen<input type="file" id="giDatei" accept=".json,application/json" hidden></label>
    <div id="giFehler" role="alert"></div><div id="giVorschau" aria-live="polite"></div></div>
    <div class="fuss"><button class="knopf zart" id="giPruefen">Grundriss prüfen</button><button class="knopf primaer" id="giUebernehmen" disabled>Geprüften Raum übernehmen</button></div>`;
  const el = id => d.querySelector('#' + id), prompt = grundrissPrompt();
  el('giPrompt').value = prompt;
  d.querySelector('[data-zu]').onclick = () => d.close();
  el('giKopieren').onclick = async () => { try { await navigator.clipboard.writeText(prompt); el('giKopieren').textContent = 'Prompt kopiert'; } catch { d.querySelector('details').open = true; el('giPrompt').focus(); el('giPrompt').select(); app.toast('Prompt markieren und mit Kopieren übernehmen.'); } };
  let geprueft = null;
  const reset = () => { geprueft = null; el('giUebernehmen').disabled = true; el('giVorschau').textContent = ''; el('giFehler').textContent = ''; };
  el('giJson').oninput = reset;
  el('giDatei').onchange = async e => { reset(); const f = e.target.files[0]; if (!f) return; if (f.size > 1_000_000) { el('giFehler').textContent = 'Höchstens 1 MB pro Grundrissdatei.'; return; } el('giJson').value = await f.text(); pruefen(); };
  function pruefen() {
    reset();
    try {
      const r = grundrissLesen(el('giJson').value), g = raumGeometrie(r), b = g.box, margin = 300;
      const bauteile=oeffnungenGeometrie(r,g).map(o=>`<line x1="${o.a.x}" y1="${o.a.y}" x2="${o.b.x}" y2="${o.b.y}" stroke="${o.art==='fenster'?'#009fe3':'#d48b37'}" stroke-width="100"/>`).join('')+r.pfeiler.map(p=>p.form==='rund'?`<circle cx="${p.x}" cy="${p.y}" r="${p.b/2}" fill="#626d78"/>`:`<rect x="${p.x-p.b/2}" y="${p.y-p.t/2}" width="${p.b}" height="${p.t}" transform="rotate(${p.rot} ${p.x} ${p.y})" fill="#626d78"/>`).join('');
      el('giVorschau').innerHTML = `<h3>${esc(r.name)} · ${(g.flaeche / 1e6).toFixed(2).replace('.', ',')} m²</h3>
        <svg role="img" aria-label="Vorschau des importierten Raumumrisses" viewBox="${b.x0 - margin} ${b.y0 - margin} ${b.x1 - b.x0 + 2 * margin} ${b.y1 - b.y0 + 2 * margin}" style="width:100%;height:190px;background:#f5f7f9"><polygon points="${g.umriss.map(p => `${p.x},${p.y}`).join(' ')}" fill="white" stroke="#009fe3" stroke-width="25"/>${bauteile}</svg>
        <p>${r.oeffnungen.filter(o => o.art === 'tuer').length} Türen · ${r.oeffnungen.filter(o => o.art === 'fenster').length} Fenster · ${r.pfeiler.length} Pfeiler · Höhe ${r.hoehe} mm · ${esc(r.plan.papier)} ${esc(r.plan.ausrichtung)} 1:${r.plan.massstab}</p>
        <p class="klein">Wandlängen: ${g.wande.map((w, i) => `${i + 1}: ${(w.laenge / 1000).toFixed(2)} m`).join(' · ')}</p>
        ${r.hinweise.length ? `<div class="melden"><b>Hinweise und bestätigte Annahmen der KI</b>${r.hinweise.map(h => `<p>${esc(h)}</p>`).join('')}</div>` : ''}
        <p class="klein">Bitte mit dem Originalplan abgleichen. Die Übernahme ersetzt die Raumgeometrie; vorhandene Produkte bleiben stehen und werden erneut auf Kollisionen geprüft. Rückgängig ist möglich.</p>`;
      geprueft = r; el('giUebernehmen').disabled = false;
    } catch (e) { el('giFehler').textContent = e.message; }
  }
  el('giPruefen').onclick = pruefen;
  el('giUebernehmen').onclick = () => { if (!geprueft) return; app.raumUebernehmen(geprueft, null); d.close(); app.toast('Grundriss übernommen – Türen, Fenster und Pfeiler in der Planung prüfen.'); };
  d.showModal();
}
