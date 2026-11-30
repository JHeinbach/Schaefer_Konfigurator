# Inhalt: 31 Gebäude der deutschen Luftbildstadt, Fotomaterialien und Cycles-Vorschauen.
"""Blender 4.5 LTS. Der Geometriekern läuft auch in normalem Python."""
import json
import math
import os
import random
import sys
from functools import lru_cache
from pathlib import Path

HIER = Path(__file__).resolve().parent
# Gemeinsame, Blender-unabhängige Mesh-Primitiven aus dem Nachbarpaket.
sys.dont_write_bytecode = True
sys.path.insert(0, str(HIER.parent / "stadtleben"))
from stadtleben import Asset, Mesh, block, bounds

cache = lru_cache(maxsize=None)
LIMIT = dict(altbau=20000, eckhaus=20000, neubau=25000, efh=12000,
             reihenhaus=30000, buero_glas=30000, halle=15000)
PUTZ = ["#edd9b9", "#eeeae0", "#c8c6bd", "#d8b47d", "#deb9b0", "#b6c2ad", "#bacbd1"]
ZIEGEL = ["clay_roof_tiles", "clay_roof_tiles_02", "ceramic_roof_01", "clay_roof_tiles_03"]
WEISS, DUNKEL, ZINK, GLAS = "rahmen_weiss", "anthrazit", "zink", "fensterglas"
TRIM = {WEISS: ("#e7e3d7", .45, 0), DUNKEL: ("#343c40", .39, .60),
        ZINK: ("#a5aba9", .36, 1), "sandstein": ("#d6cabb", .72, 0)}
GLAESER = {GLAS: ("ph_fensterglas", "#66777d"), "buero_glas": ("ph_buero_glas", "#6f8796"),
           "pv_glas": ("ph_solarzelle", "#192c41"), "bruestung": ("ph_bruestung", "#b2c9c4")}


def foto(kennung, farbe=None):
    return kennung if farbe is None else kennung + ":" + farbe


def putz(i):
    return foto(("beige_wall_001", "painted_plaster_wall", "beige_wall_002")[i % 3],
                PUTZ[i % len(PUTZ)])


def dachziegel(i):
    return foto(ZIEGEL[i % 4], "#45464a" if i % 4 == 2 else None)


def flaeche(mesh, punkte, mat):
    start = len(mesh.vertices)
    mesh.vertices.extend(punkte)
    mesh.face(range(start, start + len(punkte)), mat)


def kontur(mesh, polygon, unten, oben, mat):
    mesh.sweep([[(x, y, z) for x, y in polygon] for z in (unten, oben)], mat)


def rechteck(x, y, b, t):
    return [(x-b/2, y-t/2), (x+b/2, y-t/2), (x+b/2, y+t/2), (x-b/2, y+t/2)]


def kanten(polygon):
    return zip(polygon, polygon[1:] + polygon[:1])


class Haus(Asset):
    def __init__(self, art, nr, anbaubar=False):
        super().__init__(f"{art}_{nr}")
        self.art, self.nr, self.anbaubar = art, nr, anbaubar
        self.rng = random.Random(501126 + 97 * list(LIMIT).index(art) + nr)


class Wand:
    """Lokales x längs der Fassade, +y ins Gebäude, z ab Gelände."""
    def __init__(self, haus, a, b):
        self.haus = haus
        self.mitte = ((a[0]+b[0])/2, (a[1]+b[1])/2)
        self.laenge = math.dist(a, b)
        self.c = (b[0]-a[0])/self.laenge
        self.s = (b[1]-a[1])/self.laenge
        self.winkel = math.atan2(self.s, self.c)

    def punkt(self, x, y, z):
        return (self.mitte[0]+self.c*x-self.s*y, self.mitte[1]+self.s*x+self.c*y, z)

    def teil(self, name, mesh, x=0, y=0, z=0):
        self.haus.put(name, mesh, self.punkt(x, y, z), self.winkel)

    def kasten(self, name, pos, mass, mat, fase=0):
        self.teil(name, block(mass, mat, fase), *pos)


@cache
def fenster(b, h, stil, material):
    """Offene Mauerlaibung; Glas, Beschläge und Falze sitzen tatsächlich dahinter."""
    m = Mesh()
    x, tief = b/2, .20
    rand = [(-x, 0), (x, 0), (x, h), (-x, h)]
    for (u, z), (v, zz) in kanten(rand):
        flaeche(m, [(u, 0, z), (v, 0, zz), (v, tief+.025, zz), (u, tief+.025, z)], material)
    alt = stil == "alt"
    tuer = stil == "tuer"
    profil = WEISS if stil in ("alt", "wohnen") else DUNKEL
    glas = "buero_glas" if stil == "buero" else GLAS
    flaeche(m, [(-x, tief+.02, 0), (x, tief+.02, 0),
                (x, tief+.02, h), (-x, tief+.02, h)], glas)
    for u in (-x+.034, x-.034):
        m.box((u, tief-.025, h/2), (.068, .075, h), profil)
    for z in (.038, h-.038):
        m.box((0, tief-.025, z), (b-.136, .075, .076), profil)
    if b > 1.05:
        m.box((0, tief-.04, h/2), (.058, .066, h-.152), profil)
    if alt or tuer or stil == "laden":
        m.box((0, tief-.065, h*.73), (b-.136, .052, .057), profil)
    if tuer:
        m.box((0, tief-.037, h*.16), (b-.16, .06, h*.24), DUNKEL)
        m.rod((x-.15, .075, .94), (x-.15, .075, 1.23), .021, ZINK)
    else:
        vorn = .002 if stil == "buendig" else -.10
        m.gable(0, b+.13, [(vorn, -.075), (.22, -.075), (.22, .014), (vorn, -.009)], "sandstein")
    return m


@cache
def fensterkrone(b, giebel):
    m = Mesh()
    m.gable(0, b+.33, [(-.16, 0), (.01, 0), (.01, .14), (-.22, .14)], "sandstein")
    if giebel:
        # Dreieckiger Verdachungsgiebel mit schattender Unterkante.
        p = [(-b/2-.15, .14), (b/2+.15, .14), (0, .46)]
        m.sweep([[(x, y, z) for x, z in p] for y in (.01, -.14)], "sandstein")
    for x in (-b*.43, b*.43):
        m.box((x, -.065, -.095), (.14, .14, .19), "sandstein")
    return m


@cache
def balkon(b, verglast):
    m = Mesh()
    t = 1.18
    m.box((0, -t/2, -.09), (b, t, .18), "concrete_panels", .026)
    for x in (-b/2+.06, b/2-.06):
        m.box((x, -t/2, 1.01), (.055, t, .055), ZINK)
        m.box((x, -t+.06, .50), (.055, .055, 1), DUNKEL)
        if verglast:
            m.box((x, -t/2, .53), (.028, t-.10, .86), "bruestung")
        else:
            for j in (1, 2, 3):
                m.box((x, -t*j/4, .48), (.032, .032, .96), DUNKEL)
    m.box((0, -t+.04, 1.01), (b, .065, .06), ZINK)
    if verglast:
        for x in (-b/4, b/4):
            m.box((x, -t+.055, .53), (b/2-.09, .028, .87), "bruestung")
    else:
        for j in range(1, 10):
            m.box((b*(j/10-.5), -t+.055, .48), (.030, .035, .96), DUNKEL)
    return m


@cache
def markise(b, ton):
    m = Mesh()
    for i in range(9):
        farbe = "#ede6cd" if i % 2 else ton
        stoff = foto("painted_plaster_wall", farbe)
        x = b*((i+.5)/9-.5)
        m.gable(x, b/9, [(-.94, -.34), (0, 0), (0, .045), (-.94, -.295)], stoff)
        m.box((x, -.925, -.39), (b/9, .029, .12), stoff)
    for x in (-b*.40, b*.40):
        m.rod((x, -.015, -.64), (x, -.88, -.31), .024, ZINK)
    return m


