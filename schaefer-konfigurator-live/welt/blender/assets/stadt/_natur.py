# =====================================================================
# SCHÄFER Produktwelt – Vegetation (Siegerländer Wald, Straßenbäume, Büsche, Hecke)
# ---------------------------------------------------------------------
# Inhalt
#   1. Hilfsfunktionen für gekrümmte Zweige, V-gefaltete Fichtenäste & gewölbte Blattkarten
#   2. Fichten (baum_fichte_1..3, 18–28 m, Kegelform mit vielen Astebenen)
#   3. Buchen / Laubbäume (baum_buche_1..3, 12–20 m, Astgerüst + Blattbüschel-Krone)
#   4. Straßenbäume (baum_strasse_1..2, 6–8 m), Büsche (busch_1..3) und Hecke (2 m)
# =====================================================================
import math
import random
import bmesh
from mathutils import Vector, Matrix, Euler
from _werkzeug import (
    stelle_sammlung_bereit,
    neues_mesh_objekt,
    loft_ringe_bm,
    box_minmax_bm,
    zentriere_sammlung_auf_boden,
)


def _ast_roehre_bm(bm, punkte, radien, seg=8, mat_idx=0, deckel_unten=True, deckel_oben=True):
    """Erzeugt einen glatten, gekrümmten Stamm oder Ast entlang einer Punktliste."""
    ringe = []
    n = len(punkte)
    for i, (p, r) in enumerate(zip(punkte, radien)):
        if i == 0:
            t = (punkte[1] - punkte[0]).normalized()
        elif i == n - 1:
            t = (punkte[-1] - punkte[-2]).normalized()
        else:
            t = (punkte[i + 1] - punkte[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.92 else Vector((1, 0, 0))
        u = t.cross(up).normalized()
        v = t.cross(u).normalized()
        ring = []
        for k in range(seg):
            ang = math.tau * k / seg
            # Leichte Wurzelanlauf-Rippung ganz unten am Stamm
            rf = r * (1.0 + 0.16 * math.cos(ang * 3.0)) if (i == 0 and deckel_unten) else r
            ring.append(p + (u * math.cos(ang) + v * math.sin(ang)) * rf)
        ringe.append(ring)
    loft_ringe_bm(bm, ringe, deckel_unten=deckel_unten, deckel_oben=deckel_oben, mat_idx=mat_idx)


def _fichten_astkarte_bm(bm, uv_layer, basis, richtung_xy, laenge, breite,
                         neigung_basis, schwung_spitze, v_knick=0.22, roll=0.0, mat_idx=1):
    """Baut einen 3D-gekrümmten, leicht V-gefalteten Fichtenast (4x2 Quads = 16 Dreiecke)."""
    dir_xy = Vector((richtung_xy[0], richtung_xy[1], 0.0)).normalized()
    seit_base = Vector((-dir_xy.y, dir_xy.x, 0.0))
    up_base = Vector((0.0, 0.0, 1.0))
    # Leichte Rollung um Astachse für organische Durchmischung
    cr, sr = math.cos(roll), math.sin(roll)
    seit = seit_base * cr + up_base * sr
    hoch = -seit_base * sr + up_base * cr

    # 5 Stationen entlang der Astlänge (0..1)
    # Erst leicht nach unten hängend, am Ende typischer Fichten-Aufschwung
    ts = (0.0, 0.28, 0.56, 0.82, 1.0)
    breiten_f = (0.28, 0.96, 1.0, 0.72, 0.18)
    grid = []
    for t, bf in zip(ts, breiten_f):
        # Z-Bogen: sinkt zuerst (neigung_basis < 0) und hebt sich zur Spitze
        dz = neigung_basis * laenge * t + schwung_spitze * laenge * (t ** 2.4)
        mitte = basis + dir_xy * (laenge * t) + Vector((0.0, 0.0, dz))
        hw = breite * 0.5 * bf
        # 3 Punkte quer: links, Mitte (leicht erhaben), rechts -> ergibt 3D-V-Querschnitt
        p_l = mitte - seit * hw - hoch * (hw * v_knick)
        p_m = mitte + hoch * (hw * v_knick * 0.65)
        p_r = mitte + seit * hw - hoch * (hw * v_knick)
        grid.append((bm.verts.new(p_l), bm.verts.new(p_m), bm.verts.new(p_r), t))

    us = (0.04, 0.50, 0.96)
    for i in range(len(grid) - 1):
        v0l, v0m, v0r, t0 = grid[i]
        v1l, v1m, v1r, t1 = grid[i + 1]
        for (a, b, c, d, u0, u1) in (
            (v0l, v0m, v1m, v1l, us[0], us[1]),
            (v0m, v0r, v1r, v1m, us[1], us[2]),
        ):
            f = bm.faces.new((a, b, c, d))
            f.material_index = mat_idx
            f.smooth = True
            uvs = ((u0, t0), (u1, t0), (u1, t1), (u0, t1))
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv


def _blatt_kuppelschild_bm(bm, uv_layer, zentrum, normale, groesse, woelbung=0.22,
                           drehung=0.0, uv_flip=False, mat_idx=1):
    """Erzeugt eine leicht gewölbte 2x2-Blattbüschel-Karte (8 Dreiecke, weiche Normale)."""
    n = normale.normalized()
    ref = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))
    u0 = n.cross(ref).normalized()
    v0 = n.cross(u0).normalized()
    cd, sd = math.cos(drehung), math.sin(drehung)
    u = u0 * cd + v0 * sd
    v = -u0 * sd + v0 * cd

    h = groesse * 0.5
    # 3x3 Raster mit konvexer Wölbung in Normalenrichtung
    pts = []
    coords = (-1.0, 0.0, 1.0)
    for iy, yk in enumerate(coords):
        row = []
        for ix, xk in enumerate(coords):
            r2 = xk * xk + yk * yk
            bulge = (1.0 - 0.5 * r2) * groesse * woelbung
            p = zentrum + u * (xk * h) + v * (yk * h) + n * bulge
            row.append(bm.verts.new(p))
        pts.append(row)

    uv_c = (0.04, 0.50, 0.96)
    for iy in range(2):
        for ix in range(2):
            v00 = pts[iy][ix]
            v10 = pts[iy][ix + 1]
            v11 = pts[iy + 1][ix + 1]
            v01 = pts[iy + 1][ix]
            f = bm.faces.new((v00, v10, v11, v01))
            f.material_index = mat_idx
            f.smooth = True
            u_vals = (uv_c[ix], uv_c[ix + 1])
            if uv_flip:
                u_vals = (1.0 - u_vals[0], 1.0 - u_vals[1])
            v_vals = (uv_c[iy], uv_c[iy + 1])
            for loop, uv in zip(f.loops, (
                (u_vals[0], v_vals[0]), (u_vals[1], v_vals[0]),
                (u_vals[1], v_vals[1]), (u_vals[0], v_vals[1]),
            )):
                loop[uv_layer].uv = uv


