/* Inhalt: Personalraum mit Kaffeebar, glasierten Fliesen, Wandregal und gedecktem Tisch. */
import * as THREE from 'three';
import { ausbau, buecher, druck, messing, schwarz, stahl, tasse, warm, weiss } from './ausbau.js';
import { raumlicht } from './licht.js';

const salbei = '#698577', ton = '#b46242', creme = '#e8d9bd', tannengruen = '#344f48';

function kaffeemaschine(werk) {
  const { brett, drehen, stab } = werk;
  const x = -1.46;
  brett(x, 0.901, 0, 0.392, 0.06, 0.412, schwarz, 'metall', 0.015);
  brett(x, 1.1, -0.084, 0.39, 0.43, 0.245, '#394240', 'metall', 0.016);
  brett(x, 1.243, 0.056, 0.385, 0.151, 0.26, '#353838', 'metall', 0.018);
  brett(x, 1.233, 0.185, 0.35, 0.106, 0.008, stahl, 'metall', 0.004);
  brett(x, 1.329, 0, 0.384, 0.028, 0.356, messing, 'metall', 0.009);
  for (let k = 0; k < 18; k++) brett(x - 0.16 + k * 0.0187, 0.933, 0.114, 0.012, 0.005, 0.167, stahl, 'metall');
  for (const dx of [-0.119, 0.119]) {
    stab([x + dx, 1.236, 0.182], [x + dx, 1.236, 0.221], 0.029, schwarz);
    stab([x + dx, 1.236, 0.22], [x + dx, 1.236, 0.224], 0.021, messing);
  }
  for (const dx of [-0.035, 0, 0.035]) stab([x + dx, 1.237, 0.192], [x + dx, 1.237, 0.198], 0.009, '#ffe6ad', 'licht');
  drehen(x, 1.085, 0.116, [[0, 0], [0.018, 0], [0.02, 0.033], [0.059, 0.036], [0.062, 0.084], [0, 0.084]], stahl, 'metall');
  stab([x + 0.044, 1.131, 0.133], [x + 0.195, 1.131, 0.202], 0.013, schwarz);
  stab([x - 0.14, 1.17, 0.09], [x - 0.157, 0.973, 0.162], 0.007, stahl);
  tasse(werk, x, 0.936, 0.127, creme);
  tasse(werk, x - 0.088, 1.343, 0.038, weiss, -1);
  tasse(werk, x + 0.061, 1.343, 0.023, ton);
}

function dose({ stab }, x, y, z, h, farbe) {
  stab([x, y, z], [x, y + h, z], 0.062, farbe, 'matt', 28);
  stab([x, y + h, z], [x, y + h + 0.017, z], 0.063, '#be9661', 'matt', 28);
}

function wandregal({ brett, stab, ...rest }) {
  // Hochkant verlegte Riemchen mit feinen Fugen und leicht unterschiedlichen Glasuren.
  brett(-1.75, 1.33, -0.287, 1.66, 0.93, 0.023, '#b5baac');
  const glasuren = ['#68877f', '#53796f', '#56766a', '#648278', '#527467'];
  for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) {
    brett(-2.52625 + i * 0.1035, 0.962 + j * 0.184, -0.267, 0.1, 0.18, 0.018,
      glasuren[(i * 13 + j * 7 + i * j) % 5], 'matt', 0.003);
  }
  for (const x of [-2.504, -0.996]) {
    stab([x, 1.576, -0.051], [x, 2.295, -0.051], 0.009, messing);
    for (const y of [1.587, 2.285]) stab([x, y, -0.3], [x, y, -0.051], 0.011, messing);
  }
  for (const y of [1.608, 2.041]) {
    brett(-1.75, y, -0.149, 1.68, 0.037, 0.236, '#fff3da', 'holz', 0.004);
    brett(-1.75, y - 0.022, -0.06, 1.55, 0.008, 0.016, warm, 'licht');
  }
  const werk = { brett, stab, ...rest };
  buecher(werk, -1.945, 1.627, -0.146, [ton, creme, salbei, weiss, tannengruen, creme, '#bd8a52']);
  for (const [k, farbe] of [weiss, creme, ton].entries()) tasse(werk, -1.58 + k * 0.133, 1.627, -0.137, farbe);
  for (const [k, farbe] of [salbei, creme, salbei].entries()) dose(werk, -1.54 + k * 0.174, 2.06, -0.145, 0.16 + k % 2 * 0.04, farbe);
  buecher(werk, -2.214, 2.06, -0.148, [salbei, weiss, ton], true);
}

// Siebdruck über der Pflanzbank
function landschaft(c) {
  c.fillStyle = '#f6ebd6'; c.fillRect(0, 0, 480, 640);
  c.fillStyle = '#e6a244'; c.beginPath(); c.arc(298, 173, 86, 0, 2 * Math.PI); c.fill();
  for (const [farbe, start, x1, y1, x2, y2, ende] of [
    ['#ce7452', 217, 168, 130, 337, 381, 260], ['#859a83', 338, 218, 462, 373, 170, 234],
    ['#3d665d', 279, 162, 282, 329, 494, 393], ['#243f3d', 523, 229, 524, 331, 312, 383],
  ]) {
    c.fillStyle = farbe; c.beginPath(); c.moveTo(42, start);
    c.bezierCurveTo(x1, y1, x2, y2, 438, ende); c.lineTo(438, 598); c.lineTo(42, 598); c.fill();
  }
}