def eingang(wand, x, b, basis, hoehe):
    for tiefe,hoehe in ((.79,.07),(.46,.14)):
        wand.kasten("eingangsstufe", (x, .045-tiefe/2, basis+hoehe/2),
                    (b+.34,tiefe,hoehe), "concrete_pavement")
    wand.kasten("vordach", (x, -.37, basis+hoehe+.08), (b+.48, .85, .095), ZINK, .018)
    for u in (-b*.38, b*.38):
        m = Mesh()
        m.rod((u, -.67, hoehe+.12), (u, -.025, hoehe+.52), .016, ZINK)
        wand.teil("vordach_zugstab", m, x, 0, basis)


def gurt(wand, z, gross=False):
    m = Mesh()
    profil = [(-.12, -.06), (.018, -.06), (.018, .14), (-.19, .14), (-.19, .085), (-.12, .04)]
    if not gross:
        profil = [(y*.66, h*.68) for y, h in profil]
    m.gable(0, wand.laenge, profil, "sandstein")
    wand.teil("traufgesims" if gross else "gurtgesims", m, z=z)


def entwaesserung(wand, z, x=None, ausladung=.20):
    m = Mesh()
    # Offenes, halbrundes Zinkprofil mit Innen- und Außenfläche.
    profil = []
    for radius, indices in ((.095, range(7)), (.082, reversed(range(7)))):
        for i in indices:
            a = math.pi * i / 6
            profil.append((-ausladung+radius*math.cos(a), -radius*math.sin(a)))
    m.gable(0, wand.laenge-.05, profil, ZINK)
    wand.teil("dachrinne", m, z=z)
    u = x if x is not None else -wand.laenge/2+.24
    m = Mesh()
    for a, b in [((u, -ausladung, z-.05), (u, -ausladung, z-.22)),
                 ((u, -ausladung, z-.22), (u, -.09, z-.42)),
                 ((u, -.09, z-.42), (u, -.09, .10))]:
        m.rod(a, b, .052, ZINK)
    wand.teil("fallrohr", m)


def fassade(wand, ebenen, achsen, mat, stil="wohnen", *, tuer=False, laden=False,
            balkone=False, schmuck=False, start=0, versatz=0, bay_achse=None):
    """Mauerstreifen um jede Öffnung. Keine geschlossene Box hinter den Scheiben."""
    m = Mesh()
    feld = wand.laenge / achsen
    def mauer(u, v, unten, oben, farbe):
        if v-u > .00001 and oben-unten > .00001:
            flaeche(m, [(u, 0, unten), (v, 0, unten), (v, 0, oben), (u, 0, oben)], farbe)

    z = start
    for stock, h in enumerate(ebenen):
        farbe = foto("beige_wall_002", "#c6bfad") if schmuck and stock == 0 else mat
        for i in range(achsen):
            u = -wand.laenge/2+i*feld
            x = u+feld/2
            ist_tuer = stock == 0 and tuer and i == achsen//2
            ist_laden = stock == 0 and laden and not ist_tuer
            ist_balkon = balkone and stock > 0 and (i+versatz) % 3 == 0
            typ = "tuer" if ist_tuer else "laden" if ist_laden else stil
            breit = feld*(.82 if ist_laden else .72 if stil == "modern" else .52)
            breit = min(breit, 1.62 if stil == "alt" else 3.45)
            if ist_tuer:
                breit = min(feld-.40, 1.48)
            if ist_laden:
                breit = feld*.83
            basis = .14 if ist_tuer or ist_balkon else .39 if ist_laden else .79
            hoch = h-basis-(.46 if ist_laden or stil == "modern" else .51)
            if ist_tuer:
                hoch = min(2.65, h-basis-.42)
            links, rechts = x-breit/2, x+breit/2
            mauer(u, links, z, z+h, farbe)
            mauer(rechts, u+feld, z, z+h, farbe)
            mauer(links, rechts, z, z+basis, farbe)
            mauer(links, rechts, z+basis+hoch, z+h, farbe)
            if schmuck and stock == 0:
                # Bossenputz auf den Pfeilern, mit sichtbaren Fugen in den Schattenkanten.
                for rand0,rand1 in ((u,links),(rechts,u+feld)):
                    for j in range(6):
                        hoehe = h/6
                        m.box(((rand0+rand1)/2,-.022,z+(j+.5)*hoehe),
                              (rand1-rand0-.035,.048,hoehe-.035),farbe)
            if schmuck and stock==1 and i != bay_achse:
                for v in (links-.059,rechts+.059):
                    m.box((v,-.038,z+basis+hoch/2),(.115,.082,hoch+.12),"sandstein")
            name = {"tuer":"haustuer", "laden":"schaufenster"}.get(typ, "fenster")
            wand.teil(name, fenster(round(breit, 6), round(hoch, 6), typ, farbe), x, 0, z+basis)
            if ist_tuer:
                eingang(wand, x, breit, z, basis+hoch)
            elif ist_laden:
                ton = ("#96594b", "#607668", "#576b80")[wand.haus.nr % 3]
                wand.teil("markise", markise(breit+.18, ton), x, 0, z+basis+hoch+.06)
            elif ist_balkon and i != bay_achse:
                wand.teil("balkon", balkon(min(feld-.25, breit+.8), stil == "modern"),
                          x, 0, z+basis-.04)
            elif schmuck and stock and i != bay_achse:
                wand.teil("fensterverdachung", fensterkrone(breit, stock == 1 and i % 2 == 0),
                          x, 0, z+basis+hoch+.035)
        z += h
        if schmuck:
            gurt(wand, z-.09, stock == len(ebenen)-1)
    wand.teil("lochfassade", m)


def blind(wand, z, material, unten=0, name="brandwand"):
    m = Mesh()
    b = wand.laenge/2
    flaeche(m, [(-b, 0, unten), (b, 0, unten), (b, 0, z), (-b, 0, z)], material)
    wand.teil(name, m)


def schornstein(haus, x, y, z, nr):
    m = Mesh()
    mat = "red_brick_03" if nr % 2 else "brick_wall_003"
    m.box((0, 0, .24), (.80, .59, 1.70), mat)
    m.box((0, 0, 1.10), (.92, .69, .14), "concrete_panels", .02)
    for u in (-.19, .19):
        m.lathe((u, 0), [(.12, 1.15), (.105, 1.43), (.14, 1.45), (.14, 1.52)], DUNKEL, 10)
    haus.put("schornstein", m, (x, y, z))


@cache
def solartafel(b, t, steigung):
    """Glas, umlaufender Metallrahmen und schmale Zellverbinder in der Dachebene."""
    m = Mesh()
    def feld(x0, y0, x1, y1, z, mat):
        flaeche(m, [(x, y, z+steigung*y) for x, y in
                    [(x0,y0), (x1,y0), (x1,y1), (x0,y1)]], mat)
    feld(-b/2, -t/2, b/2, t/2, 0, ZINK)
    feld(-b/2+.025, -t/2+.025, b/2-.025, t/2-.025, .008, "pv_glas")
    for i in range(1, 4):
        x = b*(i/4-.5)
        feld(x-.004, -t/2+.025, x+.004, t/2-.025, .012, ZINK)
    for i in range(1, 7):
        y = t*(i/7-.5)
        feld(-b/2+.025, y-.004, b/2-.025, y+.004, .012, ZINK)
    return m


def solarreihe(haus, x, y, z, anzahl, neigung=0):
    for i in range(anzahl):
        haus.put("pv_modul", solartafel(1.06, 1.62, neigung),
                 (x+1.10*(i-(anzahl-1)/2), y, z))


