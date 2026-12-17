/* Inhalt: Umkleide mit Eichenbank, Garderobennische und beleuchtetem Emblem. */
import * as THREE from 'three';
import { ausbau, messing, schwarz, warm, weiss, buecher } from './ausbau.js';
import { raumlicht } from './licht.js';

// Das Handtuch liegt oben um die Stange, fällt nach vorn in Falten und hat einen leicht unregelmäßigen Saum.
function badetuch({ form }, stoff, x, y, z, breite, laenge, farbe) {
  const geo = new THREE.PlaneGeometry(1, 1, 36, 24), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = 0.5 + p.getX(i), v = 0.5 - p.getY(i), w = u * Math.PI * 8 + 0.45 * v;
    const a = Math.min(1, v * 6) * Math.PI, fall = Math.max(0, (v * 6 - 1) / 5);
    const falte = 0.013 * Math.sin(w) + 0.006 * Math.sin(1.7 * w);
    p.setXYZ(i, (u - 0.5) * breite * (0.95 + 0.05 * fall),
      0.021 * Math.sin(a) - fall * (laenge + falte * 0.55), -0.022 * Math.cos(a) + falte * fall);
  }
  geo.computeVertexNormals();
  form(geo, x, y, z, farbe, stoff);
}

export function umkleide(raum) {
  const a = ausbau(raum, 'Lamellen Eiche'), { gruppe, bauen, teil, material } = a;
  raumlicht(a, 'umkleide', '#849e98', '#ded8d0',
    [[-1.6, 0, 1.28, 0.55], [1.73, 0.7, 0.85, 0.78], [2.83, 0.2, 0.45, 0.55]],
    [[-0.64, 2.45, 0.85, 1.95, '#ffdda078'], [1.57, 1.5, 1.11, 1.32, '#ffca76c0'], [2.65, 2.64, 1.1, 2.25, '#fff1cb76']]);
  const stoff = material('Frottee weiß').clone();
  stoff.side = THREE.DoubleSide;
  stoff.vertexColors = true;
  material('Samt blaugrau').color.set('#97c2b9');
  const bank = gruppe('links', 'Sitzbank mit Ablage', '', ['bank', /^handtuch-gefaltet/, 'korb-mit-handtuechern']);
  bank.position.x -= 0.09; bank.position.z += 0.06;
  bauen(bank, ({ brett, drehen, stab }) => {
    for (let i = 0; i < 4; i++) brett(-1.5, 0.365, -0.235 + i * 0.09, 1.21, 0.023, 0.068, weiss, 'holz', 0.005);
    for (const x of [-1.96, -1.03]) brett(x, 0.383, -0.1, 0.028, 0.065, 0.31, schwarz, 'metall');
    drehen(-1.15, 0.45, -0.09, [[0, 0], [0.038, 0], [0.04, 0.008], [0.04, 0.185], [0.022, 0.207], [0.022, 0.22], [0, 0.22]], '#244b46');
    stab([-1.15, 0.666, -0.09], [-1.15, 0.694, -0.09], 0.025, messing, 'metall', 24);
  });
  const paar = teil('schuhe').clone();
  paar.name = 'Schuhpaar unter der Bank';
  paar.position.set(-1.74, -0.42, -0.09);
  paar.rotation.y = -Math.PI * 0.5;
  paar.position.sub(new THREE.Vector3(-3.13, 0, 1.25).applyEuler(paar.rotation));
  bank.add(paar);

  bauen(gruppe('links', 'Garderobe mit Handtuchfach', 'hinten'), werk => {
    const { brett, stab, bogen } = werk;
    brett(-1.59, 1.425, -0.284, 1.48, 2.85, 0.03, '#42372d');
    for (let i = 0; i < 24; i++) {
      brett(-2.291 + i * 0.061, 1.425, -0.251, 0.052, 2.85, 0.037, i % 3 ? weiss : '#fffaf1', 'holz', 0.003);
    }
    for (const x of [-2.31, -0.87]) brett(x, 1.28, -0.117, 0.04, 2.56, 0.36, '#f5e8d1', 'holz', 0.004);
    for (const y of [1.86, 2.24, 2.54]) brett(-1.59, y, -0.117, 1.42, 0.038, 0.36, '#fffdf8', 'holz', 0.005);
    brett(-1.59, 1.837, -0.006, 1.36, 0.009, 0.017, warm, 'licht');
    // Gerollte Handtücher mit eingefassten Stirnseiten und geflochtene Körbe im oberen Fach.
    for (let i = 0; i < 5; i++) {
      const x = -2.16 + i * 0.158, y = 1.954, farbe = i < 3 ? weiss : '#90a9a2';
      stab([x, y, -0.22], [x, y, 0.028], 0.075, farbe, stoff, 28);
      for (const r of [0.029, 0.051]) werk.form(new THREE.TorusGeometry(r, 0.0025, 5, 26), x, y, 0.029, '#b9b5a8');
    }
    for (const [x, y] of [[-1.19, 1.879], [-1.25, 2.259], [-1.93, 2.259]]) {
      brett(x, y + 0.113, -0.108, 0.45, 0.226, 0.275, '#906a47', 'matt', 0.014);
      for (let j = 0; j < 11; j++) brett(x, y + 0.012 + j * 0.02, 0.031, 0.436, 0.009, 0.006, '#c1996d');
      brett(x, y + 0.155, 0.037, 0.115, 0.032, 0.009, '#4b382d', 'matt', 0.007);
    }
    stab([-2.29, 1.68, -0.108], [-0.89, 1.68, -0.108], 0.015, schwarz);
    for (const x of [-2.21, -0.97]) stab([x, 1.68, -0.108], [x, 1.68, -0.25], 0.022, messing);
    badetuch(werk, stoff, -2, 1.68, -0.108, 0.36, 0.88, '#fdfbf4');
    badetuch(werk, stoff, -1.7, 1.68, -0.108, 0.21, 0.64, '#70958c');
    for (const [x, z] of [[-1.36, -0.086], [-1.25, -0.061]]) {
      bogen([[x - 0.03, 1.675, z], [x - 0.026, 1.703, z], [x, 1.71, z], [x + 0.032, 1.68, z], [x, 1.62, z], [x, 1.58, z]], 0.005, messing);
      for (const d of [-1, 1]) stab([x, 1.59, z], [x + d * 0.197, 1.512, z], 0.016, '#e2bc84', 'matt');
      stab([x - 0.197, 1.512, z], [x + 0.197, 1.512, z], 0.008, '#d4a976', 'matt');
    }
  });

  // Das Originalemblem der GLB sitzt auf einer hinterleuchteten Scheibe vor den Eichenleisten.
  const emblem = gruppe('links', 'Emblem', 'hinten', [/^logo-coils-/]);
  const wand = gruppe('rechts', 'Lichtwand', 'hinten', ['lamellen']);
  wand.add(emblem); emblem.position.set(3.12, 0, 0.095);
  bauen(wand, ({ stab, brett }) => {
    brett(1.57, 1.45, -0.299, 1.265, 2.89, 0.002, '#463828');
    for (const [r, z, farbe, art] of [[0.452, -0.235, warm, 'licht'], [0.44, -0.221, messing, 'metall'], [0.428, -0.207, '#ece7d9', 'matt']]) {
      stab([1.57, 1.52, z - 0.02], [1.57, 1.52, z], r, farbe, art, 80);
    }
    for (const x of [0.896, 2.24]) {
      brett(x, 1.46, -0.265, 0.035, 2.87, 0.045, messing, 'metall');
      brett(x, 1.46, -0.238, 0.016, 2.83, 0.012, warm, 'licht');
    }
  });
  teil('sessel').position.x += 0.09;
  teil('pouf').position.x += 0.15;
  bauen(gruppe('rechts', 'Lesetisch', '', ['coffee_table_round_01']), werk => {
    buecher(werk, 1.94, 0.27, 1.46, ['#385859', '#c4a176'], true);
  }).position.z += 0.12;
}
