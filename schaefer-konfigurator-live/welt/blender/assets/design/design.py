# Inhalt: Acht Architekturbausteine für die SCHÄFER Produktwelt und ihre Cycles-Vorschauen.
"""Blender 4.5 LTS: -b --factory-startup --python-exit-code 1 --python /…/design.py
Nach -- optional --nur-blend, --bilder turm_dreh bogenbruecke oder --samples 12.
Die Geometrie entsteht in Metern und lässt sich mit python3 /…/pruefen.py prüfen.
"""
import argparse
import math
import os
import runpy
import sys
import tempfile
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
BLEND = HERE / "design.blend"
cache = lru_cache(maxsize=None)
TAU = math.tau
sin, cos, radians = math.sin, math.cos, math.radians

# sRGB, Rauheit, Metallanteil, Transmission. Die Verglasungen erhalten zusätzlich ein UV-Raster.
PALETTE = {
    "porzellan": ("F0F1ED", .41, 0, 0), "kalkstein": ("DBD5C8", .66, 0, 0),
    "beton": ("AFB2AE", .68, 0, 0), "schatten": ("37464B", .49, 0, 0),
    "aluminium": ("CED3D1", .34, 1, 0), "bronze": ("AE8A5F", .38, 1, 0),
    "stahl": ("78858A", .38, 1, 0), "eiche": ("AE8460", .49, 0, 0),
    "teak": ("B49674", .53, 0, 0), "akzent": ("009FE3", .41, 0, 0),
    "polster": ("657772", .8, 0, 0), "erde": ("4D4338", .91, 0, 0),
    "laub": ("628055", .77, 0, 0), "salbei": ("849261", .78, 0, 0),
    "myrte": ("426A53", .73, 0, 0), "wasser": ("78B7B8", .13, 0, .66),
    "glas_kuehl": ("7196A6", .18, 0, .24), "glas_silber": ("95ACAF", .21, 0, .19),
    "glas_foyer": ("B8D5D3", .12, 0, .84), "glas_gelaender": ("C9DEDA", .12, 0, .92),
}
# Einheiten der Fassaden-UVs sind Meter entlang der Fassade und Meter ab Geschossunterkante.
FASSADE = {"glas_kuehl": (1.55, 3.50), "glas_silber": (1.45, 3.50),
           "glas_foyer": (2.10, 4.40)}


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    u, v, w = b
    return (y*w-z*v, z*u-x*w, x*v-y*u)


def unit(v):
    length = math.hypot(*v)
    return tuple(x / length for x in v)


def rounded(w, d, r):
    """Konvexer Grundriss gegen den Uhrzeigersinn, vier abgerundete Ecken."""
    outline = []
    for x, y, start in ((w/2-r, -d/2+r, -90), (w/2-r, d/2-r, 0),
                        (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180)):
        for j in range(4):
            a = radians(start + 30*j)
            outline.append((x + r*cos(a), y + r*sin(a)))
    return outline


class Mesh:
    def __init__(self):
        self.verts, self.faces, self.materials, self.uv = [], [], [], []
        self.smooth = []

    def face(self, ids, mat, uv=None, smooth=False):
        self.faces.append(tuple(ids))
        self.materials.append(mat)
        self.uv.append(uv)
        self.smooth.append(smooth)

    def sweep(self, rings, mat, caps=True, facade=False, closed=False, smooth=False):
        n, start = len(rings[0]), len(self.verts)
        u = [0.]
        for a, b in zip(rings[0], rings[0][1:] + rings[0][:1]):
            u.append(u[-1] + math.dist(a[:2], b[:2]))
        for ring in rings:
            self.verts.extend(ring)
        if caps:
            self.face(range(start+n-1, start-1, -1), mat)
        for row in range(len(rings) if closed else len(rings)-1):
            nxt = start + ((row+1) % len(rings))*n
            for i in range(n):
                j = (i+1) % n
                a, b = start+row*n+i, start+row*n+j
                ids = (a,b,nxt+j,nxt+i)
                coords = None
                if facade:
                    coords = tuple((ux, self.verts[k][2]-rings[0][0][2])
                                   for ux,k in zip((u[i],u[i+1],u[i+1],u[i]), ids))
                self.face(ids, mat, coords, smooth)
        if caps:
            last = start+(len(rings)-1)*n
            self.face(range(last, last+n), mat)

    def rod(self, a, b, radius, mat, sides=8):
        axis = unit(sub(b, a))
        ref = (1,0,0) if abs(axis[0]) < .8 else (0,1,0)
        u = unit(cross(ref, axis))
        v = cross(axis, u)
        self.sweep([[tuple(p[k]+radius*(u[k]*cos(i*TAU/sides)+v[k]*sin(i*TAU/sides))
                           for k in range(3)) for i in range(sides)] for p in (a,b)], mat)

    def cuboid(self, pos, size, mat, bevel=.035):
        x,y,z = pos
        w,d,h = size
        a,b,t = w/2,d/2,h/2
        q = min(bevel, a*.4, b*.4, t*.4)
        if q == 0:
            ring = [(-a,-b),(a,-b),(a,b),(-a,b)]
            sections = [[(x+i,y+j,z+level) for i,j in ring] for level in (-t,t)]
        else:
            sections = []
            for inset, level in ((q,-t),(0,-t+q),(0,t-q),(q,t)):
                i,j = a-inset,b-inset
                c = q-inset*.55
                corners = [(-i+c,-j),(i-c,-j),(i,-j+c),(i,j-c),
                           (i-c,j),(-i+c,j),(-i,j-c),(-i,-j+c)]
                sections.append([(x+u,y+v,z+level) for u,v in corners])
        self.sweep(sections, mat)


@cache
def block(size, mat, bevel):
    m = Mesh()
    m.cuboid((0,0,0), size, mat, bevel)
    return m


@cache
def plate(w, d, h, radius, mat="porzellan", bevel=.075):
    m = Mesh()
    b = min(bevel, h*.28, radius*.33)
    layers = ((b,0),(0,b),(0,h-b),(b,h)) if b else ((0,0),(0,h))
    m.sweep([[(x,y,z) for x,y in rounded(w-2*i, d-2*i, radius-i)] for i,z in layers], mat)
    return m


