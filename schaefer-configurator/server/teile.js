/* Admin – Teile eines Produktordners.
   Inhalt: Verzeichnis und Einzelabruf, Varianten je Datei oder GLB-Knoten, geprüfter Entwurf.
   Die aktive Datei bleibt am bisherigen Paketpfad. Weitere Varianten liegen nur in der Admin-Ablage. */
/* Aufgerufen von: server/api.js (GET /produkte/:id/teile, GET/PUT /produkte/:id/teil). Oberfläche: app/admin/teile.js.
   Eine Variante ist { pfad, nr, aktiv, liste: [{ sha, name, groesse }] }; nr = Knotennummer in der GLB oder null (ganze Datei/Bild).
   Jede Änderung ergibt eine neue Version (Entwurf), live geht sie erst mit Veröffentlichen. */
import { ARTEN, endung, MAX } from '../gemeinsam/paket.js';
import { fail, HttpError } from './http.js';
import { ablegen, eintraege, inhalt, baumVon } from './ablage.js';
import { dateienVon, uebernehmen } from './produkte.js';

// Wirft 400
const falsch = text => fail(400, text, { code: 'teil_ungueltig' });
// Filter: Variante zu pfad und Knotennummer
const schluessel = (pfad, nr) => v => v.pfad === pfad && v.nr === nr;
// Ablage-Eintrag zur Prüfsumme oder 400
const datei = async (sha, typ) => (await eintraege([sha])).get(sha + typ) || falsch('Die Datei fehlt in der Ablage.');
// Datei der Version zu pfad, nur Bilder und GLB (nr nur bei GLB); sonst 400
const element = (v, pfad, nr) => {
  const typ = endung(pfad);
  if (!['bild', 'modell'].includes(ARTEN[typ]) || (nr !== null && (typ !== '.glb' || !Number.isInteger(nr) || nr < 0)))
    falsch('Bitte ein Bild oder ein 3D-Teil auswählen.');
  return v.dateien.find(f => f.pfad === pfad) || falsch('Diese Datei gehört nicht zur Produktversion.');
};

// Dateien und Varianten der neuesten Version, bei GLBs mit Knotenbaum und Werkstoffen
export async function verzeichnis(id) {
  const v = await dateienVon(id), modelle = v.dateien.filter(f => endung(f.pfad) === '.glb');
  const index = await eintraege(modelle.map(f => f.sha));
  // Ältere Pakete höchstens zu zweit laden, damit große Produktordner den Speicher nicht füllen.
  for (let i = 0; i < modelle.length; i += 2) await Promise.all(modelle.slice(i, i + 2).map(async f => {
    const e = index.get(f.sha + '.glb');
    f.baum = await baumVon(e);
    f.werkstoffe = e.modell.werkstoffe;
  }));
  return v;
}

/** Nur Dateien der angeforderten Version. Große GLBs laufen auf Vercel direkt über den Dateispeicher. */
// Rückgabe: Ablage-Eintrag (Datei, Variante oder auf Vercel abgelegter Einzelteil-Export) oder { bytes, endung } für den Download
export async function einzeldatei(id, version, pfad, nr, sha) {
  const v = await dateienVon(id, version), f = element(v, pfad, nr), typ = endung(pfad);
  if (sha) {
    const gruppe = v.varianten.find(schluessel(pfad, nr));
    if (!gruppe?.liste.some(x => x.sha === sha)) falsch('Diese Variante gehört nicht zum gewählten Teil.');
    return datei(sha, typ);
  }
  const e = await datei(f.sha, typ);
  if (nr === null) return e;
  if (!(await baumVon(e)).some(t => t.nr === nr)) falsch('Dieses Teil gehört nicht zum Modell.');
  const { modellLesen, einzeln } = await import('./modell.js');
  const b = await einzeln(await modellLesen(await inhalt(e)), nr);
  return e.url ? datei(await ablegen(b, typ), typ) : { bytes: b, endung: typ };
}

// Ersatzbild prüfen: Format passt zur Endung und lässt sich dekodieren. Grenze 64 000 000 Pixel (64 MP); höher kostet Speicher auf dem Server.
async function bildPruefen(bytes, typ) {
  const { default: sharp } = await import('sharp');
  try {
    const bild = sharp(bytes, { limitInputPixels: 64000000 });
    if ((await bild.metadata()).format !== (typ === '.jpg' ? 'jpeg' : typ.slice(1))) throw new Error();
    await bild.resize(1, 1).toBuffer();
  } catch {
    fail(422, 'Das Bild ist beschädigt, zu groß oder hat das falsche Format.', { code: 'bild_format', hinweis: 'Bitte eine ' + typ + '-Datei mit höchstens 64 Megapixeln wählen.' });
  }
}

// Wird ein Unterteil ausgetauscht, ist eine frühere Komplettvariante nicht mehr unverändert aktiv und umgekehrt.
function verwandt(baum, a, b) {
  if (a === null || b === null) return true;
  const eltern = new Map(baum.map(n => [n.nr, n.eltern]));
  const enthaelt = (x, y) => {
    for (let i = y; i != null; i = eltern.get(i)) if (i === x) return true;
    return false;
  };
  return enthaelt(a, b) || enthaelt(b, a);
}

