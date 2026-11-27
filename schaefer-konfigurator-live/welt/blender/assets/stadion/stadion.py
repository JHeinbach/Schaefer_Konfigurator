# Inhalt: Stadion und Open-Air-Gelände als metrische Bausteine für die SCHÄFER Produktwelt.
# Blender -b --factory-startup --python-exit-code 1 --python /absoluter/pfad/stadion.py
# Optionen nach --: --nur-blend, --cpu, --samples 32, --prozent 100, --bilder stadion,konzert
# Ohne Blender: python3 stadion.py --entwurfspruefung (prüft das Geometriemodell vor der Übergabe).
import argparse
import math
import os
import random
import sys
from collections import Counter
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from uuid import uuid4

DIR = Path(__file__).resolve().parent
SEAT_PITCH = .535
TAU = math.tau
PI = math.pi

# Die Palette nutzt sRGB. Der Materialaufbau rechnet sie in szenenlineare Werte um.
# Name, Farbe, Rauheit, Metall, Emissionsstärke.
PALETTE = {
    "beton": ("BDC0B9", .78, 0, 0), "stufe": ("879393", .79, 0, 0),
    "kalk": ("E8E4D8", .70, 0, 0), "asphalt": ("545B60", .86, 0, 0),
    "gummi": ("242832", .77, 0, 0), "stahl": ("73818C", .36, 1, 0),
    "inox": ("DAE2E5", .29, 1, 0), "alu": ("BDC8CE", .38, 1, 0),
    "nacht": ("26374A", .45, .24, 0), "glas": ("63919D", .16, .08, 0),
    "membran": ("E9E6D8", .48, .06, 0), "silberweiss": ("D0D9DB", .41, .50, 0),
    "lichtband": ("A9CFD4", .29, .18, 0), "lack": ("009FE3", .43, 0, 0),
    "ultramarin": ("205094", .44, 0, 0), "see": ("4387BB", .45, 0, 0),
    "weiss": ("F7F3E8", .48, 0, 0), "spindgrau": ("CBD3D2", .38, .24, 0),
    "eiche": ("B8834F", .52, 0, 0), "rasen": ("548345", .88, 0, 0),
    "rasen_hell": ("689853", .88, 0, 0), "vorfeld": ("427A53", .87, 0, 0),
    "wiese": ("8D9C69", .90, 0, 0), "kies": ("BBAC8E", .88, 0, 0),
    "kupfer": ("DE744F", .44, .10, 0), "safran": ("F5BF57", .44, 0, 0),
    "mint": ("60BCAA", .45, 0, 0), "pflaume": ("755485", .49, 0, 0),
    "rosa": ("C37D8F", .51, 0, 0), "schiefer": ("475363", .69, 0, 0),
    "haut_a": ("D6A182", .65, 0, 0), "haut_b": ("AB7353", .67, 0, 0),
    "haut_c": ("80533F", .65, 0, 0), "haar": ("503C32", .69, 0, 0),
    "pixel": ("142638", .40, .18, .06), "led_eis": ("51D8DC", .38, .12, .75),
    "led_rot": ("FF946E", .40, .12, .62), "led_iris": ("AC93E3", .38, .12, .6),
    "scheinwerfer": ("F5E6BD", .27, .2, .55),
}


def sub(a, b):
    return tuple(x-y for x, y in zip(a, b))


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def unit(v):
    n = math.hypot(*v)
    return tuple(x/n for x in v)


