/* =====================================================================
   SCHÄFER Produktwelt – Abspieler für vorgerenderte Fahrten, Schleifen und Standbilder
   ---------------------------------------------------------------------
   Inhalt
     1. Medien finden (Manifest welt/medien/medien.json, Telefon-Fassung -720, Bildbreiten)
     2. Warten mit Abbruch und Zeitgrenze (jede neue Folge bricht die alte sauber ab)
     3. Ebenen: zwei Videos und zwei Bilder im Wechsel – eine zeigt, die andere lädt schon das Nächste
     4. abspielen(folge): Fahrt(en) → Schleife oder Standbild, nahtlos; bei Fehlern immer das Standbild
     5. Vorladen nur auf Absicht (Zeiger, Fokus), nie im Datensparmodus

   Zeitbezug aus welt/blender/rendern.py: Hinfahrt endet zur Zeit 0 = Standbild des Bezirks,
   Rückfahrt endet bei FAHRT_S der Übersichtsschleife (dort startet die Schleife).
   ===================================================================== */

const BASIS = '/welt/medien/';
const FAHRT_S = 3.0;
const ABBRUCH = Symbol('abbruch');
const warte = ms => new Promise(r => setTimeout(r, ms));

/** Wartet auf eines der Ereignisse; Fehlerereignis oder Zeitgrenze → Ablehnung. Räumt immer auf. */
function ereignis(el, ok, ms, fehl = ['error']) {
  return new Promise((annehmen, ablehnen) => {
    const fertig = (f, wert) => { for (const e of ok) el.removeEventListener(e, gut); for (const e of fehl) el.removeEventListener(e, schlecht); clearTimeout(uhr); f(wert); };
    const gut = () => fertig(annehmen, el);
    const schlecht = () => fertig(ablehnen, new Error('Medienfehler'));
    const uhr = setTimeout(() => fertig(ablehnen, new Error('Zeitüberschreitung')), ms);
    for (const e of ok) el.addEventListener(e, gut);
    for (const e of fehl) el.addEventListener(e, schlecht);
  });
}

