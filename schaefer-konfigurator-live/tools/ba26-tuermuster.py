# =====================================================================
# SCHÄFER Konfigurator Live – Türmuster für den Kleiderspind KL26
# ---------------------------------------------------------------------
# Aus den vier echten CAD-Türen des Bausatzes (300/400 mm, durchgehend/halb) entstehen die drei Türmotive, die
# SCHÄFER zeigt (Fotos schaefer-betriebseinrichtungen.com, Stand 01.12.2026). Außenmaße, Abkantungen, Schlossloch,
# Drehpunkt und alle Angaben für den Aufbau (extras wie im Bausatz) bleiben unverändert:
#   • s-lochung    Lochfeld oben und unten genau wie im CAD (gleiche Mitten und Durchmesser), aber echte Kreise –
#                  im CAD-Export sind die Löcher grobe Vielecke
#   • kiemen       je 3 gepresste Lüftungskiemen oben und unten (Haube nach außen, Öffnung nach unten, runde Enden),
#                  vermessen an den Select-Fotos (Schäfer Shop, Hersteller SCHÄFER-Gruppe, gleiches Muster wie das
#                  SCHÄFER-Foto „Kleiderspind 2 Abteile“); ohne Etikettenfach (Jakob, 01.12.2026)
#   • lochung      „gelocht“: senkrechter Lochstreifen (gerade Spalten, jede zweite versetzt), vermessen an den Fotos
# Alles ist echte Geometrie (Lochwände, Haube, Lippe, Blechdicke), keine Textur – auch im Detailbild und in AR exakt.
# Je Muster zusätzlich „…-ohne“ (300 mm, durchgehend und halb): Tür ohne Schloss und ohne Schlossloch – die linke Tür eines
# Doppel-Abteils (KL26-SW, -W4FB, -W8FB) schlägt der rechten entgegen und hat kein eigenes Schloss (docs/KL26-3D-PLAN.md § 5).
# Inhalt
#   1. Aufruf und Maße  2. Koordinaten und Hilfen  3. Bereich ausschneiden und füllen  4. Muster (Rundloch, Kieme)
#   5. Türen erzeugen (auch „…-ohne“)  6. Schreiben
# Aufruf: Blender -b --python tools/ba26-tuermuster.py -- <bausatz-entpackt.glb> <ziel.glb>
#   (entpackter Bausatz: node tools/ba26-zubehoer.mjs entpacken; danach node tools/ba26-zubehoer.mjs packen)
# =====================================================================
import bpy, bmesh, math, sys
from mathutils import Vector

# ---------- 1. Aufruf und Maße ----------
QUELLE, ZIEL = sys.argv[sys.argv.index('--') + 1:][:2]
VORN, INNEN = 0.019, 0.01845          # Außen- und Innenfläche des Türblatts (glTF z, Meter) – aus dem CAD gemessen
DICKE = VORN - INNEN
LOCH_SEG = 24                         # Kreisteilung der Rundlöcher (rund auch in der Nahansicht)
EPS = 1e-6

# ---------- 2. Koordinaten und Hilfen ----------
# Rechnen in glTF-Koordinaten (x rechts, y oben, z zum Betrachter); Blender speichert (x, −z, y)
def B(x, y, z): return Vector((x, -z, y))
gx = lambda v: v.co.x
gy = lambda v: v.co.z
gz = lambda v: -v.co.y

def vorne(f):
    """Fläche gehört zum Türblatt (Außen-, Innenfläche oder Lochwand)"""
    return all(gz(v) > INNEN - 2e-5 for v in f.verts)

def ausrichten(faces, aussen):
    """Außenflächen zeigen nach +z (Blender −y), Innenflächen nach −z"""
    for f in faces:
        f.normal_update()
        if (f.normal.y < 0) != aussen: f.normal_flip()

def mitte(f):
    c = Vector((0, 0, 0))
    for v in f.verts: c += v.co
    return c / len(f.verts)

