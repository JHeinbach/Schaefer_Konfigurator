/* =====================================================================
   Schritt „Bestückung“: Rack-Plan je Höheneinheit mit Technik zum Planen und SCHÄFER-Einbauten
   ---------------------------------------------------------------------
   planer(k) liefert { schritt, extras } für paket(). Der Stand liegt im Merkmal „bestueckung“ (Kurztext, belegung.js), die Anzahl der Einbauten in ihren
   eigenen Merkmalen. Bedienung: freie Höheneinheit oder Teil antippen, Teil aus der Liste wählen; mit der Maus auch ziehen.
   rackPlan(…) zeichnet nur den Schrank und wird auch im Raumplaner benutzt.
   ===================================================================== */
import { TECHNIK, GRUPPEN } from './technik.js';
import { PDU_REIHEN, bedarf, pduPruefen } from './auslegung.js';
import { EINBAU, VORLAGEN, belegung, heFelder, heVon, hindernis, nameVon, schreiben, summe, vorlage } from './belegung.js';

const zahl = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s }), HOCH = 14, TRENN = 10, VE = { xb: 2, x0: 10 };
export const farbKlasse = id => (TECHNIK[id] ? TECHNIK[id].gruppe : 'einbau');
export const STIL = `<style>
.bp-feld{display:grid;grid-template-columns:minmax(190px,1.05fr) minmax(170px,1fr);gap:18px;align-items:start}
.bp-rack{position:relative;display:grid;grid-template-columns:22px 1fr;column-gap:5px;padding:8px 8px 8px 4px;border-radius:10px;background:#EEF0F1;box-shadow:inset 0 0 0 1px var(--line-2);user-select:none;-webkit-user-select:none}
.bp-nr{grid-column:1;font-size:9.5px;line-height:${HOCH}px;text-align:right;color:var(--ink-3);letter-spacing:0}
.bp-frei,.bp-teil{grid-column:2;min-width:0;border:0;padding:0;margin:0 0 1px;border-radius:2px}
.bp-frei{background:#fff;box-shadow:inset 0 0 0 1px #DFE2E4}
.bp-frei:hover{background:var(--brand-soft)}
.bp-frei[aria-pressed=true]{background:var(--brand-soft);box-shadow:inset 0 0 0 1.5px var(--brand)}
.bp-teil{position:relative;z-index:1;display:flex;align-items:center;gap:6px;padding:0 7px;overflow:hidden;font-size:10.5px;line-height:1;text-align:left;letter-spacing:.01em;color:#fff;background:var(--f,#3A3F45);cursor:grab}
.bp-teil span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bp-teil[aria-pressed=true]{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--brand);z-index:2}
.bp-teil.zieht{opacity:.35}
.bp-ziel{grid-column:2;z-index:3;margin:0 0 1px;border-radius:3px;background:rgba(0,159,227,.25);box-shadow:inset 0 0 0 2px var(--brand);pointer-events:none}
.bp-ziel.voll{background:rgba(180,35,24,.16);box-shadow:inset 0 0 0 2px var(--err)}
.g-server{--f:#33475B}.g-speicher{--f:#5A4E77}.g-netz{--f:#0F6E8C}.g-patch{--f:#2F7D5B}.g-strom{--f:#8A5A1C}.bp-teil.g-einbau{--f:#C9CDD1;color:#23272B}.g-einbau{--f:#AEB4B9}
.bp-liste h4{margin:0 0 6px;font-size:var(--fs-sm);font-weight:600}.bp-liste h4:not(:first-child){margin-top:14px}
.bp-wahl{display:flex;align-items:center;gap:9px;width:100%;min-height:34px;padding:5px 8px;border:0;border-radius:7px;background:none;font-size:var(--fs-sm);line-height:1.3;text-align:left}
.bp-wahl:hover:not([aria-disabled=true]){background:var(--fill)}
.bp-wahl i{flex:none;width:14px;height:calc(var(--h,1)*5px + 3px);max-height:24px;border-radius:2px;background:var(--f)}
.bp-wahl small{display:block;color:var(--ink-3);font-size:var(--fs-xs)}
.bp-wahl[aria-disabled=true]{color:var(--ink-3);cursor:default}.bp-wahl[aria-disabled=true] i{opacity:.4}
.bp-akt{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:40px;margin:0 0 10px;font-size:var(--fs-sm)}
.bp-akt b{margin-right:auto;font-weight:600}
.bp-pop{position:absolute;left:27px;right:8px;z-index:4;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px;padding:5px;border-radius:10px;background:#fff;box-shadow:var(--sh-lg)}
.bp-pop button{display:grid;place-items:center;height:36px;padding:0;border:0;border-radius:7px;background:var(--fill);font-size:17px;line-height:1}
.bp-pop button:hover{background:var(--fill-2)}
.bp-summe{margin:14px 0 0;padding:12px 14px;border-radius:10px;background:var(--fill);font-size:var(--fs-sm)}
.bp-summe b{font-weight:600}.bp-summe .bp-warn{color:#8A4B00;font-weight:600}.bp-summe button{min-height:34px;margin:8px 0 4px;padding:0 14px;border:0;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 1px var(--edge);font-size:var(--fs-sm);font-weight:600}.bp-summe button:hover{box-shadow:inset 0 0 0 1px var(--ink-2)}.bp-summe small{display:block;margin-top:4px;color:var(--ink-3);font-size:var(--fs-xs)}
@media (max-width:520px){.bp-feld{grid-template-columns:1fr 1fr;gap:12px}.bp-teil{font-size:9.5px;padding:0 5px}}
</style>`;
/** Zeile im Raster (ab 1) zu einer HE: oben steht die höchste, zwischen Abteilen eine Trennzeile */
const zeile = (he, felder) => { const n = felder.reduce((a, x) => a + x, 0); let f = 0, s = felder[0]; while (he > s && f < felder.length - 1) s += felder[++f]; return n - he + 1 + (felder.length - 1 - f); };
const raster = felder => [...felder].reverse().map(n => `repeat(${n},${HOCH}px)`).join(` ${TRENN}px `);
/** Schrank als HTML. wahl: gewählte unterste HE, ziel: markierte freie HE */
export function rackPlan(esc, plan, felder, { wahl = 0, ziel = 0, werkzeug = '' } = {}) {
  const voll = new Set(plan.plaetze.flatMap(p => Array.from({ length: p.hoehe }, (_, i) => p.he + i))), z = []; for (let he = plan.n; he > 0; he--) { const r = zeile(he, felder); z.push(`<span class="bp-nr" style="grid-row:${r}" aria-hidden="true">${he}</span>`); if (!voll.has(he)) z.push(`<button type="button" class="bp-frei" style="grid-row:${r}" data-bp-frei="${he}" aria-pressed="${he === ziel}" aria-label="Höheneinheit ${he}, frei"></button>`); }
  for (const p of plan.plaetze) z.push(`<button type="button" class="bp-teil g-${farbKlasse(p.id)}" style="grid-row:${zeile(p.he + p.hoehe - 1, felder)}/span ${p.hoehe}" data-bp-he="${p.he}" aria-pressed="${p.he === wahl}" aria-label="${esc(nameVon(p.id))}, Höheneinheit ${p.he}${p.hoehe > 1 ? ` bis ${p.he + p.hoehe - 1}` : ''}"><span>${esc((TECHNIK[p.id] || EINBAU[p.id]).kurz)}</span></button>`);
  // Knöpfe direkt unter dem gewählten Gerät, ganz unten im Schrank darüber
  const g = plan.plaetze.find(p => p.he === wahl); if (g && werkzeug) { const lage = he => { const r = zeile(he, felder) - 1; let y = 8, f = felder.length - 1, n = 0; for (let i = 0; i < r; i++) { if (n === felder[f]) { y += TRENN; f--; n = 0; } else { y += HOCH; n++; } } return y; }, unten = lage(g.he) + HOCH + 4; z.push(`<div class="bp-pop" style="${g.he > 4 ? `top:${unten}px` : `top:${lage(g.he + g.hoehe - 1) - 50}px`}">${werkzeug}</div>`); }
  return `<div class="bp-rack" data-bp-rack style="grid-template-rows:${raster(felder)}" role="group" aria-label="Rack-Plan">${z.join('')}</div>`;
}

