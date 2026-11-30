# Inhalt: Zwölf Bausteine einer belebten Innenstadt und ihre Cycles-Vorschaubilder.
"""Blender 4.5 LTS. Erst die Bibliothek speichern, dann die Schrägansichten rendern."""
import math
import os
import sys
import tempfile
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = lru_cache(maxsize=None)
TAU = math.tau
sin, cos = math.sin, math.cos

# sRGB, Rauheit, Metallanteil, Transmission. Alle Materialien gehören zum Paket.
PALETTE = {
    "kalk": ("ECE2CE", .74, 0, 0), "ziegel": ("B6654E", .79, 0, 0),
    "anthrazit": ("4F5B62", .61, 0, 0), "schiefer": ("526576", .57, 0, 0),
    "terracotta": ("B86047", .72, 0, 0), "beton": ("B8B9B2", .78, 0, 0),
    "pflaster": ("C9C3B5", .83, 0, 0), "basalt": ("636C73", .61, 0, 0),
    "holz": ("B58353", .56, 0, 0), "messing": ("C7A36B", .32, 1, 0),
    "metall": ("ABB6BD", .35, 1, 0), "eisen": ("434F53", .38, 1, 0),
    "glas": ("7BA8B7", .18, 0, .32), "glashell": ("A9CED0", .16, 0, .48),
    "wasser": ("66B6BD", .14, 0, .56), "gischt": ("C8ECE8", .18, 0, .24),
    "weiss": ("F6EEDB", .48, 0, 0), "gelb": ("E8AC49", .48, 0, 0),
    "rot": ("C95346", .48, 0, 0), "gruen": ("52867A", .50, 0, 0),
    "blau": ("009FE3", .39, 0, 0), "nacht": ("25363D", .41, 0, 0),
    "fallschutz": ("AFB998", .90, 0, 0), "gummi": ("303337", .87, 0, 0), "sand": ("DECA9C", .91, 0, 0),
    "laub": ("648D56", .80, 0, 0), "linde": ("94AD62", .78, 0, 0),
    "apfel": ("A7BC57", .52, 0, 0), "orange": ("F29445", .53, 0, 0),
    "tomate": ("D9533D", .46, 0, 0), "erde": ("625144", .92, 0, 0),
}


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def unit(v):
    length = math.hypot(*v)
    return tuple(n/length for n in v)


def ring(radius, sides, z, xy=(0, 0)):
    return [(xy[0]+radius*cos(TAU*i/sides), xy[1]+radius*sin(TAU*i/sides), z)
            for i in range(sides)]


def outline(w, d, clip):
    a, b = w/2, d/2
    q = min(clip, a*.48, b*.48)
    if not q:
        return [(-a,-b), (a,-b), (a,b), (-a,b)]
    return [(-a+q,-b), (a-q,-b), (a,-b+q), (a,b-q), (a-q,b), (-a+q,b),
            (-a,b-q), (-a,-b+q)]


class Mesh:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.materials = []

    def face(self, indices, mat):
        self.faces.append(tuple(indices))
        self.materials.append(mat)

    def sweep(self, rings, mat, *, caps=True, loop=False):
        """Querschnitte gegen den Uhrzeigersinn, gesehen vom Ende der Sweep-Achse."""
        start, n = len(self.vertices), len(rings[0])
        for section in rings:
            self.vertices.extend(section)
        if caps:
            self.face(range(start+n-1, start-1, -1), mat)
        for k in range(len(rings) if loop else len(rings)-1):
            a = start+k*n
            b = start+((k+1) % len(rings))*n
            for i in range(n):
                j = (i+1) % n
                self.face((a+i, a+j, b+j, b+i), mat)
        if caps:
            a = start+(len(rings)-1)*n
            self.face(range(a, a+n), mat)

    def box(self, pos, size, mat, bevel=0):
        x,y,z = pos
        w,d,h = size
        b = min(bevel, min(size)*.20)
        levels = ((0,-h/2),(0,h/2)) if not b else (
            (b,-h/2), (0,-h/2+b), (0,h/2-b), (b,h/2))
        self.sweep([[(x+i,y+j,z+dz) for i,j in outline(w-2*t,d-2*t,b)]
                    for t,dz in levels], mat)

    def lathe(self, xy, profile, mat, sides=16, *, loop=False):
        self.sweep([ring(r,sides,z,xy) for r,z in profile],mat,caps=not loop,loop=loop)

    def rod(self, a, b, r, mat, sides=8):
        axis = unit(tuple(y-x for x,y in zip(a,b)))
        u = unit(cross((0,0,1) if abs(axis[2])<.9 else (0,1,0),axis))
        v = cross(axis,u)
        self.sweep([[tuple(p[k]+r*(u[k]*cos(i*TAU/sides)+v[k]*sin(i*TAU/sides))
                           for k in range(3)) for i in range(sides)] for p in (a,b)],mat)

    def gable(self, x, width, profile, mat):
        self.sweep([[(xx,y,z) for y,z in profile] for xx in (x-width/2,x+width/2)],mat)

    def bush(self, x, y, z, r, h, mat, sides=8):
        self.lathe((x,y), [(r*.44,z),(r,z+h*.34),(r*.87,z+h*.73),(r*.38,z+h)], mat,sides)


@dataclass
class Part:
    name: str
    mesh: Mesh
    pos: tuple
    angle: float = 0

    def points(self):
        x,y,z = self.pos
        c,s = cos(self.angle),sin(self.angle)
        return ((x+c*i-s*j,y+s*i+c*j,z+k) for i,j,k in self.mesh.vertices)


class Asset:
    def __init__(self, name):
        self.name = name
        self.parts = []

    def put(self, name, mesh, pos=(0,0,0), angle=0):
        self.parts.append(Part(name,mesh,pos,angle))

    def block(self, name, pos, size, mat, bevel=.025):
        self.put(name, block(size,mat,bevel), pos)

    def center(self):
        # Der leicht vorspringende Ladensockel zählt zur bebaubaren Grundfläche.
        lo,hi = bounds(p for part in self.parts for p in part.points())
        cx,cy = ((lo[k]+hi[k])/2 for k in (0,1))
        for part in self.parts:
            x,y,z = part.pos
            part.pos = (x-cx,y-cy,z)
        return self


def bounds(points):
    points = list(points)
    return tuple(tuple(fn(p[i] for p in points) for i in range(3)) for fn in (min,max))


@CACHE
def block(size, mat, bevel):
    m = Mesh()
    m.box((0,0,0),size,mat,bevel)
    return m


@CACHE
def window(w, h, shop=False):
    m = Mesh()
    m.box((0,0,0),(w,.11,h),"weiss" if not shop else "eisen")
    m.box((0,-.069,0),(w-.18,.045,h-.19),"glashell" if shop else "glas")
    m.box((0,-.104,0),(.078,.048,h-.12),"metall")
    m.box((0,-.104,h*.22),(w-.11,.048,.07),"metall")
    m.box((0,-.075,-h/2),(w+.16,.28,.11),"kalk",.02)
    return m


