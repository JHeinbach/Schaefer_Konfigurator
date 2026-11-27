# Inhalt: Pflanzengeometrie, botanische RGBA-Atlanten und Cycles-Vorschauen der Produktwelt.
"""Blender 4.5 LTS. Der Geometrie- und Pixelkern läuft auch mit normalem Python."""
from array import array
from dataclasses import dataclass, field
from math import atan2, ceil, cos, floor, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

HERE = Path(__file__).resolve().parent
UP = (0., 0., 1.)
ORIGIN = (0., 0., 0.)
GOLDEN = pi * (3 - sqrt(5))
TILE = 256


@dataclass(frozen=True)
class Plant:
    name: str
    species: str
    height: float
    width: float       # Mittlerer horizontaler Kronendurchmesser
    clear: float       # Unterster Astansatz als Anteil der Höhe
    primaries: int
    card: float        # Länge eines belaubten Triebes in Metern
    seed: int
    habit: str = "baum"


PLANTS = (
    Plant("linde_1", "linde", 16.5, 11.9, .21, 22, .84, 1104),
    Plant("linde_2", "linde", 14.8, 9.8, .26, 19, .76, 1159),
    Plant("ahorn_1", "ahorn", 14.7, 11.5, .24, 19, .84, 2081),
    Plant("ahorn_2", "ahorn", 12.9, 8.7, .27, 18, .73, 2197),
    Plant("eiche_1", "eiche", 18.4, 18.1, .17, 22, 1.02, 3011),
    Plant("birke_1", "birke", 14.6, 6.8, .27, 19, .72, 4103),
    Plant("birke_2", "birke", 12.7, 5.7, .23, 17, .65, 4177),
    Plant("kastanie_1", "kastanie", 14., 12.7, .20, 20, .88, 5039),
    Plant("platane_1", "platane", 18., 14.1, .29, 20, .93, 6073),
    Plant("strassenbaum_1", "linde", 8.4, 4.6, .39, 14, .52, 7057, "allee"),
    Plant("strassenbaum_2", "ahorn", 9.6, 5.5, .41, 15, .55, 7121, "allee"),
    Plant("obstbaum_1", "apfel", 5., 5.5, .23, 14, .40, 8009),
    Plant("busch_1", "hasel", 2.9, 3.5, .09, 5, .31, 9109, "busch"),
    Plant("busch_2", "hartriegel", 2.2, 2.8, .08, 5, .25, 9173, "busch"),
    Plant("busch_3", "liguster", 1.6, 2.1, .07, 5, .22, 9257, "busch"),
    Plant("hecke_10m", "hainbuche", 1.6, 10., 0., 0, .29, 10007, "hecke"),
    Plant("nadelbaum_1", "fichte", 18., 7.1, .10, 15, .58, 11003, "fichte"),
)


def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def scale(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


def dot(a, b):
    return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]


def cross(a, b):
    return (a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0])


def unit(a):
    return scale(a, 1 / sqrt(dot(a, a)))


def side_vector(axis):
    reference = UP if abs(axis[2]) < .93 else (1., 0., 0.)
    return unit(cross(axis, reference))


def on_path(path, t):
    index = t * (len(path)-1)
    j = min(int(index), len(path)-2)
    return add(path[j], scale(sub(path[j+1], path[j]), index-j))


def bounds(points):
    axes = list(zip(*points))
    return tuple(map(min, axes)), tuple(map(max, axes))


@dataclass
class Mesh:
    vertices: list = field(default_factory=list)
    faces: list = field(default_factory=list)
    tiles: list = field(default_factory=list)
    radii: list = field(default_factory=list)


@dataclass
class Model:
    wood: Mesh = field(default_factory=Mesh)
    foliage: Mesh = field(default_factory=Mesh)

    def bounds(self):
        return bounds(self.wood.vertices + self.foliage.vertices)


def tube(mesh, path, base, tip, sides, foot=False):
    """Paralleltransport hält die Ringe in den Astknicken gegeneinander verdrehungsfrei."""
    start = len(mesh.vertices)
    side = None
    for j, point in enumerate(path):
        axis = unit(sub(path[min(j+1, len(path)-1)], path[max(j-1, 0)]))
        if foot and j == 0:
            axis = UP
        side = side_vector(axis) if side is None else unit(sub(side, scale(axis, dot(side, axis))))
        other = cross(axis, side)
        t = j / (len(path)-1)
        radius = tip + (base-tip) * (1-t)**.85
        for i in range(sides):
            a = tau*i/sides
            flare = 1 + (.45 + .16*cos(5*a)) * max(0., 1-7*t) if foot else 1.
            offset = add(scale(side, cos(a)), scale(other, sin(a)))
            mesh.vertices.append(add(point, scale(offset, radius*flare)))
            mesh.radii.append(radius*flare)
        if j:
            prev = start + (j-1)*sides
            for i in range(sides):
                k = (i+1) % sides
                mesh.faces.append((prev+i, prev+k, prev+k+sides, prev+i+sides))
    mesh.faces.append(tuple(start+i for i in reversed(range(sides))))
    mesh.faces.append(tuple(len(mesh.vertices)-sides+i for i in range(sides)))


