# =====================================================================
#  SCHÄFER Konfigurator Live – Fotostudio in Blender (Cycles) für Rack-Optionsbilder
#  ---------------------------------------------------------------------
#  Inhalt
#    1. Szene laden (GLB aus dem Rack-Konfigurator), Trefferkörper entfernen, Aufkleber als bedruckte Fläche
#    2. Materialien wie in echt: Pulverbeschichtung (Orangenhaut, leichter Klarlack), verzinkter Stahl,
#       Gummi; Mischmaterialien mit Vertex-Farben dunkel = matt und nicht metallisch (wie der Shader der Bühne)
#    3. Kamera exakt wie im Konfigurator (Position, Ziel, senkrechter Öffnungswinkel, Seitenverhältnis)
#    4. Studio: Schattenfänger-Boden, Leuchten relativ zur Kamera (Haupt-, Aufheller-, Kantenlicht)
#    5. Cycles mit Entrauschen, AgX; Ausgabe Produkt (RGBA) und Schattenfaktor getrennt
#
#  Aufruf (vom Node-Werkzeug fotostudio.mjs):
#    Blender -b --factory-startup -P studio.py -- <ordner mit szene.glb + kamera.json> <ziel.png> <breite> <hoehe> <samples>
# =====================================================================
import bpy, sys, json, math, os, glob
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
ordner, ziel = args[0], args[1]
breite, hoehe, samples = int(args[2]), int(args[3]), int(args[4])
cam = json.load(open(os.path.join(ordner, 'kamera.json')))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ordner, 'szene.glb'))
sc = bpy.context.scene

# 1. Unsichtbare Trefferkörper der Bühne entfernen
for o in [o for o in bpy.data.objects if o.name.startswith('Trefferkörper')]:
    bpy.data.objects.remove(o, do_unlink=True)

# Unbeleuchtete Aufkleber/Beschriftungen (MeshBasicMaterial) als echte bedruckte Oberfläche
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    nt = m.node_tree
    tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None)
    if tex and any(n.type == 'EMISSION' for n in nt.nodes):
        bild = tex.image
        nt.nodes.clear()
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bild
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
        bsdf.inputs['Roughness'].default_value = 0.5; nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])


# 2. Oberflächen
def feinstruktur(m, skala, staerke, rau_var=0.0):
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    if not b:
        return
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = skala; nz.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = staerke; bu.inputs['Distance'].default_value = 0.0004
    nt.links.new(nz.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    if rau_var:
        mr = nt.nodes.new('ShaderNodeMapRange'); r0 = b.inputs['Roughness'].default_value
        mr.inputs['To Min'].default_value = max(0.02, r0 - rau_var); mr.inputs['To Max'].default_value = r0 + rau_var
        nt.links.new(nz.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])


for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    b = m.node_tree.nodes.get('Principled BSDF')
    if m.name.startswith('Pulverbeschichtung'):
        feinstruktur(m, 900, 0.12); b.inputs['Roughness'].default_value = 0.42
        b.inputs['Coat Weight'].default_value = 0.25; b.inputs['Coat Roughness'].default_value = 0.35
    elif 'verzinkt' in m.name:
        feinstruktur(m, 60, 0.03, 0.08)
    elif m.name in ('Dichtung', 'Schlauch EPDM') or 'Gummi' in m.name:
        feinstruktur(m, 1500, 0.06); b.inputs['Roughness'].default_value = 0.8

# Mischmaterialien mit Vertex-Farben: dunkle Teile (Kunststoff, Lüfter) matt und nicht metallisch
for m in bpy.data.materials:
    if not (m.use_nodes and m.name.startswith('Vertex-Farben')):
        continue
    nt = m.node_tree; b = nt.nodes.get('Principled BSDF'); vc = next((n for n in nt.nodes if n.type == 'VERTEX_COLOR'), None)
    if not (b and vc):
        continue
    hell = nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(vc.outputs['Color'], hell.inputs['Color'])
    occ = nt.nodes.new('ShaderNodeMapRange'); occ.interpolation_type = 'SMOOTHSTEP'
    occ.inputs['From Min'].default_value = 0.012; occ.inputs['From Max'].default_value = 0.13; nt.links.new(hell.outputs['Val'], occ.inputs['Value'])
    met = nt.nodes.new('ShaderNodeMath'); met.operation = 'MULTIPLY'; met.inputs[1].default_value = b.inputs['Metallic'].default_value
    nt.links.new(occ.outputs['Result'], met.inputs[0]); nt.links.new(met.outputs['Value'], b.inputs['Metallic'])
    rau = nt.nodes.new('ShaderNodeMapRange'); rau.inputs['To Min'].default_value = 0.9; rau.inputs['To Max'].default_value = b.inputs['Roughness'].default_value
    nt.links.new(occ.outputs['Result'], rau.inputs['Value']); nt.links.new(rau.outputs['Result'], b.inputs['Roughness'])


