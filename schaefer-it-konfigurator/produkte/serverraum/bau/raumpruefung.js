/* =====================================================================
   Technische Prüfung des Raumplans: Strom, USV, Kühlung, Wasser, Luft, Gewicht, Wege und Höhe
   ---------------------------------------------------------------------
   technik(l, w) → [{ id, art, titel, wert, text }]: art 'ok' | 'warnung' | 'info'; wert = kurze Zahl für die Zeile, text = ein Satz, nur wenn etwas zu tun ist.
   Eine Prüfung ersetzt keine Fachplanung: Selektivität, Leitungslängen, Statik und Brandschutz gehören zum Projekt.
   Inhalt: wege · zonen · technik · hoeheTechnik
   ===================================================================== */
import { SAEULE, bodenFuerWasser, breiteVon, brauchtSchott, ecken, gaenge, imRahmen, imRaum, istRack, lesenObjekte, masseReihe, pruefen, rackDaten, rohrnetzDaten, typVon, zaehlen, zusatzGeraete } from './raumplan.js';
import { kuehlerDaten } from './auslegung.js';
import { mass } from './masse.js';

const zahl = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s }), kw = v => zahl(v, v < 25 ? 1 : 0), reihe = i => `Reihe ${String.fromCharCode(65 + i)}`;
/** Statische Belastbarkeit des IS-1 (Rack-Katalog S. 16) */
export const TRAGLAST = 1800;

