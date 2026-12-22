/* =====================================================================
   Verkabelung der geplanten Technik: jedes Kabel hat Anfang und Ende
   ---------------------------------------------------------------------
   Weg der Daten: Server hinten → Bündel an der Schrankseite → Rückseite Patchfeld → vorn Patchkabel (durch das Rangierpanel) → Switch.
   Switch-Uplinks laufen in Gelb zum Glasfaser-Patchfeld, von dort gehen die Stammkabel nach oben in die Trasse oder nach unten in den Boden.
   Strom: Netzteil A zur linken, Netzteil B zur rechten PDU, immer zur nächsten freien Dose. Nur Ansicht, kein Lieferumfang.
   verkabeln(b, g, s) mit s = { geraete, panels: [[y, z]], ebene, D, F, dosen: [[{ p, frei }] …], hinten (z der Rückseite innen), grob, aus: { art: 'oben' | 'unten' | '', x, y, z, weiter }, ausKupfer: anderer Weg für die Kupferkabel aus dem Gebäude }
   ===================================================================== */
import { X, Z, kreis } from './kern.js';
export const KABEL = { kupfer: 'kabel:#1F66B0', server: 'kabel:#2F7FC8', verwaltung: 'kabel:#3E9B57', sicher: 'kabel:#C0392B', glas: 'kabel:#E9B800', spine: 'kabel:#22A7B5', a: 'kabel:#17181A', b: 'kabel:#565B61', stamm: 'kabel:#24507E' };
const STECKER = 'kunststoff:#C7CCD0', TUELLE = 'schwarz';
const zufall = saat => () => (saat = (saat * 16807) % 2147483647) / 2147483647 - 0.5;
/** Lage des i-ten Kabels in einem runden Bündel (sechseckig gepackt) */
export function packen(i, d) { if (!i) return [0, 0]; let r = 1; while (3 * r * (r + 1) < i) r++; const k = i - 3 * r * (r - 1) - 1, s = Math.floor(k / r), q = k % r, e = j => [Math.cos(j * Math.PI / 3), Math.sin(j * Math.PI / 3)], [ax, ay] = e(s), [bx, by] = e(s + 2); return [(ax * r + bx * q) * d, (ay * r + by * q) * d]; }

