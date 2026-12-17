/* Inhalt: Montageplatz mit Werkzeugtafel, Materiallager, Stromversorgung und Hallenfenstern. */
import * as THREE from 'three';
import { ausbau, druck, schwarz, stahl, weiss } from './ausbau.js';
import { raumlicht } from './licht.js';

const gelb = '#edaf38', blau = '#25578a', lack = '#40515a';

function lager({ brett, form }) {
  // Verschlossene Kartons mit Klebeband und Laufzettel.
  for (const [x, b, h, farbe] of [[-1.74, 0.42, 0.24, '#bc9464'], [-1.34, 0.36, 0.18, '#d7b283'], [-0.96, 0.36, 0.27, '#b48f63']]) {
    brett(x, 2.01 + h / 2, -0.022, b, h, 0.39, farbe, 'matt', 0.004);
    brett(x, 2.011 + h, -0.022, 0.048, 0.002, 0.39, '#a78355');
    brett(x, 1.982 + h, 0.174, 0.048, 0.06, 0.002, '#a78355');
    brett(x - 0.068, 2.09, 0.174, 0.117, 0.081, 0.002, weiss);
    for (let i = 0; i < 13; i++) brett(x - 0.115 + i * 0.007, 2.083, 0.1755, 0.002 * (i % 3 + 1), 0.025, 0.001, schwarz);
  }
  const schild = druck('Regalplatz', 384, 144, c => {
    c.fillStyle = '#ffbf40'; c.fillRect(0, 0, 384, 144);
    c.font = 'bold 100px Arial, sans-serif'; c.fillStyle = '#232b33'; c.fillText('A 04', 22, 107);
    for (let j = 0; j < 11; j++) c.fillRect(276 + j * 7, 29, 2 + j % 4, 82);
  });
  brett(-0.96, 1.987, 0.243, 0.37, 0.14, 0.02, schwarz, 'metall');
  form(new THREE.PlaneGeometry(0.36, 0.135), -0.96, 1.987, 0.254, weiss, schild);
}

function versorgung({ brett, stab, bogen }) {
  // Stahlprofil, Leitungen, Schellen und Aufputzdosen neben dem Regal.
  for (const z of [-0.277, -0.123]) brett(-0.82, 1.16, z, 0.216, 2.32, 0.018, lack, 'metall');
  brett(-0.82, 1.16, -0.2, 0.022, 2.32, 0.153, lack, 'metall');
  brett(-0.82, 2.315, -0.201, 0.23, 0.018, 0.21, stahl, 'metall');
  for (const x of [-0.86, -0.8]) {
    stab([x, 0.18, -0.093], [x, 2.28, -0.093], 0.014, stahl);
    bogen([[x, 2.28, -0.093], [x, 2.38, -0.11], [x, 2.4, -0.188], [x, 2.4, -0.3]], 0.014, stahl);
  }
  for (const y of [0.26, 0.88, 1.66, 2.08]) brett(-0.83, y, -0.09, 0.153, 0.022, 0.039, '#8e999b', 'metall');
  brett(-0.82, 1.27, -0.055, 0.18, 0.372, 0.116, '#d8d9d4', 'matt', 0.009);
  for (const [y, farbe] of [[1.18, '#ba492f'], [1.32, schwarz]]) {
    stab([-0.82, y, 0], [-0.82, y, 0.043], 0.052, farbe, 'matt', 22);
    brett(-0.82, y + 0.051, 0.035, 0.106, 0.018, 0.037, farbe);
  }
  brett(-0.82, 1.415, 0.004, 0.116, 0.029, 0.008, gelb);
  brett(-0.82, 0.295, -0.047, 0.225, 0.59, 0.105, gelb, 'metall', 0.008);
  for (const y of [0.155, 0.365]) brett(-0.82, y, 0.008, 0.223, 0.076, 0.008, schwarz);
}

function werkbank({ brett, stab, drehen }) {
  // Grauguss-Schraubstock mit Spannbacken, Gewindespindel und Knebel.
  drehen(1.19, 0.9, 0.245, [[0, 0], [0.117, 0], [0.117, 0.025], [0.078, 0.046], [0.072, 0.102], [0, 0.102]], blau, 'metall');
  brett(1.19, 1.012, 0.26, 0.118, 0.089, 0.295, blau, 'metall', 0.014);
  for (const z of [0.217, 0.374]) {
    brett(1.19, 1.069, z, 0.161, 0.097, 0.061, blau, 'metall', 0.009);
    brett(1.19, 1.116, z, 0.168, 0.027, 0.062, stahl, 'metall', 0.003);
  }
  stab([1.19, 1.014, 0.39], [1.19, 1.014, 0.461], 0.033, stahl);
  stab([1.132, 0.902, 0.437], [1.238, 1.109, 0.437], 0.008, stahl);
  for (const [y, x] of [[0.902, 1.132], [1.109, 1.238]]) stab([x, y, 0.437], [x, y + 0.012, 0.437], 0.015, schwarz);
  for (const [x, farbe] of [[1.11, '#b24d35'], [1.226, weiss], [1.34, '#62838e'], [2.91, '#de9e37']]) {
    stab([x, 0.9, -0.144], [x, 1.083, -0.144], 0.042, farbe, 'matt', 20);
    stab([x, 0.932, -0.144], [x, 0.986, -0.144], 0.043, '#e3e1d9', 'matt', 20);
    stab([x, 1.083, -0.144], [x, 1.12, -0.144], 0.039, schwarz, 'matt', 20);
  }
  for (const [x, y, farbe] of [[1.96, 0.9, lack], [1.97, 0.2, schwarz], [2, 0.375, blau]]) {
    brett(x, y + 0.082, 0.054, 0.51, 0.164, 0.33, farbe, 'matt', 0.014);
    brett(x, y + 0.112, 0.054, 0.516, 0.014, 0.336, schwarz);
    for (const dx of [-0.157, 0.157]) brett(x + dx, y + 0.11, 0.23, 0.05, 0.069, 0.021, gelb);
    brett(x, y + 0.08, 0.236, 0.173, 0.031, 0.035, schwarz, 'matt', 0.006);
  }
}

