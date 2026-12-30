"""19-Zoll-Zubehör der IS-1: Rangierbügel, SnapIn-Verschluss, Befestigungsset M6, Bügelgriff, Schlösser, Innenleuchte, Kabelfinger.
Formen nach den Katalogfotos (Rack-Katalog S. 32–36 und 78–85, Produktfoto Kabelmanager), Hauptmaße aus den Tabellen.
Lage, wenn nichts anderes steht: Nullpunkt auf der Frontplatte, x nach rechts, y nach oben, z nach vorn."""
from basis import *
PA = 'kunststoff:#2F3135'
def yz(punkte, b): # Seitenansicht (y, z) in x ausgezogen, mittig
    f = Part.Face(zug([(0, y, z) for y, z in punkte])).extrude(V(b, 0, 0)); f.translate(V(-b / 2, 0, 0)); return f
def buegel():
    """Kunststoff 44 × 44 × 56 mit schräger Öffnung; Stahl verchromt Ø 5, Tiefe 75 einfach und 110 doppelt, Fuß 44 × 22"""
    h, b, T, t = 22, 44, 56, 3.4
    k = quader(-b / 2, b / 2, -h, h, 0, 3); k = k.fuse(quader(-b / 2, b / 2, h - t, h, 0, T)).fuse(quader(-b / 2, b / 2, -h, -h + t, 0, T))
    lippe = Part.Face(zug([(-b / 2, h, T - t), (b / 2, h, T - t), (b / 2, 1, T - t), (-b / 2, 15.5, T - t)])).extrude(V(0, 0, t)); lip2 = Part.Face(zug([(-b / 2, -h, T - t), (-b / 2, 5.5, T - t), (b / 2, -9, T - t), (b / 2, -h, T - t)])).extrude(V(0, 0, t)); k = k.fuse(lippe).fuse(lip2).removeSplitter()
    k = runden(k, (3, 2.2), [e for e in k.Edges if abs(abs(mitte(e).y) - h) < 0.01 and abs(mitte(e).z - T) < 0.01 and e.Length > 30]); k = runden(k, (0.7, 0.5, 0.35), [e for e in k.Edges if mitte(e).z > T - 0.01 and e.Length > 5])
    k = k.cut(quader(-14, 14, -13, 13, -1, 2)); ausgeben('buegel-pa', [('Rangierbügel PA', PA, k)], 'Rangierbügel Kunststoff, 56 × 44 mm')
    def draht(T, x):
        p = [(x, -13, 6), (x, -16.5, 14), (x, -16.5, T - 2.5), (x, 16.5, T - 2.5), (x, 16.5, T - 20)]; q = [(x, 13, 6), (x, 16.5, 14), (x, 16.5, T * 0.36), (x + 3.5, 9.5, T * 0.36 + 13)]; l = []
        for pk in (p, q):
            r = Part.Wire([Part.makeCircle(2.5, V(*pk[0]), V(*pk[1]) - V(*pk[0]))]); l.append(bogenzug(pk, 8).makePipeShell([r], True, False)); l.append(Part.makeSphere(2.5, V(*pk[-1])))
        s = l[0].fuse(l[1]); s2 = l[2].fuse(l[3]); return [koerper(s)[0], koerper(s2)[0]]
    def fuss(b): f = quader(-b / 2, b / 2, -22, 22, 0, 4); f = f.fuse(yz([(-20, 4), (-20, 9), (-9.5, 12.5), (-6, 8), (6, 8), (9.5, 12.5), (20, 9), (20, 4)], b * 0.82)).removeSplitter(); return runden(f, (1, 0.6), [e for e in f.Edges if abs(mitte(e).z - 4) < 0.01 and abs(mitte(e).y) > 21])
    ausgeben('buegel-75', [('Rastfuß', PA, fuss(22)), ('Rangierbügel verchromt', 'chrom', Part.makeCompound(draht(75, 0)))], 'Rangierbügel Stahl verchromt, Tiefe 75 mm', tol=0.08, winkel=0.36, aus={'Rastfuß': ['Rangierbügel verchromt']})
    ausgeben('buegel-110', [('Rastfuß', PA, fuss(34)), ('Rangierbügel verchromt', 'chrom', Part.makeCompound(draht(110, -10) + draht(110, 10)))], 'Rangierbügel Stahl verchromt doppelt, Tiefe 110 mm', tol=0.08, winkel=0.36, aus={'Rastfuß': ['Rangierbügel verchromt']})
