"""Zukaufteile als Volumenkörper (OpenCascade über FreeCAD): Grundfunktionen und Ausgabe.
Lage jedes Teils: x nach rechts, y nach oben, z nach vorn, Einheit mm; Nullpunkt je Teil im Kopf der Datei beschrieben.
Ausgabe: cad/step/<name>.stp (Baugruppe zum Öffnen in jedem CAD) und bau/koerper/<name>.json und <name>-step.json (Netz und STEP-Körper für den Konfigurator)."""
import sys, os, json, math, base64, zlib, re, tempfile
sys.path.append(os.path.join(os.path.dirname(os.path.dirname(os.path.realpath(sys.executable))), 'lib'))   # FreeCAD bringt sein eigenes Python mit
import FreeCAD, Part
import numpy as np
from FreeCAD import Vector as V
ORT = os.path.dirname(os.path.abspath(__file__)); BAU = os.path.join(ORT, '..', 'bau', 'koerper')
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)

# ---------- Flächen und Körper ----------
def linie(a, b): return Part.makeLine(V(*a), V(*b))
def bogen(a, m, b): return Part.Arc(V(*a), V(*m), V(*b)).toShape()
def stadion(b, y0, y1, z=0, x=0):
    """Langloch hochkant: Breite b, von y0 bis y1"""
    r = b / 2; return Part.Wire([linie((x - r, y0 + r, z), (x - r, y1 - r, z)), bogen((x - r, y1 - r, z), (x, y1, z), (x + r, y1 - r, z)), linie((x + r, y1 - r, z), (x + r, y0 + r, z)), bogen((x + r, y0 + r, z), (x, y0, z), (x - r, y0 + r, z))])
def zug(punkte, zu=True):
    p = [V(*q) for q in punkte]; return Part.makePolygon(p + [p[0]] if zu else p)
def runden2d(punkte, radien, z=0):
    """Vieleck mit gerundeten Ecken (r je Ecke oder eine Zahl)"""
    n = len(punkte); k = []; rr = radien if isinstance(radien, (list, tuple)) else [radien] * n; ende = []
    for i in range(n):
        p, a, b = V(*punkte[i], 0), V(*punkte[i - 1], 0), V(*punkte[(i + 1) % n], 0); u, w = (a - p).normalize(), (b - p).normalize(); r = rr[i]
        if r <= 0: ende.append((p, p, None)); continue
        g = math.acos(max(-1, min(1, u.dot(w)))); t = r / math.tan(g / 2); m = p + (u + w).normalize() * (r / math.sin(g / 2)); s, e = p + u * t, p + w * t; ende.append((s, e, m + (p - m).normalize() * r))
    for i in range(n):
        s, e, m = ende[i]; h = V(0, 0, z)
        if m is not None: k.append(Part.Arc(s + h, m + h, e + h).toShape())
        q = ende[(i + 1) % n][0]
        if (q - e).Length > 1e-6: k.append(Part.makeLine(e + h, q + h))
    return Part.Wire(k)
def bogenzug(punkte, r):
    """Offener Linienzug im Raum mit Biegeradius r in den Ecken (gebogener Draht, Mittellinie)"""
    p = [V(*q) for q in punkte]; k, vor = [], p[0]
    for i in range(1, len(p) - 1):
        u, w = (p[i - 1] - p[i]).normalize(), (p[i + 1] - p[i]).normalize(); g = math.acos(max(-1, min(1, u.dot(w)))); t = min(r / math.tan(g / 2), (p[i] - vor).Length * 0.98, (p[i + 1] - p[i]).Length * 0.49); q = t * math.tan(g / 2)
        s, e, m = p[i] + u * t, p[i] + w * t, p[i] + (u + w).normalize() * (q / math.sin(g / 2) - q); k += [Part.makeLine(vor, s), Part.Arc(s, m, e).toShape()]; vor = e
    return Part.Wire(k + [Part.makeLine(vor, p[-1])])