# ---------- 2. Siegerländer Fichten (baum_fichte_1..3) ----------
def baue_fichte(name, mats, hoehe, kronen_radius, kronen_ansatz, etagen, seed):
    """Baut eine realistische Siegerländer Fichte (18–28 m, ≤ 8 000 Dreiecke)."""
    rng = random.Random(seed)
    col = stelle_sammlung_bereit(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    # Stamm mit leichter natürlicher Krümmung und Wurzelanlauf
    stamm_seg = 9
    sway_x = rng.uniform(-0.22, 0.22)
    sway_y = rng.uniform(-0.22, 0.22)
    stamm_pkt = []
    stamm_rad = []
    r_unten = hoehe * 0.0145
    for i in range(stamm_seg):
        t = i / (stamm_seg - 1)
        z = t * (hoehe * 0.96)
        cx = sway_x * math.sin(t * math.pi)
        cy = sway_y * math.sin(t * math.pi * 0.85)
        r = r_unten * ((1.0 - t) ** 0.88 + 0.06)
        if i == 0:
            r *= 1.32
        stamm_pkt.append(Vector((cx, cy, z)))
        stamm_rad.append(r)
    _ast_roehre_bm(bm, stamm_pkt, stamm_rad, seg=10, mat_idx=0, deckel_unten=True, deckel_oben=True)

    def stamm_mitte(z_val):
        t = min(1.0, max(0.0, z_val / (hoehe * 0.96)))
        return Vector((sway_x * math.sin(t * math.pi),
                       sway_y * math.sin(t * math.pi * 0.85),
                       z_val))

    # Astetagen von Kronenansatz bis dicht an die Spitze (voll, dicht, natürliche Siegerland-Fichte!)
    z_start = hoehe * kronen_ansatz
    z_ende = hoehe * 0.975
    for e in range(etagen):
        frac = e / max(1, etagen - 1)  # 0 unten, 1 oben
        z = z_start + (z_ende - z_start) * (frac ** 0.96)
        # Kräftigere konische Fichtenkontur (auch in der oberen Hälfte voll und dicht!)
        profil = ((1.0 - frac * 0.92) ** 0.72) * (0.94 + 0.14 * math.sin(frac * math.pi))
        basis_r = kronen_radius * max(0.14, profil)

        # Mehr Äste je Quirl für dichten Nadelmantel
        if frac < 0.45:
            anz = 7
        elif frac < 0.78:
            anz = 6
        else:
            anz = 5

        winkel_offset = e * 2.39996 + rng.uniform(-0.22, 0.22)  # Goldener Winkel verhindert Symmetrie
        for k in range(anz):
            ang = winkel_offset + (math.tau * k / anz) + rng.uniform(-0.20, 0.20)
            dz_j = rng.uniform(-0.28, 0.28) * (1.0 - 0.55 * frac)
            b_pos = stamm_mitte(z + dz_j)
            ast_l = basis_r * rng.uniform(0.88, 1.16)
            ast_b = ast_l * rng.uniform(0.68, 0.86)
            # Untere Äste hängen sanft durch, obere streben leicht aufwärts (kein kahler Mast!)
            neig = -0.30 * (1.0 - frac) + 0.18 * frac + rng.uniform(-0.05, 0.05)
            schwung = 0.24 * (1.0 - 0.50 * frac) + rng.uniform(-0.04, 0.04)
            dxy = (math.cos(ang), math.sin(ang))
            _fichten_astkarte_bm(
                bm, uv_layer, b_pos, dxy, ast_l, ast_b,
                neigung_basis=neig, schwung_spitze=schwung,
                v_knick=0.28, roll=rng.uniform(-0.26, 0.26), mat_idx=1,
            )
            # Schräge Querkarte für volle 3D-Tiefe aus Luftbild- UND Seitenansicht
            if frac < 0.85 and (k % 2 == 0):
                ang2 = ang + rng.uniform(-0.32, 0.32)
                sub_pos = b_pos + Vector((math.cos(ang), math.sin(ang), neig * 0.35)) * (ast_l * 0.20)
                _fichten_astkarte_bm(
                    bm, uv_layer, sub_pos, (math.cos(ang2), math.sin(ang2)),
                    ast_l * 0.78, ast_b * 0.82,
                    neigung_basis=neig - 0.12, schwung_spitze=schwung * 0.65,
                    v_knick=0.18, roll=rng.choice((-0.65, 0.65)), mat_idx=1,
                )

    # Schlanke konische Fichtenspitze (dicht spiralig angeordnete kleine Triebe – KEINE abstehenden V-Ohren!)
    for s_idx in range(6):
        sf = s_idx / 5.0
        zs = hoehe * (0.93 + 0.062 * sf)
        sp_pos = stamm_mitte(zs)
        ang = s_idx * 2.39996
        rl = kronen_radius * (0.20 * (1.0 - 0.68 * sf))
        _fichten_astkarte_bm(
            bm, uv_layer, sp_pos, (math.cos(ang), math.sin(ang)),
            rl, rl * 0.85,
            neigung_basis=0.28 + 0.35 * sf, schwung_spitze=0.12,
            v_knick=0.20, roll=rng.uniform(-0.2, 0.2), mat_idx=1,
        )
    # Zentraler senkrechter Wipfeltrieb (2 gekreuzte schmale Nadelkarten direkt um den Gipfel)
    z_top = hoehe * 0.96
    top_h = hoehe * 0.045
    top_w = hoehe * 0.018
    for k in range(2):
        ang = k * (math.pi * 0.5)
        dx, dy = math.cos(ang) * top_w, math.sin(ang) * top_w
        c0 = stamm_mitte(z_top)
        v0 = bm.verts.new(c0 + Vector((-dx, -dy, 0.0)))
        v1 = bm.verts.new(c0 + Vector((dx, dy, 0.0)))
        v2 = bm.verts.new(c0 + Vector((dx * 0.35, dy * 0.35, top_h)))
        v3 = bm.verts.new(c0 + Vector((-dx * 0.35, -dy * 0.35, top_h)))
        f = bm.faces.new((v0, v1, v2, v3))
        f.material_index = 1
        f.smooth = True
        for loop, uv in zip(f.loops, ((0.15, 0.05), (0.85, 0.05), (0.65, 0.96), (0.35, 0.96))):
            loop[uv_layer].uv = uv

    obj = neues_mesh_objekt(
        f'{name}_mesh', bm, col,
        materialien=[mats['rinde_fichte'], mats['nadel_fichte']],
        smooth=True,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col, obj


# ---------- 3. Laubbäume / Buchen & Straßenbäume ----------
def baue_laubbaum(name, mats, hoehe, kronen_r_xy, kronen_ansatz, hauptaeste,
                  lappen_je_ast, karten_je_lappen, karten_groesse,
                  rinde_key, blatt_key, seed):
    """Baut einen Laubbaum (Buche/Straßenbaum) mit echtem Astgerüst + Blattbüschel-Krone."""
    rng = random.Random(seed)
    col = stelle_sammlung_bereit(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    # Stamm von Z=0 bis Kronenansatz (+ kräftig in die Krone hinein)
    z_gabel = hoehe * kronen_ansatz
    r_basis = hoehe * 0.028
    r_gabel = r_basis * 0.70
    lean_x = rng.uniform(-0.18, 0.18)
    lean_y = rng.uniform(-0.18, 0.18)

    stamm_pkt = [
        Vector((0.0, 0.0, 0.0)),
        Vector((lean_x * 0.35, lean_y * 0.35, z_gabel * 0.35)),
        Vector((lean_x * 0.78, lean_y * 0.78, z_gabel * 0.72)),
        Vector((lean_x, lean_y, z_gabel)),
        Vector((lean_x * 1.05, lean_y * 1.05, z_gabel + hoehe * 0.22)),
    ]
    stamm_rad = [r_basis * 1.32, r_basis * 0.92, r_basis * 0.78, r_gabel, r_gabel * 0.48]
    _ast_roehre_bm(bm, stamm_pkt, stamm_rad, seg=9, mat_idx=0)

    kronen_mitte = Vector((lean_x, lean_y, z_gabel + (hoehe - z_gabel) * 0.46))
    kronen_rz = (hoehe - z_gabel) * 0.54

    lappen = []
    # Hauptäste und Zweiggabeln (kräftiger & weiter ausladend für organische Buchen-Silhouetten)
    for i in range(hauptaeste):
        ang = (math.tau * i / hauptaeste) + rng.uniform(-0.28, 0.28)
        start_z = z_gabel * rng.uniform(0.90, 1.08)
        p0 = Vector((lean_x * 0.9, lean_y * 0.9, start_z))
        horiz = kronen_r_xy * rng.uniform(0.54, 0.80)
        hoch = (hoehe - start_z) * rng.uniform(0.36, 0.66)
        p_mid = p0 + Vector((math.cos(ang) * horiz * 0.50,
                             math.sin(ang) * horiz * 0.50,
                             hoch * 0.48))
        p_end = p0 + Vector((math.cos(ang) * horiz,
                             math.sin(ang) * horiz,
                             hoch))
        _ast_roehre_bm(
            bm, [p0, p_mid, p_end],
            [r_gabel * 0.62, r_gabel * 0.42, r_gabel * 0.20],
            seg=7, mat_idx=0, deckel_unten=False, deckel_oben=True,
        )
        # Unteräste & Kronenlappen um jedes Hauptast-Ende (inkl. unterem Kronenmantel!)
        lappen.append((p_end, kronen_r_xy * rng.uniform(0.38, 0.50)))
        for s in range(lappen_je_ast - 1):
            sa = ang + rng.uniform(-0.78, 0.78)
            sr = kronen_r_xy * rng.uniform(0.24, 0.46)
            sz = rng.uniform(-0.24, 0.34) * kronen_rz
            sub_end = p_mid + Vector((math.cos(sa) * sr, math.sin(sa) * sr,
                                      hoch * 0.36 + sz))
            _ast_roehre_bm(
                bm, [p_mid, (p_mid + sub_end) * 0.5 + Vector((0, 0, 0.20)), sub_end],
                [r_gabel * 0.36, r_gabel * 0.22, r_gabel * 0.11],
                seg=5, mat_idx=0, deckel_unten=False, deckel_oben=True,
            )
            lappen.append((sub_end, kronen_r_xy * rng.uniform(0.32, 0.46)))

    # Oberer + innerer Kronenlappen für dichte, natürlich geschlossene Kuppel
    top_p = Vector((lean_x + rng.uniform(-0.4, 0.4),
                    lean_y + rng.uniform(-0.4, 0.4),
                    hoehe - kronen_rz * 0.32))
    lappen.append((top_p, kronen_r_xy * 0.48))
    lappen.append((kronen_mitte + Vector((0, 0, kronen_rz * 0.08)), kronen_r_xy * 0.46))

    # Blattbüschel-Karten auf allen Kronenlappen (Fibonacci-Kugel + Jitter)
    # Jeder Lappen bildet eine dichte, aber lichtdurchlässige Laubwolke
    phi_g = math.pi * (3.0 - math.sqrt(5.0))
    for l_idx, (l_pos, l_rad) in enumerate(lappen):
        anz = karten_je_lappen
        for k in range(anz):
            # Gleichmäßige Verteilung auf der Lappen-Oberfläche + leicht nach innen
            y_val = 1.0 - (k + 0.5) / anz * 1.85  # etwas dichter oben als ganz unten
            y_val = max(-0.85, min(0.98, y_val))
            r_ring = math.sqrt(max(0.0, 1.0 - y_val * y_val))
            theta = phi_g * (k + l_idx * 13) + rng.uniform(-0.35, 0.35)
            d_vec = Vector((math.cos(theta) * r_ring,
                            math.sin(theta) * r_ring,
                            y_val * 0.82)).normalized()
            dist = l_rad * rng.uniform(0.45, 0.98)
            pos = l_pos + Vector((d_vec.x * dist, d_vec.y * dist, d_vec.z * dist * 0.80))
            # Krone nicht unter Stamm-Gabelung zu tief absacken lassen
            if pos.z < z_gabel * 0.78:
                pos.z = z_gabel * 0.78 + rng.uniform(0.0, 0.5)
            # Normale schräg nach außen (Gemisch aus Lappen-Normale und Gesamtkronen-Normale)
            n_gesamt = (pos - kronen_mitte)
            if n_gesamt.length > 0.01:
                n_gesamt.normalize()
            norm = (d_vec * 0.55 + n_gesamt * 0.45 + Vector((rng.uniform(-0.25, 0.25),
                                                             rng.uniform(-0.25, 0.25),
                                                             rng.uniform(-0.15, 0.25)))).normalized()
            gs = karten_groesse * rng.uniform(0.78, 1.24)
            _blatt_kuppelschild_bm(
                bm, uv_layer, pos, norm, gs,
                woelbung=0.24, drehung=rng.uniform(0.0, math.tau),
                uv_flip=(k % 2 == 1), mat_idx=1,
            )

    obj = neues_mesh_objekt(
        f'{name}_mesh', bm, col,
        materialien=[mats[rinde_key], mats[blatt_key]],
        smooth=True,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col, obj


# ---------- 4. Büsche & Hecke ----------
def baue_busch(name, mats, breite_x, tiefe_y, hoehe, karten_anzahl, karten_groesse, seed):
    """Baut einen mehrtriebigen Garten-/Landschaftsbusch mit dichtem Blattkleid."""
    rng = random.Random(seed)
    col = stelle_sammlung_bereit(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    # Dunkler innerer Laubkern (verhindert kahles Durchscheinen, leicht eingelassen)
    res = bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation((0.0, 0.0, hoehe * 0.46))
        @ Matrix.Diagonal((breite_x * 0.34, tiefe_y * 0.34, hoehe * 0.34, 1.0)),
    )
    kern_v = set(res['verts'])
    for v in kern_v:
        v.co.x += rng.uniform(-0.08, 0.08) * breite_x
        v.co.y += rng.uniform(-0.08, 0.08) * tiefe_y
        v.co.z = max(0.04, v.co.z + rng.uniform(-0.06, 0.06) * hoehe)
    for f in bm.faces:
        if all(v in kern_v for v in f.verts):
            f.material_index = 0
            f.smooth = True

    # Feine Holzstämme an der Basis
    for k in range(4):
        a = k * math.tau / 4.0 + rng.uniform(-0.3, 0.3)
        p0 = Vector((math.cos(a) * 0.06, math.sin(a) * 0.06, 0.0))
        p1 = Vector((math.cos(a) * breite_x * 0.22, math.sin(a) * tiefe_y * 0.22, hoehe * 0.55))
        _ast_roehre_bm(bm, [p0, p1], [0.038, 0.018], seg=5, mat_idx=2)

    # Organische Blattbüschel-Hülle
    phi_g = math.pi * (3.0 - math.sqrt(5.0))
    zentrum = Vector((0.0, 0.0, hoehe * 0.44))
    for k in range(karten_anzahl):
        y_val = 1.0 - (k + 0.5) / karten_anzahl * 1.65
        y_val = max(-0.62, min(0.98, y_val))
        r_ring = math.sqrt(max(0.0, 1.0 - y_val * y_val))
        theta = phi_g * k + rng.uniform(-0.25, 0.25)
        d = Vector((math.cos(theta) * r_ring, math.sin(theta) * r_ring, y_val))
        f_rad = rng.uniform(0.66, 0.96)
        pos = Vector((
            d.x * breite_x * 0.48 * f_rad,
            d.y * tiefe_y * 0.48 * f_rad,
            max(0.22, zentrum.z + d.z * hoehe * 0.46 * f_rad),
        ))
        norm = (pos - Vector((0, 0, hoehe * 0.20))).normalized()
        norm = (norm + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(-0.15, 0.25)))).normalized()
        _blatt_kuppelschild_bm(
            bm, uv_layer, pos, norm, karten_groesse * rng.uniform(0.75, 1.22),
            woelbung=0.22, drehung=rng.uniform(0.0, math.tau),
            uv_flip=(k % 2 == 1), mat_idx=1,
        )

    obj = neues_mesh_objekt(
        f'{name}_mesh', bm, col,
        materialien=[mats['hecke_kern'], mats['blatt_busch'], mats['rinde_buche']],
        smooth=True,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col, obj


def baue_hecke(mats, seed=790):
    """Baut ein nahtlos anreihbares 2 m Heckensegment (B 2,0 × T ~0,8 × H ~1,4 m)."""
    rng = random.Random(seed)
    col = stelle_sammlung_bereit('hecke')
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')

    laenge = 2.0
    tiefe = 0.72
    hoehe = 1.32

    # Zurückgesetzter dunkler Innenkern (lässt keine Lücken durchscheinen)
    box_minmax_bm(bm, -laenge * 0.48, laenge * 0.48,
                  -tiefe * 0.42, tiefe * 0.42,
                  0.04, hoehe * 0.92, mat_idx=0)
    # Kurze Basisstämme am Boden
    for sx in (-0.65, 0.0, 0.65):
        _ast_roehre_bm(bm, [Vector((sx, 0, 0.0)), Vector((sx, 0, 0.25))], [0.035, 0.025], seg=5, mat_idx=2)

    # Dichte äußere Laubkarten auf Front (-Y), Rückseite (+Y), Oberseite (+Z) und Enden
    # Leicht nach außen versetzt für natürliche geschnittene Hainbuchen-Kontur
    def karte(p, n, g):
        nn = (n + Vector((rng.uniform(-0.28, 0.28), rng.uniform(-0.28, 0.28), rng.uniform(-0.20, 0.24)))).normalized()
        _blatt_kuppelschild_bm(
            bm, uv_layer, p, nn, g * rng.uniform(0.84, 1.16),
            woelbung=0.18, drehung=rng.uniform(0.0, math.tau),
            uv_flip=(rng.random() < 0.5), mat_idx=1,
        )

    # Seitenflächen (-Y und +Y)
    for seite in (-1, 1):
        for ix in range(8):
            x = -0.78 + ix * (1.56 / 7.0) + rng.uniform(-0.04, 0.04)
            for iz in range(4):
                z = 0.22 + iz * (0.94 / 3.0) + rng.uniform(-0.04, 0.04)
                y = seite * (tiefe * 0.42 + rng.uniform(-0.02, 0.03))
                karte(Vector((x, y, z)), Vector((0.0, seite, 0.15)), 0.44)

    # Oberseite (+Z)
    for ix in range(8):
        x = -0.78 + ix * (1.56 / 7.0) + rng.uniform(-0.04, 0.04)
        for iy in range(3):
            y = -0.20 + iy * 0.20 + rng.uniform(-0.03, 0.03)
            z = hoehe * 0.92 + rng.uniform(-0.02, 0.03)
            karte(Vector((x, y, z)), Vector((0.0, y * 0.5, 1.0)), 0.44)

    # Stirnseiten (-X und +X, bündig innerhalb ~2,0 m Segment)
    for seite in (-1, 1):
        for iy in range(2):
            y = -0.14 + iy * 0.28 + rng.uniform(-0.03, 0.03)
            for iz in range(3):
                z = 0.30 + iz * 0.36 + rng.uniform(-0.03, 0.03)
                x = seite * (laenge * 0.42 + rng.uniform(-0.015, 0.015))
                karte(Vector((x, y, z)), Vector((seite, 0.0, 0.15)), 0.34)

    obj = neues_mesh_objekt(
        'hecke_mesh', bm, col,
        materialien=[mats['hecke_kern'], mats['blatt_busch'], mats['rinde_buche']],
        smooth=True,
    )
    # Exakt auf Boden und XY-Mitte ausrichten, X-Länge innerhalb 2,0 m halten
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col, obj


def baue_alle_natur(mats):
    """Erstellt alle 12 Vegetations-Sammlungen."""
    # 1. Fichten (18–28 m, 23–28 dichte Astebenen, ≤ 8 000 Dreiecke)
    baue_fichte('baum_fichte_1', mats, hoehe=19.2, kronen_radius=3.5, kronen_ansatz=0.13, etagen=23, seed=101)
    baue_fichte('baum_fichte_2', mats, hoehe=23.6, kronen_radius=4.1, kronen_ansatz=0.11, etagen=26, seed=102)
    baue_fichte('baum_fichte_3', mats, hoehe=27.4, kronen_radius=4.5, kronen_ansatz=0.15, etagen=28, seed=103)

    # 2. Buchen / Laubbäume (12–20 m)
    baue_laubbaum('baum_buche_1', mats, hoehe=13.2, kronen_r_xy=4.9, kronen_ansatz=0.24,
                  hauptaeste=5, lappen_je_ast=2, karten_je_lappen=30, karten_groesse=2.55,
                  rinde_key='rinde_buche', blatt_key='blatt_buche', seed=201)
    baue_laubbaum('baum_buche_2', mats, hoehe=16.6, kronen_r_xy=6.0, kronen_ansatz=0.25,
                  hauptaeste=6, lappen_je_ast=2, karten_je_lappen=32, karten_groesse=2.85,
                  rinde_key='rinde_buche', blatt_key='blatt_buche', seed=202)
    baue_laubbaum('baum_buche_3', mats, hoehe=19.6, kronen_r_xy=6.8, kronen_ansatz=0.27,
                  hauptaeste=6, lappen_je_ast=3, karten_je_lappen=28, karten_groesse=3.10,
                  rinde_key='rinde_buche', blatt_key='blatt_buche', seed=203)

    # 3. Straßenbäume (6–8 m)
    baue_laubbaum('baum_strasse_1', mats, hoehe=6.6, kronen_r_xy=2.25, kronen_ansatz=0.36,
                  hauptaeste=4, lappen_je_ast=2, karten_je_lappen=22, karten_groesse=1.32,
                  rinde_key='rinde_buche', blatt_key='blatt_strasse', seed=301)
    baue_laubbaum('baum_strasse_2', mats, hoehe=7.8, kronen_r_xy=2.65, kronen_ansatz=0.34,
                  hauptaeste=5, lappen_je_ast=2, karten_je_lappen=24, karten_groesse=1.45,
                  rinde_key='rinde_buche', blatt_key='blatt_strasse', seed=302)

    # 4. Büsche & Hecke
    baue_busch('busch_1', mats, breite_x=1.6, tiefe_y=1.4, hoehe=1.35, karten_anzahl=90, karten_groesse=0.58, seed=401)
    baue_busch('busch_2', mats, breite_x=2.3, tiefe_y=2.0, hoehe=1.85, karten_anzahl=120, karten_groesse=0.68, seed=402)
    baue_busch('busch_3', mats, breite_x=2.9, tiefe_y=2.5, hoehe=2.30, karten_anzahl=145, karten_groesse=0.78, seed=403)
    baue_hecke(mats, seed=404)