def curved(start, bearing, reach, rise, bow, sweep, steps):
    """Eine räumliche Bogenlinie, deren Verlauf an beiden Enden den Ansatz trifft."""
    path = []
    for j in range(steps+1):
        t = j/steps
        angle = bearing + sweep*(t-1)
        path.append(add(start, (reach*t*cos(angle), reach*t*sin(angle), rise*t + bow*sin(pi*t))))
    return path


def card(mesh, base, bearing, pitch, length, width, roll, tile):
    # Der Texturtrieb beginnt unten mittig am tatsächlichen Zweig.
    axis = (cos(bearing)*cos(pitch), sin(bearing)*cos(pitch), sin(pitch))
    right = (sin(bearing), -cos(bearing), 0.)
    across = scale(add(scale(right, cos(roll)), scale(cross(axis, right), sin(roll))), width*.5)
    end = add(base, scale(axis, length))
    i = len(mesh.vertices)
    mesh.vertices.extend((sub(base, across), add(base, across), add(end, across), sub(end, across)))
    mesh.faces.append((i, i+1, i+2, i+3))
    mesh.tiles.append(tile)


def sprays(model, plant, rng, path, count, size=1.):
    for i in range(count):
        t = (i+rng.uniform(.25, .9))/count
        base = on_path(path, t)
        tangent = sub(on_path(path, min(1., t+.04)), base)
        a = atan2(tangent[1], tangent[0]) + (-1 if i % 2 else 1)*rng.uniform(.38, 1.55)
        pitch = atan2(tangent[2], max(.001, sqrt(tangent[0]**2+tangent[1]**2)))
        pitch = .56*pitch + rng.uniform(-.52, .58)
        length = plant.card * size * rng.uniform(.72, 1.22)
        card(model.foliage, base, a, pitch, length, length*rng.uniform(.65, .90),
             rng.uniform(-1.1, 1.1), rng.randrange(4))


def broadleaf(plant, rng, model):
    h = plant.height
    shrub = plant.habit == "busch"
    birch = plant.species == "birke"
    old = plant.species in ("eiche", "apfel", "platane")
    last_order = 3 if shrub else 4

    def branch(path, angle, reach, rise, radius, order):
        sides = (0, 7, 5, 4, 3)[order] if not shrub else (0, 5, 4, 3)[order]
        tube(model.wood, path, radius, radius*(.27 if order < last_order else .13), sides)
        if order >= last_order-1:
            count = 7 if order == last_order else 3
            sprays(model, plant, rng, path, count)
        if order == last_order:
            return
        children = (0, 4, 3, 2)[order] if not shrub else (0, 3, 2)[order]
        if plant.habit == "allee" and order == 1:
            children = 3
        phase = rng.choice((-1, 1))
        for i in range(children):
            t = .16 + .81*(i+rng.uniform(.20, .96))/children
            side = phase * (-1 if i % 2 else 1)
            a = angle + side*rng.uniform(.38, 1.34)
            span = reach*rng.uniform(.43, .68)
            up = rise*rng.uniform(.20, .50) + span*rng.uniform(.18, .72)
            if birch and order >= 2:
                up = -span*rng.uniform(1.0, 2.1)
                span *= .72
            bend = span*rng.uniform(-.18, .18)
            child = curved(on_path(path, t), a, span, up, bend, side*rng.uniform(.14, .60),
                           3 if order == 1 else 2)
            branch(child, a, span, up, radius*(1-.50*t)*rng.uniform(.44, .65), order+1)

    rotation = rng.uniform(0, tau)
    for stem in range(5 if shrub else 1):
        azimuth = rotation + stem*GOLDEN
        offset = .047*h if shrub and stem else 0.
        foot = (offset*cos(azimuth), offset*sin(azimuth), 0.)
        length = h*rng.uniform(.65, .85) if shrub else h*.94
        lean = length * (rng.uniform(.25, .51) if shrub else rng.uniform(.018, .075))
        trunk = curved(foot, azimuth, lean, length, 0., rng.uniform(-1., 1.), 14)
        # Wechselnde Krümmung der Stammachse, stärker bei alten Eichen und Obstbäumen.
        kink = length*(.026 if old else .012)
        trunk = [(x + kink*sin(3*pi*j/14)*sin(pi*j/14), y + kink*sin(4*pi*j/14)*sin(pi*j/14), z)
                 for j, (x, y, z) in enumerate(trunk)]
        radius = h*(.010 if shrub else .024 if old else .010 if birch else .016)
        tube(model.wood, trunk, radius, radius*.035, 7 if shrub else 12, foot=True)
        for i in range(plant.primaries):
            level = (i+rng.uniform(.10, .82))/plant.primaries
            t = plant.clear + (1-plant.clear)*level
            a = azimuth + i*GOLDEN + rng.uniform(-.45, .45)
            envelope = (.60 + .56*sin(pi*level)) * (1-level)**.52
            reach = plant.width*(.21 if shrub else .27)*envelope*rng.uniform(.81, 1.22)
            rise = length*(.12 if old else .18)*(1.1-.72*level)*rng.uniform(.70, 1.50)
            if shrub:
                rise *= .20 + .65*level
            bow = reach * (rng.uniform(.04, .18) if birch else rng.uniform(-.21, .08))
            path = curved(on_path(trunk, t), a, reach, rise, bow, rng.uniform(-.65, .65), 5)
            branch(path, a, reach, rise, radius*(1-.72*t)*rng.uniform(.44, .79), 1)


