"""Kleine Formteile an Blechen: verschweißte, verschliffene Ecke; Kralle am Querträger; Lüfter 120 mit Schutzgitter."""
from basis import *
def ecke():
    """Kugelecke einer Wanne aus 1,5 mm Blech, Innenradius 1,5: Nullpunkt = scharfe Außenecke, x, y, z nach innen, je 3,5 lang"""
    R, r, t, a = 3, 1.5, 1.5, 3.5
    def block(o, rad): q = Part.makeBox(30, 30, 30, V(o, o, o)); return q.makeFillet(rad, [e for e in q.Edges if sum(abs(c - o) < 0.01 for c in (mitte(e).x, mitte(e).y, mitte(e).z)) == 2])
    k = block(0, R).cut(block(t, r)).common(Part.makeBox(a, a, a)); ausgeben('schweissecke', [('Schweißecke', 'lack', k)], 'Verschliffene Blechecke, Außenradius 3 mm', winkel=0.4)
def kralle():
    """Kralle am Ende des Querträgers (Rack-Katalog S. 29): greift in die Rasterlochung und wird verschraubt.
    Nullpunkt: Innenfläche des Rahmens, Unterkante Träger; x = vom Rahmen weg, y = oben, z = Tiefe (Mitte)"""
    p = Part.Face(runden2d([(0, 1), (2, 1), (2, 20.5), (9, 20.5), (9, 22.5), (0, 22.5)], [0, 0, 0.8, 0, 0, 2.4])).extrude(V(0, 0, 16)); p.translate(V(0, 0, -8)); arm = quader(1.5, 14.5, 4, 19, 6, 8).fuse(quader(0, 2, 4, 19, -8, 8)); k = p.fuse(arm).removeSplitter()
    k = k.cut(rolle(6.6, 6, (-1, 11.5, -1), (1, 0, 0))); kopf = dreh([(0, 0), (4.8, 0), (4.8, 1.3), (3.4, 2.7), (0, 3)], (2, 11.5, -1), (1, 0, 0)).cut(quader(3.5, 6, 8.7, 14.3, -1.5, -0.5)).cut(quader(3.5, 6, 11, 12, -3.8, 1.8))
    ausgeben('kralle', [('Kralle', 'zink', k), ('Linsenschraube', 'zink', kopf)], 'Kralle am Querträger', tol=0.12, winkel=0.55)
def luefter():
    """Axiallüfter 120 × 120 × 38 mit Kunststoffgitter (Produktfoto Lüftermodul): Nullpunkt Mitte der Oberkante, z nach oben (Ausblasseite)"""
    rahmen = platte(rechteck(-60, -60, 60, 60, 7, -38), 38).cut(rolle(115, 50, (0, 0, -45))); rahmen = rahmen.cut(platte(rechteck(-70, -70, 70, 70, 0, -32), 26).cut(rolle(121, 26, (0, 0, -32))).common(platte(rechteck(-60, -60, 60, 60, 7, -32), 26)))
    for sx in (-52.5, 52.5):
        for sy in (-52.5, 52.5): rahmen = rahmen.cut(rolle(4.4, 60, (sx, sy, -45)))
    nabe = dreh([(0, -34), (22, -34), (23, -33), (23, -7), (21.5, -5), (0, -5)]); fl = []
    for i in range(7):
        w = Part.Face(Part.Wire([linie((20, -15, -31), (20, 13, -9)), linie((20, 13, -9), (20, 14.2, -10)), linie((20, 14.2, -10), (20, -13.8, -32)), linie((20, -13.8, -32), (20, -15, -31))])).extrude(V(36, 0, 0)); w = w.common(rolle(112, 40, (0, 0, -40))); fl.append(gedreht(w, (0, 0, 0), (0, 0, 1), i * 360 / 7))
    g0 = platte(rechteck(-61, -61, 61, 61, 8, 0), 2.6).cut(rolle(113, 5, (0, 0, -1))); teile = [rolle(50, 2.4, (0, 0, 1.4))]
    for i in range(6): ra = 29.4 + i * 5.05; teile.append(dreh([(ra - 0.75, 1.2), (ra + 0.75, 1.2), (ra + 0.75, 3.6), (ra - 0.75, 3.6)]))
    speichen = [gedreht(quader(24, 57.5, -0.7, 0.7, 0.4, 3), (0, 0, 0), (0, 0, 1), i * 45 + 10) for i in range(8)]; gitter = g0
    for q in teile + speichen: gitter = gitter.fuse(q)
    for sx in (-52.5, 52.5):
        for sy in (-52.5, 52.5): gitter = gitter.cut(rolle(4.4, 9, (sx, sy, -2)))
    kopf = dreh([(0, 2.6), (4.3, 2.6), (4.3, 3.6), (3, 5), (0, 5.3)]).cut(quader(-2.5, 2.5, -0.45, 0.45, 4.2, 6)).cut(quader(-0.45, 0.45, -2.5, 2.5, 4.2, 6)); schr = Part.makeCompound([schieben(kopf, a, b) for a in (-52.5, 52.5) for b in (-52.5, 52.5)])
    ausgeben('luefter', [('Lüfterrahmen', 'schwarz', rahmen, {'winkel': 0.25}), ('Lüfternabe', 'schwarz', nabe), ('Lüfterflügel', 'schwarz', Part.makeCompound(fl)), ('Schutzgitter', 'kunststoff:#2E2F31', gitter.removeSplitter(), {'winkel': 0.55, 'tol': 0.25}), ('Schrauben', 'zink', schr)], 'Lüfter 120 mm mit Schutzgitter', aus={'Lüfterflügel': ['Lüfternabe']})
if __name__ == '__main__': ecke(); kralle(); luefter()