export class Spieler {
  /** @param {{filme: HTMLVideoElement[], bilder: HTMLImageElement[], manifest: any}} o */
  constructor(o) {
    this.filme = o.filme;
    this.bilder = o.bilder;
    this.dateien = (o.manifest && o.manifest.dateien) || {};
    this.klein = matchMedia('(max-width: 860px)').matches;
    this.sparen = !!(navigator.connection && navigator.connection.saveData);
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
    this.ruhig = ruhig.matches;
    ruhig.addEventListener?.('change', e => { this.ruhig = e.matches; if (e.matches) for (const v of this.filme) v.pause(); });
    this.aktiv = null;
    this.lauf = 0;
    this.abbruch = { versprechen: new Promise(() => {}), loesen: () => {} };
    for (const v of this.filme) { v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); }
  }

  /* ---------- 1. Medien finden ---------- */
  hatVideo(name) { return !!this.dateien[`${name}.mp4`]; }
  hatBild(name) { return Object.keys(this.dateien).some(d => d.startsWith(`${name}-`) && d.endsWith('.webp')); }
  videoUrl(name) {
    const klein = `${name}-720.mp4`;
    return BASIS + ((this.klein || this.sparen) && this.dateien[klein] ? klein : `${name}.mp4`);
  }
  bildUrl(name) {
    const breite = Math.min(3840, (window.innerWidth || 1600) * Math.min(2, window.devicePixelRatio || 1));
    const stufen = [960, 1600, 2560, 3840].filter(b => this.dateien[`${name}-${b}.webp`]);
    if (!stufen.length) return BASIS + `${name}-2560.webp`;
    return BASIS + `${name}-${stufen.find(b => b >= breite) || stufen[stufen.length - 1]}.webp`;
  }
  vorladen(name) {
    if (!this.hatVideo(name) || this.ruhig || this.sparen) return;
    const url = this.videoUrl(name);
    if (document.querySelector(`link[data-vorlade="${CSS.escape(url)}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'prefetch'; l.as = 'video'; l.href = url; l.dataset.vorlade = url;
    document.head.append(l);
  }

  /* ---------- 2. Abbruch ---------- */
  neuerLauf() {
    this.abbruch.loesen();
    let loesen;
    const versprechen = new Promise(r => { loesen = r; }).then(() => { throw ABBRUCH; });
    versprechen.catch(() => {});
    this.abbruch = { versprechen, loesen };
    return ++this.lauf;
  }
  pruefe(lauf) { if (lauf !== this.lauf) throw ABBRUCH; }
  mitAbbruch(p) { return Promise.race([p, this.abbruch.versprechen]); }

  /* ---------- 3. Ebenen ---------- */
  frei(art) {
    const liste = art === 'bild' ? this.bilder : this.filme;
    return liste.find(e => e !== this.aktiv && !e.classList.contains('an')) || liste.find(e => e !== this.aktiv);
  }
  zeige(el, sofort) {
    for (const e of [...this.filme, ...this.bilder]) {
      if (e === el) continue;
      e.classList.toggle('sofort', !!sofort);
      e.classList.remove('an');
      if (e.tagName === 'VIDEO') setTimeout(() => { if (!e.classList.contains('an')) e.pause(); }, sofort ? 0 : 400);
    }
    el.classList.toggle('sofort', !!sofort);
    el.classList.add('an');
    this.aktiv = el;
  }
  async laden(video, name, start, schleife) {
    video.loop = !!schleife;                    // Rolle immer neu setzen (Fahrt endet, Schleife läuft)
    if (video.dataset.name !== name || video.readyState < 2 || video.error) {
      video.dataset.name = name;
      video.src = this.videoUrl(name);
      video.load();
      try { await this.mitAbbruch(ereignis(video, ['loadeddata'], 12000)); }
      catch (e) { if (e !== ABBRUCH) video.dataset.name = ''; throw e; }
    }
    if (Math.abs(video.currentTime - (start || 0)) > 0.04) {
      video.currentTime = start || 0;
      await this.mitAbbruch(ereignis(video, ['seeked'], 6000));
    }
    return video;
  }
  async starten(video) {
    await video.play();                         // Ablehnung (z. B. Autoplay gesperrt) wird weitergereicht
    const bild = 'requestVideoFrameCallback' in video ? new Promise(r => video.requestVideoFrameCallback(() => r())) : warte(40);
    await this.mitAbbruch(Promise.race([bild, warte(400)]));
  }
  ende(video) {
    const rest = Math.max(1, ((video.duration || FAHRT_S) - (video.currentTime || 0)) * 1000 + 2500);
    if (video.ended) return Promise.resolve();
    return this.mitAbbruch(ereignis(video, ['ended'], rest).catch(e => { if (e === ABBRUCH) throw e; }));
  }
  async bildLaden(name) {
    const b = this.frei('bild');
    const url = this.bildUrl(name);
    if (b.dataset.name !== name || !b.complete || !b.naturalWidth) {
      b.dataset.name = name;
      b.src = url;
    }
    await this.mitAbbruch(b.decode());
    return b;
  }
  async bildZeigen(name) {
    const b = await this.bildLaden(name);
    this.zeige(b, false);
    await this.mitAbbruch(warte(320));
  }

  /* ---------- 4. Folge abspielen ---------- */
  /**
   * @param {{fahrten: string[], schleife: string, start?: number}} folge
   * @returns {Promise<boolean>} true, wenn diese Folge zu Ende lief und noch die aktuelle ist
   */
  async abspielen(folge) {
    const lauf = this.neuerLauf();
    try {
      await this.ablauf(folge, lauf);
      return lauf === this.lauf;
    } catch (e) {
      if (e === ABBRUCH || lauf !== this.lauf) return false;
      // Irgendetwas schlug fehl (Netz, Autoplay, Dekodierung): immer auf dem Standbild landen
      try { await this.bildZeigen(folge.schleife); } catch (_) { /* auch kein Bild: Hintergrund bleibt */ }
      return lauf === this.lauf;
    }
  }

  async ablauf({ fahrten, schleife, start = 0 }, lauf) {
    const liste = this.ruhig ? [] : fahrten.filter(n => this.hatVideo(n));
    if (!liste.length) {
      await this.bildZeigen(schleife);
      this.pruefe(lauf);
      if (this.ruhig || !this.hatVideo(schleife)) return;
      const v = this.frei('video');
      await this.laden(v, schleife, start, true);
      await this.starten(v);
      this.pruefe(lauf);
      this.zeige(v, false);
      return;
    }
    for (let i = 0; i < liste.length; i++) {
      const v = this.frei('video');
      await this.laden(v, liste[i], 0, false);
      this.pruefe(lauf);
      await this.starten(v);
      this.pruefe(lauf);
      this.zeige(v, false);
      const naechste = liste[i + 1];
      const frei = this.frei('video');
      const alsBild = !naechste && !this.hatVideo(schleife);
      const vorbereitung = (naechste ? this.laden(frei, naechste, 0, false)
        : alsBild ? this.bildLaden(schleife) : this.laden(frei, schleife, start, true)).catch(e => { if (e === ABBRUCH) throw e; return null; });
      await this.ende(v);
      this.pruefe(lauf);
      const bereit = await vorbereitung;
      this.pruefe(lauf);
      if (naechste) {
        if (!bereit) throw new Error('Nächste Fahrt fehlt');
        continue;
      }
      if (alsBild) {                             // Bezirk: letztes Fahrtbild = Standbild, nur schärfer
        if (!bereit) throw new Error('Standbild fehlt');
        this.zeige(bereit, false);
        return;
      }
      if (!bereit) throw new Error('Schleife fehlt');
      await this.starten(bereit);
      this.pruefe(lauf);
      this.zeige(bereit, true);                  // gleiches Bild → harter Schnitt ist unsichtbar
      this.bildLaden(schleife).catch(() => null);
    }
  }
}

export { FAHRT_S };