def kleinzeug():
    kopf = dreh([(0, 0), (8.9, 0), (8.9, 2.6), (8, 4), (6.9, 4.4), (0, 4.4)]).cut(quader(-6.6, 6.6, -1.1, 1.1, 2.4, 9)); klam = rund(quader(-4.5, 4.5, -4.5, 4.5, -13, -1.6), 1.2, lambda e, m: m.z < -12.9).fuse(rolle(8.6, 1.8, (0, 0, -1.7))).cut(quader(-1, 1, -9, 9, -14, -3.5));  # runder Hals im Loch der Blende, Vierkant im Lochwinkel
    aus = kopf.fuse(klam).removeSplitter()
    ausgeben('snapin', [('SnapIn-Verschluss', 'schwarz', aus)], 'SnapIn-Schnellverschluss für 9,5-mm-Quadratlochung', tol=0.12, winkel=0.6)
    k = dreh([(0, 1.6), (5.2, 1.6), (5.2, 2.5), (4.3, 4), (2.7, 4.9), (0, 5.1)]); stern = quader(-3.1, 3.1, -0.62, 0.62, 3, 9); 
    for i in (1, 2): stern = stern.fuse(gedreht(quader(-3.1, 3.1, -0.62, 0.62, 3, 9), (0, 0, 0), (0, 0, 1), 60 * i))
    k = k.cut(stern); scheibe = dreh([(3.1, 0), (5.7, 0), (6.2, 0.7), (5.7, 1.9), (5.3, 1.6), (3.1, 1.6)])   # Ø 12,4: an der HE-Grenze sitzen zwei Schrauben nur 12,7 auseinander
    schaft = rolle(6, 13, (0, 0, -11.4)); mutter = quader(-4.7, 4.7, -5.2, 5.2, -9, -4.4).cut(rolle(5, 9, (0, 0, -10))); kaefig = quader(-5.4, 5.4, -6.2, 6.2, -9.6, -4.05).cut(quader(-4.9, 4.9, -7, 7, -9.1, -2)).cut(rolle(8, 3, (0, 0, -11)))
    ausgeben('schraube-m6', [('Linsenschraube M6', 'zink', k.fuse(schaft).removeSplitter()), ('Kunststoffrosette', 'schwarz', scheibe), ('Käfigmutter M6', 'zink', mutter.fuse(kaefig).removeSplitter())], 'Befestigungsset M6 mit Käfigmutter und Rosette', tol=0.1, winkel=0.42)
    g = Part.Face(runden2d([(-85, 0), (-73, 0), (-73, 24), (73, 24), (73, 0), (85, 0), (85, 35), (-85, 35)], [0, 0, 4, 4, 0, 0, 5, 5])).extrude(V(0, 0, 12)); g = g.transformGeometry(FreeCAD.Matrix(1, 0, 0, 0, 0, 0, 1, -6, 0, 1, 0, 0, 0, 0, 0, 1)); g = Part.Solid(g.Shells[0]); g = g if g.Volume > 0 else g.reversed(); g = runden(g, (1.6, 1), [e for e in g.Edges if abs(abs(mitte(e).y) - 6) < 0.01 and mitte(e).z > 1])
    ausgeben('buegelgriff', [('Bügelgriff', 'kunststoff:#232425', g)], 'Bügelgriff der Dokumentenschublade')
    ros = dreh([(0, 0), (11, 0), (11, 1), (10, 1.8), (8.6, 1.8), (8.2, 3.2), (0, 3.2)]); ker = quader(-0.6, 0.6, -3.6, 3.6, 2.2, 5); ausgeben('zylinderschloss', [('Zylinderschloss', 'chrom', ros.cut(ker))], 'Zylinderschloss')
    lasche = Part.Face(runden2d([(-9, -30), (9, -30), (9, -9), (-9, -9)], [3, 3, 1, 1])).extrude(V(0, 0, 2)); lasche = schieben(lasche, z=1.6); lasche = lasche.fuse(gedreht(schieben(Part.Face(runden2d([(-9, -40), (9, -40), (9, -30), (-9, -30)], [3, 3, 0, 0])).extrude(V(0, 0, 2)), z=1.6), (0, -30, 1.6), (1, 0, 0), -28)); klappe = Part.Face(runden2d([(-5.5, -4), (5.5, -4), (6.5, 9), (0, 13), (-6.5, 9)], 2)).extrude(V(0, 0, 1.4)); klappe = gedreht(schieben(klappe, 0, 8, 3.2), (0, 5, 3.2), (1, 0, 0), 32)
    ausgeben('hebelschloss', [('Hebelschloss', 'chrom', ros.cut(ker)), ('Verschlusslasche', 'chrom', lasche.fuse(quader(-9, 9, -10, -5, 0.2, 3.6)).removeSplitter()), ('Staubklappe', 'chrom', klappe)], 'Hebelschloss der Dokumentenschublade 2 HE', aus={'Hebelschloss': ['Verschlusslasche']})