def spruce(plant, rng, model):
    h = plant.height
    trunk = curved(ORIGIN, .9, h*.018, h*.98, 0., .8, 18)
    tube(model.wood, trunk, h*.014, .008, 11, foot=True)
    for tier in range(plant.primaries):
        level = tier/(plant.primaries-1)
        phase = tier*GOLDEN + rng.uniform(-.45, .45)
        arms = round(8-3*level)
        for j in range(arms):
            t = .16 + .82*level + rng.uniform(-.012, .012)
            a = phase + tau*(j+rng.uniform(-.17, .17))/arms
            length = plant.width*.42*(1-.94*level)**.83*rng.uniform(.88, 1.12)
            bough = curved(on_path(trunk, t), a, length, -.12*length, -.15*length,
                           rng.uniform(-.22, .22), 5)
            rad = .014 + .021*length
            tube(model.wood, bough, rad, .007, 5)
            sprays(model, plant, rng, bough, 6, .85-.50*level)
            for k in range(8):
                t = (k+rng.uniform(.3, .85))/8
                sign = (-1)**k
                bearing = a+sign*rng.uniform(.57, 1.25)
                span = length*(.39-.23*t)*rng.uniform(.78, 1.2)
                shoot = curved(on_path(bough, t), bearing, span, -span*rng.uniform(.24, .72),
                               -.12*span, sign*.24, 3)
                tube(model.wood, shoot, rad*.34, .003, 3)
                sprays(model, plant, rng, shoot, 6, .95-.49*level)
                # Hängende, benadelte Endtriebe unter den flach ausgebreiteten Fächern.
                tip = curved(on_path(shoot, .79), bearing, span*.37, -span*.66, -.03*span, .18, 2)
                tube(model.wood, tip, rad*.17, .002, 3)
                sprays(model, plant, rng, tip, 3, .74-.37*level)
    sprays(model, plant, rng, trunk[-2:], 9, .48)


