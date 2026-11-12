/* =====================================================================
   Bearbeiten-Modus – Verschieben mit Maus, Stift und Finger
   ---------------------------------------------------------------------
   Inhalt
     1. ziehe(o): ein Element greifen, sein Abbild folgt dem Zeiger, die Nachbarn rücken weich zur Seite (FLIP)
        • Listen und Raster (Kacheln, Chips, Farbfelder), auch über mehrere Behälter hinweg
        • Ziel-Modus: statt umzusortieren auf ein Ziel ablegen (Zubehör in eine andere Gruppe)
        • Maus: ab 5 px Bewegung · Finger: langes Drücken (damit Wischen weiter scrollt) · Esc bricht ab
        • am Bildschirmrand scrollt die Seite mit; leichtes Vibrieren beim Greifen und Ablegen
     2. Hilfen: lage() (Position ohne laufende Animation), gleite() (FLIP für beliebige Umbauten)
   Die Funktion ändert nur die Reihenfolge im Dokument. Was das bedeutet, entscheidet der Aufrufer in ablegen().
   ===================================================================== */

const WEG = 'cubic-bezier(.2, .8, .2, 1)';
const vibriere = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* nicht überall erlaubt */ } };

/** Position im Dokument aus dem Layout – laufende Verschiebe-Animationen zählen nicht mit */
export function lage(el) {
  let l = 0, t = 0;
  for (let n = el; n; n = n.offsetParent) { l += n.offsetLeft; t += n.offsetTop; }
  return { l, t, w: el.offsetWidth, h: el.offsetHeight };
}
/** Elemente nach einem Umbau von ihrer alten an die neue Stelle gleiten lassen.
    @param {() => Map<string, Element> | Iterable<[unknown, Element]>} sammeln Schlüssel → Element (vor und nach dem Umbau aufgerufen) @param {() => void} umbau */
export function gleite(sammeln, umbau, { dauer = 300 } = {}) {
  const vorher = new Map([...sammeln()].map(([k, el]) => [k, el.getBoundingClientRect()]));
  umbau();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [k, el] of sammeln()) {
    const a = vorher.get(k); if (!a) { el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: dauer, easing: WEG }); continue; }
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: dauer, easing: WEG });
  }
}

/**
 * @param {{
 *   ereignis: PointerEvent, el: HTMLElement, schicht: HTMLElement,
 *   kandidaten?: () => HTMLElement[], behaelter?: () => HTMLElement[], raster?: boolean,   behaelter: nehmen das Element auch auf, wenn der Zeiger über keinem Kandidaten steht (leere Bereiche)
 *   ziele?: () => HTMLElement[],
 *   sofort?: boolean, oben?: () => number, geist?: (el: HTMLElement) => HTMLElement,
 *   beiStart?: () => void, beiLos?: () => void, beiEnde?: () => void,
 *   ablegen: (r: { abgebrochen: boolean, bewegt: boolean, ziel: HTMLElement | null, geklickt: boolean, begonnen: boolean }) => void,
 * }} o
 */