def gaube(haus, x, y, z, steigung, mat, deckung):
    # Wangen laufen im Hauptdach aus. Das Fenster sitzt vor der Schnittlinie.
    b, t, h = 1.60, min(2.50, 1.30/steigung), 1.28
    vorn = y
    seite = Mesh()
    for s in (-1, 1):
        punkte = [(s*b/2, 0, -.12), (s*b/2, t, -.12),
                  (s*b/2, t, h+.25), (s*b/2, 0, h)]
        flaeche(seite, punkte if s > 0 else punkte[::-1], mat)
    flaeche(seite,[(b/2,t,-.12),(-b/2,t,-.12),(-b/2,t,h+.25),(b/2,t,h+.25)],mat)
    dach = Mesh()
    dach.gable(0, b+.18, [(-.10, h), (t+.10, h+.26), (t+.10, h+.34), (-.10, h+.08)], deckung)
    haus.put("gaubenwangen", seite, (x, vorn, z))
    haus.put("gaubendach", dach, (x, vorn, z))
    front = Wand(haus, (x-b/2, vorn), (x+b/2, vorn))
    m = Mesh()
    for u, v, lo, hi in [(-.8, -.60, -.14, h), (.60, .8, -.14, h),
                         (-.60, .60, -.14, .13), (-.60, .60, 1.11, h)]:
        flaeche(m, [(u,0,lo),(v,0,lo),(v,0,hi),(u,0,hi)], mat)
    front.teil("gaubenstirn", m, z=z)
    front.teil("gaubenfenster", fenster(1.20, .98, "wohnen", mat), z=z+.13)


def steildach(haus, x, y, b, t, z, typ, mat, deckung, *, angebaut=False,
              hoch=None, gauben=False, pv=False, kamin=True):
    """Traufständige Profile, optional um 90° gedreht. Brandgrenzen bleiben bündig."""
    gedreht = typ == "giebel_vorn"
    entlang, quer = (t, b) if gedreht else (b, t)
    seitlich = .0 if angebaut and not gedreht else .24
    vorstand = 0 if angebaut and gedreht else .28
    l, q = entlang/2+seitlich, quer/2+vorstand
    h = hoch or quer*(.34 if typ != "pult" else .16)
    if typ == "mansarde":
        profil = [(-q,0),(-q*.72,h*.70),(0,h),(q*.72,h*.70),(q,0)]
    elif typ == "pult":
        profil = [(-q,0), (q,h)]
    else:
        profil = [(-q,0), (0,h), (q,0)]

    def hoehe(v):
        for (u0,h0),(u1,h1) in zip(profil, profil[1:]):
            if v <= u1:
                return h0+(h1-h0)*(v-u0)/(u1-u0)
        return profil[-1][1]

    def ort(u, v):
        return (x-v, y+u) if gedreht else (x+u, y+v)

    gaube_vorn = -q*(.80 if typ == "mansarde" else .65)
    steig = (hoehe(gaube_vorn+.01)-hoehe(gaube_vorn))/.01
    gauben_x = ((-.27*l,.52*l) if l>5.1 else (0,)) if gauben and not gedreht else ()
    gaube_hinten = gaube_vorn+min(2.50,1.30/steig)
    m = Mesh()
    # Ziegelflächen, Stirnbretter und verputzte Giebeldreiecke sind getrennt.
    if typ == "walm":
        einzug = min(l*.64, q*.78)
        ring = [(u,v,0) for u,v in rechteck(0,0,2*l,2*q)]
        links, rechts = (-l+einzug,0,h), (l-einzug,0,h)
        for face in ([ring[0],ring[1],rechts,links], [ring[1],ring[2],rechts],
                     [ring[2],ring[3],links,rechts], [ring[3],ring[0],links]):
            flaeche(m, face, deckung)
        for a, bpunkt in zip(ring, (links,rechts,rechts,links)):
            m.rod(a, bpunkt, .085, deckung)
        first = (links, rechts)
    else:
        for (v0,h0),(v1,h1) in zip(profil, profil[1:]):
            # Dachöffnungen folgen den Wangen auch über dem Mansardknick.
            grenzen = sorted({v0,v1,*[yy for yy in (gaube_vorn,gaube_hinten) if gauben_x and v0<yy<v1]})
            for lo,hi in zip(grenzen,grenzen[1:]):
                streifen = [-l]
                if gaube_vorn <= (lo+hi)/2 <= gaube_hinten:
                    for u in gauben_x:
                        streifen.extend((u-.80,u+.80))
                streifen.append(l)
                for links,rechts in zip(streifen[::2],streifen[1::2]):
                    flaeche(m,[(links,lo,hoehe(lo)),(rechts,lo,hoehe(lo)),
                               (rechts,hi,hoehe(hi)),(links,hi,hoehe(hi))],deckung)
            for s in (-1, 1):
                flaeche(m, [(s*l,v0,h0),(s*l,v1,h1),(s*l,v1,h1-.095),(s*l,v0,h0-.095)], DUNKEL)
        # Giebel an der tragenden Außenwand, unter dem Dachüberstand.
        halbe = quer/2
        schnitt = [(-halbe, hoehe(-halbe))] + [(v,h0) for v,h0 in profil if -halbe<v<halbe] + [(halbe, hoehe(halbe))]
        for s in (-1, 1):
            rand = [(-halbe,-.015),(halbe,-.015)] + schnitt[::-1]
            pts = [(s*entlang/2,v,hh-.007) for v,hh in rand]
            if gedreht and s == -1:
                # Zwei Giebelschrägen über einer echten Dachgeschossöffnung.
                fw, fu, fh = 1.38, .56, 1.37
                for lo,hi,unten,oben in ((-halbe,-fw/2,-.022,None),(fw/2,halbe,-.022,None),
                                          (-fw/2,fw/2,-.022,fu),(-fw/2,fw/2,fu+fh,None)):
                    top = [(v,hoehe(v)-.007) for v in (lo,hi)] if oben is None else [(lo,oben),(hi,oben)]
                    if oben is None and lo < 0 < hi:
                        top.insert(1,(0,hoehe(0)-.007))
                    ring = [(lo,unten),(hi,unten)] + top[::-1]
                    flaeche(m,[(s*entlang/2,v,hh) for v,hh in reversed(ring)],mat)
                giebelwand = Wand(haus,(x-b/2,y-t/2),(x+b/2,y-t/2))
                giebelwand.teil("giebelfenster",fenster(fw,fh,"alt",mat),z=z+fu)
            else:
                flaeche(m, pts if s > 0 else pts[::-1], mat)
        first = ((-l,0,h),(l,0,h)) if typ != "pult" else None
    if first:
        m.rod(*first, .09, deckung)
    for v in (-q, q):
        hh = hoehe(v)
        flaeche(m, [(-l,v,hh-.10),(l,v,hh-.10),(l,v,hh),(-l,v,hh)], ZINK)
    flaeche(m,[(xx,yy,-.012) for xx,yy in reversed(rechteck(0,0,2*l,2*q))],DUNKEL)
    # Untersicht schließt den Spalt unter der Dachhaut und hinter der Traufe.
    for v in (-quer/2, quer/2):
        hh = hoehe(v)
        if hh > .001 and typ != "walm":
            flaeche(m, [(-entlang/2,v,-.01),(entlang/2,v,-.01),
                        (entlang/2,v,hh),( -entlang/2,v,hh)], mat)
    haus.put("dach_" + typ, m, (x,y,z), math.pi/2 if gedreht else 0)
    for s in (-1, 1):
        if typ == "pult" and s == 1:
            continue
        if gedreht and angebaut:
            # Die innenliegende Kastenrinne entwässert am Straßengiebel.
            continue
        a,bp = ort(-s*entlang/2, s*quer/2), ort(s*entlang/2, s*quer/2)
        entwaesserung(Wand(haus, bp, a), z+hoehe(s*q)-.04, ausladung=vorstand+.035)
    if gedreht and angebaut:
        front = Wand(haus, (x-b/2,y-t/2), (x+b/2,y-t/2))
        for u in (-b/2+.11,b/2-.11):
            rinne = Mesh()
            rinne.gable(0,t+.10,[(-.085,.15),(-.085,.06),(.085,.06),(.085,.15),
                                 (.071,.15),(.071,.074),(-.071,.074),(-.071,.15)],ZINK)
            haus.put("dachrinne",rinne,(x+u,y,z),math.pi/2)
            m = Mesh()
            m.box((0,-.10,z-.04),(.18,.17,.21),ZINK)
            m.rod((0,-.11,.12),(0,-.11,z-.09),.052,ZINK)
            front.teil("fallrohr",m,u)
    for u in gauben_x:
        gaube(haus, x+u, y+gaube_vorn, z+hoehe(gaube_vorn), steig, mat, deckung)
    if pv and not gedreht:
        solarreihe(haus, x, y-q*.44, z+hoehe(-q*.44)+.075, min(5,int(l)), steig)
    if typ in ("mansarde","sattel") and haus.art=="altbau" and haus.nr%2==0:
        # Rückwärtige Dachflächenfenster mit Blechrahmen auf der flacheren Dachfläche.
        v0 = q*.46
        steigung = (hoehe(v0+.01)-hoehe(v0))/.01
        for u in (-.35*l,.40*l):
            m = Mesh()
            for w,t0,abstand,belag in ((.97,1.38,.035,ZINK),(.81,1.22,.055,GLAS)):
                flaeche(m,[(xx,yy,steigung*yy+abstand) for xx,yy in rechteck(0,0,w,t0)],belag)
            haus.put("dachflaechenfenster",m,(x+u,y+v0,z+hoehe(v0)))
    if kamin:
        u = -.48*l
        v = q*.20
        xx, yy = ort(u,v)
        schornstein(haus, xx, yy, z+hoehe(v), haus.nr)