@CACHE
def awning(w, color):
    m = Mesh()
    for i in range(9):
        x = w*((i+.5)/9-.5)
        mat = color if i%2==0 else "weiss"
        m.gable(x,w/9,[(-1.20,-.34),(0,0),(0,.07),(-1.20,-.26)],mat)
        m.box((x,-1.17,-.40),(w/9,.065,.18),mat)
    for x in (-w*.39,w*.39):
        m.rod((x,-.03,-.8),(x,-1.10,-.34),.032,"metall")
    return m


@CACHE
def balcony(w):
    m = Mesh()
    m.box((0,-.65,0),(w,1.38,.18),"kalk",.045)
    for s in (-1,1):
        m.rod((s*(w/2-.08),-.03,.98),(s*(w/2-.08),-1.25,.98),.045,"eisen")
    m.box((0,-1.25,.99),(w-.09,.09,.08),"eisen")
    for i in range(8):
        x=(w-.18)*(i/7-.5)
        m.box((x,-1.25,.51),(.044,.05,.96),"eisen")
    m.box((0,-1.08,.84),(.89,.30,.26),"terracotta",.04)
    for x in (-.28,0,.28):
        m.bush(x,-1.08,.95,.17,.21,"laub")
    return m


@CACHE
def door():
    m = Mesh()  # Linke senkrechte Kante ist die Bandachse.
    m.box((.64,0,1.29),(1.28,.10,2.58),"eisen",.018)
    m.box((.64,-.07,1.42),(1.11,.05,2.10),"glashell")
    m.rod((1.09,-.15,1.05),(1.09,-.15,1.48),.031,"messing")
    return m


def centers(span, n):
    return [span*((i+.5)/n-.5) for i in range(n)]


def shopfront(a, x, y, width, color):
    a.put("tuer_laden",door(),(x-width*.5+.18,y-.10,.17))
    pane_w=width-1.95
    a.put("schaufenster",window(pane_w,2.68,True),(x+.78,y-.085,1.76))
    a.put("markise",awning(width-.20,color),(x,y-.12,3.39))


def flat_roof(a,x,y,w,d,z):
    a.block("dachhaut",(x,y,z+.10),(w+.20,d+.20,.20),"schiefer")
    for sign in (-1,1):
        a.block("attika_laengs",(x,y+sign*d/2,z+.30),(w+.23,.22,.36),"kalk")
        a.block("attika_quer",(x+sign*w/2,y,z+.30),(.22,d-.21,.36),"kalk")


def house(index,w,d,floors,wall,accent):
    a = Asset("geschaeftshaus_"+str(index))
    eave=4.12+(floors-1)*3.02
    a.block("gehweg",(0,-.40,.08),(w+1.25,d+2.45,.16),"pflaster",.07)
    a.block("ladenfassade",(0,0,2.12),(w,d,3.92),"basalt",.07)
    a.block("wohnfassade",(0,0,(4.08+eave)/2),(w,d,eave-4.08),wall,.09)
    for z in (4.05,eave-.08):
        a.block("gurtgesims",(0,0,z),(w+.27,d+.27,.24),"kalk",.04)
    if index==2:
        for z in (7.04,13.08):
            a.block("ziegelfries",(0,0,z),(w+.18,d+.18,.22),"terracotta",.045)
        for x in centers(w-.6,6):
            a.block("fenstersturz",(x,-d/2-.075,eave-.51),(2.26,.21,.24),"kalk",.035)
    elif index==3:
        for x in centers(w-.60,7)[1::2]:
            a.block("fassadenleiste",(x-1.32,-d/2-.045,(4.30+eave)/2),
                    (.14,.18,eave-4.30),"metall",.02)
    for j,x in enumerate(centers(w,3)):
        shopfront(a,x,-d/2,w/3-.19,(accent,accent,"gruen" if index!=3 else "gelb")[j])
    n = (5,6,7)[index-1]
    for level in range(floors-1):
        z=5.59+level*3.02
        for j,x in enumerate(centers(w-.60,n)):
            for side in (-1,1):
                a.put("wohnfenster",window(1.95,1.80),(x,side*(d/2+.055),z),0 if side<0 else math.pi)
            if j in (1,n-2) and (index!=2 or level%2==0):
                a.put("balkon",balcony(2.75),(x,-d/2,z-.91))
        for y in centers(d-.5,3):
            for side in (-1,1):
                a.put("giebelfenster",window(1.42,1.66),(side*(w/2+.055),y,z),side*math.pi/2)
    if index in (1,2):
        roof = Mesh()
        r=d/2+.20
        rise=3.0 if index==1 else 3.8
        roof.gable(0,w+.40,[(-r,0),(r,0),(0,rise)],"schiefer" if index==1 else "terracotta")
        a.put("steildach",roof,(0,0,eave))
        for x in centers(w-2,3):
            z=eave+rise*.40
            a.block("gaubenwange",(x,-d*.25,z+.32),(2.15,2.00,1.55),wall)
            a.block("gaubendach",(x,-d*.25,z+1.14),(2.38,2.20,.19),"schiefer")
            a.put("gaubenfenster",window(1.47,.89),(x,-d*.25-1.03,z+.51))
        for x in (-w*.32,w*.35):
            a.block("schornstein",(x,.75,eave+rise-.05),(.77,.91,2.28),"ziegel")
            a.block("kaminkrone",(x,.75,eave+rise+1.12),(.94,1.06,.16),"kalk")
    else:
        flat_roof(a,0,0,w,d,eave)
        a.block("dachtechnik",(w*.26,1.8,eave+.80),(3.4,2.2,1.36),"metall",.09)
        for x in centers(3,8):
            a.block("lueftungslamelle",(w*.26+x,.68,eave+.80),(.13,.08,.95),"eisen")
        for x in centers(7.8,3):
            a.block("oberlicht",(x-w*.19,-.25,eave+.40),(2.36,2.5,.48),"glashell",.09)
    return a


@CACHE
def table():
    m=Mesh()
    m.lathe((0,0),[(.32,0),(.34,.045),(.08,.12),(.07,.70)],"eisen")
    m.lathe((0,0),[(.49,.70),(.53,.73),(.51,.79)],"holz",20)
    m.lathe((.12,.10),[(.052,.79),(.068,.88)],"weiss",10)
    return m


@CACHE
def chair(color):
    m=Mesh()
    for x in (-.18,.18):
        for y in (-.17,.17):
            m.rod((x*1.23,y*1.22,0),(x,y,.43),.032,"eisen")
        m.rod((x,.17,.42),(x,.22,.85),.035,"eisen")
    m.box((0,0,.45),(.47,.44,.075),color,.024)
    for z in (.66,.79):
        m.box((0,.20,z),(.46,.078,.10),color,.02)
    return m