def rechteck(x0, y0, x1, y1, r=0, z=0): return runden2d([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r, z)
def platte(w, h): return Part.Face(w).extrude(V(0, 0, h))                        # Kontur nach +z
def quader(x0, x1, y0, y1, z0, z1): return Part.makeBox(x1 - x0, y1 - y0, z1 - z0, V(x0, y0, z0))
def rolle(d, h, p=(0, 0, 0), n=(0, 0, 1)): return Part.makeCylinder(d / 2, h, V(*p), V(*n))
def kegel(d0, d1, h, p=(0, 0, 0), n=(0, 0, 1)): return Part.makeCone(d0 / 2, d1 / 2, h, V(*p), V(*n))
def loft(w, regel=False): return Part.makeLoft(w, True, regel)
def dreh(punkte, p=(0, 0, 0), n=(0, 0, 1), glatt=None):
    """Drehteil: [(Radius, Höhe) …] um die Achse n"""
    w = zug([(r, 0, h) for r, h in punkte]); k = Part.Face(w).revolve(V(0, 0, 0), Z, 360); k = Part.Solid(k.Shells[0]) if not k.Solids else k.Solids[0]
    if k.Volume < 0: k.reverse()
    k.Placement = FreeCAD.Placement(V(*p), FreeCAD.Rotation(Z, V(*n))); return Part.Shape(k)
def seite(punkte, x0, x1, glatt=False):
    """Körper aus einem Umriss in der Seitenansicht [(y, z) …], in x ausgezogen. Einträge ('s', [(y, z) …]) sind Spline-Stücke"""
    k = []; vor = None; erst = None
    for q in punkte:
        if q[0] == 's':
            l = [V(x0, *a) for a in q[1]]; l = ([vor] if vor is not None else []) + l; erst = erst or l[0]; c = Part.BSplineCurve(); c.interpolate(l); k.append(c.toShape()); vor = l[-1]
        else:
            p = V(x0, *q); erst = erst or p
            if vor is not None and (p - vor).Length > 1e-6: k.append(Part.makeLine(vor, p))
            vor = p
    if (vor - erst).Length > 1e-6: k.append(Part.makeLine(vor, erst))
    f = Part.Face(Part.Wire(Part.__sortEdges__(k))); return f.extrude(V(x1 - x0, 0, 0))
def rund(s, r, wahl):
    """Kanten runden; wahl(kante, mitte) → bool. Was der Kern nicht runden kann, wird einzeln versucht und gemeldet"""
    k = [e for e in s.Edges if wahl(e, e.valueAt((e.FirstParameter + e.LastParameter) / 2))]
    if not k: raise ValueError('keine Kante gefunden')
    try:
        t = s.makeFillet(r, k)
        if t.isValid() and t.Volume > 0: return t
    except Exception: pass
    raise ValueError(f'Rundung r={r} an {len(k)} Kanten nicht möglich')
def runden(s, radien, kanten):
    """Größter Radius aus der Liste, den der Kern sauber rechnet; sonst jede Kante einzeln, zuletzt ohne Rundung"""
    v = s.Volume
    for r in radien:
        try:
            t = s.makeFillet(r, kanten)
            if t.isValid() and len(t.Solids) == len(s.Solids) and 0 < t.Volume < v * 1.02 and t.Volume > v * 0.8: return t
        except Exception: pass
    print(f'   Rundung {radien} an {len(kanten)} Kanten nicht möglich'); return s
def mitte(e): return e.valueAt((e.FirstParameter + e.LastParameter) / 2)
def fase(s, a, wahl):
    k = [e for e in s.Edges if wahl(e, e.valueAt((e.FirstParameter + e.LastParameter) / 2))]; t = s.makeChamfer(a, k)
    if not t.isValid(): raise ValueError('Fase ungültig')
    return t
def schieben(s, x=0, y=0, z=0): t = s.copy(); t.translate(V(x, y, z)); return t
def gedreht(s, p, n, w): t = s.copy(); t.rotate(V(*p), V(*n), w); return t
def spiegel(s, n): return s.mirror(V(0, 0, 0), V(*n))
def koerper(s):
    l = s.Solids
    if not l: raise ValueError('kein Volumenkörper')
    return l

# ---------- Ausgabe ----------
KLEINTEIL = re.compile('chraube|olzen|utter|osette')   # sitzen vielfach am Rack und sind klein im Bild: gröberes Netz, Normalen bleiben die der echten Fläche
def netz(s, tol, winkel):
    """Dreiecke mit Normalen aus den echten Flächen: Kanten bleiben scharf, Rundungen glatt. winkel = größter Knick je Schritt (rad)"""
    import MeshPart
    m = MeshPart.meshFromShape(Shape=s, LinearDeflection=tol, AngularDeflection=winkel, Relative=False, Segments=True); pk, dr = m.Topology; P, N, I = [], [], []
    if m.countSegments() != len(s.Faces): raise ValueError('Netz passt nicht zu den Flächen')
    for i, f in enumerate(s.Faces):
        fl, neu = f.Surface, {}; eb = isinstance(fl, Part.Plane)
        for k in m.getSegment(i):
            d = []
            for j in dr[k]:
                if j not in neu:
                    p = pk[j]; neu[j] = len(P); P.append((p.x, p.y, p.z))
                    try: n = f.normalAt(*fl.parameter(p))
                    except Exception: n = None
                    N.append((n.x, n.y, n.z) if n is not None and n.Length > 0.5 else None)
                d.append(neu[j])
            I.append(d)
    P = np.array(P); I = np.array(I); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); akk = np.zeros_like(P)
    for i in range(3): np.add.at(akk, I[:, i], fn)
    l = np.linalg.norm(akk, axis=1); l[l == 0] = 1; akk /= l[:, None]
    M = np.array([akk[i] if n is None else n for i, n in enumerate(N)]); flip = (M * akk).sum(1) < 0; M[flip] *= -1   # Normalen nach außen wie der Umlaufsinn
    return P, M, I[np.linalg.norm(fn, axis=1) > 1e-9]
