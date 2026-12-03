/* =====================================================================
   Kleiderspind BA26 – Schritt „Sonderausführung“: Farben je Tür, Sonderfarben, Schrägdach, Schloss, Wunsch
   ---------------------------------------------------------------------
   Alles, was über das Standardprogramm hinausgeht und den Spind selbst verändert (in 3D sichtbar, außer Schloss und Wunsch).
   Bearbeitet dieselbe Datenform wie die Innenausstattung (betriebseinrichtung/gemeinsam/spind-innen.js): korpus, tuerfarbe,
   sockel, dach, schloss, wunsch und je Abteil farben (Farbe je Tür von unten nach oben, '' = wie gewählt).
   Bedienung: oben wählen, was eingefärbt wird (Korpus, alle Türen, eine Tür, Unterbau), darunter die Farbe – bewusst ohne
   Erklärtexte (Jakob, 03.12.2026: wenig Text).
   Inhalt
     1. Bereiche  2. Bedienfeld  3. Ereignisse
   ===================================================================== */
import { SCHLOESSER, standardInnen, farbName } from '/betriebseinrichtung/gemeinsam/spind-innen.js';
import { COLORS } from '/shared/surface-library.js';

const RAL = Object.keys(COLORS);
const hex = c => COLORS[c]?.hex || '#C9CDCF';
const hell = c => { const h = hex(c).replace('#', ''); const [r, g, b] = [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 160; };

/**
 * @param {{ esc: (s: any) => string, innen: () => any, anzahl: () => number, fach: () => string, unterbau: () => string,
 *   farben: () => { korpus: string, tuer: string }, setzen: (innen: any, o?: { still?: boolean }) => void }} o
 *   farben: Korpus- und Türfarbe aus dem Schritt „Farben“; setzen still = ohne neu zu zeichnen (Texteingabe)
 */
export function createSonder(o) {
  let bereich = 'tueren';
  const arbeit = () => structuredClone(o.innen() || standardInnen(o.anzahl(), o.fach()));

  /* 1. Bereiche: Schlüssel → Bezeichnung, aktuelle Sonderfarbe, Farbe ohne Sonderwunsch */
  function bereiche(innen) {
    const f = o.farben(), tuer = innen.tuerfarbe || f.tuer, out = [
      { id: 'korpus', name: 'Korpus', farbe: innen.korpus, grund: f.korpus },
      { id: 'tueren', name: 'Alle Türen', farbe: innen.tuerfarbe, grund: f.tuer },
    ];
    innen.abteile.forEach((a, i) => a.farben.forEach((c, k) => out.push({
      id: `t${i}.${k}`, name: a.farben.length > 1 ? `Tür ${i + 1} ${k ? 'oben' : 'unten'}` : `Tür ${i + 1}`, farbe: c, grund: tuer,
    })));
    if (o.unterbau() !== 'bodenstehend') out.push({ id: 'sockel', name: 'Unterbau', farbe: innen.sockel, grund: '9005' });
    return out;
  }
  function farbeSetzen(innen, id, c) {
    if (id === 'korpus') innen.korpus = c;
    else if (id === 'sockel') innen.sockel = c;
    else if (id === 'tueren') { innen.tuerfarbe = c; for (const a of innen.abteile) a.farben = a.farben.map(() => ''); }
    else { const [i, k] = id.slice(1).split('.').map(Number); if (innen.abteile[i]) innen.abteile[i].farben[k] = c; }
  }

  /* 2. Bedienfeld */
  function html() {
    const esc = o.esc, innen = arbeit(), liste = bereiche(innen);
    if (!liste.some(b => b.id === bereich)) bereich = 'tueren';
    const b = liste.find(x => x.id === bereich), jetzt = b.farbe || b.grund;
    const chips = liste.map(x => `<button type="button" class="so-chip" data-so-bereich="${x.id}" aria-pressed="${x.id === bereich}"><i style="--c:${hex(x.farbe || x.grund)}" aria-hidden="true"></i>${esc(x.name)}</button>`).join('');
    const palette = [`<button type="button" role="radio" class="so-chip so-standard" data-so-farbe="" aria-checked="${!b.farbe}">Standard</button>`,
      ...RAL.map(c => `<button type="button" role="radio" class="farbe klein" style="--c:${hex(c)};--haken:${hell(c) ? '#1A1A1A' : '#FFFFFF'}" data-so-farbe="${c}" aria-checked="${b.farbe === c}" aria-label="${esc(farbName(c))}"></button>`)].join('');
    const schloss = ['', ...Object.keys(SCHLOESSER)].map(k => `<button type="button" class="so-chip" data-so-schloss="${k}" aria-pressed="${innen.schloss === k}">${esc(k ? SCHLOESSER[k] : 'Standard')}</button>`).join('');
    return `<div class="so">
      <div class="so-gruppe"><div class="so-l">Farbe</div>
        <div class="so-chips" role="group" aria-label="Bereich">${chips}</div>
        <div class="farben so-farben" role="radiogroup" aria-label="Farbe ${esc(b.name)}">${palette}</div>
        <small class="so-name">${esc(b.farbe ? farbName(jetzt) : `Standard · ${farbName(jetzt)}`)}</small></div>
      <button type="button" class="ia-wahl" role="switch" data-so="dach" aria-checked="${innen.dach}"><span class="ia-sym"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9 12 5l8 4"/><rect x="5" y="9" width="14" height="11" rx="1"/></svg></span><span>Schrägdach</span><i aria-hidden="true"></i></button>
      <div class="so-gruppe"><div class="so-l">Schloss</div><div class="so-chips" role="group" aria-label="Schloss">${schloss}</div></div>
      <label class="so-gruppe"><span class="so-l">Weitere Wünsche</span><textarea class="so-wunsch" data-so-wunsch rows="2" maxlength="400" placeholder="Optional">${esc(innen.wunsch)}</textarea></label>
    </div>`;
  }

  /* 3. Ereignisse */
  function klick(e) {
    const t = e.target.closest('[data-so-bereich], [data-so-farbe], [data-so-schloss], [data-so]'); if (!t) return false;
    const d = t.dataset;
    if (d.soBereich) { bereich = d.soBereich; o.setzen(o.innen()); return true; }
    const innen = arbeit();
    if (d.soFarbe !== undefined) farbeSetzen(innen, bereich, d.soFarbe);
    else if (d.soSchloss !== undefined) innen.schloss = d.soSchloss;
    else if (d.so === 'dach') innen.dach = !innen.dach;
    else return false;
    o.setzen(innen);
    return true;
  }
  /** Texteingabe „Weitere Wünsche“: speichern, ohne das Feld neu zu zeichnen */
  function eingabe(e) {
    const t = e.target.closest?.('[data-so-wunsch]'); if (!t) return false;
    const innen = arbeit(); innen.wunsch = t.value; o.setzen(innen, { still: true });
    return true;
  }
  return { html, klick, eingabe, zuruecksetzen() { bereich = 'tueren'; } };
}