def seating(a,x,y,z,color="gruen",four=False):
    a.put("bistrotisch",table(),(x,y,z))
    for angle in ((0,math.pi/2,math.pi,3*math.pi/2) if four else (0,math.pi)):
        a.put("bistrostuhl",chair(color),(x-.82*sin(angle),y+.82*cos(angle),z),angle)


def corner_house():
    a=Asset("eckhaus")
    # Straßenflügel an Süd- und Westkante. Der Hof im Nordosten bleibt frei.
    for x,y,w,d in ((0,-8.6,30,12.8),(-8.8,6.4,12.4,17.2)):
        a.block("gehweg_ecke",(x,y,.075),(w,d,.15),"pflaster",.035)
    # Gemeinsamer L-Grundriss ohne überlagerte Wand- oder Dachflächen an der Naht.
    l_shape=[(-14.65,-12.15),(14.6,-12.15),(14.6,-2.5),(-2.95,-2.5),
             (-2.95,14.65),(-14.65,14.65)]
    shell=Mesh()
    for z1,z2,mat in ((.15,3.96,"basalt"),(3.96,4.23,"kalk"),(4.23,16.25,"kalk"),
                      (16.25,16.52,"messing"),(16.52,16.69,"schiefer")):
        shell.sweep([[(x,y,z) for x,y in l_shape] for z in (z1,z2)],mat)
    for (x,y),(u,v) in zip(l_shape,l_shape[1:]+l_shape[:1]):
        shell.rod((x,y,16.80),(u,v,16.80),.17,"kalk",8)
    a.put("blockrand_l",shell)
    for x in (-10.6,-3.5,3.6,10.7):
        shopfront(a,x,-12.16,6.90,"gruen")
    for z in (5.70,8.70,11.70,14.70):
        for x in centers(28,8):
            a.put("strassenfenster",window(1.72,1.83),(x,-12.21,z))
        for y in centers(26,7):
            a.put("westfenster",window(1.75,1.83),(-14.72,y+1,z),-math.pi/2)
        for y in (0,3.4,6.8,10.2,13.1):
            a.put("hoffenster",window(1.65,1.76),(-2.89,y,z),math.pi/2)
        for x in (0,3.4,6.8,10.2,13.2):
            a.put("hoffenster",window(1.65,1.76),(x,-2.44,z),math.pi)
        for x in (-11.8,-8.8,-5.8):
            a.put("nordfenster",window(1.65,1.76),(x,14.72,z),math.pi)
        for y in (-9.4,-5.4):
            a.put("ostfenster",window(1.65,1.76),(14.67,y,z),math.pi/2)
    for y in (1,5.5,10.0):
        a.put("cafe_seitenfenster",window(3.6,2.5,True),(-14.72,y,1.80),-math.pi/2)
    for x in (-11,-5,1,7,12):
        seating(a,x,-13.68,.15)
    sign=Mesh()  # Über der Cafézeile ist die Silhouette einer Tasse lesbar.
    sign.box((0,0,0),(3.05,.19,1.37),"gruen",.09)
    sign.lathe((-.08,-.23),[(.25,-.37),(.50,.20),(.50,.31)],"weiss",18)
    sign.rod((-.69,-.26,-.39),(.65,-.26,-.39),.058,"weiss")
    for start,end in [((.36,-.23,.18),(.72,-.23,.17)),((.72,-.23,.17),(.70,-.23,-.03)),
                      ((.70,-.23,-.03),(.40,-.23,-.15))]:
        sign.rod(start,end,.055,"weiss")
    a.put("cafe_tassenschild",sign,(0,-12.41,4.81))
    board=Mesh()
    for x in (-.27,.27):
        for y in (-.24,.24):
            board.rod((x,y,0),(x,0,.96),.036,"holz",6)
    board.box((0,-.12,.54),(.62,.075,.70),"holz",.026)
    board.box((0,-.168,.55),(.51,.033,.58),"nacht")
    for z,w in ((.70,.30),(.59,.36),(.49,.24)):
        board.box((0,-.19,z),(w,.013,.025),"weiss")
    a.put("cafe_tageskarte",board,(3.80,-14.14,.15),-.22)
    crown=Mesh()
    crown.lathe((0,0),[(2.56,0),(2.66,.18),(2.32,.38),(1.97,1.81),(1.10,2.44)],
                "gruen",8)
    crown.lathe((0,0),[(1.12,2.43),(.88,2.55),(.48,2.96),(.10,3.17)],"messing",8)
    crown.rod((0,0,3.10),(0,0,3.61),.050,"messing")
    a.put("eckpavillon",crown,(-11.85,-9.32,16.69))
    for y in (2,7):
        a.block("lichtkuppel",(-8.9,y,17.04),(3.4,2.7,.70),"glashell",.12)
    return a

@CACHE
def person(coat, seated=False):
    """Kleine Staffagefigur, Blick nach −Y. Nullpunkt an der Schuhsohle."""
    m=Mesh()
    hip=.53 if seated else .89
    for x in (-.10,.10):
        ky=-.32 if seated else (-.055 if x<0 else .08)
        ankle=ky+.01
        m.rod((x,0,hip),(x,ky,.42),.084,"nacht")
        m.rod((x,ky,.42),(x,ankle,.11),.065,"nacht")
        m.box((x,ankle-.044,.059),(.15,.24,.118),"basalt",.023)
    m.lathe((0,0),[(.16,hip-.05),(.195,hip+.09),(.21,hip+.38),(.12,hip+.48)],coat,9)
    for side in (-1,1):
        m.rod((side*.17,0,hip+.36),(side*.247,-.035,hip+.14),.070,coat)
        m.rod((side*.247,-.035,hip+.14),(side*.23,-.17,hip+.08),.053,"holz")
    m.bush(0,-.011,hip+.46,.135,.28,"holz",10)
    m.bush(0,.01,hip+.62,.139,.15,"nacht",10)
    return m


@CACHE
def crate(fruit):
    m=Mesh()
    m.box((0,0,.025),(.75,.55,.05),"holz")
    for x in (-.34,.34):
        for y in (-.24,.24):
            m.box((x,y,.135),(.07,.07,.26),"holz")
    for z in (.095,.205):
        for side in (-1,1):
            m.box((0,side*.255,z),(.75,.036,.073),"holz")
            m.box((side*.355,0,z),(.039,.48,.073),"holz")
    for i in range(4):
        for j in range(3):
            x,y=(i-1.5)*.163,(j-1)*.153
            m.bush(x,y,.14,.087 if fruit!="laub" else .098,
                   .17+.024*((i+j)%2),fruit,6)
    return m


@CACHE
def stall(color):
    m=Mesh()
    for x in (-1.58,1.58):
        for y in (-.63,1.08):
            m.box((x,y,1.30),(.105,.105,2.60),"holz",.018)
    m.box((0,.24,.49),(3.26,1.84,.90),"gruen" if color=="gelb" else "holz",.05)
    m.box((0,.24,.97),(3.45,1.96,.12),"kalk",.025)
    for i in range(10):
        x=(i-4.5)*.375
        mat=color if i%2==0 else "weiss"
        m.gable(x,.375,[(-.91,2.47),(.22,3.13),(1.43,2.47),(1.43,2.55),
                        (.22,3.22),(-.91,2.55)],mat)
        m.box((x,-.88,2.39),(.375,.057,.21),mat)
    m.box((0,-.716,.54),(2.9,.07,.12),"weiss")
    return m