def step_text(shape):
    """STEP-Zeilen der Körper mit eigenen Nummern ab 1; Rückgabe: (Zeilen, Nummern der MANIFOLD_SOLID_BREP)"""
    f = os.path.join(tempfile.gettempdir(), f'is1-teil-{os.getpid()}.stp'); shape.exportStep(f); t = open(f, encoding='latin-1').read(); os.remove(f); d = t[t.index('DATA;') + 5:t.index('ENDSEC;', t.index('DATA;'))].replace('\n', ' ')
    e = {int(m.group(1)): re.sub(r'\s+', ' ', m.group(2)).strip() for m in re.finditer(r"#(\d+)\s*=\s*((?:'[^']*'|[^;'])*);", d)}; wurzeln = [k for k, v in e.items() if v.startswith(('MANIFOLD_SOLID_BREP', 'BREP_WITH_VOIDS'))]; brauche, stapel = set(), list(wurzeln)
    if len(wurzeln) != len(shape.Solids): raise ValueError(f'STEP: {len(wurzeln)} statt {len(shape.Solids)} Körper')
    while stapel:
        k = stapel.pop()
        if k in brauche: continue
        brauche.add(k); stapel += [int(q) for q in re.findall(r'#(\d+)', e[k])]
    nr = {k: i + 1 for i, k in enumerate(sorted(brauche))}
    def kurz(v):
        v = re.sub(r"-?\d+\.\d*(?:E[+-]?\d+)?", lambda m: (lambda x: (s := ('%.6f' % x).rstrip('0')) if abs(x) >= 1e-4 else ('0.' if abs(x) < 1e-9 else '%.4E' % x))(float(m.group())), v); return re.sub(r'\s*([,()=])\s*', r'\1', v).replace('-0.,', '0.,').replace('-0.)', '0.)')
    neu = lambda v: re.sub(r'#(\d+)', lambda m: '#' + str(nr[int(m.group(1))]), kurz(v))
    return ['#%d=%s' % (nr[k], neu(e[k])) for k in sorted(brauche)], [nr[k] for k in wurzeln]
def aussparen(teile, aus):
    """Platz schaffen, damit kein Teil im anderen steckt: aus = {Name des Teils: [Namen der Teile, die darin sitzen]}"""
    nach = {q[0]: q[2] for q in teile}
    neu = []
    for name, stoff, k, *rest in teile:
        for innen in aus.get(name, []): k = k.cut(nach[innen])
        neu.append((name, stoff, k, *rest))
    return neu
