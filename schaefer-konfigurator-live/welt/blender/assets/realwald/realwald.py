"""
SCHÄFER Produktwelt – Baustein „realwald“: echte Nadelbäume aus Poly Haven (CC0)

Inhalt:
  - übernimmt aus fir_tree_01 und pine_tree_01 (assets/polyhaven/, holen.py) je drei Bäume in der
    leichtesten Detailstufe (LOD2), wendet deren Geometry Nodes an (fertiges Mesh) und setzt den
    Ursprung an den Stammfuß
  - Sammlungen: fichte_real_a/b/c, kiefer_real_a/b/c → realwald.blend (Texturen eingepackt)
  Aufruf (im Ordner): Blender -b --factory-startup --python realwald.py
"""
import os

import bpy
from mathutils import Vector

HIER = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(HIER, '..', 'polyhaven')
QUELLEN = [('fir_tree_01', 'fichte_real'), ('pine_tree_01', 'kiefer_real')]
STUFE = os.environ.get('REALWALD_LOD', 'LOD2')


def leeren():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def main():
    leeren()
    for kennung, ziel in QUELLEN:
        pfad = os.path.join(PH, kennung, '1k', f'{kennung}_1k.blend')
        with bpy.data.libraries.load(pfad, link=False) as (src, dst):
            dst.objects = [n for n in src.objects]
        szene = bpy.context.scene
        tmp = bpy.data.collections.new('_tmp_' + kennung)
        szene.collection.children.link(tmp)
        for o in dst.objects:
            if o is not None:
                tmp.objects.link(o)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        for buchstabe in 'abc':
            quelle = bpy.data.objects.get(f'{kennung}_{buchstabe}_{STUFE}')
            if not quelle:
                print('  fehlt', kennung, buchstabe)
                continue
            ev = quelle.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
            pk = [Vector(v.co) for v in me.vertices]
            lo = Vector((min(p.x for p in pk), min(p.y for p in pk), min(p.z for p in pk)))
            hi = Vector((max(p.x for p in pk), max(p.y for p in pk), max(p.z for p in pk)))
            mitte = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + 0.1))
            me.transform(__import__('mathutils').Matrix.Translation(-mitte))
            name = f'{ziel}_{buchstabe}'
            me.name = name
            c = bpy.data.collections.new(name)
            szene.collection.children.link(c)
            o = bpy.data.objects.new(name, me)
            c.objects.link(o)
            print(f'  {name}: {len(me.polygons)} Flächen, Höhe {hi.z - lo.z:.1f} m, Breite {hi.x - lo.x:.1f} m')
        for o in list(tmp.objects):
            bpy.data.objects.remove(o)
        bpy.data.collections.remove(tmp)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HIER, 'realwald.blend'), compress=True)
    print('Gespeichert realwald.blend')


main()