export function verkabeln(b, ziel, s) {
  const g = b.gruppe('Verkabelung (Beispiel)', [0, 0, 0], { in: ziel }), rnd = zufall(4711), fein = s.grob ? 2 : 5, seiten = s.grob ? 4 : 6, { ebene: e, D } = s, k = (n, stoff, d, p) => b.kabel(n, stoff, d, p, { fein, seiten, in: g }), box = (n, st, x, y, z, w, h, l, r) => b.kasten(n, st, x - w / 2, x + w / 2, y - h / 2, y + h / 2, r > 0 ? z : z - l, r > 0 ? z + l : z, { in: g, still: true });
  const seite = D / 2 > 300 ? D / 2 - 47 : 232, zahl = { patch: 0, netz: 0, strom: 0, stamm: 0 }, oben = [...s.geraete].sort((p, q) => q.y - p.y);
  const rj = (p, r) => box('RJ45-Stecker', STECKER, p[0], p[1] - 0.6, p[2], 11.4, 7.6, 17, r), lc = (p, r) => box('LC-Stecker', STECKER, p[0], p[1], p[2], 10, 8, 16, r);

  /* ---------- Patchfelder und Switches ---------- */
  const felder = oben.filter(q => ['pa', 'pb'].includes(q.id)).map(q => ({ q, i: 0, h: 0 })), glas = oben.filter(q => q.id === 'pl').map(q => ({ q, i: 0, h: 0 })), switches = oben.filter(q => ['na', 'nc'].includes(q.id)).map(q => ({ q, i: 0 }));
  const naechst = (l, y, frei) => l.filter(frei).sort((p, q) => Math.abs(p.q.y - y) - Math.abs(q.q.y - y))[0];
  /** Patchkabel vorn: kurze Wege durch ein Rangierpanel dazwischen oder als Bogen, weite Wege an der Schrankseite entlang */
  const vorn = (p, q, stoff, d, stecker, name) => {
    stecker(p, 1); stecker(q, 1); const z0 = p[2] + 17, z1 = q[2] + 17, dy = q[1] - p[1], lo = Math.min(p[1], q[1]), hi = Math.max(p[1], q[1]), panel = (s.panels || []).find(([y]) => y > lo - 6 && y < hi + 6), tief = 22 + rnd() * 10; zahl.patch++;
    if (Math.abs(dy) > 170) { const sx = (p[0] + q[0] > 0 ? 1 : -1) * (seite + rnd() * 26), zs = Math.min(z0, z1) + 16 + rnd() * 26; k(name, stoff, d, [p.with(2, z0), [p[0] + rnd() * 4, p[1] - 6, z0 + tief], [(p[0] + sx) / 2, p[1] - 16 + rnd() * 8, z0 + tief + 6], [sx, p[1] + (dy > 0 ? 26 : -26), zs], [sx + rnd() * 6, (p[1] + q[1]) / 2, zs + rnd() * 6], [sx, q[1] + (dy > 0 ? -26 : 26), zs], [(q[0] + sx) / 2, q[1] - 14 + rnd() * 8, z1 + tief + 6], [q[0] + rnd() * 4, q[1] - 5, z1 + tief], q.with(2, z1)]); return; }
    if (panel) { const ym = panel[0] + rnd() * 20, zm = panel[1] + 26 + rnd() * 18; k(name, stoff, d, [p.with(2, z0), [p[0], p[1] + (ym - p[1]) * 0.22, z0 + tief], [p[0] + (q[0] - p[0]) * 0.12, ym + (p[1] - ym) * 0.12, zm + 6], [(p[0] + q[0]) / 2, ym, zm], [q[0] + (p[0] - q[0]) * 0.12, ym + (q[1] - ym) * 0.12, zm + 6], [q[0], q[1] + (ym - q[1]) * 0.22, z1 + tief], q.with(2, z1)]); return; }
    const t = 34 + Math.abs(dy) * 0.28 + rnd() * 14; k(name, stoff, d, [p.with(2, z0), [p[0], p[1] + dy * 0.1 - 3, z0 + t * 0.7], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 10 - rnd() * 6, z0 + t], [q[0], q[1] - dy * 0.1 - 3, z1 + t * 0.7], q.with(2, z1)]);
  };

  /* ---------- Rückseite: Netzwerk ---------- */
  // Bündel an der linken Schrankseite, 22 mm vor der Seitenwand; hinten vor der Rücktür
  const xb = -(D / 2 - 30), tiefste = Math.min(...s.geraete.map(q => Math.min(...[...q.netz, ...q.strom].map(p => p[2]), 1e9)), e.zv - 300), zb = Math.max(s.hinten + 34, Math.min(tiefste - 36, e.zh - 30)); let nb = 0; const bund = [];
  /** Kabel von einem Punkt hinten über das seitliche Bündel zu einem zweiten; ohne zweiten Punkt weiter zum Ausgang */
  const hinten = (p, q, stoff, d, name) => { const [ox, oz] = packen(nb++, d + 0.4), x = xb + ox, z = zb + oz, z0 = p[2] - 16, z1 = q[2] - 14; bund.push([p[1], q[1]]); zahl.netz++; k(name, stoff, d, [p.with(2, z0), [p[0] + rnd() * 5, p[1] - 3, Math.min(z0 - 18, z + 10)], [(p[0] + x) / 2, p[1] - 9 + rnd() * 6, Math.min(z0 - 26, z + 4)], [x, p[1] + (q[1] > p[1] ? 30 : -30), z], [x, (p[1] + q[1]) / 2, z], [x, q[1] + (q[1] > p[1] ? -34 : 34), z], [x + 26, q[1] - 6, (z * 2 + z1) / 3], [(x + q[0]) / 2, q[1] - 12, z1 - 46 + rnd() * 10], [q[0], q[1] - 3, z1 - 24], q.with(2, z1)]); };
  const paare = []; for (const q of oben) { if (!['server', 'speicher'].includes(q.gruppe) && q.id !== 'uk') continue; q.netz.forEach((p, i) => paare.push([p, 'server', `Serverkabel ${i + 1}`])); (q.mgmt || []).forEach(p => paare.push([p, 'verwaltung', 'Verwaltungskabel'])); }
  for (const [p, art, name] of paare) { const f = felder.find(x => x.h < x.q.hinten.length); if (!f) break; const n = f.h++; box('RJ45-Stecker', STECKER, p[0], p[1], p[2], 11.4, 7.6, 16, -1); box('RJ45-Stecker', STECKER, f.q.hinten[n][0], f.q.hinten[n][1], f.q.hinten[n][2], 11.4, 7.6, 14, -1); hinten(p, f.q.hinten[n], KABEL[art], 5.4, name); }
  // Patchfelder ohne Server: Kabel aus dem Gebäude, aus dem Ausgang des Schranks
  let na = 0; const hinaus = (q, stoff, d, name, aus = s.aus) => { if (!aus?.art) return; const [ox, oz] = packen(na++, d + 0.6), hoch = aus.art === 'oben', x = -(D / 2 - 92) + ox, z = zb + oz, z1 = q[2] - 10, xa = aus.x + ox, za = aus.z + oz; zahl.stamm++; k(name, stoff, d, [q.with(2, z1), [q[0], q[1] - 3, z1 - 26], [(x + q[0]) / 2, q[1] - 10, z1 - 60 + rnd() * 10], [x + 18, q[1] + (hoch ? 6 : -10), (z * 2 + z1) / 3], [x, q[1] + (hoch ? 46 : -46), z], ...(hoch ? [[(x + xa) / 2, aus.y - 60, (z + za) / 2], [xa, aus.y, za], ...aus.weiter(na - 1, d, ox, oz)] : [[x, (q[1] + aus.y) / 2, z], [xa, aus.y + 70, za], [xa, aus.y, za]])]); };
  const ohneServer = !paare.length; for (const f of felder) if (ohneServer) for (let i = 0; i < f.q.hinten.length; i++) if (i % 8 !== 7) { hinaus(f.q.hinten[i], KABEL.stamm, 6, 'Gebäudekabel', s.ausKupfer || s.aus); f.h = Math.max(f.h, i + 1); }

  /* ---------- Vorderseite ---------- */
  for (const f of felder) for (let i = 0; i < f.h; i++) { const w = naechst(switches, f.q.y, x => x.i < (x.q.id === 'na' ? 48 : 60)); if (!w || (ohneServer && i % 8 === 7)) continue; const p = f.q.vorn[i], q = w.q.vorn[w.q.id === 'na' ? w.i : 96 + (w.i % 96)] || w.q.vorn[w.i]; w.i++; vorn(p, q, KABEL.kupfer, 5.2, rj, 'Patchkabel'); }
  for (const q of oben) { if (q.id === 'nf') { const f = naechst(felder, q.y, x => x.i < 4 && x.h + x.i < x.q.vorn.length); if (f) for (let i = 0; i < 3; i++) vorn(q.vorn[i * 2], f.q.vorn[f.q.vorn.length - 1 - f.i++], KABEL.sicher, 5.2, rj, 'Patchkabel Firewall'); }
    const ziele = q.id === 'na' ? q.uplink.slice(0, 2) : q.id === 'nb' ? q.vorn.filter((_, i) => i % 3 === 0).slice(0, 8) : q.id === 'nc' ? q.vorn.filter((_, i) => i < 96 && i % 8 < 3).slice(0, 24) : []; for (const p of ziele) { const f = naechst(glas, q.y, x => x.i < 24); if (!f) break; vorn(p, f.q.vorn[f.i++], q.id === 'na' ? KABEL.glas : KABEL.spine, 2.4, lc, 'Glasfaserkabel'); } }
  for (const f of glas) if (f.i) for (let i = 0; i < Math.ceil(f.i / 6); i++) hinaus(f.q.hinten[3 + i * 6], i % 2 ? KABEL.spine : KABEL.glas, 7, 'Glasfaser-Stammkabel');
  if (paare.length && s.aus?.art) for (const f of felder) for (let i = 0; i < 2 && f.h + i < f.q.hinten.length; i++) hinaus(f.q.hinten[f.q.hinten.length - 1 - i], KABEL.stamm, 6, 'Gebäudekabel', s.ausKupfer || s.aus);

  /* ---------- Strom ---------- */
  const dosen = (s.dosen || []).map(l => l.map(p => ({ p, frei: true }))); if (dosen.length) for (const q of oben) q.strom.forEach((p, i) => { const l = dosen[dosen.length > 1 ? i % 2 : 0], d = l.filter(x => x.frei).sort((x, y) => Math.abs(x.p[1] - p[1]) - Math.abs(y.p[1] - p[1]))[0]; if (!d) return; d.frei = false; const [x1, y1, z1] = d.p, st = KABEL[i % 2 ? 'b' : 'a'], zz = Math.min(p[2], z1) - 52 - Math.abs(rnd()) * 14, sx = Math.sign(x1 - p[0]) || 1; zahl.strom++;
    box('Kaltgerätestecker', TUELLE, p[0], p[1], p[2], 26, 19, 30, -1); box('Kaltgerätestecker', TUELLE, x1, y1, z1, 19, 26, 30, -1);
    k('Netzleitung', st, 6.4, [p.with(2, p[2] - 30), [p[0] + sx * 5, p[1] - 5, Math.min(p[2] - 48, zz + 10)], [p[0] + (x1 - p[0]) * 0.4, Math.min(p[1], y1) - 22 + rnd() * 16, zz], [x1 - sx * 28, y1 - 13, zz], [x1 - sx * 4, y1 - 3, Math.min(z1 - 46, zz + 10)], [x1, y1, z1 - 30]]); });

  /* ---------- Klettbänder um die Bündel ---------- */
  if (bund.length > 3 && !s.grob) { const y0 = Math.min(...bund.flat()), y1 = Math.max(...bund.flat()); for (let y = y0 + 90; y < y1 - 60; y += 220) { const n = bund.filter(([p, q]) => Math.min(p, q) < y && Math.max(p, q) > y).length; if (n < 3) continue; const r = (Math.sqrt(nb / 3) + 1) * 5.8 + 4; b.prisma('Klettband', 'schwarz', { o: [xb, y, zb], u: Z, v: X, t: 14, kontur: kreis(0, 0, 2 * r), loecher: [kreis(0, 0, 2 * r - 3)], in: g, still: true }); } }
  return zahl;
}
