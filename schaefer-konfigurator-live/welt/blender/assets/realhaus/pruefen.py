# Inhalt: Geometrie- und Manifestprüfung ohne Blender, Bibliotheks- und PNG-Abnahme auf dem Host.
"""python3 -B pruefen.py prüft dieselben Meshdaten, die realhaus.py nach Blender überträgt."""
import ast
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
import zlib

HIER = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0,str(HIER))
import realhaus as rh

ANZAHL = dict(altbau=10,eckhaus=3,neubau=4,efh=8,reihenhaus=2,buero_glas=2,halle=2)
BUDGET = dict(altbau=20000,eckhaus=20000,neubau=25000,efh=12000,reihenhaus=30000,
              buero_glas=30000,halle=15000)
NAMEN = {f"{art}_{i}" for art,n in ANZAHL.items() for i in range(1,n+1)}
OEFFNUNGEN = {"fenster","haustuer","schaufenster","gaubenfenster","giebelfenster"}


def fordere(ok,text):
    if not ok:
        raise ValueError(text)


def nahe(a,b,tol=.0006):
    return abs(a-b)<tol


def punkt_in_polygon(u,z,ring):
    innen = False
    for (x,y),(xx,yy) in zip(ring,ring[1:]+ring[:1]):
        if (y>z)!=(yy>z) and u < (xx-x)*(z-y)/(yy-y)+x:
            innen = not innen
    return innen


def laibungen(haus):
    """Teste die Sichtachse durch das Mauerloch bis zur Scheibe an fünf Punkten."""
    mauern = defaultdict(list)
    for teil in haus.parts:
        if teil.name not in {"lochfassade","gaubenstirn","dach_giebel_vorn"}:
            continue
        welt = list(teil.points())
        for face in teil.mesh.faces:
            punkte = [welt[i] for i in face]
            # Wähle senkrechte Außenflächen und indiziere sie über ihre horizontale Normale.
            for a,b in zip(punkte,punkte[1:]+punkte[:1]):
                dx,dy = b[0]-a[0],b[1]-a[1]
                laenge = math.hypot(dx,dy)
                if laenge < 1e-7:
                    continue
                c,s = dx/laenge,dy/laenge
                if c < -1e-6 or abs(c)<1e-6 and s<0:
                    c,s = -c,-s
                y = -s*a[0]+c*a[1]
                if all(abs(-s*x+c*v-y)<1e-6 for x,v,_ in punkte):
                    mauern[round(c,5),round(s,5),round(y,5)].append(
                        [(c*x+s*v,h) for x,v,h in punkte])
                break
    for teil in haus.parts:
        if teil.name not in OEFFNUNGEN:
            continue
        m = teil.mesh
        teile = [m.faces[i] for i,mat in enumerate(m.materials) if mat==rh.GLAS]
        fordere(len(teile)==1,haus.name+" Glasfläche "+teil.name)
        glas = [m.vertices[i] for i in teile[0]]
        fordere(all(.15 <= y <= .25 for _,y,_ in glas),haus.name+" Laibungstiefe")
        c,s = math.cos(teil.angle),math.sin(teil.angle)
        richtung = 1
        if c < -1e-6 or abs(c)<1e-6 and s<0:
            c,s,richtung = -c,-s,-1
        x,y,z = teil.pos
        waende = mauern[round(c,5),round(s,5),round(-s*x+c*y,5)]
        fordere(waende,haus.name+" zugehörige Wand fehlt: "+teil.name)
        breite,hoehe = max(v[0] for v in glas)*2,max(v[2] for v in glas)
        for dx,dz in ((0,.5),(-.4,.12),(.4,.12),(-.4,.88),(.4,.88)):
            u = c*x+s*y+richtung*dx*breite
            fordere(not any(punkt_in_polygon(u,z+dz*hoehe,ring) for ring in waende),
                    haus.name+" Mauer verdeckt "+teil.name)