def market():
    a=Asset("marktstand_reihe")
    a.block("marktpflaster",(0,0,.05),(24,4,.10),"pflaster")
    for i,x in enumerate(centers(24,6)):
        color=("rot","gelb","gruen")[i%3]
        a.put("marktstand",stall(color),(x,.16,.10))
        for j in range(4):
            fruit=("apfel","orange","laub","tomate")[(i+j)%4]
            a.put("warenauslage",crate(fruit),(x+(j-1.5)*.81,-.53,1.13))
        for j in (-1,1):
            a.put("vorkiste",crate(("orange","apfel")[j>0]),(x+j*.95,-1.10,.10))
        if i in (1,3,4):
            a.put("marktpersonal",person(("weiss","gruen","gelb")[i%3]),(x+.37,1.59,.10),-.19)
        if i in (0,2,5):
            a.put("marktkundschaft",person(("gelb","blau","rot")[i%3]),
                  (x+.12,-1.65,.10),math.pi-.32)
    return a


@CACHE
def umbrella(color):
    m=Mesh()
    m.lathe((0,0),[(.30,0),(.32,.10),(.14,.16)],"beton")
    m.rod((0,0,.13),(0,0,2.70),.047,"holz")
    # Leicht durchhängender Saum und einzelne Stoffbahnen, innen sichtbare Speichen.
    for i in range(8):
        aa,bb=TAU*i/8,TAU*(i+1)/8
        mid=(aa+bb)/2
        def point(a,r,z):
            return (r*cos(a),r*sin(a),z)
        start=len(m.vertices)
        m.vertices.extend([(0,0,2.86),point(aa,1.72,2.36),point(mid,1.64,2.28),
                           point(bb,1.72,2.36),point(aa,1.72,2.23),
                           point(mid,1.64,2.14),point(bb,1.72,2.23)])
        mat=color if i%2==0 else "weiss"
        for ids in ((0,1,2),(0,2,3),(1,4,5,2),(2,5,6,3)):
            m.face([start+k for k in ids],mat)
        m.rod((0,0,2.77),point(aa,1.67,2.34),.018,"holz",6)
    m.lathe((0,0),[(.082,2.82),(.065,2.94)],"messing",10)
    return m


def terrace():
    a=Asset("cafe_terrasse")
    a.block("terrassenpodest",(0,0,.07),(12,8,.14),"pflaster",.05)
    for row,y in enumerate((-1.83,1.83)):
        for i,x in enumerate(centers(12,4)):
            seating(a,x,y,.14,"gruen" if row==0 else "rot",four=False)
            if (i+row)%2==0:
                a.put("cafegast",person(("gelb","gruen","rot","blau")[i],True),
                      (x,y+.82,.14))
        for x in (-3,3):
            a.put("sonnenschirm",umbrella("gelb" if row else "rot"),(x,y,.14))
    for x in (-4.90,4.90):
        a.put("terrassenkuebel",planter(),(x,0,.14))
    return a


@CACHE
def planter():
    m=Mesh()
    m.lathe((0,0),[(.28,0),(.40,.51),(.40,.56),(.35,.57)],"terracotta",12)
    m.bush(0,0,.54,.40,.63,"laub",10)
    for i in range(5):
        a=i*TAU/5
        m.bush(.22*cos(a),.22*sin(a),.67,.20,.36,"linde",7)
    return m


def fountain():
    a=Asset("brunnen")
    m=Mesh()
    m.lathe((0,0),[(4.84,0),(5,.10),(5,.22),(4.82,.31)],"kalk",64)
    m.lathe((0,0),[(4.65,.25),(4.77,.39),(4.83,.70),(4.80,.77),(4.50,.77),
                    (4.45,.69),(4.49,.33)],"kalk",64,loop=True)
    m.lathe((0,0),[(4.49,.32),(4.50,.62)],"wasser",64)
    m.lathe((0,0),[(.94,.54),(1.03,.70),(.74,.91),(.41,1.15),(.33,1.76),
                    (1.22,1.98),(1.29,2.13),(1.17,2.18)],"kalk",40)
    m.lathe((0,0),[(1.14,2.17),(.22,2.19),(.23,2.31)],"wasser",40)
    m.lathe((0,0),[(.17,2.27),(.10,3.92),(.16,4.28),(.06,4.39)],"gischt",12)
    # Die fünf dünneren Strahlen brechen rings um die senkrechte Fontäne auf.
    for i in range(5):
        angle=i*TAU/5
        points=[]
        for j in range(11):
            t=j/10
            r=.06+.76*t
            points.append((r*cos(angle),r*sin(angle),2.28+6.62*t*(1-t)-.075*t))
        for j,(p,q) in enumerate(zip(points,points[1:])):
            m.rod(p,q,.052-.0023*j,"gischt",7)
    a.put("brunnenbecken",m)
    jet=Mesh()
    curve=[(.66+2.55*t/12,0,2.18+4*.86*(t/12)*(1-t/12)-1.54*(t/12)**2) for t in range(13)]
    for p,q in zip(curve,curve[1:]):
        jet.rod(p,q,.045,"gischt",7)
    for r in (.20,.37):
        jet.lathe((3.21,0),[(r+.047,.625),(r+.027,.637),(r,.624)],"gischt",20,loop=True)
    for i in range(8):
        a.put("wasserbogen",jet,angle=i*TAU/8)
    return a


@CACHE
def bench():
    m=Mesh()
    for x in (-.75,.75):
        for y in (-.19,.19):
            m.rod((x,y,0),(x,y,.50),.057,"eisen")
        m.rod((x,.18,.43),(x,.30,.94),.046,"eisen")
    for y in (-.18,0,.18):
        m.box((0,y,.48),(1.86,.15,.085),"holz",.019)
    for z in (.69,.86):
        m.box((0,.25,z),(1.86,.08,.14),"holz",.018)
    return m


@CACHE
def lamp():
    m=Mesh()
    m.lathe((0,0),[(.20,0),(.20,.13),(.11,.25),(.069,3.16)],"eisen",12)
    m.lathe((0,0),[(.13,3.13),(.19,3.24),(.285,3.61),(.30,3.70)],"weiss",8)
    m.lathe((0,0),[(.35,3.67),(.35,3.72),(.12,3.91),(.045,4.01)],"eisen",8)
    for x in (-.13,.13):
        for y in (-.13,.13):
            m.rod((x*.72,y*.72,3.22),(x*1.53,y*1.53,3.67),.019,"eisen",6)
    return m


