/* =====================================================================
   Raumplaner – Grundriss hochladen: per KI lesen oder selbst nachzeichnen
   ---------------------------------------------------------------------
   Inhalt
     1. Datei annehmen (Bild oder PDF mit Seitenwahl), drehen, im Browser verkleinern
     2. Erkennung (/api/raum/grundriss) mit Fortschritt; Umrechnung in shared/grundriss-ki.js
     3. Ergebnis prüfen: Plan mit übergelegten Wänden, 3D-Vorschau, Maßstab, Korrekturhinweis an die KI, übernehmen
     4. Selbst nachzeichnen: Ecken auf dem Bild anklicken, erste Wandlänge eingeben → Maßstab
   Das Bild bleibt als blasse Vorlage unter dem Grundriss, damit man die Übernahme kontrollieren kann.
   ===================================================================== */
import { requestJson } from '../request.js';
import { raumGeometrie, oeffnungenGeometrie } from '/shared/raumplan.js';
import { raeumeErkennen } from '/shared/raum-raeume.js';
import { raumAusErkennung } from '/shared/grundriss-ki.js';
import { zeichnung } from './plan2d.js';

const $ = id => document.getElementById(id);
const ZU = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
let kiDa = null;
const kiPruefen = async () => { if (kiDa === null) { try { kiDa = (await requestJson('/api/raum/ki', { timeoutMs: 8000 })).ki; } catch { kiDa = null; return false; } } return kiDa; };
const zahl = v => Number(String(v || '').replace(/\./g, m => (String(v).includes(',') ? '' : m)).replace(',', '.'));