def merkmale(haus,lo,hi):
    gruppen = defaultdict(list)
    for teil in haus.parts:
        gruppen[teil.name].append(teil)
    vorhanden = set(gruppen)
    art,n = haus.art,haus.nr
    b,t = hi[0]-lo[0],hi[1]-lo[1]
    alt = art=="altbau"
    ecke = art=="eckhaus"
    neu = art=="neubau"
    fordere(haus.anbaubar==(alt or ecke or neu and n<=2),haus.name+" Anbaubarkeit")
    if haus.anbaubar:
        achsen = ((0,hi[0]),(1,hi[1])) if ecke else ((0,lo[0]),(0,hi[0]))
        for achse,grenze in achsen:
            fordere(any(all(nahe(p[achse],grenze) for p in wand.points())
                        for wand in gruppen["brandwand"]),haus.name+" bündige Brandwand")
            for teil in haus.parts:
                if teil.name in OEFFNUNGEN:
                    fordere(min(abs(p[achse]-grenze) for p in teil.points())>.035,
                            haus.name+" Öffnung an Brandgrenze")
    if alt:
        soll = (9,10,11,12,13,14,15,16,8,18)[n-1]
        fordere(nahe(b,soll) and 12<=t<=14,haus.name+" Sollmaße")
        fordere({"gurtgesims","traufgesims","fallrohr","schornstein"}<=vorhanden,haus.name+" Altbaudetails")
        if n in (1,4,7,10):
            fordere({"schaufenster","markise"}<=vorhanden,haus.name+" Läden")
        if n==9:
            fordere({"dach_giebel_vorn","giebelfenster"}<=vorhanden,haus.name+" Giebel")
        if n==10:
            fordere({"erkersockel","erkerdach","schaufenster"}<=vorhanden,haus.name+" Erker/Laden")
    elif ecke:
        fordere(nahe(b,18) and nahe(t,18),haus.name+" 18 × 18")
        fordere(all(x<2 or y<2 for teil in haus.parts for x,y,_ in teil.points()),haus.name+" freier Hof")
        ecktuer = gruppen["haustuer"][0]
        fordere(ecktuer.pos[0]<-5 and ecktuer.pos[1]<-5 and
                nahe(math.cos(ecktuer.angle),2**-.5),haus.name+" abgeschrägter Eingang")
        if n==3:
            fordere(len(gruppen["kiesdach"])==2 and "terrassenglas" in vorhanden,haus.name+" Staffelgeschoss")
    elif neu:
        fordere(18<=b<=30 and {"balkon","aufzugsueberfahrt","attika","dachlueftung"}<=vorhanden,
                haus.name+" Neubau")
        fordere(all("bruestung" in p.mesh.materials for p in gruppen["balkon"]),haus.name+" Glasbrüstung")
    elif art=="efh":
        fordere(nahe(b,18) and nahe(t,26) and
                {"schornstein","terrasse","gartenweg","einfahrt","schnitthecke","garagendach"}<=vorhanden,
                haus.name+" Grundstück")
        wandpunkte = [p for w in gruppen["lochfassade"] for p in w.points()]
        wl,wh = rh.bounds(wandpunkte)
        fordere(8-.001<=wh[0]-wl[0]<=12.001 and 9-.001<=wh[1]-wl[1]<=11.001,haus.name+" Hausmaße")
    elif art=="reihenhaus":
        fordere(nahe(b,30) and len(gruppen["rasenparzelle"])==5 and len(gruppen["terrasse"])==5 and
                len([p for p in gruppen["haustuer"] if p.pos[1]<0])==5,haus.name+" Reihenhauszeile")
    elif art=="buero_glas":
        stock = {p.pos[2] for p in gruppen["pfosten_riegel"]}
        fordere(6<=len(stock)<=10 and {"techniklamelle","eingangsportal","dachlueftung"}<=vorhanden,
                haus.name+" Bürogeschosse/Technik")
        fordere(all("buero_glas" in p.mesh.materials for p in gruppen["pfosten_riegel"]),haus.name+" Glas")
    elif art=="halle":
        soll = (40,25) if n==1 else (60,30)
        fordere(nahe(b,soll[0]) and nahe(t,soll[1]),haus.name+" Hallenmaße")
        fordere({"rolltor","laderampe","hallendach_lichtband","haustuer","fenster"}<=vorhanden and
                rh.GLAS in gruppen["hallendach_lichtband"][0].mesh.materials,haus.name+" Hallendetails")
    if not ecke:
        eingang = gruppen["eingangsportal"] if art=="buero_glas" else gruppen["haustuer"]
        fordere(any(p.pos[1]<0 and nahe(p.angle,0) for p in eingang),haus.name+" Front nach −Y")
    wiederholt = gruppen["pfosten_riegel" if art=="buero_glas" else "fenster"]
    fordere(len({id(p.mesh) for p in wiederholt})<len(wiederholt),haus.name+" verknüpfte Fenster")
    for gaube in gruppen["gaubenfenster"]:
        x,y,_ = gaube.pos
        dachflaechen = []
        for teil in haus.parts:
            if not teil.name.startswith("dach_"):
                continue
            pts = list(teil.points())
            for face,mat in zip(teil.mesh.faces,teil.mesh.materials):
                if len(face)==4 and mat.split(":")[0] in rh.ZIEGEL:
                    dachflaechen.append([pts[i][:2] for i in face])
        fordere(dachflaechen and not any(punkt_in_polygon(x,y+.23,ring) for ring in dachflaechen),
                haus.name+" Dachhaut im Gaubenfenster")
    laibungen(haus)