class Mesh:
    """Gemeinsame Daten für alle Vorkommen eines Bauteils, in lokalen Metern."""
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.slots = []
        self.indices = []

    def patch(self, verts, faces, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        base = len(self.verts)
        self.verts.extend(verts)
        for face in faces:
            self.faces.append(tuple(base+i for i in face))
            self.indices.append(self.slots.index(mat))

    def quad(self, a, b, c, d, mat):
        self.patch((a,b,c,d), [(0,1,2,3)], mat)

    def box(self, c, dims, mat, bevel=0):
        # Abgeschrägte Längskanten und zwei umlaufende Fasenringe ohne Modifier.
        x,y,z = c
        w,h,k = (a/2 for a in dims)
        f = min(bevel, w*.42, h*.42, k*.42)
        if f:
            def ring(a,b,r):
                return [(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
            rings = [(ring(w-f,h-f,f*.4),-k),(ring(w,h,f),-k+f),
                     (ring(w,h,f),k-f),(ring(w-f,h-f,f*.4),k)]
        else:
            profile = [(-w,-h),(w,-h),(w,h),(-w,h)]
            rings = [(profile,-k),(profile,k)]
        n = len(rings[0][0])
        verts = [(x+i,y+j,z+l) for pts,l in rings for i,j in pts]
        faces = [tuple(reversed(range(n)))]
        for row in range(len(rings)-1):
            base = row*n
            faces.extend((base+i,base+(i+1)%n,base+n+(i+1)%n,base+n+i) for i in range(n))
        faces.append(tuple(range(len(verts)-n,len(verts))))
        self.patch(verts, faces, mat)

    def rod(self, a, b, radius, mat, sides=8, tip=None):
        direction = unit(sub(b,a))
        u = unit(cross(direction, (0,0,1) if abs(direction[2]) < .88 else (0,1,0)))
        v = cross(direction, u)
        verts = []
        for center, rad in ((a,radius),(b,radius if tip is None else tip)):
            for i in range(sides):
                t = TAU*i/sides
                verts.append(tuple(center[k]+rad*(u[k]*math.cos(t)+v[k]*math.sin(t)) for k in range(3)))
        faces = [tuple(reversed(range(sides))),tuple(range(sides,2*sides))]
        faces.extend((i,(i+1)%sides,sides+(i+1)%sides,sides+i) for i in range(sides))
        self.patch(verts,faces,mat)

    @property
    def triangles(self):
        return sum(len(f)-2 for f in self.faces)


@dataclass
class Part:
    name: str
    mesh: Mesh
    loc: tuple
    rot: float
    scale: tuple
    parent: str | None


@dataclass
class Label:
    name: str
    body: str
    loc: tuple
    size: float
    mat: str
    rot: float


class Asset:
    def __init__(self, name):
        self.name = name
        self.parts = []
        self.labels = []
        self.pivots = {}
        self.counts = Counter()

    def put(self, name, mesh, loc=(0,0,0), rot=0, scale=(1,1,1), parent=None):
        self.parts.append(Part(name, mesh, loc, rot, scale, parent))

    def box(self, name, loc, dims, mat, bevel=0, rot=0, parent=None):
        self.put(name, block(dims,mat,bevel),loc,rot,parent=parent)

    def label(self, name, body, loc, size, mat="weiss", rot=0):
        self.labels.append(Label(name,body,loc,size,mat,rot))


@lru_cache(None)
def block(dims, mat, bevel=0):
    m = Mesh("kantteil_"+mat)
    m.box((0,0,0),dims,mat,bevel)
    return m


def midpoint(a,b):
    return tuple((x+y)*.5 for x,y in zip(a,b))


def bay_list():
    """Gegenuhrzeigersinn. Der variable Radius verbindet vier Geraden tangential."""
    result = []
    def straight(group, ax, ay, bx, by, nx, ny, bays):
        for i in range(bays):
            def at(r,t,i=i):
                f = (i+t)/bays
                return (ax+(bx-ax)*f+r*nx,ay+(by-ay)*f+r*ny)
            result.append((group,at))
    def corner(group, x, y, start):
        for i in range(4):
            def at(r,t,i=i):
                a = start+(i+t)*PI/8
                return (x+r*math.cos(a),y+r*math.sin(a))
            result.append((group,at))
    straight("haupt",-47,-29,47,-29,0,-1,8)
    corner("ost",47,-29,-PI/2)
    straight("ost",47,-29,47,29,1,0,5)
    corner("nord",47,29,0)
    straight("nord",47,29,-47,29,0,1,8)
    corner("west",-47,29,PI/2)
    straight("west",-47,29,-47,-29,-1,0,5)
    corner("haupt",-47,-29,PI)
    return result


def rounded_pad(asset,name,width,depth,rad,z,height,mat):
    m = Mesh(name)
    pts = []
    for cx,cy,start in [(1,-1,-PI/2),(1,1,0),(-1,1,PI/2),(-1,-1,PI)]:
        for i in range(9):
            a=start+i*PI/16
            pts.append((cx*(width/2-rad)+rad*math.cos(a),cy*(depth/2-rad)+rad*math.sin(a)))
    n=len(pts)
    m.patch([(x,y,z+dz) for dz in (0,height) for x,y in pts],
            [tuple(reversed(range(n))),tuple(range(n,2*n))]+
            [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mat)
    asset.put(name,m)


def pitch(s):
    s.box("rasensaum",(0,0,.22),(122,83,.16),"vorfeld",.05)
    for i in range(18):
        s.box("rasen_maehbahn",(-52.5+(i+.5)*105/18,0,.32),(105/18,68,.05),
              "rasen" if i%2 else "rasen_hell")
    m = Mesh("kreidung")
    def line(a,b):
        w=.075
        dx,dy=unit(sub(b,a))
        m.quad((a[0]-dy*w,a[1]+dx*w,.350),(a[0]+dy*w,a[1]-dx*w,.350),
               (b[0]+dy*w,b[1]-dx*w,.350),(b[0]-dy*w,b[1]+dx*w,.350),"weiss")
    def arc(x,y,r,start,end,n):
        p = (x+r*math.cos(start),y+r*math.sin(start))
        for i in range(1,n+1):
            a=start+(end-start)*i/n
            q=(x+r*math.cos(a),y+r*math.sin(a))
            line(p,q)
            p=q
    for y in (-34,34):
        line((-52.5,y),(52.5,y))
    line((0,-34),(0,34))
    arc(0,0,9.15,0,TAU,96)
    for x in (-41.5,0,41.5):
        m.rod((x,0,.347),(x,0,.352),.16,"weiss",20)
    for side in (-1,1):
        x=52.5*side
        line((x,-34),(x,34))
        for depth,half in [(16.5,20.16),(5.5,9.16)]:
            end=x-side*depth
            line((end,-half),(end,half))
            for y in (-half,half):
                line((x,y),(end,y))
        angle=math.acos(5.5/9.15)
        center=PI if side==1 else 0
        arc(side*41.5,0,9.15,center-angle,center+angle,40)
        for ysign in (-1,1):
            a={(1,1):PI,(1,-1):PI/2,(-1,1):3*PI/2,(-1,-1):0}[side,ysign]
            arc(x,ysign*34,1,a,a+PI/2,12)
        s.put("tor_netzrahmen",goal(),(x,0,.35),0 if side==1 else PI)
    s.put("spielfeld_linien",m)


@lru_cache(None)
def goal():
    m=Mesh("tor")
    for y in (-3.66,3.66):
        m.rod((0,y,0),(0,y,2.44),.06,"weiss",12)
        m.rod((0,y,2.44),(1.6,y,2.2),.045,"weiss")
        m.rod((1.6,y,2.2),(2.05,y,.02),.045,"weiss")
        for i in range(1,7):
            t=i/7
            m.rod((1.6*t,y,2.44-.24*t),(2.05*t,y,.04),.014,"weiss",4)
    m.rod((0,-3.66,2.44),(0,3.66,2.44),.06,"weiss",12)
    for i in range(35):
        y=-3.66+7.32*i/34
        m.rod((0,y,2.44),(1.6,y,2.2),.014,"weiss",4)
        m.rod((1.6,y,2.2),(2.05,y,.02),.014,"weiss",4)
    for i in range(12):
        t=i/11
        x=2.05-.45*t
        m.rod((x,-3.66,.02+2.18*t),(x,3.66,.02+2.18*t),.014,"weiss",4)
    return m


@lru_cache(None)
def seat_bank(n,mat):
    """Ein verknüpfter Sitzblock. Alle Sitze blicken in lokaler +Y-Richtung."""
    m=Mesh("sitzblock_%02d_%s"%(n,mat))
    # Durchgehend gekantete Sitzschale. Ein Profil bildet Sitzfläche und Rücken.
    profile=[(.218,.395),(.22,.45),(.13,.488),(-.115,.455),(-.165,.735),
             (-.21,.765),(-.238,.73),(-.18,.401)]
    for i in range(n):
        x=(i-(n-1)/2)*SEAT_PITCH
        pts=[(x+w,y,z) for w in (-.215,.215) for y,z in profile]
        k=len(profile)
        faces=[tuple(reversed(range(k))),tuple(range(k,2*k))]
        faces.extend((j,(j+1)%k,k+(j+1)%k,k+j) for j in range(k))
        m.patch(pts,faces,mat)
    m.box((0,-.045,.32),(n*SEAT_PITCH-.1,.12,.13),"stahl")
    for x in (-(n-1)*.18,(n-1)*.18):
        m.box((x,-.045,.155),(.09,.15,.31),"nacht")
    return m


def solid_strip(mesh, at, inner, outer, low, high, material, t0=0, t1=1):
    """Trittfläche und sichtbare Setzstufe eines Sektors."""
    a, b = at(inner,t0), at(inner,t1)
    c, d = at(outer,t1), at(outer,t0)
    mesh.quad((*a,high),(*d,high),(*c,high),(*b,high),material)
    if high > low:
        mesh.quad((*a,low),(*a,high),(*b,high),(*b,low),material)


def bowl(s,bays):
    terrace = Mesh("rang_betonfertigteile")
    for idx,(side,at) in enumerate(bays):
        has_tunnel = idx in (1,6,14,22,27,35)
        for row in range(32):
            r = 14 + .82*row + (1.65 if row>=16 else 0)
            z = 1.18 + .435*row
            # Je Tribüne führen echte Aussparungen vom Umlauf in die Ränge.
            intervals = ((0,.36),(.64,1)) if has_tunnel and 15<=row<20 else ((0,1),)
            for t0,t1 in intervals:
                if row==16:
                    solid_strip(terrace,at,r-1.65,r,z-.435,z-.435,"kalk",t0,t1)
                solid_strip(terrace,at,r,r+.82,z-.435 if row else .18,z,"stufe",t0,t1)
                a,b = at(r+.40,t0),at(r+.40,t1)
                length = math.dist(a,b)
                n = int((length-1.12)/SEAT_PITCH)
                if n<1:
                    continue
                angle = math.atan2(b[1]-a[1],b[0]-a[0])
                wave = round(2.6*math.cos(idx*TAU/14))
                mat = "weiss" if row in (8+wave,9+wave,23+wave,24+wave) else (
                    "see" if (row//4+idx//2)%5==0 else "ultramarin")
                s.put("sitzreihe_"+side,seat_bank(n,mat),(*midpoint(a,b),z),angle)
                s.counts["sitzplaetze"] += n
            if row:
                half = .47/math.dist(at(r,0),at(r,1))
                for t0,t1 in ((0,half),(1-half,1)):
                    solid_strip(terrace,at,r-.38,r,z-.435,z-.217,"beton",t0,t1)
        if has_tunnel:
            foot,back = 14+.82*15,14+.82*20+1.65
            floor = 1.18+.435*14
            solid_strip(terrace,at,foot,back,floor,floor,"beton",.36,.64)
            a,b = at(back,.36),at(back,.64)
            terrace.quad((*a,floor),(*b,floor),(*b,floor+2.60),(*a,floor+2.60),"nacht")
            for t in (.36,.64):
                a,b = at(foot,t),at(back,t)
                terrace.quad((*a,floor),(*b,floor),(*b,floor+2.60),(*a,floor+.30),"beton")
                terrace.rod((*a,floor+.90),(*b,floor+3.23),.056,"alu")
        a,b = at(42,0),at(42,1)
        terrace.quad((*a,.18),(*b,.18),(*b,14.665),(*a,14.665),"beton")
    s.put("tribuenen_stufen",terrace)


@lru_cache(None)
def perf_panel():
    """Gefaltete Lochblechkassette, normiert auf einen Meter Breite und Höhe."""
    m=Mesh("lochblech_rundloch_versatz")
    for j in range(11):
        for i in range(9):
            x=(i+.5)/9-.5
            z=(j+.5)/11
            # Acht Punkte außen wie innen halten die Durchbrüche offen.
            outer=[(-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)]
            f=.51+.18*math.sin(i*.62+j*.72)
            pts=[(x+u/18,0,z+v/22) for u,v in outer]
            pts.extend((x+f*u/math.hypot(u,v)/18,0,z+f*v/math.hypot(u,v)/22) for u,v in outer)
            m.patch(pts,[(k,(k+1)%8,8+(k+1)%8,8+k) for k in range(8)],"alu")
    for x in (-.497,.497):
        m.box((x,.075,.5),(.006,.15,1),"inox")
    return m


ROOF="dach_tribuene_haupt"


def canopy(s,bays):
    s.pivots[ROOF]=(0,-68,24)
    for idx,(side,at) in enumerate(bays):
        parent=ROOF if side=="haupt" else None
        roof=Mesh("faltdach_"+side)
        ribs=Mesh("fachwerk_"+side)
        def top(r,t):
            # Traufkante steigt nach außen an. Gefaltete Bahnen bekommen ein eigenes Glanzlicht.
            u=(r-21)/35
            return 19.8+5.8*u+1.2*math.sin(PI*t)*(.5+.5*u)
        for j in range(4):
            u,v=j/4,(j+1)/4
            for ri,ro,material in [(21,25,"lichtband"),(25,46,"membran"),(46,56,"silberweiss")]:
                roof.quad((*at(ri,u),top(ri,u)),(*at(ro,u),top(ro,u)),
                          (*at(ro,v),top(ro,v)),(*at(ri,v),top(ri,v)),material)
            for r,h,mat in [(21,.54,"kalk"),(56,.86,"silberweiss")]:
                roof.quad((*at(r,u),top(r,u)-h),(*at(r,v),top(r,v)-h),
                          (*at(r,v),top(r,v)),(*at(r,u),top(r,u)),mat)
            if j:
                ribs.rod((*at(21,u),top(21,u)+.015),(*at(56,u),top(56,u)+.015),.065,"inox",6)
        # Dreigurt-Kragträger auf einer geneigten, außenliegenden Stütze.
        for r in (21,28,35,42,49):
            def chord(rad,t,down):
                return (*at(rad,t),top(rad,t)-down)
            for t in (.00,.07):
                ribs.rod(chord(r,t,.22),chord(r+7,t,.22),.14,"kalk")
                ribs.rod(chord(r,t,.22),chord(r+7,.036,1.65),.085,"stahl")
                ribs.rod(chord(r,.036,1.65),chord(r+7,t,.22),.085,"stahl")
            ribs.rod(chord(r,.036,1.65),chord(r+7,.036,1.65),.15,"kalk")
        ribs.rod((*at(49,.035),7.5),(*at(54,.035),24.55),.37,"kalk",10)
        ribs.rod((*at(49,.035),8),(*at(43,.035),21.1),.23,"stahl")
        if idx%2==0:
            # Sichtbarer Druckbock mit gespreizten Zugstäben über der gefalteten Dachhaut.
            apex=(*at(52,.50),29.10)
            for t in (.25,.75):
                ribs.rod((*at(55,t),top(55,t)),apex,.21,"kalk",10)
                ribs.rod(apex,(*at(29,t),top(29,t)+.10),.11,"stahl",8)
            ribs.rod(apex,(*at(55,.50),top(55,.50)),.14,"alu")
        s.put("haut_tribuene_"+side,roof,parent=parent)
        s.put("binder_tribuene_"+side,ribs,parent=parent)
        # Obere Kassetten hängen am Dachrand. Untere Verglasung und Eingang bleiben im Baukörper.
        for j in range(2):
            a,b=at(55.4,j/2),at(55.4,(j+1)/2)
            rot=math.atan2(b[1]-a[1],b[0]-a[0])
            span=math.dist(a,b)
            loc=midpoint(a,b)
            s.put("fassade_lochblech_"+side,perf_panel(),(*loc,12.9),rot,
                  (span-.13,1,11.85),parent)
        a,b=at(51.6,0),at(51.6,1)
        rot=math.atan2(b[1]-a[1],b[0]-a[0])
        span=math.dist(a,b)
        x,y=midpoint(a,b)
        s.box("sockel_glashalle",(x,y,5.43),(span-.08,.25,10.5),"glas",.05,rot)
        s.box("umlauf_bruestung",(x,y,11.25),(span+.02,.7,1.25),"beton",.06,rot)
        for j in range(5):
            x,y=at(51.6,(j+.5)/5)
            s.box("pfosten_foyer",(x,y,5.40),(.18,.7,10.46),"stahl",.035,rot)
        x,y=at(54,.5)
        s.box("galerie_blende",(x,y,12.25),(math.dist(at(54,0),at(54,1)),.40,.42),
              "lack" if idx%7 in (2,3) else "nacht",.045,rot)


@lru_cache(None)
def floodlight():
    m=Mesh("flutlichtmast")
    for i in (-1,1):
        for j in (-1,1):
            m.rod((i*.94,j*.94,.22),(i*.44,j*.44,27.7),.15,"stahl",10)
    for k in range(8):
        z=.22+k*3.4
        a=.94-.5*k/8
        b=a-.5/8
        for side in (-1,1):
            m.rod((-a,side*a,z),(b,side*b,z+3.4),.07,"alu")
            m.rod((side*a,a,z),(side*b,-b,z+3.4),.07,"alu")
    m.box((0,0,28),(7.7,1.8,.26),"nacht",.06)
    for i in range(6):
        for j in range(2):
            x=(i-2.5)*1.2
            z=28.8+1.14*j
            m.box((x,0,z),(1.05,.63,1.00),"nacht",.10)
            m.box((x,.32,z),(.89,.07,.82),"scheinwerfer",.03)
    m.rod((3.5,0,28.15),(3.5,0,31.65),.05,"inox")
    return m


@lru_cache(None)
def keg():
    m=Mesh("keg_edelstahl_50l")
    rings=[(0,.178),(.018,.205),(.051,.205),(.069,.19),(.156,.196),(.166,.205),
           (.184,.205),(.195,.197),(.39,.197),(.405,.205),(.424,.205),
           (.438,.194),(.531,.19),(.553,.205),(.598,.205),(.6,.175),(.557,.17)]
    n=20
    verts=[(r*math.cos(TAU*i/n),r*math.sin(TAU*i/n),z) for z,r in rings for i in range(n)]
    faces=[tuple(reversed(range(n)))]
    for j in range(len(rings)-1):
        faces.extend((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n))
    faces.append(tuple(range(len(verts)-n,len(verts))))
    m.patch(verts,faces,"inox")
    m.rod((0,0,.556),(0,0,.578),.049,"stahl",12)
    return m


@lru_cache(None)
def locker():
    m=Mesh("spind_abteil")
    m.box((0,0,.93),(.395,.51,1.86),"stahl",.018)
    m.box((0,-.256,.99),(.383,.033,1.69),"spindgrau",.012)
    for z in (.26,1.67):
        for i in range(3):
            m.box((0,-.275,z+i*.034),(.21,.008,.012),"schiefer")
    m.box((.122,-.286,1.02),(.027,.030,.10),"nacht",.005)
    m.box((0,-.277,1.48),(.105,.01,.045),"weiss")
    return m


@lru_cache(None)
def rack():
    m=Mesh("rack_42he")
    m.box((0,0,1.02),(.8,1.2,2.04),"gummi",.035)
    m.box((0,-.603,1.04),(.69,.025,1.84),"schiefer",.009)
    for i in range(18):
        z=.24+i*.091
        m.box((0,-.624,z),(.61,.035,.073),"nacht",.006)
        m.box((-.22,-.646,z),(.039,.008,.016),"led_eis")
        m.box((.11,-.645,z),(.17,.008,.025),"gummi")
    return m


@lru_cache(None)
def tap_column():
    m=Mesh("zapfsaeule")
    m.rod((0,0,0),(0,0,.51),.065,"inox",12)
    m.rod((-.29,0,.49),(.29,0,.49),.063,"inox",12)
    for i in (-1,0,1):
        m.rod((i*.19,0,.48),(i*.19,-.13,.41),.028,"stahl")
        m.rod((i*.19,-.06,.48),(i*.19,-.06,.61),.024,"nacht")
    return m


def rooms(s):
    floor=11.99
    s.box("haupt_vereinsebene",(0,-76.8,floor-.22),(90,11.5,.44),"kalk",.12)
    s.box("haupt_innenwand",(0,-72.35,floor+1.23),(88,.30,2.46),"spindgrau",.05)
    for x in (-44,-22,0,14,32,44):
        s.box("raumtrennung",(x,-76.3,floor+1.19),(.24,8.15,2.38),"kalk",.04)
    for room,x0 in enumerate((-33,-11)):
        s.box("spind_kabinenboden",(x0,-76.37,floor+.03),(21.4,7.7,.06),"schiefer")
        for x in range(20):
            for bank in (-1,1):
                s.put("spind_kabine_%d"%(room+1),locker(),
                      (x0+bank*5.1+(x-9.5)*.411,-72.83,floor+.06))
        for j in (-1,1):
            for i in (-1,1):
                x=x0+j*5.05
                y=-76.5+i*1.18
                s.box("spind_sitzbank",(x,y,floor+.53),(6.6,.44,.12),"eiche",.035)
                for k in (-1,1):
                    s.box("spind_bankfuss",(x+k*2.6,y,floor+.25),(.10,.36,.50),"nacht",.014)
        # Taktiktafel und nummernfreie Trikots machen beide Umkleiden im Aufschnitt lesbar.
        s.box("kabine_taktikrahmen",(x0,-72.57,floor+1.38),(1.53,.08,1.02),"stahl",.03)
        s.box("kabine_taktiktafel",(x0,-72.63,floor+1.38),(1.44,.035,.93),"vorfeld",.012)
        for dx in (-.62,0,.62):
            s.box("tafel_kreidung",(x0+dx,-72.656,floor+1.38),(.012,.008,.76),"weiss")
        for dz in (-.38,.38):
            s.box("tafel_kreidung",(x0,-72.656,floor+1.38+dz),(1.25,.008,.012),"weiss")
        for i in range(5):
            dx=x0-8.9+i*.48
            mat="ultramarin" if room==0 else "weiss"
            s.box("spind_trikot",(dx,-73.17,floor+1.14),(.24,.11,.49),mat,.035)
            s.box("spind_trikotaermel",(dx,-73.16,floor+1.34),(.39,.12,.14),mat,.035)
    for i in (0,1):
        s.put("rack_netzwerk_"+str(i+1),rack(),(4.5+i*1.18,-74.2,floor+.055))
    s.box("technik_doppelboden",(7,-76.6,floor+.028),(13.6,7.85,.055),"stufe")
    for x in (5.05,9.35):
        s.box("technik_trasse",(x,-73.35,floor+2.23),(.22,1.65,.12),"stahl",.016)
    for x in (9.9,11.2):
        s.box("technik_verteilung",(x,-72.70,floor+1.51),(.98,.35,1.35),"spindgrau",.025)
        s.box("technik_warnfeld",(x,-72.9,floor+1.76),(.19,.016,.14),"safran")
    s.box("technik_arbeitstisch",(8.1,-77.75,floor+.93),(3.55,.79,.10),"eiche",.025)
    for x in (6.59,9.61):
        s.box("technik_tischwange",(x,-77.75,floor+.45),(.09,.65,.90),"stahl",.018)
    s.box("technik_monitor",(8.1,-77.50,floor+1.37),(.64,.14,.40),"nacht",.02)
    s.box("technik_display",(8.1,-77.58,floor+1.37),(.57,.018,.33),"glas")
    s.box("technik_kabelrinne",(6.4,-72.64,floor+2.27),(10.5,.18,.15),"stahl",.025)
    for x in (19,26,37):
        s.box("kiosk_tresen",(x,-78.8,floor+.54),(5.6,.87,1.08),"eiche",.05)
        s.box("kiosk_arbeitsplatte",(x,-78.8,floor+1.11),(5.78,1.01,.10),"inox",.035)
        s.put("kiosk_zapfsaeule",tap_column(),(x,-78.75,floor+1.16))
        for dz in (.8,1.58):
            s.box("kiosk_regal",(x,-72.91,floor+dz),(5.35,.67,.08),"inox",.025)
            for i in range(7):
                s.box("kiosk_vorrat",(x+(i-3)*.62,-72.91,floor+dz+.19),
                      (.48,.39,.28),"eiche" if i%3 else "kalk",.02)
        for i in range(5):
            for j in range(2):
                s.put("keg_kiosk",keg(),(x+(i-2)*.47,-75.4+j*.48,floor))
    for x,body in [(-33,"HEIM"),(-11,"GAST"),(7,"TECHNIK"),(23,"KIOSK")]:
        s.label("raumzeichen",body,(x,-72.53,floor+2.1),.43,"nacht")
    for i,x in enumerate((-30,0,30)):
        s.box("portal_haupt",(x,-83.05,6.7),(15.5,2.75,1.1),"nacht",.13)
        s.label("tor_nummer","TOR  %02d"%(i+1),(x,-84.45,6.65),.72)
        for j in (-1,1):
            s.box("portal_stuetze",(x+j*7,-82.9,3.15),(.55,1.8,6),"beton",.06)
        for j in range(6):
            s.box("einlass_schleuse",(x+(j-2.5)*1.54,-84.4,.81),(.29,1.42,1.29),"stahl",.07)
    s.box("haupt_eingangsband",(0,-81.46,9.08),(29,.34,2.79),"nacht",.11)
    s.label("haupt_schriftzug","S T A D I O N",(0,-81.66,9.12),1.81)
    for x in (-32,32):
        s.box("aussenkiosk",(x,81.5,2.05),(11,3.3,3.75),"nacht",.12)
        s.box("aussenkiosk_theke",(x,83.18,1.38),(9,.42,.16),"inox",.04)
        s.box("aussenkiosk_rollladen",(x,83.15,2.38),(9,.1,1.70),"eiche",.02)


def stadium():
    s=Asset("stadion")
    rounded_pad(s,"stadion_vorplatz",220,180,43,0,.16,"beton")
    pitch(s)
    bays=bay_list()
    bowl(s,bays)
    canopy(s,bays)
    rooms(s)
    for x in (-90,90):
        for y in (-72,72):
            s.put("flutlichtmast",floodlight(),(x,y,.16),math.atan2(x,-y))
    # Hängende Anzeigetafel unter dem festen Norddach.
    for x in (-5.62,5.62):
        s.box("anzeige_haengestiel",(x,50.05,18.18),(.19,.24,3.26),"stahl",.025)
    s.box("anzeigetafel",(0,49.85,15.47),(13.6,.62,3.35),"nacht",.12)
    s.label("spielstand","HEIM     0  :  0     GAST",(0,49.51,15.52),1.02,"scheinwerfer")
    for x in (-17,17):
        s.box("trainerbank",(x,-40,.69),(9.6,.65,.51),"ultramarin",.1)
        s.box("trainerbank_regenschutz",(x,-40.13,2.35),(10,1.85,.12),"lichtband",.045)
        for dx in (-4.7,4.7):
            s.box("trainerbank_stuetze",(x+dx,-40.62,1.32),(.13,.13,1.99),"stahl")
    return s


@lru_cache(None)
def truss(length,width):
    """Verschraubter Viergurtträger. Die Trägerachse liegt auf X."""
    m=Mesh("viergurttraverse")
    h=width/2
    for y in (-h,h):
        for z in (-h,h):
            m.rod((-length/2,y,z),(length/2,y,z),.105,"alu",8)
    bays=max(1,round(length/(width*1.6)))
    for i in range(bays):
        a=length*(i/bays-.5)
        b=a+length/bays
        sign=1 if i%2 else -1
        for j in (-h,h):
            m.rod((a,j,sign*h),(b,j,-sign*h),.061,"stahl",6)
            m.rod((a,sign*h,j),(b,-sign*h,j),.061,"stahl",6)
    return m


@lru_cache(None)
def tower(height,width):
    m=Mesh("gitterturm")
    for x in (-width/2,width/2):
        for y in (-width/2,width/2):
            m.rod((x,y,0),(x,y,height),.13,"alu")
    n=round(height/1.75)
    for i in range(n):
        a=height*i/n
        b=height*(i+1)/n
        h=width/2
        for v in (-h,h):
            sign=(-1)**i
            m.rod((v,h*sign,a),(v,-h*sign,b),.065,"stahl",6)
            m.rod((h*sign,v,a),(-h*sign,v,b),.065,"stahl",6)
            m.rod((v,-h,a),(v,h,a),.06,"alu",6)
    return m


@lru_cache(None)
def led(width,height,phase):
    m=Mesh("led_wellenbild")
    m.box((0,0,height/2),(width,.48,height),"nacht",.11)
    m.box((0,-.252,height/2),(width-.18,.08,height-.18),"pixel")
    # Geschichtete Farbwellen aus Bühnen-LEDs, vom Zuschauerraum aus lesbar.
    for band,mat in enumerate(("led_iris","led_iris","led_eis","led_eis","led_rot","led_rot")):
        for i in range(42):
            def point(j,hi):
                u=j/42
                mid=.22+.083*band+.13*math.sin(u*TAU+phase+band*.20)+.055*math.sin(u*TAU*2+.35*band)
                return ((u-.5)*(width-.38),-.300,(mid+(.023 if hi else 0))*height)
            m.quad(point(i,False),point(i+1,False),point(i+1,True),point(i,True),mat)
    return m


@lru_cache(None)
def speaker():
    m=Mesh("array_modul")
    m.box((0,0,0),(1.37,.93,.53),"gummi",.07)
    m.box((0,-.47,0),(1.25,.03,.39),"schiefer",.01)
    for x in (-.34,.34):
        m.rod((x,-.48,0),(x,-.50,0),.158,"nacht",12)
    return m


@lru_cache(None)
def stage_spot(mat):
    light=Mesh("buehnenspot")
    light.box((0,0,.12),(.70,.59,.54),"gummi",.05)
    light.rod((0,-.18,.14),(0,-.41,-.04),.26,"nacht",16)
    light.rod((0,-.412,-.041),(0,-.426,-.052),.214,mat,16)
    return light


def stage(s):
    s.box("buehne_podest",(0,36,1.18),(38,17.5,2.04),"nacht",.16)
    s.box("buehne_belag",(0,36,2.25),(38.3,17.7,.15),"gummi",.05)
    s.box("hinterbuehne",(0,45.0,8.0),(37,.34,15.8),"nacht")
    for x in (-18.3,18.3):
        for y in (28.25,44.5):
            s.put("buehne_traversenturm",tower(17.65,1.32),(x,y,.16))
        s.put("buehne_seitentraverse",truss(17.3,1.22),(x,36.4,17.42),PI/2)
    for y in (28,36.4,44.6):
        s.put("buehne_dachtraverse",truss(39.4,1.42),(0,y,17.45))
    # Fünf Membranfelder spannen zwischen den hochgezogenen Firstkanten.
    m=Mesh("buehne_membrandach")
    for i in range(10):
        def roof_edge(j,y):
            return (-20+j*4,y,18.35+(1.15 if j%2 else 0)+.32*(y-27)/19)
        m.quad(roof_edge(i,27),roof_edge(i+1,27),roof_edge(i+1,46),roof_edge(i,46),"nacht")
        m.quad((*roof_edge(i,27)[:2],17.95),(*roof_edge(i+1,27)[:2],17.95),
               roof_edge(i+1,27),roof_edge(i,27),"stahl")
    s.put("buehne_dachhaut",m)
    s.put("led_hauptwand",led(24,10,.2),(0,42.5,4.1))
    for side in (-1,1):
        x=side*24.8
        s.put("led_seitenwand",led(8,9.3,side*1.2),(x,30.6,6.8))
        s.put("led_hilfsturm",tower(16.8,1.10),(x+side*3.9,31.9,.16))
        s.put("led_ausleger",truss(10.6,.75),(x,31.5,16.55))
        s.put("array_haenger",truss(4.1,.55),(side*18.4,26.7,15.9),PI/2)
        for i in range(10):
            s.put("lautsprecher_line_array",speaker(),(side*18.4,25.3+.012*i*i,15.2-.52*i))
        for i in range(4):
            s.box("subwoofer",(side*(8+2*i),26.7,.87),(1.88,1.25,1.4),"gummi",.1)
        for i in range(6):
            s.box("buehnentreppe",(side*13,26.5-i*.38,.16+(6-i)*.18),
                  (2.3,.42,(6-i)*.36),"stahl",.035)
    s.box("drumriser",(0,38.8,2.70),(6,4.2,.78),"schiefer",.07)
    kit=Mesh("schlagzeug")
    kit.rod((0,.1,.64),(0,-.59,.64),.58,"kupfer",20)
    kit.rod((0,-.595,.64),(0,-.61,.64),.53,"kalk",20)
    for x,y,z in [(-.80,.21,1.05),(.72,.45,.98),(.32,-.16,1.31)]:
        kit.rod((x,y,z-.33),(x,y,z),.27,"kupfer",12)
        kit.rod((x,y,z),(x,y,z+.015),.27,"weiss",12)
    for x in (-1.35,.98):
        kit.rod((x,.38,.04),(x,.38,1.76),.028,"inox")
        kit.rod((x,.38,1.73),(x,.38,1.80),.39,"safran",16,.065)
    s.put("backline_schlagzeug",kit,(0,38.2,3.09))
    m=Mesh("mikrofon")
    m.rod((0,0,.04),(0,0,1.65),.027,"stahl")
    m.rod((0,0,1.65),(.38,-.18,1.79),.035,"gummi")
    m.rod((0,0,0),(0,0,.05),.25,"gummi",12)
    for x in (-8,-2,5):
        s.put("mikrofonstaender",m,(x,30,2.325))
    # Verstärker, Stagepiano und schräg aufgestellte Monitorboxen staffeln das Podest.
    for x in (-12.2,11.4):
        for dx in (-1.14,1.14):
            s.box("backline_verstaerker",(x+dx,39.4,3.37),(2.06,1.10,2.08),"gummi",.11)
            s.box("backline_frontgitter",(x+dx,38.82,3.42),(1.81,.065,1.61),"schiefer",.02)
    piano=Mesh("stagepiano")
    piano.box((0,0,1.08),(1.78,.55,.21),"kupfer",.055)
    piano.box((0,-.13,1.20),(1.61,.25,.044),"weiss")
    for i in range(24):
        if i%7 not in (2,6):
            piano.box(((i-11.5)*.065,-.06,1.238),(.033,.14,.045),"gummi")
    for side in (-1,1):
        piano.rod((side*.64,0,.02),(-side*.63,0,1.02),.04,"stahl")
    s.put("backline_stagepiano",piano,(-6.5,34.5,2.325),-.19)
    for x in (-12,-6,0,6,12):
        s.put("buehnenmonitor",speaker(),(x,28.6,2.64),PI,scale=(1.06,1.0,1.12))
    s.box("podest_lichtkante",(0,27.13,2.03),(37.4,.10,.12),"led_eis",.025)
    for i in range(12):
        s.put("buehnenleuchte",stage_spot(("led_rot","led_eis","scheinwerfer")[i%3]),((i-5.5)*2.48,28.3,16.30))
    s.box("buehne_schriftband",(0,27.02,17.47),(14,.34,1.35),"nacht",.08)
    s.label("buehne_schriftzug","O P E N   A I R",(0,26.83,17.47),.91)


@lru_cache(None)
def fence(style):
    m=Mesh("zaunfeld_"+style)
    if style=="bauzaun":
        w=3.4
        h=2.04
        for x in (-w/2,w/2):
            m.rod((x,0,.06),(x,0,h),.032,"stahl")
        for z in (.24,h):
            m.rod((-w/2,0,z),(w/2,0,z),.028,"stahl")
        for i in range(1,14):
            x=w*(i/14-.5)
            m.rod((x,0,.24),(x,0,h),.009,"alu",4)
        for i in range(1,6):
            z=.24+(h-.24)*i/6
            m.rod((-w/2,0,z),(w/2,0,z),.009,"alu",4)
        m.box((-w/2,0,.09),(.25,.66,.18),"beton",.035)
    else:
        w=2.4
        h=1.14
        for x in (-1.17,1.17):
            m.rod((x,0,.04),(x,0,h),.039,"alu")
            m.box((x,0,.05),(.13,.66,.1),"stahl",.018)
        for z in (.25,h):
            m.rod((-w/2,0,z),(w/2,0,z),.04,"alu")
        for i in range(12):
            x=(i-5.5)*.18
            m.rod((x,0,.25),(x,0,h),.019,"stahl",6)
    return m


def fence_line(s,start,end,style):
    length=math.dist(start,end)
    standard=3.4 if style=="bauzaun" else 2.4
    n=max(1,round(length/standard))
    dx,dy=sub(end,start)
    for i in range(n):
        t=(i+.5)/n
        s.put(style+"_feld",fence(style),(start[0]+t*dx,start[1]+t*dy,.16),
              math.atan2(dy,dx),scale=(length/(n*standard),1,1))


def front_of_house(s):
    for x in (-4.15,4.15):
        for y in (-24.8,-18.3):
            s.put("foh_turm",tower(7.1,.45),(x,y,.16))
    for z in (2.34,5.65,7.55):
        s.box("foh_deck",(0,-21.55,z),(9.6,7.7,.24),"nacht",.08)
    for x in (-4.2,4.2):
        s.box("foh_seitenblende",(x,-21.6,3.03),(.18,6.8,1.15),"nacht")
    s.box("foh_mischpult",(0,-20.2,3.25),(5.5,1.32,.65),"schiefer",.085)
    for x in (-1.5,0,1.5):
        s.box("foh_monitor",(x,-20.0,3.92),(.94,.14,.51),"led_eis",.02)
    s.box("foh_schriftband",(0,-25.37,5.30),(8.7,.17,1.1),"nacht")
    s.label("foh_beschriftung","TON   /   LICHT",(0,-25.47,5.30),.52)


@lru_cache(None)
def figure(version):
    rng=random.Random(171+version)
    shirt=("lack","safran","kupfer","mint","weiss","nacht","pflaume","rosa","ultramarin","see","spindgrau")[version%11]
    skin=("haut_a","haut_b","haut_c")[version%3]
    leg=("schiefer","nacht","beton","gummi")[version%4]
    m=Mesh("figur_%02d"%version)
    # Die Figuren blicken in +Y zur Bühne und variieren Armhaltung und Standbein.
    for side in (-1,1):
        y=side*.06
        m.box((side*.117,y+.039,.077),(.139,.245,.145),"gummi",.025)
        m.rod((side*.117,y,.14),(side*.097,0,.91),.072,leg,7,.095)
    m.rod((0,0,.83),(0,0,1.37),.155,shirt,8,.204)
    m.rod((0,0,1.36),(0,0,1.46),.078,skin,8)
    m.rod((0,0,1.44),(0,.012,1.62),.113,skin,10,.12)
    m.rod((0,.012,1.61),(0,.012,1.70),.123,"haar",10,.086)
    for side in (-1,1):
        raised=(version+side)%5==0
        a=(side*.17,0,1.30)
        b=(side*(.30 if raised else .235),.04,1.45 if raised else 1.09)
        c=(side*(.34 if raised else rng.uniform(.18,.28)),.125,1.68 if raised else .94)
        m.rod(a,b,.078,shirt,7,.060)
        m.rod(b,c,.055,skin,7,.047)
    return m


def audience(s):
    rng=random.Random(4401)
    # Kleine Gruppen, größere Dichte nahe der Bühne, Mittelgasse und FOH frei.
    for row in range(45):
        for col in range(80):
            x=(col-39.5)*.83+rng.uniform(-.29,.29)
            y=18.5-row*1.10+rng.uniform(-.35,.35)
            # Am Rand des Publikumsfelds laufen die Menschengruppen organisch aus.
            if abs(x)>33.6-row*.115+1.7*math.sin(.23*row):
                continue
            density=.87-.42*row/44+.095*math.sin(col*.19+row*.22)
            if abs(x)<1.9 or (abs(x)<6.4 and -28<y<-15.6) or rng.random()>density:
                continue
            version=rng.randrange(22)
            sc=rng.uniform(.91,1.10)
            s.put("publikum_figur",figure(version),(x,y,.19),rng.uniform(-.68,.68),(sc,sc,sc))
            s.counts["publikum"]+=1

    # Kleine Gesprächsgruppen an Ausschank und Gassen, außerhalb der Hauptmenge.
    for cx,cy in [(-34,-47),(-44,-25),(44,-26),(43,28),(-43,31),(22,-38)]:
        for j in range(3):
            x=cx+rng.uniform(-2.4,2.4)
            y=cy+rng.uniform(-2.3,2.3)
            for i in range(4):
                angle=TAU*i/4+rng.uniform(-.27,.27)
                s.put("publikum_figur",figure(rng.randrange(22)),
                      (x+.82*math.cos(angle),y+.82*math.sin(angle),.19),angle+PI/2)
                s.counts["publikum"]+=1


@lru_cache(None)
def truck(color):
    """Verkaufswagen in lokaler X-Richtung, geöffnete Ausgabeseite nach −Y."""
    m=Mesh("foodtruck_"+color)
    m.box((-.44,0,1.85),(5.65,2.45,2.38),color,.14)
    m.box((2.76,0,1.53),(1.74,2.30,1.79),"kalk",.21)
    m.box((3.19,0,1.16),(1.18,2.32,.86),color,.17)
    m.box((3.53,0,2.04),(.10,2.00,.56),"glas",.03)
    for side in (-1,1):
        m.box((2.73,side*1.155,2.10),(1.18,.042,.54),"glas",.018)
        m.box((3.70,side*.78,1.32),(.04,.35,.19),"scheinwerfer",.012)
    m.box((-.47,-1.23,1.92),(4.84,.06,1.09),"nacht",.02)
    m.box((-.47,-1.51,1.37),(4.96,.60,.11),"inox",.035)
    m.box((-.47,-1.77,2.68),(5.15,1.17,.12),"kalk",.04)
    for i in range(7):
        m.box((-.47+(i-3)*.73,-1.77,2.75),(.38,1.16,.032),color)
    m.box((-.61,0,3.10),(4.86,1.98,.13),"spindgrau",.04)
    m.box((-1.92,.16,3.33),(.85,.71,.40),"alu",.05)
    return m


@lru_cache(None)
def wheel(radius):
    m=Mesh("rad_mit_nabe")
    m.rod((0,-.12,0),(0,.12,0),radius,"gummi",20)
    m.rod((0,-.13,0),(0,.13,0),radius*.49,"alu",16)
    return m


@lru_cache(None)
def wc_door():
    # Lokaler Ursprung liegt auf der linken Scharnierachse.
    m=Mesh("wc_tuerblatt")
    m.box((.685,0,1.14),(1.37,.075,2.28),"mint",.04)
    m.box((.685,-.048,1.88),(.79,.038,.33),"glas",.02)
    m.box((1.16,-.066,1.04),(.12,.05,.034),"inox",.012)
    return m


def toilets(s,x,y):
    s.box("wc_wagen",(x,y,1.98),(7.9,2.55,2.75),"spindgrau",.12)
    s.box("wc_dach",(x,y,3.39),(8.12,2.76,.20),"weiss",.06)
    for i in range(4):
        dx=x+(i-1.5)*1.8
        s.put("tuer_wc",wc_door(),(dx-.685,y-1.29,.75))
        s.label("wc_markierung","WC",(dx,y-1.284,3.19),.23,"nacht")
        s.box("wc_tritt",(dx,y-1.75,.41),(1.40,.80,.50),"stahl",.055)
    for dx in (-1.03,1.03):
        for dy in (-1.13,1.13):
            s.put("rad_wc_wagen",wheel(.41),(x+dx,y+dy,.57))


def beer(s,x,y):
    base=.16
    s.box("bierstand_boden",(x,y,.24),(15.10,7.30,.16),"eiche",.06)
    s.box("bierstand_rueckwand",(x,y+2.85,1.71),(14.4,.32,2.85),"nacht",.05)
    for dx in (-6.95,0,6.95):
        for dy in (-1.35,2.85):
            s.box("bierstand_profil",(x+dx,y+dy,1.89),(.16,.16,3.25),"stahl",.025)
    s.box("bierstand_vordach",(x,y+.65,3.65),(15.2,5.1,.24),"mint",.08)
    s.box("bierstand_blende",(x,y-1.86,3.44),(15.1,.16,.61),"nacht",.045)
    s.label("bierstand_schrift","A U S S C H A N K",(x,y-1.96,3.46),.41)
    s.box("bierstand_tresen",(x,y-1.80,.95),(12.8,.82,1.25),"eiche",.065)
    s.box("bierstand_theke",(x,y-1.80,1.61),(13,.95,.12),"inox",.04)
    for dx in (-4,0,4):
        s.put("zapfsaeule",tap_column(),(x+dx,y-1.77,1.67))
    s.box("zapfanlage_mobil",(x+8.1,y-1.05,.80),(1.22,.84,1.18),"inox",.045)
    for i in (-1,1):
        s.box("zapf_rollfuss",(x+8.1+i*.43,y-1.05,.24),(.16,.65,.17),"gummi",.03)
    s.put("zapf_mobil_hahn",tap_column(),(x+8.1,y-1.04,1.39))
    for i in range(6):
        for j in range(3):
            s.put("keg_bierstand",keg(),(x+8.05+i*.45,y+.15+j*.47,base))
    for i in range(7):
        s.put("keg_ausschank",keg(),(x-6.1+i*.48,y-2.64,.32))


@lru_cache(None)
def picnic():
    m=Mesh("biergarnitur")
    m.box((0,0,.78),(2.35,.62,.08),"eiche",.02)
    for sign in (-1,1):
        m.box((0,sign*.62,.47),(2.35,.28,.075),"eiche",.02)
        for x in (-.85,.85):
            m.rod((x,sign*.66,.015),(x,sign*.12,.76),.035,"nacht",6)
    return m


@lru_cache(None)
def shade_sail(color):
    m=Mesh("textiles_sonnensegel_"+color)
    corners=[(-4.4,-3.1,4.7),(4.4,-3.1,3.5),(4.4,3.1,4.7),(-4.4,3.1,3.5)]
    for x,y,z in corners:
        m.rod((x,y,0),(x,y,z+.08),.07,"alu")
        m.rod((x,y,.02),(x,y,.13),.23,"beton",8)
    # Ein antiklastisch gespanntes Tuch mit leicht eingezogenen Säumen.
    def pt(u,v):
        x=(u-.5)*(8.8-.72*math.sin(PI*v))
        y=(v-.5)*(6.2-.63*math.sin(PI*u))
        z=4.7-1.2*(u+v-2*u*v)-.46*math.sin(PI*u)*math.sin(PI*v)
        return (x,y,z)
    for i in range(8):
        for j in range(6):
            m.quad(pt(i/8,j/6),pt((i+1)/8,j/6),pt((i+1)/8,(j+1)/6),pt(i/8,(j+1)/6),color)
    return m


@lru_cache(None)
def flag(mat):
    m=Mesh("wegfahne")
    m.rod((0,0,0),(0,0,6.7),.047,"alu")
    # Gekrümmter Saum macht das Textil von beiden Seiten erkennbar.
    for i in range(5):
        def stripe(u,h):
            return (1.47*u,.19*math.sin(u*PI*1.3),h-.22*u)
        m.quad(stripe(i/5,2.9),stripe((i+1)/5,2.9),stripe((i+1)/5,6.55),
               stripe(i/5,6.55),mat)
    return m


def concert():
    s=Asset("konzert")
    rounded_pad(s,"festivalwiese",150,120,6,0,.16,"wiese")
    s.box("publikumsfeld",(0,-5,.172),(73,64,.024),"kies")
    s.box("einlassweg",(0,-44,.172),(12,29,.025),"kies")
    for x in (-47.7,47.7):
        s.box("marktgasse",(x,0,.173),(13.8,91,.026),"kies")
    s.box("quergasse",(0,-40,.174),(102,7,.028),"kies")
    stage(s)
    audience(s)
    front_of_house(s)
    for a,b in [((-72,-57),(-7,-57)),((7,-57),(72,-57)),((72,-57),(72,54)),
                ((72,54),(8,54)),((-4,54),(-72,54)),((-72,54),(-72,-57))]:
        fence_line(s,a,b,"bauzaun")
    for a,b in [((-34,21.5),(-2.5,21.5)),((2.5,21.5),(34,21.5)),
                ((-34,13),(-34,21.5)),((34,13),(34,21.5)),
                ((-1.55,21.5),(-1.55,-13)),((1.55,21.5),(1.55,-13)),
                ((-6,-26),(-6,-17)),((6,-26),(6,-17)),((-6,-26),(6,-26))]:
        fence_line(s,a,b,"wellenbrecher")
    beer(s,-35,-42)
    for x,rot in [(-53,PI/2),(53,-PI/2)]:
        for i,(y,color) in enumerate([(-17,"kupfer"),(0,"safran"),(17,"mint")]):
            s.put("foodtruck",truck(color),(x,y,.16),rot)
            for axle in (-2.02,2.75):
                for side in (-1,1):
                    wx=x+axle*math.cos(rot)-side*1.19*math.sin(rot)
                    wy=y+axle*math.sin(rot)+side*1.19*math.cos(rot)
                    s.put("rad_foodtruck",wheel(.45),(wx,wy,.65),rot)
            s.label("verkaufszeichen",("KÜCHE","GRILL","CAFÉ")[i],
                    (x+math.sin(rot)*2.38,y,2.73),.32,"nacht",rot)
    for x in (32,45,58):
        toilets(s,x,-43)
    for x in (-44,44):
        for y in (-21,-12,-3,6,15,24):
            for dx in (-1.95,1.95):
                s.put("biertisch",picnic(),(x+dx,y,.19),.1 if y%2 else -.1)
    for x in (-44,44):
        for y,mat in [(-12,"membran"),(6,"kupfer"),(24,"membran")]:
            s.put("markt_sonnensegel",shade_sail(mat),(x,y,.19))
    for x in (-7.15,7.15):
        s.put("eingang_turm",tower(6.35,.75),(x,-55.4,.16))
    s.put("eingang_riegel",truss(15.5,.70),(0,-55.4,6.38))
    s.box("einlass_blende",(0,-55.83,5.74),(13.4,.20,1.28),"nacht",.035)
    s.label("einlass_schrift","E I N L A S S",(0,-55.95,5.75),.82)
    for x in (-38,38):
        for j,y in enumerate((-37,-17,3,23)):
            s.put("festival_fahne",flag(("kupfer","mint","safran","pflaume")[j]),(x,y,.16))
    return s


def design_check(assets):
    """Validiert genau die Polygondaten, die später in bpy.data.meshes landen."""
    for asset in assets:
        meshes={p.mesh for p in asset.parts}
        for m in meshes:
            assert m.verts and m.faces and len(m.indices)==len(m.faces),m.name
            assert all(len(set(f))>=3 and min(f)>=0 and max(f)<len(m.verts) for f in m.faces),m.name
            assert all(all(math.isfinite(i) for i in v) for v in m.verts),m.name
            assert all(mat in PALETTE for mat in m.slots),m.name
        bounds={}
        low=[math.inf]*3
        high=[-math.inf]*3
        for p in asset.parts:
            assert p.parent is None or p.parent in asset.pivots,p.name
            key=(p.mesh,p.rot,p.scale)
            if key not in bounds:
                c,s=math.cos(p.rot),math.sin(p.rot)
                xyz=[(x*p.scale[0]*c-y*p.scale[1]*s,x*p.scale[0]*s+y*p.scale[1]*c,z*p.scale[2]) for x,y,z in p.mesh.verts]
                bounds[key]=[(min(v),max(v)) for v in zip(*xyz)]
            for i,(lo,hi) in enumerate(bounds[key]):
                low[i]=min(low[i],p.loc[i]+lo)
                high[i]=max(high[i],p.loc[i]+hi)
        dims=[b-a for a,b in zip(low,high)]
        tris=sum(m.triangles for m in meshes)
        assert tris<=300_000,(asset.name,tris)
        assert abs(low[2])<.001 and all(abs(low[i]+high[i])<.001 for i in (0,1)),low
        if asset.name=="stadion":
            assert 23_000<=asset.counts["sitzplaetze"]<=27_000,asset.counts
            assert (219<dims[0]<221 and 179<dims[1]<181 and 28<dims[2]<34),dims
        else:
            assert 1000<asset.counts["publikum"]<4000,asset.counts
            assert max(m.triangles for m in meshes if m.name.startswith("figur_"))<=2000
            assert 149<dims[0]<151 and 119<dims[1]<121,dims
        print(f"{asset.name}: Maße {dims[0]:.2f} × {dims[1]:.2f} × {dims[2]:.2f} m; "
              f"{tris:,} eindeutige Mesh-Dreiecke vor Schrift; {len(asset.labels)} Schriftobjekte; "
              f"{len(meshes)} Mesh-Daten für {len(asset.parts)} Bauteile; {dict(asset.counts)}")


def linear(hexcode):
    rgb=[int(hexcode[k:k+2],16)/255 for k in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)


def materials(bpy):
    result={}
    for name,(hexcode,rough,metal,emission) in PALETTE.items():
        m=bpy.data.materials.new("arena_"+name)
        m.use_nodes=True
        col=linear(hexcode)
        m.diffuse_color=col
        tree=m.node_tree
        bsdf=tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value=col
        bsdf.inputs["Roughness"].default_value=rough
        bsdf.inputs["Metallic"].default_value=metal
        if emission:
            bsdf.inputs["Emission Color"].default_value=col
            bsdf.inputs["Emission Strength"].default_value=emission
        if name=="glas":
            bsdf.inputs["Transmission Weight"].default_value=.37
            bsdf.inputs["IOR"].default_value=1.48
        if name in ("beton","kies","wiese","rasen","rasen_hell","vorfeld","asphalt","stufe"):
            geo=tree.nodes.new("ShaderNodeNewGeometry")
            noise=tree.nodes.new("ShaderNodeTexNoise")
            noise.inputs["Scale"].default_value=2.4 if name in ("kies","beton","stufe") else .76
            noise.inputs["Detail"].default_value=3
            tree.links.new(geo.outputs["Position"],noise.inputs["Vector"])
            ramp=tree.nodes.new("ShaderNodeValToRGB")
            for el,factor in zip(ramp.color_ramp.elements,(.79,1.13)):
                el.color=tuple(min(1,v*factor) for v in col[:3])+(1,)
            tree.links.new(noise.outputs["Fac"],ramp.inputs["Fac"])
            tree.links.new(ramp.outputs["Color"],bsdf.inputs["Base Color"])
            bump=tree.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value=.19
            bump.inputs["Distance"].default_value=.018
            tree.links.new(noise.outputs["Fac"],bump.inputs["Height"])
            tree.links.new(bump.outputs["Normal"],bsdf.inputs["Normal"])
        result[name]=m
    return result


def build_blender(bpy,assets):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene.unit_settings.scale_length=1
    scene.world=None
    mats=materials(bpy)
    data={}
    for asset in assets:
        coll=bpy.data.collections.new(asset.name)
        scene.collection.children.link(coll)
        pivots={}
        for name,loc in asset.pivots.items():
            pivot=bpy.data.objects.new(name,None)
            coll.objects.link(pivot)
            pivot.location=loc
            pivot.empty_display_size=2
            pivot["abnehmbar"]=True
            pivots[name]=pivot
        serial=Counter()
        for p in asset.parts:
            if p.mesh not in data:
                mesh=bpy.data.meshes.new(p.mesh.name)
                mesh.from_pydata(p.mesh.verts,[],p.mesh.faces)
                for name in p.mesh.slots:
                    mesh.materials.append(mats[name])
                mesh.polygons.foreach_set("material_index",p.mesh.indices)
                if p.mesh.name=="keg_edelstahl_50l":
                    mesh.polygons.foreach_set("use_smooth",[len(f)==4 for f in p.mesh.faces])
                mesh.update()
                data[p.mesh]=mesh
            serial[p.name]+=1
            name=p.name if serial[p.name]==1 else f"{p.name}_{serial[p.name]:04d}"
            o=bpy.data.objects.new(name,data[p.mesh])
            coll.objects.link(o)
            if p.parent:
                o.parent=pivots[p.parent]
                o.location=sub(p.loc,asset.pivots[p.parent])
            else:
                o.location=p.loc
            o.rotation_euler.z=p.rot
            o.scale=p.scale
            if p.name.startswith("sitzreihe_"):
                o["sitze"]=int(p.mesh.name.split("_")[1])
        for k,v in asset.counts.items():
            coll[k]=v
        # Eingebaute Bfont in echte Meshes umwandeln. Keine Schriftdatei beim Append nötig.
        for lab in asset.labels:
            curve=bpy.data.curves.new(lab.name,"FONT")
            curve.body=lab.body
            curve.align_x="CENTER"
            curve.align_y="CENTER"
            curve.size=lab.size
            curve.resolution_u=3
            curve.materials.append(mats[lab.mat])
            obj=bpy.data.objects.new(lab.name,curve)
            coll.objects.link(obj)
            obj.location=lab.loc
            obj.rotation_euler=(PI/2,0,lab.rot)
            deps=bpy.context.evaluated_depsgraph_get()
            mesh=bpy.data.meshes.new_from_object(obj.evaluated_get(deps),depsgraph=deps)
            # Eine Kurve kann in Blender ihren Objekttyp nicht durch data-Zuweisung wechseln.
            sign=bpy.data.objects.new(lab.name+"_schrift",mesh)
            coll.objects.link(sign)
            sign.location=lab.loc
            sign.rotation_euler=(PI/2,0,lab.rot)
            bpy.data.objects.remove(obj,do_unlink=True)
            bpy.data.curves.remove(curve)
    # Beim Öffnen liegen die zwei Bausteine in umschaltbaren View Layers am selben Ursprung.
    stad=scene.view_layers[0]
    stad.name="Stadion"
    show=scene.view_layers.new("Konzert")
    stad.layer_collection.children["konzert"].exclude=True
    show.layer_collection.children["stadion"].exclude=True
    bpy.context.window.view_layer=stad
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=="VIEW_3D":
                region=area.spaces.active.region_3d
                region.view_distance=250
                region.view_location=(0,0,4)
                area.spaces.active.clip_end=4000
                area.spaces.active.shading.color_type="MATERIAL"


# Bildname, Sammlung, Kamera in Metern, Ziel, Bildbreite am Ziel, Aufschnitt.
SHOTS=[
    ("stadion","stadion",(145,-268,239),(4,-8,-3),311,False),
    ("konzert","konzert",(76,-181,117),(-5,-11,-9),210,False),
    ("stadion_haupttribuene","stadion",(20,-150,84),(0,-76.4,12.7),102,True),
    ("stadion_umkleide_technik","stadion",(-3,-92,29),(-5.5,-75.7,13),30,True),
    ("konzert_buehne","konzert",(27,-54,36),(0,33,8),74,False),
    ("konzert_ausschank","konzert",(-16,-55,10),(-30,-42,1.45),24,False),
]


def preview(bpy,args,check_png):
    from mathutils import Vector
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=args.samples
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=6
    scene.cycles.device="CPU"
    if not args.cpu:
        try:
            pref=bpy.context.preferences.addons["cycles"].preferences
            pref.compute_device_type="METAL"
            pref.refresh_devices()
            for dev in pref.devices:
                dev.use=dev.type=="METAL"
            if any(d.use and d.type=="METAL" for d in pref.devices):
                scene.cycles.device="GPU"
        except (KeyError,RuntimeError,TypeError) as exc:
            print(f"Cycles verwendet CPU: {exc}")
    scene.render.resolution_x=1600
    scene.render.resolution_y=1000
    scene.render.resolution_percentage=args.prozent
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGB"
    scene.render.film_transparent=False
    scene.view_settings.view_transform="AgX"
    helpers=bpy.data.collections.new("_hilfe")
    scene.collection.children.link(helpers)
    world=bpy.data.worlds.new("vorschau_tageslicht")
    world.use_nodes=True
    scene.world=world
    bg=world.node_tree.nodes.get("Background")
    sky=world.node_tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type="NISHITA"
    sky.sun_elevation=math.radians(39)
    sky.sun_rotation=math.radians(224)
    sky.sun_disc=False
    bg.inputs["Strength"].default_value=.28
    world.node_tree.links.new(sky.outputs["Color"],bg.inputs["Color"])
    sun=bpy.data.lights.new("vorschau_sonne","SUN")
    sun.energy=3.3
    sun.angle=math.radians(3)
    sun.color=(1,.91,.79)
    light=bpy.data.objects.new(sun.name,sun)
    helpers.objects.link(light)
    light.rotation_euler=Vector((.64,.60,-.87)).to_track_quat("-Z","Y").to_euler()
    ground=bpy.data.meshes.new("vorschau_umfeld")
    ground.from_pydata([(-1800,-1800,-.025),(1800,-1800,-.025),(1800,1800,-.025),(-1800,1800,-.025)],[],[(0,1,2,3)])
    floor_mat=bpy.data.materials.new("vorschau_graugruen")
    floor_mat.diffuse_color=linear("A4AB97")
    floor_mat.use_nodes=True
    floor_mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=linear("A4AB97")
    ground.materials.append(floor_mat)
    helpers.objects.link(bpy.data.objects.new(ground.name,ground))
    cam=bpy.data.cameras.new("vorschau_kamera")
    cam.clip_end=3000
    cam_obj=bpy.data.objects.new(cam.name,cam)
    helpers.objects.link(cam_obj)
    scene.camera=cam_obj
    path=DIR/"vorschau"
    path.mkdir(exist_ok=True)
    layer=scene.view_layers["Stadion"]
    bpy.context.window.view_layer=layer
    scene.view_layers["Konzert"].use=False
    roof=bpy.data.objects[ROOF]
    wanted=set(args.bilder.split(",")) if args.bilder else None
    if wanted and wanted.difference(shot[0] for shot in SHOTS):
        raise ValueError(f"Unbekannte Ansicht in {wanted}")
    for name,collection,eye,target,width,opened in SHOTS:
        if wanted and name not in wanted:
            continue
        for asset in ("stadion","konzert"):
            layer.layer_collection.children[asset].exclude=asset!=collection
        for part in roof.children_recursive:
            part.hide_render=opened
        cam_obj.location=eye
        d=Vector(target)-Vector(eye)
        cam_obj.rotation_euler=d.to_track_quat("-Z","Y").to_euler()
        cam.lens=cam.sensor_width*d.length/width
        scene.render.filepath=str(path/(name+".png"))
        print(f"Vorschau {name} mit Cycles auf {scene.cycles.device}",flush=True)
        try:
            status=bpy.ops.render.render(write_still=True)
        except RuntimeError:
            if scene.cycles.device!="GPU":
                raise
            scene.cycles.device="CPU"
            status=bpy.ops.render.render(write_still=True)
        if "FINISHED" not in status:
            raise RuntimeError(f"Rendern abgebrochen: {name}")
        check_png(Path(scene.render.filepath),1600*args.prozent//100,1000*args.prozent//100)


def main():
    if "--entwurfspruefung" in sys.argv:
        design_check([stadium(),concert()])
        return
    import bpy
    import runpy
    parser=argparse.ArgumentParser()
    parser.add_argument("--nur-blend",action="store_true")
    parser.add_argument("--cpu",action="store_true")
    parser.add_argument("--samples",type=int,default=32)
    parser.add_argument("--prozent",type=int,default=100)
    parser.add_argument("--bilder")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    if not 1<=args.prozent<=100 or args.samples<1:
        parser.error("Auflösung 1–100 Prozent; mindestens ein Sample.")
    assets=[stadium(),concert()]
    design_check(assets)
    build_blender(bpy,assets)
    bpy.ops.file.pack_all()
    checks=runpy.run_path(str(DIR/"pruefen.py"))
    check=checks["check_scene"]
    check(bpy)
    target=DIR/"stadion.blend"
    tmp=DIR/f".stadion-{uuid4().hex}.blend"
    bpy.context.preferences.filepaths.save_version=0
    try:
        if "FINISHED" not in bpy.ops.wm.save_as_mainfile(filepath=str(tmp),compress=True):
            raise RuntimeError(f"Speichern fehlgeschlagen: {tmp}")
        bpy.ops.wm.open_mainfile(filepath=str(tmp))
        check(bpy)
        os.replace(tmp,target)
    finally:
        if tmp.exists():
            tmp.unlink()
    print(f"Bausteine atomar gespeichert: {target}",flush=True)
    if not args.nur_blend:
        preview(bpy,args,checks["check_png"])


if __name__=="__main__":
    main()
