# =====================================================================
# SCHÄFER Produktwelt – Prüfskript für stadt.blend (SPEC.md + Auftrag #37)
# ---------------------------------------------------------------------
# Inhalt
#   1. Vollständigkeitsprüfung aller 36 geforderten Sammlungen (exakte Namen)
#   2. Prüfung von Boden/Ursprung (min Z ≈ 0), Maßen, Dreiecken (Unique & Instanzen)
#   3. Sonderprüfungen: abnehmbare Dächer (dach_* + abnehmbar=True), buero_rack_*, rad_*, rotor
#   4. Hygiene: keine Lampen/Kameras außerhalb _hilfe, alle Bilder gepackt, keine Umlaute in Namen
# =====================================================================
import os
import sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BLEND_PFAD = os.path.join(HERE, 'stadt.blend')

ERWARTETE_SAMMLUNGEN = [
    'baum_fichte_1', 'baum_fichte_2', 'baum_fichte_3',
    'baum_buche_1', 'baum_buche_2', 'baum_buche_3',
    'baum_strasse_1', 'baum_strasse_2',
    'busch_1', 'busch_2', 'busch_3', 'hecke',
    'klinik',
    'buero_1', 'buero_2', 'buero_3',
    'wohnhaus_1', 'wohnhaus_2', 'wohnhaus_3', 'wohnhaus_4', 'schule',
    'logistik',
    'pkw_1', 'pkw_2', 'pkw_3', 'pkw_4', 'gabelstapler',
    'mensch_1', 'mensch_2', 'mensch_3', 'mensch_4', 'mensch_5', 'mensch_6',
    'strasse_teile',
    'windrad',
    'bruecke',
]

# Maß-Sollbereiche: (min_x, max_x, min_y, max_y, min_z, max_z) der Abmessungen (Breite, Tiefe, Höhe)
MASS_SOLL = {
    'baum_fichte_1': (3.0, 9.0, 3.0, 9.0, 17.5, 22.0),
    'baum_fichte_2': (4.0, 10.5, 4.0, 10.5, 21.5, 26.0),
    'baum_fichte_3': (4.5, 11.5, 4.5, 11.5, 25.5, 29.0),
    'baum_buche_1':  (6.0, 14.0, 6.0, 14.0, 11.5, 15.5),
    'baum_buche_2':  (7.5, 16.5, 7.5, 16.5, 15.0, 18.8),
    'baum_buche_3':  (8.5, 19.0, 8.5, 19.0, 17.8, 22.0),
    'baum_strasse_1': (3.0, 7.5, 3.0, 7.5, 5.8, 8.2),
    'baum_strasse_2': (3.5, 8.5, 3.5, 8.5, 6.5, 9.2),
    'busch_1': (1.0, 2.8, 1.0, 2.8, 1.0, 2.0),
    'busch_2': (1.5, 3.6, 1.5, 3.6, 1.4, 2.6),
    'busch_3': (2.0, 4.5, 2.0, 4.5, 1.8, 3.2),
    'hecke':   (1.8, 2.5, 0.5, 1.4, 1.1, 1.8),
    'klinik':  (56.0, 64.0, 28.0, 35.0, 20.0, 25.0),
    'buero_1': (26.0, 31.0, 17.0, 23.0, 16.0, 19.0),
    'buero_2': (24.0, 29.0, 17.0, 23.0, 22.0, 26.0),
    'buero_3': (22.0, 27.0, 19.0, 26.0, 30.0, 34.0),
    'wohnhaus_1': (10.0, 14.0, 8.0, 13.0, 8.5, 12.0),
    'wohnhaus_2': (11.0, 15.0, 8.5, 13.0, 9.5, 13.0),
    'wohnhaus_3': (17.0, 21.0, 11.0, 16.0, 12.0, 16.0),
    'wohnhaus_4': (15.0, 19.0, 11.5, 16.5, 10.0, 14.0),
    'schule':  (44.0, 52.0, 24.0, 32.0, 8.5, 12.0),
    'logistik': (62.0, 74.0, 62.0, 76.0, 39.5, 42.0),
    'pkw_1': (1.7, 2.3, 4.4, 5.1, 1.30, 1.60),
    'pkw_2': (1.7, 2.3, 4.5, 5.2, 1.35, 1.65),
    'pkw_3': (1.8, 2.4, 4.3, 5.1, 1.55, 1.85),
    'pkw_4': (1.6, 2.2, 3.7, 4.4, 1.32, 1.62),
    'gabelstapler': (1.0, 1.6, 2.9, 3.9, 2.0, 2.6),
    'mensch_1': (0.35, 0.85, 0.20, 0.80, 1.65, 1.90),
    'mensch_2': (0.35, 0.85, 0.30, 0.90, 1.65, 1.90),
    'mensch_3': (0.30, 0.80, 0.20, 0.70, 1.60, 1.85),
    'mensch_4': (0.35, 0.85, 0.30, 0.90, 1.65, 1.90),
    'mensch_5': (0.35, 0.85, 0.20, 0.75, 1.65, 1.90),
    'mensch_6': (0.30, 0.80, 0.30, 0.90, 1.60, 1.85),
    'strasse_teile': (20.0, 36.0, 1.5, 4.5, 6.5, 8.5),
    'windrad': (95.0, 125.0, 10.0, 22.0, 172.0, 185.0),
    'bruecke': (10.5, 13.5, 39.5, 41.5, 5.0, 6.5),
}