export function ziehe(o) {
  const el = o.el, e0 = o.ereignis, pid = e0.pointerId, finger = e0.pointerType === 'touch';
  const zeiger = { x: e0.clientX, y: e0.clientY };
  let aktiv = false, beendet = false, geist = null, g0 = null, griff = { x: 0, y: 0 }, ursprung = null, ziel = null, bild = 0, bewegt = false;
  const warte = finger && !o.sofort ? setTimeout(() => beginne(), 260) : 0;

  /* ---------- Beginn ---------- */
  function beginne() {
    if (aktiv || beendet) return;
    aktiv = true;
    if (o.beiStart) o.beiStart();
    const r = el.getBoundingClientRect();
    griff = { x: Math.min(Math.max(zeiger.x - r.left, 0), r.width), y: Math.min(Math.max(zeiger.y - r.top, 0), r.height) };
    geist = o.geist ? o.geist(el) : el.cloneNode(true);
    // Das Abbild ist nur ein Bild: keine Kennungen, damit kein Ereignis des Konfigurators es für das Original hält
    geist.classList.add('eb-geist'); geist.setAttribute('aria-hidden', 'true');
    for (const x of [geist, ...geist.querySelectorAll('*')]) for (const a of ['id', 'data-grp', 'data-sec', 'data-cat', 'data-set', 'data-act', 'data-info', 'data-acc', 'for', 'name']) x.removeAttribute(a);
    g0 = { left: zeiger.x - griff.x, top: zeiger.y - griff.y };
    Object.assign(geist.style, { left: g0.left + 'px', top: g0.top + 'px', width: r.width + 'px', height: o.geist ? '' : r.height + 'px' });
    o.schicht.append(geist);
    ursprung = { eltern: el.parentNode, danach: el.nextSibling };
    el.classList.add(o.ziele ? 'eb-quelle' : 'eb-platz');
    document.documentElement.classList.add('eb-zieht');
    geist.animate([{ transform: 'scale(1)', boxShadow: '0 0 0 rgba(0,0,0,0)' }, { transform: 'scale(1.03) rotate(.5deg)' }], { duration: 160, easing: WEG });
    vibriere(8);
    folge(); schleife();
  }

  /* ---------- Bewegung ---------- */
  function folge() {
    geist.style.transform = `translate3d(${zeiger.x - griff.x - g0.left}px, ${zeiger.y - griff.y - g0.top}px, 0) scale(1.03) rotate(.5deg)`;
    if (o.ziele) markiere(); else sortiere();
  }
  function markiere() {
    const t = o.ziele().find(z => { const r = z.getBoundingClientRect(); return zeiger.x >= r.left && zeiger.x <= r.right && zeiger.y >= r.top && zeiger.y <= r.bottom; }) || null;
    if (t === ziel) return;
    if (ziel) ziel.classList.remove('eb-ziel');
    ziel = t; if (ziel) { ziel.classList.add('eb-ziel'); vibriere(4); }
  }
  function sortiere() {
    const px = zeiger.x + scrollX, py = zeiger.y + scrollY, liste = o.kandidaten().filter(x => x !== el);
    let t = null, r = null;
    for (const x of liste) {
      const q = lage(x);
      // Liste: die Zeile zählt über die ganze Breite; Raster: nur das Feld unter dem Zeiger
      if (py >= q.t && py <= q.t + q.h && (!o.raster || (px >= q.l && px <= q.l + q.w))) { t = x; r = q; break; }
    }
    if (!t) {
      // Leerer Behälter oder Rand eines anderen Behälters: dort anhängen
      for (const b of (o.behaelter ? o.behaelter() : [])) {
        if (el.parentNode === b) continue;
        const q = b.getBoundingClientRect();
        if (zeiger.x >= q.left && zeiger.x <= q.right && zeiger.y >= q.top && zeiger.y <= q.bottom) { setze(() => b.append(el)); return; }
      }
      return;
    }
    const davor = o.raster ? px < r.l + r.w / 2 : py < r.t + r.h / 2;
    if (davor ? el.nextElementSibling === t : t.nextElementSibling === el) return;
    setze(() => (davor ? t.before(el) : t.after(el)));
  }
  function setze(umbau) {
    const alle = o.kandidaten().filter(x => x !== el), vorher = new Map(alle.map(x => [x, x.getBoundingClientRect()]));
    for (const x of alle) for (const a of x.getAnimations()) if (a.id === 'eb') a.cancel();
    umbau(); bewegt = true; vibriere(3);
    for (const x of o.kandidaten()) {
      if (x === el) continue;
      const a = vorher.get(x); if (!a) continue;
      const b = x.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      x.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 260, easing: WEG }).id = 'eb';
    }
  }
  function schleife() {
    bild = requestAnimationFrame(schleife);
    const rand = 96, oben = o.oben ? o.oben() : 0, unten = innerHeight;
    let v = 0;
    if (zeiger.y < oben + rand) v = -(oben + rand - zeiger.y) / rand; else if (zeiger.y > unten - rand) v = (zeiger.y - (unten - rand)) / rand;
    if (!v) return;
    const vorher = scrollY;
    scrollBy({ top: Math.sign(v) * Math.min(26, 3 + Math.abs(v) * 20), behavior: 'instant' });
    if (scrollY !== vorher) folge();
  }

  /* ---------- Ende ---------- */
  function ende(abgebrochen) {
    if (beendet) return;
    beendet = true; clearTimeout(warte); cancelAnimationFrame(bild);
    removeEventListener('pointermove', bewegung, true); removeEventListener('pointerup', hoch, true); removeEventListener('pointercancel', abbruch, true); removeEventListener('keydown', taste, true); removeEventListener('blur', weg);
    if (!aktiv) { o.ablegen({ abgebrochen: true, bewegt: false, ziel: null, geklickt: !abgebrochen, begonnen: false }); return; }
    if (o.beiLos) o.beiLos();   // sofort: der Klick, den der Browser nach dem Loslassen meldet, gehört zum Ziehen
    if (abgebrochen && bewegt && !o.ziele) { if (ursprung.danach && ursprung.danach.parentNode === ursprung.eltern) ursprung.danach.before(el); else ursprung.eltern.append(el); bewegt = false; }
    const zielEl = abgebrochen ? null : ziel;
    if (ziel) ziel.classList.remove('eb-ziel');
    const nach = (zielEl || el).getBoundingClientRect(), jetzt = geist.style.transform;
    const dx = nach.left - g0.left + (zielEl ? nach.width / 2 - geist.offsetWidth / 2 : 0), dy = nach.top - g0.top + (zielEl ? 8 : 0);
    const a = geist.animate([{ transform: jetzt, opacity: 1 }, { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${zielEl ? .7 : 1})`, opacity: zielEl ? 0 : 1 }], { duration: 220, easing: 'cubic-bezier(.2, .9, .3, 1.12)', fill: 'forwards' });
    let erledigt = false;
    const fertig = () => {
      if (erledigt) return; erledigt = true;
      geist.remove(); el.classList.remove('eb-platz', 'eb-quelle'); document.documentElement.classList.remove('eb-zieht');
      if (!abgebrochen) vibriere(10);
      if (o.beiEnde) o.beiEnde();
      o.ablegen({ abgebrochen, bewegt, ziel: zielEl, geklickt: false, begonnen: true });
    };
    a.onfinish = fertig; a.oncancel = fertig;
    setTimeout(fertig, 340);   // Sicherung: im verdeckten Fenster meldet der Browser das Ende der Animation nicht
  }
  function bewegung(e) {
    if (e.pointerId !== pid) return;
    const weit = Math.hypot(e.clientX - e0.clientX, e.clientY - e0.clientY);
    zeiger.x = e.clientX; zeiger.y = e.clientY;
    if (!aktiv) {
      // Finger: Bewegung vor Ablauf der Haltezeit heißt Wischen (scrollen), nicht Greifen
      if (finger && !o.sofort) { if (weit > 9) ende(true); return; }
      if (weit < 5 && !o.sofort) return;
      beginne(); return;
    }
    e.preventDefault(); folge();
  }
  function hoch(e) { if (e.pointerId === pid) ende(false); }
  function abbruch(e) { if (e.pointerId === pid) ende(true); }
  function taste(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ende(true); } }
  const weg = () => ende(true);   // Fenster verlassen: nichts bleibt in der Luft hängen

  addEventListener('pointermove', bewegung, true); addEventListener('pointerup', hoch, true); addEventListener('pointercancel', abbruch, true); addEventListener('keydown', taste, true); addEventListener('blur', weg);
  if (o.sofort) beginne();
  return { get aktiv() { return aktiv; } };
}