@CACHE
def bicycle(color):
    m=Mesh()
    # Rahmen in der XZ-Ebene. Jede Felge hat Reifenquerschnitt, Nabe und Speichen.
    for cx in (-.55,.55):
        rings=[]
        for i in range(24):
            a=i*TAU/24
            rings.append([(cx+(.33+.032*cos(b))*cos(a),.032*sin(b),
                           .362+(.33+.032*cos(b))*sin(a)) for b in [j*TAU/6 for j in range(6)]])
        m.sweep(rings,"gummi",caps=False,loop=True)
        for i in range(8):
            a=i*TAU/8
            m.rod((cx,0,.362),(cx+.31*cos(a),0,.362+.31*sin(a)),.011,"metall",5)
    for p,q in [((-.55,.362),(-.10,.41)),((-.55,.362),(-.22,.85)),
                ((-.22,.85),(-.10,.41)),((-.22,.85),(.34,.81)),
                ((-.10,.41),(.34,.81)),((.34,.81),(.55,.362))]:
        m.rod((p[0],0,p[1]),(q[0],0,q[1]),.034,color)
    m.rod((.34,0,.80),(.30,0,1.02),.028,"metall")
    m.rod((.30,-.16,1.02),(.30,.16,1.02),.025,"eisen")
    m.box((-.22,0,.90),(.29,.15,.078),"nacht",.025)
    return m


def street_furniture():
    a=Asset("stadtmoebel")
    a.block("pflasterstreifen",(0,0,.04),(10,3,.08),"pflaster")
    for x in (-3.45,-1.20):
        a.put("sitzbank",bench(),(x,.58,.08))
    for x in (-4.55,4.55):
        a.put("laterne",lamp(),(x,.94,.08))
    for x,y in ((-4.42,-.87),(-.05,.83),(4.46,-.86)):
        a.put("pflanzkuebel",planter(),(x,y,.08))
    rack=Mesh()
    for y in (-.43,.43):
        rack.rod((0,y,0),(0,y,.68),.036,"metall")
    rack.rod((0,-.43,.68),(0,.43,.68),.036,"metall")
    for i,x in enumerate((.65,1.45,2.25,3.05,3.85)):
        a.put("anlehnbuegel",rack,(x,-.10,.08))
        if i in (0,2,3):
            a.put("fahrrad",bicycle(("rot","blau","gruen")[i%3]),(x+.13,-.13,.08),math.pi/2)
    return a

@CACHE
def vehicle_wheel(r, tram):
    m=Mesh()
    # Axialsymmetrisch um lokales X, Ursprung in der Achse. Felgen beidseitig.
    for a,b,radius,mat in [(-.12,.12,r,"eisen" if tram else "gummi"),
                           (-.132,.132,r*.63,"metall"),(-.145,.145,r*.24,"nacht")]:
        m.rod((a,0,0),(b,0,0),radius,mat,24)
    for i in range(8):
        angle=TAU*i/8
        y,z=r*.44*cos(angle),r*.44*sin(angle)
        m.rod((-.137,y,z),(.137,y,z),r*.047,"eisen",6)
    return m


def destination(m,y,z,tram):
    m.box((0,y,z),(1.66,.063,.32),"nacht",.035)
    # Punktmatrix: Liniennummer und Fahrziel als amberfarbene Anzeige.
    glyphs={"0":("111","101","101","101","111"),"6":("111","100","111","101","111"),
             "2":("111","001","111","100","111"),"4":("101","101","111","001","001")}
    for j,digit in enumerate("06" if tram else "24"):
        for row,mask in enumerate(glyphs[digit]):
            for col,value in enumerate(mask):
                if value=="1":
                    m.box((-.68+j*.22+col*.052,y-.037,z+.097-row*.048),(.04,.018,.035),"gelb")
    for x,width,dz in ((.15,.50,.05),(.52,.16,.05),(.19,.62,-.055)):
        m.box((x,y-.037,z+dz),(width,.018,.033),"gelb")


def vehicle_body(length,axles,tram,front):
    m=Mesh()
    w=2.56 if tram else 2.50
    half=length/2
    radius=.43 if tram else .50
    skirt=.34 if tram else .38
    shoulder=1.23
    # Schürze mit ausgesparten Radläufen. Die Deckflächen werden entlang X extrudiert.
    profile=[(-half+.10,skirt)]
    for axle in axles:
        for i in range(13):
            angle=math.pi*(1-i/12)
            profile.append((axle+(radius+.085)*cos(angle),radius+(radius+.085)*sin(angle)))
    profile.extend([(half-.10,skirt),(half-.10,shoulder),(-half+.10,shoulder)])
    base_mat="weiss" if tram else "blau"
    m.gable(0,w-.05,profile,base_mat)
    for z1,z2,mat in ((shoulder,1.43,"blau"),(1.43,1.65,"weiss"),
                       (1.65,2.70,"nacht"),(2.70,2.97,"weiss" if tram else "blau")):
        rings=[[(x,y,z) for x,y in outline(w,length,.29)] for z in (z1,z2)]
        m.sweep(rings,mat)
    m.sweep([[(x,y,z) for x,y in outline(ww,dd,.31)]
             for ww,dd,z in ((w,length,2.97),(w-.13,length-.16,3.10))],"weiss")
    m.box((0,0,1.01),(w-.55,length-.38,.43),"nacht",.05)
    # Fensterteilungen und geschlossene Doppeltüren auf der Bordsteinseite.
    bays=8 if tram else 7
    span=length-.92
    for side in (-1,1):
        for i,y in enumerate(centers(span,bays)):
            x=side*(w/2+.013)
            width=span/bays-.12
            if side==1 and i in (0,bays-3):
                m.box((x,y,1.47),(.044,width,2.16),"eisen",.03)
                for direction in (-1,1):
                    m.box((x+side*.035,y+direction*width*.246,1.75),
                          (.028,width*.443,1.44),"glashell",.025)
                    m.box((x+side*.041,y+direction*width*.246,.65),
                          (.029,width*.443,.21),"gelb")
            else:
                m.box((x,y,2.17),(.035,width,.92),"glas",.055)
                m.box((x+side*.022,y,2.43),(.020,width,.032),"metall")
    for side in (-1,1):
        y=side*(half+.010)
        m.box((0,y,2.13),(w-.61,.037,.94),"glashell",.075)
        m.box((0,y+side*.027,2.07),(.055,.026,.81),"eisen")
        for x in (-.85,.85):
            m.box((x,y,1.38),(.26,.069,.135),"weiss" if side==-1 and front else "rot",.025)
        m.box((0,y,1.16),(1.32,.060,.14),"nacht",.018)
    if front:
        destination(m,-half-.044,2.78,tram)
        for x in (-.56,.56):
            m.rod((x-.19,-half-.04,1.77),(x+.22,-half-.04,2.01),.017,"eisen",6)
    if not tram:
        for i in range(7):
            m.box((-w/2-.027,half-1.05,.64+i*.075),(.046,1.05,.033),"nacht")
    m.box((0,.62,3.23),(1.67,2.50,.28),"metall",.09)
    for y in centers(1.97,7):
        m.box((0,y+.62,3.376),(1.25,.085,.024),"eisen")
    if tram:
        # Nur das freie Wagenende verjüngt sich. Der Faltenbalg schließt am geraden Ende an.
        sign=-1 if front else 1
        m.box((0,sign*(half-.05),.62),(1.88,.21,.36),"blau",.07)
        for x in (-.70,.70):
            m.box((x,sign*(half+.026),1.54),(.45,.062,.08),"weiss" if front else "rot",.018)
        for i,(x,y,z) in enumerate(m.vertices):
            t=max(0,min(1,(sign*y-half+1.55)/1.55))
            rake=max(0,min(1,(z-.68)/2.45))
            m.vertices[i]=(x*(1-.16*t),y-sign*t*.84*rake,z)
    return m