@cache
def curtain(w, d, h, radius, mat, doors=()):
    m = Mesh()
    xy = rounded(w,d,radius)
    if doors:
        return glass_perimeter(xy,0,[h]*len(xy),mat,doors)
    m.sweep([[(x,y,z) for x,y in xy] for z in (0,h)], mat, caps=False, facade=True)
    return m


def glass_perimeter(outline,base,tops,mat,doors):
    """Ein südliches Portal unterbricht das Glas bis zum Türsturz. Das UV-Raster läuft durch."""
    mesh = Mesh()
    distance = 0.
    for i,(x,y) in enumerate(outline):
        j = (i+1)%len(outline)
        dx,dy = sub(outline[j],(x,y))
        length = math.hypot(dx,dy)
        cuts = {0.,1.}
        if dx>0:
            for center,width in doors:
                for edge in (center-width/2,center+width/2):
                    if x<edge<x+dx:
                        cuts.add((edge-x)/dx)
        cuts = sorted(cuts)
        for start,end in zip(cuts,cuts[1:]):
            mid = x+dx*(start+end)/2
            opening = dx>0 and any(abs(mid-center)<width/2 for center,width in doors)
            bottom = base+2.96 if opening else base
            a,b = (tops[i]+(tops[j]-tops[i])*t for t in (start,end))
            profile = ((start,bottom),(end,bottom),(end,b),(start,a))
            idx = len(mesh.verts)
            mesh.verts.extend((x+t*dx,y+t*dy,z) for t,z in profile)
            mesh.face(range(idx,idx+4),mat,tuple((distance+t*length,z-base) for t,z in profile))
        distance += length
    return mesh


@cache
def rim(w,d,h,r,t,mat):
    """Umlaufendes Hohlprofil mit offenem Innenraum."""
    m = Mesh()
    outer, inner = rounded(w,d,r), rounded(w-2*t,d-2*t,r-t)
    rings = [[(x,y,0),(a,b,0),(a,b,h),(x,y,h)] for (x,y),(a,b) in zip(inner,outer)]
    # Tangente des Grundrisses = Sweep-Achse, innen → außen × oben zeigt rückwärts.
    m.sweep([list(reversed(ring)) for ring in rings],mat,caps=False,closed=True)
    return m


@dataclass
class Part:
    name: str
    mesh: Mesh
    pos: tuple
    angle: float
    roof: bool


class Asset:
    def __init__(self,name):
        self.name = name
        self.parts = []
        self.roof_origin = None

    def add(self,name,mesh,pos=(0,0,0),angle=0,roof=False):
        self.parts.append(Part(name,mesh,pos,angle,roof))

    def box(self,name,pos,size,mat,bevel=.035,angle=0,roof=False):
        self.add(name,block(tuple(size),mat,bevel),pos,angle,roof)


@cache
def door_leaf(half_width,side):
    """Glas, Beschläge und Griff teilen den lokalen Ursprung an der vertikalen Bandachse."""
    m = Mesh()
    w = half_width-.085
    m.cuboid((-side*w/2,0,1.47),(w,.070,2.92),"glas_gelaender",.014)
    for dx in (-side*.025,-side*(w-.025)):
        m.cuboid((dx,0,1.47),(.05,.084,2.92),"aluminium",.012)
    m.cuboid((-side*(w-.14),-.071,1.33),(.05,.08,.7),"bronze",.014)
    return m


def portal(s,x,y,z,width=4.2,angle=0):
    """Nach Süden geöffnetes Portal mit Bronzegewände und zwei verglasten Türflügeln."""
    def teil(name,dx,dy,dz,size,mat,bevel=.035):
        pos = (x+dx*cos(angle)-dy*sin(angle),y+dx*sin(angle)+dy*cos(angle),z+dz)
        s.box(name,pos,size,mat,bevel,angle)

    for sign in (-1,1):
        teil("portal_gewaende",sign*width/2,0,1.60,(.17,.43,3.2),"bronze")
        dx = sign*(width/2-.075)
        s.add("tuer_glasfluegel",door_leaf(width/2,sign),
              (x+dx*cos(angle),y+dx*sin(angle),z),angle)
    teil("portal_sturz",0,0,3.12,(width+.17,.43,.16),"bronze")
    teil("portal_vordach",0,-.67,3.29,(width+1.1,1.9,.18),"porzellan")
    teil("portal_orientierung",0,-1.624,3.29,(width*.65,.018,.047),"akzent",.006)


def twist_tower():
    s = Asset("turm_dreh")
    s.add("stadtpodest",plate(38,34,.25,3.4,"kalkstein"))
    s.add("lobby",curtain(23,19,4.75,2.1,"glas_foyer",((0,4.2),)),(0,0,.25))
    s.box("lobby_kern",(0,1.3,2.65),(8,6,4.8),"eiche",.12)
    portal(s,0,-9.51,.25)
    band = plate(29.6,23.4,.44,3.3)
    skin = curtain(27.7,21.5,2.91,2.7,"glas_kuehl")
    for i in range(30):
        z = 5+i*3.35
        a = radians(1.5*i)
        s.add("dreh_deckenband",band,(0,0,z),a)
        s.add("dreh_glas",skin,(0,0,z+.44),a)
    a = radians(45)
    s.add("krone_traufband",band,(0,0,105.5),a)
    s.add("krone_technik",plate(18,11,3.25,1.2,"schatten"),(0,0,105.94),a)
    # Unter dem schmalen oberen Ring bleibt der Himmel zwischen den Kronenfinnen sichtbar.
    for x,y in rounded(25.2,18.4,2.4)[::2] + [(x,y) for x in (-7,0,7) for y in (-9.2,9.2)]:
        s.box("krone_finne",(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),107.81),
              (.22,1.02,3.74),"porzellan",.045,a)
    s.add("krone_lichtring",rim(26.4,19.8,.38,2.6,.60,"porzellan"),(0,0,109.62),a)
    return s