export function buero(raum) {
  const a = ausbau(raum, 'Eiche massiv geölt'), { teil, gruppe, bauen, material } = a;
  raumlicht(a, 'buero', '#d2d7bd', '#e9d8bd',
    [[-1.76, 0, 1.33, 0.7], [1.65, 0, 1.13, 0.59], [2.28, 1.36, 1.15, 0.91]],
    [[-1.75, 1.95, 1.07, 0.49, '#ffc77394'], [-2.65, 2.3, 2, 1.7, '#fff6db70'], [1.38, 1.79, 1.11, 1.18, '#ffe7b494']]);
  const regal = gruppe('links', 'Wandregal', 'hinten', ['ceramic_vase_02', 'ceramic_vase_03', 'potted_plant_04-im-topf']);
  for (const o of regal.children) {
    o.position.y += 0.947;
    o.position.z -= o.name.startsWith('potted') ? 0.111 : 0.053;
  }
  bauen(regal, wandregal);
  teil('coils-3d').position.x -= 0.845;
  teil('coils-3d').position.y += 0.191;
  teil('coils-3d').position.z += 0.05;
  bauen(gruppe('links', 'Kaffeebar', '', ['modern_wooden_cabinet', 'coils-3d']), werk => {
    const { brett } = werk;
    brett(-1.75, 0.754, -0.025, 1.544, 0.148, 0.426, '#393a30', 'matt', 0.005);
    for (let k = 0; k < 3; k++) {
      const x = -2.26 + k * 0.51;
      brett(x, 0.753, 0.195, 0.503, 0.137, 0.022, '#dbc19b', 'holz', 0.003);
      brett(x, 0.758, 0.217, 0.135, 0.011, 0.029, messing, 'metall');
    }
    brett(-1.75, 0.85, -0.021, 1.66, 0.043, 0.47, creme, 'matt', 0.005);
    kaffeemaschine(werk);
    dose(werk, -1.926, 0.872, -0.066, 0.206, salbei);
    dose(werk, -1.779, 0.872, -0.031, 0.166, creme);
    tasse(werk, -1.108, 0.872, 0.09, ton);
  });

  // Den Stuhl auf der Produktseite an die hintere Tischkante setzen. Auch im Schrägblick bleibt der Boden davor frei.
  const mitte = new THREE.Vector3(1.75, 0, 1.35);
  for (const name of ['stuhl0', 'stuhl1', 'stuhl2']) {
    const stuhl = gruppe('rechts', 'Sitzplatz ' + name, '', [name]);
    stuhl.rotation.y = Math.PI / 3;
    stuhl.position.add(mitte).sub(mitte.clone().applyEuler(stuhl.rotation));
    stuhl.position.x += 0.6;
  }
  bauen(gruppe('rechts', 'Frühstückstisch', '', ['tisch']), werk => {
    const { drehen } = werk;
    for (const d of [-1, 1]) {
      drehen(1.75 + d * 0.212, 0.74, 1.34, [[0, 0], [0.073, 0], [0.084, 0.01], [0.07, 0.008], [0, 0.008]], creme);
      tasse(werk, 1.75 + d * 0.212, 0.748, 1.34, d > 0 ? salbei : ton, d);
    }
    drehen(1.75, 0.74, 1.24, [[0, 0], [0.074, 0], [0.08, 0.126], [0.039, 0.198], [0.039, 0.242], [0.034, 0.242], [0.03, 0.19]], tannengruen);
  }).position.x += 0.6;
  const pendel = gruppe('rechts', 'Pendelleuchte', 'decke', ['trommel']);
  pendel.position.x += 0.6;
  teil('trommel').position.y -= 0.59;
  material('Stoffschirm anthrazit').color.set('#ac5938');
  bauen(pendel, ({ stab }) => {
    stab([1.75, 2.29, 1.35], [1.75, 2.9, 1.35], 0.005, schwarz);
    stab([1.75, 1.705, 1.35], [1.75, 1.72, 1.35], 0.263, warm, 'licht', 52);
  });
  bauen(gruppe('rechts', 'Pflanzbank', '', ['trog-bepflanzt']), ({ brett }) => {
    for (let i = 0; i < 35; i++) brett(0.97 + 0.04 * i, 0.346, 0.119, 0.036, 0.62, 0.023, '#e5c199', 'holz', 0.003);
  });
  bauen(gruppe('rechts', 'Kunstdruck', 'hinten'), ({ brett, form }) => {
    brett(1.273, 1.628, -0.27, 0.746, 1.01, 0.052, '#d7bc99', 'holz', 0.004);
    form(new THREE.PlaneGeometry(0.712, 0.974), 1.273, 1.628, -0.243, weiss, druck('Bergland', 480, 640, landschaft));
  });
  const paneel = gruppe('rechts', 'Akustikwand', 'hinten', [/^coils-/]);
  for (const o of paneel.children) { o.position.x += 0.91; o.position.z += 0.066; }
  bauen(paneel, ({ brett }) => {
    for (let i = 0; i < 14; i++) brett(1.841 + i * 0.113, 1.45, -0.264, 0.112, 2.89, 0.064, tannengruen, 'matt', 0.014);
  });
}