def hedge(plant, rng, model):
    for j in range(24):
        x = -4.8 + 9.6*j/23
        y = rng.uniform(-.07, .07)
        stem = curved((x, y, 0.), rng.uniform(0, tau), .09, rng.uniform(1.37, 1.46), .04, .4, 4)
        tube(model.wood, stem, .042, .009, 5, foot=True)
        for k in range(6):
            sign = (-1)**(k+j)
            t = .16 + .146*k
            start = on_path(stem, t)
            target_y = sign*rng.uniform(.21, .28)
            dx = rng.uniform(-.14, .14)
            a = atan2(target_y-start[1], dx)
            length = sqrt(dx*dx+(target_y-start[1])**2)
            bough = curved(start, a, length, .16, -.045, .3*sign, 3)
            tube(model.wood, bough, .018, .006, 4)
            for side in (-1, 1):
                bearing = (pi if side == -1 else 0.) + rng.uniform(-.16, .16)
                shoot = curved(on_path(bough, .86), bearing, rng.uniform(.12, .20),
                               .10 if k < 5 else .035, .035, .22, 2)
                tube(model.wood, shoot, .008, .002, 3)
                for n in range(7):
                    base = on_path(shoot, n/7)
                    # Der letzte Austrieb folgt den Scherflächen oben und an beiden Seiten.
                    pitch = rng.uniform(-.16, .18) if k == 5 else rng.uniform(-1.05, 1.05)
                    if k == 0:
                        pitch = max(pitch, -.38)
                    roll = rng.uniform(-.42, .42) if k == 5 else sign*rng.uniform(.91, 1.53)
                    card(model.foliage, base, bearing+rng.uniform(-.37, .37), pitch,
                         plant.card*rng.uniform(.95, 1.35), .29, roll, rng.randrange(4))
        for sign in (-1, 1):
            low = curved(on_path(stem, .082), sign*pi/2, .23, .055, -.018, sign*.30, 2)
            tube(model.wood, low, .012, .003, 3)
            for i in range(6):
                base = on_path(low, rng.uniform(.58, 1.))
                card(model.foliage, base, (i%2)*pi+rng.uniform(-.28, .28),
                     rng.uniform(-.10, .55), .36, .22, rng.uniform(.85, 1.4), rng.randrange(4))
        # Kurze Triebe füllen den Rücken zwischen den seitlichen Schnittflächen.
        sprays(model, plant, rng, stem[-2:], 10, .84)


def grow(plant):
    rng = Random(plant.seed)
    model = Model()
    grow_form = {"hecke": hedge, "fichte": spruce}.get(plant.habit, broadleaf)
    grow_form(plant, rng, model)
    lo, hi = model.bounds()
    if plant.habit == "hecke":
        sx, sy = 10/(hi[0]-lo[0]), .8/(hi[1]-lo[1])
        ox, oy = (hi[0]+lo[0])/2, (hi[1]+lo[1])/2
    else:
        sx = sy = 2*plant.width/(hi[0]-lo[0]+hi[1]-lo[1])
        ox = oy = 0.
    sz = plant.height/hi[2]
    for mesh in (model.wood, model.foliage):
        mesh.vertices = [((x-ox)*sx, (y-oy)*sy, z*sz) for x, y, z in mesh.vertices]
    return model


# Sommerfarben in sRGB, pro Blatt und Trieb variiert.
GREENS = {
    "linde": (92, 125, 54), "ahorn": (85, 117, 52), "eiche": (84, 106, 48),
    "birke": (100, 132, 61), "kastanie": (79, 111, 51), "platane": (99, 126, 64),
    "apfel": (90, 116, 63), "hasel": (96, 125, 55), "hartriegel": (83, 109, 55),
    "liguster": (72, 98, 53), "hainbuche": (91, 119, 52), "fichte": (57, 91, 68),
}


def tint(color, light):
    return tuple(min(255, round(v*light)) for v in color)


def stroke(shapes, a, b, width, color, end=.60):
    dx, dy = b[0]-a[0], b[1]-a[1]
    length = sqrt(dx*dx+dy*dy)
    nx, ny = -dy*width/(2*length), dx*width/(2*length)
    shapes.append(([(a[0]+nx, a[1]+ny), (a[0]-nx, a[1]-ny),
                    (b[0]-end*nx, b[1]-end*ny), (b[0]+end*nx, b[1]+end*ny)], color))


def margin(species, t):
    # Halbe Blattbreite entlang der Mittelrippe. Die Grundform trägt die kleinen Zähne.
    if species == "eiche":
        return sin(pi*t)**.53 * (.45+.55*((1-cos(t*tau*4.2))*.5)**.58) * (.70+.54*t)
    if species == "birke":
        return (t/.32)**.72 if t < .32 else ((1-t)/.68)**.93
    if species in ("linde", "hasel"):
        return sin(pi*t)**.70*(1.45-.76*t)
    return sin(pi*t)**.78 * (.94+.14*t)