/* ---------- 1. Datei ---------- */
const KANTE = 2400, GRENZE = 4_000_000;
/** Zeichenfläche → { url, breite, hoehe }; Qualität so weit senken, bis die Datei übertragbar ist */
function alsBild(c) {
  let kante = KANTE;
  for (let runde = 0; ; runde++) {
    const s = Math.min(1, kante / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * s)), h = Math.max(1, Math.round(c.height * s));
    const z = document.createElement('canvas'); z.width = w; z.height = h; const g = z.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
    const url = z.toDataURL('image/jpeg', 0.9 - runde * 0.08);
    if (url.length < GRENZE || runde > 4) return { url, breite: w, hoehe: h };
    kante *= 0.85;
  }
}
function gedreht(bild) {
  return new Promise(res => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.height; c.height = img.width; const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0); res(alsBild(c)); }; img.src = bild.url; });
}
async function ausBild(datei) {
  const url = URL.createObjectURL(datei);
  try { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return alsBild(c); }
  catch { throw new Error('Das Bild konnte nicht geöffnet werden. Möglich sind JPG, PNG, WebP und PDF.'); }
  finally { URL.revokeObjectURL(url); }
}
let pdfBib = null;
async function pdfLaden(datei) {
  if (!pdfBib) { pdfBib = await import('/vendor/pdfjs/pdf.min.js'); pdfBib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js'; }
  try { return await pdfBib.getDocument({ data: new Uint8Array(await datei.arrayBuffer()), isEvalSupported: false }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Dieses PDF ist mit einem Passwort geschützt.' : 'Das PDF konnte nicht geöffnet werden.'); }
}
async function pdfSeite(doc, nr, kante) {
  const p = await doc.getPage(nr), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: kante / Math.max(v0.width, v0.height) });
  const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await p.render({ canvasContext: g, viewport: v }).promise; return c;
}

const rahmen = (titel, koerper, fuss = '') => `<div class="kopf"><h2>${titel}</h2><button type="button" data-zu aria-label="Schließen">${ZU}</button></div><div class="koerper" id="kiKoerper">${koerper}</div><div class="fuss" id="kiFuss">${fuss}</div>`;
function oeffnen(html) {
  const d = $('dialog'); d.className = 'rp-dialog breit'; d.innerHTML = html; d.querySelector('[data-zu]').onclick = () => d.close();
  if (!d.open) d.showModal(); return d;
}
export async function kiStarten(app, datei = null) {
  const ki = kiPruefen();
  if (datei) { nehmen(app, datei); return; }
  const da = await ki;
  const d = oeffnen(rahmen('Grundriss hochladen', `<label class="ablage" id="kiAblage"><input type="file" accept="image/*,application/pdf" hidden id="kiDatei">
    <svg class="i gross" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
    <b>Datei hierher ziehen oder auswählen</b><span>PDF, Foto, Scan oder Skizze</span>
    <span class="klein">${da ? 'Wände, Zwischenwände, Türen, Fenster und Maße werden gelesen. Sie prüfen das Ergebnis, bevor es übernommen wird.' : 'Sie zeichnen den Umriss mit wenigen Klicks auf dem Plan nach.'}</span></label>
    <p class="klein ki-tipp">Am besten gerade und vollständig, mit lesbaren Maßen. ${da ? 'Zum Lesen wird das Bild an Google Gemini übertragen und von uns nicht gespeichert.' : ''}</p>
    <p class="klein"><button type="button" class="textknopf" id="kiJson">Grundriss als JSON-Datei einlesen</button></p>`));
  $('kiJson').onclick = () => app.jsonImport();
  const ablage = $('kiAblage'), eingabe = $('kiDatei');
  eingabe.onchange = () => eingabe.files[0] && nehmen(app, eingabe.files[0]);
  ablage.ondragover = ev => { ev.preventDefault(); ablage.classList.add('drueber'); };
  ablage.ondragleave = () => ablage.classList.remove('drueber');
  ablage.ondrop = ev => { ev.preventDefault(); ablage.classList.remove('drueber'); const f = ev.dataTransfer.files[0]; if (f) nehmen(app, f); };
  const einfuegen = ev => { const f = [...(ev.clipboardData?.files || [])][0]; if (f && d.open) nehmen(app, f); };
  document.addEventListener('paste', einfuegen); d.addEventListener('close', () => document.removeEventListener('paste', einfuegen), { once: true });
}
async function nehmen(app, datei) {
  try {
    if (datei.size > 60 * 1024 * 1024) throw new Error('Die Datei ist zu groß (höchstens 60 MB).');
    if (datei.type === 'application/pdf' || /\.pdf$/i.test(datei.name)) {
      oeffnen(rahmen('Grundriss hochladen', '<div class="ki-status"><span class="spin"></span>PDF wird geöffnet …</div>'));
      const doc = await pdfLaden(datei);
      if (doc.numPages > 1) { seitenWaehlen(app, doc); return; }
      await zeigeBild(app, alsBild(await pdfSeite(doc, 1, 3200)));
    } else if (/^image\//.test(datei.type)) await zeigeBild(app, await ausBild(datei));
    else throw new Error('Bitte ein PDF oder ein Bild (JPG, PNG, WebP) wählen.');
  } catch (e) { $('dialog').close(); app.toast(e.message); }
}
function seitenWaehlen(app, doc) {
  const n = Math.min(doc.numPages, 24);
  oeffnen(rahmen('Welche Seite zeigt den Grundriss?', `<div class="ki-seiten">${Array.from({ length: n }, (_, i) => `<button type="button" data-seite="${i + 1}"><span class="bild"><span class="spin"></span></span>Seite ${i + 1}</button>`).join('')}</div>${doc.numPages > n ? `<p class="klein">Gezeigt werden die ersten ${n} Seiten.</p>` : ''}`));
  const d = $('dialog');
  d.querySelectorAll('[data-seite]').forEach(b => { b.onclick = async () => { $('kiKoerper').innerHTML = '<div class="ki-status"><span class="spin"></span>Seite wird vorbereitet …</div>'; try { await zeigeBild(app, alsBild(await pdfSeite(doc, Number(b.dataset.seite), 3200))); } catch { app.toast('Diese Seite konnte nicht gelesen werden.'); } }; });
  (async () => { for (const b of d.querySelectorAll('[data-seite]')) { if (!b.isConnected || !d.open) return; try { const c = await pdfSeite(doc, Number(b.dataset.seite), 260); b.querySelector('.bild').replaceChildren(c); } catch { b.querySelector('.bild').textContent = '–'; } } })();
}
async function zeigeBild(app, bild) {
  const da = await kiPruefen();
  oeffnen(rahmen('Grundriss prüfen', `<div class="ki-bild einzeln"><img src="${bild.url}" alt="Hochgeladener Grundriss"><button type="button" class="knopf klein" id="kiDrehen">Drehen</button></div><div id="kiStatus"></div>${da ? '' : '<div class="melden"><b>Die automatische Erkennung ist auf diesem Server noch nicht eingerichtet.</b>Zeichnen Sie den Umriss auf dem Plan nach; Zwischenwände und Türen ergänzen Sie danach mit den Werkzeugen.</div>'}`,
    `<button type="button" class="knopf zart" id="kiSelbst">Selbst nachzeichnen</button>${da ? '<button type="button" class="knopf primaer" id="kiLos">Grundriss erkennen</button>' : ''}`));
  $('kiDrehen').onclick = async () => zeigeBild(app, await gedreht(bild));
  $('kiSelbst').onclick = () => { $('dialog').close(); nachzeichnen(app, bild); };
  if (da) $('kiLos').onclick = () => auswerten(app, bild);
}

/* ---------- 2. Erkennung ---------- */
const PHASEN = ['Plan wird übertragen …', 'Außenwände werden gesucht …', 'Zwischenwände und Öffnungen werden gelesen …', 'Maße werden abgelesen …', 'Ergebnis wird geprüft …'];
async function auswerten(app, bild, { korrektur = '', vorher = null, zurueck = null } = {}) {
  const st = $('kiStatus'); let i = 0;
  st.innerHTML = `<div class="ki-status"><span class="spin"></span><span><b id="kiPhase">${PHASEN[0]}</b><small>Das dauert meist 30 bis 90 Sekunden.</small></span></div>`;
  document.querySelectorAll('#kiFuss button, #kiKorrektur button').forEach(b => { b.disabled = true; });
  const uhr = setInterval(() => { i = Math.min(PHASEN.length - 1, i + 1); const p = $('kiPhase'); if (p) p.textContent = PHASEN[i]; }, 9000);
  try {
    const roh = await requestJson('/api/raum/grundriss', { method: 'POST', body: { bild: bild.url, ...(korrektur ? { korrektur, vorher } : {}) }, timeoutMs: 260000 });
    ergebnisZeigen(app, { roh, bild, gerade: true, mmProPx: null });
  } catch (e) {
    if (zurueck) { zurueck(); app.toast(e.message); return; }
    if ($('kiStatus')) $('kiStatus').innerHTML = `<div class="melden fehler"><b>${app.esc(e.message)}</b>${app.esc(e.hint || '')}</div>`;
    document.querySelectorAll('#kiFuss button').forEach(b => { b.disabled = false; });
  } finally { clearInterval(uhr); }
}

/* ---------- 3. Ergebnis ---------- */
const QUELLE = { masse: 'aus den Maßen im Plan', flaechen: 'aus den Raumflächen im Plan', tueren: 'geschätzt aus Türbreiten', geschaetzt: 'nicht ablesbar', vorgabe: 'von Ihnen angegeben' };
function ergebnisZeigen(app, z) {
  let e;
  try { e = raumAusErkennung(z.roh, { ...z.bild, gerade: z.gerade, mmProPx: z.mmProPx }); }
  catch (f) { if ($('kiStatus')) $('kiStatus').innerHTML = `<div class="melden fehler"><b>${app.esc(f.message)}</b>Bitte ein deutlicheres Bild wählen oder selbst nachzeichnen.</div>`; document.querySelectorAll('#kiFuss button').forEach(b => { b.disabled = false; }); return; }
  const { raum, bild: lage, bericht: b } = e, g = raumGeometrie(raum), oe = oeffnungenGeometrie(raum, g), raeume = raeumeErkennen(raum, g), unsicher = ['tueren', 'geschaetzt'].includes(b.massstab);
  // Überlagerung: Bild liegt in Raumkoordinaten, darüber die erkannten Wände
  const t = raum.wandstaerke, x0 = Math.min(lage.x, g.box.x0 - t), y0 = Math.min(lage.y, g.box.y0 - t), x1 = Math.max(lage.x + lage.breite, g.box.x1 + t), y1 = Math.max(lage.y + lage.hoehe, g.box.y1 + t), k = (x1 - x0) / 640;
  const dreh = lage.rot ? ` transform="rotate(${lage.rot} ${lage.x + lage.breite / 2} ${lage.y + lage.hoehe / 2})"` : '';
  const ueber = `<svg class="ki-ueber" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}"><image href="${z.bild.url}" x="${lage.x}" y="${lage.y}" width="${lage.breite}" height="${lage.hoehe}" preserveAspectRatio="none"${dreh}/>
    <g class="lage"><polygon points="${g.umriss.map(p => `${p.x},${p.y}`).join(' ')}" stroke-width="${4 * k}"/>${g.innen.map(w => `<line x1="${w.a.x}" y1="${w.a.y}" x2="${w.b.x}" y2="${w.b.y}" stroke-width="${Math.max(w.dicke, 4 * k)}"/>`).join('')}${oe.map(o => `<line class="${o.art}" x1="${o.a.x}" y1="${o.a.y}" x2="${o.b.x}" y2="${o.b.y}" stroke-width="${8 * k}"/>`).join('')}</g></svg>`;
  const pad = t + 500, kp = (g.box.x1 - g.box.x0 + 2 * pad) / 640;
  const plan = `<svg class="rp-plan ki-plan" viewBox="${g.box.x0 - pad} ${g.box.y0 - pad} ${g.box.x1 - g.box.x0 + 2 * pad} ${g.box.y1 - g.box.y0 + 2 * pad}">${zeichnung({ raum, elemente: [], typen: [], optionen: { masse: true }, modus: 'vorschau' }, kp)}</svg>`;
  const fl = raeume.reduce((s, r) => s + r.flaeche, 0);
  oeffnen(rahmen('Erkannter Grundriss', `<div class="ki-raster"><div class="ki-links"><div class="rp-seg ki-reiter"><button type="button" data-reiter="plan" aria-pressed="true">Ergebnis</button><button type="button" data-reiter="ueber" aria-pressed="false">Über dem Plan</button></div><div class="ki-flaeche">${plan}</div></div>
    <div class="ki-rechts"><div class="rp-zahlreihe"><span><b>${(fl / 1e6).toFixed(1).replace('.', ',')}</b> m²</span><span><b>${b.raeume}</b> ${b.raeume === 1 ? 'Raum' : 'Räume'}</span><span><b>${b.innenwaende}</b> Zwischenwände</span><span><b>${b.tueren}</b> Türen</span><span><b>${b.fenster}</b> Fenster</span></div>
    <div class="feldname">Maßstab <span>${QUELLE[b.massstab]}${b.massstab === 'masse' ? ` (${b.masseGenutzt} von ${b.masseGelesen} Maßen passen)` : ''}</span></div>
    <label class="feld"><span>Länge von Wand 1 (oben) – bei Bedarf berichtigen</span><span class="eingabe${unsicher ? ' achtung' : ''}"><input id="kiWand1" inputmode="decimal" value="${(g.wande[0].laenge / 1000).toFixed(2).replace('.', ',')}"><span class="einheit">m</span></span></label>
    <label class="ki-schalter"><input type="checkbox" id="kiGerade" ${z.gerade ? 'checked' : ''}> Wände gerade und rechtwinklig ausrichten</label>
    ${b.hinweise.length ? `<div class="melden"><b>Bitte prüfen</b>${b.hinweise.map(h => `<p>${app.esc(h)}</p>`).join('')}</div>` : ''}
    <div id="kiKorrektur"><label class="feld"><span>Stimmt etwas nicht? Kurz beschreiben und erneut lesen lassen.</span><textarea id="kiText" rows="2" maxlength="600" placeholder="z. B. Die Wand zwischen Flur und Büro fehlt"></textarea></label><button type="button" class="knopf klein" id="kiNochmal">Erneut lesen</button></div><div id="kiStatus"></div>
    <p class="klein">Nach der Übernahme lässt sich alles im Plan ziehen und ändern.</p></div></div>`,
    '<button type="button" class="knopf zart" id="kiSelbst">Selbst nachzeichnen</button><button type="button" class="knopf primaer" id="kiNehmen">Als 3D-Raum übernehmen</button>'));
  const d = $('dialog');
  d.querySelectorAll('[data-reiter]').forEach(x => { x.onclick = () => { d.querySelectorAll('[data-reiter]').forEach(y => y.setAttribute('aria-pressed', String(y === x))); d.querySelector('.ki-flaeche').innerHTML = x.dataset.reiter === 'plan' ? plan : ueber; }; });
  $('kiWand1').onchange = ev => { const L = zahl(ev.target.value) * 1000; if (L > 300) ergebnisZeigen(app, { ...z, mmProPx: b.mmProPx * L / g.wande[0].laenge, roh: { ...z.roh, masse: [] } }); };
  $('kiGerade').onchange = ev => ergebnisZeigen(app, { ...z, gerade: ev.target.checked });
  $('kiSelbst').onclick = () => { d.close(); nachzeichnen(app, z.bild); };
  $('kiNochmal').onclick = () => { const korrektur = $('kiText').value.trim(); if (korrektur.length < 4) { $('kiText').focus(); return; } auswerten(app, z.bild, { korrektur, vorher: z.roh, zurueck: () => ergebnisZeigen(app, z) }); };
  $('kiNehmen').onclick = () => { d.close(); app.raumUebernehmen(raum, { url: z.bild.url, ...lage, deckkraft: 0 }, true); app.toast(`Grundriss übernommen: ${b.raeume} ${b.raeume === 1 ? 'Raum' : 'Räume'}, ${b.tueren} Türen, ${b.fenster} Fenster.`); };
}

/* ---------- 4. Selbst nachzeichnen ---------- */
function nachzeichnen(app, bild) {
  const plan = app.plan, s0 = 10000 / bild.breite;     // vorläufig: Bildbreite = 10 m
  const hg = { url: bild.url, x: 0, y: 0, breite: bild.breite * s0, hoehe: bild.hoehe * s0, deckkraft: 0.7 };
  app.ansichtPlan(); plan.setHintergrund(hg);
  plan.einpassenAuf(hg);
  const pts = []; let maus = null;
  const band = $('modusband');
  const text = () => { band.innerHTML = `<span class="text">${pts.length < 3 ? 'Innere Ecken des Raums der Reihe nach anklicken' : 'Weiter klicken – zum Schließen die erste Ecke anklicken'}</span><button data-zurueck>Letzte Ecke zurück</button><button class="fertig" data-abbruch>Abbrechen</button>`; band.hidden = false;
    band.querySelector('[data-zurueck]').onclick = () => { pts.pop(); zeichnen(); text(); };
    band.querySelector('[data-abbruch]').onclick = () => { ende(); app.auffrischen(); }; };
  const fang = p => {
    if (!pts.length) return p; const a = pts[pts.length - 1], w = Math.abs(Math.atan2(p.y - a.y, p.x - a.x) * 180 / Math.PI);
    if (w < 6 || w > 174) return { x: p.x, y: a.y }; if (Math.abs(w - 90) < 6) return { x: a.x, y: p.y }; return p;
  };
  function zeichnen() {
    const k = plan.k, all = maus && pts.length ? [...pts, fang(maus)] : pts;
    plan.oben.innerHTML = `<g class="rp-zeichnen"><polyline points="${all.map(p => `${p.x},${p.y}`).join(' ')}" stroke-width="${2.2 * k}"/>${pts.length > 1 ? `<line x1="${pts[0].x}" y1="${pts[0].y}" x2="${pts[1].x}" y2="${pts[1].y}" stroke-width="${5 * k}"/>` : ''}${pts.map((p, i) => `<circle class="${i ? '' : 'erste'}" cx="${p.x}" cy="${p.y}" r="${5 * k}" stroke-width="${2 * k}"/>`).join('')}</g>`;
  }
  function ende() { app.nachzeichnen = null; app.nachzeichnenHover = null; plan.oben.innerHTML = ''; band.hidden = true; plan.setHintergrund(null); plan.setNachzeichnen(false); removeEventListener('keydown', taste, true); }
  const taste = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); ende(); app.auffrischen(); } if (ev.key === 'Backspace' && pts.length) { ev.preventDefault(); ev.stopPropagation(); pts.pop(); zeichnen(); text(); } };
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
    const L = zahl(t) * 1000;
    if (!(L > 100)) { app.toast('Ohne Länge kein Maßstab – bitte die Länge eintragen.'); return; }
    const f = L / L0, q = pts.map(p => ({ x: p.x * f, y: p.y * f }));
    const x0 = Math.min(...q.map(p => p.x)), y0 = Math.min(...q.map(p => p.y));
    const raum = { name: 'Grundriss', hoehe: 3000, wandstaerke: 240, pfeiler: [], oeffnungen: [], innenwaende: [], objekte: [], raeume: [], punkte: q.map(p => ({ x: Math.round((p.x - x0) / 10) * 10, y: Math.round((p.y - y0) / 10) * 10 })) };
    const hintergrund = { url: bild.url, x: -x0, y: -y0, breite: hg.breite * f, hoehe: hg.hoehe * f, deckkraft: 0.45 };
    ende(); app.raumUebernehmen(raum, hintergrund);
    app.toast('Umriss übernommen. Zwischenwände, Türen und Fenster jetzt mit den Werkzeugen links ergänzen.');
  }
  text(); zeichnen();
}