/** raum: Teil des Raumplaners, ohne Füllen mit Blindblenden */
export function planer(k, { raum = false } = {}) {
  let wahl = 0, ziel = 0, zug = null, stumm = false; const w = () => k.werte(), felder = () => heFelder(w()), plan = () => belegung(w(), felder()), text = p => schreiben(p.filter(x => x.id !== 'x0').map(x => ({ he: x.he, id: x.id })));
  const frei = (plaetze, he, h, f = felder()) => { const n = f.reduce((a, x) => a + x, 0); let s = 0, gleich = false; for (const x of f) { if (he > s && he + h - 1 <= s + x) gleich = true; s += x; } return gleich && he > 0 && he + h - 1 <= n && !plaetze.some(p => p.he < he + h && p.he + p.hoehe > he); };
  /** Unterste HE für ein Teil der Höhe h: Oberkante an der gewünschten HE, sonst der nächste freie Platz darunter, dann darüber */
  const platz = (plaetze, oben, h) => { const n = plan().n; for (let he = (oben || n) - h + 1; he > 0; he--) if (frei(plaetze, he, h)) return he; for (let he = (oben || n) - h + 2; he <= n; he++) if (frei(plaetze, he, h)) return he; return 0; };
  const anzahlSetzen = (id, um) => { const m = EINBAU[id].merkmal, v = w()[m]; return m === 'leuchte' ? { leuchte: um > 0 ? 'ja' : 'nein' } : m === 'schublade' ? { schublade: um > 0 ? '1' : 'ohne' } : m === 'brand' ? { brand: um > 0 ? '1' : 'ohne' } : m === 'monitoring' ? { monitoring: um > 0 ? 'ja' : 'nein' } : { [m]: Math.max(0, (Number(v) || 0) + um * (VE[id] || 1)) }; };
  const uebernehmen = (plaetze, mehr = {}, fokus = 0) => { k.waehlen({ ...mehr, bestueckung: text(plaetze) }); if (fokus) document.querySelector(`[data-bp-he="${fokus}"]`)?.focus({ preventScroll: true }); };
  function hinzu(id, oben = ziel) {
    const p = plan().plaetze.filter(x => x.id !== 'x0'), h = heVon(id, w()), grund = hindernis(id, w()); if (grund) { k.toast(`${nameVon(id)}: ${grund}`); return; } if (id === 'xs' && w().schublade !== 'ohne') { k.toast('Eine Dokumentenschublade ist schon eingebaut.'); return; } if (id === 'xl' && w().leuchte === 'ja') { k.toast('Die Innenleuchte ist schon eingebaut.'); return; } if ((id === 'xt' && w().brand !== 'ohne') || (id === 'xm' && w().monitoring === 'ja')) { k.toast(`${EINBAU[id].name} ist schon eingebaut.`); return; }
    const he = platz(p, oben, h); if (!he) { k.toast(`Kein freier Platz mehr für ${nameVon(id)}.`); return; } const vor = JSON.stringify(anzahl(id)); wahl = he; ziel = 0; uebernehmen([...p, { he, id, hoehe: h }], EINBAU[id] ? anzahlSetzen(id, 1) : {}, he); if (EINBAU[id] && JSON.stringify(anzahl(id)) === vor) { wahl = 0; k.toast(`Mehr ${EINBAU[id].name === 'Rangierpanel' ? 'Rangierpanels' : 'davon'} passen in diese Ausführung nicht.`); k.geaendert({ ohne3d: true }); } ziel = he > 1 ? he - 1 : 0; if (ziel) k.geaendert({ ohne3d: true });
  }
  const anzahl = id => w()[EINBAU[id]?.merkmal];
  function weg(he) { const l = plan().plaetze, p = l.find(x => x.he === he); if (!p) return; wahl = 0; ziel = p.he + p.hoehe - 1; uebernehmen(l.filter(x => x !== p), EINBAU[p.id] ? anzahlSetzen(p.id, -1) : {}); }
  function rueckeAuf(he, neu) { const l = plan().plaetze.filter(x => x.id !== 'x0' || x.he === he), p = l.find(x => x.he === he); if (!p || neu === he || !frei(l.filter(x => x !== p), neu, p.hoehe)) return false; wahl = neu; uebernehmen(l.map(x => (x === p ? { ...p, he: neu } : x)), {}, neu); return true; }
  function schieben(he, s) { const l = plan().plaetze.filter(x => x.id !== 'x0'), p = l.find(x => x.he === he), n = plan().n; if (!p) return; const o = l.filter(x => x !== p); for (let q = he + s; q > 0 && q <= n; q += s) if (frei(o, q, p.hoehe)) { rueckeAuf(he, q); return; } }
  const heAn = y => { const r = document.querySelector('[data-bp-rack]'), f = felder(); if (!r) return 0; let q = y - r.getBoundingClientRect().top - 8, he = f.reduce((a, x) => a + x, 0); for (const n of [...f].reverse()) { if (q < n * HOCH) return Math.max(1, he - Math.max(0, Math.floor(q / HOCH))); q -= n * HOCH + TRENN; he -= n; } return 1; };
  /** Trägt eine PDU das Rack allein, wenn die andere ausfällt? Satz für die Zusammenfassung unter dem Plan */
  const stromText = p => { const v = w(), b = bedarf(p.plaetze, { wege: Number(v.pdus) || 2 }); if (!b.watt || !Number(v.pdus)) return ''; const d = pduPruefen(v.pduart, b), a = `${zahl(b.watt / 1000, 1)} von ${zahl(d.kw, 1)} kW`; if (!d.passt) { const nr = Object.values(PDU_REIHEN).find(l => l.includes(v.pduart))?.[1], gross = nr && nr !== v.pduart && pduPruefen(nr, b).passt ? nr : ''; return ['warn', !d.dosen ? 'Diese PDU hat zu wenig passende Steckdosen für die geplante Technik.' : `Zu viel für eine PDU mit ${d.name}: ${engpass(d.wo)}.${gross ? '' : ' Bitte auf mehrere Racks verteilen.'}`, gross]; } return ['', Number(v.pdus) > 1 ? `Strom: ${a} je PDU, reicht auch bei Ausfall einer Einspeisung.${d.hoechst.passt ? '' : ` Bei Höchstlast wird es zu knapp: ${engpass(d.hoechst.wo)}.`}` : `Strom: ${a}, ohne zweite Einspeisung.`]; };
  const html = () => {
    const v = w(), f = felder(), p = plan(), s = summe(p.plaetze), g = p.plaetze.find(x => x.he === wahl); if (!g) wahl = 0; const zeilen = id => { const t = TECHNIK[id], grund = hindernis(id, v), h = heVon(id, v); return `<button type="button" class="bp-wahl g-${farbKlasse(id)}" data-bp-neu="${id}"${grund ? ' aria-disabled="true"' : ''}><i style="--h:${h}"></i><span>${k.esc((t || EINBAU[id]).name)}${grund ? `<small>${k.esc(grund)}</small>` : ''}</span></button>`; };
    const gruppen = [...Object.entries(GRUPPEN).map(([id, n]) => [n, Object.keys(TECHNIK).filter(t => TECHNIK[t].gruppe === id)]), ['SCHÄFER Einbauten', Object.keys(EINBAU).filter(x => x !== 'x0' && !(raum && ['xt', 'xm'].includes(x)))]];
    return `${STIL}<div class="gruppe"><div class="gruppe-kopf"><h3>Vorlage</h3></div><div class="optionen">${VORLAGEN.map(([id, n]) => `<button type="button" class="opt" data-bp-vorlage="${id}"><span>${n}</span></button>`).join('')}<button type="button" class="opt" data-bp-vorlage=""><span>Leeren</span></button></div></div>
    <div class="gruppe"><div class="bp-akt" role="status">${g ? `<b>${k.esc(nameVon(g.id))}, HE ${g.he}${g.hoehe > 1 ? ` bis ${g.he + g.hoehe - 1}` : ''}</b>` : `<b>${ziel ? `HE ${ziel} gewählt` : 'Platz oder Gerät wählen'}</b>`}</div>
    <div class="bp-feld">${rackPlan(k.esc, p, f, { wahl, ziel, werkzeug: g ? `<button type="button" data-bp-tun="hoch" aria-label="Nach oben" title="Nach oben">↑</button><button type="button" data-bp-tun="runter" aria-label="Nach unten" title="Nach unten">↓</button>${['xs', 'xl', 'x0', 'xt', 'xm'].includes(g.id) ? '' : '<button type="button" data-bp-tun="noch" aria-label="Noch eins" title="Noch eins">+</button>'}<button type="button" data-bp-tun="weg" aria-label="Entfernen" title="Entfernen">×</button>` : '' })}<div class="bp-liste">${gruppen.map(([n, l]) => `<h4>${n}</h4>${l.map(zeilen).join('')}`).join('')}${!raum && p.frei > 0 && p.plaetze.length ? '<button type="button" class="bp-wahl g-einbau" data-bp-fuellen><i></i><span>Freie HE mit Blindblenden schließen</span></button>' : ''}</div></div>
    <p class="bp-summe"><b>${p.n - p.frei} von ${p.n} HE belegt</b>${s.geraete ? `, ${s.geraete} Geräte, rund ${zahl(s.kg)} kg, rund ${zahl(s.watt / 1000, 1)} kW` : ''}${(([art, t, nr] = []) => (t ? `<small${art ? ' class="bp-warn"' : ''}>${t}</small>${nr ? `<button type="button" data-bp-pdu="${nr}">PDU mit 3 × 32 A nehmen</button>` : ''}` : ''))(stromText(p) || [])}${p.kein.filter(x => TECHNIK[x]).length ? `<small>Ohne Platz: ${[...new Set(p.kein.filter(x => TECHNIK[x]).map(nameVon))].map(k.esc).join(', ')}</small>` : ''}<small>Gewicht und Leistung sind Richtwerte. Server, Netzwerktechnik und Kabel zeigen Ihre Planung und gehören nicht zum Angebot.</small></p></div>`;
  };
  function klick(e) {
    if (stumm) { stumm = false; if (e.target.closest?.('[data-bp-rack],[data-bp-neu]')) return true; } const q = s => e.target.closest?.(s); let b;
    if ((b = q('[data-bp-vorlage]'))) { const v = b.dataset.bpVorlage, x = v ? vorlage(v, w(), felder()) : { bestueckung: '', rangier: 0 }; wahl = ziel = 0; k.waehlen({ ...x, buerstenblenden: 0, blenden: 0, ...(v && w().pdus === '0' ? { pdus: '2' } : {}), ...(v ? { verkabelung: 'ja' } : {}) }); return true; }
    if ((b = q('[data-bp-neu]'))) { hinzu(b.dataset.bpNeu, ziel || (wahl ? wahl - 1 : 0)); return true; }
    if ((b = q('[data-bp-frei]'))) { const he = +b.dataset.bpFrei; ziel = ziel === he ? 0 : he; wahl = 0; k.geaendert({ ohne3d: true }); document.querySelector(`[data-bp-frei="${he}"]`)?.focus({ preventScroll: true }); return true; }
    if ((b = q('[data-bp-he]'))) { const he = +b.dataset.bpHe; wahl = wahl === he ? 0 : he; ziel = 0; k.geaendert({ ohne3d: true }); document.querySelector(`[data-bp-he="${he}"]`)?.focus({ preventScroll: true }); return true; }
    if ((b = q('[data-bp-tun]'))) { const t = b.dataset.bpTun; if (t === 'weg') weg(wahl); else if (t === 'hoch') schieben(wahl, 1); else if (t === 'runter') schieben(wahl, -1); else { const p = plan().plaetze.find(x => x.he === wahl); if (p) hinzu(p.id, wahl - 1); } document.querySelector(`[data-bp-tun="${t}"]`)?.focus({ preventScroll: true }); return true; }
    if ((b = q('[data-bp-pdu]'))) { k.waehlen({ pduart: b.dataset.bpPdu }); return true; }
    if (q('[data-bp-fuellen]')) { const p = plan(), n = p.frei + p.plaetze.filter(x => x.id === 'x0').length; k.waehlen({ blenden: Math.ceil(n / 10) * 10 }); return true; }
    return false;
  }
  /** Ziehen mit Maus oder Stift; auf dem Touchscreen bleibt das Scrollen frei, dort hilft die Leiste über dem Plan */
  function zeiger(e) {
    if (e.type === 'pointerdown') { if (e.pointerType === 'touch' || e.button) return; const t = e.target.closest?.('[data-bp-he]'), n = e.target.closest?.('[data-bp-neu]'); if (n?.getAttribute('aria-disabled') === 'true') return; if (t) { const he = +t.dataset.bpHe, p = plan().plaetze.find(x => x.he === he); zug = { he, id: p.id, h: p.hoehe, griff: heAn(e.clientY) - he, y: e.clientY, x: e.clientX, el: t }; } else if (n) zug = { he: 0, id: n.dataset.bpNeu, h: heVon(n.dataset.bpNeu, w()), griff: 0, y: e.clientY, x: e.clientX }; return; }
    if (!zug) return; if (e.type === 'pointermove') { if (!zug.an && Math.hypot(e.clientX - zug.x, e.clientY - zug.y) < 5) return; zug.an = true; zug.el?.classList.add('zieht'); const r = document.querySelector('[data-bp-rack]'); if (!r) return; const b = r.getBoundingClientRect(), drin = e.clientX > b.left - 30 && e.clientX < b.right + 30 && e.clientY > b.top - 20 && e.clientY < b.bottom + 20; let m = r.querySelector('.bp-ziel'); if (!drin) { m?.remove(); zug.neu = 0; return; } e.preventDefault?.();
      const n = plan().n, neu = Math.max(1, Math.min(n - zug.h + 1, heAn(e.clientY) - zug.griff)), ok = frei(plan().plaetze.filter(x => x.id !== 'x0' && x.he !== zug.he), neu, zug.h); if (!m) { m = document.createElement('div'); r.append(m); } m.className = `bp-ziel${ok ? '' : ' voll'}`; m.style.gridRow = `${zeile(neu + zug.h - 1, felder())}/span ${zug.h}`; zug.neu = ok ? neu : 0; return; }
    const z = zug; zug = null; z.el?.classList.remove('zieht'); document.querySelector('.bp-ziel')?.remove(); if (!z.an) return; stumm = true; setTimeout(() => { stumm = false; }, 60); if (e.type === 'pointerup' && z.neu) { if (z.he) rueckeAuf(z.he, z.neu); else hinzu(z.id, z.neu + z.h - 1); }
  }
  /** Aufzählung gleicher Geräte: [['Server 2 HE', 8] …] */
  const liste = () => { const m = new Map(); for (const p of plan().plaetze) if (TECHNIK[p.id]) m.set(p.id, (m.get(p.id) || 0) + 1); return [...m].map(([id, n]) => [nameVon(id), n]); };
  const hinweis = () => { const l = liste(); if (!l.length) return ''; const p = plan(), s = summe(p.plaetze); return [`Geplante Bestückung (nicht Teil des Angebots, rund ${zahl(s.kg)} kg und ${zahl(s.watt / 1000, 1)} kW):`, ...p.plaetze.filter(x => x.id !== 'x0').map(x => `HE ${String(x.he).padStart(2, '0')}${x.hoehe > 1 ? `–${String(x.he + x.hoehe - 1).padStart(2, '0')}` : ''}: ${nameVon(x.id)}`)].join('\n'); };
  return {
    schritt: { id: 'bestueckung', name: 'Bestückung', ansicht: 'open', html, klick, zeiger, text: () => { const p = plan(), n = summe(p.plaetze).geraete; return n ? `${n} Geräte, ${p.n - p.frei} von ${p.n} HE` : 'Keine Geräte'; }, zeilen: ICON => liste().map(([name, n]) => ({ bild: `<span class="zs-sym">${ICON.wuerfel}</span>`, name: `${name} (Planung)`, wert: `${n} Stück` })) },
    extras: { schluessel: [], lesen: () => ({}), setzen() { wahl = ziel = 0; }, gewaehlt() {}, hinweis, kurz: () => (liste().length ? ['Bestückung geplant'] : []), fuerVorschau: () => ({}) },
  };
}
