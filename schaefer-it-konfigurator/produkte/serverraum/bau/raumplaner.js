/* =====================================================================
   Schritt „Raumplan“: Grundriss mit Rackreihen zum Verschieben, Drehen und Umbauen, dazu der Inhalt je Racktyp
   ---------------------------------------------------------------------
   raumplaner(k) liefert { schritt, extras } für paket(). Stand: Merkmale „plan“ und „typen“ (raumplan.js); Stückzahlen für die Artikel
   (abgeleitet) werden bei jeder Änderung mitgesetzt.
   ===================================================================== */
import { TYPEN, KUEHLLEISTUNG, MAX_PLAETZE, MAX_REIHEN, RAUMVORLAGEN, abgeleitet, angleichen, breiteVon, ecken, gaenge, istRack, lesenRaum, lesenTypen, masseReihe, pruefen, rackWerte, raumVorlage, schreibenRaum, schreibenTypen, zaehlen } from './raumplan.js';
import { planer } from './planer.js';
import { nameVon } from './belegung.js';
import { TECHNIK } from './technik.js';

const zahl = (v, s = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: s }), name = i => `Reihe ${String.fromCharCode(65 + i)}`;
const STIL = `<style>
svg.rp{display:block;width:100%;height:auto;max-height:52vh;border-radius:10px;background:#F2F4F5;box-shadow:inset 0 0 0 1px var(--line-2);stroke:none;fill:none;touch-action:pan-y;user-select:none;-webkit-user-select:none}
.rp text{stroke:none;font-family:var(--font)}
.rp-reihe{cursor:grab;touch-action:none}.rp-reihe.zieht{cursor:grabbing;opacity:.8}
.rp-platz:focus{outline:none}.rp-platz:focus-visible .rp-rand{stroke:var(--brand);stroke-width:40}
.rp-akt{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:36px;margin:0 0 10px;font-size:var(--fs-sm)}
.rp-akt b{margin-right:auto;font-weight:600}
.rp-akt button{min-height:34px;min-width:34px;padding:0 11px;border:0;border-radius:8px;background:var(--fill);font-size:var(--fs-sm)}
.rp-akt button:hover{background:var(--fill-2)}
.rp-typen{margin:12px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:6px}
.rp-typen button{display:flex;align-items:center;gap:8px;min-height:38px;padding:6px 10px;border:0;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 1px var(--line-2);font-size:var(--fs-sm);line-height:1.25;text-align:left}
.rp-typen button:hover{box-shadow:inset 0 0 0 1px var(--ink-2)}.rp-typen button[aria-pressed=true]{background:var(--sel);box-shadow:inset 0 0 0 1.5px var(--brand);font-weight:600}
.rp-typen i{flex:none;width:12px;height:12px;border-radius:3px}
.rp-hinweis{margin:10px 0 0;padding:10px 12px;border-radius:9px;background:var(--warn-soft);color:var(--warn);font-size:var(--fs-sm)}
.rp-summe{margin:14px 0 0;padding:12px 14px;border-radius:10px;background:var(--fill);font-size:var(--fs-sm)}.rp-summe small{display:block;margin-top:4px;color:var(--ink-3);font-size:var(--fs-xs)}
table.rp-liste{width:100%;border-collapse:collapse;font-size:var(--fs-sm)}.rp-liste th{padding:16px 0 6px;text-align:left;font-weight:600}.rp-liste td{padding:7px 0;border-top:1px solid var(--line);vertical-align:top}.rp-liste td:first-child{width:52px;font-weight:600}.rp-liste td:last-child{width:104px;text-align:right;color:var(--ink-2);white-space:nowrap}
</style>`;