export function werkstatt(raum) {
  const a = ausbau(raum, 'Buche Massivholz'), { gruppe, bauen, teil, material } = a;
  raumlicht(a, 'werkstatt', '#c4ccd0', '#bac3c7',
    [[-1.62, 0.01, 1.3, 0.64], [1.36, 0.05, 0.8, 0.86], [2.91, 0.07, 0.82, 0.8]],
    [[-2.02, 2.86, 2.5, 1.84, '#b7e4ff88'], [1.72, 2.42, 2.05, 1.36, '#d2efffcc']]);
  material('Ziegel anthrazit gestrichen').color.set('#97b9c9');
  material('Sichtlagerkasten blau').color.set('#325f87');
  teil('schubladenschrank').position.x -= 0.28;
  const uhr = gruppe('rechts', 'Hallen-Uhr', 'hinten', ['wall_clock']);
  teil('links').add(uhr);
  uhr.position.set(-teil('links').position.x - 5.96, -1.26, 0);
  bauen(gruppe('links', 'Materiallager', '', ['regal']), lager).position.x -= 0.31;
  bauen(gruppe('links', 'Versorgungssäule', 'hinten'), versorgung);
  bauen(gruppe('rechts', 'Montageplatz', '', [/^unterschrank/, /^werkbank-/, /^sockel-uk/, 'Drill_01']), werkbank);
  const tafelTeile = ['werkzeugwand', 'werkzeugleisten', 'led', /^cross_pein_hammer/, /^combination_wrench/, /^pliers/, /^screwdrivers_02/, 'measuring_tape_01'];
  bauen(gruppe('rechts', 'Werkzeugtafel', 'hinten', tafelTeile), ({ brett, form }) => {
    // Die Lochung und der Lichtverlauf unter der Leuchte haben eine gemeinsame Textur.
    const tafel = druck('Lochwand', 1100, 500, c => {
      const verlauf = c.createLinearGradient(0, 0, 0, 500);
      verlauf.addColorStop(0, '#9bb7be'); verlauf.addColorStop(0.32, '#4d656c'); verlauf.addColorStop(1, '#29333b');
      c.fillStyle = verlauf; c.fillRect(0, 0, 1100, 500);
      c.fillStyle = '#15232c';
      for (let y = 8; y < 500; y += 14) for (let x = 8; x < 1100; x += 14) c.fillRect(x, y, 3, 4);
    });
    form(new THREE.PlaneGeometry(2.19, 0.994), 2.05, 1.4, -0.278, weiss, tafel);
    brett(2.05, 1.952, -0.119, 2.2, 0.072, 0.33, lack, 'metall');
    brett(2.05, 1.928, 0.052, 2.16, 0.014, 0.018, '#eefbff', 'licht');
    for (const x of [0.95, 3.15]) brett(x, 1.41, -0.266, 0.024, 1.02, 0.049, stahl, 'metall');
  });
  for (const [seite, x] of [['links', -2.29], ['rechts', 2.29]]) {
    bauen(gruppe(seite, 'Oberlicht ' + seite, 'hinten'), ({ brett, stab }) => {
      brett(x, 3.51, -0.283, 2.46, 0.716, 0.028, '#d6e5ec', 'licht');
      for (let k = -3; k <= 3; k++) brett(x + k * 0.41, 3.51, -0.242, 0.034, 0.75, 0.063, lack, 'metall');
      for (const y of [3.15, 3.51, 3.87]) brett(x, y, -0.23, 2.48, 0.032, 0.085, lack, 'metall');
      for (const y of [2.97, 3.07]) {
        stab([x - 1.29, y, -0.1], [x + 1.29, y, -0.1], 0.032, y < 3 ? stahl : '#ae5a44');
        for (const dx of [-1.1, 0, 1.1]) stab([x + dx, y, -0.286], [x + dx, y, -0.1], 0.019, lack);
      }
    });
    bauen(gruppe(seite, 'Bodenmarkierung ' + seite, ''), ({ brett }) => {
      const dx = x > 0 ? 1 : -1;
      brett(dx * 0.805, 0.001, 1.06, 0.06, 0.002, 1.54, gelb);
      brett(dx * 2.06, 0.001, 1.865, 2.57, 0.002, 0.067, gelb);
      if (x > 0) {
        brett(2.064, 0.006, 1.07, 2.18, 0.012, 1.03, '#393e40', 'matt', 0.005);
        for (let i = 0; i < 28; i++) brett(2.064, 0.012, 0.606 + 0.034 * i, 2.08, 0.006, 0.017, '#474e51');
      }
    });
  }
}
