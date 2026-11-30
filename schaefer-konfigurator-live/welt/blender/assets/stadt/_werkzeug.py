# =====================================================================
# SCHÄFER Produktwelt – Gemeinsame Werkzeuge, Materialien & Texturen
# ---------------------------------------------------------------------
# Inhalt
#   1. Farbhilfen (sRGB → Linear) und deterministische Hilfsfunktionen
#   2. Prozedurale gepackte Laub- und Nadel-Texturen (NumPy → bpy.data.images)
#   3. Materialbibliothek (Architektur, Siegerland-Schiefer, Lack, Glas, Vegetation)
#   4. Geometrie- und Instanz-Helfer (BMesh, Bevel, verknüpfte Duplikate, Zentrierung)
# =====================================================================
import math
import random
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix, Euler


# ---------- 1. Farbhilfen ----------
def _srgb_kanal(c):
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def srgb(r, g, b, a=1.0):
    """Wandelt sRGB (0..1) in lineares RGBA für Blender-Shader um."""
    return (_srgb_kanal(r), _srgb_kanal(g), _srgb_kanal(b), a)


def hex_farbe(code, a=1.0):
    """Wandelt '#RRGGBB' (sRGB) in lineares RGBA um."""
    code = code.lstrip('#')
    r = int(code[0:2], 16) / 255.0
    g = int(code[2:4], 16) / 255.0
    b = int(code[4:6], 16) / 255.0
    return srgb(r, g, b, a)


def _zeichne_linie_np(rgb, alpha, x0, y0, x1, y1, breite, farbe):
    """Zeichnet ein weiches Anti-Aliased-Liniensegment in NumPy-Bildpuffer."""
    h, w = alpha.shape
    min_x = max(0, int(min(x0, x1) - breite - 2))
    max_x = min(w - 1, int(max(x0, x1) + breite + 2))
    min_y = max(0, int(min(y0, y1) - breite - 2))
    max_y = min(h - 1, int(max(y0, y1) + breite + 2))
    if min_x > max_x or min_y > max_y:
        return
    yy, xx = np.mgrid[min_y:max_y + 1, min_x:max_x + 1]
    dx = x1 - x0
    dy = y1 - y0
    l2 = dx * dx + dy * dy + 1e-8
    t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0.0, 1.0)
    px = x0 + t * dx
    py = y0 + t * dy
    dist = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
    cov = np.clip(1.0 - (dist - breite * 0.5) / max(1.0, breite * 0.45), 0.0, 1.0)
    mask = cov > 0.001
    if not np.any(mask):
        return
    sub_rgb = rgb[min_y:max_y + 1, min_x:max_x + 1]
    sub_a = alpha[min_y:max_y + 1, min_x:max_x + 1]
    c = cov[mask][..., None]
    sub_rgb[mask] = sub_rgb[mask] * (1.0 - c) + np.array(farbe, dtype=np.float32) * c
    sub_a[mask] = np.clip(sub_a[mask] + cov[mask] * (1.0 - sub_a[mask]), 0.0, 1.0)


def _zeichne_blatt_np(rgb, alpha, cx, cy, laenge, breite, winkel, farbe_basis, farbe_spitze):
    """Zeichnet ein spitz-ovales Laubblatt mit Mittelrippe und weichem Rand."""
    h, w = alpha.shape
    rad = max(laenge, breite) * 1.15 + 2
    min_x = max(0, int(cx - rad))
    max_x = min(w - 1, int(cx + rad))
    min_y = max(0, int(cy - rad))
    max_y = min(h - 1, int(cy + rad))
    if min_x > max_x or min_y > max_y:
        return
    yy, xx = np.mgrid[min_y:max_y + 1, min_x:max_x + 1]
    ca, sa = math.cos(-winkel), math.sin(-winkel)
    dx = xx - cx
    dy = yy - cy
    u = dx * ca - dy * sa   # entlang Blattlänge (-laenge/2 .. +laenge/2)
    v = dx * sa + dy * ca   # quer zum Blatt
    un = u / max(1.0, laenge * 0.5)
    # Spitz-ovale Buchenblatt-Kontur: bauchig in der Mitte, spitz an beiden Enden
    erlaubt = np.where(np.abs(un) < 1.0,
                       np.power(np.clip(1.0 - un * un, 0.0, 1.0), 0.78) * (breite * 0.5) * (1.0 - 0.14 * un),
                       0.0)
    # Feine Blattrand-Zähnung
    zahn = 1.0 + 0.055 * np.sin(un * 18.0)
    erlaubt = erlaubt * zahn
    dist = np.abs(v) - erlaubt
    in_u = np.abs(un) < 1.0
    cov = np.where(in_u, np.clip(0.5 - dist * 0.85, 0.0, 1.0), 0.0)
    mask = cov > 0.01
    if not np.any(mask):
        return
    # Blattfärbung mit sanftem Verlauf von Basis zu Spitze + dunkler Mittelrippe
    t_len = np.clip((un + 1.0) * 0.5, 0.0, 1.0)
    rippe = np.exp(-((v / max(1.0, breite * 0.06)) ** 2)) * 0.12
    seite = np.clip(np.abs(v) / np.maximum(erlaubt, 1.0), 0.0, 1.0)
    col = (np.array(farbe_basis, dtype=np.float32) * (1.0 - t_len[..., None])
           + np.array(farbe_spitze, dtype=np.float32) * t_len[..., None])
    col = np.clip(col * (1.0 - rippe[..., None] + 0.08 * seite[..., None]), 0.0, 1.0)

    sub_rgb = rgb[min_y:max_y + 1, min_x:max_x + 1]
    sub_a = alpha[min_y:max_y + 1, min_x:max_x + 1]
    c = cov[mask][..., None]
    sub_rgb[mask] = sub_rgb[mask] * (1.0 - c) + col[mask] * c
    sub_a[mask] = np.clip(sub_a[mask] + cov[mask] * (1.0 - sub_a[mask]), 0.0, 1.0)