def transit(tram):
    a=Asset("strassenbahn" if tram else "bus")
    length=14.63 if tram else 11.88
    sections=(-7.67,7.67) if tram else (0,)
    axles=(-4.75,4.75) if tram else (-3.64,3.44)
    r=.43 if tram else .50
    for section,cy in enumerate(sections):
        a.put("wagenkasten_"+("vorn" if section==0 else "hinten"),
              vehicle_body(length,axles,tram,section==0),(0,cy,0))
        for i,local_y in enumerate(axles):
            for side,tag in ((-1,"l"),(1,"r")):
                a.put(f"rad_{a.name}_{section+1}_{i+1}_{tag}",vehicle_wheel(r,tram),
                      (side*(1.18 if tram else 1.16),cy+local_y,r))
    if tram:
        m=Mesh()
        for i in range(7):
            m.box((0,(i-3)*.11,1.67),(2.34,.075,2.52),"gummi",.07)
        m.box((0,0,1.65),(2.18,.86,2.36),"nacht",.06)
        a.put("faltenbalg",m)
        p=Mesh()
        p.box((0,0,.11),(1.40,2.24,.22),"eisen",.06)
        for x in (-.44,.44):
            for sign in (-1,1):
                p.rod((x,0,.23),(x,sign*.88,.94),.053,"eisen")
                p.rod((x,sign*.88,.94),(x,.12,1.57),.047,"metall")
        p.rod((-.94,.12,1.59),(.94,.12,1.59),.055,"nacht")
        for side in (-1,1):
            p.rod((side*.94,.12,1.59),(side*1.07,.12,1.47),.035,"metall")
        a.put("stromabnehmer",p,(0,3.44,3.10))
    return a


def playground():
    a=Asset("spielplatz")
    a.block("fallschutz",(0,0,.055),(15,12,.11),"fallschutz",.18)
    pit=Mesh()
    pit.box((0,0,.065),(4.4,3,.13),"sand",.07)
    for sign in (-1,1):
        pit.box((0,sign*1.50,.14),(4.7,.19,.28),"holz",.045)
        pit.box((sign*2.25,0,.14),(.20,2.85,.28),"holz",.045)
        pit.box((sign*1.96,1.25,.30),(.73,.58,.11),"gruen",.025)
    for x,y,h in ((.46,.08,.34),(.81,.11,.36),(.62,.41,.48)):
        pit.lathe((x,y),[(.21,.13),(.17,h)],"sand",9)
    a.put("sandkasten",pit,(-4.45,-3.62,.11))
    m=Mesh()
    # Turm mit gedecktem Podest, Aufstiegsleiter und gebogener Rutschbahn nach Süden.
    for x in (-.82,.82):
        for y in (-.79,.79):
            m.box((x,y,1.57),(.13,.13,3.14),"holz",.025)
    m.box((0,0,1.45),(1.80,1.75,.19),"holz",.03)
    for x in (-.82,.82):
        m.box((x,0,2.04),(.12,1.68,.68),"gruen",.035)
    m.gable(0,2.16,[(-1.05,3.11),(1.05,3.11),(0,3.82)],"rot")
    for x in (-.43,.43):
        m.rod((x,1.55,.02),(x,.74,1.57),.047,"metall")
    for i in range(1,7):
        t=i/7
        m.rod((-.44,1.55-.81*t,.02+1.55*t),(.44,1.55-.81*t,.02+1.55*t),.044,"holz")
    profile=[(-4.06,.22),(-3.80,.22),(-3.44,.30),(-1.57,1.37),(-1.14,1.51),(-.75,1.53)]
    for (y,z),(v,h) in zip(profile,profile[1:]):
        m.gable(0,.91,[(y,z-.05),(v,h-.05),(v,h),(y,z)],"metall")
        for x in (-.47,.47):
            m.gable(x,.075,[(y,z-.05),(v,h-.05),(v,h+.19),(y,z+.19)],"gelb")
    a.put("rutschenturm",m,(0,-.20,.11))
    s=Mesh()
    for x in (-2.25,2.25):
        for y in (-1.18,1.18):
            s.rod((x,y,0),(x,0,2.87),.091,"holz")
    s.rod((-2.41,0,2.86),(2.41,0,2.86),.10,"gruen")
    for x in (-.97,.97):
        for u in (-.26,.26):
            s.rod((x+u,-.08,.61),(x+u,0,2.83),.024,"metall")
        s.box((x,-.08,.56),(.65,.30,.105),"rot",.04)
    a.put("schaukel",s,(-3.95,3.42,.11))
    k=Mesh()
    for x in (-1.42,1.42):
        for y in (-1.24,1.24):
            k.rod((x,y,0),(x,y,2.49),.086,"holz")
    for y in (-1.24,1.24):
        k.rod((-1.48,y,2.44),(1.48,y,2.44),.067,"rot")
    for x in centers(3.03,8):
        k.rod((x,-1.24,2.43),(x,1.24,2.43),.042,"metall")
    for i in range(1,7):
        k.rod((-1.42,-1.24,i*.345),(-1.42,1.24,i*.345),.04,"gruen")
    for x in centers(2.78,6):
        k.rod((x,1.24,.15),(x,1.24,2.43),.024,"weiss",6)
    for z in (.36,.75,1.14,1.53,1.92):
        k.rod((-1.42,1.24,z),(1.42,1.24,z),.025,"weiss",6)
    a.put("klettergeruest",k,(4.51,1.71,.11))
    a.put("sitzbank",bench(),(4.52,-4.76,.11),math.pi)
    return a