def office_tower(name,base,tiers,glass):
    s = Asset(name)
    w,d = base
    s.add("arkadenpodest",plate(w,d,.26,1.2,"kalkstein"))
    s.add("arkadenfoyer",curtain(w-7,d-7,5.34,1.15,"glas_foyer",((0,4.2),)),(0,0,.26))
    s.box("foyer_kern",(0,.8,2.9),(w*.42,d*.35,5.28),"eiche")
    portal(s,0,-(d-7)/2-.012,.26)
    for side in (-1,1):
        for i in range(9):
            s.box("arkade_pfeiler",((i/8-.5)*(w-2.1),side*(d/2-1.1),2.93),
                  (.55,.8,5.34),"kalkstein",.065)
        for i in (-1,0,1):
            s.box("arkade_stirnpfeiler",(side*(w/2-1.05),i*(d-2.2)/4,2.93),
                  (.55,.8,5.34),"kalkstein",.065)
    s.add("arkaden_sims",plate(w-.55,d-.55,.40,1.35),(0,0,5.6))
    z = 6.
    for index,(x,y,tw,td,levels,storey) in enumerate(tiers):
        h = levels*storey
        s.add("staffel_glas",curtain(tw,td,h-.30,1.45,glass),(x,y,z))
        s.add("staffel_dachrand",plate(tw+.72,td+.72,.30,1.73),(x,y,z+h-.30))
        # Auf den zurückspringenden Dachgärten rahmen die weißen Lisenen einzelne Felder.
        for sign in (-1,1):
            for k in range(1,9):
                fx = x+(k/9-.5)*(tw-1.4)
                s.box("lisene_sued_nord",(fx,y+sign*(td/2+.12),z+(h-.30)/2),
                      (.18,.46,h-.30),"porzellan")
            for k in range(1,5):
                fy = y+(k/5-.5)*(td-1.0)
                s.box("lisene_stirn",(x+sign*(tw/2+.13),fy,z+(h-.30)/2),
                      (.42,.19,h-.30),"aluminium")
        if index+1<len(tiers):
            s.add("terrassen_attika",rim(tw+.4,td+.4,.68,1.6,.13,"glas_gelaender"),(x,y,z+h))
            for offset in (-.24,.24):
                if name == "turm_glas_1":
                    s.add("dachgarten",planter(index),(x+tw/2-1.14,y+td*offset,z+h),radians(90))
                else:
                    s.add("dachgarten",planter(index),(x+tw*offset,y+td/2-1.14,z+h))
        z += h
    x,y,tw,td,_,_ = tiers[-1]
    if name=="turm_glas_1":
        s.add("technik_aufbau",plate(tw*.55,td*.48,1.64,1.1,"aluminium"),(x,y,z))
        s.add("technik_abdeckung",plate(tw*.55+.4,td*.48+.4,.36,1.24),(x,y,z+1.64))
    else:
        # Die schräg geschnittene Glaslaterne zeichnet eine zweite, asymmetrische Silhouette.
        w,d = tw-.6,td-1.0
        crown = Mesh()
        ring = rounded(w,d,.94)
        slope = 3.75/(w+.48)
        def eave(px):
            return 5.5-.24 + slope*(px-(w+.48)/2)
        crown.sweep([[(px,py,0) for px,py in ring],[(px,py,eave(px)) for px,py in ring]],
                    "glas_silber",caps=False,facade=True)
        s.add("himmelslaterne",crown,(x,y,z))
        cap = Mesh()
        ring = rounded(w+.48,d+.48,1.14)
        cap.sweep([[(px,py,eave(px)+dz) for px,py in ring] for dz in (0,.24)],"porzellan")
        s.add("laternenabschluss",cap,(x,y,z))
        for sign in (-1,1):
            for k in range(-2,3):
                px = k*w/5.3
                h = eave(px)
                s.box("laternenpfosten",(x+px,y+sign*(d/2+.07),z+h/2),(.13,.20,h),"aluminium")
    return s

@cache
def planter(variant):
    """Ein Trog mit Erde, zwei mehrstämmigen Sträuchern und leicht versetzten Laubkronen."""
    m = Mesh()
    length = 2.45+.33*variant
    m.cuboid((0,0,.30),(length,.91,.60),"kalkstein",.065)
    m.cuboid((0,0,.611),(length-.15,.75,.035),"erde",.012)
    for k in range(2):
        x = (k-.5)*length*.48
        y = .07*cos(k+variant)
        m.rod((x,y,.62),(x+.08,y,1.34),.052,"eiche",6)
        for j,(dx,dy,h) in enumerate(((-.22,.07,1.35),(.14,-.12,1.61))):
            levels = ((.55,-.46),(.96,-.19),(1.0,.09),(.70,.32),(.26,.51))
            rings = []
            for row,(radius,z) in enumerate(levels):
                ring = []
                for i in range(7):
                    a = TAU*i/7
                    skew = 1+.13*sin(i*5+row+variant+j)
                    ring.append((x+dx+.56*radius*skew*cos(a),
                                 y+dy+.50*radius*skew*sin(a),h+z+.04*sin(i*3+row)))
                rings.append(ring)
            m.sweep(rings,("myrte","laub","salbei")[(j+k+variant)%3],smooth=True)
    return m