def blade(shapes, species, base, angle, length, width, color, rng):
    dx, dy = cos(angle), sin(angle)
    skew = rng.uniform(-.11, .11)

    def xy(t, w):
        offset = (w + skew*sin(pi*t))*width
        return (base[0]+dx*t*length-dy*offset, base[1]+dy*t*length+dx*offset)

    if species in ("ahorn", "platane"):
        # Handnervatur und tiefe Buchten zwischen den fünf Hauptlappen.
        notch = .08 if species == "platane" else 0.
        edge = [(0, 0), (-.04, .44), (.15, .47), (.08, .94), (.26, .83),
                (.35, 1.04), (.38, .52+notch), (.67, .81), (.62, .39),
                (.72, .42), (.64, .18+notch), (1., 0)]
        veins = [(.13, .07, .12, .88), (.16, .08, .64, .73), (.49, .01, .67, .34)]
    else:
        edge = [(0., 0.)]
        for i in range(1, 48):
            t = i/48
            teeth = 1 if species in ("eiche", "liguster", "hartriegel") else .94+.06*(i % 2)
            tx = t
            if species in ("linde", "hasel"):
                tx -= .29*sin(pi*t)**.45*(1-t)**2.8
            edge.append((tx, margin(species, t)*teeth))
        edge.append((1., 0.))
        veins = [(t, 0., t+.12, .79*margin(species, t+.12)) for t in (.16, .34, .52, .70)]
    for sign in (-1, 1):
        asym = rng.uniform(.90, 1.06)
        half = [xy(t, sign*w*asym) for t, w in edge]
        shapes.append((half, tint(color, 1. if sign == 1 else .91)))
        for t1, w1, t2, w2 in veins:
            stroke(shapes, xy(t1, sign*w1), xy(t2, sign*w2), length*.013,
                   tint(color, 1.10), .23)
    stroke(shapes, base, xy(.96, 0.), length*.020, tint(color, 1.18), .18)


def motif(species, tile):
    rng = Random(2819 + 997*list(GREENS).index(species) + tile*7919)
    shapes = []
    flip = (-1)**tile

    def spine(t):
        return (.5 + flip*.085*sin(pi*t) + .045*t, t)

    bark = (109, 100, 62) if species != "fichte" else (104, 83, 53)
    for i in range(8):
        stroke(shapes, spine(i/8), spine((i+1)/8), .016-.0014*i, bark, .90)

    def leaf(base, angle, length):
        light = rng.uniform(.81, 1.20)
        color = tint(GREENS[species], light)
        if species == "kastanie":
            # Fünf bis sieben getrennte Fiederblättchen entspringen einem gemeinsamen Punkt.
            count = rng.choice((5, 7))
            for i in range(count):
                fraction = (2*i/(count-1)-1)
                size = length*(1-.43*abs(fraction))
                blade(shapes, species, base, angle+fraction*1.16, size, size*.125,
                      tint(color, rng.uniform(.92, 1.07)), rng)
        else:
            width = {"birke": .32, "linde": .43, "ahorn": .52, "platane": .51,
                     "eiche": .30, "liguster": .19, "hasel": .40}.get(species, .26)
            if species == "hainbuche":
                length *= 1.23
                width = .32
            blade(shapes, species, base, angle, length, length*width, color, rng)

    for j in range(8 if species == "fichte" else 6):
        sign = (-1)**(j+tile)
        t = .12 + (.098 if species == "fichte" else .136)*j
        base = spine(t)
        angle = (0. if sign == 1 else pi) + sign*rng.uniform(.28, .65)
        span = (.29+.15*sin(pi*t))*rng.uniform(.87, 1.13)*(1-.35*t)
        vec = (cos(angle)*span, sin(angle)*span)
        tip = (base[0]+vec[0], base[1]+vec[1])
        stroke(shapes, base, tip, .012 if species == "fichte" else .009, bark, .32)
        if species == "fichte":
            for i in range(32):
                u = (i+rng.uniform(.15, .8))/32
                start = (base[0]+vec[0]*u, base[1]+vec[1]*u)
                a = angle + (-1)**i*rng.uniform(.52, 1.28)
                size = rng.uniform(.084, .17)*(1-.52*u)
                end = (start[0]+cos(a)*size, start[1]+sin(a)*size)
                stroke(shapes, start, end, rng.uniform(.008, .014),
                       tint(GREENS[species], rng.uniform(.74, 1.34)), .12)
        else:
            count = 2 if species == "kastanie" else 4
            for i in range(count):
                u = (i+.55)/count
                petiole = (base[0]+vec[0]*u, base[1]+vec[1]*u)
                a = angle + (-1)**i*rng.uniform(.64, 1.53)
                stalk = rng.uniform(.020, .046)
                attach = (petiole[0]+stalk*cos(a), petiole[1]+stalk*sin(a))
                stroke(shapes, petiole, attach, .005, bark)
                leaf(attach, a, rng.uniform(.16, .24)*(1-.16*t))
            leaf(tip, angle, rng.uniform(.14, .21))
    if species != "fichte":
        leaf(spine(.99), pi*.49, .18)
    return shapes