def tower_crane():
    mast=Mesh()
    mast.box((0,0,.31),(3.44,3.44,.62),"beton",.10)
    h=29.80
    corners=[(-.76,-.76),(.76,-.76),(.76,.76),(-.76,.76)]
    for x,y in corners:
        mast.rod((x,y,.55),(x,y,h),.11,"gelb")
    for i in range(15):
        z=.60+(h-.60)*i/15
        top=.60+(h-.60)*(i+1)/15
        for (x,y),(u,v) in zip(corners,corners[1:]+corners[:1]):
            mast.rod((x,y,z),(u,v,z),.064,"gelb",6)
            mast.rod((x,y,top if i%2 else z),(u,v,z if i%2 else top),.060,"gelb",6)
    mast.lathe((0,0),[(1.02,h-.22),(1.02,h+.13),(.83,h+.23)],"eisen")
    rotor=Mesh()
    rotor.box((0,0,.29),(2.36,2.32,.58),"gelb",.07)
    # Dreigurt-Fachwerk, Gegenausleger, Abspannung und Haken in einem drehbaren Mesh.
    start,end=-5.3,18.15
    section=((-.54,.60),(.54,.60),(0,1.62))
    for y,z in section:
        rotor.rod((start,y,z),(end,y,z),.084,"gelb")
    for i in range(18):
        x=start+(end-start)*i/18
        u=start+(end-start)*(i+1)/18
        for (y,z),(v,k) in zip(section,section[1:]+section[:1]):
            rotor.rod((x,y,z),(x,v,k),.050,"gelb",6)
            rotor.rod((x,y,z),(u,v,k),.048,"gelb",6)
    for y in (-.61,.61):
        rotor.rod((-1.42,y,.64),(-.22,0,5.02),.080,"gelb")
        rotor.rod((1.06,y,.64),(-.22,0,5.02),.080,"gelb")
    for x in (start+.24,8.3,end-.18):
        rotor.rod((-.22,0,5.02),(x,0,1.63),.030,"eisen")
    for x in (-4.82,-4.04,-3.26):
        rotor.box((x,0,.34),(.72,1.63,1.04),"beton",.04)
    rotor.box((.46,-.94,.80),(1.47,.81,1.42),"gelb",.10)
    rotor.box((.50,-1.36,.98),(1.16,.05,.76),"glas",.045)
    rotor.box((11.04,0,.57),(1.08,1.21,.32),"basalt",.05)
    for y in (-.17,.17):
        rotor.rod((11.04,y,.52),(11.04,y,-7.43),.028,"eisen",6)
    rotor.box((11.04,0,-7.41),(.33,.52,.35),"gelb",.05)
    for p,q in [((11.04,0,-7.56),(11.04,0,-8.03)),((11.04,0,-8.03),(11.28,0,-8.12)),
                ((11.28,0,-8.12),(11.44,0,-7.93))]:
        rotor.rod(p,q,.065,"eisen")
    return mast,rotor,h+.23


@CACHE
def fence(width):
    m=Mesh()
    for x in (-width/2+.10,width/2-.10):
        m.box((x,0,.075),(.28,.42,.15),"beton",.024)
        m.rod((x,0,.13),(x,0,1.81),.033,"metall",6)
    for z in (.35,.80,1.25,1.72):
        m.rod((-width/2+.1,0,z),(width/2-.1,0,z),.022,"metall",6)
    for i in range(1,12):
        x=(width-.20)*(i/12-.5)
        m.rod((x,0,.35),(x,0,1.73),.013,"metall",5)
    return m


def construction():
    a=Asset("baustelle")
    a.block("baugrund",(0,0,.08),(25,20,.16),"erde",.08)
    mast,rotor,z=tower_crane()
    a.put("kranmast",mast,(-6,4.1,.16))
    a.put("rotor_kran",rotor,(-6,4.1,z+.16))
    for floor in range(3):
        x,y=3.48,-.15
        z=.16+floor*3.35
        a.block("rohbaudecke",(x,y,z+.14),(11.45,9.28,.28),"beton",.05)
        for dx in (-5.23,0,5.23):
            for dy in (-4.24,0,4.24):
                a.block("betonstuetze",(x+dx,y+dy,z+1.82),(.42,.42,3.08),"beton")
        a.block("treppenkern",(x+.60,y+2.20,z+1.81),(2.23,.24,3.06),"beton")
        for j in range(12):
            a.block("betonstufe",(x+.63,y+.28+j*.27,z+.38+j*.26),(1.55,.30,.19),"beton")
        for ysign in (-1,1):
            a.block("deckenunterzug",(x,y+ysign*4.24,z+3.24),(10.88,.44,.22),"beton")
    a.block("rohbau_abschluss",(3.48,-.15,10.34),(11.45,9.28,.29),"beton",.04)
    for x in (-1.75,3.48,8.71):
        for y in (-4.39,4.09):
            for dx in (-.12,.12):
                a.block("anschlusseisen",(x+dx,y,10.91),(.037,.037,.91),"eisen",0)
    container=Mesh()
    container.box((0,0,1.26),(5.15,2.34,2.52),"blau",.065)
    container.box((0,0,2.57),(5.29,2.48,.14),"weiss",.05)
    for i in range(23):
        x=(i-11)*.21
        container.box((x,-1.19,1.22),(.061,.054,2.24),"blau")
    container.box((-1.33,-1.23,1.51),(1.48,.09,.89),"weiss")
    container.box((-1.33,-1.29,1.51),(1.30,.045,.72),"glas")
    container.box((1.14,-1.24,1.12),(.98,.10,2.13),"weiss",.035)
    a.put("baucontainer",container,(-8.82,-4.44,.16),-math.pi/2)
    for i,x in enumerate(centers(24,6)):
        a.put("bauzaun",fence(4),(x,9.37,.16))
        if i not in (1,2):
            a.put("bauzaun",fence(4),(x,-9.37,.16))
    for side in (-1,1):
        for y in centers(18.8,5):
            a.put("bauzaun",fence(3.76),(side*12.04,y,.16),math.pi/2)
    for i in range(3):
        a.block("materialstapel",(4.10,-7.08,.31+.30*i),(3.51,1.10,.28),"holz")
    return a


def assets():
    return [a.center() for a in (
        house(1,18.5,11.8,4,"kalk","rot"),house(2,22.8,12.5,5,"ziegel","gelb"),
        house(3,26.5,13.3,6,"anthrazit","gruen"),corner_house(),market(),terrace(),
        fountain(),street_furniture(),transit(False),transit(True),playground(),construction())]