DREIECK_LIMIT = {}
for n in ('baum_fichte_1', 'baum_fichte_2', 'baum_fichte_3',
          'baum_buche_1', 'baum_buche_2', 'baum_buche_3',
          'baum_strasse_1', 'baum_strasse_2', 'busch_1', 'busch_2', 'busch_3', 'hecke'):
    DREIECK_LIMIT[n] = 8000
for n in ('pkw_1', 'pkw_2', 'pkw_3', 'pkw_4'):
    DREIECK_LIMIT[n] = 15000
for n in ('mensch_1', 'mensch_2', 'mensch_3', 'mensch_4', 'mensch_5', 'mensch_6'):
    DREIECK_LIMIT[n] = 6000

UMLAUTE = set('äöüÄÖÜß')


def _eval_dreiecke_und_bbox(col):
    """Berechnet reale evaluierte Dreiecke (Unique & Gesamt) sowie Welt-BBox einer Sammlung."""
    deps = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e18, 1e18, 1e18))
    hi = Vector((-1e18, -1e18, -1e18))
    unique_tris = 0
    total_tris = 0
    gesehen_daten = set()

    for obj in col.all_objects:
        if obj.type != 'MESH':
            continue
        eval_obj = obj.evaluated_get(deps)
        me = eval_obj.to_mesh()
        me.calc_loop_triangles()
        n_tris = len(me.loop_triangles)
        total_tris += n_tris
        if obj.data not in gesehen_daten:
            gesehen_daten.add(obj.data)
            unique_tris += n_tris
        mw = obj.matrix_world
        for v in me.vertices:
            p = mw @ v.co
            lo.x = min(lo.x, p.x)
            lo.y = min(lo.y, p.y)
            lo.z = min(lo.z, p.z)
            hi.x = max(hi.x, p.x)
            hi.y = max(hi.y, p.y)
            hi.z = max(hi.z, p.z)
        eval_obj.to_mesh_clear()
    return unique_tris, total_tris, lo, hi