def raster_tile(shapes, background):
    """Scanlines in doppelter Auflösung, dann flächentreu auf gerades RGBA mitteln."""
    size = TILE*2
    points = [p for polygon, _ in shapes for p in polygon]
    xscale = .475*size/max(abs(x-.5) for x, y in points)
    bottom = min(y for x, y in points)
    yscale = .95*size/(max(y for x, y in points)-bottom)
    rgba = bytearray(bytes((*background, 0))*(size*size))
    for polygon, color in shapes:
        poly = [((x-.5)*xscale+size/2, (y-bottom)*yscale+.025*size) for x, y in polygon]
        edges = []
        for (x1, y1), (x2, y2) in zip(poly, poly[1:]+poly[:1]):
            if y1 != y2:
                edges.append((min(y1,y2), max(y1,y2), x1, y1, (x2-x1)/(y2-y1)))
        for row in range(ceil(min(y for x,y in poly)-.5), ceil(max(y for x,y in poly)-.5)):
            y = row+.5
            hits = sorted(x1+(y-y1)*slope for lo, hi, x1, y1, slope in edges if lo <= y < hi)
            for left, right in zip(hits[::2], hits[1::2]):
                x1, x2 = ceil(left-.5), ceil(right-.5)
                start = 4*(row*size+x1)
                rgba[start:start+4*(x2-x1)] = bytes((*color, 255))*(x2-x1)
    result = bytearray(bytes((*background, 0))*(TILE*TILE))
    for y in range(TILE):
        for x in range(TILE):
            pos = 8*(size*y+x)
            offsets = (pos, pos+4, pos+4*size, pos+4*size+4)
            ink = [j for j in offsets if rgba[j+3]]
            if ink:
                k = 4*(y*TILE+x)
                for c in range(3):
                    result[k+c] = sum(rgba[j+c] for j in ink)//len(ink)
                result[k+3] = round(255*len(ink)/4)
    return result