def balcony_tower():
    s = Asset("wohnturm_balkon")
    s.add("wohnpodest",plate(34,30,.24,2.5,"kalkstein"))
    s.add("wohnhalle",curtain(23,19,3.76,2.4,"glas_foyer",((0,4.2),)),(0,0,.24))
    s.box("empfangskern",(0,.5,2.04),(9,7,3.60),"eiche")
    portal(s,0,-9.52,.24)
    core = curtain(23,19,2.98,2.4,"glas_silber")
    for i in range(16):
        z = 4+3.4*i
        # Der Kern steht im Lot. Die freie Auskragung wechselt mit jeder Platte.
        x,y = 1.36*sin(i*2.23),.91*cos(i*1.77)
        w,d = ((29.8,25.8),(30.6,24.8),(29.4,26.4))[i%3]
        s.add("balkonplatte",plate(w,d,.42,3.4),(x,y,z))
        s.add("wohngeschoss_glas",core,(0,0,z+.42))
        s.add("balkon_brustglas",curtain(w-.4,d-.4,1.02,3.20,"glas_gelaender"),(x,y,z+.42))
        s.add("balkon_handlauf",rim(w-.30,d-.30,.055,3.25,.085,"aluminium"),(x,y,z+1.42))
        # Die Positionen folgen der tatsächlichen freien Tiefe des jeweiligen Balkons.
        for side in (-1,1):
            s.add("pflanztrog_busch",planter((i+side)%3),
                  (x+side*(3.0+2.4*sin(i*1.42)),y+side*(d/2-.91),z+.42))
        side = 1 if x>=0 else -1
        s.add("pflanztrog_busch",planter(i%3),(x+side*(w/2-1.0),y-2.0,z+.42),radians(90))
    s.add("garten_dach",plate(27.8,23.1,.36,2.8),(0,0,58.4))
    s.add("penthouse_lamellen",plate(12,8,1.03,1.5,"aluminium"),(0,0,58.76))
    s.add("penthouse_deckel",plate(12.7,8.7,.21,1.65),(0,0,59.79))
    return s


def roof_height(x,y):
    # Zwei ungleiche Wellenberge und eine quer laufende Kehle über Saal und Foyer.
    v = (y-4.5)/22.
    return 17.9+3.55*cos(TAU*(x+22)/58+.37*v)+1.15*v*v+1.20*v*sin(x/18.)


def concert_shell():
    """Doppelt gekrümmte Schale mit Stirnkante, weißer Oberseite und warmer Untersicht."""
    m = Mesh()
    nx,ny = 48,16
    for dz in (0,.66):
        for i in range(nx+1):
            x = -42+84*i/nx
            for j in range(ny+1):
                y = -17.5+44*j/ny
                m.verts.append((x,y,roof_height(x,y)+dz))
    layer = (nx+1)*(ny+1)
    for i in range(nx):
        for j in range(ny):
            a = i*(ny+1)+j
            ids = (a,a+ny+1,a+ny+2,a+1)
            m.face(reversed(ids),"eiche",smooth=True)
            m.face([v+layer for v in ids],"porzellan",smooth=True)
    boundary = ([i*(ny+1) for i in range(nx+1)] + [nx*(ny+1)+j for j in range(1,ny+1)]
                + [i*(ny+1)+ny for i in reversed(range(nx))] + list(reversed(range(1,ny))))
    for a,b in zip(boundary,boundary[1:]+boundary[:1]):
        m.face((a,b,b+layer,a+layer),"porzellan")
    return m


def foyer_walls():
    xy = []
    corners = [(-39,-14.5),(39,-14.5),(39,24),(-39,24)]
    for i,((ax,ay),(bx,by)) in enumerate(zip(corners,corners[1:]+corners[:1])):
        n = 48 if i%2==0 else 16
        xy.extend((ax+(bx-ax)*j/n,ay+(by-ay)*j/n) for j in range(n))
    return glass_perimeter(xy,.35,[roof_height(x,y)+.04 for x,y in xy],"glas_foyer",
                           ((-8.6,5.6),(8.6,5.6)))


@cache
def auditorium_seat():
    m = Mesh()
    m.cuboid((0,0,.38),(.83,.65,.17),"polster",.055)
    m.cuboid((0,-.31,.64),(.82,.12,.54),"eiche",.045)
    m.cuboid((0,0,.17),(.29,.25,.34),"schatten",0)
    return m


def concert_hall():
    s = Asset("kulturzentrum")
    s.roof_origin = (0,4.5,roof_height(0,-17.5))
    s.add("konzertplatz",plate(90,60,.35,1.3,"kalkstein"))
    s.add("welle_dachhaut",concert_shell(),roof=True)
    # Schmale Stehfalze lassen die Krümmung im Streiflicht lesbar werden.
    seams = Mesh()
    for i in range(1,32):
        x = -42+i*84/32
        sections = []
        for j in range(17):
            y = -17.5+44*j/16
            z = roof_height(x,y)+.675
            sections.append([(x-.06,y,z),(x,y,z+.095),(x+.06,y,z)])
        seams.sweep(sections,"aluminium")
    s.add("welle_stehfalze",seams,roof=True)
    s.add("foyer_vorhangfassade",foyer_walls())
    for x in (-31,0,31):
        support = Mesh()
        for dx in (-2.25,2.25):
            support.rod((0,0,.35),(dx,-1.18,roof_height(x+dx,-16.88)),.18,"porzellan",12)
        s.add("foyer_gabelstuetze",support,(x,-15.70,0))
    for side,y in (("sued",-14.33),("nord",23.83)):
        for i in range(-8,9):
            x = i*4.55
            h = roof_height(x,y)-.35
            s.box("foyer_pendelstuetze_"+side,(x,y,.35+h/2),(.17,.33,h),"aluminium")
    portal(s,-8.6,-14.56,.35,5.6)
    portal(s,8.6,-14.56,.35,5.6)
    for x in (-16,16):
        s.add("foyer_sitzinsel",plate(7.2,1.4,.48,.60,"eiche",.05),(x,-10.8,.35))
    s.box("foyer_bar",(26,-6,1.04),(7.2,1.5,1.38),"eiche")
    # Der warme Saalkörper lässt außen das Foyer als umlaufenden Glasraum frei.
    for x in (-19.6,19.6):
        s.box("saal_wange",(x,6.1,4.15),(.62,25.2,7.6),"eiche",.13)
    s.box("saal_rueckwand",(0,19.0,4.35),(39.8,.68,8),"eiche")
    for i in range(11):
        y = -4.9+1.55*i
        rise = .32+(10-i)*.27
        s.box("parkett_stufe",(0,y,.35+rise/2),(37.4,1.55,rise),"schatten",.012)
        for side in (-1,1):
            for j in range(12):
                s.add("konzertsitz",auditorium_seat(),(side*(2.0+j*1.36),y,.35+rise))
    s.add("konzertbuehne",plate(36.5,6.2,1.3,1.4,"eiche"),(0,15.2,.35))
    for x in (-25,25):
        s.add("wasserbecken_rand",plate(27.2,6.2,.32,1.05,"beton"),(x,-22.3,.35))
        s.add("wasserspiegel",plate(26.5,5.5,.035,.81,"wasser",.008),(x,-22.3,.675))
    return s