def lueftung(haus, x, y, z, gross=False):
    b, t, h = (2.32,1.38,1.12) if gross else (1.28,.83,.68)
    m = Mesh()
    for u in (-b*.34,b*.34):
        m.box((u,0,.08), (.18,t+.09,.16), DUNKEL)
    m.box((0,0,h/2+.15), (b,t,h), foto("box_profile_metal_sheet","#abb2b2"), .026)
    for i in range(5):
        m.box((0,-t/2-.012,.25+i*h*.14),(b*.71,.043,.035), DUNKEL)
    m.lathe((0,0),[(.27,h+.15),(.30,h+.22),(.26,h+.255)],DUNKEL,14)
    for i in range(-2,3):
        m.box((0,i*.08,h+.26),(.38,.018,.015),ZINK)
    haus.put("dachlueftung", m, (x,y,z))


def flachdach(haus, umriss, z, attika=.36):
    m = Mesh()
    kontur(m, umriss, z-.12, z, "gravel_ground_01")
    haus.put("kiesdach", m)
    for a,b in kanten(umriss):
        wand = Wand(haus,a,b)
        wand.kasten("attika", (0,.10,z+attika/2), (wand.laenge,.20,attika), "concrete_panels")
        wand.kasten("attikablech", (0,.105,z+attika+.018), (wand.laenge,.21,.036), ZINK)


def erker(wand, x, b, basis, ebenen, mat):
    """Dreiseitiger, durchfensterter Erker auf auskragender Konsole."""
    a = b/2
    lokal = [(-a,0),(-a+.40,-.90),(a-.40,-.90),(a,0)]
    poly = [wand.punkt(x+u,v,0)[:2] for u,v in lokal]
    m = Mesh()
    kontur(m,poly,basis-.22,basis,"sandstein")
    wand.haus.put("erkersockel",m)
    for u,v in zip(poly,poly[1:]):
        feld = Wand(wand.haus,u,v)
        fassade(feld,ebenen,1,mat,"alt",start=basis)
        gurt(feld,basis+sum(ebenen)-.10)
    m = Mesh()
    kontur(m,poly,basis+sum(ebenen)-.01,basis+sum(ebenen)+.13,ZINK)
    wand.haus.put("erkerdach",m)


def altbau(n):
    b = [9,10,11,12,13,14,15,16,8,18][n-1]
    t = 12.0 if n in (2,5,8) else (12.0,12.25,12.45)[n%3]
    haus = Haus("altbau", n, True)
    ebenen = [3.78 if n in (1,4,7,10) else 3.42]+[round(haus.rng.uniform(2.96,3.23),2)]*(3+n%2)
    mat = putz(n-1)
    achsen = max(3, round(b/2.90))
    p = rechteck(0,0,b,t)
    vorn, rechts, hinten, links = [Wand(haus,a,c) for a,c in kanten(p)]
    fassade(vorn,ebenen,achsen,mat,"alt",tuer=True,laden=n in (1,4,7,10),
            schmuck=True,bay_achse=1 if n==10 else None)
    if n == 10:
        erker(vorn, -b/2+1.5*b/achsen, b/achsen-.25, ebenen[0], ebenen[1:], mat)
    fassade(hinten,ebenen,achsen,mat,"wohnen",balkone=n in (2,5,8))
    for wand in (links,rechts):
        blind(wand,sum(ebenen),"grey_plaster")
    typ = "giebel_vorn" if n == 9 else "mansarde" if n in (1,3,6,8,10) else "sattel"
    steildach(haus,0,0,b,t,sum(ebenen),typ,mat,dachziegel(n-1),
              angebaut=True,gauben=n not in (2,9),hoch=3.65+n%3*.49)
    return haus.center()