# ---------- 3. Bereich ausschneiden und füllen ----------
def ausschneiden(bm, x0, x1, y0, y1):
    """Türblatt im Rechteck [x0, x1] × [y0, y1] entfernen; liefert die Randkanten außen und innen"""
    def kandidaten():
        out = []
        for f in bm.faces:
            if not vorne(f): continue
            xs = [gx(v) for v in f.verts]; ys = [gy(v) for v in f.verts]
            if max(xs) > x0 - 1e-4 and min(xs) < x1 + 1e-4 and max(ys) > y0 - 1e-4 and min(ys) < y1 + 1e-4: out.append(f)
        return out
    for co, no in [((x0, 0, 0), (1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, y0, 0), (0, 1, 0)), ((0, y1, 0), (0, 1, 0))]:
        fs = kandidaten()
        geom = list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-7, plane_co=B(*co), plane_no=B(*no))
    # Nahtstellen im CAD (getrennte Teilstücke) liefern doppelte Schnittpunkte: zusammenführen, damit der Rand geschlossen ist
    bmesh.ops.remove_doubles(bm, verts=list({v for f in kandidaten() for v in f.verts}), dist=3e-6)
    weg = []
    for f in bm.faces:
        if not vorne(f): continue
        c = mitte(f); x, y = c.x, c.z
        if x0 + EPS < x < x1 - EPS and y0 + EPS < y < y1 - EPS: weg.append(f)
    bmesh.ops.delete(bm, geom=weg, context='FACES')
    rand = lambda v: (abs(gx(v) - x0) < 1e-5 or abs(gx(v) - x1) < 1e-5 or abs(gy(v) - y0) < 1e-5 or abs(gy(v) - y1) < 1e-5) \
        and x0 - 1e-5 <= gx(v) <= x1 + 1e-5 and y0 - 1e-5 <= gy(v) <= y1 + 1e-5
    aussen, innen = [], []
    for e in bm.edges:
        if not e.is_boundary or not all(rand(v) for v in e.verts): continue
        z = sum(gz(v) for v in e.verts) / 2
        (aussen if abs(z - VORN) < 2e-5 else innen if abs(z - INNEN) < 2e-5 else []).append(e)
    if not aussen or not innen: raise RuntimeError(f'Kein geschlossener Rand bei {x0:.3f}…{x1:.3f} / {y0:.3f}…{y1:.3f}')
    return aussen, innen

def fuellen(bm, rand, loecher, aussen):
    """Ebene Fläche aus Randschleife und Lochschleifen (Scanfill mit Löchern)"""
    r = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=rand + loecher)
    faces = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]
    ausrichten(faces, aussen)
    return faces

# ---------- 4. Muster ----------
def ring(bm, cx, cy, z, r, n):
    vs = [bm.verts.new(B(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n), z)) for k in range(n)]
    return vs, [bm.edges.new((vs[k], vs[(k + 1) % n])) for k in range(n)]

def rundloecher(bm, mittelpunkte, d):
    """Gestanzte Rundlöcher: Ring außen, Ring innen, Lochwand; liefert die Ringkanten für das Füllen.
    mittelpunkte: (x, y) mit gemeinsamem Durchmesser d oder (x, y, d_eigen) je Loch"""
    ka, ki = [], []
    for p in mittelpunkte:
        cx, cy = p[0], p[1]; dd = p[2] if len(p) > 2 else d
        va, ea = ring(bm, cx, cy, VORN, dd / 2, LOCH_SEG)
        vi, ei = ring(bm, cx, cy, INNEN, dd / 2, LOCH_SEG)
        for k in range(LOCH_SEG):
            f = bm.faces.new((va[k], va[(k + 1) % LOCH_SEG], vi[(k + 1) % LOCH_SEG], vi[k]))
            f.normal_update()
            # Lochwand zeigt zur Lochachse
            m = mitte(f); achse = B(cx, cy, (VORN + INNEN) / 2); achse.y = m.y
            if f.normal.dot(achse - m) < 0: f.normal_flip()
        ka += ea; ki += ei
    return ka, ki

def glatt(t): return t * t * (3 - 2 * t)