def office_curve(x):
    return 6.2*sin(math.pi*x/69)


@cache
def ribbon(length,depth,h,bevel,mat,doors=()):
    """Längsschnitte folgen einer S-Kurve. UV-U ist die Bogenlänge der Fassadenlinie."""
    stations = 48
    xs = [-length/2+i*length/stations for i in range(stations+1)]
    if mat in FASSADE:
        xy = ([(x,office_curve(x)-depth/2) for x in xs]
              + [(x,office_curve(x)+depth/2) for x in reversed(xs)])
        return glass_perimeter(xy,0,[h]*len(xy),mat,doors)
    m = Mesh()
    q = min(bevel,h*.3)
    if q:
        outline = [(-depth/2+q,0),(depth/2-q,0),(depth/2,q),(depth/2,h-q),
                   (depth/2-q,h),(-depth/2+q,h),(-depth/2,h-q),(-depth/2,q)]
    else:
        outline = [(-depth/2,0),(depth/2,0),(depth/2,h),(-depth/2,h)]
    rings = [[(x,office_curve(x)+y,z) for y,z in outline] for x in xs]
    m.sweep(rings,mat)
    return m


def curved_office():
    s = Asset("bueroriegel_design")
    s.add("stadtterrasse",ribbon(120,22,.22,.06,"kalkstein"))
    entry_angle = math.atan(6.2*math.pi/69)
    deck = ribbon(120,20.6,.37,.085,"porzellan")
    for level in range(6):
        z = .22+level*3.68
        s.add("riegel_geschossband",deck,(0,0,z))
        doors = ((0,4.65*cos(entry_angle)),) if level==0 else ()
        s.add("riegel_glas",ribbon(117.8,18.6,3.31,0,"glas_silber",doors),(0,0,z+.37))
    s.add("riegel_dach",ribbon(120,20.6,.41,.09,"porzellan"),(0,0,22.30))
    for sign in (-1,1):
        for i in range(-31,32):
            if sign==-1 and abs(i)<2:
                continue
            x = i*1.86
            # Vertikale Keramikschwerter drehen mit der lokalen Tangente und verschatten das Glas.
            angle = math.atan(6.2*math.pi/69*cos(math.pi*x/69))+radians(sign*19)
            s.box("keramiklamelle",(x,office_curve(x)+sign*9.67,11.44),
                  (.16,1.02,21.46),"porzellan",.048,angle)
    portal(s,0,-9.38,.59,4.65,entry_angle)
    for x in (-38,0,38):
        a = math.atan(6.2*math.pi/69*cos(math.pi*x/69))
        s.add("lichtband_sockel",plate(15,4.5,.28,.8,"aluminium"),(x,office_curve(x),22.71),a)
        s.add("dach_oberlicht",plate(14.5,4.1,.45,.75,"glas_gelaender"),(x,office_curve(x),22.99),a)
    return s

def arch_point(side,y):
    rise = 1-(y/35.)**2
    return (side*(3.38-1.77*rise),y,-.16+13.48*rise)


def inclined_arch(side):
    # Durchgehender ovaler Stahlhohlkasten, mit kräftigeren Kämpfern am Widerlager.
    m = Mesh()
    rings = []
    for i in range(65):
        y = -35+70*i/64
        p = arch_point(side,y)
        tangent = unit(sub(arch_point(side,y+.01),arch_point(side,y-.01)))
        u = unit(cross((0,0,1),tangent))
        v = cross(tangent,u)
        r = abs(y/35)
        rings.append([tuple(p[j]+(.31+.12*r*r)*cos(k*TAU/12)*u[j]
                            +(.47+.18*r*r)*sin(k*TAU/12)*v[j] for j in range(3))
                      for k in range(12)])
    m.sweep(rings,"porzellan",smooth=True)
    return m


def bridge():
    s = Asset("bogenbruecke")
    s.add("gehdeck",plate(6,70,.33,.24,"teak",.035),(0,0,-.33))
    for side in (-1,1):
        s.add("brueckenkopf",plate(8.4,3.6,.46,.52,"kalkstein"),(0,side*36.8,-.46))
        s.add("widerlager",plate(8.1,3.35,1.94,.40,"beton"),(0,side*36.78,-2.4))
        s.box("laengstraeger",(side*2.65,0,-.52),(.34,70,.52),"porzellan",.06)
        s.add("bogen_stahl",inclined_arch(side))
        rail = Mesh()
        for height,r in ((1.30,.071),(.88,.022),(.62,.022),(.36,.022)):
            rail.rod((side*2.89,-38.4,height),(side*2.89,38.4,height),r,
                     "bronze" if height>1 else "stahl",10)
        s.add("brueckengelaender",rail)
        for j in range(-19,20):
            s.box("gelaenderpfosten",(side*2.89,j*2,.645),(.08,.115,1.29),"porzellan",.018)
        for j in range(-6,7):
            y = 5.*j
            upper = arch_point(side,y)
            lower = (side*3.16,y,-.25)
            m = Mesh()
            m.rod(lower,upper,.065,"stahl",8)
            m.rod(lower,(lower[0]+(upper[0]-lower[0])*.04,y,lower[2]+(upper[2]-lower[2])*.04),
                  .12,"aluminium",8)
            s.add("haenger",m)
    for j in range(-7,8):
        s.box("quertraeger",(0,j*5,-.41),(6.74,.22,.35),"porzellan",.06)
    for y in (-10,0,10):
        p,q = arch_point(-1,y),arch_point(1,y)
        brace = Mesh()
        brace.rod(p,q,.13,"porzellan",10)
        s.add("scheitelverband",brace)
    return s


@cache
def cafe_table():
    m = Mesh()
    m.rod((0,0,0),(0,0,.065),.27,"schatten",12)
    m.rod((0,0,.065),(0,0,.70),.058,"bronze")
    m.rod((0,0,.70),(0,0,.77),.55,"kalkstein",24)
    return m


