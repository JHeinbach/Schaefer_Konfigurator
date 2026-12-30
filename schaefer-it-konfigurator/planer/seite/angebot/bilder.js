/* 3D-Bilder für Angebot und Anfrage. Die Szene gibt es nur einmal: nach dem Foto steht die Kamera wieder, wo sie war.
   raumFoto(p, raum, { breite, hoehe, hintergrund, guete }) → Blob (JPEG)   rahmenBild(p, schrank) → { url, rand } | null   alsDatenUrl(blob) */
/** Bleibt ein Bild aus, geht es ohne weiter: die Seiten sind wichtiger */
const mitFrist = (bild, ms = 15000) => Promise.race([bild, new Promise((_, nein) => { setTimeout(() => nein(new Error('Das Bild kam nicht rechtzeitig.')), ms); })]);

/** Durchsichtiges Foto auf eine Farbe legen. Die Szene selbst behält so ihren Hintergrund, auch wenn währenddessen das Design wechselt */
async function aufGrund(blob, farbe, guete) {
  const bild = await createImageBitmap(blob);
  const flaeche = document.createElement('canvas');
  flaeche.width = bild.width;
  flaeche.height = bild.height;
  const stift = flaeche.getContext('2d');
  stift.fillStyle = farbe;
  stift.fillRect(0, 0, bild.width, bild.height);
  stift.drawImage(bild, 0, 0);
  bild.close();
  return new Promise(ja => { flaeche.toBlob(ja, 'image/jpeg', guete); });
}

async function motor() {
  return import('../szene/motor.js');
}

export async function raumFoto(p, raum, { breite = 1600, hoehe = 1000, hintergrund = '#F4F5F6', guete = 0.9, richtung = [0.5, 0.5, 1], luft = 1.06 } = {}) {
  const { api } = (await motor()).holeMotor();
  const vorher = { ort: api.camera.position.clone(), ziel: api.lenkung.target.clone(), ansicht: api.camera.aspect };
  api.raumZeigen(p, raum, {});
  const kasten = { ...api.aktuell.kasten, y0: -0.25, y1: Math.min(api.aktuell.kasten.y1, (raum.doppelboden + 2300) / 1000) };
  api.camera.aspect = breite / hoehe;
  api.camera.updateProjectionMatrix();
  api.einpassen(kasten, { dauer: 0, richtung, luft });
  try {
    return await aufGrund(await mitFrist(api.foto({ breite, hoehe, hintergrund: null })), hintergrund, guete);
  } finally {
    api.camera.aspect = vorher.ansicht;
    api.camera.updateProjectionMatrix();
    api.camera.position.copy(vorher.ort);
    api.lenkung.target.copy(vorher.ziel);
    api.lenkung.update();
  }
}

export async function rahmenBild(p, schrank) {
  try {
    const m = await motor();
    return { url: await mitFrist(m.holeMotor().api.frontbild(p, schrank, 'vorn')), rand: m.FRONTRAND };
  } catch (e) {
    console.warn('Schrankbild fehlt', e);
    return null;
  }
}

export const alsDatenUrl = blob => new Promise((ja, nein) => {
  const leser = new FileReader();
  leser.onload = () => ja(leser.result);
  leser.onerror = () => nein(leser.error);
  leser.readAsDataURL(blob);
});