def eckhaus(n):
    haus = Haus("eckhaus", n, True)
    a, k, g, end = -8.0, 1.50, -5.85, 9.0
    p = [(g,a),(end,a),(end,k),(k,k),(k,end),(a,end),(a,g)]
    plinthe = [(g-.40,-9),(9,-9),(9,k),(k,k),(k,9),(-9,9),(-9,g-.40)]
    m = Mesh()
    kontur(m,plinthe,0,.095,"concrete_pavement")
    haus.put("ecksockel",m)
    modern = n == 3
    mat = foto("concrete_tile_facade","#d9d8cb") if modern else putz(n+1)
    ebenen = [3.77]+[3.10]*(4 if n == 2 else 3)
    z = .095+sum(ebenen)
    for i,(start,ende) in enumerate(kanten(p)):
        wand = Wand(haus,start,ende)
        if i in (1,4):
            blind(wand,z,"grey_plaster",.095)
            continue
        strasse = i in (0,5,6)
        fassade(wand,ebenen,max(1,round(wand.laenge/3.15)),mat,
                "modern" if modern else "alt" if strasse else "wohnen",
                tuer=i==6, laden=i in (0,5) and n==2, schmuck=strasse and not modern,
                start=.095)
    if modern:
        flachdach(haus,p,z)
        # Rücksprung entlang beider Straßen und an der abgeschrägten Ecke.
        u, v = -6.30, -.70
        oben = [(-4.5,u),(7.4,u),(7.4,v),(v,v),(v,7.4),(u,7.4),(u,-4.5)]
        for start,ende in kanten(oben):
            wand = Wand(haus,start,ende)
            fassade(wand,[2.92],max(1,round(wand.laenge/2.5)),putz(1),"modern",start=z+.015)
        flachdach(haus,oben,z+2.935,.28)
        lueftung(haus,3.5,-3.6,z+2.935)
        for i in (0,5,6):
            wand = Wand(haus,p[i],p[(i+1)%len(p)])
            wand.kasten("terrassenglas",(0,.14,z+.66),(wand.laenge-.12,.03,.73),"bruestung")
            wand.kasten("handlauf",(0,.14,z+1.04),(wand.laenge-.12,.055,.045),ZINK)
    else:
        # Ein durchgehendes, gekehltes Walmdach verbindet beide Flügel.
        mitte, h = (a+k)/2, 4.08
        cr, rx, ry = (mitte,mitte,z+h), (9,mitte,z+h), (mitte,9,z+h)
        traufe = [(x,y,z) for x,y in p]
        m = Mesh()
        gauben_x = (-2.3,4.2)
        neigung = h/(mitte-a)
        vorn = a+1.35
        hinten = vorn+min(2.50,1.30/neigung)
        def links(yy):
            return g+(mitte-g)*(yy-a)/(mitte-a)
        for lo,hi in ((a,vorn),(vorn,hinten),(hinten,mitte)):
            unten,oben = [links(lo)],[links(hi)]
            if lo == vorn:
                for xx in gauben_x:
                    unten.extend((xx-.80,xx+.80))
                    oben.extend((xx-.80,xx+.80))
            unten.append(9)
            oben.append(9)
            for j in range(0,len(unten),2):
                flaeche(m,[(unten[j],lo,z+(lo-a)*neigung),(unten[j+1],lo,z+(lo-a)*neigung),
                           (oben[j+1],hi,z+(hi-a)*neigung),(oben[j],hi,z+(hi-a)*neigung)],dachziegel(n))
        innen = [(rx,cr),(rx,), (cr,rx),(ry,cr),(ry,),(cr,ry),(cr,)]
        for i,ridge in enumerate(innen):
            if i==0:
                continue
            punkte = [traufe[i],traufe[(i+1)%len(p)],*ridge]
            flaeche(m,punkte,"grey_plaster" if i in (1,4) else dachziegel(n))
        m.rod(cr,rx,.08,dachziegel(n))
        m.rod(cr,ry,.08,dachziegel(n))
        haus.put("dach_eckwalm",m)
        for i in (0,2,3,5,6):
            entwaesserung(Wand(haus,*list(kanten(p))[i]),z-.04,ausladung=.12)
        for xx in gauben_x:
            gaube(haus,xx,vorn,z+1.35*neigung,neigung,mat,dachziegel(n))
        schornstein(haus,mitte+.36,3.45,z+h-.33,n)
    return haus


def neubau(n):
    haus = Haus("neubau",n,n <= 2)
    b,t = [(18,12),(24,13),(22,14),(28,15)][n-1]
    mat = [putz(1),"brick_wall_001",putz(5),foto("concrete_tile_facade","#ece4d8")][n-1]
    ebenen = [3.25]+[3.01+(n%2)*.08]*(3+(n-1)%3)
    p = rechteck(0,0,b,t)
    for i,(a,bp) in enumerate(kanten(p)):
        wand = Wand(haus,a,bp)
        if haus.anbaubar and i in (1,3):
            blind(wand,sum(ebenen),"concrete_panels")
        else:
            fassade(wand,ebenen,round(wand.laenge/3.60),mat,"modern",
                    tuer=i==0,balkone=i in (0,2),versatz=n)
        if i in (0,2):
            for j in range(1,len(ebenen)):
                wand.kasten("deckenband",(0,-.026,sum(ebenen[:j])-.13),
                            (wand.laenge,.067,.18),"concrete_panels")
    z = sum(ebenen)
    flachdach(haus,p,z,.46)
    haus.block("aufzugsueberfahrt",(b*.23,t*.18,z+.90),(3.5,3.15,1.80),mat)
    haus.block("technikabdeckung",(b*.23,t*.18,z+1.85),(3.65,3.30,.11),ZINK)
    lueftung(haus,-b*.29,t*.22,z,True)
    if n != 2:
        for yy in (-t*.28,0):
            solarreihe(haus,-.8,yy,z+.23,5,.16)
    return haus.center()


def zaun(wand,z=.065):
    m = Mesh()
    b = wand.laenge
    for h in (.28,.72):
        m.box((0,0,z+h),(b,.042,.04),ZINK)
    n = max(1,math.ceil(b/1.55))
    for i in range(n+1):
        u = (b-.08)*(i/n-.50)
        m.box((u,0,z+.45),(.065,.065,.90),DUNKEL)
    for i in range(math.ceil(b/.21)):
        m.box((-b/2+.10+i*.21,0,z+.42),(.024,.030,.79),DUNKEL)
    wand.teil("gartenzaun",m)


def hecke(wand,rng):
    m = Mesh()
    b = wand.laenge
    n = max(2,round(b/.85))
    # Unregelmäßige Schnittkante mit geneigten Schultern und wechselnder Silhouette.
    ringe = []
    for i in range(n+1):
        u = b*(i/n-.5)
        h, breite = rng.uniform(.95,1.24),rng.uniform(.27,.35)
        ringe.append([(u,v,z) for v,z in [(-breite,.07),(breite,.07),
                       (breite*1.04,h*.73),(breite*.65,h),(-breite*.61,h+.025),(-breite,h*.80)]])
    m.sweep(ringe,foto("leafy_grass","#547249"))
    wand.teil("schnitthecke",m)


def garten(haus,x,b,t,haus_x,haustiefe,tuer_x,auto_x=None):
    # Geländeoberkante 6 cm. Der Weg schließt an der untersten Eingangsstufe an.
    haus.block("rasenparzelle",(x,0,.03),(b,t,.06),foto("leafy_grass","#829061"),0)
    vorne = -haustiefe/2
    haus.block("gartenweg",(tuer_x,(-t/2+vorne)/2,.075),(1.24,t/2+vorne,.03),"brick_pavement_02",0)
    haus.block("terrasse",(haus_x,haustiefe/2+1.38,.102),(min(6.2,b*.76),2.76,.085),
               "concrete_pavement",.01)
    # Staudenbeet und Sitzplatz staffeln auch kleine Parzellen in der Schrägansicht.
    beet = Mesh()
    laenge = min(b*.50,4.2)
    beet.box((0,0,.09),(laenge,.86,.16),"brick_wall_003",.025)
    for j in range(7):
        u = laenge*(j/7-.43)
        r = haus.rng.uniform(.25,.39)
        beet.bush(u,haus.rng.uniform(-.13,.13),.16,r,haus.rng.uniform(.35,.67),
                  foto("leafy_grass","#547249"),7)
    haus.put("staudenbeet",beet,(x,t/2-1.27,.06))
    tisch = Mesh()
    tisch.lathe((0,0),[(.32,.02),(.32,.08),(.055,.12),(.055,.68),(.47,.70),(.47,.75)],ZINK,12)
    for u in (-.78,.78):
        tisch.box((u,0,.39),(.38,.43,.055),DUNKEL)
        tisch.box((u+math.copysign(.16,u),0,.62),(.055,.41,.44),DUNKEL)
        for dx in (-.14,.14):
            for dy in (-.15,.15):
                tisch.box((u+dx,dy,.20),(.035,.035,.4),ZINK)
    haus.put("terrassengruppe",tisch,(haus_x-.75,haustiefe/2+1.80,.145))
    rand = t/2-.43
    hecke(Wand(haus,(x-b/2+.43,rand),(x+b/2-.43,rand)),haus.rng)
    if auto_x is not None:
        hecke(Wand(haus,(x-b/2+.43,-rand),(x-b/2+.43,rand)),haus.rng)
        zaun(Wand(haus,(x+b/2-.14,rand),(x+b/2-.14,-rand)))
        haus.block("einfahrt",(auto_x,(-t/2-2.4)/2,.081),(3.32,t/2-2.4,.042),
                   "gravel_ground_01" if haus.nr%2 else "concrete_pavement",0)
    for u,v in ((x-b/2+.16,tuer_x-.78),(tuer_x+.78,auto_x-1.80 if auto_x is not None else x+b/2-.16)):
        if v-u>.22:
            zaun(Wand(haus,(u,-rand),(v,-rand)))