@cache
def cafe_chair():
    m = Mesh()
    m.cuboid((0,0,.45),(.50,.51,.08),"teak",.03)
    m.cuboid((0,.242,.68),(.50,.062,.39),"polster",.024)
    for x in (-.18,.18):
        for y in (-.16,.16):
            m.rod((x*1.22,y*1.24,.018),(x,y,.43),.023,"bronze",6)
    return m


def seating(s,x,y,z,roof=False):
    s.add("bistrotisch",cafe_table(),(x,y,z),roof=roof)
    for j in range(3):
        a = j*TAU/3
        s.add("bistrostuhl",cafe_chair(),(x+.90*cos(a),y+.90*sin(a),z),a-math.pi/2,roof)


def glass_rail(s,a,b,z,roof):
    x,y = (a[0]+b[0])/2,(a[1]+b[1])/2
    length = math.dist(a,b)
    angle = math.atan2(b[1]-a[1],b[0]-a[0])
    s.box("terrasse_brustglas",(x,y,z+.56),(length,.045,1.08),"glas_gelaender",.012,angle,roof)
    s.box("terrasse_handlauf",(x,y,z+1.105),(length,.08,.075),"bronze",.022,angle,roof)
    for endpoint in (a,b):
        s.box("terrasse_klemmprofil",(*endpoint,z+.13),(.13,.13,.26),"aluminium",.02,angle,roof)


def pavilion():
    s = Asset("pavillon_glas")
    s.roof_origin = (-1.3,0,4.05)
    s.add("cafe_podest",plate(24,18,.20,1.6,"kalkstein"))
    s.add("cafe_fassade",curtain(16,10.4,3.85,.8,"glas_foyer",((0,2.6),)),(-1.3,0,.20))
    portal(s,-1.3,-5.215,.20,2.6)
    for x in (-8.75,-3.7,1.2,6.15):
        for y in (-4.8,4.8):
            s.box("cafe_rundstuetze",(x,y,2.125),(.19,.19,3.85),"bronze",.05)
    s.box("cafe_theke",(-5.8,1.05,.76),(4.75,.87,1.12),"eiche")
    s.box("thekenplatte",(-5.8,1.05,1.36),(4.95,1.01,.08),"kalkstein")
    s.box("espressomaschine",(-6.6,1.2,1.60),(.85,.45,.40),"aluminium")
    s.box("rueckbuffet",(-5.7,3.90,1.36),(5.1,.57,2.32),"eiche")
    for x,y in ((-6,-2.65),(.1,2.5),(3.8,1.55),(2.35,-2.55)):
        seating(s,x,y,.20)
    s.add("cafe_terrassendach",plate(17.6,11.65,.35,1.0),(-1.3,0,4.05),roof=True)
    s.add("cafe_terrassenholz",plate(17.2,11.25,.08,.86,"teak"),(-1.3,0,4.40),roof=True)
    for a,b in (((-9.3,-5.25),(6.95,-5.25)),((-9.3,5.25),(6.95,5.25)),
                ((-9.7,-4.9),(-9.7,4.9)),((7.10,-4.90),(7.10,2.55)),
                ((7.10,4.72),(7.10,5.0))):
        glass_rail(s,a,b,4.48,True)
    for x in (-8.,-2.):
        for y in (-3.7,3.65):
            s.box("pergola_stuetze",(x,y,5.77),(.16,.16,2.58),"bronze",roof=True)
        s.box("pergola_rahmen",(x,-.025,7.06),(.18,7.72,.18),"bronze",roof=True)
    for j in range(17):
        s.box("pergola_holzlamelle",(-5.,-3.84+j*.48,7.22),(6.72,.18,.24),"eiche",roof=True)
    for x,y in ((-5.8,-1.7),(-4,1.85),(1.6,-2.75),(3.3,2.18)):
        seating(s,x,y,4.48,True)
    for x in (-6.5,-1,4):
        s.add("terrassenpflanzung",planter(0),(x,4.62,4.48),roof=True)
    # Eine außenliegende Treppe führt neben der Ostfassade bis in die Lücke im Terrassengeländer.
    rise = (4.48-.20)/24
    run = .32
    for i in range(24):
        z = .20+(i+1)*rise
        s.box("treppenstufe",(8.32,-4.82+i*run,z-.085),(1.94,run+.013,.17),"kalkstein",.02)
    s.box("treppenpodest",(8.295,3.71,4.355),(1.99,2.02,.25),"kalkstein")
    stair = Mesh()
    for x in (7.47,9.17):
        stair.rod((x,-4.98,.24),(x,2.62,4.39),.104,"aluminium")
        stair.rod((x,-4.98,1.37),(x,2.62,5.52),.045,"bronze")
        for i in range(0,24,4):
            y,z = -4.82+i*run,.20+(i+1)*rise
            stair.rod((x,y,z),(x,y,z+1.02),.032,"stahl")
    s.add("treppe_wangen_handlauf",stair)
    glass_rail(s,(9.17,2.62),(9.17,4.72),4.48,False)
    glass_rail(s,(7.10,4.72),(9.17,4.72),4.48,False)
    return s


def buildings():
    return [twist_tower(),
            office_tower("turm_glas_1",(38,30),
                         ((0,0,33,24,10,3.5),(-2,1,27,20,5,3.5),(-4,2,20,15,3,9.5/3)),"glas_kuehl"),
            office_tower("turm_glas_2",(34,34),
                         ((0,0,28,28,12,3.5),(1,-1.7,23,23,6,3.5),(2,-3.5,17,18,3,3.5)),"glas_silber"),
            balcony_tower(),concert_hall(),curved_office(),bridge(),pavilion()]

