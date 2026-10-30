/* =====================================================================
   Raumplaner – Grundriss hochladen: per KI auswerten oder selbst nachzeichnen
   ---------------------------------------------------------------------
   Inhalt
     1. Bild wählen (Datei, Ziehen, Einfügen) und im Browser verkleinern (max. 2000 px, JPEG)
     2. KI-Auswertung (/api/raum/grundriss): Maßstab aus abgelesenen Wandlängen, rechtwinklig ausrichten,
        Ergebnis über dem Bild zeigen, Wandliste prüfen, übernehmen
     3. Selbst nachzeichnen: Ecken im Grundriss auf dem Bild anklicken, erste Wandlänge eingeben → Maßstab
   Das Bild bleibt als halbtransparenter Hintergrund im Grundriss, damit man die Übernahme kontrollieren kann.
   ===================================================================== */
import { requestJson } from '../request.js';
import { neueId, raumGeometrie } from '/shared/raumplan.js';

const $ = id => document.getElementById(id);
let kiDa = null;
const fmt = mm => (mm / 1000).toFixed(2).replace('.', ',');

/* 1. Bild */
function bildVerkleinern(datei) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(datei.type)) { rej(new Error('Bitte ein Bild wählen (JPG, PNG oder WebP). PDF-Pläne bitte vorher als Bild speichern oder fotografieren.')); return; }
    const url = URL.createObjectURL(datei), img = new Image();
    img.onload = () => {
      const s = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
      res({ url: c.toDataURL('image/jpeg', 0.86), breite: w, hoehe: h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Das Bild konnte nicht geöffnet werden.')); };
    img.src = url;
  });
}

export async function kiStarten(app) {
  const d = $('dialog'); d.className = 'rp-dialog breit';
  if (kiDa === null) { try { kiDa = (await requestJson('/api/raum/ki', { timeoutMs: 8000 })).ki; } catch { kiDa = false; } }
  d.innerHTML = `<div class="kopf"><h2>Grundriss hochladen</h2><button data-zu aria-label="Schließen"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <div class="koerper" id="kiKoerper"><label class="ablage" id="kiAblage"><input type="file" accept="image/*" hidden id="kiDatei">
    <svg class="i" viewBox="0 0 24 24" style="width:40px;height:40px;color:var(--brand)"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 15V9h5v3h5v3"/></svg>
    <b>Grundriss hierher ziehen oder auswählen</b><span>Foto, Skizze, Scan oder Plan als Bild · auch Einfügen mit ⌘V</span>
    <span class="klein">${kiDa ? 'Die KI liest Ecken, Wandlängen, Türen und Pfeiler. Sie prüfen das Ergebnis, bevor es übernommen wird.' : 'Sie zeichnen den Raum mit wenigen Klicks auf dem Bild nach.'}</span></label></div>
  <div class="fuss" id="kiFuss"></div>`;
  d.showModal();
  d.querySelector('[data-zu]').onclick = () => d.close();
  const ablage = $('kiAblage'), eingabe = $('kiDatei');
  const nehmen = async datei => { try { zeigeBild(app, await bildVerkleinern(datei)); } catch (e) { app.toast(e.message); } };
  eingabe.onchange = () => eingabe.files[0] && nehmen(eingabe.files[0]);
  ablage.ondragover = ev => { ev.preventDefault(); ablage.classList.add('drueber'); };
  ablage.ondragleave = () => ablage.classList.remove('drueber');
  ablage.ondrop = ev => { ev.preventDefault(); ablage.classList.remove('drueber'); const f = ev.dataTransfer.files[0]; if (f) nehmen(f); };
  const einfuegen = ev => { const f = [...(ev.clipboardData?.files || [])][0]; if (f && d.open) nehmen(f); };
  document.addEventListener('paste', einfuegen); d.addEventListener('close', () => document.removeEventListener('paste', einfuegen), { once: true });
}