def garage(haus,x,carport):
    b,t,z = 3.32,5.60,2.64
    if carport:
        for u in (-b/2+.12,b/2-.12):
            for v in (-t/2+.14,0,t/2-.14):
                haus.block("carportstuetze",(x+u,v+.4,1.35),(.12,.12,2.58),ZINK,0)
    else:
        mat = putz(1)
        for u in (-b/2+.08,b/2-.08):
            haus.block("garagenwange",(x+u,.4,1.35),(.16,t,2.58),mat,0)
        haus.block("garagenrueckwand",(x,.4+t/2-.08,1.35),(b-.32,.16,2.58),mat,0)
        haus.block("garagentor",(x,.4-t/2+.12,1.34),(b-.32,.15,2.56),
                   foto("box_profile_metal_sheet","#768083"),0)
    haus.block("garagenboden",(x,.4,.081),(b,t,.042),"concrete_pavement",0)
    haus.block("garagendach",(x,.4,z+.09),(b+.18,t+.16,.18),"bitumen",.02)


def efh(n):
    haus = Haus("efh",n)
    b,t = [(8,9),(9.4,10),(10,9.6),(11.5,10.8),(8.8,9.8),(10.4,10),(9.7,10.4),(12,11)][n-1]
    x, auto = -1.82,6.47
    typ = ("sattel","walm","pult","flach","sattel","walm","pult","flach")[n-1]
    ebenen = [2.92] * (1 if n in (2,4,8) else 2)
    mat = ["brick_wall_003",putz(1),putz(2),putz(0),putz(6),putz(4),"red_brick_03",putz(5)][n-1]
    p = rechteck(x,0,b,t)
    garten(haus,0,18,26,x,t,x,auto)
    for i,(a,bp) in enumerate(kanten(p)):
        wand = Wand(haus,a,bp)
        fassade(wand,ebenen,3 if i%2==0 else 2,mat,"wohnen",tuer=i in (0,2),start=.06)
    z = sum(ebenen)+.06
    if typ == "flach":
        flachdach(haus,p,z,.29)
        lueftung(haus,x-2.8,2.6,z)
        schornstein(haus,x+2.6,2.3,z+.08,n)
        solarreihe(haus,x,-1.7,z+.22,4,.15)
    else:
        steildach(haus,x,0,b,t,z,typ,mat,dachziegel(n),gauben=n in (1,5),pv=n in (2,3,6,7))
    garage(haus,auto,n in (2,3,6,7))
    return haus