def leuchte():
    """448 × 54,5 × 26: Nullpunkt Mitte Vorderkante unten, z nach vorn (Körper liegt dahinter)"""
    k = quader(-224, 224, 0, 26, -54.5, 0); k = rund(k, 9, lambda e, m: abs(abs(m.x) - 224) < 0.01 and abs(m.z) < 0.01 and e.Length > 20); k = runden(k, (3, 2), [e for e in k.Edges if mitte(e).y > 25.9 or mitte(e).y < 0.1])
    k = k.cut(quader(-150, 176, 1.5, 40, -23, 9)); k = k.fuse(quader(-150, 176, 0.5, 3, -24, -2)).removeSplitter(); rohr = rolle(21, 324, (-149, 12.6, -12), (1, 0, 0))
    ringe = Part.makeCompound([rolle(23.4, 9, (x, 12.6, -12), (1, 0, 0)) for x in (-150, 167)]); sch = fase(quader(-190, -171, 7, 18.5, -1, 1.4), 0.5, lambda e, m: m.z > 1.3); wippe = quader(-187.5, -181, 9, 16.5, 1.2, 2.6).fuse(quader(-181, -174, 9, 16.5, 1.2, 1.9)); buchse = rolle(13, 1.5, (-223.3, 13, -20), (-1, 0, 0)).cut(rolle(9, 6, (-222, 13, -20), (-1, 0, 0)))
    ausgeben('leuchte', [('Leuchtengehäuse', 'weiss', k), ('Lichtrohr', 'led:#EEF6FB', rohr), ('Endringe', 'klar:#F2F5F6', ringe), ('Schalter', 'schwarz', sch), ('Schaltwippe', 'kunststoff:#2B2C2E', wippe), ('Steckbuchse', 'schwarz', buchse)], 'LED-Innenleuchte 448 × 54,5 × 26 mm', aus={'Endringe': ['Lichtrohr'], 'Leuchtengehäuse': ['Endringe', 'Lichtrohr', 'Schalter', 'Steckbuchse']})
def finger():
    """Kabelfinger 5-fach (PC+ABS schwarz), 5 HE hoch: Leiste mit fünf L-Fingern je 1 HE, innen 78 tief.
    Nullpunkt: Unterkante an der Vorderkante des Kanals; x = zur Kanalmitte, y nach oben, z nach vorn"""
    HE = 44.45; k = quader(-3, 3.6, 1, 5 * HE - 1, -14, 6)
    k = k.cut(quader(-0.05, 1.35, -1, 5 * HE + 1, -15, 0.05))   # Schlitz: die Leiste steckt auf der Kante des Kanals
    for i in range(5):
        y = (i + 0.5) * HE; k = k.cut(quader(-1.8, 5, i * HE + 5, i * HE + 14, -11, 3)).cut(quader(-1.8, 5, (i + 1) * HE - 14, (i + 1) * HE - 5, -11, 3))
    for i in range(5):
        y = (i + 0.5) * HE; seitlich = Part.Face(runden2d([(4, -8.5), (14, -5.5), (78, -5.5), (78, 5.5), (14, 5.5), (4, 8.5)], [0, 6, 0, 0, 6, 0])).extrude(V(0, 0, 6.2)); seitlich = seitlich.transformGeometry(FreeCAD.Matrix(0, 0, 1, -3, 0, 1, 0, y, 1, 0, 0, 0, 0, 0, 0, 1)); seitlich = Part.Solid(seitlich.Shells[0]); seitlich = seitlich if seitlich.Volume > 0 else seitlich.reversed()
        haken = Part.Face(runden2d([(-3, -5.5), (22, -5.5), (28, -3), (28, 3), (22, 5.5), (-3, 5.5)], [1.5, 4, 2, 2, 4, 1.5])).extrude(V(0, 0, 6.4)); haken.translate(V(0, y, 78)); k = k.fuse(seitlich).fuse(haken)
    k = k.removeSplitter(); k = runden(k, (1.2, 0.8), [e for e in k.Edges if abs(mitte(e).z - 84.4) < 0.01])
    k = k.cut(quader(0.9, 2.35, -1, 5 * HE + 1, 80.9, 90)).removeSplitter()   # Rastnut für den Deckel
    ausgeben('kabelfinger', [('Kabelfinger 5-fach', 'kunststoff:#232426', k)], 'Kabelfinger 5-fach, 1 HE × 78 mm', tol=0.2, winkel=0.8)
if __name__ == '__main__':
    for f in (buegel, kleinzeug, leuchte, finger): f()