function zeigeBild(app, bild) {
  $('kiKoerper').innerHTML = `<div class="ki-bild"><img src="${bild.url}" alt="Hochgeladener Grundriss"></div><div id="kiStatus"></div>`;
  $('kiFuss').innerHTML = `<button class="knopf zart" id="kiSelbst">Selbst nachzeichnen</button>${kiDa ? '<button class="knopf primaer" id="kiLos">Mit KI auswerten</button>' : ''}`;
  $('kiSelbst').onclick = () => { $('dialog').close(); nachzeichnen(app, bild); };
  if (kiDa) $('kiLos').onclick = () => auswerten(app, bild);
}

/* 2. KI-Auswertung */
async function auswerten(app, bild) {
  $('kiStatus').innerHTML = '<div class="ki-status"><span class="spin"></span>Der Grundriss wird gelesen – das dauert etwa eine halbe Minute …</div>';
  $('kiLos').disabled = true;
  let r;
  try { r = await requestJson('/api/raum/grundriss', { method: 'POST', body: { bild: bild.url, breitePx: bild.breite, hoehePx: bild.hoehe }, timeoutMs: 150000 }); }
  catch (e) { $('kiStatus').innerHTML = `<div class="melden fehler"><b>${app.esc(e.message)}</b>${app.esc(e.hint || '')}</div>`; $('kiLos').disabled = false; return; }
  // Maßstab: Median aus allen abgelesenen Wandlängen (mm je Bildpunkt), sonst Angabe der KI
  const n = r.ecken.length, laengePx = i => Math.hypot(r.ecken[(i + 1) % n].x - r.ecken[i].x, r.ecken[(i + 1) % n].y - r.ecken[i].y);
  const faktoren = r.wandlaengen.map((L, i) => (L ? L / laengePx(i) : null)).filter(x => x && Number.isFinite(x)).sort((a, b) => a - b);
  let s = faktoren.length ? faktoren[Math.floor(faktoren.length / 2)] : r.mmProPx;
  const ohneMass = !s;
  if (!s) s = 10000 / bild.breite;
  const zustand = { r, s, gerade: true, bild };
  ergebnisZeigen(app, zustand, ohneMass);
}
/** Fast waagrechte/senkrechte Wände exakt ausrichten (Mittelwert der beiden Ecken) */
function rechtwinklig(pts) {
  const p = pts.map(x => ({ ...x })), n = p.length;
  for (let runde = 0; runde < 3; runde++) for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], w = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI);
    if (w < 7 || w > 173) { const y = (a.y + b.y) / 2; a.y = b.y = y; }
    else if (Math.abs(w - 90) < 7) { const x = (a.x + b.x) / 2; a.x = b.x = x; }
  }
  return p;
}
function raumAus(z) {
  const { r, s, bild } = z;
  let pts = r.ecken.map(p => ({ x: p.x * s, y: p.y * s }));
  if (z.gerade) pts = rechtwinklig(pts);
  const x0 = Math.min(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y));
  const punkte = pts.map(p => ({ x: Math.round((p.x - x0) / 10) * 10, y: Math.round((p.y - y0) / 10) * 10 }));
  const raum = { name: 'Umkleide', hoehe: r.raumhoehe && r.raumhoehe > 2000 && r.raumhoehe < 8000 ? Math.round(r.raumhoehe) : 3000, wandstaerke: 240, punkte,
    pfeiler: r.pfeiler.map(p => ({ id: neueId('p'), form: p.rund ? 'rund' : 'rechteck', x: Math.round(p.x * s - x0), y: Math.round(p.y * s - y0), b: Math.round(p.breite), t: Math.round(p.rund ? p.breite : p.tiefe), rot: 0 })),
    oeffnungen: [...r.tueren.map(o => ({ ...o, art: 'tuer' })), ...r.fenster.map(o => ({ ...o, art: 'fenster' }))].filter(o => o.wand < punkte.length).map(o => ({ id: neueId('o'), art: o.art, wand: o.wand, pos: Math.round(o.pos), breite: Math.round(o.breite), anschlag: 'links' })) };
  return { raum, hintergrund: { url: bild.url, x: -x0, y: -y0, breite: bild.breite * s, hoehe: bild.hoehe * s, deckkraft: 0.45 } };
}
function ergebnisZeigen(app, z, ohneMass) {
  const { r, bild } = z, { raum } = raumAus(z), g = raumGeometrie(raum);
  const poly = r.ecken.map(p => `${p.x},${p.y}`).join(' ');
  $('kiKoerper').innerHTML = `<div class="ki-raster"><div class="ki-bild"><img src="${bild.url}" alt=""><svg viewBox="0 0 ${bild.breite} ${bild.hoehe}" preserveAspectRatio="xMidYMid meet"><polygon points="${poly}"/>${r.ecken.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${Math.max(4, bild.breite / 160)}"><title>Ecke ${i + 1}</title></circle>`).join('')}</svg></div>
    <div><div class="kennzahlen" style="grid-template-columns:1fr 1fr;margin-top:0"><div><b>${(g.flaeche / 1e6).toFixed(1).replace('.', ',')}</b><span>m² Fläche</span></div><div><b>${raum.punkte.length}</b><span>Ecken</span></div></div>
    <div class="feldname">Wände <span>abgelesen · übernommen</span></div>
    <div class="ki-waende">${g.wande.map((w, i) => `<label>Wand ${i + 1}<span>${r.wandlaengen[i] ? fmt(r.wandlaengen[i]) + ' m' : '–'} · <b style="color:var(--ink)">${fmt(w.laenge)} m</b></span></label>`).join('')}</div>
    <label class="feldname" style="justify-content:flex-start;gap:8px;cursor:pointer"><input type="checkbox" id="kiGerade" ${z.gerade ? 'checked' : ''}> Wände rechtwinklig ausrichten</label>
    <p class="klein">${r.tueren.length} Tür${r.tueren.length === 1 ? '' : 'en'}, ${r.fenster.length} Fenster, ${r.pfeiler.length} Pfeiler erkannt. Einzelne Wandlängen lassen sich danach im Grundriss per Klick auf das Maß korrigieren.</p>
    ${ohneMass ? '<div class="melden"><b>Keine Maße ablesbar.</b>Bitte die Länge von Wand 1 eintragen, damit der Maßstab stimmt.</div><label class="feld" style="margin-top:8px"><span>Länge Wand 1</span><span class="eingabe"><input id="kiWand1" inputmode="decimal" placeholder="z. B. 8,40"><span class="einheit">m</span></span></label>' : ''}
    ${r.hinweis ? `<div class="melden"><b>Hinweis der Auswertung</b>${app.esc(r.hinweis)}</div>` : ''}</div></div>`;
  $('kiFuss').innerHTML = `<button class="knopf zart" id="kiSelbst">Lieber selbst nachzeichnen</button><button class="knopf primaer" id="kiNehmen">Raum übernehmen</button>`;
  $('kiSelbst').onclick = () => { $('dialog').close(); nachzeichnen(app, z.bild); };
  $('kiGerade').onchange = ev => { z.gerade = ev.target.checked; ergebnisZeigen(app, z, ohneMass); };
  $('kiNehmen').onclick = () => {
    const w1 = $('kiWand1') && Number($('kiWand1').value.replace(',', '.')) * 1000;
    if (w1 > 100) { const g0 = raumGeometrie(raumAus(z).raum); z.s *= w1 / g0.wande[0].laenge; }
    const { raum: neu, hintergrund } = raumAus(z);
    $('dialog').close(); app.raumUebernehmen(neu, hintergrund);
    app.toast('Raum übernommen. Das Bild liegt zur Kontrolle unter dem Grundriss.');
  };
}

/* 3. Selbst nachzeichnen */
function nachzeichnen(app, bild) {
  const plan = app.plan, s0 = 10000 / bild.breite;     // vorläufig: Bildbreite = 10 m
  const hg = { url: bild.url, x: 0, y: 0, breite: bild.breite * s0, hoehe: bild.hoehe * s0, deckkraft: 0.7 };
  app.ansichtPlan(); plan.setHintergrund(hg);
  plan.einpassenAuf(hg);
  const pts = []; let maus = null;
  const band = $('modusband');
  const text = () => { band.innerHTML = `<span>${pts.length < 3 ? 'Ecken des Raums der Reihe nach anklicken' : 'Weiter klicken – zum Schließen die erste Ecke anklicken'} (${pts.length})</span><button data-zurueck>Letzte Ecke zurück</button><button data-abbruch>Abbrechen</button>`; band.hidden = false;
    band.querySelector('[data-zurueck]').onclick = () => { pts.pop(); zeichnen(); text(); };
    band.querySelector('[data-abbruch]').onclick = ende; };
  const fang = p => {
    if (!pts.length) return p; const a = pts[pts.length - 1], w = Math.abs(Math.atan2(p.y - a.y, p.x - a.x) * 180 / Math.PI);
    if (w < 6 || w > 174) return { x: p.x, y: a.y }; if (Math.abs(w - 90) < 6) return { x: a.x, y: p.y }; return p;
  };
  function zeichnen() {
    const k = plan.k, all = maus && pts.length ? [...pts, fang(maus)] : pts;
    plan.oben.innerHTML = `<g class="rp-zeichnen"><polyline points="${all.map(p => `${p.x},${p.y}`).join(' ')}" stroke-width="${2.2 * k}"/>${pts.length > 1 ? `<line x1="${pts[0].x}" y1="${pts[0].y}" x2="${pts[1].x}" y2="${pts[1].y}" stroke-width="${5 * k}"/>` : ''}${pts.map((p, i) => `<circle class="${i ? '' : 'erste'}" cx="${p.x}" cy="${p.y}" r="${5 * k}" stroke-width="${2 * k}"/>`).join('')}</g>`;
  }
  function ende() { app.nachzeichnen = null; app.nachzeichnenHover = null; plan.oben.innerHTML = ''; band.hidden = true; plan.setHintergrund(null); plan.setNachzeichnen(false); removeEventListener('keydown', taste, true); }
  const taste = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); ende(); } if (ev.key === 'Backspace' && pts.length) { ev.preventDefault(); ev.stopPropagation(); pts.pop(); zeichnen(); text(); } };
  addEventListener('keydown', taste, true);
  plan.setNachzeichnen(true);
  app.nachzeichnenHover = p => { maus = p; zeichnen(); };
  app.nachzeichnen = (p, ev) => {
    if (ev.button !== 0) return false;
    if (pts.length >= 3 && Math.hypot(p.x - pts[0].x, p.y - pts[0].y) < 12 * plan.k) { schliessen(); return true; }
    pts.push(fang(p)); zeichnen(); text(); return true;
  };
  async function schliessen() {
    const L0 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    const t = await app.frage('Wie lang ist die dick markierte Wand?', '', 'm');
    const L = Number(String(t || '').replace(',', '.')) * 1000;
    if (!(L > 100)) { app.toast('Ohne Länge kein Maßstab – bitte die Länge eintragen.'); return; }
    const f = L / L0, q = pts.map(p => ({ x: p.x * f, y: p.y * f }));
    const x0 = Math.min(...q.map(p => p.x)), y0 = Math.min(...q.map(p => p.y));
    const raum = { name: 'Umkleide', hoehe: 3000, wandstaerke: 240, pfeiler: [], oeffnungen: [], punkte: q.map(p => ({ x: Math.round((p.x - x0) / 10) * 10, y: Math.round((p.y - y0) / 10) * 10 })) };
    const hintergrund = { url: bild.url, x: -x0, y: -y0, breite: hg.breite * f, hoehe: hg.hoehe * f, deckkraft: 0.45 };
    ende(); app.raumUebernehmen(raum, hintergrund);
    app.toast('Raum übernommen. Türen und Pfeiler fügen Sie unter „Form anpassen“ hinzu.');
  }
  text(); zeichnen();
}