def messung(punkte,eintrag):
    lo,hi = rh.bounds(punkte)
    name = eintrag["name"]
    fordere(nahe(lo[2],0) and nahe(lo[0]+hi[0],0) and nahe(lo[1]+hi[1],0),name+" Bodenmitte")
    fordere(all(nahe(hi[i]-lo[i],eintrag[k]) for i,k in enumerate(("breite","tiefe","hoehe"))),
            name+" Manifestmaße")
    return lo,hi


def mesh_pruefen(m):
    fordere(len(m.faces)==len(m.materials)>0 and
            all(len(p)==3 and all(map(math.isfinite,p)) for p in m.vertices),"Meshdaten")
    for face in m.faces:
        fordere(len(face)==len(set(face))>=3 and min(face)>=0 and max(face)<len(m.vertices),"Flächenindizes")
        punkte = [m.vertices[i] for i in face]
        area = [sum(a[i]*b[j]-a[j]*b[i] for a,b in zip(punkte,punkte[1:]+punkte[:1]))
                for i,j in ((1,2),(2,0),(0,1))]
        fordere(math.hypot(*area)>1e-9,"Fläche ohne Inhalt")
    return sum(len(f)-2 for f in m.faces)


def fotokarten(keys):
    pfad = HIER.parent/"polyhaven"
    tree = ast.parse((pfad/"pbr.py").read_text())
    katalog = next(ast.literal_eval(node.value) for node in tree.body if isinstance(node,ast.Assign)
                   and any(isinstance(t,ast.Name) and t.id=="GROESSE" for t in node.targets))
    fotos = {k.split(":")[0] for k in keys if k not in rh.TRIM and k not in rh.GLAESER}
    for kennung in sorted(fotos):
        fordere(kennung in katalog,kennung+" fehlt in pbr.GROESSE")
        for karte in ("diff","nor","rough"):
            treffer = sorted((pfad/kennung).glob(f"{kennung}_{karte}_*.*"))
            fordere(treffer and treffer[-1].stat().st_size>1000,f"{kennung} {karte} fehlt")
    return fotos


def geometrie(haeuser=None):
    if haeuser is None:
        haeuser = rh.modelle()
    eintraege = json.loads((HIER/"realhaus.json").read_text())
    fordere(isinstance(eintraege,list) and len(haeuser)==len(eintraege)==31 and
            {h.name for h in haeuser}=={e["name"] for e in eintraege}==NAMEN,"31 Sammlungsnamen")
    erwartet = {e["name"]:e for e in eintraege}
    keys,zaehlung,tab = set(),{},{}
    for haus in haeuser:
        eintrag = erwartet[haus.name]
        fordere(set(eintrag)=={"name","art","breite","tiefe","hoehe","anbaubar"} and
                eintrag["art"]==haus.art and eintrag["anbaubar"] is haus.anbaubar,haus.name+" Manifest")
        tri = 0
        for teil in haus.parts:
            m = teil.mesh
            if m not in zaehlung:
                zaehlung[m] = mesh_pruefen(m)
                keys.update(m.materials)
            tri += zaehlung[m]
        fordere(0<tri<=BUDGET[haus.art],f"{haus.name} Dreiecke {tri}")
        lo,hi = messung((p for teil in haus.parts for p in teil.points()),eintrag)
        merkmale(haus,lo,hi)
        tab[haus.name] = (eintrag,tri)
        print(f"{haus.name:14}  {eintrag['breite']:6.3f} × {eintrag['tiefe']:6.3f} × "
              f"{eintrag['hoehe']:6.3f} m   {tri:6d} / {BUDGET[haus.art]:5d} Dreiecke")
    fotos = fotokarten(keys)
    print(f"{len(tab)} Sammlungen, {len(fotos)} Fototextur-Sets mit Diffus-, Normalen- und Rauheitskarte.")
    return tab


