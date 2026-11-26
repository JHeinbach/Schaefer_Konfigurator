/* =====================================================================
   Kleiderspind BA26 – Spind per KI aus Zeichnung, Foto, PDF oder Text (POST /api/spind/ki)
   ---------------------------------------------------------------------
   Die KI bildet den Wunsch auf das Grundmodell ab (Maße, Unterbau, Farben, Innenleben je Abteil); das Ergebnis landet
   direkt im Konfigurator und bleibt dort frei bearbeitbar. Die hochgeladene Datei geht nur zum Lesen an Google und wird
   nicht gespeichert; eine verkleinerte Fassung hängt der Konfigurator auf Wunsch an die Anfrage (für den Vertrieb).
   Inhalt: createSpindKi → pruefen() (eingerichtet?), oeffnen() (Dialog: Text, Datei, Senden, Übernehmen), da()
   ===================================================================== */
import { dateiAlsBild, verkleinert } from '/assets/js/bild-datei.js';

const HOCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
const BEISPIELE = ['3 Abteile à 400 mm, je zwei Fachböden oben für Helm und Handschuhe, darunter eine Kleiderstange, Türen blau', 'Schwarz-weiß-Trennung: 2 Abteile, links nur Kleiderstange, rechts fünf Fachböden', '4 schmale Abteile mit je zwei Türen auf Sitzbank, Gehäuse anthrazit'];

/**
 * @param {{ esc: (s: any) => string, dialog: (html: string, f?: Function) => HTMLDialogElement, api: Function, toast: Function,
 *   werte: () => Record<string, string>, anwenden: (ergebnis: any, skizze: string) => void }} o
 */
export function createSpindKi(o) {
  let da = null;
  const pruefen = async () => { if (da === null) { try { da = !!(await o.api('/api/spind/ki')).ki; } catch { da = null; } } return da; };
  function oeffnen() {
    let bild = null;
    const d = o.dialog(`<h2>Spind mit KI erstellen</h2>
      <p>Beschreiben Sie Ihren Wunsch oder laden Sie eine Skizze, ein Foto oder eine Zeichnung hoch. Die KI stellt daraus einen Kleiderspind BA26 zusammen – danach können Sie alles anpassen.</p>
      <div class="feld"><label for="kiText">Ihr Wunsch <small>optional, wenn Sie eine Datei hochladen</small></label>
        <textarea id="kiText" class="eingabe" rows="4" maxlength="2000" placeholder="z. B. ${o.esc(BEISPIELE[0])}"></textarea>
        <div class="ki-beispiele">${BEISPIELE.map((b, i) => `<button type="button" class="chip" data-beispiel="${i}">${o.esc(b.split(',')[0])}</button>`).join('')}</div></div>
      <label class="ki-datei" id="kiZone"><input type="file" id="kiDatei" accept="image/*,application/pdf" hidden>
        <span class="ki-datei-leer">${HOCH}<b>Datei wählen oder hierher ziehen</b><small>Skizze, Foto, Scan oder PDF (erste Seite)</small></span>
        <span class="ki-datei-voll" hidden><img alt="Ihre Datei"><span><b id="kiName"></b><button type="button" class="il-link" data-ki-weg>Andere Datei</button></span></span></label>
      <label class="wahl ki-anhang"><input type="checkbox" id="kiAnhang" checked><span>Datei bei einer Anfrage für unseren Vertrieb mitschicken</span></label>
      <p class="ki-status" id="kiStatus" role="status" aria-live="polite"></p>
      <p class="ki-recht">Text und Datei gehen zum Auswerten an Google (Gemini). Wir speichern sie nicht – außer Sie schicken die Datei mit Ihrer Anfrage an uns.</p>
      <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit" id="kiLos">Spind erstellen</button></div>`, async dlg => {
      const text = dlg.querySelector('#kiText').value.trim(), status = dlg.querySelector('#kiStatus'), los = dlg.querySelector('#kiLos');
      if (!text && !bild) { status.textContent = 'Bitte beschreiben Sie Ihren Wunsch oder wählen Sie eine Datei.'; status.className = 'ki-status fehler'; dlg.querySelector('#kiText').focus(); return false; }
      los.disabled = true; status.className = 'ki-status laeuft'; status.textContent = 'Die KI liest Ihren Wunsch und stellt den Spind zusammen …';
      try {
        const r = await o.api('/api/spind/ki', { method: 'POST', body: { text, bild: bild?.url || '', werte: o.werte() } });
        const skizze = bild && dlg.querySelector('#kiAnhang').checked ? await verkleinert(bild.url).catch(() => '') : '';
        o.anwenden(r, skizze);
        return true;
      } catch (e) {
        status.className = 'ki-status fehler'; status.textContent = (e.message || 'Das hat nicht geklappt.') + (e.hinweis ? ' ' + e.hinweis : '');
        los.disabled = false; return false;
      }
    });
    const zone = d.querySelector('#kiZone'), input = d.querySelector('#kiDatei');
    async function nehmen(datei) {
      if (!datei) return;
      const status = d.querySelector('#kiStatus'); status.className = 'ki-status laeuft'; status.textContent = 'Datei wird vorbereitet …';
      try {
        bild = await dateiAlsBild(datei);
        d.querySelector('.ki-datei-leer').hidden = true; const voll = d.querySelector('.ki-datei-voll'); voll.hidden = false;
        voll.querySelector('img').src = bild.url; d.querySelector('#kiName').textContent = datei.name + (bild.seiten > 1 ? ` (Seite 1 von ${bild.seiten})` : '');
        status.textContent = ''; status.className = 'ki-status';
      } catch (e) { bild = null; status.className = 'ki-status fehler'; status.textContent = e.message; }
    }
    input.addEventListener('change', () => nehmen(input.files[0]));
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('ueber'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('ueber'));
    zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('ueber'); nehmen(e.dataTransfer.files[0]); });
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-beispiel]'); if (b) { d.querySelector('#kiText').value = BEISPIELE[Number(b.dataset.beispiel)]; return; }
      if (e.target.closest('[data-ki-weg]')) { e.preventDefault(); bild = null; input.value = ''; input.click(); }
    });
    setTimeout(() => d.querySelector('#kiText').focus(), 50);
  }
  return { oeffnen, pruefen, da: () => da };
}