def pruefe_szene():
    """Führt alle Prüfungen auf der aktuell geladenen Blender-Szene durch."""
    fehler = []
    warnungen = []

    # 1. Sammlungen prüfen
    vorhandene = {c.name for c in bpy.context.scene.collection.children}
    for name in ERWARTETE_SAMMLUNGEN:
        if name not in vorhandene:
            fehler.append(f'Sammlung fehlt: {name}')
    erlaubt = set(ERWARTETE_SAMMLUNGEN) | {'_hilfe'}
    unbekannt = sorted(vorhandene - erlaubt)
    if unbekannt:
        fehler.append(f'Unerwartete Sammlungen: {unbekannt}')

    # Keine losen Objekte direkt in der Szenenwurzel
    lose = [o.name for o in bpy.context.scene.collection.objects]
    if lose:
        fehler.append(f'Lose Objekte außerhalb von Sammlungen: {lose}')

    # 2. Keine Lampen/Kameras außerhalb _hilfe
    hilfe = bpy.data.collections.get('_hilfe')
    hilfe_objs = set(hilfe.all_objects) if hilfe else set()
    for obj in bpy.data.objects:
        if obj.type in ('LIGHT', 'CAMERA') and obj not in hilfe_objs:
            fehler.append(f'Lampe/Kamera außerhalb _hilfe: {obj.name} ({obj.type})')
        if any(ch in UMLAUTE for ch in obj.name):
            fehler.append(f'Umlaut in Objektname: {obj.name}')

    # 3. Bilder alle gepackt
    for img in bpy.data.images:
        if img.name in ('Render Result', 'Viewer Node'):
            continue
        if img.packed_file is None:
            fehler.append(f'Ungepacktes Bild: {img.name}')

    # 4. Je Sammlung: Maße, Boden Z≈0, Dreiecke
    print('\n' + '=' * 104)
    print(f'{"Sammlung":<18} {"B (X) m":>8} {"T (Y) m":>8} {"H (Z) m":>8} {"min_Z":>7} {"UniqTri":>9} {"TotTri":>9} {"Status"}')
    print('-' * 104)
    statistiken = {}
    for name in ERWARTETE_SAMMLUNGEN:
        col = bpy.data.collections.get(name)
        if col is None:
            continue
        utris, ttris, lo, hi = _eval_dreiecke_und_bbox(col)
        sx, sy, sz = hi.x - lo.x, hi.y - lo.y, hi.z - lo.z
        statistiken[name] = (sx, sy, sz, lo, hi, utris, ttris)
        ok = True
        if abs(lo.z) > 0.06:
            fehler.append(f'{name}: min_Z = {lo.z:.3f} (Soll ≈ 0.0)')
            ok = False
        lim = DREIECK_LIMIT.get(name, 300000)
        # Bei Bäumen/Pkw/Menschen gilt das Limit auch für Gesamt-Dreiecke (mit Instanzen)
        if name in DREIECK_LIMIT:
            if ttris > lim:
                fehler.append(f'{name}: Gesamt-Dreiecke {ttris} > Limit {lim}')
                ok = False
        else:
            if utris > 300000:
                fehler.append(f'{name}: Unique-Dreiecke {utris} > Limit 300000')
                ok = False
        if name in MASS_SOLL:
            mx0, mx1, my0, my1, mz0, mz1 = MASS_SOLL[name]
            if not (mx0 <= sx <= mx1 and my0 <= sy <= my1 and mz0 <= sz <= mz1):
                fehler.append(
                    f'{name}: Maße ({sx:.2f}×{sy:.2f}×{sz:.2f} m) außerhalb Soll '
                    f'([{mx0},{mx1}]×[{my0},{my1}]×[{mz0},{mz1}])'
                )
                ok = False
        print(f'{name:<18} {sx:8.2f} {sy:8.2f} {sz:8.2f} {lo.z:7.3f} {utris:9d} {ttris:9d} {"OK" if ok else "FEHLER"}')
    print('=' * 104)

    # 5. Strukturprüfungen (Dächer, Racks, Räder, Windrad-Rotor, Andocktore, Leitplanke)
    # Klinik: abnehmbares Dach
    klinik_col = bpy.data.collections.get('klinik')
    if klinik_col:
        daecher = [o for o in klinik_col.all_objects if o.name.startswith('dach') and o.get('abnehmbar') is True]
        if not daecher:
            fehler.append('klinik: kein abnehmbares Dach (Präfix dach + obj["abnehmbar"]=True)')
        elif not any(len(d.children_recursive) > 0 for d in daecher):
            fehler.append('klinik: abnehmbares Dach hat keine Kind-Objekte')

    # Büro 1: abnehmbares Dach + buero_rack_*
    b1_col = bpy.data.collections.get('buero_1')
    if b1_col:
        daecher = [o for o in b1_col.all_objects if o.name.startswith('dach') and o.get('abnehmbar') is True]
        if not daecher or not any(len(d.children_recursive) > 0 for d in daecher):
            fehler.append('buero_1: abnehmbares Dach mit Kind-Objekten fehlt')
        racks = [o for o in b1_col.all_objects if o.name.startswith('buero_rack_')]
        if len(racks) < 2:
            fehler.append(f'buero_1: erwartet ≥ 2 Objekte buero_rack_*, gefunden {len(racks)}')

    # Fahrzeuge: 4 Räder rad_* mit Ursprung in der Achse (Z > 0.15)
    for fz in ('pkw_1', 'pkw_2', 'pkw_3', 'pkw_4', 'gabelstapler'):
        fcol = bpy.data.collections.get(fz)
        if fcol:
            raeder = [o for o in fcol.all_objects if o.name.startswith('rad_')]
            if len(raeder) != 4:
                fehler.append(f'{fz}: erwartet 4 rad_* Objekte, gefunden {len(raeder)}')
            for r in raeder:
                if r.location.z < 0.15:
                    fehler.append(f'{fz}/{r.name}: Rad-Ursprung Z={r.location.z:.3f} liegt nicht in der Achse')

    # Windrad: separates Objekt 'rotor' mit Ursprung in der Nabe (Z ≈ 120 m) & Ø ≈ 120 m
    wcol = bpy.data.collections.get('windrad')
    if wcol:
        rot = next((o for o in wcol.all_objects if o.name == 'rotor'), None)
        if rot is None:
            fehler.append('windrad: Objekt "rotor" fehlt')
        else:
            if not (118.0 <= rot.location.z <= 122.0):
                fehler.append(f'windrad/rotor: Nabenhöhe Z={rot.location.z:.2f} m (Soll ~120 m)')
            # Rotor-Radius über lokale Vertices prüfen
            max_r = max((Vector((v.co.x, 0.0, v.co.z)).length for v in rot.data.vertices), default=0.0)
            if not (58.0 <= max_r <= 62.0):
                fehler.append(f'windrad/rotor: Radius={max_r:.2f} m (Soll 60 m -> Ø 120 m)')

    # Logistik: 10 Andocktore
    lcol = bpy.data.collections.get('logistik')
    if lcol:
        tore = [o for o in lcol.all_objects if o.name.startswith('logistik_andocktor_')]
        if len(tore) != 10:
            fehler.append(f'logistik: erwartet 10 Andocktore, gefunden {len(tore)}')

    # Straßen-Teile: Leitplanke 10 m
    scol = bpy.data.collections.get('strasse_teile')
    if scol:
        lp = next((o for o in scol.all_objects if o.name == 'leitplanke_10m'), None)
        if lp is None:
            fehler.append('strasse_teile: leitplanke_10m fehlt')
        else:
            xs = [v.co.x for v in lp.data.vertices]
            laenge = max(xs) - min(xs)
            if not (9.8 <= laenge <= 10.2):
                fehler.append(f'strasse_teile/leitplanke_10m: Länge={laenge:.2f} m (Soll 10,0 m)')

    # Gepackte Bilder auflisten
    bilder = [img.name for img in bpy.data.images if img.name not in ('Render Result', 'Viewer Node')]
    print(f'Gepackte Bilder ({len(bilder)}): {bilder}')
    print(f'Sammlungen geprüft: {len(statistiken)}/{len(ERWARTETE_SAMMLUNGEN)}')
    if warnungen:
        print('WARNUNGEN:')
        for w in warnungen:
            print('  !', w)
    if fehler:
        print('PRÜFUNG FEHLGESCHLAGEN:')
        for e in fehler:
            print('  [FEHLER]', e)
        return False
    print('PRÜFUNG BESTANDEN: Alle 36 Sammlungen, Maße, Dreiecke, Namen und Bilder im Soll!')
    return True


if __name__ == '__main__':
    if not os.path.exists(BLEND_PFAD):
        print(f'FEHLER: {BLEND_PFAD} nicht gefunden!')
        sys.exit(1)
    bpy.ops.wm.open_mainfile(filepath=BLEND_PFAD)
    ok = pruefe_szene()
    sys.exit(0 if ok else 1)