def signatur(haeuser):
    """Meshinhalt einmal hashen, jede Platzierung und Materialzuordnung einbeziehen."""
    digest = hashlib.sha256()
    meshes = {}
    for haus in haeuser:
        digest.update(haus.name.encode())
        for teil in haus.parts:
            m = teil.mesh
            if m not in meshes:
                meshes[m] = hashlib.sha256(repr((m.vertices,m.faces,m.materials)).encode()).digest()
            digest.update(meshes[m])
            digest.update(repr((teil.name,teil.pos,teil.angle)).encode())
    return digest.hexdigest()


def szene_pruefen(bpy,tab):
    szene = bpy.context.scene
    fordere(szene.world is None and szene.camera is None and not len(szene.collection.objects)
            and {c.name for c in szene.collection.children}==set(tab)
            and {c.name for c in bpy.data.collections}==set(tab),"Sammlungen/Licht/Kamera")
    fordere(szene.unit_settings.system=="METRIC" and nahe(szene.unit_settings.scale_length,1),"Meter")
    fotos = [i for i in bpy.data.images if i.source=="FILE"]
    fordere(fotos and all(i.name.startswith("ph:") and i.packed_file and i.packed_file.size>0
                         for i in fotos),"Bilddaten nicht vollständig gepackt")
    zaehlung = {}
    for name,(eintrag,soll) in tab.items():
        col = bpy.data.collections[name]
        fordere(not col.children and not col.hide_render and col.instance_offset.length<.00001,name+" Sammlung")
        punkte,tri = [],0
        meshes = Counter()
        for obj in col.objects:
            fordere(obj.type=="MESH" and len(obj.users_collection)==1 and not obj.hide_render,
                    obj.name+" Bibliotheksobjekt")
            m = obj.data
            if m not in zaehlung:
                m.calc_loop_triangles()
                zaehlung[m] = len(m.loop_triangles)
                fordere(len(m.materials)>0 and all(mat and mat.use_nodes for mat in m.materials),obj.name+" Material")
            tri += zaehlung[m]
            meshes[m] += 1
            punkte.extend(tuple(obj.matrix_world @ v.co) for v in m.vertices)
        fordere(tri==soll and max(meshes.values())>1,name+" Blender-Dreiecke/Meshteilung")
        messung(punkte,eintrag)
    print("Blender-Szene einschließlich Bilddaten und Materialzuordnung geprüft.")


def bilder_pruefen(tab):
    for name in tab:
        pfad = HIER/"vorschau"/(name+".png")
        with pfad.open("rb") as f:
            fordere(f.read(8)==b"\x89PNG\r\n\x1a\n",name+" PNG-Signatur")
            anfang,idat = True,0
            while True:
                kopf = f.read(8)
                fordere(len(kopf)==8,name+" unvollständige PNG-Datei")
                n,art = struct.unpack(">I4s",kopf)
                daten = f.read(n)
                fordere(len(daten)==n and f.read(4)==struct.pack(">I",zlib.crc32(art+daten)),name+" PNG-Prüfsumme")
                if anfang:
                    fordere(art==b"IHDR" and n==13 and struct.unpack(">II",daten[:8])==(1600,1000),name+" Bildgröße")
                    anfang = False
                if art==b"IDAT":
                    idat += n
                if art==b"IEND":
                    fordere(n==0 and idat and not f.read(1),name+" PNG-Ende")
                    break
    print("31 vollständige Vorschau-PNGs mit 1600 × 1000 Pixeln geprüft.")


if __name__=="__main__":
    modelle = rh.modelle()
    tabelle = geometrie(modelle)
    fordere(signatur(modelle)==signatur(rh.modelle()),"Geometrie bei gleicher Saat abweichend")
    print("Zweiter Aufbau mit gleicher Saat identisch.")
    if "--geometrie" not in sys.argv:
        try:
            import bpy
        except ModuleNotFoundError:
            pass
        else:
            bpy.ops.wm.open_mainfile(filepath=str(HIER/"realhaus.blend"))
            szene_pruefen(bpy,tabelle)
            bilder_pruefen(tabelle)