def kieme(bm, cx, cy, laenge, hoehe, tiefe, ende, nu=None, nv=6):
    """Eine gepresste Kieme, Mitte (cx, cy): Haube von oben (bündig) nach unten (Lippe steht „tiefe“ vor),
    an den Enden über „ende“ ausgezogen – die Öffnung unter der Lippe ist linsenförmig wie beim echten Pressteil.
    Liefert die Kanten des Fußabdrucks (außen, innen) zum Füllen der ebenen Fläche."""
    nu = nu or max(8, int(laenge / 0.004))
    us = [-laenge / 2 + laenge * i / nu for i in range(nu + 1)]
    vt, vb = cy + hoehe / 2, cy - hoehe / 2
    g = lambda u: math.sqrt(max(0.0, 1 - (1 - min(1.0, (laenge / 2 - abs(u)) / ende)) ** 2))   # runde Enden wie beim Pressteil
    f = lambda t: math.sin(t * math.pi / 2)              # 0 oben → 1 an der Lippe
    out = {}
    for lage, z0 in (('a', VORN), ('i', INNEN)):
        # Haube: Gitter (nu+1) × (nv+1); Zeile 0 = oben (bündig), Zeile nv = Lippe
        gitter = []
        for j in range(nv + 1):
            t = j / nv; v = vt - (vt - vb) * t
            zeile = []
            for i, u in enumerate(us):
                w = tiefe * f(t) * g(u)
                zeile.append(bm.verts.new(B(cx + u, v, z0 + w)))
            gitter.append(zeile)
        # Fußabdruck in der Ebene: oben = Haubenzeile 0, Seiten = Haubenspalten (w = 0 an den Enden), unten = eigene Kante
        unten = [gitter[nv][0]] + [bm.verts.new(B(cx + u, vb, z0)) for u in us[1:-1]] + [gitter[nv][-1]]
        haube = []
        for j in range(nv):
            for i in range(nu):
                fa = bm.faces.new((gitter[j][i], gitter[j][i + 1], gitter[j + 1][i + 1], gitter[j + 1][i]))
                haube.append(fa)
        ausrichten(haube, lage == 'a')
        rand = [gitter[0][i] for i in range(nu + 1)] + [gitter[j][-1] for j in range(1, nv + 1)] + \
            unten[::-1][1:] + [gitter[j][0] for j in range(nv - 1, 0, -1)]
        kanten = []
        for k in range(len(rand)):
            a, b = rand[k], rand[(k + 1) % len(rand)]
            e = bm.edges.get((a, b)) or bm.edges.new((a, b))
            kanten.append(e)
        out[lage] = (gitter, unten, kanten)
    # Lippe (Blechdicke an der Haubenkante) und Schnittkante der ebenen Fläche
    ga, ua, _ = out['a']; gi, ui, _ = out['i']
    for i in range(nu):
        for a0, a1, i0, i1 in ((ga[nv][i], ga[nv][i + 1], gi[nv][i], gi[nv][i + 1]), (ua[i], ua[i + 1], ui[i], ui[i + 1])):
            if len({a0, a1, i0, i1}) < 4: continue
            try: fl = bm.faces.new((a0, a1, i1, i0))
            except ValueError: continue
            fl.normal_update()
            if fl.normal.dot(Vector((0, 0, -1)) if a0 in ga[nv] else Vector((0, 0, 1))) < 0: fl.normal_flip()
    # Lippe oben nach unten zeigen lassen, Schnittkante nach oben (Blender z = glTF y)
    return out['a'][2], out['i'][2]

# ---------- 5. Türen erzeugen ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=QUELLE)
quelle = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
for n, o in list(quelle.items()):
    if not n.startswith('tuer-'): bpy.data.objects.remove(o)
quelle = {n: o for n, o in quelle.items() if n.startswith('tuer-')}

