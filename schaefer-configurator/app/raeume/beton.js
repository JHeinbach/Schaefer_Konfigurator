/* Inhalt: Loft mit Stahlfenster zum begrünten Innenhof, Opalglasleuchten und einer kleinen Galerie. */
import * as THREE from 'three';
import { ausbau, buecher, druck, messing, schwarz, tasse, warm, weiss } from './ausbau.js';
import { raumlicht } from './licht.js';

// Heller Fernblick hinter der Laibung. Der feste Startwert erhält beim erneuten Öffnen dieselbe Baumkulisse.
function innenhof(c) {
  let seed = 43;
  const zufall = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const himmel = c.createLinearGradient(0, 0, 0, 530);
  himmel.addColorStop(0, '#a9c5d5'); himmel.addColorStop(0.75, '#fff9e9'); himmel.addColorStop(1, '#edf0e3');
  c.fillStyle = himmel; c.fillRect(0, 0, 960, 800);
  for (const [k, farbe] of ['#d4ddd9', '#b6c8c0', '#9fae9b'].entries()) {
    c.fillStyle = farbe; c.beginPath(); c.moveTo(0, 800);
    for (let x = 0; x <= 960; x += 2) {
      c.lineTo(x, 308 + k * 52 + 39 * Math.sin(x / 186 + k) + 10 * Math.cos(x / 46 + k) + zufall() * (3 + 3 * k));
    }
    c.lineTo(960, 800); c.fill();
  }
  for (const [x, y, b] of [[40, 448, 424], [591, 384, 403]]) {
    c.fillStyle = '#dbd6ca'; c.fillRect(x, y, b, 470);
    c.fillStyle = '#f9f4e8'; c.fillRect(x - 6, y, b + 12, 9);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) {
      const px = x + 17 + 56 * i, py = y + 23 + 78 * j;
      c.fillStyle = ['#94a6aa', '#b3c0c3', '#849696'][Math.floor(zufall() * 3)]; c.fillRect(px, py, 38, 51);
      c.fillStyle = '#e9e9e2'; c.fillRect(px + 18, py, 2, 51); c.fillRect(px - 2, py + 51, 42, 3);
    }
  }
  // Blattgruppen im Gegenlicht, vorne dunkler.
  for (const [x, y, r] of [[742, 512, 122], [902, 437, 146], [475, 601, 161], [178, 479, 175], [10, 624, 182], [646, 734, 160]]) {
    for (let i = 0; i < 95; i++) {
      const a = zufall() * 6.28, d = r * Math.sqrt(zufall()), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const ton = 58 - (py - y) * 0.14 + 14 * zufall();
      c.fillStyle = 'hsl(' + (75 + 26 * zufall()) + ' 22% ' + ton + '%)';
      c.beginPath(); c.arc(px, py, 14 + 23 * zufall(), 0, Math.PI * 2); c.fill();
      for (let j = 0; j < 20; j++) {
        c.fillStyle = zufall() < 0.5 ? '#f5f6ad55' : '#263d2933';
        c.beginPath(); c.arc(px + 85 * zufall() - 42, py + 68 * zufall() - 41, 2 + 7 * zufall(), 0, Math.PI * 2); c.fill();
      }
    }
  }
  c.filter = 'blur(6px)'; c.drawImage(c.canvas, 0, 0);
}

function fenster({ teil, gruppe, bauen }) {
  const ausblick = teil('fenster-aussen');
  const bild = druck('Innenhof', 960, 800, innenhof);
  // Direkt hinter den Sprossen, bündig mit der Öffnung. So bleibt der Ausblick auch von oben im Rahmen.
  ausblick.geometry = new THREE.PlaneGeometry(2.2, 2.3);
  ausblick.position.set(-2.15 - teil('links').position.x, 1.7, -0.505);
  ausblick.userData.sicht = 'hinten';
  ausblick.material = new THREE.MeshBasicMaterial({ map: bild.map, toneMapped: false });
  bauen(gruppe('links', 'Brüstung', 'hinten'), ({ brett, stab }) => {
    brett(-2.15, 0.972, -0.365, 2.2, 0.037, 0.056, '#656966', 'metall');
    for (let i = 0; i < 19; i++) stab([-3.194 + i * 0.116, 0.57, -0.365], [-3.194 + i * 0.116, 0.968, -0.365], 0.009, '#787f7c');
  }).traverse(o => { o.userData.schatten = false; });
  bauen(gruppe('links', 'Fensterbank', 'hinten'), ({ brett }) => {
    brett(-2.15, 0.565, -0.344, 2.31, 0.029, 0.33, '#865f45', 'holz', 0.004);
    brett(-2.15, 0.311, -0.284, 2.25, 0.361, 0.028, schwarz);
    for (let i = 0; i < 45; i++) brett(-3.25 + 0.05 * i, 0.311, -0.244, 0.029, 0.361, 0.054, '#ac8667', 'holz');
  });
  // Genug Tiefe für die neue Fensterbank hinter den Blättern.
  for (const name of ['potted_plant_01-im-topf', 'potted_plant_02-im-topf']) teil(name).position.z += 0.125;
}