# 3. Kamera: three.js (Y oben) → Blender (Z oben)
def B(v):
    return Vector((v[0], -v[2], v[1]))


cd = bpy.data.cameras.new('Kamera'); co = bpy.data.objects.new('Kamera', cd); sc.collection.objects.link(co)
cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(cam['fov']); cd.clip_start = 0.005; cd.clip_end = 100
co.location = B(cam['pos'])
co.rotation_euler = (B(cam['target']) - co.location).to_track_quat('-Z', 'Y').to_euler()
sc.camera = co
sc.render.resolution_x, sc.render.resolution_y = breite, hoehe

# 4. Studio: Schattenfänger statt sichtbarem Boden (Hintergrund setzt fotostudio.mjs einheitlich ein)
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
boden = bpy.context.object; boden.name = 'Studioboden'; boden.is_shadow_catcher = True
bm = bpy.data.materials.new('Studio'); bm.use_nodes = True
p = bm.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (0.82, 0.83, 0.84, 1); p.inputs['Roughness'].default_value = 0.9
boden.data.materials.append(bm)
sc.render.film_transparent = True
w = bpy.data.worlds.new('Welt'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.86, 0.87, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5

ziel_p = B(cam['target'])
vorn = co.location - ziel_p; vorn.z = 0; vorn.normalize()
links = vorn.cross(Vector((0, 0, 1))).normalized(); oben = Vector((0, 0, 1))


def leuchte(name, f, l, h, staerke, groesse, farbe=(1, 1, 1), d=4.5):
    pos = ziel_p + (vorn * f + links * l) * d + oben * h
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = staerke; ld.size = groesse; ld.color = farbe; ld.shape = 'DISK'
    lo = bpy.data.objects.new(name, ld); sc.collection.objects.link(lo); lo.location = pos
    lo.rotation_euler = (ziel_p - pos).to_track_quat('-Z', 'Y').to_euler()


leuchte('Hauptlicht', 0.8, 0.65, 4.2, 520, 3.0)            # oben, vorn links aus Sicht der Kamera
leuchte('Aufheller', 0.7, -0.9, 1.6, 170, 4.0, (0.97, 0.98, 1))
leuchte('Kante', -0.9, -0.3, 3.5, 260, 2.5)                 # hinten, zeichnet Kanten

# 5. Rendern
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('GPU nicht verfügbar, rechne auf der CPU:', e)
sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 16
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -0.4

vl = sc.view_layers[0]; vl.cycles.use_pass_shadow_catcher = True
sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
rl = nt.nodes.new('CompositorNodeRLayers')
comp = nt.nodes.new('CompositorNodeComposite'); nt.links.new(rl.outputs['Image'], comp.inputs['Image'])
fo = nt.nodes.new('CompositorNodeOutputFile'); fo.base_path = os.path.dirname(ziel)
fo.format.file_format = 'PNG'; fo.format.color_mode = 'BW'; fo.format.color_depth = '16'
fo.file_slots[0].path = os.path.basename(ziel).replace('.png', '-schatten-'); fo.file_slots[0].use_node_format = True
try:
    fo.save_as_render = False
except Exception:
    pass
nt.links.new(rl.outputs['Shadow Catcher'], fo.inputs[0])
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = ziel
bpy.ops.render.render(write_still=True)
for f in glob.glob(os.path.join(os.path.dirname(ziel), os.path.basename(ziel).replace('.png', '-schatten-') + '*.png')):
    os.replace(f, ziel.replace('.png', '-schatten.png'))
print('GESCHRIEBEN', ziel)