def atlas(species):
    side = 2*TILE
    pixels = bytearray(4*side*side)
    for tile in range(4):
        patch = raster_tile(motif(species, tile), GREENS[species])
        for y in range(TILE):
            dest = 4*((y + (tile//2)*TILE)*side + (tile%2)*TILE)
            src = 4*y*TILE
            pixels[dest:dest+4*TILE] = patch[src:src+4*TILE]
    return pixels


def packed_atlas(bpy, species):
    path = HERE / "texturen" / (species + ".png")
    path.parent.mkdir(exist_ok=True)
    image = bpy.data.images.new("realbaum_" + species, width=2*TILE, height=2*TILE, alpha=True)
    image.alpha_mode = "STRAIGHT"
    image.colorspace_settings.name = "sRGB"
    pixels = array("f", (v/255 for v in atlas(species)))
    image.pixels.foreach_set(pixels)
    image.update()
    image.file_format = "PNG"
    image.filepath_raw = str(path)
    image.save()
    png = path.read_bytes()
    image.filepath_raw = "//texturen/" + path.name
    image.pack(data=png, data_len=len(png))
    image.source = "FILE"
    return image


def linear_rgb(rgb):
    def linear(v):
        s = v/255
        return s/12.92 if s < .04045 else ((s+.055)/1.055)**2.4
    return (*map(linear, rgb), 1.)


def principled(bpy, name, color, roughness):
    mat = bpy.data.materials.new("realbaum_" + name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color = linear_rgb(color)
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = roughness
    return mat, bsdf


def remap(tree, source, low, high):
    node = tree.nodes.new("ShaderNodeMapRange")
    node.inputs["To Min"].default_value = low
    node.inputs["To Max"].default_value = high
    tree.links.new(source, node.inputs["Value"])
    return node.outputs["Result"]


def foliage_material(bpy, species):
    mat, bsdf = principled(bpy, species + "_laub", GREENS[species], .56)
    tree = mat.node_tree
    link = tree.links.new
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = packed_atlas(bpy, species)
    texture.extension = "CLIP"
    # Explizite UV-Koordinaten und ein transparenter Beschnitt um jede der vier Kacheln.
    uv = tree.nodes.new("ShaderNodeTexCoord")
    link(uv.outputs["UV"], texture.inputs["Vector"])
    hsv = tree.nodes.new("ShaderNodeHueSaturation")
    random = tree.nodes.new("ShaderNodeObjectInfo").outputs["Random"]
    link(remap(tree, random, .489, .511), hsv.inputs["Hue"])
    link(remap(tree, random, .88, 1.10), hsv.inputs["Value"])
    link(texture.outputs["Color"], hsv.inputs["Color"])
    link(hsv.outputs["Color"], bsdf.inputs["Base Color"])
    link(texture.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Transmission Weight"].default_value = .065
    bsdf.inputs["Subsurface Weight"].default_value = .035
    bsdf.inputs["Subsurface Scale"].default_value = .002
    return mat


def colored_ramp(tree, source, stops, interpolation="EASE"):
    node = tree.nodes.new("ShaderNodeValToRGB")
    node.color_ramp.interpolation = interpolation
    elements = node.color_ramp.elements
    for i, (position, rgb) in enumerate(stops):
        element = elements[i] if i < 2 else elements.new(position)
        element.position = position
        element.color = linear_rgb(rgb)
    tree.links.new(source, node.inputs["Fac"])
    return node.outputs["Color"]


def noise(tree, source, scale_value, detail, distortion=0.):
    node = tree.nodes.new("ShaderNodeTexNoise")
    tree.links.new(source, node.inputs["Vector"])
    node.inputs["Scale"].default_value = scale_value
    node.inputs["Detail"].default_value = detail
    node.inputs["Distortion"].default_value = distortion
    return node


def bark_material(bpy, species):
    mat, bsdf = principled(bpy, species + "_rinde", (100, 89, 73), .84)
    tree = mat.node_tree
    link = tree.links.new
    coord = tree.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    stretch = tree.nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (2.8, 2.8, .58)
    link(coord, stretch.inputs[0])
    grain = noise(tree, stretch.outputs["Vector"], 9., 3., .34)
    if species == "birke":
        # Feine dunkle Querstriche und abblätternde weiße Rinde an den kräftigen Ästen.
        bands = tree.nodes.new("ShaderNodeVectorMath")
        bands.operation = "MULTIPLY"
        bands.inputs[1].default_value = (1.25, 1.25, 13.)
        link(coord, bands.inputs[0])
        markings = noise(tree, bands.outputs["Vector"], 2., 2., .55)
        colors = colored_ramp(tree, markings.outputs["Fac"], [
            (.20, (47, 43, 35)), (.365, (73, 64, 51)), (.405, (159, 150, 131)),
            (.49, (201, 198, 181)), (.76, (222, 221, 206))])
    elif species == "platane":
        # Verbogene Voronoi-Zellen ergeben die unregelmäßigen Platten der Schuppenborke.
        distortion = noise(tree, coord, 3.1, 2.)
        warp = tree.nodes.new("ShaderNodeVectorMath")
        warp.operation = "SCALE"
        link(distortion.outputs["Color"], warp.inputs[0])
        warp.inputs["Scale"].default_value = .62
        coords = tree.nodes.new("ShaderNodeVectorMath")
        coords.operation = "ADD"
        link(coord, coords.inputs[0])
        link(warp.outputs["Vector"], coords.inputs[1])
        cells = tree.nodes.new("ShaderNodeTexVoronoi")
        link(coords.outputs["Vector"], cells.inputs["Vector"])
        cells.inputs["Scale"].default_value = 5.8
        value = tree.nodes.new("ShaderNodeRGBToBW")
        link(cells.outputs["Color"], value.inputs["Color"])
        colors = colored_ramp(tree, value.outputs[0], [
            (.0, (102, 97, 75)), (.28, (133, 126, 93)), (.43, (155, 152, 118)),
            (.60, (180, 172, 138)), (.77, (196, 187, 153))], "CONSTANT")
    else:
        base = (88, 74, 62) if species in ("eiche", "fichte", "apfel") else (108, 102, 85)
        colors = colored_ramp(tree, grain.outputs["Fac"],
                              [(.23, tint(base, .57)), (.49, base), (.74, tint(base, 1.36))])
    girth = tree.nodes.new("ShaderNodeAttribute")
    girth.attribute_name = "astradius"
    mature = tree.nodes.new("ShaderNodeMapRange")
    mature.inputs["From Min"].default_value = .012
    mature.inputs["From Max"].default_value = .080
    link(girth.outputs["Fac"], mature.inputs["Value"])
    mix = tree.nodes.new("ShaderNodeMixRGB")
    link(mature.outputs["Result"], mix.inputs["Fac"])
    mix.inputs[1].default_value = linear_rgb((90, 77, 57))
    link(colors, mix.inputs[2])
    link(mix.outputs["Color"], bsdf.inputs["Base Color"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = .024 if species == "eiche" else .01
    bump.inputs["Strength"].default_value = .32
    link(grain.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def build_collection(bpy, plant, model, wood_mat, leaf_mat):
    collection = bpy.data.collections.new(plant.name)
    bpy.context.scene.collection.children.link(collection)
    for mesh, suffix, mat in ((model.wood, "holz", wood_mat), (model.foliage, "triebe", leaf_mat)):
        name = plant.name + "_" + suffix
        data = bpy.data.meshes.new(name)
        data.from_pydata(mesh.vertices, [], mesh.faces)
        data.materials.append(mat)
        if mesh.tiles:
            uv = data.uv_layers.new(name="Blattatlas")
            coordinates = array("f")
            for tile in mesh.tiles:
                x, y = (tile%2)*.5, (tile//2)*.5
                coordinates.extend((x,y, x+.5,y, x+.5,y+.5, x,y+.5))
            uv.uv.foreach_set("vector", coordinates)
        else:
            # Mantel glatt, Schnittflächen flach. Schmale Zweige behalten ihre Jugendrinde.
            data.polygons.foreach_set("use_smooth", [len(face) == 4 for face in mesh.faces])
            attr = data.attributes.new(name="astradius", type="FLOAT", domain="POINT")
            attr.data.foreach_set("value", mesh.radii)
        data.update()
        collection.objects.link(bpy.data.objects.new(name, data))


def previews(bpy, models):
    from mathutils import Vector
    scene = bpy.data.scenes.new("Realbaum_Vorschau")
    helpers = bpy.data.collections.new("_hilfe")
    scene.collection.children.link(helpers)

    def helper(name, data=None):
        obj = bpy.data.objects.new(name, data)
        helpers.objects.link(obj)
        return obj

    subject = helper("vorschau_pflanze")
    subject.instance_type = "COLLECTION"
    camera = helper("vorschau_kamera", bpy.data.cameras.new("vorschau_kamera"))
    camera.data.type = "ORTHO"
    camera.data.clip_end = 250
    scene.camera = camera
    sun = helper("vorschau_sonne", bpy.data.lights.new("vorschau_sonne", "SUN"))
    sun.data.energy, sun.data.angle = 3., .075
    sun.rotation_euler = Vector((.77, .45, -.95)).to_track_quat("-Z", "Y").to_euler()
    sky = bpy.data.worlds.new("vorschau_himmel")
    scene.world = sky
    sky.use_nodes = True
    atmosphere = sky.node_tree.nodes.new("ShaderNodeTexSky")
    atmosphere.sky_type = "NISHITA"
    atmosphere.sun_disc = False
    atmosphere.sun_elevation, atmosphere.sun_rotation = .72, 3.68
    bg = sky.node_tree.nodes.get("Background")
    sky.node_tree.links.new(atmosphere.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = .28
    floor_mesh = bpy.data.meshes.new("vorschau_boden")
    floor_mesh.from_pydata([(-200,-200,0), (200,-200,0), (200,200,0), (-200,200,0)], [], [(0,1,2,3)])
    floor_mesh.materials.append(principled(bpy, "vorschau_boden", (164, 160, 139), .92)[0])
    floor_mesh.update()
    helper("vorschau_boden", floor_mesh).location.z = -.006
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.transparent_max_bounces = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    folder = HERE / "vorschau"
    folder.mkdir(exist_ok=True)
    direction = Vector((.68, -1.42, .96)).normalized()
    rotation = (-direction).to_track_quat("-Z", "Y")
    camera.rotation_euler = rotation.to_euler()
    inverse = rotation.inverted()
    for plant, model in zip(PLANTS, models):
        subject.instance_collection = bpy.data.collections[plant.name]
        lo, hi = bounds(inverse @ Vector(v) for mesh in (model.wood, model.foliage) for v in mesh.vertices)
        center = (Vector(lo)+Vector(hi))*.5
        camera.location = rotation @ center + direction*85
        camera.data.ortho_scale = 1.15*max(hi[0]-lo[0], 1.6*(hi[1]-lo[1]))
        scene.render.filepath = str(folder / (plant.name + ".png"))
        status = bpy.ops.render.render(write_still=True, scene=scene.name)
        if "FINISHED" not in status:
            raise RuntimeError("Vorschau fehlgeschlagen: " + plant.name)


def main():
    import bpy
    import runpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = None
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.
    materials = {}
    models = []
    for plant in PLANTS:
        if plant.species not in materials:
            materials[plant.species] = (bark_material(bpy, plant.species), foliage_material(bpy, plant.species))
        model = grow(plant)
        build_collection(bpy, plant, model, *materials[plant.species])
        models.append(model)
    bpy.context.view_layer.update()
    check = runpy.run_path(str(HERE / "pruefen.py"))
    check["check_scene"](bpy)
    target = HERE / "realbaum.blend"
    bpy.context.preferences.filepaths.save_version = 0
    result = bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True, relative_remap=False)
    if "FINISHED" not in result:
        raise RuntimeError("Bibliothek konnte nicht gespeichert werden")
    previews(bpy, models)
    check["check_pngs"]()


if __name__ == "__main__":
    main()