/** Welche Rackseiten erreicht man von einer Raumtür auf einem 900 mm breiten Weg? Raster 100 mm. Rückgabe: { tueren, zu: [{ reihe, vorn }] } */
export function wege(l, w) {
  const B = Number(w.raumbreite), T = Number(w.raumtiefe), nx = Math.round(B / 100), nz = Math.round(T / 100), voll = new Uint8Array(nx * nz), sperren = (x0, x1, z0, z1) => { for (let i = Math.max(0, Math.floor((x0 + B / 2 + 1) / 100)); i < Math.min(nx, Math.ceil((x1 + B / 2 - 1) / 100)); i++) for (let j = Math.max(0, Math.floor((z0 + T / 2 + 1) / 100)); j < Math.min(nz, Math.ceil((z1 + T / 2 - 1) / 100)); j++) voll[j * nx + i] = 1; };
  for (const r of l) { const e = ecken(r, w); sperren(e.x0, e.x1, e.z0, e.z1); } const dinge = lesenObjekte(w.objekte).map(o => imRahmen(o, w)), s = SAEULE / 2; for (const o of dinge) if (o.art === 'S') sperren(o.a * 100 - s, o.a * 100 + s, o.b * 100 - s, o.b * 100 + s);
  // Summenfeld: Ein Quadrat von 9 × 9 Feldern um (i, j) ist frei, wenn seine Summe 0 ist
  const S = new Int32Array((nx + 1) * (nz + 1)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) S[(j + 1) * (nx + 1) + i + 1] = voll[j * nx + i] + S[j * (nx + 1) + i + 1] + S[(j + 1) * (nx + 1) + i] - S[j * (nx + 1) + i];
  const frei = (i, j) => { const a = i - 4, b = i + 5, c = j - 4, d = j + 5; return a >= 0 && c >= 0 && b <= nx && d <= nz && S[d * (nx + 1) + b] - S[c * (nx + 1) + b] - S[d * (nx + 1) + a] + S[c * (nx + 1) + a] === 0; };
  const da = new Uint8Array(nx * nz), rand = [], tueren = dinge.filter(o => o.art === 'T'); for (const o of tueren) { const p = o.b * 100, [x, z] = [[p, -T / 2 + 450], [B / 2 - 450, p], [p, T / 2 - 450], [-B / 2 + 450, p]][o.a], i = Math.floor((x + B / 2) / 100), j = Math.floor((z + T / 2) / 100); for (let q = -2; q <= 2; q++) { const [a, c] = o.a % 2 ? [i, j + q] : [i + q, j]; if (a >= 0 && c >= 0 && a < nx && c < nz && frei(a, c) && !da[c * nx + a]) { da[c * nx + a] = 1; rand.push([a, c]); } } }
  while (rand.length) { const [i, j] = rand.pop(); for (const [a, c] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (a >= 0 && c >= 0 && a < nx && c < nz && !da[c * nx + a] && frei(a, c)) { da[c * nx + a] = 1; rand.push([a, c]); } }
  const zu = []; if (tueren.length) l.forEach((r, n) => { const { orte } = masseReihe(r, w), t = Number(w.tiefe) / 2; for (const vorn of [true, false]) { const fehlt = r.plaetze.some((p, k) => { if (p === 'L') return false; for (let ab = 450; ab <= 850; ab += 100) for (let q = -300; q <= 300; q += 100) { const [x, z] = imRaum(r, orte[k] + q, (vorn ? 1 : -1) * (t + ab)), i = Math.floor((x + B / 2) / 100), j = Math.floor((z + T / 2) / 100); if (i >= 0 && j >= 0 && i < nx && j < nz && da[j * nx + i]) return false; } return true; }); if (fehlt) zu.push({ reihe: n, vorn }); } });
  return { tueren: tueren.length, zu };
}

/** Bereiche mit eigener Luft: je eingehauster Kaltgang einer, alles andere zusammen der Raum. { name, watt, kuehler } */
export function zonen(l, w) {
  const g = w.einhausung === 'kalt' ? gaenge(l, w).filter(x => x.passt) : [], wo = new Map(); g.forEach((x, i) => { wo.set(x.a, i); wo.set(x.b, i); }); const z = g.map((x, i) => ({ name: g.length > 1 ? `Kaltgang ${i + 1}` : 'Kaltgang', watt: 0, kuehler: 0 })); let rest = null;
  l.forEach((r, i) => { let k = 0; const q = wo.has(i) ? z[wo.get(i)] : (rest ||= { name: 'Raum', watt: 0, kuehler: 0 }); for (const p of r.plaetze) { if (p === 'K') q.kuehler++; if (istRack(p)) q.watt += rackDaten(p, w, zusatzGeraete(k++, w)).s.watt; } }); return [...z, ...(rest && (rest.watt || rest.kuehler) ? [rest] : [])];
}
/** Kühler in den Bereichen ergänzen, in denen Leistung oder Reserve fehlt: in der Mitte des längsten Rackblocks, im Kaltgang auf beiden Seiten gleich, damit die Dachelemente passen. Der Raum wächst bei Bedarf mit. null = kein Platz oder nichts zu tun */
export function kuehlerErgaenzen(l0, w) {
  const l = l0.map(r => ({ ...r, plaetze: [...r.plaetze] })), q = kuehlerDaten(w).kw; let getan = false;
  for (let runde = 0; runde < 12; runde++) { const g = w.einhausung === 'kalt' ? gaenge(l, w).filter(x => x.passt) : [], z = zonen(l, w), k = z.findIndex(x => x.watt > 500 && x.watt / 1000 > (x.kuehler - 1) * q); if (k < 0) break; const imGang = k < g.length, paar = imGang ? [g[k].a, g[k].b] : [], frei = l.map((r, i) => i).filter(i => !g.some(x => x.a === i || x.b === i)), i = imGang ? paar[0] : frei.sort((a, b) => l[b].plaetze.filter(istRack).length / (1 + l[b].plaetze.filter(p => p === 'K').length) - l[a].plaetze.filter(istRack).length / (1 + l[a].plaetze.filter(p => p === 'K').length))[0]; if (i === undefined) return null;
    const p = l[i].plaetze; let lang = [0, 0], a = 0; p.forEach((c, n) => { if (!istRack(c)) { a = n + 1; return; } if (n + 1 - a > lang[1] - lang[0]) lang = [a, n + 1]; }); const an = Math.round((lang[0] + lang[1]) / 2), n = p.length; if (n >= 24) return null; p.splice(an, 0, 'K'); if (imGang) l[paar[1]].plaetze.splice(l[paar[1]].plaetze.length - an, 0, 'K'); getan = true; }
  if (!getan) return null; const e = l.map(r => ecken(r, w)), e0 = l0.map(r => ecken(r, w)), mehr = (a, b) => Math.max(0, ...e.map((c, i) => Math.max(c[b] - e0[i][b], e0[i][a] - c[a]))) * 2, auf = (v, d, max) => Math.min(max, Math.ceil((Number(v) + d) / 600) * 600); return { plan: l, raumbreite: auf(w.raumbreite, mehr('x0', 'x1'), 24000), raumtiefe: auf(w.raumtiefe, mehr('z0', 'z1'), 18000) };
}
/** Gegenüberstehende Reihen gleich machen: Die längere gibt Lage und Aufteilung vor, in der anderen kommen Kühler gegenüber Kühlern und leere Racks in die Lücken. null = nichts zu tun oder es hilft nicht */
export function reihenAngleichen(l0, w) {
  if (w.einhausung !== 'kalt') return null; const l = l0.map(r => ({ ...r, plaetze: [...r.plaetze] })), offen = gaenge(l, w).filter(x => !x.passt || !x.teilung); if (!offen.length) return null; const fertig = new Set(), b = p => breiteVon(p, w);
  for (const x of offen) { if (fertig.has(x.a) || fertig.has(x.b)) continue; const [fuehrt, folgt] = masseReihe(l[x.a], w).len >= masseReihe(l[x.b], w).len ? [x.a, x.b] : [x.b, x.a], rest = [...l[folgt].plaetze].reverse(); // von der anderen Seite gesehen läuft die Reihe umgekehrt
    const neu = l[fuehrt].plaetze.map(p => { const j = rest.findIndex(q => (p === 'K') === (q === 'K') && q !== 'L' && b(q) === b(p)); if (j === 0 || (j > 0 && rest.slice(0, j).every(q => q === 'L' || (q === 'K') !== (p === 'K') || b(q) !== b(p)) && rest[0] === 'L')) { rest.splice(0, j); return rest.shift(); } return p === 'K' ? 'K' : p === 'L' ? 'l' : b('l') === b(p) ? 'l' : p; });
    l[fuehrt].plaetze = l[fuehrt].plaetze.map(p => (p === 'L' ? 'l' : p)); l[folgt].plaetze = neu.reverse(); const laengs = x.laengs, quer = laengs === 'x' ? 'z' : 'x', gang = [1000, 1200, 1800].sort((p, q) => Math.abs(p - x.gang) - Math.abs(q - x.gang))[0], ab = (gang + Number(w.tiefe)) / 100; l[folgt][laengs] = l[fuehrt][laengs]; l[folgt][quer] = l[fuehrt][quer] + (fuehrt === x.a ? 1 : -1) * ab; fertig.add(x.a).add(x.b); }
  return pruefen(l, w).length < pruefen(l0, w).length ? l : null;
}
/** Alle Prüfungen in der Reihenfolge der Anzeige */
export function technik(l, w) {
  const aus = [], z = zaehlen(l, w), typen = Object.keys(z.typ).map(p => ({ p, n: typVon(p, w).name, ...rackDaten(p, w) })), plan = pruefen(l, w), dazu = (id, art, titel, wert, text = '') => aus.push({ id, art, titel, wert, text }); if (!l.length) return aus;
  // Wege und Abstände
  const W = wege(l, w), zu = W.zu.filter(q => !plan.some(h => h.reihe === q.reihe)); dazu('wege', plan.length || zu.length || !W.tueren ? 'warnung' : 'ok', 'Platz und Wege', plan.length || zu.length ? '' : W.tueren ? 'alles erreichbar' : '', [...plan.map(h => h.text), ...zu.map(q => `${reihe(q.reihe)} ist ${q.vorn ? 'vorn' : 'hinten'} nicht auf einem 900 mm breiten Weg erreichbar.`), ...(W.tueren ? [] : ['Es fehlt eine Raumtür.'])].join(' '));
  // Strom: eine PDU trägt das ganze Rack
  const mit = typen.filter(t => t.v.pdus !== '0'), schlecht = mit.filter(t => !t.pdu.passt), voll = [...mit].sort((a, b) => b.pdu.last - a.pdu.last)[0]; if (voll) dazu('strom', schlecht.length ? 'warnung' : 'ok', 'Strom je Rack', `${kw(voll.pdu.watt / 1000)} von ${kw(voll.pdu.kw)} kW`, schlecht.map(t => (t.pdu.dosen ? `${t.n}: ${kw(t.pdu.watt / 1000)} kW sind zu viel für eine PDU mit ${t.pdu.name}. Bis 3 × 63 A gibt es auf Anfrage.` : `${t.n}: zu wenig Steckdosen an der PDU.`)).join(' '));
  // USV: Leistungsmodule in den USV-Racks tragen den ganzen Raum, einzelne USV-Geräte nur ihr eigenes Rack
  const last = z.it / 1000, zentral = typen.reduce((a, t) => a + z.typ[t.p] * t.b.plaetze.filter(x => x.id === 'uv').length * 25, 0); if (last > 0.5) dazu('usv', !zentral ? 'info' : zentral + 0.05 >= last ? 'ok' : 'warnung', 'USV', zentral ? `${kw(zentral)} kW für ${kw(last)} kW` : z.usv ? 'nur in einzelnen Racks' : 'keine geplant', zentral && zentral + 0.05 < last ? 'Die USV trägt nicht die ganze Technik, bitte ein USV-Rack ergänzen.' : '');
  // Kühlung je Bereich, auch bei Ausfall eines Kühlers
  const q = kuehlerDaten(w); if (!z.kuehler) { if (z.watt > 500) dazu('kuehlung', 'info', 'Kühlung', 'keine Kühler geplant', `Die Raumkühlung muss ${kw(z.watt / 1000)} kW abführen.`); }
  else { const zo = zonen(l, w).filter(x => x.watt > 500 || x.kuehler), knapp = zo.filter(x => x.watt / 1000 > x.kuehler * q.kw), ohneReserve = zo.filter(x => !knapp.includes(x) && x.watt / 1000 > (x.kuehler - 1) * q.kw); dazu('kuehlung', knapp.length ? 'warnung' : ohneReserve.length ? 'info' : 'ok', 'Kühlung', `${kw(z.kuehlung)} kW für ${kw(z.watt / 1000)} kW`, knapp.length ? `${knapp.map(x => (x.kuehler ? `${x.name}: ${kw(x.watt / 1000)} kW Wärme, aber nur ${kw(x.kuehler * q.kw)} kW Kühlung.` : `${x.name}: ${kw(x.watt / 1000)} kW Wärme ohne Kühler.`)).join(' ')} Bitte SideCooler ergänzen.` : ohneReserve.length ? 'Fällt ein Kühler aus, reicht die Kühlung nicht mehr.' : ''); }
  // Kaltwasser oder Kältemittel
  if (z.kuehler) { const hb = Number(w.doppelboden); if (w.kuehlerart === 'dx' && hb && hb < bodenFuerWasser(l, w)) dazu('wasser', 'warnung', 'Kältemittel R32', '', `Für Leitungen und Kabelrinnen sollte der Doppelboden mindestens ${bodenFuerWasser(l, w)} mm hoch sein.`); else if (w.kuehlerart === 'dx') dazu('wasser', 'info', 'Kältemittel R32', `${z.kuehler} Außengerät${z.kuehler > 1 ? 'e' : ''}`, 'Leitungen bis 50 m Länge und 30 m Höhe. R32 ist schwer entflammbar, der Raum wird nach DIN EN 378 geprüft.'); else { const n = bodenFuerWasser(l, w), r = rohrnetzDaten(l, w); dazu('wasser', hb && hb < n ? 'warnung' : 'ok', 'Kaltwasser 18/24 °C', `${zahl(z.wasser, 1)} m³/h, DN ${r.haupt.dn}`, hb && hb < n ? `Für die Rohre sollte der Doppelboden mindestens ${n} mm hoch sein.` : ''); } }
  // Trennung von kalter und warmer Luft
  if (brauchtSchott(l, w)) dazu('luft', w.schottung === 'nein' ? 'warnung' : 'ok', 'Luftführung', w.schottung === 'nein' ? '' : 'kalt und warm getrennt', w.schottung === 'nein' ? 'Mit Einhausung oder SideCooler sind Schottsets und Blindblenden nötig.' : '');
  // Gewicht
  const schwer = [...typen].sort((a, b) => b.s.kg - a.s.kg)[0]; if (schwer?.s.kg) dazu('gewicht', schwer.s.kg > TRAGLAST ? 'warnung' : 'ok', 'Gewicht je Rack', `${zahl(schwer.s.kg)} von ${zahl(TRAGLAST)} kg`, schwer.s.kg > TRAGLAST ? `${schwer.n} ist zu schwer.` : '');
  // Kabelweg und Raumhöhe
  const oben = hoeheTechnik(w), rh = Number(w.raumhoehe), kabel = Number(w.doppelboden) || (w.trasse !== 'ohne' && w.stromtrasse === 'ja'); dazu('hoehe', oben > rh || !kabel ? 'warnung' : 'ok', 'Kabel und Höhe', oben > rh || !kabel ? '' : `${zahl(rh - oben)} mm Luft bis zur Decke`, [oben > rh ? `Die Technik ist ${zahl(oben)} mm hoch, der Raum nur ${zahl(rh)} mm.` : '', kabel ? '' : 'Ohne Doppelboden laufen Daten und Strom über den Racks, bitte beide Trassen wählen.'].filter(Boolean).join(' ')); return aus;
}
/** Oberkante der Technik über dem fertigen Boden: Racks, Dach, Trassen und bei Räumen ohne Doppelboden die Kaltwasserleitungen (mm) */
export function hoeheTechnik(w) { const rack = Number(w.hoehe) + mass('is1', 'dach') + 2, trasse = w.trasse !== 'ohne' ? 280 : w.stromtrasse === 'ja' ? 200 : 0, wasser = !Number(w.doppelboden) && /K/.test(w.plan || '') ? (w.kuehlerart === 'dx' ? 400 : 520) : 0; return Math.round(rack + Math.max(trasse, wasser, w.einhausung === 'kalt' ? 60 : 0)); }