def _packe_bild_np(name, rgb, alpha):
    """Erstellt ein Blender-RGBA-Bild aus NumPy-Arrays und packt es in die .blend."""
    h, w = alpha.shape
    # Wichtig gegen helle Alpha-Säume: Hintergrund-RGB bereits mit Blattfarbe vorbelegen
    rgba = np.empty((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(rgb, 0.0, 1.0)
    rgba[..., 3] = np.clip(alpha, 0.0, 1.0)
    img = bpy.data.images.new(name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = 'sRGB'
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img


# ---------- 2. Gepackte prozedurale Nadel- & Laub-Texturen ----------
def erzeuge_fichten_textur(name='tex_fichte_nadel', groesse=512, seed=401):
    """Generiert eine dichte Siegerländer Fichtenzweig-Textur mit Nadeln und Alpha."""
    if name in bpy.data.images:
        return bpy.data.images[name]
    rng = random.Random(seed)
    bg = np.array([0.055, 0.115, 0.052], dtype=np.float32)
    rgb = np.broadcast_to(bg, (groesse, groesse, 3)).copy()
    alpha = np.zeros((groesse, groesse), dtype=np.float32)

    s = groesse / 512.0
    # Haupttrieb von unten Mitte (256, 14) nach oben (256, 488)
    zweig_farbe = (0.14, 0.10, 0.065)
    _zeichne_linie_np(rgb, alpha, 256 * s, 10 * s, 256 * s, 470 * s, 9.0 * s, zweig_farbe)

    # Seitenäste in gefiederter Fichten-Struktur (unten breiter, oben schmaler)
    aeste = []
    for i in range(11):
        frac = 0.08 + 0.82 * (i / 10.0)
        by = (20 + frac * 435) * s
        span = (210 * (1.0 - 0.72 * frac) + 36) * s
        for seite in (-1, 1):
            ang = math.radians(32 + 16 * frac + rng.uniform(-6, 6))
            ex = 256 * s + seite * math.sin(ang) * span * 1.45
            ey = by + math.cos(ang) * span * 0.82
            ex = max(18 * s, min((512 - 18) * s, ex))
            ey = max(18 * s, min((512 - 16) * s, ey))
            _zeichne_linie_np(rgb, alpha, 256 * s, by, ex, ey, (5.2 - 2.4 * frac) * s, zweig_farbe)
            aeste.append((256 * s, by, ex, ey, frac))
            # Sekundäre kleine Triebe an längeren Seitenästen
            if frac < 0.72:
                for sub_t in (0.35, 0.65):
                    sx = 256 * s + (ex - 256 * s) * sub_t
                    sy = by + (ey - by) * sub_t
                    for sub_s in (-1, 1):
                        base_a = math.atan2(ey - by, ex - 256 * s) + sub_s * math.radians(34 + rng.uniform(-6, 6))
                        sl = span * (0.42 - 0.15 * sub_t)
                        tx = max(14 * s, min((512 - 14) * s, sx + math.cos(base_a) * sl))
                        ty = max(14 * s, min((512 - 14) * s, sy + math.sin(base_a) * sl))
                        _zeichne_linie_np(rgb, alpha, sx, sy, tx, ty, 3.0 * s, zweig_farbe)
                        aeste.append((sx, sy, tx, ty, frac + 0.12))

    # Hunderte feine Nadeln entlang Haupttrieb + allen Seitenästen
    # Dichter Nadelbesatz für volle, realistische Siegerländer Fichtenkronen
    alle_triebe = [(256 * s, 20 * s, 256 * s, 492 * s, 0.5)] + aeste
    for lage in (0, 1):
        for (x0, y0, x1, y1, frac) in alle_triebe:
            dist = math.hypot(x1 - x0, y1 - y0)
            schritte = max(8, int(dist / (5.5 * s)))
            base_a = math.atan2(y1 - y0, x1 - x0)
            for k in range(schritte):
                t = (k + rng.uniform(0.08, 0.92)) / schritte
                px = x0 + (x1 - x0) * t
                py = y0 + (y1 - y0) * t
                for seite in (-1, 1):
                    na = base_a + seite * math.radians(rng.uniform(24, 68))
                    nl = rng.uniform(18.0, 32.0) * s * (1.0 - 0.22 * t)
                    nx = px + math.cos(na) * nl
                    ny = py + math.sin(na) * nl
                    if lage == 0:
                        col = (0.042 + rng.uniform(0, 0.025),
                               0.105 + rng.uniform(0, 0.040),
                               0.045 + rng.uniform(0, 0.022))
                        br = rng.uniform(4.2, 5.8) * s
                    else:
                        hell = 0.022 * t + 0.022 * frac
                        col = (0.068 + hell + rng.uniform(0, 0.030),
                               0.168 + hell * 1.3 + rng.uniform(0, 0.048),
                               0.065 + hell * 0.5 + rng.uniform(0, 0.025))
                        br = rng.uniform(3.2, 4.6) * s
                    _zeichne_linie_np(rgb, alpha, px, py, nx, ny, br, col)

    # Kante der Nadelspitzen leicht schärfen für knackiges Cycles-Alpha
    alpha = np.clip((alpha - 0.12) / 0.55, 0.0, 1.0)
    return _packe_bild_np(name, rgb, alpha)


def erzeuge_laub_textur(name='tex_buche_blatt', groesse=512, seed=501,
                        blatt_anzahl=78, blatt_groesse=(44, 72),
                        farb_basis=(0.11, 0.24, 0.07), farb_spitze=(0.24, 0.42, 0.11)):
    """Generiert eine organische Laubblatt-Büschel-Textur (Buche/Straßenbaum/Busch)."""
    if name in bpy.data.images:
        return bpy.data.images[name]
    rng = random.Random(seed)
    bg = np.array([(farb_basis[0] + farb_spitze[0]) * 0.42,
                   (farb_basis[1] + farb_spitze[1]) * 0.42,
                   (farb_basis[2] + farb_spitze[2]) * 0.42], dtype=np.float32)
    rgb = np.broadcast_to(bg, (groesse, groesse, 3)).copy()
    alpha = np.zeros((groesse, groesse), dtype=np.float32)

    s = groesse / 512.0
    zweig = (0.16, 0.125, 0.085)
    # Feines Astgerüst im Inneren des Büschels
    cx, cy = 256 * s, 256 * s
    _zeichne_linie_np(rgb, alpha, 256 * s, 45 * s, 256 * s, 415 * s, 5.5 * s, zweig)
    for ang_deg in (-52, -26, 26, 52, -135, 135):
        a = math.radians(ang_deg + 90 + rng.uniform(-8, 8))
        r0 = rng.uniform(35, 90) * s
        r1 = rng.uniform(145, 205) * s
        _zeichne_linie_np(rgb, alpha,
                          cx + math.cos(a) * r0 * 0.25, cy - 30 * s + math.sin(a) * r0 * 0.25,
                          cx + math.cos(a) * r1, cy + math.sin(a) * r1 * 0.85,
                          3.2 * s, zweig)

    # Blätter in 3 Tiefenlagen (dunkel innen -> mittel -> sonnenbeschienen außen)
    for i in range(blatt_anzahl):
        lage = i / max(1, blatt_anzahl - 1)
        # Organische Wolkenverteilung im Kreis (mit sanften Lücken am Rand)
        rad = math.sqrt(rng.uniform(0.02, 0.92)) * 206 * s
        theta = rng.uniform(0, math.tau)
        bx = cx + math.cos(theta) * rad * rng.uniform(0.88, 1.08)
        by = cy + math.sin(theta) * rad * rng.uniform(0.86, 1.06)
        bl = rng.uniform(blatt_groesse[0], blatt_groesse[1]) * s
        bb = bl * rng.uniform(0.46, 0.62)
        # Blätter zeigen tendenziell strahlenförmig nach außen mit natürlicher Streuung
        w = theta + rng.uniform(-0.85, 0.85)
        hell = 0.68 + 0.52 * lage + rng.uniform(-0.08, 0.08)
        warm = rng.uniform(-0.025, 0.035)
        fb = (max(0.02, farb_basis[0] * hell + warm),
              max(0.04, farb_basis[1] * hell + warm * 0.5),
              max(0.02, farb_basis[2] * hell - warm * 0.3))
        fs = (min(0.95, farb_spitze[0] * hell + warm * 1.2),
              min(0.95, farb_spitze[1] * hell + warm * 0.6),
              min(0.95, farb_spitze[2] * hell))
        _zeichne_blatt_np(rgb, alpha, bx, by, bl, bb, w, fb, fs)

    alpha = np.clip((alpha - 0.16) / 0.58, 0.0, 1.0)
    return _packe_bild_np(name, rgb, alpha)


# ---------- 3. Materialbibliothek ----------
class MaterialBibliothek:
    """Erzeugt und verwaltet alle physikalisch plausiblen Cycles-Materialien."""

    def __init__(self):
        self.m = {}
        self._baue_alle()

    def __getitem__(self, key):
        return self.m[key]

    def _neu(self, name):
        if name in bpy.data.materials:
            mat = bpy.data.materials[name]
            mat.node_tree.nodes.clear()
        else:
            mat = bpy.data.materials.new(name)
            mat.use_nodes = True
            mat.node_tree.nodes.clear()
        self.m[name] = mat
        return mat, mat.node_tree.nodes, mat.node_tree.links

    def _standard(self, name, farbe, metallic=0.0, roughness=0.5,
                  coat=0.0, coat_rough=0.08, transmission=0.0, ior=1.45,
                  emission=None, emission_staerke=0.0,
                  noise_scale=0.0, noise_bump=0.0, noise_rough=0.0, noise_color=0.0):
        mat, nodes, links = self._neu(name)
        out = nodes.new('ShaderNodeOutputMaterial')
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        out.location = (400, 0)
        bsdf.location = (100, 0)
        links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

        bsdf.inputs['Base Color'].default_value = farbe
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['IOR'].default_value = ior
        if coat > 0.0:
            bsdf.inputs['Coat Weight'].default_value = coat
            bsdf.inputs['Coat Roughness'].default_value = coat_rough
        if transmission > 0.0:
            bsdf.inputs['Transmission Weight'].default_value = transmission
        if emission is not None and emission_staerke > 0.0:
            bsdf.inputs['Emission Color'].default_value = emission
            bsdf.inputs['Emission Strength'].default_value = emission_staerke

        if noise_scale > 0.0 and (noise_bump > 0.0 or noise_rough > 0.0 or noise_color > 0.0):
            tc = nodes.new('ShaderNodeTexCoord')
            ns = nodes.new('ShaderNodeTexNoise')
            ns.inputs['Scale'].default_value = noise_scale
            ns.inputs['Detail'].default_value = 6.0
            ns.inputs['Roughness'].default_value = 0.58
            links.new(tc.outputs['Object'], ns.inputs['Vector'])

            if noise_bump > 0.0:
                bp = nodes.new('ShaderNodeBump')
                bp.inputs['Strength'].default_value = noise_bump
                bp.inputs['Distance'].default_value = 0.02
                links.new(ns.outputs['Fac'], bp.inputs['Height'])
                links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])

            if noise_rough > 0.0:
                mr = nodes.new('ShaderNodeMapRange')
                mr.inputs['From Min'].default_value = 0.25
                mr.inputs['From Max'].default_value = 0.75
                mr.inputs['To Min'].default_value = max(0.04, roughness - noise_rough)
                mr.inputs['To Max'].default_value = min(0.98, roughness + noise_rough)
                links.new(ns.outputs['Fac'], mr.inputs['Value'])
                links.new(mr.outputs['Result'], bsdf.inputs['Roughness'])

            if noise_color > 0.0:
                mix = nodes.new('ShaderNodeMix')
                mix.data_type = 'RGBA'
                mix.inputs['Factor'].default_value = noise_color
                c_dark = (farbe[0] * 0.80, farbe[1] * 0.80, farbe[2] * 0.80, 1.0)
                c_light = (min(1.0, farbe[0] * 1.12), min(1.0, farbe[1] * 1.12), min(1.0, farbe[2] * 1.12), 1.0)
                mix.inputs[6].default_value = c_dark
                mix.inputs[7].default_value = c_light
                links.new(ns.outputs['Fac'], mix.inputs[0])
                links.new(mix.outputs[2], bsdf.inputs['Base Color'])
        return mat

    def _ziegel_oder_schiefer(self, name, c1, c2, moertel, scale=6.0, brick_w=0.45, row_h=0.22,
                              roughness=0.52, bump=0.22, mortar_size=0.025):
        """Triplanare Ziegel-/Schiefer-Projektion: korrekte horizontale Lagen auf allen Wänden & Dächern."""
        mat, nodes, links = self._neu(name)
        out = nodes.new('ShaderNodeOutputMaterial')
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

        tc = nodes.new('ShaderNodeTexCoord')
        sep_p = nodes.new('ShaderNodeSeparateXYZ')
        links.new(tc.outputs['Object'], sep_p.inputs['Vector'])

        geom = nodes.new('ShaderNodeNewGeometry')
        sep_n = nodes.new('ShaderNodeSeparateXYZ')
        links.new(geom.outputs['Normal'], sep_n.inputs['Vector'])

        abs_nx = nodes.new('ShaderNodeMath')
        abs_nx.operation = 'ABSOLUTE'
        links.new(sep_n.outputs['X'], abs_nx.inputs[0])

        abs_ny = nodes.new('ShaderNodeMath')
        abs_ny.operation = 'ABSOLUTE'
        links.new(sep_n.outputs['Y'], abs_ny.inputs[0])

        abs_nz = nodes.new('ShaderNodeMath')
        abs_nz.operation = 'ABSOLUTE'
        links.new(sep_n.outputs['Z'], abs_nz.inputs[0])

        # Wand-Auswahl: |Nx| > |Ny| -> (Y, Z), sonst (X, Z)
        gt_xy = nodes.new('ShaderNodeMath')
        gt_xy.operation = 'GREATER_THAN'
        links.new(abs_nx.outputs['Value'], gt_xy.inputs[0])
        links.new(abs_ny.outputs['Value'], gt_xy.inputs[1])

        # Dach/Boden-Auswahl: |Nz| > 0.45 -> (X, Y) (bei Schrägdach ~40° ist |Nz| ~0.75!)
        gt_z = nodes.new('ShaderNodeMath')
        gt_z.operation = 'GREATER_THAN'
        links.new(abs_nz.outputs['Value'], gt_z.inputs[0])
        gt_z.inputs[1].default_value = 0.48

        c_xz = nodes.new('ShaderNodeCombineXYZ')
        links.new(sep_p.outputs['X'], c_xz.inputs['X'])
        links.new(sep_p.outputs['Z'], c_xz.inputs['Y'])

        c_yz = nodes.new('ShaderNodeCombineXYZ')
        links.new(sep_p.outputs['Y'], c_yz.inputs['X'])
        links.new(sep_p.outputs['Z'], c_yz.inputs['Y'])

        c_xy = nodes.new('ShaderNodeCombineXYZ')
        links.new(sep_p.outputs['X'], c_xy.inputs['X'])
        links.new(sep_p.outputs['Y'], c_xy.inputs['Y'])

        mix_w = nodes.new('ShaderNodeMix')
        mix_w.data_type = 'VECTOR'
        links.new(gt_xy.outputs['Value'], mix_w.inputs['Factor'])
        links.new(c_xz.outputs['Vector'], mix_w.inputs[4])
        links.new(c_yz.outputs['Vector'], mix_w.inputs[5])

        mix_all = nodes.new('ShaderNodeMix')
        mix_all.data_type = 'VECTOR'
        links.new(gt_z.outputs['Value'], mix_all.inputs['Factor'])
        links.new(mix_w.outputs[1], mix_all.inputs[4])
        links.new(c_xy.outputs['Vector'], mix_all.inputs[5])

        br = nodes.new('ShaderNodeTexBrick')
        br.offset = 0.5
        br.inputs['Color1'].default_value = c1
        br.inputs['Color2'].default_value = c2
        br.inputs['Mortar'].default_value = moertel
        br.inputs['Scale'].default_value = scale
        br.inputs['Mortar Size'].default_value = mortar_size
        br.inputs['Mortar Smooth'].default_value = 0.15
        br.inputs['Brick Width'].default_value = brick_w
        br.inputs['Row Height'].default_value = row_h
        links.new(mix_all.outputs[1], br.inputs['Vector'])

        ns = nodes.new('ShaderNodeTexNoise')
        ns.inputs['Scale'].default_value = scale * 2.5
        ns.inputs['Detail'].default_value = 6.0
        links.new(tc.outputs['Object'], ns.inputs['Vector'])

        # Leichte Variation über Fläche
        hsv = nodes.new('ShaderNodeHueSaturation')
        mr_v = nodes.new('ShaderNodeMapRange')
        mr_v.inputs['From Min'].default_value = 0.25
        mr_v.inputs['From Max'].default_value = 0.75
        mr_v.inputs['To Min'].default_value = 0.88
        mr_v.inputs['To Max'].default_value = 1.12
        links.new(ns.outputs['Fac'], mr_v.inputs['Value'])
        links.new(mr_v.outputs['Result'], hsv.inputs['Value'])
        links.new(br.outputs['Color'], hsv.inputs['Color'])
        links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])

        mr_r = nodes.new('ShaderNodeMapRange')
        mr_r.inputs['To Min'].default_value = max(0.15, roughness - 0.10)
        mr_r.inputs['To Max'].default_value = min(0.95, roughness + 0.12)
        links.new(ns.outputs['Fac'], mr_r.inputs['Value'])
        links.new(mr_r.outputs['Result'], bsdf.inputs['Roughness'])

        bp = nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 0.025
        links.new(br.outputs['Fac'], bp.inputs['Height'])
        links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def _architektur_glas(self, name, farbe, roughness=0.04, transmission=0.86, ior=1.50):
        """Klares Architekturglas: wirft keine dunklen Voll-Schatten in Innenräume (Shadow-Ray-Bypass)."""
        mat, nodes, links = self._neu(name)
        out = nodes.new('ShaderNodeOutputMaterial')
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.inputs['Base Color'].default_value = farbe
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Transmission Weight'].default_value = transmission
        bsdf.inputs['IOR'].default_value = ior
        bsdf.inputs['Alpha'].default_value = 0.35

        transp = nodes.new('ShaderNodeBsdfTransparent')
        transp.inputs['Color'].default_value = (0.94, 0.97, 0.99, 1.0)
        lp = nodes.new('ShaderNodeLightPath')
        mix = nodes.new('ShaderNodeMixShader')
        links.new(lp.outputs['Is Shadow Ray'], mix.inputs['Fac'])
        links.new(bsdf.outputs['BSDF'], mix.inputs[1])
        links.new(transp.outputs['BSDF'], mix.inputs[2])
        links.new(mix.outputs['Shader'], out.inputs['Surface'])
        return mat

    def _laub_shader(self, name, bild, trans_faktor=0.22, roughness=0.72,
                     hue_span=(0.47, 0.54), sat_span=(0.86, 1.16), val_span=(0.76, 1.18)):
        """Alpha-Karten-Laub/Nadel-Shader mit Object Info → Random Farbvariation, samtiger Oberfläche & Translucency."""
        mat, nodes, links = self._neu(name)
        out = nodes.new('ShaderNodeOutputMaterial')
        out.location = (700, 0)

        tc = nodes.new('ShaderNodeTexCoord')
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bild
        tex.extension = 'CLIP'
        links.new(tc.outputs['UV'], tex.inputs['Vector'])

        # Natürliche Farbvariation je Instanz über Object Info -> Random
        oi = nodes.new('ShaderNodeObjectInfo')
        mr_h = nodes.new('ShaderNodeMapRange')
        mr_h.inputs['To Min'].default_value = hue_span[0]
        mr_h.inputs['To Max'].default_value = hue_span[1]
        links.new(oi.outputs['Random'], mr_h.inputs['Value'])

        m_mul = nodes.new('ShaderNodeMath')
        m_mul.operation = 'MULTIPLY'
        m_mul.inputs[1].default_value = 7.31
        links.new(oi.outputs['Random'], m_mul.inputs[0])
        m_fr = nodes.new('ShaderNodeMath')
        m_fr.operation = 'FRACT'
        links.new(m_mul.outputs['Value'], m_fr.inputs[0])

        mr_v = nodes.new('ShaderNodeMapRange')
        mr_v.inputs['To Min'].default_value = val_span[0]
        mr_v.inputs['To Max'].default_value = val_span[1]
        links.new(m_fr.outputs['Value'], mr_v.inputs['Value'])

        mr_s = nodes.new('ShaderNodeMapRange')
        mr_s.inputs['To Min'].default_value = sat_span[0]
        mr_s.inputs['To Max'].default_value = sat_span[1]
        links.new(oi.outputs['Random'], mr_s.inputs['Value'])

        hsv = nodes.new('ShaderNodeHueSaturation')
        links.new(mr_h.outputs['Result'], hsv.inputs['Hue'])
        links.new(mr_s.outputs['Result'], hsv.inputs['Saturation'])
        links.new(mr_v.outputs['Result'], hsv.inputs['Value'])
        links.new(tex.outputs['Color'], hsv.inputs['Color'])

        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Specular IOR Level'].default_value = 0.08   # kein weißer Plastikglanz auf Blättern!
        links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])

        # Mikro-Rauheit über leichtes Noise-Bump für lebendiges Laub
        ns = nodes.new('ShaderNodeTexNoise')
        ns.inputs['Scale'].default_value = 18.0
        ns.inputs['Detail'].default_value = 4.0
        links.new(tc.outputs['UV'], ns.inputs['Vector'])
        bp = nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.14
        bp.inputs['Distance'].default_value = 0.02
        links.new(ns.outputs['Fac'], bp.inputs['Height'])
        links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])

        # Dezente Blatt-Transluzenz für echtes Sommerlicht in den Baumkronen
        transl = nodes.new('ShaderNodeBsdfTranslucent')
        links.new(hsv.outputs['Color'], transl.inputs['Color'])
        mix_l = nodes.new('ShaderNodeMixShader')
        mix_l.inputs['Fac'].default_value = trans_faktor
        links.new(bsdf.outputs['BSDF'], mix_l.inputs[1])
        links.new(transl.outputs['BSDF'], mix_l.inputs[2])

        # Sauberer Alpha-Ausschnitt mit Transparent BSDF
        transp = nodes.new('ShaderNodeBsdfTransparent')
        mix_a = nodes.new('ShaderNodeMixShader')
        links.new(tex.outputs['Alpha'], mix_a.inputs['Fac'])
        links.new(transp.outputs['BSDF'], mix_a.inputs[1])
        links.new(mix_l.outputs['Shader'], mix_a.inputs[2])
        links.new(mix_a.outputs['Shader'], out.inputs['Surface'])
        return mat

    def _boden_raster(self, name, c1, c2, fugen, scale=1.5, roughness=0.45):
        """Fliesen- oder Doppelboden-Material mit feinem Fugenraster."""
        mat, nodes, links = self._neu(name)
        out = nodes.new('ShaderNodeOutputMaterial')
        bsdf = nodes.new('ShaderNodeBsdfPrincipled')
        links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
        tc = nodes.new('ShaderNodeTexCoord')
        br = nodes.new('ShaderNodeTexBrick')
        br.offset = 0.0
        br.inputs['Color1'].default_value = c1
        br.inputs['Color2'].default_value = c2
        br.inputs['Mortar'].default_value = fugen
        br.inputs['Scale'].default_value = scale
        br.inputs['Brick Width'].default_value = 1.0
        br.inputs['Row Height'].default_value = 1.0
        br.inputs['Mortar Size'].default_value = 0.018
        links.new(tc.outputs['Object'], br.inputs['Vector'])
        links.new(br.outputs['Color'], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = roughness
        bp = nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = 0.08
        bp.inputs['Distance'].default_value = 0.005
        links.new(br.outputs['Fac'], bp.inputs['Height'])
        links.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
        return mat

    def _baue_alle(self):
        # Architektur-Fassaden & Putze
        self._standard('putz_weiss', hex_farbe('#F2F1EC'), roughness=0.72, noise_scale=12.0, noise_bump=0.06, noise_rough=0.06)
        self._standard('putz_creme', hex_farbe('#EAE4D8'), roughness=0.75, noise_scale=10.0, noise_bump=0.07, noise_rough=0.06)
        self._standard('putz_hellgrau', hex_farbe('#DCDFE2'), roughness=0.70, noise_scale=10.0, noise_bump=0.06, noise_rough=0.05)
        self._standard('putz_sockel', hex_farbe('#9EA3A8'), roughness=0.78, noise_scale=16.0, noise_bump=0.14, noise_rough=0.08)
        self._standard('naturstein_sockel', hex_farbe('#6E6E6B'), roughness=0.82, noise_scale=8.0, noise_bump=0.22, noise_color=0.25)

        # Siegerländer Schieferdach & Klinker
        self._ziegel_oder_schiefer(
            'schiefer_dach',
            hex_farbe('#343942'), hex_farbe('#434A55'), hex_farbe('#22262C'),
            scale=3.2, brick_w=0.55, row_h=0.32, roughness=0.44, bump=0.22, mortar_size=0.022,
        )
        self._ziegel_oder_schiefer(
            'klinker_rotbraun',
            hex_farbe('#8C4634'), hex_farbe('#74382A'), hex_farbe('#B8AFA4'),
            scale=4.5, brick_w=0.48, row_h=0.18, roughness=0.62, bump=0.24, mortar_size=0.024,
        )
        self._standard('kies_dach', hex_farbe('#9A9892'), roughness=0.90, noise_scale=28.0, noise_bump=0.26, noise_color=0.22)

        # Beton, Asphalt, Markierungen
        self._standard('beton_sicht', hex_farbe('#C6C7C4'), roughness=0.74, noise_scale=4.0, noise_bump=0.10, noise_rough=0.08, noise_color=0.14)
        self._standard('beton_dunkel', hex_farbe('#8D9092'), roughness=0.78, noise_scale=5.0, noise_bump=0.12, noise_rough=0.08, noise_color=0.14)
        self._standard('asphalt', hex_farbe('#3A3D41'), roughness=0.82, noise_scale=22.0, noise_bump=0.14, noise_rough=0.09, noise_color=0.16)
        self._standard('pflaster_hell', hex_farbe('#B9B7B0'), roughness=0.78, noise_scale=14.0, noise_bump=0.12, noise_color=0.12)
        self._standard('fahrbahn_weiss', hex_farbe('#EAEAE5'), roughness=0.68, noise_scale=18.0, noise_bump=0.05)
        self._standard('warn_gelb', hex_farbe('#E3B519'), roughness=0.46, noise_scale=12.0, noise_bump=0.04)

        # Metalle & Fassadenbleche
        self._standard('alu_dunkel', hex_farbe('#2F343B'), metallic=0.85, roughness=0.32)
        self._standard('alu_silber', hex_farbe('#C2C8CE'), metallic=0.92, roughness=0.28)
        self._standard('alu_weiss', hex_farbe('#EDEFF1'), metallic=0.25, roughness=0.36)
        self._standard('sandwich_hell', hex_farbe('#DFE3E7'), metallic=0.35, roughness=0.38, noise_scale=8.0, noise_bump=0.03)
        self._standard('stahl_verzinkt', hex_farbe('#AEB4BA'), metallic=0.90, roughness=0.34, noise_scale=26.0, noise_rough=0.07)
        self._standard('chrom', hex_farbe('#E4E8EC'), metallic=1.0, roughness=0.12)
        self._standard('gummi_schwarz', hex_farbe('#1B1D20'), metallic=0.0, roughness=0.78, noise_scale=30.0, noise_bump=0.06)

        # Holz
        self._standard('fachwerk_holz', hex_farbe('#3B2A1E'), roughness=0.74, noise_scale=14.0, noise_bump=0.14, noise_color=0.18)
        self._standard('holz_hell', hex_farbe('#C89E6C'), roughness=0.52, noise_scale=10.0, noise_bump=0.08, noise_color=0.14)
        self._standard('holz_bank', hex_farbe('#A97543'), roughness=0.54, noise_scale=12.0, noise_bump=0.09, noise_color=0.15)
        self._standard('laden_gruen', hex_farbe('#2D4B3B'), roughness=0.48)

        # Glas & Solar
        self._standard('glas_fassade', hex_farbe('#6B8FA8'), metallic=0.05, roughness=0.06, transmission=0.68, ior=1.52)
        self._standard('glas_dunkel', hex_farbe('#2A3E4F'), metallic=0.10, roughness=0.05, transmission=0.55, ior=1.52)
        self._architektur_glas('glas_klar', hex_farbe('#DCEBF2'), roughness=0.04, transmission=0.88, ior=1.50)
        self._standard('glas_milch', hex_farbe('#E3EBF0'), metallic=0.0, roughness=0.24, transmission=0.52, ior=1.48)
        self._standard('glas_auto', hex_farbe('#17202B'), metallic=0.08, roughness=0.04, transmission=0.35, ior=1.52, coat=0.6, coat_rough=0.03)
        self._boden_raster('solar_panel', hex_farbe('#132238'), hex_farbe('#1A2E4A'), hex_farbe('#8C9AA8'), scale=2.2, roughness=0.14)

        # Marke, Innenräume, Klinik, Büro, IT-Racks
        self._standard('schaefer_blau', hex_farbe('#009FE3'), metallic=0.08, roughness=0.34, coat=0.25, coat_rough=0.12)
        self._standard('klinik_rot', hex_farbe('#C92A2A'), metallic=0.05, roughness=0.36)
        self._standard('spind_korpus', hex_farbe('#D4D8DB'), metallic=0.18, roughness=0.40)   # RAL 7035 lichtgrau
        self._standard('spind_tuer', hex_farbe('#F5F6F7'), metallic=0.12, roughness=0.35)     # reinweiß
        self._standard('rack_schwarz', hex_farbe('#1C1F23'), metallic=0.42, roughness=0.38)   # RAL 9005
        self._standard('rack_tuer', hex_farbe('#14171A'), metallic=0.55, roughness=0.44, noise_scale=85.0, noise_bump=0.12)
        self._standard('buero_tisch', hex_farbe('#F4F4F1'), roughness=0.38)
        self._standard('buero_stuhl', hex_farbe('#272B30'), roughness=0.62)
        self._standard('wand_innen', hex_farbe('#F0EFEA'), roughness=0.76)
        self._standard('wand_schnitt', hex_farbe('#626870'), roughness=0.68)
        self._boden_raster('boden_klinik', hex_farbe('#E6E9EC'), hex_farbe('#DDE2E6'), hex_farbe('#BFC6CC'), scale=1.4, roughness=0.36)
        self._boden_raster('boden_buero', hex_farbe('#C7C9CC'), hex_farbe('#BCBEC2'), hex_farbe('#9FA3A8'), scale=1.6, roughness=0.76)
        self._boden_raster('boden_server', hex_farbe('#555B62'), hex_farbe('#4B5158'), hex_farbe('#2F343A'), scale=1.8, roughness=0.42)

        # Fahrzeuge & Windrad
        self._standard('autolack_blau', hex_farbe('#1B3354'), metallic=0.55, roughness=0.24, coat=1.0, coat_rough=0.05)
        self._standard('autolack_silber', hex_farbe('#B7BEC6'), metallic=0.82, roughness=0.22, coat=1.0, coat_rough=0.04)
        self._standard('autolack_schwarz', hex_farbe('#17191D'), metallic=0.45, roughness=0.22, coat=1.0, coat_rough=0.04)
        self._standard('autolack_weiss', hex_farbe('#EFF1F4'), metallic=0.12, roughness=0.24, coat=1.0, coat_rough=0.05)
        self._standard('stapler_gelb', hex_farbe('#E8AE12'), metallic=0.18, roughness=0.34, coat=0.4, coat_rough=0.12)
        self._standard('windrad_weiss', hex_farbe('#E8ECEE'), metallic=0.12, roughness=0.36)
        self._standard('windrad_rot', hex_farbe('#C72620'), metallic=0.08, roughness=0.38)
        self._standard('bus_schild_gelb', hex_farbe('#F0C31A'), roughness=0.38)
        self._standard('bus_schild_gruen', hex_farbe('#1E6B3A'), roughness=0.42)

        # Kleidung & Haut (Menschen)
        self._standard('haut_1', hex_farbe('#D9AE90'), roughness=0.58)
        self._standard('haut_2', hex_farbe('#C89878'), roughness=0.58)
        self._standard('haar_dunkel', hex_farbe('#2B221B'), roughness=0.65)
        self._standard('haar_braun', hex_farbe('#5C422E'), roughness=0.64)
        self._standard('haar_blond', hex_farbe('#A88B5A'), roughness=0.62)
        self._standard('kleidung_navy', hex_farbe('#24344D'), roughness=0.76)
        self._standard('kleidung_anthrazit', hex_farbe('#383C42'), roughness=0.78)
        self._standard('kleidung_grau', hex_farbe('#7B8088'), roughness=0.76)
        self._standard('kleidung_chino', hex_farbe('#A8987D'), roughness=0.76)
        self._standard('kleidung_weiss', hex_farbe('#EFEFEF'), roughness=0.74)
        self._standard('kleidung_warnweste', hex_farbe('#D9E020'), roughness=0.62)
        self._standard('kleidung_petrol', hex_farbe('#3C5C6E'), roughness=0.76)

        # Emission (sparsam, realitätsnah)
        self._standard('emissiv_weiss', hex_farbe('#FFF8E8'), roughness=0.20,
                       emission=hex_farbe('#FFF5DC'), emission_staerke=4.5)
        self._standard('emissiv_rot', hex_farbe('#C81D1D'), roughness=0.22,
                       emission=hex_farbe('#FF2620'), emission_staerke=4.0)
        self._standard('emissiv_gruen', hex_farbe('#1C9E46'), roughness=0.22,
                       emission=hex_farbe('#22E060'), emission_staerke=3.5)
        self._standard('emissiv_gelb', hex_farbe('#E8A614'), roughness=0.22,
                       emission=hex_farbe('#FFBA20'), emission_staerke=3.5)
        self._standard('emissiv_blau', hex_farbe('#009FE3'), roughness=0.22,
                       emission=hex_farbe('#1CB8FF'), emission_staerke=3.0)
        self._standard('monitor_screen', hex_farbe('#1F2B38'), roughness=0.14,
                       emission=hex_farbe('#5A92BF'), emission_staerke=0.65)

        # Vegetation: Rinden + gepackte Nadel-/Laub-Karten mit Object-Info-Variation
        self._standard('rinde_fichte', hex_farbe('#4F3B2B'), roughness=0.88,
                       noise_scale=9.0, noise_bump=0.32, noise_color=0.24)
        self._standard('rinde_buche', hex_farbe('#6E6B64'), roughness=0.80,
                       noise_scale=7.0, noise_bump=0.20, noise_color=0.18)
        self._standard('hecke_kern', hex_farbe('#1F3B1B'), roughness=0.86,
                       noise_scale=14.0, noise_bump=0.25, noise_color=0.20)

        img_fichte = erzeuge_fichten_textur('tex_fichte_nadel', 512, seed=401)
        img_buche = erzeuge_laub_textur('tex_buche_blatt', 512, seed=501,
                                        blatt_anzahl=84, blatt_groesse=(46, 74),
                                        farb_basis=(0.11, 0.25, 0.065),
                                        farb_spitze=(0.24, 0.44, 0.10))
        img_strasse = erzeuge_laub_textur('tex_strasse_blatt', 512, seed=601,
                                          blatt_anzahl=92, blatt_groesse=(38, 62),
                                          farb_basis=(0.13, 0.28, 0.08),
                                          farb_spitze=(0.27, 0.47, 0.13))
        img_busch = erzeuge_laub_textur('tex_busch_blatt', 512, seed=701,
                                        blatt_anzahl=105, blatt_groesse=(30, 52),
                                        farb_basis=(0.095, 0.22, 0.065),
                                        farb_spitze=(0.20, 0.38, 0.105))

        self._laub_shader('nadel_fichte', img_fichte, trans_faktor=0.10, roughness=0.80,
                          hue_span=(0.475, 0.53), sat_span=(0.86, 1.16), val_span=(0.76, 1.20))
        self._laub_shader('blatt_buche', img_buche, trans_faktor=0.22, roughness=0.72,
                          hue_span=(0.455, 0.535), sat_span=(0.86, 1.16), val_span=(0.78, 1.20))
        self._laub_shader('blatt_strasse', img_strasse, trans_faktor=0.22, roughness=0.72,
                          hue_span=(0.465, 0.53), sat_span=(0.88, 1.14), val_span=(0.82, 1.18))
        self._laub_shader('blatt_busch', img_busch, trans_faktor=0.16, roughness=0.74,
                          hue_span=(0.46, 0.535), sat_span=(0.85, 1.16), val_span=(0.76, 1.18))


# ---------- 4. Geometrie- & Sammlungs-Helfer ----------
def stelle_sammlung_bereit(name, parent=None):
    """Legt eine Blender-Collection an und verknüpft sie mit der Szene."""
    if name in bpy.data.collections:
        col = bpy.data.collections[name]
    else:
        col = bpy.data.collections.new(name)
        if parent is None:
            bpy.context.scene.collection.children.link(col)
        else:
            parent.children.link(col)
    return col


def leeres_objekt(name, sammlung, loc=(0.0, 0.0, 0.0), parent=None, abnehmbar=False):
    """Erzeugt ein Empty-Objekt (z. B. für abnehmbare Dächer oder Gruppen)."""
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.empty_display_size = 1.0
    obj.location = Vector(loc)
    sammlung.objects.link(obj)
    if parent is not None:
        bpy.context.view_layer.update()
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    if abnehmbar:
        obj["abnehmbar"] = True
    return obj


def _setze_smooth(mesh, smooth=True):
    if len(mesh.polygons) > 0:
        mesh.polygons.foreach_set('use_smooth', [smooth] * len(mesh.polygons))


def neues_mesh_objekt(name, bm, sammlung, materialien=None, loc=(0.0, 0.0, 0.0),
                      rot=(0.0, 0.0, 0.0), parent=None, bevel=0.0, bevel_seg=1,
                      smooth=False, ursprung_welt=None):
    """Wandelt ein BMesh in ein Blender-Mesh-Objekt um (optional mit Bevel-Modifier)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if ursprung_welt is not None:
        ox, oy, oz = ursprung_welt
        bmesh.ops.translate(bm, vec=(-ox, -oy, -oz), verts=bm.verts)
        loc = (ox, oy, oz)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if materialien is not None:
        if isinstance(materialien, (list, tuple)):
            for mat in materialien:
                mesh.materials.append(mat)
        else:
            mesh.materials.append(materialien)

    _setze_smooth(mesh, smooth=smooth)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    sammlung.objects.link(obj)

    if parent is not None:
        bpy.context.view_layer.update()
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()

    if bevel > 0.0:
        mod = obj.modifiers.new(name='Bevel', type='BEVEL')
        mod.width = bevel
        mod.segments = bevel_seg
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(32.0)
        mod.use_clamp_overlap = True
    return obj


def instanz(name, quell_obj, sammlung, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0),
            scale=(1.0, 1.0, 1.0), parent=None):
    """Erstellt ein verknüpftes Duplikat (teilt object.data + Bevel-Modifier)."""
    obj = bpy.data.objects.new(name, quell_obj.data)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    obj.scale = Vector(scale)
    sammlung.objects.link(obj)
    for m in quell_obj.modifiers:
        if m.type == 'BEVEL':
            nm = obj.modifiers.new(name=m.name, type='BEVEL')
            nm.width = m.width
            nm.segments = m.segments
            nm.limit_method = m.limit_method
            nm.angle_limit = m.angle_limit
            nm.use_clamp_overlap = m.use_clamp_overlap
    if parent is not None:
        bpy.context.view_layer.update()
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def quader_bm(bm, cx, cy, cz, sx, sy, sz, mat_idx=0, rot_z=0.0):
    """Fügt einen achsparallelen (oder Z-gedrehten) Quader ins BMesh ein."""
    mat = Matrix.Translation((cx, cy, cz))
    if rot_z != 0.0:
        mat = mat @ Matrix.Rotation(rot_z, 4, 'Z')
    mat = mat @ Matrix.Diagonal((sx, sy, sz, 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = set(res['verts'])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res['verts']


def box_minmax_bm(bm, x0, x1, y0, y1, z0, z1, mat_idx=0):
    """Fügt einen Quader über exakte Min/Max-Grenzen ein."""
    return quader_bm(bm, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5,
                     abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), mat_idx=mat_idx)


def zylinder_bm(bm, cx, cy, cz, r1, r2, hoehe, seg=16, mat_idx=0, rot=(0.0, 0.0, 0.0), deckel=True):
    """Fügt einen Zylinder/Kegelstumpf ins BMesh ein."""
    mat = Matrix.Translation((cx, cy, cz)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    res = bmesh.ops.create_cone(
        bm, cap_ends=deckel, cap_tris=False, segments=seg,
        radius1=r1, radius2=r2, depth=hoehe, matrix=mat,
    )
    verts = set(res['verts'])
    for f in bm.faces:
        if all(v in verts for v in f.verts):
            f.material_index = mat_idx
    return res['verts']


def prisma_dach_bm(bm, cx, cy, z_traufe, breite_x, tiefe_y, first_h, ueberstand_x=0.4,
                   ueberstand_y=0.45, dicke=0.22, achse='X', mat_idx=0):
    """Erzeugt ein satteldachförmiges Dach (zwei geneigte Dachflächen mit Stärke)."""
    if achse == 'X':
        # First läuft entlang X, Giebel an -X und +X
        lx = breite_x + 2 * ueberstand_x
        hy = tiefe_y * 0.5 + ueberstand_y
        # Dachneigung
        steigung = first_h / (tiefe_y * 0.5)
        z_aussen = z_traufe - ueberstand_y * steigung
        z_first = z_traufe + first_h
        for seite in (-1, 1):
            p0 = Vector((cx - lx * 0.5, cy + seite * hy, z_aussen))
            p1 = Vector((cx + lx * 0.5, cy + seite * hy, z_aussen))
            p2 = Vector((cx + lx * 0.5, cy, z_first))
            p3 = Vector((cx - lx * 0.5, cy, z_first))
            # Normal nach außen oben
            n = (p1 - p0).cross(p3 - p0).normalized()
            if n.z < 0:
                n = -n
            off = n * dicke
            vs = [bm.verts.new(p) for p in (p0, p1, p2, p3,
                                            p0 + off, p1 + off, p2 + off, p3 + off)]
            flaechen = [
                (0, 3, 2, 1), (4, 5, 6, 7),
                (0, 1, 5, 4), (2, 3, 7, 6),
                (0, 4, 7, 3), (1, 2, 6, 5),
            ]
            for idxs in flaechen:
                f = bm.faces.new([vs[i] for i in idxs])
                f.material_index = mat_idx
    else:
        # First läuft entlang Y, Giebel an -Y und +Y
        ly = tiefe_y + 2 * ueberstand_y
        hx = breite_x * 0.5 + ueberstand_x
        steigung = first_h / (breite_x * 0.5)
        z_aussen = z_traufe - ueberstand_x * steigung
        z_first = z_traufe + first_h
        for seite in (-1, 1):
            p0 = Vector((cx + seite * hx, cy - ly * 0.5, z_aussen))
            p1 = Vector((cx + seite * hx, cy + ly * 0.5, z_aussen))
            p2 = Vector((cx, cy + ly * 0.5, z_first))
            p3 = Vector((cx, cy - ly * 0.5, z_first))
            n = (p1 - p0).cross(p3 - p0).normalized()
            if n.z < 0:
                n = -n
            off = n * dicke
            vs = [bm.verts.new(p) for p in (p0, p1, p2, p3,
                                            p0 + off, p1 + off, p2 + off, p3 + off)]
            flaechen = [
                (0, 3, 2, 1), (4, 5, 6, 7),
                (0, 1, 5, 4), (2, 3, 7, 6),
                (0, 4, 7, 3), (1, 2, 6, 5),
            ]
            for idxs in flaechen:
                f = bm.faces.new([vs[i] for i in idxs])
                f.material_index = mat_idx


def giebel_dreieck_bm(bm, x_pos, cy, z_traufe, tiefe_y, first_h, dicke=0.35, achse='X', mat_idx=0):
    """Fügt ein Giebeldreieck unter einem Satteldach ein."""
    if achse == 'X':
        # Giebelwand steht bei X = x_pos, erstreckt sich in Y
        hy = tiefe_y * 0.5
        x0, x1 = x_pos - dicke * 0.5, x_pos + dicke * 0.5
        v0 = bm.verts.new((x0, cy - hy, z_traufe))
        v1 = bm.verts.new((x0, cy + hy, z_traufe))
        v2 = bm.verts.new((x0, cy, z_traufe + first_h))
        v3 = bm.verts.new((x1, cy - hy, z_traufe))
        v4 = bm.verts.new((x1, cy + hy, z_traufe))
        v5 = bm.verts.new((x1, cy, z_traufe + first_h))
    else:
        # Giebelwand steht bei Y = x_pos, erstreckt sich in X
        hx = tiefe_y * 0.5
        y0, y1 = x_pos - dicke * 0.5, x_pos + dicke * 0.5
        v0 = bm.verts.new((cy - hx, y0, z_traufe))
        v1 = bm.verts.new((cy + hx, y0, z_traufe))
        v2 = bm.verts.new((cy, y0, z_traufe + first_h))
        v3 = bm.verts.new((cy - hx, y1, z_traufe))
        v4 = bm.verts.new((cy + hx, y1, z_traufe))
        v5 = bm.verts.new((cy, y1, z_traufe + first_h))
    for fl in ((v0, v1, v2), (v5, v4, v3), (v0, v3, v4, v1), (v1, v4, v5, v2), (v2, v5, v3, v0)):
        f = bm.faces.new(fl)
        f.material_index = mat_idx


def loft_ringe_bm(bm, ringe, deckel_unten=True, deckel_oben=True, mat_idx=0):
    """Verbindet eine Liste aus Punkt-Ringen (gleicher Länge) zu einer glatten Röhre."""
    n = len(ringe[0])
    v_ringe = [[bm.verts.new(p) for p in r] for r in ringe]
    for i in range(len(v_ringe) - 1):
        r0, r1 = v_ringe[i], v_ringe[i + 1]
        for j in range(n):
            jn = (j + 1) % n
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.material_index = mat_idx
    if deckel_unten:
        f = bm.faces.new(list(reversed(v_ringe[0])))
        f.material_index = mat_idx
    if deckel_oben:
        f = bm.faces.new(v_ringe[-1])
        f.material_index = mat_idx
    return v_ringe


def sammlung_bbox(sammlung):
    """Ermittelt Welt-Bounding-Box (min_vec, max_vec) aller Meshes einer Sammlung."""
    bpy.context.view_layer.update()
    lo = Vector((1e18, 1e18, 1e18))
    hi = Vector((-1e18, -1e18, -1e18))
    gefunden = False
    for obj in sammlung.all_objects:
        if obj.type != 'MESH':
            continue
        gefunden = True
        mw = obj.matrix_world
        for ecke in obj.bound_box:
            p = mw @ Vector(ecke)
            lo.x = min(lo.x, p.x)
            lo.y = min(lo.y, p.y)
            lo.z = min(lo.z, p.z)
            hi.x = max(hi.x, p.x)
            hi.y = max(hi.y, p.y)
            hi.z = max(hi.z, p.z)
    if not gefunden:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    return lo, hi


def zentriere_sammlung_auf_boden(sammlung, x_mitte=True, y_mitte=True):
    """Schiebt Top-Level-Objekte der Sammlung so, dass min_z = 0 und (optional) XY mittig bei 0 liegt."""
    lo, hi = sammlung_bbox(sammlung)
    dx = -0.5 * (lo.x + hi.x) if x_mitte else 0.0
    dy = -0.5 * (lo.y + hi.y) if y_mitte else 0.0
    dz = -lo.z
    if abs(dx) < 1e-5 and abs(dy) < 1e-5 and abs(dz) < 1e-5:
        return
    offset = Vector((dx, dy, dz))
    col_objs = set(sammlung.all_objects)
    for obj in sammlung.all_objects:
        if obj.parent is None or obj.parent not in col_objs:
            obj.location += offset
    bpy.context.view_layer.update()