def rohling_felder(bm, breite, hoehe, ohne=False):
    """Türblatt ohne Schlossbereich in drei Rechtecken neu aufbauen: oberhalb und unterhalb des Schlosslochs über die
    ganze Breite, daneben ein Band bis zur Bandseite. Entfernt die S-Lochung und die Nahtstellen der 400er-Türen
    (eingesetzte Lochreihen); Abkantungen (8 mm seitlich, 20 mm oben/unten) und das Schlossloch bleiben aus dem CAD.
    ohne: das Band läuft über die ganze Breite – das Schlossloch wird eben geschlossen (Tür ohne Schloss)."""
    sl = [v for v in bm.verts if gz(v) > INNEN - 2e-5 and abs(gy(v)) < 0.02 and -breite + 0.02 < gx(v) < -breite / 2]
    lx1 = max(gx(v) for v in sl); ly0 = min(gy(v) for v in sl); ly1 = max(gy(v) for v in sl)
    rx, ry = 0.008, 0.020
    return [(-breite + rx, -rx, ly1 + 0.012, hoehe / 2 - ry), (-breite + rx, -rx, -hoehe / 2 + ry, ly0 - 0.012),
            ((-breite + rx) if ohne else (lx1 + 0.008), -rx, ly0 - 0.012, ly1 + 0.012)]

