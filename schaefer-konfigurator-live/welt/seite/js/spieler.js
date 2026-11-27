/* =====================================================================
   SCHÄFER Produktwelt – Abspieler für vorgerenderte Fahrten und Schleifen
   ---------------------------------------------------------------------
   Inhalt
     1. Medien finden (Manifest welt/medien/medien.json, Telefon-Fassung -720)
     2. Zwei Videoebenen im Wechsel: eine spielt, die andere lädt schon das Nächste
     3. abspielen(folge): Fahrt(en) → Schleife, nahtlos (letztes Bild der Fahrt = erstes Bild der Schleife)
     4. Ersatz ohne Video (Standbilder mit weicher Blende) und bei „weniger Bewegung“

   Zeitbezug aus welt/blender/rendern.py: Hinfahrt endet bei t = 0 der Bezirksschleife,
   Rückfahrt endet bei t = FAHRT_S der Übersichtsschleife (dort startet die Schleife).
   ===================================================================== */

const BASIS = '/welt/medien/';
const FAHRT_S = 3.0;
const warte = ms => new Promise(r => setTimeout(r, ms));

export class Spieler {
  /** @param {{filme: HTMLVideoElement[], bilder: HTMLImageElement[], manifest: any, onFortschritt?: (n:number)=>void}} o */
  constructor(o) {
    this.filme = o.filme;
    this.bilder = o.bilder;
    this.dateien = (o.manifest && o.manifest.dateien) || {};
    this.klein = matchMedia('(max-width: 860px)').matches || (navigator.connection && navigator.connection.saveData);
    this.ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.aktiv = null;          // sichtbares Element (Video oder Bild)
    this.lauf = 0;              // Kennung der laufenden Folge – neue Folge bricht alte ab
    for (const v of this.filme) { v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); }
  }

  /* ---------- 1. Medien finden ---------- */
  hatVideo(name) { return !!(this.dateien[`${name}.mp4`]); }
  videoUrl(name) {
    const klein = `${name}-720.mp4`;
    return BASIS + (this.klein && this.dateien[klein] ? klein : `${name}.mp4`);
  }
  bildUrl(name) {
    const breite = Math.min(3840, (window.innerWidth || 1600) * Math.min(2, window.devicePixelRatio || 1));
    const stufen = [960, 1600, 2560, 3840].filter(b => this.dateien[`${name}-${b}.webp`]);
    if (!stufen.length) return BASIS + `${name}-2560.webp`;
    return BASIS + `${name}-${stufen.find(b => b >= breite) || stufen[stufen.length - 1]}.webp`;
  }
  vorladen(name) {
    if (!this.hatVideo(name) || this.ruhig) return;
    const url = this.videoUrl(name);
    if (document.querySelector(`link[data-vorlade="${url}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'video'; l.href = url; l.dataset.vorlade = url;
    document.head.append(l);
  }

  /* ---------- 2. Ebenen ---------- */
  frei(art) {
    const liste = art === 'bild' ? this.bilder : this.filme;
    return liste.find(e => e !== this.aktiv && !e.classList.contains('an')) || liste.find(e => e !== this.aktiv);
  }
  zeige(el, sofort) {
    for (const e of [...this.filme, ...this.bilder]) {
      if (e === el) continue;
      e.classList.toggle('sofort', !!sofort);
      e.classList.remove('an');
      if (e.tagName === 'VIDEO' && e !== el) setTimeout(() => { if (!e.classList.contains('an')) e.pause(); }, sofort ? 0 : 400);
    }
    el.classList.toggle('sofort', !!sofort);
    el.classList.add('an');
    this.aktiv = el;
  }
  laden(video, name, start = 0) {
    return new Promise((fertig, fehler) => {
      const url = this.videoUrl(name);
      const bereit = () => {
        video.removeEventListener('error', schlecht);
        if (Math.abs(video.currentTime - start) > 0.04 && start > 0) {
          video.addEventListener('seeked', () => fertig(video), { once: true });
          video.currentTime = start;
        } else fertig(video);
      };
      const schlecht = () => fehler(new Error('Video nicht ladbar: ' + url));
      video.addEventListener('error', schlecht, { once: true });
      if (video.dataset.name === name && video.readyState >= 2) { bereit(); return; }
      video.dataset.name = name;
      video.src = url;
      video.addEventListener('loadeddata', bereit, { once: true });
      video.load();
    });
  }
  async starten(video) {
    try { await video.play(); } catch (_) { /* Autoplay verweigert: Standbild bleibt */ }
    if ('requestVideoFrameCallback' in video) await new Promise(r => video.requestVideoFrameCallback(() => r()));
    else await warte(40);
  }

  /* ---------- 3. Folge abspielen ---------- */
  /**
   * @param {{fahrten: string[], schleife: string, start?: number}} folge
   *   fahrten: Namen der Fahrten nacheinander (z. B. ['werk-zurueck', 'chemie-hin']), schleife: Ziel (z. B. 'chemie')
   *   start: Startzeit der Schleife in s (Rückfahrt in die Übersicht → FAHRT_S)
   * @param {{beiFahrtStart?: (name:string)=>void}} [rufe]
   */
  async abspielen(folge, rufe = {}) {
    const lauf = ++this.lauf;
    const abgebrochen = () => lauf !== this.lauf;
    const fahrten = this.ruhig ? [] : folge.fahrten.filter(n => this.hatVideo(n));
    if (!fahrten.length) {
      if (folge.fahrten.length && !this.ruhig) await this.bildFlug(folge.schleife);
      return this.schleifeZeigen(folge.schleife, folge.start || 0, lauf);
    }
    let erste = true;
    for (let i = 0; i < fahrten.length; i++) {
      const name = fahrten[i];
      const v = this.frei('video');
      try { await this.laden(v, name, 0); } catch (_) { return this.schleifeZeigen(folge.schleife, folge.start || 0, lauf); }
      if (abgebrochen()) return;
      await this.starten(v);
      if (abgebrochen()) return;
      this.zeige(v, !erste && false);
      erste = false;
      if (rufe.beiFahrtStart) rufe.beiFahrtStart(name);
      // Während die Fahrt läuft, das Nächste in die freie Ebene laden
      const naechste = fahrten[i + 1];
      const frei = this.frei('video');
      const alsBild = !naechste && !this.hatVideo(folge.schleife);
      const vorbereitung = naechste ? this.laden(frei, naechste, 0).catch(() => null)
        : alsBild ? this.bildLaden(folge.schleife).catch(() => null)
          : this.laden(frei, folge.schleife, folge.start || 0).catch(() => null);
      await new Promise(r => { if (v.ended) r(); else v.addEventListener('ended', r, { once: true }); });
      if (abgebrochen()) return;
      const bild = await vorbereitung;
      if (alsBild) {
        // Bezirk: letztes Bild der Fahrt = Standbild (gleicher Zeitpunkt), nur schärfer → kurze Blende
        if (bild) this.zeige(bild, false);
        return;
      }
      if (!naechste) {
        const s = frei.dataset.name === folge.schleife ? frei : null;
        if (!s) return this.schleifeZeigen(folge.schleife, folge.start || 0, lauf);
        s.loop = true;
        await this.starten(s);
        if (abgebrochen()) return;
        this.zeige(s, true);            // gleiches Bild → harter Schnitt ist unsichtbar
        this.standbildHinterlegen(folge.schleife);
      }
    }
  }

  async schleifeZeigen(name, start, lauf) {
    // Erst das scharfe Standbild, dann – sobald geladen – die lebendige Schleife darüber
    await this.bildZeigen(name);
    if (lauf !== this.lauf || this.ruhig || !this.hatVideo(name)) return;
    const v = this.frei('video');
    try { await this.laden(v, name, start || 0); } catch (_) { return; }
    if (lauf !== this.lauf) return;
    v.loop = true;
    await this.starten(v);
    if (lauf !== this.lauf) return;
    this.zeige(v, false);
  }

  standbildHinterlegen(name) {
    const b = this.frei('bild');
    if (b && b.dataset.name !== name) { b.dataset.name = name; b.src = this.bildUrl(name); }
  }

  bildLaden(name) {
    return new Promise((r, f) => {
      const b = this.frei('bild');
      if (b.dataset.name === name && b.complete && b.naturalWidth) { r(b); return; }
      b.dataset.name = name;
      b.onload = () => (b.decode ? b.decode().catch(() => null) : Promise.resolve()).then(() => r(b));
      b.onerror = () => f(new Error('Bild fehlt: ' + name));
      b.src = this.bildUrl(name);
    });
  }

  bildZeigen(name) {
    return new Promise(r => {
      const b = this.frei('bild');
      const fertig = () => { this.zeige(b, false); setTimeout(r, 320); };
      if (b.dataset.name === name && b.complete && b.naturalWidth) { fertig(); return; }
      b.dataset.name = name;
      b.onload = fertig;
      b.onerror = () => r();
      b.src = this.bildUrl(name);
    });
  }

  /* ---------- 4. Ersatz: Flug als Blende mit leichtem Zoom ---------- */
  async bildFlug(ziel) {
    const alt = this.aktiv;
    if (alt) {
      alt.style.transition = 'transform .7s cubic-bezier(.5,0,.75,0), opacity .7s';
      alt.style.transform = 'scale(1.08)';
    }
    await warte(450);
    if (alt) setTimeout(() => { alt.style.transform = ''; alt.style.transition = ''; }, 800);
    return ziel;
  }
}

export { FAHRT_S };