def color(hexcode):
    srgb = [int(hexcode[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in srgb)+(1.,)


def calc(tree,operation,*inputs):
    node = tree.nodes.new("ShaderNodeMath")
    node.operation = operation
    for socket,value in zip(node.inputs,inputs):
        if isinstance(value,(float,int)):
            socket.default_value = value
        else:
            tree.links.new(value,socket)
    return node.outputs[0]


def mix(tree,factor,a,b):
    node = tree.nodes.new("ShaderNodeMixRGB")
    tree.links.new(factor,node.inputs[0])
    for i,value in enumerate((a,b),1):
        if isinstance(value,str):
            node.inputs[i].default_value = color(value)
        else:
            tree.links.new(value,node.inputs[i])
    return node.outputs[0]


def bump(tree,bsdf,value,strength,distance):
    node = tree.nodes.new("ShaderNodeBump")
    node.inputs["Strength"].default_value = strength
    node.inputs["Distance"].default_value = distance
    tree.links.new(value,node.inputs["Height"])
    tree.links.new(node.outputs["Normal"],bsdf.inputs["Normal"])


def glass_shader(key,tree,bsdf,transmission):
    bay,storey = FASSADE[key]
    uv = tree.nodes.new("ShaderNodeTexCoord").outputs["UV"]
    separate = tree.nodes.new("ShaderNodeSeparateXYZ")
    tree.links.new(uv,separate.inputs[0])
    u = calc(tree,"DIVIDE",separate.outputs["X"],bay)
    v = calc(tree,"DIVIDE",separate.outputs["Y"],storey)
    fu,fv = calc(tree,"FRACT",u),calc(tree,"FRACT",v)
    vertical = calc(tree,"MINIMUM",fu,calc(tree,"SUBTRACT",1,fu))
    horizontal = calc(tree,"MINIMUM",fv,calc(tree,"SUBTRACT",1,fv))
    frame = calc(tree,"MAXIMUM",calc(tree,"LESS_THAN",vertical,.020),
                 calc(tree,"LESS_THAN",horizontal,.015))
    # Leichte Abweichungen zwischen Scheiben und dunkle Brüstungszone hinter der Verglasung.
    cell = tree.nodes.new("ShaderNodeCombineXYZ")
    tree.links.new(calc(tree,"FLOOR",u),cell.inputs["X"])
    tree.links.new(calc(tree,"FLOOR",v),cell.inputs["Y"])
    noise = tree.nodes.new("ShaderNodeTexWhiteNoise")
    tree.links.new(cell.outputs[0],noise.inputs["Vector"])
    panes = mix(tree,noise.outputs["Value"],
                {"glas_kuehl":"648797","glas_silber":"789598","glas_foyer":"B5CECD"}[key],
                {"glas_kuehl":"91AFBA","glas_silber":"ACBDBD","glas_foyer":"CCE0DD"}[key])
    if key != "glas_foyer":
        panes = mix(tree,calc(tree,"LESS_THAN",fv,.165),panes,"637983")
    tree.links.new(mix(tree,frame,panes,"BDC4C2"),bsdf.inputs["Base Color"])
    clear = calc(tree,"SUBTRACT",1,frame)
    tree.links.new(calc(tree,"MULTIPLY",clear,transmission),bsdf.inputs["Transmission Weight"])
    tree.links.new(calc(tree,"MULTIPLY",frame,.72),bsdf.inputs["Metallic"])
    bump(tree,bsdf,frame,.19,.018)
    return clear


def material(bpy,key):
    hexcode,roughness,metal,transmission = PALETTE[key]
    mat = bpy.data.materials.new("design_"+key)
    mat.diffuse_color = color(hexcode)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Transmission Weight"].default_value = transmission
    bsdf.inputs["IOR"].default_value = 1.333 if key=="wasser" else 1.46
    clear = glass_shader(key,tree,bsdf,transmission) if key in FASSADE else None
    if key in ("glas_foyer","glas_gelaender"):
        # Dünne Scheiben: gerade Durchsicht ins Foyer, Fresnel-Glanz weiterhin über Principled.
        pair = tree.nodes.new("ShaderNodeMixShader")
        if clear is None:
            pair.inputs[0].default_value = .40
        else:
            tree.links.new(calc(tree,"MULTIPLY",clear,.54),pair.inputs[0])
        tree.links.new(bsdf.outputs["BSDF"],pair.inputs[1])
        tree.links.new(tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0],pair.inputs[2])
        tree.links.new(pair.outputs[0],tree.nodes.get("Material Output").inputs["Surface"])
    if key in ("kalkstein","beton","eiche","teak","wasser"):
        coords = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
        scale = tree.nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = {
            "eiche":(.9,25,13),"teak":(.65,28,15),"wasser":(1.3,4,.6)
        }.get(key,(12,12,12))
        tree.links.new(coords,scale.inputs[0])
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.
        noise.inputs["Detail"].default_value = 2.
        tree.links.new(scale.outputs["Vector"],noise.inputs["Vector"])
        bump(tree,bsdf,noise.outputs["Fac"],.18,.022 if key=="wasser" else .008)
        darker = {"eiche":"8E674C","teak":"99836B","kalkstein":"CEC8BC","beton":"9EA5A3"}
        if key in darker:
            tint = mix(tree,noise.outputs["Fac"],darker[key],hexcode)
            if key=="teak":
                axis = tree.nodes.new("ShaderNodeSeparateXYZ")
                tree.links.new(coords,axis.inputs[0])
                gap = calc(tree,"LESS_THAN",calc(tree,"FRACT",calc(tree,"DIVIDE",axis.outputs["Y"],.18)),.025)
                tint = mix(tree,gap,tint,"81725E")
            tree.links.new(tint,bsdf.inputs["Base Color"])
    return mat


def to_blender(bpy,assets):
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.
    scene.world = None
    mats = {key:material(bpy,key) for key in PALETTE}
    meshes = {}
    for s in assets:
        collection = bpy.data.collections.new(s.name)
        scene.collection.children.link(collection)
        roof = None
        if s.roof_origin is not None:
            roof = bpy.data.objects.new("dach_"+s.name,None)
            collection.objects.link(roof)
            roof.location = s.roof_origin
            roof["abnehmbar"] = True
        for p in s.parts:
            geom = p.mesh
            if geom not in meshes:
                data = bpy.data.meshes.new(p.name)
                data.from_pydata(geom.verts,[],geom.faces)
                keys = list(dict.fromkeys(geom.materials))
                for key in keys:
                    data.materials.append(mats[key])
                data.polygons.foreach_set("material_index",[keys.index(k) for k in geom.materials])
                data.polygons.foreach_set("use_smooth",geom.smooth)
                if any(geom.uv):
                    layer = data.uv_layers.new(name="Fassade_Meter")
                    values = []
                    for coords,face in zip(geom.uv,geom.faces):
                        for u,v in (coords or [(0.,0.)]*len(face)):
                            values.extend((u,v))
                    layer.uv.foreach_set("vector",values)
                data.update()
                meshes[geom] = data
            obj = bpy.data.objects.new(p.name,meshes[geom])
            collection.objects.link(obj)
            obj.rotation_euler.z = p.angle
            if p.roof:
                obj.parent = roof
                obj.location = sub(p.pos,s.roof_origin)
            else:
                obj.location = p.pos
    bpy.context.view_layer.update()


def atomic_save(bpy):
    bpy.ops.file.pack_all()
    with tempfile.TemporaryDirectory(prefix=".design-",dir=HERE) as temp:
        candidate = Path(temp)/BLEND.name
        status = bpy.ops.wm.save_as_mainfile(filepath=str(candidate),copy=True,compress=True)
        if "FINISHED" not in status or not candidate.is_file() or not candidate.stat().st_size:
            raise RuntimeError("Blender konnte die Bibliothek nicht schreiben.")
        os.replace(candidate,BLEND)


# Kamera auf der Südseite, unterschiedliche Blickrichtungen für die charakteristischen Silhouetten.
SHOTS = {
    "turm_dreh": ((.86,-1.42),24), "turm_glas_1": ((1.05,-1.25),28),
    "turm_glas_2": ((-.94,-1.30),27), "wohnturm_balkon": ((.94,-1.35),29),
    "kulturzentrum": ((.72,-1.62),34), "bueroriegel_design": ((.60,-1.54),36),
    "bogenbruecke": ((1.7,-.86),25), "pavillon_glas": ((.90,-1.25),35),
}


def previews(bpy,names,samples):
    from mathutils import Vector

    scene = bpy.context.scene
    helper = bpy.data.collections.new("_hilfe")
    scene.collection.children.link(helper)

    def put(name,data):
        obj = bpy.data.objects.new(name,data)
        helper.objects.link(obj)
        return obj

    def ground_strip(name,profile,mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x,y,z) for y,z in profile for x in (-1200,1200)],[],
                         [(i,i+1,i+3,i+2) for i in range(0,2*len(profile)-2,2)])
        mesh.materials.append(bpy.data.materials["design_"+mat])
        mesh.update()
        return put(name,mesh)

    cam = put("vorschaukamera",bpy.data.cameras.new("vorschaukamera"))
    cam.data.type = "ORTHO"
    cam.data.clip_end = 2000
    scene.camera = cam
    sun = put("vormittagssonne",bpy.data.lights.new("vormittagssonne","SUN"))
    sun.rotation_euler = Vector((.65,.52,-.96)).to_track_quat("-Z","Y").to_euler()
    sun.data.energy = 2.6
    sun.data.angle = radians(5)
    world = bpy.data.worlds.new("design_vorschauhimmel")
    scene.world = world
    world.use_nodes = True
    sky = world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    sky.sun_elevation = radians(40)
    sky.sun_rotation = radians(222)
    background = world.node_tree.nodes.get("Background")
    background.inputs["Strength"].default_value = .32
    world.node_tree.links.new(sky.outputs["Color"],background.inputs["Color"])
    floor = ground_strip("vorschau_grund",[(-1200,0),(1200,0)],"kalkstein")
    floor.location.z = -.025
    river = ground_strip("vorschau_fluss",[(-1200,0),(1200,0)],"wasser")
    river.location.z = -3.
    banks = [ground_strip("vorschau_ufer_nord",[(32.8,-4.1),(35.6,-.47),(1200,-.47)],"beton"),
             ground_strip("vorschau_ufer_sued",[(-1200,-.47),(-35.6,-.47),(-32.8,-4.1)],"beton")]
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x,scene.render.resolution_y = 1600,1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    out = HERE/"vorschau"
    out.mkdir(exist_ok=True)
    for name in names:
        xy,elevation = SHOTS[name]
        on_river = name=="bogenbruecke"
        floor.location.z = -4.1 if on_river else -.025
        for obj in [river,*banks]:
            obj.hide_render = not on_river
        for collection in scene.collection.children:
            collection.hide_render = collection.name not in (name,"_hilfe")
        direction = Vector((*xy,math.hypot(*xy)*math.tan(radians(elevation)))).normalized()
        rotation = (-direction).to_track_quat("-Z","Y")
        points = [rotation.inverted() @ (o.matrix_world @ Vector(v))
                  for o in bpy.data.collections[name].objects if o.type=="MESH" for v in o.bound_box]
        lo,hi = (Vector(tuple(fn(p[i] for p in points) for i in range(3))) for fn in (min,max))
        cam.data.ortho_scale = 1.14*max(hi.x-lo.x,1.6*(hi.y-lo.y))
        cam.location = rotation @ ((lo+hi)*.5)+direction*300
        cam.rotation_euler = rotation.to_euler()
        scene.render.filepath = str(out/(name+".png"))
        if "FINISHED" not in bpy.ops.render.render(write_still=True):
            raise RuntimeError("Cycles-Vorschau fehlgeschlagen: "+name)


def main():
    import bpy

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--nur-blend",action="store_true")
    parser.add_argument("--bilder",nargs="+",choices=SHOTS)
    parser.add_argument("--samples",type=int,default=48)
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if args.samples<1:
        parser.error("--samples muss positiv sein")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    to_blender(bpy,buildings())
    checks = runpy.run_path(str(HERE/"pruefen.py"))
    checks["check_blender"]()
    atomic_save(bpy)
    if not args.nur_blend:
        names = args.bilder or list(SHOTS)
        previews(bpy,names,args.samples)
        checks["check_images"](names)
    print("Bibliothek gespeichert:",BLEND,flush=True)


if __name__=="__main__":
    main()

