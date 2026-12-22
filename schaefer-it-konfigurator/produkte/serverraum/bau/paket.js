/* =====================================================================
   IT-Bauteile – gemeinsamer Rahmen aller IT-Produktpakete
   ---------------------------------------------------------------------
   paket(k, bauen, zusatz)   bauen(werte) liefert die Baugruppe; hier kommen Anzeige, Bemaßung und der Schritt „CAD-Daten“ dazu
   ===================================================================== */
import { anzeigen } from './anzeige.js';
import { stepDatei, dxfDatei, stueckliste } from './cad.js';
import { zip } from './zip.js';
import { koerperLaden, stepLaden } from './koerper.js';
import { jedesTeil } from './kern.js';

export function paket(k, bauen, zusatz = {}) {
  let letzte = null, stand = ''; const holen = n => k.daten(`bau/koerper/${n}`);
  const schlicht = t => t.replace(/[äöüÄÖÜß]/g, z => ({ ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' })[z]).normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const mm = v => (Math.round(v * 10) / 10).toLocaleString('de-DE'), datei = () => { const t = schlicht(zusatz.titel?.(k.werte()) || k.def.name); return t.slice(0, 70); };
  const bau = w => { const key = JSON.stringify(w); if (key !== stand || !letzte) { letzte = bauen(w); stand = key; } return letzte; };
  const ablegen = (inhalt, name, art) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inhalt], { type: art })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  const bleche = () => stueckliste(bau(k.werte()), { nurBleche: true });
  const cadHtml = () => { const l = bleche(), alle = stueckliste(bau(k.werte())); return `<div class="gruppe"><p>Volumenmodell und Zuschnitte genau dieser Ausführung.</p>
    <div class="optionen"><button type="button" class="opt" data-cad="step"><span class="opt-n">STEP-Baugruppe</span></button>${l.length ? '<button type="button" class="opt" data-cad="dxf"><span class="opt-n">DXF-Zuschnitte (ZIP)</span></button>' : ''}</div>
    <p class="hinweis" role="status" data-cad-status></p>
    ${l.length ? `<details><summary>${l.length} Blechteile</summary><ul>${l.map(t => `<li>${k.esc(t.menge)} × ${k.esc(t.name)}, t ${mm(t.t)}, Zuschnitt ${mm(t.b)} × ${mm(t.h)} mm</li>`).join('')}</ul></details>` : ''}
    <p class="hinweis">${alle.length} verschiedene Teile. Rohre und Kabel sind nur in der Ansicht enthalten, nicht in der STEP-Datei. Maße aus Foto oder Annahme vor der Fertigung durch die Konstruktion freigeben (Maßregister).</p></div>`; };
  const cadKlick = e => { const b = e.target.closest?.('[data-cad]'); if (!b) return; const st = b.closest('.gruppe')?.querySelector('[data-cad-status]'), sagen = t => { if (st) st.textContent = t; };
    sagen('Datei wird erstellt …'); setTimeout(async () => { try { const n = datei(); if (b.dataset.cad === 'step') { const ids = new Set(); jedesTeil(bau(k.werte()), t => { if (t.cad) ids.add(t.cad.id); }); await stepLaden(ids, holen); } if (b.dataset.cad === 'step') ablegen(stepDatei(bau(k.werte()), { titel: n }), `${n}.stp`, 'model/step');
      else { const l = bleche(), liste = ['Nr;Teil;Menge;Werkstoff;Dicke mm;Zuschnitt B mm;Zuschnitt H mm;Datei'], d = l.map((t, i) => { const f = `${String(i + 1).padStart(2, '0')}-${schlicht(t.name)}.dxf`; liste.push([i + 1, t.name, t.menge, t.stoff.replace('lack:', 'Stahl, RAL ').replace('zink', 'Stahl verzinkt'), mm(t.t), mm(t.b), mm(t.h), f].join(';')); return [f, dxfDatei(t.teil)]; }); ablegen(zip([['Stueckliste.csv', '\ufeff' + liste.join('\r\n')], ...d]), `${n}-DXF.zip`, 'application/zip'); }
      sagen('Fertig, die Datei liegt im Download-Ordner.'); } catch (x) { sagen('Die Datei konnte nicht erstellt werden: ' + x.message); } }, 30); };
  return {
    laden: async () => { await koerperLaden(holen); return {}; },
    aufbauen: (_, w) => anzeigen(k, bau(w)),
    texte: { oeffnen: 'Türen öffnen', schliessen: 'Türen schließen' },
    ...zusatz,
    schritte: [...(zusatz.schritte || []), { id: 'cad', name: 'CAD-Daten', html: cadHtml, klick: cadKlick, text: () => 'STEP und DXF', zeilen: ICON => [{ bild: `<span class="zs-sym">${ICON.wuerfel}</span>`, name: 'CAD-Daten', wert: 'STEP und DXF' }] }],
  };
}