export function raumplaner(k) {
  let ri = -1, pi = -1, zug = null, stumm = false, editor = '', alt = null; const w = () => k.werte(), plan = () => lesenRaum(w().plan);
  const uebernehmen = (l, mehr = {}) => { const x = { ...w(), ...mehr }; k.waehlen({ ...mehr, plan: schreibenRaum(l), ...abgeleitet(l, x) }); alt = { ...w() }; };
  const fokus = () => document.querySelector(`[data-rp-platz="${ri}.${pi}"]`)?.focus({ preventScroll: true }), neu = () => k.geaendert({ ohne3d: true });
  // Inhalt eines Racktyps mit demselben Plan wie beim einzelnen Rack
  const typK = { esc: k.esc, toast: k.toast, geaendert: k.geaendert, werte: () => rackWerte(editor || 's', w()), waehlen(x) { if (!('bestueckung' in x)) return; const typen = schreibenTypen({ ...lesenTypen(w().typen), [editor]: x.bestueckung }); k.waehlen({ typen, ...abgeleitet(plan(), { ...w(), typen }) }); } }, rack = planer(typK, { raum: true });

  /* ---------- Zeichnung ---------- */
  function grundriss(l, x) {
    const RB = +x.raumbreite, RT = +x.raumtiefe, r = 420, T = +x.tiefe, linien = []; for (let a = -RB / 2 + 600; a < RB / 2; a += 600) linien.push(`M${a} ${-RT / 2}V${RT / 2}`); for (let a = -RT / 2 + 600; a < RT / 2; a += 600) linien.push(`M${-RB / 2} ${a}H${RB / 2}`);
    const kalt = gaenge(l, x).map(q => { const [a, b, c, d] = q.laengs === 'x' ? [q.von, q.mitte - q.gang / 2, q.bis - q.von, q.gang] : [q.mitte - q.gang / 2, q.von, q.gang, q.bis - q.von], cx = q.laengs === 'x' ? (q.von + q.bis) / 2 : q.mitte, cz = q.laengs === 'x' ? q.mitte : (q.von + q.bis) / 2; return `<rect x="${a}" y="${b}" width="${c}" height="${d}" fill="#BFE6F8" ${q.passt && x.einhausung === 'kalt' ? 'stroke="#009FE3" stroke-width="36"' : 'opacity=".55"'}/><text x="${cx}" y="${cz}" font-size="190" fill="#0077B3" text-anchor="middle" dominant-baseline="central"${q.laengs === 'x' ? '' : ` transform="rotate(-90 ${cx} ${cz})"`}>Kaltgang ${zahl(q.gang)} mm</text>`; }).join('');
    const reihen = l.map((q, i) => { const { len, orte } = masseReihe(q, x), an = i === ri; return `<g class="rp-reihe" data-rp-reihe="${i}" transform="translate(${q.x * 100} ${q.z * 100}) rotate(${-q.r * 90})">${q.plaetze.map((p, j) => { const b = breiteVon(p, x), t = TYPEN[p], hier = an && j === pi; return `<g class="rp-platz" data-rp-platz="${i}.${j}" tabindex="0" role="button" aria-pressed="${hier}" aria-label="${name(i)}, Platz ${j + 1}: ${t.name}"><rect class="rp-rand" x="${orte[j] - b / 2 + 12}" y="${-T / 2 + 12}" width="${b - 24}" height="${T - 24}" rx="26" fill="${t.farbe}" ${p === 'L' ? 'fill-opacity=".5" stroke="#A9B0B6" stroke-width="14" stroke-dasharray="60 50"' : ''}/>${hier ? `<rect x="${orte[j] - b / 2 + 26}" y="${-T / 2 + 26}" width="${b - 52}" height="${T - 52}" rx="18" stroke="#fff" stroke-width="44"/>` : ''}${p === 'L' ? '' : `<path d="M${orte[j] - b / 2 + 60} ${T / 2 - 40}H${orte[j] + b / 2 - 60}" stroke="#fff" stroke-opacity=".85" stroke-width="34"/>`}<text transform="translate(${orte[j]} ${-30}) rotate(${q.r === 2 ? 180 : q.r % 2 ? 90 * (q.r === 1 ? 1 : -1) : 0}) ${b < 400 || q.r % 2 ? 'rotate(-90)' : ''}" font-size="${b < 400 ? 170 : t.kurz.length > 6 ? (b < 700 ? 118 : 158) : b < 700 ? 150 : 185}" font-weight="600" fill="${p === 'L' ? '#7A8187' : '#fff'}" text-anchor="middle" dominant-baseline="central">${t.kurz}</text></g>`; }).join('')}${an ? `<rect x="${-len / 2 - 40}" y="${-T / 2 - 40}" width="${len + 80}" height="${T + 80}" rx="50" stroke="#009FE3" stroke-width="40"/>` : ''}<g transform="translate(${-len / 2 - 210} 0) rotate(${q.r * 90})"><circle r="150" fill="#fff" stroke="${an ? '#009FE3' : '#B9C0C6'}" stroke-width="22"/><text font-size="190" font-weight="600" fill="#23272B" text-anchor="middle" dominant-baseline="central">${String.fromCharCode(65 + i)}</text></g></g>`; }).join('');
    return `<svg class="rp" data-rp viewBox="${-RB / 2 - r} ${-RT / 2 - r} ${RB + 2 * r} ${RT + 2 * r}" role="group" aria-label="Grundriss"><rect x="${-RB / 2}" y="${-RT / 2}" width="${RB}" height="${RT}" fill="#fff" stroke="#8E969D" stroke-width="70"/><path d="${linien.join('')}" stroke="#E3E7E9" stroke-width="10"/><path d="M${RB / 2} ${RT / 2 - 2060}V${RT / 2 - 940}" stroke="#fff" stroke-width="80"/><path d="M${RB / 2} ${RT / 2 - 2060}h-1100a1100 1100 0 0 0 1100 1100" stroke="#B9C0C6" stroke-width="16"/>${kalt}${reihen}<text x="0" y="${RT / 2 + 230}" font-size="200" fill="#5A6066" text-anchor="middle">${zahl(RB / 1000, 1)} m</text><text transform="translate(${-RB / 2 - 220} 0) rotate(-90)" font-size="200" fill="#5A6066" text-anchor="middle">${zahl(RT / 1000, 1)} m</text></svg>`;
  }
  const html = () => {
    const x = w(), l = plan(); if (editor) { const n = zaehlen(l, x).typ[editor] || 0; return `<div class="gruppe"><div class="rp-akt">${STIL}<b>${TYPEN[editor].name}${n ? `, gilt für ${n === 1 ? 'dieses Rack' : `alle ${n} Racks dieses Typs`}` : ''}</b><button type="button" data-rp-tun="zurueck">Zurück zum Raumplan</button></div></div>${rack.schritt.html()}`; }
    if (ri >= l.length) ri = pi = -1; if (ri >= 0 && pi >= l[ri].plaetze.length) pi = l[ri].plaetze.length - 1; const z = zaehlen(l, x), h = pruefen(l, x), p = ri >= 0 ? l[ri].plaetze[pi] : '', kw = z.watt / 1000, kalt = z.kuehler * (KUEHLLEISTUNG[x.kuehlerart] || 40);
    return `${STIL}<div class="gruppe"><div class="gruppe-kopf"><h3>Vorlage</h3></div><div class="optionen">${RAUMVORLAGEN.map(([id, n, t]) => `<button type="button" class="opt" data-rp-vorlage="${id}"><span>${n}<span class="zusatz">${t}</span></span></button>`).join('')}</div></div>
    <div class="gruppe"><div class="rp-akt" role="status">${p ? `<b>${name(ri)}, ${TYPEN[p].name}</b>${istRack(p) ? '<button type="button" data-rp-tun="inhalt">Bestückung ändern</button>' : ''}<button type="button" data-rp-tun="davor">+ links</button><button type="button" data-rp-tun="danach">+ rechts</button><button type="button" data-rp-tun="weg">Entfernen</button>` : `<b>${l.length ? 'Rack antippen oder Reihe ziehen' : 'Noch keine Racks im Raum'}</b><button type="button" data-rp-tun="reihe">+ Reihe</button>`}</div>
    ${grundriss(l, x)}
    ${p ? `<div class="rp-typen">${Object.entries(TYPEN).map(([id, t]) => `<button type="button" data-rp-typ="${id}" aria-pressed="${id === p}"><i style="background:${t.farbe}"></i>${t.name}</button>`).join('')}</div>
    <div class="rp-akt"><b>${name(ri)} verschieben</b>${[['links', '←', 'Nach links'], ['hinten', '↑', 'Nach hinten'], ['vorn', '↓', 'Nach vorn'], ['rechts', '→', 'Nach rechts']].map(([id, t, a]) => `<button type="button" data-rp-tun="${id}" aria-label="${a}">${t}</button>`).join('')}<button type="button" data-rp-tun="drehen">Drehen</button><button type="button" data-rp-tun="gegenueber">Gegenüber ergänzen</button><button type="button" data-rp-tun="doppelt">Verdoppeln</button><button type="button" data-rp-tun="reiheweg">Reihe löschen</button></div>` : ''}
    ${h.length ? `<p class="rp-hinweis">${h.map(q => k.esc(q.text)).join('<br>')}</p>` : ''}
    <p class="rp-summe"><b>${z.racks} Racks</b>${z.kuehler ? `, ${z.kuehler} SideCooler` : ''}${z.geraete ? `, ${z.geraete} Geräte, rund ${zahl(z.kg / 1000, 1)} t Technik, rund ${zahl(kw)} kW` : ''}, ${z.heFrei} HE frei${z.kuehler ? `<small>Kühlung zusammen bis ${zahl(kalt)} kW${kw > kalt ? '. Das reicht für die geplante Technik nicht, bitte SideCooler ergänzen.' : '.'}</small>` : kw > 1 ? '<small>Noch keine Kühlung im Raum.</small>' : ''}<small>Gewicht und Leistung sind Richtwerte. Server, Netzwerktechnik und Kabel zeigen Ihre Planung und gehören nicht zum Angebot.</small></p></div>`;
  };

  /* ---------- Bedienung ---------- */
  const kopie = l => l.map(r => ({ ...r, plaetze: [...r.plaetze] }));
  function tun(t) {
    const l = kopie(plan()), r = l[ri], x = w();
    if (t === 'reihe') { if (l.length >= MAX_REIHEN) { k.toast(`Höchstens ${MAX_REIHEN} Reihen.`); return; } const belegt = l.map(q => ecken(q, x)), T = +x.tiefe; let z = -x.raumtiefe / 2 + 900 + T / 2; while (belegt.some(q => q.z0 < z + T / 2 + 850 && q.z1 > z - T / 2 - 850) && z < x.raumtiefe / 2) z += 100; if (z + T / 2 > x.raumtiefe / 2) z = 0; l.push({ x: 0, z: Math.round(z / 100), r: 0, plaetze: ['s', 's', 's', 'n'] }); ri = l.length - 1; pi = 0; uebernehmen(l); return; }
    if (!r) return; const s = { links: [-1, 0], rechts: [1, 0], hinten: [0, -1], vorn: [0, 1] }[t];
    if (s) { r.x += s[0]; r.z += s[1]; } else if (t === 'drehen') r.r = (r.r + 1) % 4; else if (t === 'weg') { r.plaetze.splice(pi, 1); if (!r.plaetze.length) { l.splice(ri, 1); ri = pi = -1; } else pi = Math.max(0, pi - 1); } else if (t === 'davor' || t === 'danach') { if (r.plaetze.length >= MAX_PLAETZE) { k.toast(`Höchstens ${MAX_PLAETZE} Plätze je Reihe.`); return; } const p = r.plaetze[pi]; r.plaetze.splice(pi + (t === 'danach' ? 1 : 0), 0, p); if (t === 'danach') pi++; }
    else if (t === 'reiheweg') { l.splice(ri, 1); ri = pi = -1; } else if (t === 'doppelt' || t === 'gegenueber') { if (l.length >= MAX_REIHEN) { k.toast(`Höchstens ${MAX_REIHEN} Reihen.`); return; } const ab = (+x.tiefe + (t === 'gegenueber' ? +x.gang : 1200)) / 100, v = [[0, 1], [1, 0], [0, -1], [-1, 0]][r.r].map(q => q * ab * (t === 'gegenueber' ? 1 : -1)), n = { x: r.x + v[0], z: r.z + v[1], r: t === 'gegenueber' ? (r.r + 2) % 4 : r.r, plaetze: t === 'gegenueber' ? [...r.plaetze].reverse() : [...r.plaetze] }; l.push(n); ri = l.length - 1; pi = 0; }
    uebernehmen(l); fokus();
  }
  function klick(e) {
    const q = s => e.target.closest?.(s); let b; if ((b = q('[data-rp-tun="zurueck"]'))) { editor = ''; neu(); return true; } if (editor && rack.schritt.klick(e)) return true; if (stumm) { stumm = false; if (q('[data-rp]')) return true; }
    if ((b = q('[data-rp-vorlage]'))) { ri = pi = -1; const v = raumVorlage(b.dataset.rpVorlage, w()), { plan: p, ...mehr } = v; uebernehmen(lesenRaum(p), mehr); return true; }
    if ((b = q('[data-rp-platz]'))) { const [i, j] = b.dataset.rpPlatz.split('.').map(Number); if (ri === i && pi === j) ri = pi = -1; else { ri = i; pi = j; } neu(); fokus(); return true; }
    if (q('[data-rp]') && ri >= 0) { ri = pi = -1; neu(); return true; }
    if ((b = q('[data-rp-typ]'))) { const l = kopie(plan()); if (!l[ri]) return true; l[ri].plaetze[pi] = b.dataset.rpTyp; uebernehmen(l); document.querySelector(`[data-rp-typ="${b.dataset.rpTyp}"]`)?.focus({ preventScroll: true }); return true; }
    if ((b = q('[data-rp-tun]'))) { if (b.dataset.rpTun === 'inhalt') { editor = plan()[ri]?.plaetze[pi] || ''; rack.extras.setzen(); neu(); } else { tun(b.dataset.rpTun); document.querySelector(`[data-rp-tun="${b.dataset.rpTun}"]`)?.focus({ preventScroll: true }); } return true; } return false;
  }
  /** Reihe ziehen; rastet an Fluchten, Gangbreite und 100 mm ein */
  function einrasten(l, i, x, z) {
    const v = w(), r = { ...l[i], x: x / 100, z: z / 100 }, e = ecken(r, v), fang = 180; let dx = Math.round(x / 100) * 100 - x, dz = Math.round(z / 100) * 100 - z, bx = fang, bz = fang; const X = (soll, ist) => { const d = soll - ist; if (Math.abs(d) < bx) { bx = Math.abs(d); dx = d; } }, Z = (soll, ist) => { const d = soll - ist; if (Math.abs(d) < bz) { bz = Math.abs(d); dz = d; } };
    l.forEach((q, j) => { if (j === i) return; const o = ecken(q, v), g = +v.gang; X(o.x0, e.x0); X(o.x1, e.x1); Z(o.z0, e.z0); Z(o.z1, e.z1); for (const a of [g, 1200]) { Z(o.z1 + a, e.z0); Z(o.z0 - a, e.z1); X(o.x1 + a, e.x0); X(o.x0 - a, e.x1); } }); return [Math.round((x + dx) / 100), Math.round((z + dz) / 100)];
  }
  function zeiger(e) {
    if (editor) { rack.schritt.zeiger(e); return; }
    if (e.type === 'pointerdown') { const g = e.target.closest?.('[data-rp-reihe]'), svg = g?.ownerSVGElement; if (!g || e.button) return; const m = svg.getScreenCTM(); zug = { g, i: +g.dataset.rpReihe, x: e.clientX, y: e.clientY, f: 1 / m.a, id: e.pointerId }; return; }
    if (!zug || e.pointerId !== zug.id) return; if (e.type === 'pointermove') { const px = e.clientX - zug.x, py = e.clientY - zug.y; if (!zug.an && Math.hypot(px, py) < 6) return; zug.an = true; zug.g.classList.add('zieht'); const l = plan(), r = l[zug.i]; if (!r) return; [zug.nx, zug.nz] = einrasten(l, zug.i, r.x * 100 + px * zug.f, r.z * 100 + py * zug.f); zug.g.setAttribute('transform', `translate(${zug.nx * 100} ${zug.nz * 100}) rotate(${-r.r * 90})`); return; }
    const z = zug; zug = null; if (!z.an) return; stumm = true; setTimeout(() => { stumm = false; }, 60); if (e.type !== 'pointerup') { neu(); return; } const l = kopie(plan()); if (!l[z.i]) return; l[z.i].x = z.nx; l[z.i].z = z.nz; if (ri !== z.i) { ri = z.i; pi = 0; } uebernehmen(l);
  }
  /** Andere Merkmale geändert: Gangbreite halten und Stückzahlen nachziehen */
  function gewaehlt(cid) { const l = plan(), x = { ...w() }; if (cid === 'gang') uebernehmen(angleichen(l, alt || x, x, +x.gang), { gang: x.gang }); else if (cid === 'tiefe' && alt && alt.tiefe !== x.tiefe) uebernehmen(angleichen(l, alt, x, +alt.gang)); else if (['breite', 'hoehe', 'tiefe', 'einhausung', 'kuehlerart', 'trasse'].includes(cid)) uebernehmen(l); else alt = x; }

  /* ---------- Stückliste ---------- */
  const listeHtml = () => { const l = k.artikel(), gruppen = [...new Set(l.map(a => a.gruppe))]; return `${STIL}<div class="gruppe"><table class="rp-liste">${gruppen.map(g => `<tr><th colspan="3">${k.esc(g)}</th></tr>${l.filter(a => a.gruppe === g).map(a => `<tr><td>${a.menge} ×</td><td>${k.esc(a.name)}</td><td>${k.esc(a.nr) || 'auf Anfrage'}</td></tr>`).join('')}`).join('')}</table></div><div class="gruppe"><div class="rp-akt"><button type="button" data-rp-csv>Als Tabelle laden</button></div></div>`; };
  const listeKlick = e => { if (!e.target.closest?.('[data-rp-csv]')) return false; const zelle = v => `"${String(v).replaceAll('"', '""')}"`, csv = '\ufeff' + [['Gruppe', 'Menge', 'Artikel', 'Bestellnummer'], ...k.artikel().map(a => [a.gruppe, a.menge, a.name, a.nr || 'auf Anfrage'])].map(z => z.map(zelle).join(';')).join('\r\n'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'Serverraum-Stueckliste.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true; };

  /* ---------- Text für Zusammenfassung und Anfrage ---------- */
  const hinweis = () => { const x = w(), l = plan(), z = zaehlen(l, x), typen = Object.entries(z.typ); if (!l.length) return ''; return [`Raumplan: ${zahl(x.raumbreite / 1000, 1)} × ${zahl(x.raumtiefe / 1000, 1)} m, ${z.racks} Racks${z.kuehler ? `, ${z.kuehler} SideCooler` : ''}`, ...l.map((r, i) => `${name(i)} (Mitte ${zahl(r.x / 10, 1)} | ${zahl(r.z / 10, 1)} m, Front ${['nach vorn', 'nach rechts', 'nach hinten', 'nach links'][r.r]}): ${r.plaetze.map(p => TYPEN[p].kurz).join(', ')}`), '', `Geplante Technik je Racktyp (nicht Teil des Angebots, zusammen rund ${zahl(z.kg)} kg und ${zahl(z.watt / 1000)} kW):`, ...typen.filter(([p]) => rackWerte(p, x).bestueckung).map(([p, n]) => { const m = new Map(); for (const q of rackWerte(p, x).bestueckung.split('.')) { const id = q.replace(/^\d+/, ''); if (TECHNIK[id]) m.set(id, (m.get(id) || 0) + 1); } return `${n} × ${TYPEN[p].name}: ${[...m].map(([id, a]) => `${a} × ${nameVon(id)}`).join(', ')}`; })].join('\n'); };
  const kurz = () => { const z = zaehlen(plan(), w()); return `${z.racks} Racks${z.kuehler ? `, ${z.kuehler} Kühler` : ''}`; };
  return {
    liste: { id: 'stueckliste', name: 'Stückliste', html: listeHtml, klick: listeKlick, text: () => `${k.artikel().length} Positionen`, zeilen: () => [] },
    anzeige: (ch, v) => (ch.unit === 'mm' ? `${zahl(Number(v))} mm` : undefined),
    schritt: { id: 'raumplan', name: 'Raumplan', vor: 'raum', html, klick, zeiger, text: kurz, zeilen: ICON => { const x = w(), z = zaehlen(plan(), x), s = `<span class="zs-sym">${ICON.wuerfel}</span>`; return [...Object.entries(z.typ).map(([p, n]) => ({ bild: s, name: TYPEN[p].name, wert: `${n} Stück` })), ...(z.kuehler ? [{ bild: s, name: 'SideCooler', wert: `${z.kuehler} Stück` }] : [])]; } },
    extras: { schluessel: [], lesen: () => ({}), setzen() { ri = pi = -1; editor = ''; setTimeout(() => { alt = { ...w() }; }, 0); }, gewaehlt, hinweis, kurz: () => [kurz()], fuerVorschau: () => ({}) },
  };
}