/* Varianten eines Teils ändern: neu (höchstens 30 Prüfsummen schon abgelegter Dateien, zusammen höchstens 400 MB), entfernen, aktiv wählen,
   lage (Größe/Versatz, nur GLB-Knoten). Höchstens 60 Varianten je Teil. Konflikt mit neuerer Version → 409.
   Rückgabe wie uebernehmen() in produkte.js. Nebenwirkung: Ablage, neue Version, Protokoll. */
export async function speichern(id, b, wer) {
  const { pfad, nr, neu = [], entfernen = [], lage } = b || {};
  if (!Number.isInteger(b?.version) || !Array.isArray(neu) || neu.length > 30 || !Array.isArray(entfernen) ||
      (lage && (!Array.isArray(lage) || nr === null))) falsch('Ungültige Änderung.');
  const v = await dateienVon(id);
  if (v.version !== b.version || v.stand !== b.stand) fail(409, 'Es gibt inzwischen eine andere Version.', { code: 'stand_veraltet', hinweis: 'Bitte die Teileverwaltung neu öffnen.' });
  const f = element(v, pfad, nr), typ = endung(pfad), quelle = await datei(f.sha, typ);
  const trifft = schluessel(pfad, nr), alt = v.varianten.find(trifft);
  const baum = typ === '.glb' ? await baumVon(quelle) : [], teil = baum.find(x => x.nr === nr);
  if (nr !== null && !teil) falsch('Dieses Teil gehört nicht zum Modell.');
  const titel = teil?.name || pfad.split('/').pop();
  const modell = typ === '.glb' ? await import('./modell.js') : null;
  const doc = modell ? await modell.modellLesen(await inhalt(quelle)) : null;
  const liste = new Map((alt?.liste || []).map(x => [x.sha, x]));
  const aufnehmen = (sha, name, groesse) => {
    if (!liste.has(sha)) liste.set(sha, { sha, name: String(name || titel).trim().slice(0, 100), groesse: Number(groesse) });
  };
  let bisher = alt?.aktiv;
  if (!bisher) {
    const bytes = teil ? await modell.einzeln(doc, nr) : null;
    bisher = bytes ? await ablegen(bytes, typ) : f.sha;
    aufnehmen(bisher, 'Original · V' + v.version, bytes?.length || f.groesse);
  }
  for (const sha of entfernen) {
    if (!liste.has(sha) || sha === bisher) falsch('Die verwendete Variante muss erhalten bleiben.');
    liste.delete(sha);
  }
  // aktiv '' = bisherige Variante behalten
  let aktiv = b.aktiv === '' ? bisher : b.aktiv;
  let summe = 0;
  for (const x of neu) {
    if (!/^[a-f0-9]{64}$/.test(x?.sha)) falsch('Ungültige Prüfsumme.');
    if (liste.has(x.sha)) continue;
    const e = await datei(x.sha, typ);
    if ((summe += Number(e.groesse)) > MAX.paket) falsch('Bitte höchstens 400 MB auf einmal hochladen.');
    const bytes = await inhalt(e);
    try {
      if (modell) modell.passung(doc, nr, await modell.modellLesen(bytes));
      else await bildPruefen(bytes, typ);
    } catch (err) {
      if (err instanceof HttpError) err.message = String(x.name || titel).slice(0, 100) + ' – ' + err.message;
      throw err;
    }
    aufnehmen(x.sha, x.name, e.groesse);
  }
  if (!liste.has(aktiv)) falsch('Die gewählte Variante fehlt.');
  let sha = f.sha;
  if (lage || aktiv !== bisher) {
    const bytes = await inhalt(await datei(aktiv, typ));
    if (modell) {
      let ersatz = await modell.modellLesen(bytes);
      if (lage) {
        const angepasst = await modell.anpassen(ersatz, lage);
        aktiv = await ablegen(angepasst, typ);
        aufnehmen(aktiv, 'Angepasst · V' + (v.version + 1), angepasst.length);
        ersatz = await modell.modellLesen(angepasst);
      }
      sha = await ablegen(await modell.einsetzen(doc, nr, ersatz), typ);
    } else sha = aktiv;
  }
  if (liste.size > 60) falsch('Bitte zuerst nicht mehr benötigte Varianten entfernen (maximal 60 pro Teil).');
  if (aktiv === bisher && !entfernen.length && liste.size === (alt?.liste.length || 1))
    return { id, version: v.version, live: false };
  const varianten = v.varianten.filter(x => !trifft(x));
  for (const x of varianten) if (f.sha !== sha && x.pfad === pfad && verwandt(baum, x.nr, nr)) x.aktiv = '';
  varianten.push({ pfad, nr, aktiv, liste: [...liste.values()] });
  const dateien = v.dateien.map(x => x === f ? { pfad, sha } : x);
  return uebernehmen(dateien, { wer, basisVersion: v.version, basisStand: v.stand, varianten, ergaenzen: false,
    notiz: titel + ' · ' + (bisher === aktiv ? 'Varianten bearbeitet' : liste.get(aktiv).name) });
}
