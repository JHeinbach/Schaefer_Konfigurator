/* =====================================================================
   Übergabe zwischen Produktkonfigurator und Raumplaner
   Inhalt: lokales Übergabepaket, vollständige Werte, sichtbarer Rückweg, Konfliktbasis.
   In der URL steht nur eine zufällige ID. Keine Werte, Personendaten oder Zugangstoken.
   ===================================================================== */
import { sichtbareModellBox } from './model-bounds.js';
import { produktKonfiguration } from '/shared/raum-produkte.js';
const PREFIX = 'skp:raum-uebergabe:';
export function uebergabeLesen(id) {
  if (!/^[a-f\d-]{36}$/.test(id || '')) return null;
  try { const d = JSON.parse(localStorage.getItem(PREFIX + id) || 'null'); return d?.version === 1 ? d : null; } catch { return null; }
}
export function uebergabeSpeichern(d, id = crypto.randomUUID()) {
  localStorage.setItem(PREFIX + id, JSON.stringify({ ...d, version: 1, geaendert: Date.now() }));
  return id;
}
export const uebergabeEntfernen = id => localStorage.removeItem(PREFIX + id);
export function produktOeffnen(konfiguration, kontext) {
  const k = konfiguration ? produktKonfiguration(konfiguration) : null;
  const id = uebergabeSpeichern({ konfiguration: k, kontext });
  const bereich = k?.bereich || kontext.bereich;
  const p = k?.produktId || kontext.produktId;
  location.href = `${bereich === 'rack' ? '/rack' : '/konfigurator'}?p=${encodeURIComponent(p)}&raum=${id}`;
}
export async function raumVerbindung({ lesen, anwenden, toast, bereit = () => true }) {
  const id = new URLSearchParams(location.search).get('raum'), paket = uebergabeLesen(id);
  if (id && !paket) toast('Die Raumübergabe ist auf diesem Gerät nicht mehr vorhanden. Bitte den Raum erneut öffnen.', { kind: 'err' });
  if (paket?.konfiguration) await anwenden(paket.konfiguration);
  const host = document.querySelector('#panel'); if (!host) return;
  let link = document.getElementById('raumLink');
  if (!link) { link = document.createElement('a'); link.id = 'raumLink'; link.className = 'raum-link'; host.querySelector('.p-meta')?.after(link); }
  link.hidden = false; link.href = '/raum';
  link.innerHTML = `<span><b>${paket ? 'Konfiguration in den Raum übernehmen' : 'Im Raum aufstellen'}</b><span>${paket ? 'Zurück zur Aufstellung mit dieser Ausführung' : 'Raum planen, Produkte platzieren und Reihen bilden'}</span></span>`;
  link.addEventListener('click', async e => {
    e.preventDefault();
    try {
      if (!bereit()) throw new Error('Das Produkt wird noch aufgebaut. Bitte kurz warten.');
      const konfiguration = produktKonfiguration(await lesen());
      const key = uebergabeSpeichern({ ...paket, konfiguration, fertig: true }, paket ? id : undefined);
      location.href = '/raum?bereich=' + konfiguration.bereich + '&uebernahme=' + key;
    } catch (error) { toast(error.message, { kind: 'err', ms: 9000 }); }
  });
  if (paket) {
    const back = document.createElement('a'); back.className = 'lnk raum-zurueck'; back.href = '/raum?bereich=' + (paket.konfiguration?.bereich || paket.kontext?.bereich || 'betrieb'); back.textContent = 'Zurück zum Raum ohne Übernahme';
    link.after(back);
  }
}

/** Geschlossene Produktgeometrie aus demselben Baukasten wie der Konfigurator vermessen. */
export async function raumMomentaufnahme(definition, werte, bereich) {
  const [{ buildModel }, THREE, R] = await Promise.all([import('./builders/index.js'), import('three'), import('/shared/raumplan.js')]);
  const g = await buildModel(definition, werte, { example: false });
  if (!g) throw new Error('Für dieses Produkt ist noch kein räumliches Modell hinterlegt.');
  g.updateMatrixWorld(true);
  const size = sichtbareModellBox(g).getSize(new THREE.Vector3());
  const locker = definition.model?.builder === 'locker' ? R.spindMasse(werte) : {};
  const masse = { ...locker, breite: Math.round(size.x * 1000), hoehe: Math.round(size.y * 1000), tiefe: Math.round(size.z * 1000) };
  if (!locker.sitzbank) masse.korpusTiefe = masse.tiefe;
  return produktKonfiguration({ produktId: definition.id, bereich, name: definition.name, produktVersion: definition._version, werte, masse });
}
