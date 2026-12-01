# Inhalt: Geometrie, Bausteine, Blender-Materialien, atomare Bibliothek und acht Cycles-Ansichten.
"""SCHÄFER Produktwelt | Sport, Bäder und Lochblecharchitektur (Blender 4.5 LTS).

Blender -b --factory-startup --python-exit-code 1 --python /…/freizeit.py
Nach -- optional: --nur-blend, --bilder <Bildname> …, --samples 48.
Alle Längen in Metern. Bauteilpositionen beziehen sich auf die Bodenmitte des jeweiligen Hauses.
"""
import argparse
import math
import os
import random
import runpy
import sys
import tempfile
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
BLEND = HERE / "freizeit.blend"
PI = math.pi
TAU = math.tau
cache = lru_cache(maxsize=None)

# sRGB, Metallic, Roughness. Die kurzen Schlüssel bezeichnen gemeinsam benutzte Materialien.
PALETTE = {
    "kalk": ("EAE5D8", 0, .76), "beton": ("B5B4AC", 0, .73),
    "estrich": ("AAA99F", 0, .7), "fuge": ("414A4D", .25, .5),
    "alu": ("C9D0CF", 1, .34), "graphit": ("4D585C", 1, .37),
    "falz": ("798A88", .76, .44), "dachhaut": ("AAB7B4", .35, .53),
    "spindgrau": ("C5C7C4", .25, .45), "blau": ("009FE3", .22, .4),
    "weiss": ("F2F1E8", 0, .47), "buche": ("C79567", 0, .45),
    "parkett": ("DDB581", 0, .49), "holz": ("A16F47", 0, .55),
    "glas": ("DAE9E7", 0, .13), "fenster": ("45626B", .35, .21),
    "wasser": ("B9E9E6", 0, .13), "kachel": ("82CECA", 0, .32),
    "beckenrand": ("E3E4D9", 0, .51), "bahn": ("254C63", 0, .35),
    "teal": ("29827D", .14, .4), "koralle": ("D96548", .1, .45),
    "ocker": ("E5B548", .08, .47), "weide": ("87A466", 0, .87),
    "blatt": ("567A52", 0, .83), "salbei": ("849368", 0, .85),
    "moos": ("688558", 0, .85), "erde": ("655546", 0, .88),
    "haut": ("C48E72", 0, .6), "haut_dunkel": ("92674E", 0, .63),
    "stoff": ("E6CFAC", 0, .71), "gummi": ("282F31", 0, .65),
    "stahlblech": ("ACBCBB", 1, .35), "asphalt": ("687075", 0, .83),
}

def sub(a, b):
    return tuple(x-y for x, y in zip(a, b))

def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

def unit(a):
    length = math.hypot(*a)
    return tuple(x / length for x in a)

class Mesh:
    """Kleine Verbundbauteile entstehen direkt als ein Mesh mit Material pro Fläche."""
    def __init__(self):
        self.verts, self.faces, self.materials = [], [], []

    def face(self, indices, material):
        self.faces.append(tuple(indices))
        self.materials.append(material)

    def rings(self, rings, mat, caps=True, end_material=None):
        """Gleich große Ringe, entgegen dem Uhrzeigersinn in Richtung der Achse."""
        offset = len(self.verts)
        n = len(rings[0])
        for ring in rings:
            self.verts.extend(ring)
        if caps:
            self.face(range(offset+n-1, offset-1, -1), mat)
        for row in range(len(rings)-1):
            for i in range(n):
                a = offset + row*n + i
                b = offset + row*n + (i+1) % n
                self.face((a, b, b+n, a+n), mat)
        if caps:
            top = offset + (len(rings)-1)*n
            self.face(range(top, top+n), end_material or mat)

    def box(self, center, size, material, bevel=.025):
        x, y, z = center
        w, d, h = (v/2 for v in size)
        b = min(bevel, w*.4, d*.4, h*.4)
        if b <= 0:
            rect = [(-w,-d), (w,-d), (w,d), (-w,d)]
            self.rings([[(x+a,y+c,z+t) for a,c in rect] for t in (-h,h)], material)
            return
        # Achteckprofil mit umlaufender Fase oben, unten und an den Stößen.
        rings = []
        for inset, level in ((b,-h),(0,-h+b),(0,h-b),(b,h)):
            a, c, k = w-inset, d-inset, b-inset*.6
            xy = [(-a+k,-c),(a-k,-c),(a,-c+k),(a,c-k),
                  (a-k,c),(-a+k,c),(-a,c-k),(-a,-c+k)]
            rings.append([(x+u,y+v,z+level) for u,v in xy])
        self.rings(rings, material)

    def rod(self, a, b, radius, mat, sides=10, end_radius=None):
        axis = unit(sub(b,a))
        ref = (1,0,0) if abs(axis[0]) < .8 else (0,1,0)
        u = unit(cross(axis,ref))
        v = cross(axis,u)
        rings = []
        for p,r in ((a,radius),(b,radius if end_radius is None else end_radius)):
            rings.append([tuple(p[j]+r*(math.cos(TAU*i/sides)*u[j]+math.sin(TAU*i/sides)*v[j])
                                for j in range(3)) for i in range(sides)])
        self.rings(rings,mat)

    def ellipsoid(self, center, size, mat, sides=12):
        x,y,z = center
        a,b,c = size
        rings = []
        for angle in (-84,-54,-24,12,46,78):
            t = math.radians(angle)
            rings.append([(x+a*math.cos(t)*math.cos(TAU*i/sides), y+b*math.cos(t)*math.sin(TAU*i/sides),
                           z+c*math.sin(t)) for i in range(sides)])
        self.rings(rings,mat)

@cache
def block(size, mat, bevel):
    m = Mesh()
    m.box((0,0,0),size,mat,bevel)
    return m

@dataclass
class Part:
    name: str
    mesh: object
    pos: tuple
    angle: float
    roof: object

class Building:
    def __init__(self, name):
        self.name = name
        self.parts = []
        self.roofs = {}

    def add(self, name, mesh, pos=(0,0,0), angle=0, roof=None):
        self.parts.append(Part(name,mesh,pos,angle,roof))

    def box(self, name, pos, size, mat, bevel=.025, angle=0, roof=None):
        self.add(name,block(tuple(round(v,7) for v in size),mat,bevel),pos,angle,roof)

    def roof(self, name, pos):
        self.roofs[name] = pos
        return name

@cache
def locker_body(cells):
    m = Mesh()
    w = cells*.30
    m.box((0,0,.07),(w-.04,.46,.14),"graphit",.008)
    m.box((0,0,1.01),(w,.5,1.76),"spindgrau",.009)
    return m

@cache
def locker_door(mat, short=False):
    # Lokaler Ursprung an der rechten Bandkante; Lochreihen, Schloss und Schild sitzen im Türblatt.
    m = Mesh()
    h = .334 if short else 1.715
    m.box((-.142,0,h/2),(.284,.021,h),mat,.004)
    for z in ((.035,) if short else (.12,h-.15)):
        for j in range(3):
            m.box((-.142,-.012,z+j*.022),(.168,.004,.008),"fuge",.001)
    m.rod((-.25,-.009,h*.51),(-.25,-.027,h*.51),.014,"graphit")
    m.box((-.142,-.013,h-.065),(.070,.005,.024),"weiss",.002)
    return m

@cache
def bench(length):
    m = Mesh()
    for y in (-.14,0,.14):
        m.box((0,y,.435),(length,.123,.055),"buche",.009)
    for x in (-length*.39,length*.39):
        for y in (-.14,.14):
            m.box((x,y,.20),(.05,.05,.4),"graphit",.003)
        m.box((x,0,.39),(.06,.39,.05),"graphit",.006)
    return m

