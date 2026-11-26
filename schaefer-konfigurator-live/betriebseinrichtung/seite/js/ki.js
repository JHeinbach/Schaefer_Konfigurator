/* =====================================================================
   Kleiderspind BA26 – Spind per KI aus Zeichnung, Foto, PDF oder Text (POST /api/spind/ki)
   ---------------------------------------------------------------------
   „Neu erstellen“: die KI geht vom Grundmodell aus. „Aktuellen ändern“: sie bekommt den jetzigen Spind und ändert nur,
   was verlangt ist – der Rest bleibt. Das Ergebnis landet direkt im Konfigurator und bleibt dort frei bearbeitbar. Die hochgeladene Datei geht nur zum Lesen an Google und wird
   nicht gespeichert; eine verkleinerte Fassung hängt der Konfigurator auf Wunsch an die Anfrage (für den Vertrieb).
   Inhalt: createSpindKi → pruefen() (eingerichtet?), oeffnen() (Dialog: neu/ändern, Text, Datei, Senden, Übernehmen), da()
   ===================================================================== */
import { dateiAlsBild, verkleinert } from '/assets/js/bild-datei.js';

const HOCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>';
const BEISPIELE = {
  neu: ['3 Abteile à 400 mm, je zwei Fachböden oben für Helm und Handschuhe, darunter eine Kleiderstange, Türen blau', 'Schwarz-Weiß-Trennung mit Trennwand in jedem Abteil, Schrägdach, Sockel schwarz', '5 Abteile auf Sitzbank, außen je 400 mm, innen 300 mm mit zwei Türen, Münzpfandschloss', '4 schmale Abteile mit je zwei Türen auf Sitzbank, Gehäuse anthrazit'],
  aendern: ['Mittleres Abteil: oben Tür rot, unten Tür gelb', 'Im linken Abteil zwei zusätzliche Fachböden für Schuhe', 'Ein Abteil mehr, rechts 400 mm breit, mit Schublade unten', 'Schrägdach drauf, Zylinderschlösser und Namensschilder an den Türen'],
};

/**
 * @param {{ esc: (s: any) => string, dialog: (html: string, f?: Function) => HTMLDialogElement, api: Function, toast: Function,
 *   stand: () => { werte: Record<string, string>, innen: string }, modus: () => 'neu' | 'aendern',
 *   anwenden: (ergebnis: any, skizze: string, modus: string) => void }} o
 */