def muster_felder(muster, breite, hoehe):
    """Musterbereiche (x0, x1, y0, y1) und Inhalt je Muster; Tür liegt bei x ∈ [−breite, 0], y mittig"""
    mx = -breite / 2
    if muster == 'kiemen':
        # Select-Fotos 26760C (frontal, Türhöhe als Maßstab) und 137222D, gleiches Muster wie das SCHÄFER-Foto „Kleiderspind
        # 2 Abteile“: je Feld 3 Kiemen, mittig, Länge 43 % des Türblatts (110 / 153 mm; Fotos 111–118 mm), Teilung 45 mm;
        # Schattenkanten oben 102/147/192 mm unter der Oberkante, unten 101/145/190 mm über der Unterkante → Mitte der
        # obersten Kieme 95 mm unter der Oberkante, der untersten 107 mm über der Unterkante (je Halbtür dieselben Maße).
        # Haube 16 mm hoch (Fotos 15–18 mm), Vorstand 5 mm wie bei C+P und Wolf üblich (08.12.2026; vorher 80/118 mm, 7 mm)
        n, teil, h, d = 3, 0.045, 0.016, 0.005
        L = round(breite * 0.43, 3)
        out = []
        for s, mitte_rand in ((1, 0.095), (-1, 0.107)):
            y_aussen = s * (hoehe / 2 - mitte_rand)                       # Mitte der äußersten Kieme
            kiemen = [(mx, y_aussen - s * k * teil) for k in range(n)]
            ys = [y for _, y in kiemen]
            out.append(((mx - L / 2 - 0.008, mx + L / 2 + 0.008, min(ys) - h / 2 - 0.008, max(ys) + h / 2 + 0.008), ('kieme', kiemen, dict(laenge=L, hoehe=h, tiefe=d, ende=0.012))))
        return out
    if muster == 'kiemenfeld_entfallen':
        # wie im bisherigen Spind-Konfigurator: Felder 70 mm hoch, Breite 14 × ⌊(B − 96) / 14⌋, 74 mm vom Türrand; Kieme 12 mm, Teilung 14 mm
        teil = 0.014
        spalten = int((breite * 1000 - 96) // 14); zeilen = 5
        fw, fh = spalten * teil, zeilen * teil
        out = []
        for s in (1, -1):
            yc = s * (hoehe / 2 - 0.074 - fh / 2)
            kiemen = [(mx + (i - (spalten - 1) / 2) * teil, yc + (j - (zeilen - 1) / 2) * teil) for i in range(spalten) for j in range(zeilen)]
            out.append(((mx - fw / 2, mx + fw / 2, yc - fh / 2, yc + fh / 2), ('kieme', kiemen, dict(laenge=0.012, hoehe=0.006, tiefe=0.0022, ende=0.0035, nu=8, nv=4))))
        return out
    if muster == 'lochung':
        # „gelocht“ (Fotos „Sockel 3 Abteile gelocht“, Schäfer Shop 137089): senkrechter Streifen aus Rundlöchern 6 mm,
        # Teilung 11 mm, gerade senkrechte Spalten (Seiten des Streifens sind eine Linie), jede zweite Spalte um eine halbe
        # Teilung versetzt (oben und unten gezackt); ≈ 37 % der Türbreite; oben 150 mm, unten 210 mm Abstand zum Rand
        # (halbe Tür: 75 / 105 mm)
        d, t = 0.006, 0.011
        tx = t * math.sqrt(3) / 2
        spalten = 10 if breite < 0.3 else 14
        oben, unten = (0.15, 0.21) if hoehe > 1.2 else (0.075, 0.105)
        zeilen = int((hoehe - oben - unten - t / 2) / t) + 1
        sw, sh = (spalten - 1) * tx, (zeilen - 1) * t + t / 2
        y0 = -hoehe / 2 + unten
        pts = []
        for i in range(spalten):
            versatz = t / 2 if i % 2 else 0
            for j in range(zeilen):
                pts.append((mx - sw / 2 + i * tx, y0 + j * t + versatz))
        return [((mx - sw / 2 - d, mx + sw / 2 + d, y0 - d, y0 + sh + d), ('loch', pts, dict(d=d)))]
    return []

def cad_lochung(bm, breite, hoehe):
    """S-Lochung aus dem CAD lesen: Außenrand jeder Lochwand (Ecke der Außenfläche mit Kante zur Innenfläche an gleicher
    Stelle), je Loch gebündelt → Mitte und Durchmesser; danach je Lochfeld ein Bereich. Liefert Felder wie muster_felder()."""
    felder = rohling_felder(bm, breite, hoehe)
    drin = lambda x, y: any(x0 + 0.003 < x < x1 - 0.003 and y0 + 0.003 < y < y1 - 0.003 for x0, x1, y0, y1 in felder)
    pts = []
    for v in bm.verts:
        if abs(gz(v) - VORN) > 3e-5 or not drin(gx(v), gy(v)): continue
        for e in v.link_edges:
            w = e.other_vert(v)
            if abs(gz(w) - INNEN) < 3e-5 and abs(gx(w) - gx(v)) < 2e-4 and abs(gy(w) - gy(v)) < 2e-4:
                pts.append((gx(v), gy(v))); break
    # bündeln: Punkte eines Lochrands liegen enger als 2,6 mm beieinander, Nachbarlöcher weiter auseinander
    eltern = list(range(len(pts)))
    def wurzel(i):
        while eltern[i] != i: eltern[i] = eltern[eltern[i]]; i = eltern[i]
        return i
    raster = {}
    for i, (x, y) in enumerate(pts): raster.setdefault((round(x / 0.003), round(y / 0.003)), []).append(i)
    for i, (x, y) in enumerate(pts):
        kx, ky = round(x / 0.003), round(y / 0.003)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in raster.get((kx + dx, ky + dy), []):
                    if j > i and (pts[j][0] - x) ** 2 + (pts[j][1] - y) ** 2 < 0.0026 ** 2: eltern[wurzel(j)] = wurzel(i)
    gruppen = {}
    for i in range(len(pts)): gruppen.setdefault(wurzel(i), []).append(pts[i])
    loecher = []
    for g in gruppen.values():
        if len(g) < 5: continue
        cx = sum(p[0] for p in g) / len(g); cy = sum(p[1] for p in g) / len(g)
        r = sum(math.hypot(p[0] - cx, p[1] - cy) for p in g) / len(g)
        loecher.append((cx, cy, 2 * r))
    if not loecher: raise RuntimeError('Keine S-Lochung im CAD gefunden')
    # Lochfelder: nach der Höhe trennen, wo mehr als 30 mm Abstand ist
    loecher.sort(key=lambda l: l[1])
    felder_out, feld = [], [loecher[0]]
    for l in loecher[1:]:
        if l[1] - feld[-1][1] > 0.03: felder_out.append(feld); feld = [l]
        else: feld.append(l)
    felder_out.append(feld)
    out = []
    for f in felder_out:
        rmax = max(l[2] for l in f) / 2 + 0.0015
        out.append(((min(l[0] for l in f) - rmax, max(l[0] for l in f) + rmax, min(l[1] for l in f) - rmax, max(l[1] for l in f) + rmax), ('loch', f, dict(d=0))))
    print(f'  S-Lochung: {len(loecher)} Löcher in {len(out)} Feldern, Ø {min(l[2] for l in loecher)*1000:.2f}–{max(l[2] for l in loecher)*1000:.2f} mm')
    return out

def kanten_schaerfen(bm, winkel=math.radians(35)):
    """Glatt schattieren, harte Kanten ab 35° – und überall, wo eine ebene Blechfläche an eine gewölbte stößt
    (Haube, Lochrand, Biegung): sonst verlaufen die Normalen über die langen Dreiecke der ebenen Fläche (Schlieren)."""
    eben = lambda f: abs(f.normal.y) > 0.99995
    for f in bm.faces: f.smooth = True; f.normal_update()
    for e in bm.edges:
        lf = e.link_faces
        if len(lf) != 2: e.smooth = False; continue
        e.smooth = not (e.calc_face_angle(math.pi) > winkel or eben(lf[0]) != eben(lf[1]))

def tuer(name, muster, ohne=False):
    src = quelle[name]
    me = src.data.copy()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6)
    xs = [gx(v) for v in bm.verts]; ys = [gy(v) for v in bm.verts]
    breite, hoehe = -min(xs), max(ys) - min(ys)
    felder = cad_lochung(bm, breite, hoehe) if muster == 's-lochung' else muster_felder(muster, breite, hoehe)
    # 1. Rohling: Türblatt glatt und dicht (S-Lochung und Nahtstellen entfernt; „ohne“ auch das Schlossloch)
    for x0, x1, y0, y1 in rohling_felder(bm, breite, hoehe, ohne):
        a, i = ausschneiden(bm, x0, x1, y0, y1)
        fuellen(bm, a, [], True); fuellen(bm, i, [], False)
    # 2. neues Muster einsetzen
    for (x0, x1, y0, y1), (art, pts, opt) in felder:
        a, i = ausschneiden(bm, x0, x1, y0, y1)
        if art == 'loch':
            la, li = rundloecher(bm, pts, opt['d'])
        else:
            la, li = [], []
            for cx, cy in pts:
                ka, ki = kieme(bm, cx, cy, **opt)
                la += ka; li += ki
        fa = fuellen(bm, a, la, True); fi = fuellen(bm, i, li, False)
        if not fa or not fi: raise RuntimeError(f'{name}/{muster}: Füllen fehlgeschlagen')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    kanten_schaerfen(bm)
    neu = bpy.data.meshes.new(f'tuer-{muster}')
    bm.to_mesh(neu); bm.free()
    neu.materials.clear()
    for m in src.data.materials: neu.materials.append(m)
    teile = name.split('-')                                  # tuer-300[-halb]
    o = bpy.data.objects.new('-'.join([teile[0], muster] + teile[1:] + (['ohne'] if ohne else [])), neu)
    for k in src.keys():
        if k not in ('_RNA_UI',): o[k] = src[k]
    o['muster'] = muster
    if ohne: o['ohneSchloss'] = True
    bpy.context.scene.collection.objects.link(o)
    print(f'{o.name:28s} Ecken {len(neu.vertices):7d}  Flächen {len(neu.polygons):7d}  {breite*1000:.1f} × {hoehe*1000:.1f} mm')
    return o

MUSTER = ['s-lochung', 'kiemen', 'lochung']
neue = [tuer(n, m) for m in MUSTER for n in ('tuer-300', 'tuer-400', 'tuer-300-halb', 'tuer-400-halb')]
# Doppel-Abteile gibt es nur mit 300 mm: linke Tür ohne Schloss
neue += [tuer(n, m, ohne=True) for m in MUSTER for n in ('tuer-300', 'tuer-300-halb')]
for o in quelle.values(): bpy.data.objects.remove(o)

# ---------- 6. Schreiben ----------
bpy.ops.export_scene.gltf(filepath=ZIEL, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
                          export_texcoords=False, export_normals=True, export_materials='EXPORT', export_animations=False)
print('Türmuster geschrieben:', ZIEL)