function galerie(c) {
  c.fillStyle = '#eee3cd'; c.fillRect(0, 0, 560, 780);
  c.fillStyle = '#bb5336'; c.beginPath(); c.arc(218, 234, 151, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#293936'; c.lineWidth = 9;
  for (let j = 0; j < 13; j++) {
    const r = 28 + j * 13;
    c.beginPath(); c.moveTo(303 - r, 715); c.lineTo(303 - r, 443);
    c.arc(303, 443, r, Math.PI, 2 * Math.PI); c.lineTo(303 + r, 715); c.stroke();
  }
  c.fillStyle = '#d3984a'; c.fillRect(64, 451, 29, 264);
}

export function beton(raum) {
  const a = ausbau(raum, 'Fischgrät Eiche'), { gruppe, bauen, teil } = a;
  raumlicht(a, 'beton', '#e3e3df', '#d2c3ad',
    [[-1.47, 0.27, 0.62, 0.55], [-2.7, 0.26, 0.72, 0.53], [1.92, 0.04, 1.54, 0.59], [2.4, 1.9, 1.52, 1.25]],
    [[-1.26, 1.98, 0.89, 1.07, '#ffbe7149'], [1.35, 2.12, 0.92, 1.18, '#ffd590a6'], [3.19, 1.13, 0.66, 0.94, '#ffbd7480']]);
  fenster(a);
  bauen(gruppe('links', 'Opalglas', 'decke'), ({ form, stab }) => {
    for (const [x, y, z, r] of [[-1.13, 1.904, 0.38, 0.139], [-1.486, 2.236, 0.486, 0.172]]) {
      stab([x, 3.275, z], [x, 3.3, z], 0.066, schwarz);
      stab([x, y + r, z], [x, 3.28, z], 0.005, schwarz);
      stab([x, y + r - 0.01, z], [x, y + r + 0.102, z], 0.039, messing);
      form(new THREE.SphereGeometry(r, 32, 20), x, y, z, '#fff1cc', 'licht');
    }
  });
  bauen(gruppe('rechts', 'Galerie', 'hinten'), ({ brett, form, stab }) => {
    brett(1.326, 1.587, -0.273, 0.815, 1.126, 0.05, schwarz, 'metall', 0.005);
    form(new THREE.PlaneGeometry(0.782, 1.092), 1.326, 1.587, -0.246, weiss, druck('Arkaden', 560, 780, galerie));
    for (const x of [1.128, 1.524]) stab([x, 2.221, -0.3], [x, 2.221, -0.105], 0.008, messing);
    stab([1.025, 2.221, -0.105], [1.627, 2.221, -0.105], 0.024, messing);
    brett(1.326, 2.201, -0.11, 0.562, 0.009, 0.018, warm, 'licht');
  });
  const regal = gruppe('rechts', 'Regalwand', 'hinten', [/^logo-/]);
  for (const o of regal.children) { o.position.x += 0.603; o.position.y += 0.129; o.position.z += 0.05; }
  bauen(regal, werk => {
    const { brett, drehen } = werk;
    brett(2.519, 1.645, -0.274, 1.354, 1.743, 0.05, '#3f4b46');
    for (const x of [1.839, 3.199]) brett(x, 1.777, -0.146, 0.023, 1.574, 0.296, schwarz, 'metall');
    for (const y of [1.113, 2.004, 2.519]) {
      brett(2.519, y, -0.148, 1.346, 0.036, 0.294, '#977152', 'holz');
      brett(2.519, y - 0.02, -0.03, 1.31, 0.006, 0.019, warm, 'licht');
    }
    buecher(werk, 1.937, 2.022, -0.132, [weiss, '#43413b', '#a65432', '#c69965', weiss, '#375058']);
    buecher(werk, 2.799, 2.022, -0.129, ['#a18164', '#29343a', weiss], true);
    buecher(werk, 2.781, 1.131, -0.149, ['#dfc193', '#954328', '#43514c'], true);
    drehen(2.426, 2.022, -0.15, [[0, 0], [0.057, 0], [0.087, 0.09], [0.08, 0.142], [0.04, 0.21], [0.04, 0.269], [0.032, 0.269], [0.032, 0.192]], '#c6b59d');
  });
  // Deko bleibt am jeweiligen Möbel. Die Sessel lassen auch seitlich Platz zum Öffnen der Türen.
  gruppe('rechts', 'Konsole', '', ['modern_wooden_cabinet', /^ceramic_vase/, /^buecher/, 'potted_plant_04-im-topf']);
  gruppe('links', 'Polsterbank', '', ['sofa', 'sofa-sockel']);
  teil('modern_arm_chair_01').position.x += 0.15;
  bauen(gruppe('rechts', 'Couchtisch', '', ['coffee_table_round_01', 'tischbuecher']), werk => tasse(werk, 2.586, 0.32, 1.972, '#485052'));
}