def rgba(code):
    rgb=[int(code[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)+(1.0,)


def material(bpy,key):
    color,rough,metal,trans=PALETTE[key]
    mat=bpy.data.materials.new("stadtleben_"+key)
    mat.diffuse_color=rgba(color)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    bsdf=nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=rgba(color)
    bsdf.inputs["Roughness"].default_value=rough
    bsdf.inputs["Metallic"].default_value=metal
    bsdf.inputs["Transmission Weight"].default_value=trans
    if key in ("wasser","gischt"):
        bsdf.inputs["IOR"].default_value=1.333
    if key in ("ziegel","pflaster"):
        # Fassaden aus Objektkoordinaten in Metern abwickeln. Seitenwände verwenden Y/Z.
        coord=nodes.new("ShaderNodeTexCoord")
        if key=="ziegel":
            split=nodes.new("ShaderNodeSeparateXYZ")
            link(coord.outputs["Object"],split.inputs[0])
            # Auf einer achsparallelen Fassade ist jeweils eine der beiden Koordinaten konstant.
            along=nodes.new("ShaderNodeMath")
            along.operation="ADD"
            link(split.outputs["X"],along.inputs[0])
            link(split.outputs["Y"],along.inputs[1])
            vector=nodes.new("ShaderNodeCombineXYZ")
            link(along.outputs[0],vector.inputs["X"])
            link(split.outputs["Z"],vector.inputs["Y"])
            coords=vector.outputs[0]
        else:
            coords=coord.outputs["Object"]
        brick=nodes.new("ShaderNodeTexBrick")
        link(coords,brick.inputs["Vector"])
        brick.inputs["Scale"].default_value=1
        brick.inputs["Brick Width"].default_value=.38 if key=="ziegel" else .64
        brick.inputs["Row Height"].default_value=.135 if key=="ziegel" else .40
        brick.inputs["Mortar Size"].default_value=.008 if key=="ziegel" else .012
        brick.inputs["Mortar Smooth"].default_value=.60
        brick.inputs["Color1"].default_value=rgba(color)
        brick.inputs["Color2"].default_value=rgba("A45341" if key=="ziegel" else "B9B3A6")
        brick.inputs["Mortar"].default_value=rgba("C4967B" if key=="ziegel" else "ABA79E")
        link(brick.outputs["Color"],bsdf.inputs["Base Color"])
    elif key in ("wasser","kalk","beton","holz","sand","fallschutz"):
        scale=nodes.new("ShaderNodeVectorMath")
        scale.operation="MULTIPLY"
        coords=nodes.new("ShaderNodeTexCoord")
        link(coords.outputs["Object"],scale.inputs[0])
        scale.inputs[1].default_value={"wasser":(2,5,1),"holz":(1.3,18,15)}.get(key,(14,14,14))
        noise=nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value=1
        noise.inputs["Detail"].default_value=2
        link(scale.outputs["Vector"],noise.inputs["Vector"])
        bump=nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value=.15
        bump.inputs["Distance"].default_value=.035 if key=="wasser" else .010
        link(noise.outputs["Fac"],bump.inputs["Height"])
        link(bump.outputs["Normal"],bsdf.inputs["Normal"])
    return mat


def to_blender(bpy,models):
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene.unit_settings.scale_length=1
    scene.world=None
    meshes={}
    materials={key:material(bpy,key) for key in PALETTE}
    for a in models:
        collection=bpy.data.collections.new(a.name)
        scene.collection.children.link(collection)
        for part in a.parts:
            m=part.mesh
            if m not in meshes:
                data=bpy.data.meshes.new(part.name)
                data.from_pydata(m.vertices,[],m.faces)
                keys=list(dict.fromkeys(m.materials))
                slots={key:i for i,key in enumerate(keys)}
                for key in keys:
                    data.materials.append(materials[key])
                data.polygons.foreach_set("material_index",[slots[key] for key in m.materials])
                data.update()
                meshes[m]=data
            obj=bpy.data.objects.new(part.name,meshes[m])
            collection.objects.link(obj)
            obj.location=part.pos
            obj.rotation_euler.z=part.angle
    bpy.context.view_layer.update()


def previews(bpy,models):
    from mathutils import Vector
    scene=bpy.context.scene
    helpers=bpy.data.collections.new("_hilfe")
    scene.collection.children.link(helpers)

    def helper(name,data):
        obj=bpy.data.objects.new(name,data)
        helpers.objects.link(obj)
        return obj

    cam=helper("vorschaukamera",bpy.data.cameras.new("vorschaukamera"))
    cam.data.type="ORTHO"
    cam.data.clip_end=600
    scene.camera=cam
    sun=helper("vorschau_sonne",bpy.data.lights.new("vorschau_sonne","SUN"))
    sun.data.energy=2.5
    sun.data.angle=math.radians(9)
    sun.rotation_euler=Vector((.60,.50,-1)).to_track_quat("-Z","Y").to_euler()
    world=bpy.data.worlds.new("vorschauhimmel")
    world.use_nodes=True
    bg=world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value=(.76,.85,1,1)
    bg.inputs["Strength"].default_value=.68
    scene.world=world
    floor=bpy.data.meshes.new("vorschaugrund")
    floor.from_pydata([(-400,-400,0),(400,-400,0),(400,400,0),(-400,400,0)],[],[(0,1,2,3)])
    floor.materials.append(bpy.data.materials["stadtleben_kalk"])
    floor.update()
    helper("vorschaugrund",floor).location.z=-.012
    scene.render.engine="CYCLES"
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    scene.render.resolution_x,scene.render.resolution_y=1600,1000
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGB"
    scene.view_settings.view_transform="AgX"
    folder=HERE/"vorschau"
    folder.mkdir(exist_ok=True)
    for a in models:
        for col in scene.collection.children:
            col.hide_render=col.name not in (a.name,"_hilfe")
        view=(.64,-1.45,.98)
        if a.name in ("bus","strassenbahn"):
            view=(1.60,-.83,.73)
        elif a.name in ("spielplatz","cafe_terrasse","brunnen","eckhaus"):
            view=(.88,-1.46,1.39)
        elif a.name=="marktstand_reihe":
            view=(.56,-1.60,.80)
        elif a.name=="baustelle":
            view=(.92,-1.64,.88)
        direction=Vector(view).normalized()
        rot=(-direction).to_track_quat("-Z","Y")
        inverse=rot.inverted()
        lo,hi=bounds(inverse @ Vector(p) for part in a.parts for p in part.points())
        center=(Vector(lo)+Vector(hi))*.5
        cam.data.ortho_scale=1.15*max(hi[0]-lo[0],1.6*(hi[1]-lo[1]))
        cam.rotation_euler=rot.to_euler()
        cam.location=rot @ center+direction*160
        scene.render.filepath=str(folder/(a.name+".png"))
        if "FINISHED" not in bpy.ops.render.render(write_still=True):
            raise RuntimeError(f"Vorschau fehlgeschlagen: {a.name}")


def main():
    import bpy
    import runpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    models=assets()
    to_blender(bpy,models)
    check=runpy.run_path(str(HERE/"pruefen.py"))
    check["check_scene"](bpy)
    target=HERE/"stadtleben.blend"
    bpy.ops.file.pack_all()
    with tempfile.TemporaryDirectory(prefix=".stadtleben-",dir=HERE) as temp:
        candidate=Path(temp)/target.name
        result=bpy.ops.wm.save_as_mainfile(filepath=str(candidate),copy=True,compress=True)
        if "FINISHED" not in result or not candidate.stat().st_size:
            raise RuntimeError("Speichern der Asset-Bibliothek fehlgeschlagen")
        os.replace(candidate,target)
    print(f"Gespeichert: {target}",flush=True)
    if "--nur-blend" not in sys.argv:
        previews(bpy,models)
        check["check_images"]()


if __name__=="__main__":
    main()