export function createSpindKi(o) {
  let da = null;
  const pruefen = async () => { if (da === null) { try { da = !!(await o.api('/api/spind/ki')).ki; } catch { da = null; } } return da; };
  function oeffnen() {
    let bild = null, modus = o.modus();
    const beispiele = () => `${BEISPIELE[modus].map((b, i) => `<button type="button" class="chip" data-beispiel="${i}">${o.esc(b.split(',')[0])}</button>`).join('')}`;
    const d = o.dialog(`<h2>Spind mit KI</h2>
      <div class="seg ki-modus" role="group" aria-label="Was soll die KI tun?" style="--n:2;--i:${modus === 'aendern' ? 1 : 0}"><i aria-hidden="true"></i><button type="button" data-ki-modus="neu" aria-pressed="${modus === 'neu'}">Neuen Spind erstellen</button><button type="button" data-ki-modus="aendern" aria-pressed="${modus === 'aendern'}">Aktuellen ändern</button></div>
      <p id="kiErkl">${modus === 'neu' ? 'Die KI baut aus Beschreibung, Skizze, Foto oder Zeichnung einen neuen Kleiderspind BA26 – auch über das Standardprogramm hinaus, so wie auf Anfrage.' : 'Die KI ändert nur, was Sie nennen – alles andere am aktuellen Spind bleibt, wie es ist.'}</p>
      <div class="feld"><label for="kiText">Ihr Wunsch <small>optional, wenn Sie eine Datei hochladen</small></label>
        <textarea id="kiText" class="eingabe" rows="4" maxlength="2000" placeholder="z. B. ${o.esc(BEISPIELE[modus][0])}"></textarea>
        <div class="ki-beispiele">${beispiele()}</div></div>
      <label class="ki-datei" id="kiZone"><input type="file" id="kiDatei" accept="image/*,application/pdf" hidden>
        <span class="ki-datei-leer">${HOCH}<b>Datei wählen oder hierher ziehen</b><small>Skizze, Foto, Scan oder PDF (erste Seite)</small></span>
        <span class="ki-datei-voll" hidden><img alt="Ihre Datei"><span><b id="kiName"></b><button type="button" class="il-link" data-ki-weg>Andere Datei</button></span></span></label>
      <label class="wahl ki-anhang"><input type="checkbox" id="kiAnhang" checked><span>Datei bei einer Anfrage für unseren Vertrieb mitschicken</span></label>
      <p class="ki-status" id="kiStatus" role="status" aria-live="polite"></p>
      <p class="ki-recht">Text und Datei gehen zum Auswerten an Google (Gemini). Wir speichern sie nicht – außer Sie schicken die Datei mit Ihrer Anfrage an uns.</p>
      <div class="knoepfe"><button class="btn rand" type="button" data-schliessen>Abbrechen</button><button class="btn voll" type="submit" id="kiLos">${modus === 'neu' ? 'Spind erstellen' : 'Änderungen übernehmen'}</button></div>`, async dlg => {
      const text = dlg.querySelector('#kiText').value.trim(), status = dlg.querySelector('#kiStatus'), los = dlg.querySelector('#kiLos');
      if (!text && !bild) { status.textContent = 'Bitte beschreiben Sie Ihren Wunsch oder wählen Sie eine Datei.'; status.className = 'ki-status fehler'; dlg.querySelector('#kiText').focus(); return false; }
      los.disabled = true; status.className = 'ki-status laeuft'; status.textContent = modus === 'neu' ? 'Die KI liest Ihren Wunsch und stellt den Spind zusammen …' : 'Die KI liest Ihren Wunsch und ändert den Spind …';
      try {
        const stand = o.stand();
        const r = await o.api('/api/spind/ki', { method: 'POST', body: { modus, text, bild: bild?.url || '', werte: stand.werte, innen: stand.innen } });
        const skizze = bild && dlg.querySelector('#kiAnhang').checked ? await verkleinert(bild.url).catch(() => '') : '';
        o.anwenden(r, skizze, modus);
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
      const b = e.target.closest('[data-beispiel]'); if (b) { d.querySelector('#kiText').value = BEISPIELE[modus][Number(b.dataset.beispiel)]; return; }
      const mk = e.target.closest('[data-ki-modus]');
      if (mk) {
        modus = mk.dataset.kiModus;
        const seg = d.querySelector('.ki-modus'); seg.style.setProperty('--i', modus === 'aendern' ? '1' : '0');
        seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === mk)));
        d.querySelector('#kiErkl').textContent = modus === 'neu' ? 'Die KI baut aus Beschreibung, Skizze, Foto oder Zeichnung einen neuen Kleiderspind BA26 – auch über das Standardprogramm hinaus, so wie auf Anfrage.' : 'Die KI ändert nur, was Sie nennen – alles andere am aktuellen Spind bleibt, wie es ist.';
        d.querySelector('#kiText').placeholder = 'z. B. ' + BEISPIELE[modus][0]; d.querySelector('.ki-beispiele').innerHTML = beispiele();
        d.querySelector('#kiLos').textContent = modus === 'neu' ? 'Spind erstellen' : 'Änderungen übernehmen';
        return;
      }
      if (e.target.closest('[data-ki-weg]')) { e.preventDefault(); bild = null; input.value = ''; input.click(); }
    });
    setTimeout(() => d.querySelector('#kiText').focus(), 50);
  }
  return { oeffnen, pruefen, da: () => da, zuruecksetzen: () => { da = null; } };
}