def reihenhaus(n):
    haus = Haus("reihenhaus",n)
    t = 9.8 if n==1 else 10.35
    for i in range(5):
        x = (i-2)*6
        mat = putz(i//2+n*2) if n==1 else ("brick_wall_001" if i in (0,4) else putz(1))
        ebenen = [2.92,2.84]
        z = sum(ebenen)+.06
        p = rechteck(x,0,6,t)
        garten(haus,x,6,23,x,t,x+1.5)
        if i < 4:
            zaun(Wand(haus,(x+3,t/2),(x+3,11.08)))
        for j,(a,bp) in enumerate(kanten(p)):
            if j in (0,2) or (j==3 and i==0) or (j==1 and i==4):
                wand = Wand(haus,a,bp)
                fassade(wand,ebenen,2 if j in (0,2) else 3,mat,
                        "wohnen" if j in (0,2) else "buendig",tuer=j in (0,2),start=.06)
        if n == 1:
            steildach(haus,x,0,6,t,z,"sattel",mat,dachziegel(0),angebaut=True,
                      gauben=i in (1,3), pv=i in (0,4))
        else:
            flachdach(haus,p,z,.28)
            if i%2==0:
                solarreihe(haus,x,-1.7,z+.21,3,.15)
            lueftung(haus,x,2.8,z)
    return haus


@cache
def buerofeld(b,h,sonnenschutz,ist_tuer):
    m = Mesh()
    matte = foto("box_profile_metal_sheet","#53636c")
    bruestung = .15 if ist_tuer else .60
    # Pfosten-Riegel-Konstruktion mit geschlossener Geschossdecke hinter dem Emailband.
    def band(unten,oben):
        for y0,z0,y1,z1 in ((.19,unten,.01,unten),(.01,unten,.01,oben),(.01,oben,.19,oben)):
            flaeche(m,[(-b/2,y0,z0),(b/2,y0,z0),(b/2,y1,z1),(-b/2,y1,z1)],matte)
    band(0,bruestung)
    band(h-.24,h)
    scheibe = [(-b/2,.17,bruestung),(b/2,.17,bruestung),(b/2,.17,h-.24),(-b/2,.17,h-.24)]
    flaeche(m,scheibe,"buero_glas")
    for u in (-b/2+.026,b/2-.026):
        for x0,y0,x1,y1 in ((u-.026,.18,u-.026,-.05),(u-.026,-.05,u+.026,-.05),
                             (u+.026,-.05,u+.026,.18)):
            flaeche(m,[(x0,y0,0),(x1,y1,0),(x1,y1,h),(x0,y0,h)],DUNKEL)
    for z in (bruestung,h-.24):
        for y0,z0,y1,z1 in ((-.042,z-.033,-.042,z+.033),(-.042,z+.033,.175,z+.033)):
            flaeche(m,[(-b/2+.05,y0,z0),(b/2-.05,y0,z0),(b/2-.05,y1,z1),(-b/2+.05,y1,z1)],ZINK)
    if ist_tuer:
        m.box((0,.085,h/2),(.062,.12,h-.28),DUNKEL)
        m.box((0,.080,2.62),(b-.10,.13,.075),ZINK)
        for u in (-.14,.14):
            m.rod((u,.044,.95),(u,.044,1.38),.023,ZINK)
    if sonnenschutz:
        m.box((-b/2+.067,-.13,h/2),(.09,.34,h-.04),ZINK)
    return m


def buero(n):
    haus = Haus("buero_glas",n)
    b,t,geschosse = (25.2,16.8,7) if n==1 else (33.6,18.0,10)
    p = rechteck(0,0,b,t)
    ebenen = [4.05]+[3.40]*(geschosse-1)
    for j,(a,bp) in enumerate(kanten(p)):
        wand = Wand(haus,a,bp)
        nfeld = round(wand.laenge/(1.68 if n==1 else 2.1))
        feld = wand.laenge/nfeld
        z = 0
        for stock,h in enumerate(ebenen):
            for i in range(nfeld):
                x = feld*(i+.5-nfeld/2)
                tor = j==0 and stock==0 and i==nfeld//2
                wand.teil("eingangsportal" if tor else "pfosten_riegel",
                          buerofeld(feld,h,n==2 and j in (0,3) and i%2==0,tor), x,0,z)
                if tor:
                    eingang(wand,x,feld,0,2.65)
            z += h
    z = sum(ebenen)
    flachdach(haus,p,z,.44)
    oben = rechteck(.8,.6,b*.55,t*.55)
    for a,bp in kanten(oben):
        wand = Wand(haus,a,bp)
        blind(wand,z+2.55,foto("box_profile_metal_sheet","#818c91"),z,"technikwand")
        for j in range(6):
            wand.kasten("techniklamelle",(0,-.095,z+.45+j*.28),(wand.laenge-.7,.16,.14),DUNKEL)
    flachdach(haus,oben,z+2.55,.17)
    for u in (-1,1):
        lueftung(haus,u*b*.14,.72,z+2.55,True)
    return haus.center()


@cache
def sektionaltor(b,h,mat):
    m = Mesh()
    m.box((0,.21,h/2),(b,.09,h),foto("box_profile_metal_sheet","#848d8d"))
    for u in (-b/2,b/2):
        m.box((u,.085,h/2),(.13,.26,h+.12),mat)
    m.box((0,.085,h),(b+.12,.26,.14),mat)
    for i in range(1,8):
        m.box((0,.15,h*i/8),(b-.1,.025,.037),DUNKEL)
    for u in (-.28*b,0,.28*b):
        m.box((u,.126,h*.668),(b*.17,.05,.27),GLAS)
    return m


def halle(n):
    haus = Haus("halle",n)
    b,t,z = (40,25,7.3) if n==1 else (60,30,9.1)
    y0,y1 = -t/2+2.4,t/2-.20
    mitte = (y0+y1)/2
    wandmat = foto("box_profile_metal_sheet","#d5d9d8" if n==1 else "#545b61")
    dachmat = foto("box_profile_metal_sheet","#60676b" if n==1 else "#45494c")
    p = [(-b/2,y0),(b/2,y0),(b/2,y1),(-b/2,y1)]
    front, ost, hinten, west = [Wand(haus,a,bp) for a,bp in kanten(p)]
    # Die Ladebucht erhält echte Aussparungen für die Tore und eine durchgehende Rampe.
    buero_b = b*.26
    ende = -b/2+buero_b
    anzahl = 3 if n==1 else 5
    feld = (b/2-ende)/anzahl
    tor_b, tor_h, sockel = 3.56, 3.80, 1.05
    m = Mesh()
    def blech(u,v,lo,hi):
        flaeche(m,[(u,0,lo),(v,0,lo),(v,0,hi),(u,0,hi)],wandmat)
    ruecksprung = 4.60
    tiefe_buero = 1.58+ruecksprung
    # Der niedrigere Bürokopf sitzt in einer echten Aussparung des Hallenschiffs.
    versatz = Wand(haus,(-b/2,y0+ruecksprung),(ende,y0+ruecksprung))
    halbe = (y1-y0)/2
    rise = 1.20 if n==1 else 1.50
    blind(versatz,z+rise*ruecksprung/halbe,wandmat,name="hallenwand")
    laibung = Mesh()
    flaeche(laibung,[(ende,y0,0),(ende,y0+ruecksprung,0),
                     (ende,y0+ruecksprung,z+rise*ruecksprung/halbe),(ende,y0,z)][::-1],wandmat)
    haus.put("hallenruecksprung",laibung)
    for i in range(anzahl):
        u = ende+feld*i
        x = u+feld/2
        blech(u,x-tor_b/2,0,z)
        blech(x+tor_b/2,u+feld,0,z)
        blech(x-tor_b/2,x+tor_b/2,0,sockel)
        blech(x-tor_b/2,x+tor_b/2,sockel+tor_h,z)
        front.teil("rolltor",sektionaltor(tor_b,tor_h,wandmat),x,0,sockel)
        for v in (-1,1):
            front.kasten("rammpuffer",(x+v*(tor_b/2-.24),-2.29,.73),(.31,.19,.58),DUNKEL,.024)
        front.kasten("ueberladeblech",(x,-1.37,1.055),(tor_b-.30,1.71,.045),ZINK)
    front.teil("hallenfront",m)
    front.kasten("laderampe",((ende+b/2)/2,-1.20,sockel/2),(b/2-ende,2.40,sockel),"concrete_panels")
    west = Wand(haus,(-b/2,y1),(-b/2,y0+ruecksprung))
    for wand in (ost,hinten,west):
        blind(wand,z,wandmat,name="hallenwand")
        wand.kasten("betonsockel",(0,.014,.28),(wand.laenge,.025,.56),"concrete_panels")
    # Gedämmter Bürokopf ragt vom Hauptschiff bis zur Straße vor.
    ox = -b/2+buero_b/2+.12
    # Das Hauptschiff bildet die Rückwand des Vorbaus.
    op = rechteck(ox,y0-1.58+tiefe_buero/2,buero_b-.24,tiefe_buero)
    for j,(a,bp) in enumerate(kanten(op)):
        if j==2:
            continue
        wand = Wand(haus,a,bp)
        fassade(wand,[2.96,2.82],max(1,round(wand.laenge/2.65)),
                "concrete_tile_facade","modern" if j==0 else "buendig",tuer=j==0)
    flachdach(haus,op,5.78,.23)
    # Zwei Dachlichtbänder ersetzen je einen Abschnitt der geneigten Dachfläche.
    m = Mesh()
    def dach_z(v):
        return z+rise*(1-abs(v)/halbe)
    for links,rechts in ((-halbe,0),(0,halbe)):
        quer = (links+rechts)/2
        for lo,hi,licht in ((links,quer-.67,False),(quer-.67,quer+.67,True),(quer+.67,rechts,False)):
            segmente = [(-b/2,b/2,dachmat)] if not licht else [
                (-b/2,-b/2+2.2,dachmat),(-b/2+2.2,b/2-2.2,GLAS),(b/2-2.2,b/2,dachmat)]
            for u,v,belag in segmente:
                for x0,x1,anfang in ((u,min(v,ende),max(lo,-halbe+ruecksprung)),
                                     (max(u,ende),v,lo)):
                    if x1>x0 and hi>anfang:
                        flaeche(m,[(xx,mitte+yy,dach_z(yy)) for xx,yy in
                                   [(x0,anfang),(x1,anfang),(x1,hi),(x0,hi)]],belag)
            if licht:
                for i in range(round((b-4.4)/2.25)+1):
                    xx = (b-4.4)*(i/round((b-4.4)/2.25)-.5)
                    m.rod((xx,mitte+lo,dach_z(lo)+.02),(xx,mitte+hi,dach_z(hi)+.02),.045,ZINK,6)
                for yy in (lo,hi):
                    m.box((0,mitte+yy,dach_z(yy)+.02),(b-4.4,.075,.065),ZINK)
    for s in (-1,1):
        xx = s*b/2
        pts = [(xx,y0 if s==1 else y0+ruecksprung,z),(xx,y1,z),(xx,mitte,z+rise)]
        if s == -1:
            pts.append((xx,y0+ruecksprung,z+rise*ruecksprung/halbe))
        flaeche(m,pts if s==1 else pts[::-1],wandmat)
    haus.put("hallendach_lichtband",m)
    ladekante = Wand(haus,(ende,y0),(b/2,y0))
    entwaesserung(ladekante,z-.03,x=ladekante.laenge/2-.42,ausladung=.11)
    entwaesserung(hinten,z-.02,ausladung=.105)
    return haus.center()


def modelle():
    return ([altbau(n) for n in range(1,11)]+[eckhaus(n) for n in range(1,4)]
            +[neubau(n) for n in range(1,5)]+[efh(n) for n in range(1,9)]
            +[reihenhaus(n) for n in (1,2)]+[buero(n) for n in (1,2)]+[halle(n) for n in (1,2)])


def manifest(haeuser):
    ergebnis = []
    for haus in haeuser:
        lo,hi = bounds(p for teil in haus.parts for p in teil.points())
        b,t,h = [round(v-u,3) for u,v in zip(lo,hi)]
        ergebnis.append(dict(name=haus.name,art=haus.art,breite=b,tiefe=t,hoehe=h,anbaubar=haus.anbaubar))
    return ergebnis


def blender_material(bpy,pbr,key):
    if key in GLAESER:
        name,ton = GLAESER[key]
        mat = pbr.glas(name,toenung=ton)
        if key=="bruestung":
            bsdf = next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
            bsdf.inputs["Transmission Weight"].default_value = .92
            bsdf.inputs["IOR"].default_value = 1.48
        return mat
    if key in TRIM:
        farbe,rau,metall = TRIM[key]
        mat = bpy.data.materials.new("realhaus_"+key)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = pbr._hex(farbe)
        bsdf.inputs["Roughness"].default_value = rau
        bsdf.inputs["Metallic"].default_value = metall
        return mat
    kennung,_,ton = key.partition(":")
    if kennung not in pbr.GROESSE or not pbr.vorhanden(kennung):
        raise FileNotFoundError(f"Poly-Haven-Diffuskarte fehlt: {kennung}")
    if not ton:
        return pbr.material(kennung)
    # Das Trapezblech-Foto ist rostrot. Für lackierte Bleche und gefassten Putz
    # die Helligkeitszeichnung des Fotos auf die neue Anstrichfarbe übertragen.
    # Referenzen sind RGB-Mittel der lokalen Diffuskarten, auf 1 × 1 gemittelt.
    referenz = {"box_profile_metal_sheet":"#6a2617","painted_plaster_wall":"#aba3a0",
                "beige_wall_001":"#9e8c78","beige_wall_002":"#836f56",
                "concrete_tile_facade":"#36383c","ceramic_roof_01":"#8e7652",
                "leafy_grass":"#978359"}
    mat = pbr.material(kennung,name=f"rh_{kennung}_{ton[1:]}")
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type=="BSDF_PRINCIPLED")
    socket = bsdf.inputs["Base Color"]
    quelle = socket.links[0].from_socket
    grau = tree.nodes.new("ShaderNodeRGBToBW")
    tree.links.new(quelle,grau.inputs[0])
    norm = tree.nodes.new("ShaderNodeMath")
    norm.operation = "MULTIPLY"
    helligkeit = sum(c*k for c,k in zip(pbr._hex(referenz[kennung]),(.2126,.7152,.0722)))
    norm.inputs[1].default_value = 1/helligkeit
    tree.links.new(grau.outputs[0],norm.inputs[0])
    kontrast = tree.nodes.new("ShaderNodeMath")
    kontrast.operation = "POWER"
    kontrast.inputs[1].default_value = .64
    tree.links.new(norm.outputs[0],kontrast.inputs[0])
    lack = tree.nodes.new("ShaderNodeVectorMath")
    lack.operation = "SCALE"
    lack.inputs[0].default_value = pbr._hex(ton)[:3]
    tree.links.new(kontrast.outputs[0],lack.inputs["Scale"])
    tree.links.new(lack.outputs["Vector"],socket)
    return mat