def lockers(s,x,y,z,cells,short=False):
    tag = "schliessfach" if short else "spind"
    s.add(tag+"_korpus",locker_body(cells),(x,y,z))
    for i in range(cells):
        for j in range(5 if short else 1):
            mat = "blau" if ((i//2+j)%3 == 1 or short and j%3==0) else "spindgrau"
            p = (x+(i+1-cells/2)*.3-.008, y-.255, z+.145+j*.345)
            s.add("tuer_"+tag,locker_door(mat,short),p)
    if not short:
        s.add("sitzbank_buche",bench(cells*.3),(x,y-.76,z))

@cache
def glazing(width,height,divisions,clear):
    m = Mesh()
    m.box((0,.003,height/2),(width,.045,height),"glas" if clear else "fenster",.006)
    for i in range(divisions+1):
        m.box(((i/divisions-.5)*width,-.035,height/2),(.075,.115,height),"graphit",.009)
    for z in (.065,height*.75,height-.065):
        m.box((0,-.036,z),(width,.115,.095),"graphit",.008)
    return m

@cache
def roof_seams(width,depth):
    m=Mesh()
    m.box((0,0,.11),(width,depth,.22),"dachhaut",.045)
    count=math.ceil(width/1.10)
    for i in range(1,count):
        m.box(((i/count-.5)*width,0,.239),(.047,depth-.18,.042),"falz",.008)
    for sign in (-1,1):
        m.box((0,sign*(depth/2-.07),.19),(width,.14,.38),"alu")
        m.box((sign*(width/2-.07),0,.19),(.14,depth-.26,.38),"alu")
    return m

@cache
def clerestory(length):
    m=Mesh()
    # Asymmetrisches Sheddach mit erhöhtem Nordlichtband.
    yz=[(-1.5,0),(1.08,0),(1.08,1.08),(-1.5,.16)]
    # Ringe entlang x: im yz-Querschnitt gegen den Uhrzeigersinn.
    m.rings([[(x,y,z) for y,z in yz] for x in (-length/2,length/2)],"falz")
    m.box((0,1.10,.57),(length-.1,.05,.83),"fenster")
    for i in range(math.ceil(length/2)+1):
        x=-length/2+i*length/math.ceil(length/2)
        m.box((x,1.14,.57),(.08,.08,.95),"alu")
    return m

@cache
def plant_box(length):
    m=Mesh()
    m.box((0,0,.25),(length,.85,.5),"beton",.04)
    m.box((0,0,.5),(length-.12,.7,.04),"erde")
    for i in range(round(length/.48)):
        x=(i+.5)*length/round(length/.48)-length/2
        m.ellipsoid((x,.045*math.sin(i*2),.74),(.38,.30,.3+.08*math.cos(i)),
                    ("salbei","blatt","moos")[i%3],9)
    return m

def letter_sign(s, text, x, y, z, width, height):
    # Als Geometrie aufgebautes vertikales Fassadenschild; Text wird erst in Blender gesetzt.
    s.box("schriftblende",(x,y+.06,z),(width,.11,height),"teal",.026)
    s.add("inschrift",text,(x,y-.013,z))

def rack(s,x,y,z):
    m=Mesh()
    m.box((0,0,1),(.8,1.2,2),"graphit")
    m.box((0,-.606,1),(.71,.024,1.9),"gummi")
    for i in range(15):
        m.box((0,-.626,.25+i*.101),(.62,.035,.077),"fuge",.005)
        m.box((-.25,-.647,.25+i*.101),(.022,.008,.015),"blau",.001)
    s.add("netzwerkrack_haustechnik",m,(x,y,z))

def join_line(m, points, radius, mat, sides=8):
    for a,b in zip(points,points[1:]):
        m.rod(a,b,radius,mat,sides)

def strip(m, points, width, z, mat):
    # Flache durchgehende Farbspur. Die Winkelhalbierende schließt Fugen auch in Kurven.
    closed = points[0] == points[-1]
    pts = points[:-1] if closed else points
    offset=len(m.verts)
    for i,(x,y) in enumerate(pts):
        a=pts[i-1] if i or closed else pts[i]
        b=pts[(i+1)%len(pts)] if i+1<len(pts) or closed else pts[i]
        before = unit(sub((x,y),a)) if a!=(x,y) else unit(sub(b,(x,y)))
        after = unit(sub(b,(x,y))) if b!=(x,y) else before
        direction=unit(tuple(u+v for u,v in zip(before,after)))
        radius=width*.5/sum(u*v for u,v in zip(before,direction))
        dx,dy=-direction[1]*radius,direction[0]*radius
        m.verts.extend([(x+dx,y+dy,z),(x-dx,y-dy,z)])
    for i in range(len(pts) if closed else len(pts)-1):
        a=offset+i*2
        b=offset+((i+1)%len(pts))*2
        m.face((a,a+1,b+1,b),mat)

def rectangle(w,d,cx=0,cy=0):
    return [(cx-w/2,cy-d/2),(cx+w/2,cy-d/2),(cx+w/2,cy+d/2),
            (cx-w/2,cy+d/2),(cx-w/2,cy-d/2)]

def arc(cx,cy,r,a,b,n=40):
    pts=[(cx+r*math.cos(a+(b-a)*i/n),cy+r*math.sin(a+(b-a)*i/n)) for i in range(n+1)]
    if abs(abs(b-a)-TAU)<1e-8:
        pts[-1]=pts[0]
    return pts


@cache
def goal():
    # Vorderpfosten an der Torlinie; Netz nach hinten gespannt.
    m=Mesh()
    for y in (-1.5,1.5):
        for j in range(8):
            m.rod((0,y,j*.25),(0,y,(j+1)*.25),.051,"koralle" if j%2 else "weiss")
        join_line(m,[(0,y,2),(-.77,y,1.8),(-1.05,y,.04),(0,y,.04)],.028,"alu")
    for i in range(12):
        m.rod((0,-1.5+i*.25,2),(0,-1.5+(i+1)*.25,2),.051,"weiss" if i%2 else "koralle")
    for i in range(17):
        y=-1.5+i*3/16
        join_line(m,[(0,y,2),(-.77,y,1.8),(-1.05,y,.05)],.009,"stoff",6)
    for j in range(10):
        z=.06+j*.19
        x=-1.05+.28*z/1.8
        m.rod((x,-1.5,z),(x,1.5,z),.009,"stoff",6)
    return m

@cache
def basket():
    m=Mesh()
    join_line(m,[(-2.0,0,4.65),(-.25,0,3.8),(0,0,3.8)],.075,"graphit")
    m.box((0,0,3.61),(.09,1.8,1.05),"weiss",.022)
    for y in (-.3,.3):
        m.box((.055,y,3.48),(.015,.045,.42),"koralle",.004)
    for z in (3.28,3.68):
        m.box((.055,0,z),(.015,.64,.04),"koralle",.004)
    pts=arc(.32,0,.235,0,TAU,28)
    join_line(m,[(x,y,3.05) for x,y in pts],.022,"koralle",8)
    m.box((.10,0,3.05),(.20,.13,.055),"koralle")
    for i in range(12):
        t=i*TAU/12
        for delta in (-.32,.32):
            m.rod((.32+.235*math.cos(t),.235*math.sin(t),3.05),
                  (.32+.15*math.cos(t+delta),.15*math.sin(t+delta),2.69),.009,"weiss",6)
    return m

@cache
def acoustic_panel():
    m=Mesh()
    m.box((0,0,0),(2.62,.06,1.48),"holz",.014)
    for i in range(13):
        m.box(((i-6)*.194,-.04,0),(.15,.047,1.44),"buche",.007)
    return m

def sporthalle():
    s=Building("sporthalle")
    deck=.22
    s.box("sohle_halle",(0,6,deck/2),(45,28,deck),"parkett",.035)
    s.box("sohle_umkleide",(0,-14,deck/2),(45,12,deck),"beckenrand")
    lines=Mesh()
    strip(lines,rectangle(40,20),.085,.008,"weiss")
    strip(lines,[(0,-10),(0,10)],.075,.008,"weiss")
    # Sechs-Meter-Raum aus geradem Mittelstück und zwei Viertelkreisen.
    for sign in (-1,1):
        left=arc(-20,-1.5,6,-PI/2,0,20)+arc(-20,1.5,6,0,PI/2,20)
        strip(lines,[(sign*x,y) for x,y in left],.085,.009,"weiss")
    strip(lines,rectangle(28,15),.068,.012,"koralle")
    strip(lines,arc(0,0,1.8,0,TAU),.075,.013,"koralle")
    for x in (-12.8,12.8):
        strip(lines,[(x,-2.45),(x*.62,-2.45),(x*.62,2.45),(x,2.45)],.075,.012,"koralle")
    for sign in (-1,1):
        curve=arc(-12.48,0,6.25,-1.40,1.40,44)
        longshot=[(-14,curve[0][1])]+curve+[(-14,curve[-1][1])]
        strip(lines,[(sign*x,y) for x,y in longshot],.068,.014,"koralle")
        stripe=arc(-7.94,0,1.80,-PI/2,PI/2,24)
        strip(lines,[(sign*x,y) for x,y in stripe],.068,.014,"koralle")
    for x in (-13.5,0,13.5):
        strip(lines,rectangle(9,18,x),.060,.018,"teal")
        for y in (-3,0,3):
            strip(lines,[(x-4.5,y),(x+4.5,y)],.06,.018,"teal")
    s.add("spielfeldlinien_dreifeld",lines,(0,6,deck))
    # Hallenschale mit Holz-Prallwand und einer durchgehenden Tageslichtzone.
    for x in (-22.36,22.36):
        s.box("stirnwand_prallschutz",(x,6,2.55),(.28,28,5.1),"buche")
        s.add("stirnwand_oberlicht",glazing(27.9,4.08,9,True),(x,6,5.10),PI/2)
    s.box("nordwand_sockel",(0,19.85,2.54),(45,.30,5.08),"holz")
    for i in range(15):
        s.add("akustikfeld_halle",acoustic_panel(),((i-7)*2.86,19.67,3.68))
    s.add("nordwand_lichtband",glazing(44.9,4.1,15,True),(0,19.83,5.08))
    for x in (-21,-14,-7,0,7,14,21):
        s.box("hallenstuetze",(x,19.53,4.59),(.26,.39,9.18),"buche")
    for x,angle in ((-20,0),(20,PI)):
        s.add("handballtor",goal(),(x,6,deck),angle)
        base_x=x*.64
        s.add("basketballkorb",basket(),(base_x,6,deck),angle)
        support=Mesh()
        support.box((-2.03,0,.22),(1.15,1.27,.44),"teal",.07)
        support.rod((-2.03,0,.36),(-2.03,0,4.65),.094,"graphit")
        s.add("korb_mobilgestell",support,(base_x,6,deck),angle)
    for x in (-13.5,0,13.5):
        for y,angle in ((-5.96,PI/2),(17.96,-PI/2)):
            s.add("basketballkorb_quer",basket(),(x,y,deck),angle)
    # Foyer im Westen, vier Umkleiden; der durchgehende Flur hat freie Türöffnungen.
    for x in (-15.5,-7,1.5,10,18.5):
        s.box("trennwand_zur_halle",(x,-7.94,1.77),(6.20,.28,3.54),"kalk")
    s.add("hallenfenster_zum_foyer",glazing(44.8,5.52,15,True),(0,-7.95,3.6))
    for x in (-22.36,22.36):
        s.box("umkleide_stirnwand",(x,-14,1.84),(.28,12,3.68),"kalk")
    s.box("umkleide_suedwand",(5.2,-19.85,1.13),(34.5,.30,2.26),"kalk")
    s.add("umkleide_fensterband",glazing(34.4,1.36,14,True),(5.2,-19.85,2.26))
    for x in (-20.77,-13.54):
        s.add("foyer_verglasung",glazing(3.13,3.45,2,True),(x,-19.84,deck))
    s.add("eingangsportal_sport",glazing(4.06,2.66,2,True),(-17.15,-19.87,deck))
    for x in (-17.42,-16.88):
        s.box("foyer_stossgriff",(x,-19.97,1.25),(.04,.07,.65),"alu",.012)
    for i in range(4):
        x=-11.9+i*8.55
        s.box("umkleide_schamwand",(x,-15.48,1.38),(.15,8.3,2.32),"kalk")
        for y in (-17.5,-13.2):
            lockers(s,x+4.23,y,deck,20)
    lockers(s,-17.25,-11.2,deck,20,short=True)
    s.add("foyer_sitzbank",bench(3.2),(-17.4,-15.4,deck))
    rack(s,-21.3,-9.1,deck)
    rh=s.roof("dach_halle",(0,6,9.18))
    ru=s.roof("dach_umkleide",(0,-14,3.70))
    s.add("dachhaut_halle",roof_seams(45.2,28.2),(0,6,9.18),roof=rh)
    for y in (-2.2,6,14.2):
        s.add("sheds_halle",clerestory(36),(0,y,9.44),roof=rh)
    for x in (-18,-12,-6,0,6,12,18):
        s.box("brettschichtbinder",(x,6,8.91),(.28,27.8,.54),"buche",roof=rh)
    for x in (-6.75,6.75):
        s.box("trennvorhang_schiene",(x,6,8.61),(.15,27.15,.16),"graphit",roof=rh)
        s.box("trennvorhang_gerafft",(x,6,8.42),(.32,27.04,.32),"bahn",.09,roof=rh)
    s.add("dachhaut_umkleide",roof_seams(45.2,12.1),(0,-14,3.70),roof=ru)
    letter_sign(s,"SPORTHALLE",-17.15,-20.03,3.10,8.0,.66)
    return s

def deck_with_pools(s, bounds, holes, height, material, name):
    """Rechteckige Aussparungen lassen Bodenfliesen und Bahnbalken durchs Wasser sehen."""
    xmin,xmax,ymin,ymax=bounds
    xs=sorted({xmin,xmax,*(v for x,y,w,d in holes for v in (x-w/2,x+w/2))})
    ys=sorted({ymin,ymax,*(v for x,y,w,d in holes for v in (y-d/2,y+d/2))})
    for a,b in zip(xs,xs[1:]):
        for c,d in zip(ys,ys[1:]):
            x,y=(a+b)/2,(c+d)/2
            if not any(abs(x-p)<w/2 and abs(y-q)<v/2 for p,q,w,v in holes):
                s.box(name,(x,y,height/2),(b-a,d-c,height),material,0)

@cache
def lane_float(length):
    m=Mesh()
    count=round(length/.4)
    delta=length/count
    m.rod((-length/2,0,0),(length/2,0,0),.024,"stoff",6)
    for i in range(count):
        x=-length/2+i*delta
        mat="koralle" if min(i,count-1-i)*delta<4.9 else ("bahn" if i//4%2 else "weiss")
        m.rod((x+.025,0,0),(x+delta-.025,0,0),.068,mat,10)
    return m

@cache
def starting_block():
    m=Mesh()
    m.box((0,0,.24),(.45,.45,.48),"alu")
    m.box((0,0,.52),(.77,.62,.11),"beckenrand")
    m.box((0,0,.587),(.73,.58,.028),"teal",.008)
    return m

@cache
def pool_ladder():
    m=Mesh()
    for x in (-.22,.22):
        pts=[(x,.38,.01),(x,.38,.53),(x,.28,.68),(x,.09,.68),(x,-.10,.50),(x,-.10,-.85)]
        join_line(m,pts,.031,"alu")
    for z in (-.64,-.36,-.08,.2):
        m.rod((-.22,-.1,z),(.22,-.1,z),.034,"alu")
    return m

@cache
def lifebuoy():
    m=Mesh()
    m.box((0,.14,.94),(.10,.10,1.88),"alu")
    m.box((0,.08,1.55),(.59,.07,.68),"teal",.04)
    for i in range(32):
        t=i*TAU/32
        u=(i+1)*TAU/32
        m.rod((.225*math.cos(t),0,1.57+.225*math.sin(t)),
              (.225*math.cos(u),0,1.57+.225*math.sin(u)),
              .067,"koralle" if i%8<5 else "weiss",8)
    return m

def pool(s,spec,grade,lanes=0,shallow=False,tag="becken"):
    x,y,w,d=spec
    bottom=grade-(.76 if shallow else grade-.12)
    s.box(tag+"_sohle",(x,y,bottom/2),(w,d,bottom),"kachel",0)
    # Vier Beckenwände mit Einfassung oben; Wasser liegt knapp unter dem Umgang.
    for side in (-1,1):
        s.box(tag+"_wand",(x,y+side*(d/2-.05),(grade+bottom)/2),(w,.1,grade-bottom),"kachel",.008)
        s.box(tag+"_wand",(x+side*(w/2-.05),y,(grade+bottom)/2),(.1,d,grade-bottom),"kachel",.008)
        s.box(tag+"_rand",(x,y+side*(d/2+.13),grade+.03),(w+.55,.28,.06),"weiss",.012)
        s.box(tag+"_rand",(x+side*(w/2+.13),y,grade+.03),(.28,d,.06),"weiss",.012)
    water=grade-.11
    s.box(tag+"_wasser",(x,y,(water+bottom+.032)/2),(w-.195,d-.195,water-bottom-.032),"wasser",.009)
    if lanes:
        for i in range(lanes):
            cy=y-d/2+(i+.5)*d/lanes
            s.box("bahnbalken",(x,cy,bottom+.012),(w-2,.17,.021),"bahn",0)
            for sign in (-1,1):
                s.box("wendemarkierung",(x+sign*(w/2-1),cy,bottom+.014),(.17,1.22,.022),"bahn",0)
            s.add("startblock",starting_block(),(x-w/2-.8,cy,grade))
        for i in range(1,lanes):
            s.add("bahnenleine",lane_float(w-.2),(x,y-d/2+i*d/lanes,water+.024))
    else:
        for i in range(3):
            h=(grade-bottom)*(3-i)/4
            s.box("beckenstufe",(x-w/2+.29+i*.46,y,(bottom+h/2)),(.46,d-.24,h),"beckenrand")
    s.add("rettungsring",lifebuoy(),(x+w/2+.9,y+d*.39,grade))
    for dx in (-w*.34,w*.34):
        s.add("beckenleiter",pool_ladder(),(x+dx,y+d/2,grade))

def slide(s,x,y,z):
    # Offene GFK-Halbschale auf einem geschwungenen Grundriss bis über das Lehrbecken.
    m=Mesh()
    n,k=38,12
    for i in range(n+1):
        t=i/n
        cx=3.25*math.sin(PI*t)
        cy=6.8*t
        cz=2.85*(1-(3*t*t-2*t*t*t))+.13
        dx,dy=3.25*PI*math.cos(PI*t),6.8
        scale=math.hypot(dx,dy)
        for j in range(k+1):
            a=PI*j/k
            side=.55*math.cos(a)
            m.verts.append((cx+side*dy/scale,cy-side*dx/scale,cz+.55*(1-math.sin(a))))
    for i in range(n):
        for j in range(k):
            a=i*(k+1)+j
            m.face((a,a+k+1,a+k+2,a+1),"koralle")
    for t in (.18,.48,.75):
        h=2.85*(1-(3*t*t-2*t*t*t))+.10
        px,py=3.25*math.sin(PI*t),6.8*t
        m.rod((px,py,0),(px,py,h),.08,"alu")
    m.box((0,-.72,2.90),(1.38,1.5,.15),"teal")
    for side in (-.56,.56):
        join_line(m,[(side,-3.60,1.05),(side,-1.38,3.95),(side,-.15,3.95),(side,-.15,3.0)],.04,"alu")
    for i in range(12):
        m.box((0,-3.5+i*.186,(i+1)*.235),(1.02,.27,.07),"teal")
    m.rod((0,-1.1,0),(0,-1.1,2.83),.11,"alu")
    s.add("rutsche_wellenbahn",m,(x,y,z))

@cache
def bad_roof():
    """Flaches Tonnendach mit zwei echten Glasbändern und gefassten Stirnseiten."""
    m=Mesh()
    radius_y=17.65
    def crown(y):
        return .17+1.55*(1-(y/radius_y)**2)
    for row in range(24):
        a=radius_y*(row/12-1)
        b=radius_y*((row+1)/12-1)
        for left,right in ((-30.15,-24.1),(-24.1,24.1),(24.1,30.15)):
            glazing_band=(row in (7,8,15,16) and left==-24.1)
            section=[(a,crown(a)-.16),(b,crown(b)-.16),(b,crown(b)),(a,crown(a))]
            m.rings([[(x,y,z) for y,z in section] for x in (left,right)],
                    "glas" if glazing_band else "falz")
        for x in (-30.03,30.03):
            section=[(a,-.02),(b,-.02),(b,crown(b)-.11),(a,crown(a)-.11)]
            m.rings([[(xx,y,z) for y,z in section] for xx in (x-.065,x+.065)],"teal")
    for x in range(-30,31,3):
        join_line(m,[(x,y,crown(y)+.018) for y in [radius_y*(k/12-1) for k in range(25)]],
                  .037,"alu",7)
    for y in (-17.57,17.57):
        m.box((0,y,.09),(60.28,.16,.26),"alu")
    return m

@cache
def curved_beam():
    m=Mesh()
    for i in range(14):
        a=17.46*(i/7-1)
        b=17.46*((i+1)/7-1)
        def h(y):
            return 1.55*(1-(y/17.65)**2)-.01
        profile=[(a,h(a)-.46),(b,h(b)-.46),(b,h(b)),(a,h(a))]
        m.rings([[(x,y,z) for y,z in profile] for x in (-.17,.17)],"buche")
    return m

def schwimmbad():
    s=Building("schwimmbad")
    grade=1.55
    lap=(-11.0,4.7,25,12.5)
    learn=(15.6,5.4,14,8)
    zugang=(16.25,-16.05,27.5,2.90)
    deck_with_pools(s,(-30,30,-17.5,17.5),[lap,learn,zugang],grade,"beckenrand","beckenumgang")
    # Eine 25-m-Rampe am zurückgesetzten Eingang überbrückt das erhöhte Beckenniveau.
    eingang=Mesh()
    for x,top in ((2.5,.055),(27.5,grade)):
        eingang.verts.extend([(x,-17.5,0),(x,-14.6,0),(x,-14.6,top),(x,-17.5,top)])
    for f in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
        eingang.face(f,"beton")
    for x in (2.8,7.5,12.5,17.5,22.5,27.4):
        h=.055+(grade-.055)*(x-2.5)/25
        eingang.rod((x,-17.38,h),(x,-17.38,h+.92),.032,"alu")
    eingang.rod((2.8,-17.38,.995),(27.4,-17.38,grade+.915),.043,"alu")
    s.add("zugangsrampe_bad",eingang)
    s.box("podest_bad",(28.75,-16.05,grade/2),(2.5,2.9,grade),"beton",.01)
    pool(s,lap,grade,5,tag="sportbecken_25m")
    pool(s,learn,grade,shallow=True,tag="lehrbecken")
    slide(s,15,-4.1,grade)
    s.add("glasfront_sued",glazing(32.36,6.85,11,True),(-13.68,-17.36,grade))
    s.add("glasfront_sued_loggia",glazing(24.5,6.85,8,True),(14.75,-14.56,grade))
    s.add("eingangsportal_bad",glazing(2.95,2.80,2,True),(28.5,-14.56,grade))
    s.add("oberlicht_portal",glazing(2.95,4.05,1,True),(28.5,-14.56,grade+2.8))
    s.add("glasfront_ruecksprung",glazing(2.8,6.85,1,True),(2.5,-15.97,grade),PI/2)
    s.box("eingangsfries",(16.25,-17.30,7.29),(27.5,.24,.91),"teal")
    s.add("glasfront_west",glazing(34.72,6.85,11,True),(-29.86,0,grade),PI/2)
    s.box("wand_nord",(0,17.38,4.20),(60,.24,8.40),"kalk")
    s.box("wand_ost",(29.88,0,4.20),(.24,35,8.40),"kalk")
    for x in (-27,-18,-9,0,9,18,27):
        s.box("leimholzstuetze",(x,-17.06,4.95),(.36,.44,6.8),"buche")
        s.box("wandpfeiler",(x,17.02,4.95),(.33,.5,6.8),"buche")
    # Niedrige Raumkronen erlauben mit abgenommenem Dach einen Blick in die Umkleiden.
    for x in (-28.1,-19,-9.9,-.8):
        s.box("umkleide_trennwand",(x,-11.45,grade+1.29),(.17,6.5,2.58),"kalk")
        lockers(s,x+4.29,-9.05,grade,21)
        lockers(s,x+4.29,-12.2,grade,21)
        s.box("umkleide_rueckwand",(x+3.4,-7.83,grade+1.29),(6.8,.17,2.58),"kalk")
    s.box("umkleide_abschluss",(8.13,-11.45,grade+1.29),(.17,6.5,2.58),"kalk")
    for x in (-23,-15,-7,1,9,17,25):
        s.add("sitzbank_beckenumgang",bench(3.0),(x,14.7,grade))
    for x in (-19,-3,13):
        s.add("pflanztrog_ruhezonen",plant_box(2.65),(x,15.35,grade))
    for y in (3,7,11):
        s.add("sitzbank_lehrbecken",bench(2.4),(26.4,y,grade),PI/2)
    s.add("empfangstresen",block((3.75,.87,1.02),"buche",.03),(23.2,-12,grade+.51))
    letter_sign(s,"HALLENBAD",20.5,-17.49,7.29,9,.85)
    rh=s.roof("dach_hallenbad",(0,0,8.43))
    s.add("dachhaut_bad",bad_roof(),(0,0,8.43),roof=rh)
    for x in range(-27,28,6):
        s.add("dachbinder_bad",curved_beam(),(x,0,8.43),roof=rh)
    return s


@cache
def tree(variant):
    m=Mesh()
    m.rod((0,0,.02),(0,0,3.3),.17,"holz",10,.10)
    for i in range(5):
        t=(i*2.4+variant)
        x,y=math.cos(t)*.98,math.sin(t)*.98
        z=3.1+.23*i
        m.rod((0,0,1.9+i*.13),(x,y,z),.078,"holz",8,.036)
        m.ellipsoid((x,y,z+.55),(1.55,1.38,1.70),("moos","blatt","salbei")[(variant+i//3)%3],13)
    return m

@cache
def parasol(mat):
    m=Mesh()
    m.rod((0,0,.05),(0,0,2.82),.043,"alu")
    m.rod((0,0,0),(0,0,.105),.38,"beton")
    # Acht Stoffbahnen mit leicht herabhängenden Spitzen und Rippen auf der Unterseite.
    for i in range(8):
        t=i*TAU/8
        def edge(a,r,z):
            return (r*math.cos(a),r*math.sin(a),z)
        base=len(m.verts)
        m.verts.extend([(0,0,2.82),edge(t,1.7,2.19),edge(t+PI/8,1.55,2.22),edge(t+PI/4,1.7,2.19)])
        m.face((base,base+1,base+2,base+3),mat if i%2 else "stoff")
        m.rod((0,0,2.78),edge(t,1.7,2.17),.014,"alu",6)
    return m

@cache
def person(variant):
    m=Mesh()
    skin=("haut","haut_dunkel")[variant%2]
    suit=("teal","koralle","bahn")[variant]
    for sign in (-1,1):
        ankle=(sign*.105,sign*.075,.075)
        knee=(sign*.105,-.055,.48)
        join_line(m,[ankle,knee,(sign*.093,0,.86)],.071,skin)
        m.ellipsoid((ankle[0],ankle[1]-.055,.065),(.08,.135,.063),skin,8)
        shoulder=(sign*.185,0,1.37)
        elbow=(sign*.26,-.01,1.1)
        hand=(sign*.25,-.08,.895)
        join_line(m,[shoulder,elbow,hand],.053,skin)
    m.ellipsoid((0,0,1.13),(.209,.142,.33),skin)
    m.ellipsoid((0,0,.889),(.188,.145,.165),suit)
    if variant==1:
        m.ellipsoid((0,-.002,1.21),(.206,.146,.172),suit)
    m.rod((0,0,1.39),(0,0,1.51),.081,skin)
    m.ellipsoid((0,0,1.61),(.12,.125,.155),skin)
    m.ellipsoid((0,.018,1.70),(.122,.123,.083),"holz" if variant%2 else "fuge")
    return m

@cache
def towel(mat):
    m=Mesh()
    m.box((0,0,.018),(.85,1.8,.036),mat,.008)
    for sign in (-1,1):
        for j in (0,1):
            m.box((0,sign*(.69+j*.085),.039),(.84,.036,.008),"weiss",0)
    return m

def diving_tower(s,x,y,z):
    m=Mesh()
    m.box((-1.35,0,2.45),(.72,1.58,4.9),"beton",.075)
    for height,length,dy in ((2.55,3.15,-.80),(5,4.15,.36)):
        m.box((length/2-1.92,dy,height),(length,1.55,.25),"kalk",.055)
        m.box((length-2.12,dy,height+.14),(.42,1.48,.052),"teal",.012)
        for side in (-.69,.69):
            m.rod((-1.88,dy+side,height+1.13),(-.05,dy+side,height+1.13),.034,"alu")
            for xx in (-1.8,-.09):
                m.rod((xx,dy+side,height+.12),(xx,dy+side,height+1.15),.036,"alu")
    for yy in (-.25,.25):
        m.rod((-2.02,yy,.13),(-2.02,yy,5.8),.043,"alu")
    for i in range(18):
        m.rod((-2.02,-.25,.26+i*.27),(-2.02,.25,.26+i*.27),.029,"alu")
    s.add("sprungturm",m,(x,y,z))

def freibad():
    s=Building("freibad")
    grade=1.55
    lap=(-19,10,50,20)
    learn=(28,9,21,13)
    dive=(-36,-15,14,12)
    # Rasenkante läuft als Böschung bis auf Stadtniveau aus. Der Plattenbelag umschließt alle Becken.
    inner=(-57,57,-37,37)
    edge=Mesh()
    edge.rings([[(-60,-40,0),(60,-40,0),(60,40,0),(-60,40,0)],
                [(-57,-37,grade),(57,-37,grade),(57,37,grade),(-57,37,grade)]],
               "weide",caps=False)
    s.add("boeschung_liegewiese",edge)
    aprons=[(lap[0],lap[1],57,26),(learn[0],learn[1],27,19),(dive[0],dive[1],21,18)]
    deck_with_pools(s,inner,aprons,grade,"weide","liegewiese")
    for spec,(x,y,w,d) in zip((lap,learn,dive),aprons):
        deck_with_pools(s,(x-w/2,x+w/2,y-d/2,y+d/2),[spec],grade,"beckenrand","beckenumgang_frei")
    pool(s,lap,grade,8,tag="sportbecken_50m")
    pool(s,learn,grade,shallow=True,tag="nichtschwimmer")
    pool(s,dive,grade,tag="sprungbecken")
    diving_tower(s,-43.1,-15,grade)
    # Helle Wege verbinden den südlichen Zugang, die Beckenumgänge und die Kioskterrasse.
    s.box("promenade",(11.9,-13.6,grade+.018),(2.7,46.8,.036),"stoff",.009)
    s.box("querweg",(.8,-4.72,grade+.039),(56.5,1.95,.036),"stoff",.009)
    s.box("weg_zum_kiosk",(29.53,-11.6,grade+.018),(2.05,14.1,.036),"stoff",.009)
    s.box("kioskterrasse",(34,-27.1,grade+.027),(17,16.7,.054),"beckenrand",.015)
    for x in range(-46,49,12):
        s.add("baum_liegewiese",tree((x+46)//12%3),(x,32.4,grade))
    for i,y in enumerate((-28,-12,4,21)):
        s.add("baum_liegewiese",tree(i%3),(52,y,grade))
    for x in (-49,-41,-33,-25,-17,-9,-1,7,15,23,31,39):
        s.add("sitzbank_liegewiese",bench(2.8),(x,27,grade))
    # Kleine Gruppen halten Zugänge, Sprungzone und Wege frei.
    rng=random.Random(4605)
    for i,(x,y) in enumerate([(-15,-15),(-4,-24),(5,-11),(17,-20),(-18,-29),
                                (37,-8),(43,24),(3,26),(-40,26),(25,26)]):
        s.add("sonnenschirm",parasol(("teal","koralle","ocker")[i%3]),(x,y,grade),i*.38)
        for j,(dx,dy) in enumerate(((2.25,.5),(-1.85,-1.3))):
            s.add("handtuch",towel(("teal","koralle","ocker","bahn")[(i+j)%4]),
                  (x+dx,y+dy,grade),rng.uniform(-.5,.5))
        s.add("badegast",person(i%3),(x+.85,y-1.55,grade),rng.uniform(-PI,PI))
    for i in range(7):
        s.add("badegast",person(i%3),(-42+i*7,22.4,grade),rng.uniform(-PI,PI))
    s.box("kiosk",(34,-24,grade+1.53),(10,5.5,3.06),"holz",.06)
    s.box("kiosk_ausgabe",(34,-26.78,grade+1.62),(6.4,.065,1.42),"fenster")
    s.box("kiosk_theke",(34,-27.08,grade+.98),(6.8,.70,.13),"buche")
    s.box("kiosk_flugdach",(34,-24.7,grade+3.17),(11.4,8.1,.23),"teal",.06)
    letter_sign(s,"KIOSK",34,-26.8,grade+2.64,4.0,.53)
    for x in (28,34,40):
        s.add("picknick_sitzbank",bench(2.40),(x,-31.6,grade))
        s.add("picknick_sitzbank",bench(2.40),(x,-33.3,grade))
        s.box("picknick_tischplatte",(x,-32.45,grade+.75),(2.52,.85,.11),"buche")
        for dx in (-.88,.88):
            s.box("tischfuss",(x+dx,-32.45,grade+.36),(.09,.55,.72),"graphit")
    return s

@cache
def perforated(width,height,mat):
    """Beidseitige gefasste Aluplatte. Die Zwischenstege benachbarter Zellen teilen Kanten."""
    m=Mesh()
    lookup={}
    def vertex(x,y,z):
        key=(round(x,7),round(y,7),round(z,7))
        if key not in lookup:
            lookup[key]=len(m.verts)
            m.verts.append(key)
        return lookup[key]
    nc,nr=round(width/.165),round(height/.165)
    pitch_x,pitch_z=width/nc,height/nr
    radius=min(pitch_x,pitch_z)*.341
    for j in range(nr):
        for i in range(nc):
            x=-width/2+(i+.5)*pitch_x
            z=(j+.5)*pitch_z
            outer,inner,back,hole=[],[],[],[]
            for k in range(12):
                t=PI/4+k*TAU/12
                u,v=math.cos(t),math.sin(t)
                r=max(abs(u),abs(v))
                a,c=x+u/r*pitch_x/2,z+v/r*pitch_z/2
                outer.append(vertex(a,0,c))
                back.append(vertex(a,.014,c))
                inner.append(vertex(x+u*radius,0,z+v*radius))
                hole.append(vertex(x+u*radius,.014,z+v*radius))
            for k in range(12):
                n=(k+1)%12
                m.face((outer[k],outer[n],inner[n],inner[k]),mat)
                m.face((back[n],back[k],hole[k],hole[n]),mat)
                m.face((inner[k],inner[n],hole[n],hole[k]),mat)
                a,b=m.verts[outer[k]],m.verts[outer[n]]
                on_edge=(a[0]==b[0] and abs(abs(a[0])-width/2)<1e-6 or
                         a[2]==b[2] and (abs(a[2])<1e-6 or abs(a[2]-height)<1e-6))
                if on_edge:
                    m.face((outer[n],outer[k],back[k],back[n]),mat)
    return m

@cache
def terrace_chair():
    m=Mesh()
    m.box((0,0,.43),(.57,.56,.075),"buche")
    m.box((0,.245,.67),(.57,.065,.46),"buche")
    for x in (-.235,.235):
        for y in (-.22,.22):
            m.rod((x,y,0),(x,y,.41),.025,"graphit")
    return m

def wohnhaus():
    s=Building("wohnhaus_lochblech")
    s.box("sockel_wohnen",(0,0,.13),(40,16,.26),"beton",.04)
    storey=3.08
    for level in range(5):
        z=.26+level*storey
        s.box("geschossdecke",(0,.98,z+.105),(39.9,13.98,.21),"kalk",.045)
        s.box("wohnungskern",(0,1.96,z+1.55),(39.60,11.94,3.00),"kalk",.03)
        for sign in (-1,1):
            for y in (-1.5,3.85):
                s.add("fenster_giebel",glazing(2.84,1.98,2,False),
                      (sign*19.825,y,z+.64),sign*PI/2)
        for i,x in enumerate((-16.2,-9.72,-3.24,3.24,9.72,16.2)):
            if level==0 and i==2:
                s.add("eingangsportal_sued",glazing(4.9,2.75,4,False),(x,-4.065,z+.10))
                for side in (-1,1):
                    s.box("eingangslaibung",(x+side*2.62,-5.13,z+1.47),(.21,2.3,2.94),"holz")
                    s.add("eingangspflanztrog",plant_box(1.50),(x+side*2.37,-7.18,z+.01),PI/2)
                s.box("eingangspodest",(x,-5.97,z+.06),(4.98,3.79,.12),"beton")
                continue
            s.add("gartenfenster_wohnung",glazing(4.9,2.54,3,False),(x,-4.065,z+.25))
            s.add("fenster_nord",glazing(3.80,1.86,3,False),(x,7.96,z+.72),PI)
            mat="graphit" if (i+level)%4==1 else "alu"
            s.box("balkonkragplatte",(x,-5.95,z+.11),(6.24,3.75,.22),"kalk",.045)
            s.add("lochblech_balkon",perforated(5.94,.98,mat),(x,-7.75,z+.30))
            s.box("bruestungsgriff",(x,-7.75,z+1.31),(6.0,.074,.065),"alu",.012)
            for side in (-1,1):
                s.add("lochblech_balkonwange",perforated(3.55,.98,mat),
                      (x+side*2.98,-5.96,z+.30),PI/2)
                s.box("bruestung_pfeiler",(x+side*2.98,-7.75,z+.75),(.057,.07,1.08),"graphit",.008)
            # Schiene durchgehend. Einige Läden decken die Scheibe, andere parken seitlich.
            shift=(0,.78,1.55)[(level+2*i)%3]
            s.box("schiebeladen_laufschiene",(x,-4.24,z+2.82),(5.97,.14,.075),"graphit")
            s.add("lochblech_schiebeladen",perforated(1.26,2.42,"graphit"),
                  (x-1.10-shift,-4.28,z+.35))
            if (level+i)%2==0:
                s.add("balkonkuebel",plant_box(1.65),(x+1.68,-6.60,z+.23))
                s.add("terrassenstuhl",terrace_chair(),(x-.1,-5.85,z+.23),-.48)
        # Stirnseitige, senkrechte Lisenen aus Holz fassen die Staffelung.
        for x in (-19.52,19.52):
            s.box("holzlisene",(x,-4.17,z+1.54),(.54,.30,3.04),"holz")
    top=.26+5*storey
    s.box("dachterrasse",(0,0,top+.12),(39.96,15.95,.24),"beton",.05)
    s.box("terrassenbelag",(0,-.04,top+.258),(39.4,15.42,.055),"buche")
    s.box("penthouse",(1.25,1.94,top+1.68),(28.3,8.9,3),"kalk",.045)
    s.box("penthouse_attika",(1.25,1.94,top+3.30),(29,9.5,.26),"graphit",.045)
    s.box("gruendach_penthouse",(1.25,1.94,top+3.445),(28.44,8.94,.06),"salbei")
    for x in (-8.5,-2,4.5,11):
        s.add("penthouse_schiebetuer",glazing(5.08,2.65,3,False),(x,-2.55,top+.33))
    for y in (-7.80,7.80):
        s.box("terrassenbruestung",(0,y,top+.78),(39.75,.20,.98),"kalk")
        for x in (-15.6,-7.8,0,7.8,15.6):
            s.add("dachterrasse_pflanztrog",plant_box(4.3),(x,y*.85,top+.29))
    for x in (-19.8,19.8):
        s.box("terrassenbruestung",(x,0,top+.78),(.2,15.6,.98),"kalk")
        s.add("pflanztrog_stirn",plant_box(5.4),(x*.94,0,top+.29),PI/2)
    # Pergola vor dem Penthouse. Die schlanken Lamellen werfen Schatten auf die Wohnebene.
    for x in (-12.5,-4.5):
        for y in (-5.62,-2.65):
            s.box("pergola_posten",(x,y,top+1.66),(.12,.12,2.75),"holz")
    for y in (-5.62,-2.65):
        s.box("pergola_traeger",(-8.5,y,top+3.04),(8.32,.13,.18),"holz")
    for i in range(16):
        s.box("pergola_lamelle",(-12.45+i*.526,-4.13,top+3.18),(.15,3.34,.15),"buche")
    for x in (-10,-7,5,8):
        s.add("penthouse_liegestuhl",terrace_chair(),(x,-4.18,top+.29),.3)
    return s


@cache
def car(body):
    m=Mesh()
    # Mehrere Querschnitte geben Motorhaube, Dach und Heck unterschiedliche Silhouetten.
    def shell(sections,material):
        rings=[]
        for y,w,z0,z1,taper in sections:
            rings.append([(-w,y,z0),(-w*taper,y,z1),(w*taper,y,z1),(w,y,z0)])
        m.rings(rings,material)
    shell([(-2.12,.72,.39,.73,.89),(-1.78,.87,.29,.88,.92),(-.78,.9,.30,.98,.96),
           (1.45,.88,.30,.91,.94),(2.02,.78,.37,.86,.90)],body)
    shell([(-1.03,.79,.87,.92,.96),(-.44,.78,.91,1.44,.79),(.70,.77,.91,1.45,.78),
           (1.48,.76,.87,.96,.90)],"fenster")
    m.box((0,.14,1.447),(1.24,1.18,.068),body,.03)
    for side in (-1,1):
        for y in (-1.29,1.22):
            m.rod((side*.76,y,.335),(side*.924,y,.335),.318,"gummi",16)
            m.rod((side*.925,y,.335),(side*.94,y,.335),.191,"alu",12)
        m.box((side*.57,-2.116,.62),(.28,.034,.12),"weiss",.012)
        m.box((side*.58,2.015,.65),(.27,.03,.11),"koralle",.012)
    return m

@cache
def cassette(width,height):
    m=Mesh()
    # Eigenkoordinaten in Metern dienen als Lochraster. Der Falz erscheint auch in der Silhouette.
    xs=[-width/2,-width*.065,width/2]
    ys=[0,-.46,0]
    for x,y in zip(xs,ys):
        m.verts.extend([(x,y,.13),(x,y,height-.12)])
    for i in (0,2):
        m.face((i,i+2,i+3,i+1),"stahlblech")
    for z in (.095,height-.085):
        join_line(m,[(x,y,z) for x,y in zip(xs,ys)],.036,"alu",8)
    for x in (-width/2,width/2):
        m.box((x,.025,height/2),(.046,.12,height-.14),"graphit",.009)
    return m

@cache
def ramp(run,width,rise,mat):
    m=Mesh()
    sections=[]
    for x,z in ((-run/2,0),(run/2,rise)):
        sections.append([(x,-width/2,z-.16),(x,width/2,z-.16),
                         (x,width/2,z),(x,-width/2,z)])
    m.rings(sections,mat)
    return m

def parkhaus():
    s=Building("parkhaus_lochblech")
    dz=3.12
    paints=("weiss","graphit","teal","alu","koralle","bahn")
    for level in range(5):
        base=level*dz
        if level==0:
            s.box("parkdeck_1",(0,0,.14),(59.65,31.40,.28),"asphalt")
        else:
            for x,y,w,d in ((0,-9.05,59.65,13.3),(0,9.05,59.65,13.3),
                            (-23.91,0,11.82,4.8),(23.91,0,11.82,4.8)):
                s.box(f"parkdeck_{level+1}",(x,y,base+.14),(w,d,.28),"beton",.016)
        floor=base+.28
        paint=Mesh()
        for side in (-1,1):
            y=side*11.94
            for i in range(20):
                x=(i-9.5)*2.70
                if side==-1 and abs(x)<4.1:
                    continue
                paint.box((x,y,.011),(.068,5.25,.012),"weiss",0)
                if i<19 and (level*3+i+(side+1))%5!=0 and not (side==-1 and abs(x+1.35)<4.1):
                    s.add("auto_parkdeck",car(paints[(i+level*7+side)%len(paints)]),
                          (x+1.35,y,floor),0 if (i+level)%3 else PI)
        # Verkehrsinsel mit Richtungspfeilen in den Fahrgassen.
        for x in (-20,0,20):
            for side in (-1,1):
                cy=side*5.8
                paint.box((x,cy,.01),(1.55,.11,.016),"weiss",0)
                idx=len(paint.verts)
                paint.verts.extend([(x+side*.5,cy-.38,.02),(x+side*.5,cy+.38,.02),(x+side*1.24,cy,.02)])
                paint.face((idx,idx+1,idx+2) if side<0 else (idx+2,idx+1,idx),"weiss")
        s.add("stellplatzmarkierungen",paint,(0,0,floor))
        for side in (-1,1):
            for x in (-26,-18,-9,0,9,18,26):
                if level<4:
                    s.box("betonstuetze",(x,side*8.92,floor+(dz-.28)/2),(.49,.49,dz-.28),"beton",.04)
                    s.box("stuetzenschutz",(x,side*8.92,floor+.59),(.505,.505,.26),"ocker",.02)
            if level==0 and side==-1:
                for x in (-16.7,16.7):
                    s.box("radabweiser",(x,-15.29,floor+.1),(25.6,.21,.20),"beton")
            else:
                s.box("radabweiser",(0,side*15.29,floor+.10),(59,.21,.20),"beton")
        # Zentrierter Frontzugang und Sichtfuge im obersten Deck.
        for side in (-1,1):
            y=side*15.50
            for i in range(20):
                x=(i-9.5)*2.94
                if level==0 and side==-1 and abs(x)<3.1:
                    continue
                s.add("lochblech_faltkassette",cassette(2.88,2.66 if level<4 else 1.22),
                      (x,y,floor),0 if side==-1 else PI)
        for side in (-1,1):
            for i in range(10):
                y=(i-4.5)*3.06
                s.add("lochblech_stirnfassade",cassette(3.0,2.66 if level<4 else 1.22),
                      (side*29.52,y,floor),side*PI/2)
        if level<4:
            s.add("auffahrtsrampe",ramp(36,4.8,dz,"asphalt"),(0,0,floor))
            guard=Mesh()
            for side in (-1,1):
                for x in (-18,-12,-6,0,6,12,18):
                    z=(x+18)/36*dz
                    guard.rod((x,side*2.32,z),(x,side*2.32,z+.84),.04,"alu")
                guard.rod((-18,side*2.32,.84),(18,side*2.32,dz+.84),.049,"alu")
            s.add("rampengelaender",guard,(0,0,floor))
        if level:
            for side in (-1,1):
                s.box("deckrand_rampenauge",(0,side*2.50,floor+.25),(35.6,.16,.50),"beton")
    # Hochgezogener Treppenkopf am Rand; vertikale Gliederung und Orientierung vom Eingang.
    s.box("treppenhaus",(-25.8,5.9,7.62),(4.8,4.6,15.24),"kalk")
    for level in range(5):
        s.add("treppenhaus_lichtband",glazing(3.55,1.92,3,False),(-25.8,3.55,level*dz+.73))
    s.box("treppenhaus_dach",(-25.8,5.9,15.32),(5.2,5.0,.17),"graphit")
    for x in (-3.85,3.85):
        s.box("einfahrt_portal",(x,-15.53,1.48),(.32,.55,2.96),"teal")
    letter_sign(s,"P   PARKHAUS",0,-15.72,2.97,8.15,.58)
    return s

def buildings():
    return [sporthalle(),schwimmbad(),freibad(),wohnhaus(),parkhaus()]

# Name, Sammlung, Richtung zum Betrachter, Höhenwinkel, Aufschnitt und ggf. Detailziel.
SHOTS = [
    ("sporthalle_luftbild","sporthalle",(.55,-1),32,False,None),
    ("sporthalle_ohne_dach","sporthalle",(.22,-1),57,True,None),
    ("schwimmbad_luftbild","schwimmbad",(-.51,-1),30,False,None),
    ("schwimmbad_ohne_dach","schwimmbad",(.21,-1),56,True,None),
    ("freibad_luftbild","freibad",(.36,-1),47,False,None),
    ("wohnhaus_lochblech_luftbild","wohnhaus_lochblech",(.58,-1),26,False,None),
    ("parkhaus_lochblech_luftbild","parkhaus_lochblech",(.62,-1),30,False,None),
    ("wohnhaus_lochblech_balkone","wohnhaus_lochblech",(.43,-1),12,False,(-6.3,-6.8,8.4)),
]

def rgb(code):
    values=(int(code[i:i+2],16)/255 for i in (0,2,4))
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values)+(1,)

def material(key):
    import bpy
    color,metal,rough=PALETTE[key]
    m=bpy.data.materials.new("freizeit_"+key)
    m.diffuse_color=rgb(color)
    m.use_nodes=True
    nodes,links=m.node_tree.nodes,m.node_tree.links
    bsdf=nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=m.diffuse_color
    bsdf.inputs["Metallic"].default_value=metal
    bsdf.inputs["Roughness"].default_value=rough
    coord=nodes.new("ShaderNodeTexCoord")
    if key in {"glas","wasser"}:
        bsdf.inputs["Transmission Weight"].default_value=.97
        bsdf.inputs["IOR"].default_value=1.333 if key=="wasser" else 1.48
    if key in {"wasser","buche","parkett","holz","weide","beton","kalk","asphalt"}:
        freq={"wasser":(1.2,3.8,1),"buche":(.85,18,14),"parkett":(.36,6.8,9),
              "holz":(.7,13,12)}.get(key,(3,3,3))
        stretch=nodes.new("ShaderNodeVectorMath")
        stretch.operation="MULTIPLY"
        stretch.inputs[1].default_value=freq
        links.new(coord.outputs["Object"],stretch.inputs[0])
        noise=nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value=2.3
        noise.inputs["Detail"].default_value=2.3
        links.new(stretch.outputs[0],noise.inputs["Vector"])
        bump=nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value=.16
        bump.inputs["Distance"].default_value=.032 if key=="wasser" else .009
        links.new(noise.outputs["Fac"],bump.inputs["Height"])
        links.new(bump.outputs["Normal"],bsdf.inputs["Normal"])
        if key!="wasser":
            tint=nodes.new("ShaderNodeValToRGB")
            for el,v,factor in zip(tint.color_ramp.elements,(.24,.78),(.77,1.08)):
                el.position=v
                el.color=tuple(min(1,c*factor) for c in rgb(color)[:3])+(1,)
            links.new(noise.outputs["Fac"],tint.inputs["Fac"])
            links.new(tint.outputs["Color"],bsdf.inputs["Base Color"])
    if key=="stahlblech":
        # Im lokalen X/Z-System bleibt die physische Teilung bei jeder Instanz gleich.
        separate=nodes.new("ShaderNodeSeparateXYZ")
        uv=nodes.new("ShaderNodeCombineXYZ")
        links.new(coord.outputs["Object"],separate.inputs[0])
        links.new(separate.outputs["X"],uv.inputs["X"])
        links.new(separate.outputs["Z"],uv.inputs["Y"])
        scale=nodes.new("ShaderNodeVectorMath")
        scale.operation="SCALE"
        scale.inputs["Scale"].default_value=7.15
        links.new(uv.outputs[0],scale.inputs[0])
        fract=nodes.new("ShaderNodeVectorMath")
        fract.operation="FRACTION"
        links.new(scale.outputs[0],fract.inputs[0])
        center=nodes.new("ShaderNodeVectorMath")
        center.operation="SUBTRACT"
        center.inputs[1].default_value=(.5,.5,0)
        links.new(fract.outputs[0],center.inputs[0])
        radius=nodes.new("ShaderNodeVectorMath")
        radius.operation="LENGTH"
        links.new(center.outputs[0],radius.inputs[0])
        mask=nodes.new("ShaderNodeMath")
        mask.operation="GREATER_THAN"
        mask.inputs[1].default_value=.346
        links.new(radius.outputs["Value"],mask.inputs[0])
        links.new(mask.outputs[0],bsdf.inputs["Alpha"])
    if key=="fenster":
        # Tiefes spiegelndes Fassadenglas mit dezentem warmem Innenlicht (3.2m Raster)
        bsdf.inputs["Base Color"].default_value=rgb("050a10")
        bsdf.inputs["Metallic"].default_value=.05
        bsdf.inputs["Roughness"].default_value=.025
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value=.95
            bsdf.inputs["Coat Roughness"].default_value=.015
        geo=nodes.new("ShaderNodeNewGeometry")
        div=nodes.new("ShaderNodeVectorMath")
        div.operation="DIVIDE"
        div.inputs[1].default_value=(3.2,3.2,3.1)
        links.new(geo.outputs["Position"],div.inputs[0])
        flr=nodes.new("ShaderNodeVectorMath")
        flr.operation="FLOOR"
        links.new(div.outputs[0],flr.inputs[0])
        wn=nodes.new("ShaderNodeTexWhiteNoise")
        links.new(flr.outputs[0],wn.inputs["Vector"])
        thr=nodes.new("ShaderNodeMapRange")
        thr.inputs["From Min"].default_value=.66
        thr.inputs["From Max"].default_value=.74
        thr.inputs["To Min"].default_value=0.0
        thr.inputs["To Max"].default_value=.45
        links.new(wn.outputs["Value"],thr.inputs["Value"])
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value=rgb("ffb454")
            links.new(thr.outputs["Result"],bsdf.inputs["Emission Strength"])
    return m

def _load_real_meshes_freizeit():
    """Lädt geteilte Echt-Meshes (SKUP-Autos + BA26-Sportspind) für to_blender() unter strenger Sammlungshygiene."""
    import bpy
    cars, spind = [], None
    ra_path = HERE.parent / "realauto" / "realauto.blend"
    pr_path = HERE.parent / "produkte_real" / "produkte_real.blend"
    def join_col(blend_p, cname, max_polys):
        if not blend_p.exists():
            return None
        with bpy.data.libraries.load(str(blend_p), link=False) as (src, dst):
            dst.collections = [cname] if cname in src.collections else []
        if not dst.collections:
            return None
        imp = dst.collections[0]
        parts = []
        for s_o in [o for o in imp.all_objects if o.type == "MESH"]:
            me = s_o.data.copy()
            for si, sl in enumerate(s_o.material_slots):
                if sl.link == "OBJECT" and si < len(me.materials):
                    me.materials[si] = sl.material
            dup = bpy.data.objects.new(f"_tmp_{cname}", me)
            dup.location = s_o.location.copy()
            dup.rotation_euler = s_o.rotation_euler.copy()
            dup.scale = s_o.scale.copy()
            bpy.context.scene.collection.objects.link(dup)
            bpy.ops.object.select_all(action="DESELECT")
            dup.select_set(True)
            bpy.context.view_layer.objects.active = dup
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            parts.append(dup)
        for o in list(imp.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(imp)
        if not parts:
            return None
        bpy.ops.object.select_all(action="DESELECT")
        for p in parts:
            p.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        j = bpy.context.active_object
        if len(j.data.polygons) > max_polys:
            m = j.modifiers.new("Dec", "DECIMATE")
            m.ratio = max_polys / len(j.data.polygons)
            bpy.ops.object.modifier_apply(modifier="Dec")
        me_res = j.data
        me_res.name = f"fz_real_{cname}"
        bpy.data.objects.remove(j, do_unlink=True)
        return me_res
    for cn in ("auto_limousine", "auto_kombi", "auto_suv", "auto_kompakt"):
        me = join_col(ra_path, cn, 5000)
        if me is not None:
            cars.append(me)
    spind = join_col(pr_path, "prod_spind_ba26_sport", 8000)
    return cars, spind

def to_blender(assets):
    import bpy
    mats={key:material(key) for key in PALETTE}
    real_cars, real_spind = _load_real_meshes_freizeit()
    car_idx = 0
    bank_idx = 0
    meshes={}
    for s in assets:
        col=bpy.data.collections.new(s.name)
        bpy.context.scene.collection.children.link(col)
        roofs={}
        for name,loc in s.roofs.items():
            obj=bpy.data.objects.new(name,None)
            col.objects.link(obj)
            obj.location=loc
            obj.empty_display_type="PLAIN_AXES"
            obj["abnehmbar"]=True
            roofs[name]=obj
        for p in s.parts:
            if real_spind is not None and s.name in ("sporthalle", "schwimmbad"):
                if p.name == "tuer_spind":
                    continue
                if p.name == "spind_korpus":
                    bank_idx += 1
                    ca, sa = math.cos(p.angle), math.sin(p.angle)
                    for k_sp in range(6):
                        dx_sp = -2.45 + k_sp * 0.98
                        obj = bpy.data.objects.new(f"tuer_spind_real_{bank_idx}_{k_sp}", real_spind)
                        col.objects.link(obj)
                        obj.rotation_euler = (0, 0, p.angle)
                        obj.location = (p.pos[0] + ca * dx_sp, p.pos[1] + sa * dx_sp, p.pos[2])
                    continue
            if real_cars and p.name == "auto_parkdeck":
                data = real_cars[car_idx % len(real_cars)]
                car_idx += 1
                obj=bpy.data.objects.new(p.name,data)
                col.objects.link(obj)
                obj.rotation_euler=(0,0,p.angle)
                obj.location=p.pos
                continue
            if isinstance(p.mesh,str):
                data=bpy.data.curves.new(p.name,"FONT")
                data.body=p.mesh
                data.align_x="CENTER"
                data.align_y="CENTER"
                data.size={"KIOSK":.35,"SPORTHALLE":.47,"HALLENBAD":.58,"P   PARKHAUS":.41}.get(p.mesh,.43)
                data.space_character=1.16
                data.extrude=.002
                data.materials.append(mats["weiss"])
            else:
                data=meshes.get(p.mesh)
                if data is None:
                    data=bpy.data.meshes.new(p.name)
                    data.from_pydata(p.mesh.verts,[],p.mesh.faces)
                    indices={}
                    for key in dict.fromkeys(p.mesh.materials):
                        indices[key]=len(indices)
                        data.materials.append(mats[key])
                    data.polygons.foreach_set("material_index",[indices[k] for k in p.mesh.materials])
                    data.update()
                    meshes[p.mesh]=data
            obj=bpy.data.objects.new(p.name,data)
            col.objects.link(obj)
            obj.rotation_euler=(PI/2 if isinstance(p.mesh,str) else 0,0,p.angle)
            obj.location=p.pos
            if p.roof:
                obj.parent=roofs[p.roof]
                obj.location=sub(p.pos,s.roofs[p.roof])
    bpy.context.view_layer.update()

def atomic_save():
    import bpy
    bpy.ops.file.pack_all()
    # Einzigartiger Pfad auf demselben Volume. Bei Abbruch bleibt die letzte Bibliothek nutzbar.
    with tempfile.TemporaryDirectory(prefix=".freizeit-",dir=HERE) as stage:
        candidate=Path(stage)/BLEND.name
        status=bpy.ops.wm.save_as_mainfile(filepath=str(candidate),copy=True,compress=True)
        if "FINISHED" not in status or not candidate.is_file():
            raise RuntimeError("Blender hat die Bibliothek nicht gespeichert")
        os.replace(candidate,BLEND)

def previews(only,samples):
    import bpy
    from mathutils import Vector
    scene=bpy.context.scene
    helper=bpy.data.collections.new("_hilfe")
    scene.collection.children.link(helper)
    def helper_object(name,data):
        obj=bpy.data.objects.new(name,data)
        helper.objects.link(obj)
        return obj
    cam=helper_object("vorschaukamera",bpy.data.cameras.new("vorschaukamera"))
    cam.data.clip_end=1500
    scene.camera=cam
    sun=helper_object("vormittagssonne",bpy.data.lights.new("vormittagssonne","SUN"))
    sun.data.energy=3.2
    sun.data.angle=math.radians(6)
    sun.rotation_euler=Vector((.63,.54,-.95)).to_track_quat("-Z","Y").to_euler()
    ground=bpy.data.meshes.new("umgebungsboden")
    ground.from_pydata([(-1600,-1600,-.025),(1600,-1600,-.025),(1600,1600,-.025),(-1600,1600,-.025)],[],[(0,1,2,3)])
    ground.materials.append(bpy.data.materials["freizeit_estrich"])
    helper_object("umgebungsboden",ground)
    world=bpy.data.worlds.new("vorschauhimmel")
    scene.world=world
    world.use_nodes=True
    bg=world.node_tree.nodes.get("Background")
    sky=world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type="NISHITA"
    sky.sun_disc=False
    sky.sun_elevation=math.radians(44)
    sky.sun_rotation=math.radians(220)
    world.node_tree.links.new(sky.outputs["Color"],bg.inputs["Color"])
    bg.inputs["Strength"].default_value=.38
    scene.render.engine="CYCLES"
    if sys.platform=="darwin":
        preferences=bpy.context.preferences.addons["cycles"].preferences
        try:
            preferences.compute_device_type="METAL"
            preferences.refresh_devices()
            devices=[d for d in preferences.devices if d.type=="METAL"]
            if devices:
                for device in preferences.devices:
                    device.use=device.type=="METAL"
                scene.cycles.device="GPU"
        except (RuntimeError,TypeError):
            scene.cycles.device="CPU"
    scene.cycles.samples=samples
    scene.cycles.use_denoising=True
    scene.cycles.transparent_max_bounces=12
    scene.cycles.transmission_bounces=6
    scene.render.resolution_x,scene.render.resolution_y=1600,1000
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGB"
    scene.render.image_settings.color_depth="8"
    scene.view_settings.view_transform="AgX"
    out_dir=HERE/"vorschau"
    out_dir.mkdir(exist_ok=True)
    for name,asset,xy,elevation,cut,target in SHOTS:
        if only and name not in only:
            continue
        for col in scene.collection.children:
            col.hide_render=col.name not in (asset,"_hilfe")
        col=bpy.data.collections[asset]
        points=[]
        for obj in col.objects:
            obj.hide_render=bool(cut and obj.parent and obj.parent.get("abnehmbar"))
            if not obj.hide_render and obj.type!="EMPTY":
                points.extend(obj.matrix_world@Vector(corner) for corner in obj.bound_box)
        e=math.radians(elevation)
        xy_len=math.hypot(*xy)
        direction=Vector((xy[0]/xy_len*math.cos(e),xy[1]/xy_len*math.cos(e),math.sin(e)))
        quat=(-direction).to_track_quat("-Z","Y")
        cam.rotation_euler=quat.to_euler()
        if target:
            cam.data.type="PERSP"
            cam.data.lens=44
            cam.location=Vector(target)+direction*20
        else:
            cam.data.type="ORTHO"
            local=[quat.inverted()@pt for pt in points]
            low=Vector(tuple(min(p[j] for p in local) for j in range(3)))
            high=Vector(tuple(max(p[j] for p in local) for j in range(3)))
            center=(high+low)*.5
            if cut:
                distance=80
                cam.data.type="PERSP"
                cam.data.sensor_fit="HORIZONTAL"
                extent=max(max(abs(p.x-center.x),abs(p.y-center.y)*1.6)/(distance+center.z-p.z)
                           for p in local)
                cam.data.lens=cam.data.sensor_width/(2*extent*1.12)
            else:
                distance=300
                cam.data.ortho_scale=max(high.x-low.x,(high.y-low.y)*1.6)*1.12
            cam.location=quat@center+direction*distance
        scene.render.filepath=str(out_dir/(name+".png"))
        result=bpy.ops.render.render(write_still=True)
        if "FINISHED" not in result:
            raise RuntimeError("Vorschau fehlgeschlagen: "+name)

def main():
    import bpy
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--nur-blend",action="store_true")
    parser.add_argument("--bilder",nargs="+",choices=[shot[0] for shot in SHOTS])
    parser.add_argument("--samples",type=int,default=48)
    opts=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if opts.samples<1:
        parser.error("--samples muss positiv sein")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system="METRIC"
    bpy.context.scene.world=None
    to_blender(buildings())
    checks=runpy.run_path(str(HERE/"pruefen.py"))
    checks["check_blender"]()
    atomic_save()
    if not opts.nur_blend:
        previews(opts.bilder,opts.samples)
        checks["check_images"](opts.bilder or [shot[0] for shot in SHOTS])
    print("Freizeit-Bibliothek gespeichert:",BLEND,flush=True)

if __name__=="__main__":
    main()