def ausgeben(name, teile, kopf, tol=0.06, winkel=0.3, aus=None):
    """teile: [(Name, Werkstoff, Körper, {tol, winkel})], aus: siehe aussparen(). Werkstoffnamen wie in bau/anzeige.js. Netz in <name>.json, STEP-Körper in <name>-step.json (wird erst beim CAD-Download geladen)"""
    if aus: teile = aussparen(teile, aus)
    os.makedirs(BAU, exist_ok=True); os.makedirs(os.path.join(ORT, 'step'), exist_ok=True); roh, liste, ges, step = bytearray(), [], 0, []
    doc = FreeCAD.newDocument(re.sub(r'\W', '_', name)); objs = []
    for i, (n, stoff, s, *o) in enumerate(teile):
        o = o[0] if o else {}
        if not s.isValid(): raise ValueError(f'{name}/{n}: Körper ungültig')
        sol = koerper(s); s = Part.makeCompound(sol) if len(sol) > 1 else sol[0]; v = sum(q.Volume for q in sol)
        if v <= 0: raise ValueError(f'{name}/{n}: Volumen {v}')
        kl = bool(KLEINTEIL.search(n)); P, N, I = netz(s, o.get('tol', 0.1 if kl else tol), o.get('winkel', 0.42 if kl else winkel)); u = s.BoundBox; lo = P.min(0); sp = max((P.max(0) - lo).max(), 1e-6); q = np.round((P - lo) / sp * 65535).astype(np.uint16); start = len(roh)
        if len(P) > 65535: raise ValueError(f'{name}/{n}: zu viele Punkte')
        roh += q.T.tobytes(); np_ = len(roh); roh += np.round(N * 127).astype(np.int8).T.tobytes(); roh += b'\0' * (len(roh) % 2); ip = len(roh); roh += I.astype(np.uint16).T.tobytes()
        zeilen, wurzeln = step_text(s); step.append({'n': wurzeln, 't': '\n'.join(zeilen)})
        liste.append({'name': n, 'stoff': stoff, 'n': len(P), 'd': len(I), 'lo': [round(float(a), 4) for a in lo], 'sp': round(float(sp), 5), 'p': [start, np_, ip], 'huelle': [round(a, 2) for a in (u.XMin, u.YMin, u.ZMin, u.XMax, u.YMax, u.ZMax)]}); ges += len(I)
        ob = doc.addObject('Part::Feature', re.sub(r'\W', '_', n) or f'T{i}'); ob.Label = n; ob.Shape = s; objs.append(ob)
    pack = lambda b: base64.b64encode(zlib.compress(bytes(b), 9)).decode(); netzdaten, stepdaten = pack(roh), pack(json.dumps(step, separators=(',', ':')).encode('ascii')); erz = 'Erzeugt von werkzeug/cad/ (npm run cad), nicht von Hand ändern.'
    import Import; Import.export(objs, os.path.join(ORT, 'step', f'{name}.stp')); FreeCAD.closeDocument(doc.Name)
    pf = os.path.join(ORT, 'step', f'{name}.stp'); tx = open(pf, encoding='latin-1').read(); open(pf, 'w', encoding='latin-1').write(re.sub(r"(FILE_NAME\('[^']*',')[^']*", r'\g<1>2026-12-22T00:00:00', tx, count=1))   # fester Zeitstempel, sonst ändert sich die Datei bei jedem Lauf
    probe = Part.Shape(); probe.read(os.path.join(ORT, 'step', f'{name}.stp')); schlecht = [i for i, q in enumerate(probe.Solids) if not q.isValid() or q.Volume <= 0]   # Gegenprobe: Datei wieder einlesen
    if schlecht or len(probe.Solids) != sum(len(koerper(q[2])) for q in teile): raise ValueError(f'{name}: STEP-Gegenprobe, {len(schlecht)} ungültige Körper von {len(probe.Solids)}')
    for datei, inhalt in ((f'{name}.json', {'kopf': f'{kopf}. Netz für die Ansicht. {erz}', 'teile': liste, 'daten': netzdaten}), (f'{name}-step.json', {'kopf': f'{kopf}. Volumenkörper für den STEP-Download. {erz}', 'daten': stepdaten})): open(os.path.join(BAU, datei), 'w', encoding='utf-8').write(json.dumps(inhalt, ensure_ascii=False, separators=(',', ':')) + '\n')
    if '-v' in sys.argv: [print('   %-24s %6d Dreiecke  STEP %4d KB' % (q['name'], q['d'], len(st['t']) // 1024)) for q, st in zip(liste, step)]
    print(f'{name}: {len(teile)} Teile, {ges} Dreiecke, Netz {len(netzdaten) // 1024} KB, STEP {len(stepdaten) // 1024} KB'); return teile