def exportieren(bpy,pbr,haeuser):
    szene = bpy.context.scene
    szene.world = None
    szene.unit_settings.system = "METRIC"
    szene.unit_settings.scale_length = 1
    meshes, materialien = {}, {}
    for haus in haeuser:
        sammlung = bpy.data.collections.new(haus.name)
        szene.collection.children.link(sammlung)
        for teil in haus.parts:
            m = teil.mesh
            if m not in meshes:
                mesh = bpy.data.meshes.new(teil.name)
                mesh.from_pydata(m.vertices,[],m.faces)
                keys = list(dict.fromkeys(m.materials))
                for key in keys:
                    if key not in materialien:
                        materialien[key] = blender_material(bpy,pbr,key)
                    mesh.materials.append(materialien[key])
                slots = {key:i for i,key in enumerate(keys)}
                mesh.polygons.foreach_set("material_index",[slots[key] for key in m.materials])
                mesh.update()
                meshes[m] = mesh
            obj = bpy.data.objects.new(teil.name,meshes[m])
            sammlung.objects.link(obj)
            obj.location = teil.pos
            obj.rotation_euler.z = teil.angle
    bpy.context.view_layer.update()


def vorschauen(bpy,haeuser):
    from mathutils import Vector
    szene = bpy.context.scene
    hilfe = bpy.data.collections.new("_hilfe")
    szene.collection.children.link(hilfe)
    def objekt(name,daten):
        obj = bpy.data.objects.new(name,daten)
        hilfe.objects.link(obj)
        return obj
    kamera = objekt("vorschaukamera",bpy.data.cameras.new("vorschaukamera"))
    kamera.data.type = "ORTHO"
    kamera.data.clip_end = 700
    szene.camera = kamera
    sonne = objekt("sonne",bpy.data.lights.new("sonne","SUN"))
    sonne.data.energy = 2.5
    sonne.data.angle = math.radians(4.5)
    sonne.rotation_euler = Vector((.62,.80,-1)).to_track_quat("-Z","Y").to_euler()
    welt = bpy.data.worlds.new("vorschauhimmel")
    welt.use_nodes = True
    sky = welt.node_tree.nodes.new("ShaderNodeTexSky")
    typen = sky.bl_rna.properties["sky_type"].enum_items.keys()
    sky.sky_type = "NISHITA" if "NISHITA" in typen else "SINGLE_SCATTERING"
    sky.sun_disc = False
    sky.sun_elevation = math.radians(42)
    bg = welt.node_tree.nodes.get("Background")
    welt.node_tree.links.new(sky.outputs["Color"],bg.inputs["Color"])
    bg.inputs["Strength"].default_value = .24
    szene.world = welt
    boden = bpy.data.meshes.new("vorschaugrund")
    boden.from_pydata([(x,y,-.016) for x,y in rechteck(0,0,650,650)],[],[(0,1,2,3)])
    boden.materials.append(bpy.data.materials["ph_concrete_pavement"])
    boden.update()
    objekt("vorschaugrund",boden)
    szene.render.engine = "CYCLES"
    szene.cycles.samples = 32
    szene.cycles.use_denoising = True
    szene.render.resolution_x,szene.render.resolution_y = 1600,1000
    szene.render.resolution_percentage = 100
    szene.render.image_settings.file_format = "PNG"
    szene.render.image_settings.color_mode = "RGB"
    szene.view_settings.view_transform = "AgX"
    ziel = HIER/"vorschau"
    ziel.mkdir(exist_ok=True)
    for haus in haeuser:
        for gruppe in szene.collection.children:
            gruppe.hide_render = gruppe.name not in (haus.name,"_hilfe")
        blick = Vector((-.86 if haus.art=="eckhaus" else .67,-1.48,1.05)).normalized()
        rot = (-blick).to_track_quat("-Z","Y")
        invers = rot.inverted()
        lo,hi = bounds(invers @ Vector(p) for teil in haus.parts for p in teil.points())
        kamera.rotation_euler = rot.to_euler()
        kamera.location = rot @ ((Vector(lo)+Vector(hi))*.5)+blick*180
        kamera.data.ortho_scale = 1.14*max(hi[0]-lo[0],1.6*(hi[1]-lo[1]))
        szene.render.filepath = str(ziel/(haus.name+".png"))
        if "FINISHED" not in bpy.ops.render.render(write_still=True):
            raise RuntimeError("Vorschau fehlgeschlagen: "+haus.name)


def main():
    import bpy
    import runpy
    import tempfile
    sys.path.insert(0, os.path.join(HIER, "..", "polyhaven"))
    import pbr
    bpy.ops.wm.read_factory_settings(use_empty=True)
    haeuser = modelle()
    bericht = runpy.run_path(str(HIER/"pruefen.py"))
    tab = bericht["geometrie"](haeuser)
    exportieren(bpy,pbr,haeuser)
    bpy.ops.file.pack_all()
    bericht["szene_pruefen"](bpy,tab)
    ziel = HIER/"realhaus.blend"
    with tempfile.TemporaryDirectory(prefix=".realhaus-",dir=HIER) as temp:
        kandidat = Path(temp)/ziel.name
        result = bpy.ops.wm.save_as_mainfile(filepath=str(kandidat),copy=True,compress=True)
        if "FINISHED" not in result or kandidat.stat().st_size==0:
            raise RuntimeError("Speichern der Bibliothek fehlgeschlagen")
        os.replace(kandidat,ziel)
    vorschauen(bpy,haeuser)
    bericht["bilder_pruefen"](tab)


if __name__=="__main__":
    if "--manifest" in sys.argv:
        (HIER/"realhaus.json").write_text(json.dumps(manifest(modelle()),indent=2)+"\n",encoding="utf-8")
    else:
        main()

