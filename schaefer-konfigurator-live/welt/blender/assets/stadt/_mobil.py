# =====================================================================
# SCHÄFER Produktwelt – Fahrzeuge (PKW 1–4, Gabelstapler) und Menschen (1–6)
# ---------------------------------------------------------------------
# Inhalt
#   1. Rad-Generator (Reifen + 5-Speichen-Felge + Bremsscheibe, Ursprung in der Achse)
#   2. Parametrischer PKW-Generator (Limousine, Kombi, SUV, Kleinwagen, Front −Y, ≤ 15 000 Dreiecke)
#   3. Gabelstapler gelb-schwarz (Mast, Gabeln nach −Y, Schutzdach, Räder rad_*)
#   4. Realistisch proportionierte Menschen (mensch_1..6, stehend/gehend, ≤ 6 000 Dreiecke)
# =====================================================================
import math
import bmesh
from mathutils import Vector, Matrix, Euler
from _werkzeug import (
    stelle_sammlung_bereit,
    neues_mesh_objekt,
    instanz,
    quader_bm,
    box_minmax_bm,
    zylinder_bm,
    loft_ringe_bm,
    zentriere_sammlung_auf_boden,
)


# ---------- 1. Rad-Generator (Ursprung im Radmittelpunkt, Drehachse lokales X) ----------
def _erstelle_rad_master(name, col, mats, radius=0.33, breite=0.22, speichen=5, felge_key='alu_silber'):
    """Erstellt ein Pkw-/Stapler-Rad mit abgerundetem Reifenprofil, 5-Speichen-Felge & Bremse (Ursprung = Achse)."""
    bm = bmesh.new()
    seg = 22
    r_felge = radius * 0.64
    hb = breite * 0.5

    # Reifen-Querschnitt als geschlossener Rotationskörper um die X-Achse
    # Punkte im (x, r)-Profil: innen Felgenrand -> Flanke -> Schulter -> Lauffläche -> zurück
    reifen_prof = [
        (-hb * 0.88, r_felge),
        (-hb * 1.00, r_felge + (radius - r_felge) * 0.42),
        (-hb * 0.94, radius * 0.975),
        (-hb * 0.72, radius),
        (hb * 0.72, radius),
        (hb * 0.94, radius * 0.975),
        (hb * 1.00, r_felge + (radius - r_felge) * 0.42),
        (hb * 0.88, r_felge),
    ]
    n_p = len(reifen_prof)
    ringe = []
    for k in range(seg):
        a = math.tau * k / seg
        ca, sa = math.cos(a), math.sin(a)
        ringe.append([bm.verts.new((px, ca * pr, sa * pr)) for (px, pr) in reifen_prof])
    for k in range(seg):
        kn = (k + 1) % seg
        for j in range(n_p - 1):
            f = bm.faces.new((ringe[k][j], ringe[kn][j], ringe[kn][j + 1], ringe[k][j + 1]))
            f.material_index = 0
            f.smooth = True

    # Felgenbett / Außenring (Metall)
    felge_prof = [
        (-hb * 0.85, r_felge * 0.90),
        (-hb * 0.85, r_felge * 1.01),
        (hb * 0.85, r_felge * 1.01),
        (hb * 0.85, r_felge * 0.88),
        (hb * 0.55, r_felge * 0.86),
        (-hb * 0.55, r_felge * 0.86),
    ]
    nf = len(felge_prof)
    fringe = []
    for k in range(seg):
        a = math.tau * k / seg
        ca, sa = math.cos(a), math.sin(a)
        fringe.append([bm.verts.new((px, ca * pr, sa * pr)) for (px, pr) in felge_prof])
    for k in range(seg):
        kn = (k + 1) % seg
        for j in range(nf):
            jn = (j + 1) % nf
            f = bm.faces.new((fringe[k][j], fringe[kn][j], fringe[kn][jn], fringe[k][jn]))
            f.material_index = 1
            f.smooth = True

    # Bremsscheibe innen & Radnabe
    zylinder_bm(bm, 0.0, 0.0, 0.0, r_felge * 0.72, r_felge * 0.72, breite * 0.14,
                seg=16, mat_idx=2, rot=(0, math.pi / 2, 0))
    zylinder_bm(bm, 0.0, 0.0, 0.0, r_felge * 0.24, r_felge * 0.24, breite * 0.78,
                seg=12, mat_idx=1, rot=(0, math.pi / 2, 0))

    # 5 kräftige Alufelgen-Speichen (beidseitig sichtbar, damit linke/rechte Instanzen identisch gut wirken)
    for seite_x in (-hb * 0.66, hb * 0.66):
        for s in range(speichen):
            ang = s * math.tau / speichen
            rm = r_felge * 0.54
            mat_s = (Matrix.Translation((seite_x, math.cos(ang) * rm, math.sin(ang) * rm))
                     @ Matrix.Rotation(ang, 4, 'X')
                     @ Matrix.Diagonal((breite * 0.14, r_felge * 0.74, r_felge * 0.17, 1.0)))
            res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_s)
            vs = set(res['verts'])
            for f in bm.faces:
                if all(v in vs for v in f.verts):
                    f.material_index = 1

    return neues_mesh_objekt(
        name, bm, col,
        materialien=[mats['gummi_schwarz'], mats[felge_key], mats['alu_dunkel']],
        smooth=True,
    )


# ---------- 2. Parametrischer Pkw-Generator (Limousine, Kombi, SUV, Kleinwagen) ----------
def _karosserie_ring(y, hw, z_bot, z_mid, z_top, x_top_fac=0.84, x_bot_fac=0.92,
                     radkasten_tiefe=0.0):
    """Erzeugt einen glatten, 12-punktigen Automotive-Karosserie-Querschnitt an Längsposition y."""
    w_mid = hw - radkasten_tiefe
    w_top = hw * x_top_fac - radkasten_tiefe * 0.35
    w_bot = hw * x_bot_fac - radkasten_tiefe
    z_schulter = z_bot + (z_top - z_bot) * 0.74
    z_schweller = z_bot + (z_top - z_bot) * 0.22
    # Umlauf im Uhrzeigersinn um Y (links unten -> links oben -> Dach/Haube -> rechts oben -> rechts unten)
    return [
        Vector((-w_bot * 0.80, y, z_bot)),
        Vector((-w_bot, y, z_schweller)),
        Vector((-w_mid, y, z_mid)),
        Vector((-w_mid * 0.96, y, z_schulter)),
        Vector((-w_top, y, z_top - 0.04)),
        Vector((-w_top * 0.45, y, z_top)),
        Vector((w_top * 0.45, y, z_top)),
        Vector((w_top, y, z_top - 0.04)),
        Vector((w_mid * 0.96, y, z_schulter)),
        Vector((w_mid, y, z_mid)),
        Vector((w_bot, y, z_schweller)),
        Vector((w_bot * 0.80, y, z_bot)),
    ]


def baue_pkw(name, mats, lack_key, laenge, breite, bodenfreiheit,
             rad_r, rad_b, radstand_f, kabine_st, unterbau_st,
             dachreling=False, suv_beplankung=False):
    """Baut einen detaillierten, sauber gesurften Pkw (Front −Y, 4 verknüpfte rad_* Objekte, ≤ 15 000 Dreiecke)."""
    col = stelle_sammlung_bereit(name)
    hw = breite * 0.5
    hl = laenge * 0.5
    y_va = -laenge * radstand_f * 0.52    # Vorderachse (Richtung -Y)
    y_ha = laenge * radstand_f * 0.48     # Hinterachse (Richtung +Y)
    spur_x = hw - rad_b * 0.52

    # --- A. Unterbau / Karosserie (gesurfter Loft mit Radhaus-Einzug) ---
    bm_kar = bmesh.new()
    u_ringe = []
    for (yf, wf, zb_off, z_top, xt_f) in unterbau_st:
        y = yf * hl
        zb = bodenfreiheit + zb_off
        zm = zb + (z_top - zb) * 0.48
        # Sanfter Einzug in Höhe der Räder (Radhäuser)
        d_rad = min(abs(y - y_va), abs(y - y_ha))
        rk = max(0.0, 1.0 - (d_rad / (rad_r * 1.12)) ** 2) * (rad_b * 0.35)
        u_ringe.append(_karosserie_ring(y, hw * wf, zb, zm, z_top, x_top_fac=xt_f, radkasten_tiefe=rk))
    loft_ringe_bm(bm_kar, u_ringe, deckel_unten=True, deckel_oben=True, mat_idx=0)

    # Dunkle Radhaus-Schalen innen (verhindern Durchblick hinter den Rädern)
    for ay in (y_va, y_ha):
        for sx in (-1, 1):
            zylinder_bm(bm_kar, sx * (spur_x - rad_b * 0.12), ay, rad_r + 0.04,
                        rad_r * 1.08, rad_r * 1.08, rad_b * 0.90,
                        seg=14, mat_idx=2, rot=(0, math.pi / 2, 0))

    # --- B. Verglastes Greenhouse / Kabine (A/B/C/D-Säulen + Dachblech in Wagenfarbe + getöntes Glas) ---
    # kabine_st: Liste von (yf, wf_unten, wf_oben, z_unten, z_dach)
    g_ringe = []
    for (yf, wu, wo, zu, zd) in kabine_st:
        y = yf * hl
        w_u = hw * wu
        w_o = hw * wo
        g_ringe.append([
            Vector((-w_u, y, zu)),
            Vector((-w_u * 0.96, y, zu + (zd - zu) * 0.45)),
            Vector((-w_o, y, zd - 0.05)),
            Vector((-w_o * 0.48, y, zd)),
            Vector((w_o * 0.48, y, zd)),
            Vector((w_o, y, zd - 0.05)),
            Vector((w_u * 0.96, y, zu + (zd - zu) * 0.45)),
            Vector((w_u, y, zu)),
        ])
    v_gr = [[bm_kar.verts.new(p) for p in r] for r in g_ringe]
    n_g = len(g_ringe[0])
    for i in range(len(v_gr) - 1):
        r0, r1 = v_gr[i], v_gr[i + 1]
        for j in range(n_g):
            jn = (j + 1) % n_g
            f = bm_kar.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            # Oberste Dachflächen (j in 2,3,4) in Wagenfarbe, Seiten & Scheiben als dunkles Autoglas!
            f.material_index = 0 if j in (2, 3, 4) else 1
            f.smooth = True
    # Windschutzscheibe vorn (i=0) und Heckscheibe hinten (i=-1) als Autoglas
    f_front = bm_kar.faces.new(list(reversed(v_gr[0])))
    f_front.material_index = 1
    f_heck = bm_kar.faces.new(v_gr[-1])
    f_heck.material_index = 1

    # Dachbogen-Säulen / seitliche Dachholme in Wagenfarbe für saubere Fensterrahmen
    for sx in (-1, 1):
        # B-Säule mittig
        y_b = kabine_st[2][0] * hl
        zu_b = kabine_st[2][3]
        zd_b = kabine_st[2][4]
        quader_bm(bm_kar, sx * hw * 0.72, y_b, 0.5 * (zu_b + zd_b),
                  0.06, 0.14, zd_b - zu_b - 0.05, mat_idx=2)

    # --- C. Frontgrill, Scheinwerfer, Rückleuchten, Spiegel, Kennzeichen ---
    z_front = bodenfreiheit + 0.44
    y_front = -hl + 0.01
    # Kühlergrill (anthrazit + schmale Chromleiste)
    box_minmax_bm(bm_kar, -hw * 0.48, hw * 0.48, y_front - 0.02, y_front + 0.12,
                  z_front - 0.14, z_front + 0.11, mat_idx=2)
    box_minmax_bm(bm_kar, -hw * 0.45, hw * 0.45, y_front - 0.03, y_front + 0.04,
                  z_front - 0.01, z_front + 0.03, mat_idx=5)
    # Unterer Lufteinlass
    box_minmax_bm(bm_kar, -hw * 0.58, hw * 0.58, y_front - 0.01, y_front + 0.10,
                  bodenfreiheit + 0.08, bodenfreiheit + 0.24, mat_idx=2)
    # LED-Scheinwerfer links & rechts (vorne bei -Y)
    for sx in (-1, 1):
        x0 = sx * hw * 0.46
        x1 = sx * hw * 0.84
        box_minmax_bm(bm_kar, min(x0, x1), max(x0, x1), y_front + 0.02, y_front + 0.28,
                      z_front + 0.02, z_front + 0.17, mat_idx=3)
    # Kennzeichen vorn & hinten (neutral weiß)
    box_minmax_bm(bm_kar, -0.26, 0.26, y_front - 0.028, y_front + 0.02,
                  bodenfreiheit + 0.24, bodenfreiheit + 0.36, mat_idx=6)

    # Heckleuchten + Heckdiffusor (bei +Y)
    y_heck = hl - 0.01
    z_heck = bodenfreiheit + 0.58
    for sx in (-1, 1):
        x0 = sx * hw * 0.42
        x1 = sx * hw * 0.85
        box_minmax_bm(bm_kar, min(x0, x1), max(x0, x1), y_heck - 0.20, y_heck + 0.01,
                      z_heck - 0.06, z_heck + 0.11, mat_idx=4)
    # Durchgehendes schmales rotes Rücklichtband
    box_minmax_bm(bm_kar, -hw * 0.78, hw * 0.78, y_heck - 0.06, y_heck + 0.015,
                  z_heck + 0.02, z_heck + 0.06, mat_idx=4)
    # Diffusor unten hinten + Kennzeichen
    box_minmax_bm(bm_kar, -hw * 0.68, hw * 0.68, y_heck - 0.14, y_heck + 0.01,
                  bodenfreiheit + 0.02, bodenfreiheit + 0.22, mat_idx=2)
    box_minmax_bm(bm_kar, -0.26, 0.26, y_heck - 0.02, y_heck + 0.026,
                  bodenfreiheit + 0.34, bodenfreiheit + 0.46, mat_idx=6)

    # Seitenspiegel (links & rechts an A-Säule)
    y_sp = kabine_st[1][0] * hl + 0.18
    z_sp = kabine_st[1][3] + 0.08
    for sx in (-1, 1):
        quader_bm(bm_kar, sx * (hw + 0.06), y_sp, z_sp, 0.14, 0.08, 0.05, mat_idx=2)
        quader_bm(bm_kar, sx * (hw + 0.12), y_sp + 0.03, z_sp + 0.03, 0.16, 0.11, 0.10, mat_idx=0)

    # Türgriffe (4 Stück)
    z_gr = unterbau_st[5][3] - 0.12
    for sx in (-1, 1):
        for gy in (y_va + 0.95, y_ha - 0.65):
            quader_bm(bm_kar, sx * (hw + 0.01), gy, z_gr, 0.04, 0.16, 0.035, mat_idx=5)

    # Dachreling für Kombi und SUV
    if dachreling:
        y_r0 = kabine_st[1][0] * hl + 0.25
        y_r1 = kabine_st[-2][0] * hl - 0.15
        z_r = kabine_st[2][4] + 0.045
        for sx in (-1, 1):
            rx = sx * hw * 0.56
            box_minmax_bm(bm_kar, rx - 0.022, rx + 0.022, y_r0, y_r1, z_r, z_r + 0.04, mat_idx=5)
            for py in (y_r0 + 0.1, 0.5 * (y_r0 + y_r1), y_r1 - 0.1):
                box_minmax_bm(bm_kar, rx - 0.02, rx + 0.02, py - 0.04, py + 0.04, z_r - 0.06, z_r, mat_idx=2)

    # Dunkle SUV-Radlauf- & Schweller-Beplankung
    if suv_beplankung:
        for sx in (-1, 1):
            box_minmax_bm(bm_kar, sx * (hw - 0.08) - 0.03, sx * (hw - 0.08) + 0.03,
                          y_va + rad_r + 0.05, y_ha - rad_r - 0.05,
                          bodenfreiheit - 0.01, bodenfreiheit + 0.14, mat_idx=2)

    neues_mesh_objekt(
        f'{name}_karosserie', bm_kar, col,
        materialien=[mats[lack_key], mats['glas_auto'], mats['alu_dunkel'],
                     mats['emissiv_weiss'], mats['emissiv_rot'], mats['alu_silber'],
                     mats['fahrbahn_weiss']],
        smooth=True,
    )

    # --- D. 4 verknüpfte Räder (rad_* mit Ursprung exakt in der Radachse!) ---
    rad_master = _erstelle_rad_master(f'rad_vl_{name}', col, mats, radius=rad_r, breite=rad_b, speichen=5)
    rad_master.location = Vector((-spur_x, y_va, rad_r))
    instanz(f'rad_vr_{name}', rad_master, col, loc=(spur_x, y_va, rad_r), rot=(0, 0, math.pi))
    instanz(f'rad_hl_{name}', rad_master, col, loc=(-spur_x, y_ha, rad_r))
    instanz(f'rad_hr_{name}', rad_master, col, loc=(spur_x, y_ha, rad_r), rot=(0, 0, math.pi))

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 3. Gabelstapler (gelb-schwarz) ----------
def baue_gabelstapler(mats):
    """Gegengewichts-Gabelstapler (gelb-schwarz, Gabeln nach −Y, Hubmast, Schutzdach, 4 rad_*)."""
    col = stelle_sammlung_bereit('gabelstapler')

    # --- A. Fahrgestell, Gegengewicht, Kabine, Sitz, Hubmast & Gabeln ---
    bm = bmesh.new()
    # Schwarzes Grundchassis (Y = -0.75..+1.15, Z = 0,18..0,58)
    box_minmax_bm(bm, -0.56, 0.56, -0.75, 1.05, 0.18, 0.56, mat_idx=1)
    # Gelber seitlicher Aufbau & Motorhaube (Z = 0,56..1,05)
    box_minmax_bm(bm, -0.58, 0.58, -0.45, 1.05, 0.54, 1.02, mat_idx=0)
    # Abgerundetes gelbes Gegengewicht hinten (+Y = 0,85..1,35, Z = 0,24..1,08)
    gg_st = [(0.75, 0.58, 1.02), (1.05, 0.56, 1.08), (1.28, 0.44, 1.05), (1.38, 0.28, 0.96)]
    gg_r = []
    for yp, rx, zt in gg_st:
        gg_r.append([
            Vector((-rx, yp, 0.24)), Vector((-rx, yp, zt - 0.14)), Vector((-rx * 0.72, yp, zt)),
            Vector((rx * 0.72, yp, zt)), Vector((rx, yp, zt - 0.14)), Vector((rx, yp, 0.24)),
        ])
    loft_ringe_bm(bm, gg_r, deckel_unten=True, deckel_oben=True, mat_idx=0)
    # Gelbe Radkästen / Fußraum-Ausschnitt vorn
    box_minmax_bm(bm, -0.58, 0.58, -0.78, -0.35, 0.52, 0.88, mat_idx=0)
    # Schwarzer Fahrersitz, Lenksäule & Lenkrad
    box_minmax_bm(bm, -0.24, 0.24, -0.05, 0.42, 1.02, 1.14, mat_idx=2)
    box_minmax_bm(bm, -0.22, 0.22, 0.34, 0.44, 1.14, 1.62, mat_idx=2)
    zylinder_bm(bm, 0.0, -0.32, 1.12, 0.045, 0.038, 0.58, seg=10, mat_idx=1, rot=(math.radians(-18), 0, 0))
    zylinder_bm(bm, 0.0, -0.24, 1.38, 0.17, 0.17, 0.035, seg=16, mat_idx=2, rot=(math.radians(-18), 0, 0))
    # Zwei Hydraulik-Steuerhebel rechts neben Lenksäule
    for hx in (0.16, 0.24):
        zylinder_bm(bm, hx, -0.34, 1.16, 0.012, 0.012, 0.28, seg=6, mat_idx=1)

    # Schwarzer Überroll-Schutzkäfig (ROPS, 4 Rohrsäulen + Gitterdach Z = 2,12 m)
    for sx in (-0.50, 0.50):
        # Vordere Säule (schräg nach oben hinten)
        mat_v = (Matrix.Translation((sx, -0.44, 1.48))
                 @ Matrix.Rotation(math.radians(-14), 4, 'X')
                 @ Matrix.Diagonal((0.065, 0.065, 1.30, 1.0)))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_v)
        for f in bm.faces:
            if all(v in set(res['verts']) for v in f.verts):
                f.material_index = 1
        # Hintere Säule
        box_minmax_bm(bm, sx - 0.035, sx + 0.035, 0.72, 0.79, 1.00, 2.12, mat_idx=1)
        # Längsholm oben
        box_minmax_bm(bm, sx - 0.035, sx + 0.035, -0.32, 0.80, 2.06, 2.13, mat_idx=1)
    # Dach-Querstreben (Schutzgitter)
    for dy in (-0.28, -0.06, 0.16, 0.38, 0.60, 0.76):
        box_minmax_bm(bm, -0.52, 0.52, dy - 0.025, dy + 0.025, 2.07, 2.12, mat_idx=1)
    # Gelbe Rundumleuchte oben hinten + Front-Arbeitsscheinwerfer
    zylinder_bm(bm, 0.0, 0.74, 2.22, 0.065, 0.055, 0.16, seg=12, mat_idx=4)
    for sx in (-0.42, 0.42):
        box_minmax_bm(bm, sx - 0.055, sx + 0.055, -0.44, -0.36, 1.88, 1.98, mat_idx=5)

    # Zweistufiger schwarzer Hubmast vorn (Y = -0.96..-0.76, H = 2,25 m) + Hydraulikzylinder
    for sx in (-0.34, 0.34):
        box_minmax_bm(bm, sx - 0.065, sx + 0.065, -0.94, -0.78, 0.18, 2.26, mat_idx=1)
        box_minmax_bm(bm, sx - 0.04, sx + 0.04, -0.98, -0.88, 0.25, 2.18, mat_idx=1)
    # Quertraversen im Mast
    for mz in (0.45, 1.35, 2.18):
        box_minmax_bm(bm, -0.34, 0.34, -0.92, -0.80, mz - 0.04, mz + 0.04, mat_idx=1)
    # Mittlerer verchromter Hubzylinder
    zylinder_bm(bm, 0.0, -0.86, 1.10, 0.045, 0.045, 1.75, seg=10, mat_idx=1)
    zylinder_bm(bm, 0.0, -0.86, 1.65, 0.028, 0.028, 0.90, seg=10, mat_idx=3)

    # Gabelträger + Lastschutzgitter + 2 geschmiedete Gabelzinken nach −Y (1,15 m lang!)
    box_minmax_bm(bm, -0.52, 0.52, -1.04, -0.94, 0.18, 0.62, mat_idx=1)
    for gx in (-0.44, -0.22, 0.0, 0.22, 0.44):
        box_minmax_bm(bm, gx - 0.015, gx + 0.015, -1.02, -0.97, 0.62, 1.15, mat_idx=1)
    box_minmax_bm(bm, -0.52, 0.52, -1.03, -0.96, 1.12, 1.17, mat_idx=1)
    # 2 Gabelzinken (B 0,12 × L 1,15 m, nach vorn leicht verjüngt auf Z = 0,08..0,13 m)
    for fx in (-0.28, 0.28):
        box_minmax_bm(bm, fx - 0.055, fx + 0.055, -1.10, -1.00, 0.08, 0.60, mat_idx=1)
        # Schräg verjüngte Gabelspitze
        g_r = [
            [Vector((fx - 0.055, -1.04, 0.08)), Vector((fx + 0.055, -1.04, 0.08)),
             Vector((fx + 0.055, -1.04, 0.135)), Vector((fx - 0.055, -1.04, 0.135))],
            [Vector((fx - 0.055, -1.85, 0.08)), Vector((fx + 0.055, -1.85, 0.08)),
             Vector((fx + 0.055, -1.85, 0.125)), Vector((fx - 0.055, -1.85, 0.125))],
            [Vector((fx - 0.048, -2.18, 0.08)), Vector((fx + 0.048, -2.18, 0.08)),
             Vector((fx + 0.048, -2.18, 0.098)), Vector((fx - 0.048, -2.18, 0.098))],
        ]
        loft_ringe_bm(bm, g_r, deckel_unten=True, deckel_oben=True, mat_idx=1)

    neues_mesh_objekt(
        'gabelstapler_aufbau', bm, col,
        materialien=[mats['stapler_gelb'], mats['alu_dunkel'], mats['gummi_schwarz'],
                     mats['chrom'], mats['emissiv_gelb'], mats['emissiv_weiss']],
        bevel=0.012, bevel_seg=1,
    )

    # --- B. 4 Vollgummi-Industrieräder (vorn größer Ø 0,66 m, hinten kleiner Ø 0,50 m) ---
    r_v, b_v = 0.33, 0.22
    r_h, b_h = 0.25, 0.17
    rad_v = _erstelle_rad_master('rad_vl_stapler', col, mats, radius=r_v, breite=b_v, speichen=6, felge_key='stapler_gelb')
    rad_v.location = Vector((-0.56, -0.52, r_v))
    instanz('rad_vr_stapler', rad_v, col, loc=(0.56, -0.52, r_v), rot=(0, 0, math.pi))

    rad_h = _erstelle_rad_master('rad_hl_stapler', col, mats, radius=r_h, breite=b_h, speichen=5, felge_key='stapler_gelb')
    rad_h.location = Vector((-0.50, 0.88, r_h))
    instanz('rad_hr_stapler', rad_h, col, loc=(0.50, 0.88, r_h), rot=(0, 0, math.pi))

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 4. Menschen für Maßstab (mensch_1..6, schlicht aber realistisch proportioniert) ----------
def _glied_loft_bm(bm, p0, p1, r0x, r0y, r1x, r1y, seg=10, mat_idx=0, mittel_bauch=1.0):
    """Verbindet zwei Gelenkpunkte p0->p1 mit einer glatten elliptischen Gliedmaße."""
    d = p1 - p0
    if d.length < 1e-4:
        return
    t = d.normalized()
    ref = Vector((1, 0, 0)) if abs(t.x) < 0.85 else Vector((0, 1, 0))
    u = t.cross(ref).normalized()
    v = t.cross(u).normalized()
    # 4 Stationen für organische Muskel-/Kleidungs-Rundung
    ringe = []
    for frac, bauch in ((0.0, 0.96), (0.28, mittel_bauch), (0.72, 0.98), (1.0, 0.94)):
        c = p0.lerp(p1, frac)
        rx = (r0x * (1 - frac) + r1x * frac) * bauch
        ry = (r0y * (1 - frac) + r1y * frac) * bauch
        ringe.append([c + u * (math.cos(math.tau * k / seg) * rx)
                        + v * (math.sin(math.tau * k / seg) * ry) for k in range(seg)])
    loft_ringe_bm(bm, ringe, deckel_unten=True, deckel_oben=True, mat_idx=mat_idx)


def baue_mensch(name, mats, groesse, schulter_b, hueft_b,
                pose='stehen', mat_jacke='kleidung_navy', mat_hose='kleidung_anthrazit',
                mat_haut='haut_1', mat_haar='haar_dunkel',
                warnweste=False, aktenkoffer=False, tablet=False, langer_mantel=False):
    """Baut eine realistisch proportionierte Architektur-Maßstabsfigur (Front −Y, Z = 0, ≤ 6 000 Dreiecke)."""
    col = stelle_sammlung_bereit(name)
    bm = bmesh.new()
    s = groesse / 1.78  # Normierungsfaktor auf 1,78 m Standardgröße

    # Material-Indizes:
    # 0 = Jacke/Oberteil, 1 = Hose, 2 = Haut, 3 = Haar, 4 = Schuhe/Gummi, 5 = Akzent (Warnweste/Hemd/Prop)
    akzent_mat = mats['kleidung_warnweste'] if warnweste else mats['kleidung_weiss']

    # Anatomische Höhen-Stationen (Z)
    z_kn = 0.08 * s       # Knöchel
    z_knie = 0.49 * s     # Knie
    z_hueft = 0.91 * s    # Hüftgelenk
    z_taille = 1.07 * s   # Taille
    z_brust = 1.32 * s    # Brust
    z_schult = 1.45 * s   # Schulter
    z_hals = 1.54 * s     # Halsansatz
    z_kopf = 1.66 * s     # Kopfmitte

    # Pose-Parameter (Schritt in Y-Richtung, Front = −Y)
    if pose == 'gehen':
        # Linkes Bein vorn (-Y), rechtes Bein hinten (+Y), gegenläufiger Armschwung
        l_fuss = Vector((-0.095 * s, -0.22 * s, z_kn))
        r_fuss = Vector((0.095 * s, 0.21 * s, z_kn + 0.02 * s))
        l_knie = Vector((-0.095 * s, -0.12 * s, z_knie))
        r_knie = Vector((0.095 * s, 0.09 * s, z_knie))
        l_ellb = Vector((-schulter_b * 0.56, 0.09 * s, 1.12 * s))
        l_hand = Vector((-schulter_b * 0.54, 0.16 * s, 0.86 * s))
        r_ellb = Vector((schulter_b * 0.56, -0.09 * s, 1.12 * s))
        r_hand = Vector((schulter_b * 0.52, -0.22 * s, 0.90 * s))
    elif pose == 'gespraech':
        l_fuss = Vector((-0.105 * s, -0.04 * s, z_kn))
        r_fuss = Vector((0.11 * s, 0.05 * s, z_kn))
        l_knie = Vector((-0.10 * s, -0.02 * s, z_knie))
        r_knie = Vector((0.105 * s, 0.02 * s, z_knie))
        l_ellb = Vector((-schulter_b * 0.58, -0.02 * s, 1.13 * s))
        l_hand = Vector((-schulter_b * 0.40, -0.20 * s, 1.06 * s))
        r_ellb = Vector((schulter_b * 0.56, 0.03 * s, 1.12 * s))
        r_hand = Vector((schulter_b * 0.52, -0.02 * s, 0.85 * s))
    else:  # 'stehen'
        l_fuss = Vector((-0.095 * s, -0.03 * s, z_kn))
        r_fuss = Vector((0.10 * s, 0.02 * s, z_kn))
        l_knie = Vector((-0.095 * s, -0.01 * s, z_knie))
        r_knie = Vector((0.098 * s, 0.01 * s, z_knie))
        if tablet:
            l_ellb = Vector((-schulter_b * 0.56, -0.04 * s, 1.13 * s))
            l_hand = Vector((-0.12 * s, -0.28 * s, 1.08 * s))
            r_ellb = Vector((schulter_b * 0.56, -0.04 * s, 1.13 * s))
            r_hand = Vector((0.12 * s, -0.28 * s, 1.08 * s))
        else:
            l_ellb = Vector((-schulter_b * 0.55, 0.02 * s, 1.12 * s))
            l_hand = Vector((-schulter_b * 0.52, -0.02 * s, 0.84 * s))
            r_ellb = Vector((schulter_b * 0.55, 0.02 * s, 1.12 * s))
            r_hand = Vector((schulter_b * 0.52, -0.02 * s, 0.84 * s))

    # --- A. Schuhe (flach auf Z = 0, leicht abgerundete Spitze nach -Y) ---
    for fp in (l_fuss, r_fuss):
        fx, fy = fp.x, fp.y
        s_ringe = [
            [Vector((fx - 0.042 * s, fy + 0.055 * s, 0.0)), Vector((fx + 0.042 * s, fy + 0.055 * s, 0.0)),
             Vector((fx + 0.042 * s, fy + 0.055 * s, 0.08 * s)), Vector((fx - 0.042 * s, fy + 0.055 * s, 0.08 * s))],
            [Vector((fx - 0.048 * s, fy - 0.075 * s, 0.0)), Vector((fx + 0.048 * s, fy - 0.075 * s, 0.0)),
             Vector((fx + 0.046 * s, fy - 0.075 * s, 0.068 * s)), Vector((fx - 0.046 * s, fy - 0.075 * s, 0.068 * s))],
            [Vector((fx - 0.036 * s, fy - 0.175 * s, 0.0)), Vector((fx + 0.036 * s, fy - 0.175 * s, 0.0)),
             Vector((fx + 0.032 * s, fy - 0.175 * s, 0.035 * s)), Vector((fx - 0.032 * s, fy - 0.175 * s, 0.035 * s))],
        ]
        loft_ringe_bm(bm, s_ringe, deckel_unten=True, deckel_oben=True, mat_idx=4)

    # --- B. Beine (Oberschenkel & Unterschenkel, Hose) ---
    l_hueft = Vector((-hueft_b * 0.27, 0.0, z_hueft))
    r_hueft = Vector((hueft_b * 0.27, 0.0, z_hueft))
    _glied_loft_bm(bm, l_hueft, l_knie, 0.082 * s, 0.086 * s, 0.064 * s, 0.066 * s, seg=10, mat_idx=1)
    _glied_loft_bm(bm, r_hueft, r_knie, 0.082 * s, 0.086 * s, 0.064 * s, 0.066 * s, seg=10, mat_idx=1)
    _glied_loft_bm(bm, l_knie, l_fuss, 0.062 * s, 0.064 * s, 0.048 * s, 0.050 * s, seg=10, mat_idx=1, mittel_bauch=1.06)
    _glied_loft_bm(bm, r_knie, r_fuss, 0.062 * s, 0.064 * s, 0.048 * s, 0.050 * s, seg=10, mat_idx=1, mittel_bauch=1.06)

    # --- C. Becken & Oberkörper (geschneiderte Jacken-/Mantel-Kontur) ---
    # 7 anatomische Querschnitte von Hüfte (oder Knie bei Mantel) bis Halsansatz
    t_stationen = [
        (0.84 * s if not langer_mantel else 0.62 * s, hueft_b * 0.50, 0.115 * s, 1 if not langer_mantel else 0),
        (z_hueft,  hueft_b * 0.52, 0.122 * s, 0),
        (z_taille, hueft_b * 0.45, 0.110 * s, 0),
        (1.22 * s, schulter_b * 0.44, 0.128 * s, 0),
        (z_brust,  schulter_b * 0.49, 0.132 * s, 0),
        (z_schult, schulter_b * 0.50, 0.105 * s, 0),
        (z_hals,   0.072 * s,         0.068 * s, 0),
    ]
    seg_t = 14
    t_ringe = []
    for (zt, rx, ry, _) in t_stationen:
        t_ringe.append([Vector((math.cos(math.tau * k / seg_t) * rx,
                                math.sin(math.tau * k / seg_t) * ry, zt)) for k in range(seg_t)])
    vt = [[bm.verts.new(p) for p in r] for r in t_ringe]
    for i in range(len(vt) - 1):
        r0, r1 = vt[i], vt[i + 1]
        m_id = 5 if (warnweste and 1 <= i <= 4) else t_stationen[i][3]
        for j in range(seg_t):
            jn = (j + 1) % seg_t
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            f.material_index = m_id
            f.smooth = True
    bm.faces.new(list(reversed(vt[0]))).material_index = t_stationen[0][3]
    bm.faces.new(vt[-1]).material_index = 0

    # Dezenter Hemd-/Kragen-Einsatz vorn (-Y)
    if not warnweste:
        box_minmax_bm(bm, -0.055 * s, 0.055 * s, -0.132 * s, -0.08 * s, 1.32 * s, 1.50 * s, mat_idx=5)

    # --- D. Hals, Kopf & Haar-Volumen (schlichte Architekturfigur ohne Comic-Gesicht) ---
    _glied_loft_bm(bm, Vector((0, 0, z_hals - 0.02 * s)), Vector((0, 0, z_kopf - 0.07 * s)),
                   0.052 * s, 0.052 * s, 0.048 * s, 0.050 * s, seg=10, mat_idx=2)
    # Glatter ovaler Kopf
    res_k = bmesh.ops.create_uvsphere(
        bm, u_segments=14, v_segments=10, radius=1.0,
        matrix=Matrix.Translation((0.0, -0.008 * s, z_kopf))
        @ Matrix.Diagonal((0.086 * s, 0.102 * s, 0.116 * s, 1.0)),
    )
    kv = set(res_k['verts'])
    for f in bm.faces:
        if all(v in kv for v in f.verts):
            # Ober- und Rückseite des Kopfes leicht als Haar-Kappe einfärben
            fc = f.calc_center_median()
            ist_haar = (fc.z > z_kopf + 0.032 * s) or (fc.y > 0.015 * s and fc.z > z_kopf - 0.05 * s)
            f.material_index = 3 if ist_haar else 2
            f.smooth = True

    # --- E. Arme & Hände ---
    l_sch = Vector((-schulter_b * 0.47, 0.0, z_schult - 0.04 * s))
    r_sch = Vector((schulter_b * 0.47, 0.0, z_schult - 0.04 * s))
    _glied_loft_bm(bm, l_sch, l_ellb, 0.056 * s, 0.056 * s, 0.046 * s, 0.046 * s, seg=8, mat_idx=0)
    _glied_loft_bm(bm, r_sch, r_ellb, 0.056 * s, 0.056 * s, 0.046 * s, 0.046 * s, seg=8, mat_idx=0)
    _glied_loft_bm(bm, l_ellb, l_hand, 0.045 * s, 0.045 * s, 0.036 * s, 0.036 * s, seg=8, mat_idx=0)
    _glied_loft_bm(bm, r_ellb, r_hand, 0.045 * s, 0.045 * s, 0.036 * s, 0.036 * s, seg=8, mat_idx=0)
    # Hände (Haut)
    for hp in (l_hand, r_hand):
        res_h = bmesh.ops.create_icosphere(
            bm, subdivisions=1, radius=0.042 * s,
            matrix=Matrix.Translation(hp + Vector((0, 0, -0.035 * s)))
            @ Matrix.Diagonal((0.8, 0.9, 1.3, 1.0)),
        )
        hv = set(res_h['verts'])
        for f in bm.faces:
            if all(v in hv for v in f.verts):
                f.material_index = 2
                f.smooth = True

    # Optionale dezente Requisiten (Aktentasche / Klemmbrett-Tablet)
    if aktenkoffer:
        box_minmax_bm(bm, l_hand.x - 0.06, l_hand.x + 0.04,
                      l_hand.y - 0.20, l_hand.y + 0.20,
                      l_hand.z - 0.34, l_hand.z - 0.04, mat_idx=4)
    if tablet:
        mat_tab = (Matrix.Translation((0.0, -0.31 * s, 1.07 * s))
                   @ Matrix.Rotation(math.radians(28), 4, 'X')
                   @ Matrix.Diagonal((0.28, 0.21, 0.018, 1.0)))
        res_t = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_tab)
        tv = set(res_t['verts'])
        for f in bm.faces:
            if all(v in tv for v in f.verts):
                f.material_index = 4

    neues_mesh_objekt(
        f'{name}_figur', bm, col,
        materialien=[mats[mat_jacke], mats[mat_hose], mats[mat_haut],
                     mats[mat_haar], mats['alu_dunkel'], akzent_mat],
        smooth=True,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_alle_fahrzeuge_und_menschen(mats):
    """Erstellt pkw_1..4, gabelstapler und mensch_1..6."""
    # --- PKW 1: Limousine (dunkelblau, 4,76 × 1,86 × 1,44 m) ---
    baue_pkw(
        'pkw_1', mats, lack_key='autolack_blau',
        laenge=4.76, breite=1.86, bodenfreiheit=0.17,
        rad_r=0.33, rad_b=0.22, radstand_f=0.59,
        unterbau_st=[
            (-1.00, 0.80, 0.08, 0.64, 0.86),
            (-0.92, 0.94, 0.02, 0.74, 0.90),
            (-0.66, 1.00, 0.00, 0.82, 0.90),
            (-0.36, 1.00, 0.00, 0.91, 0.88),
            (0.00,  1.00, 0.00, 0.93, 0.88),
            (0.45,  1.00, 0.00, 0.95, 0.88),
            (0.76,  0.98, 0.02, 0.97, 0.88),
            (0.95,  0.92, 0.06, 0.94, 0.86),
            (1.00,  0.80, 0.11, 0.84, 0.84),
        ],
        kabine_st=[
            (-0.36, 0.84, 0.72, 0.89, 1.12),   # Windschutzscheibe Ansatz
            (-0.14, 0.84, 0.68, 0.91, 1.43),   # Dach vorn
            (0.18,  0.84, 0.68, 0.92, 1.44),   # Dach Mitte
            (0.44,  0.82, 0.65, 0.93, 1.38),   # Dach hinten (Limousine fällt früh ab)
            (0.68,  0.80, 0.68, 0.95, 1.02),   # Heckscheibe endet vor Kofferraum
        ],
    )

    # --- PKW 2: Kombi (silber, 4,82 × 1,86 × 1,48 m, langes Dach + Dachreling) ---
    baue_pkw(
        'pkw_2', mats, lack_key='autolack_silber',
        laenge=4.82, breite=1.86, bodenfreiheit=0.17,
        rad_r=0.33, rad_b=0.22, radstand_f=0.59,
        dachreling=True,
        unterbau_st=[
            (-1.00, 0.82, 0.08, 0.66, 0.86),
            (-0.92, 0.95, 0.02, 0.76, 0.90),
            (-0.66, 1.00, 0.00, 0.84, 0.90),
            (-0.36, 1.00, 0.00, 0.92, 0.88),
            (0.05,  1.00, 0.00, 0.94, 0.88),
            (0.55,  1.00, 0.00, 0.96, 0.88),
            (0.84,  0.96, 0.02, 0.96, 0.88),
            (0.96,  0.90, 0.06, 0.93, 0.86),
            (1.00,  0.80, 0.11, 0.84, 0.84),
        ],
        kabine_st=[
            (-0.36, 0.84, 0.72, 0.90, 1.14),
            (-0.14, 0.84, 0.68, 0.92, 1.46),
            (0.28,  0.84, 0.68, 0.93, 1.48),
            (0.74,  0.82, 0.66, 0.94, 1.43),   # langgezogenes Kombi-Dach!
            (0.94,  0.80, 0.68, 0.94, 1.02),
        ],
    )

    # --- PKW 3: SUV (schwarz, 4,68 × 1,94 × 1,69 m, höher, größere Räder, Beplankung + Reling) ---
    baue_pkw(
        'pkw_3', mats, lack_key='autolack_schwarz',
        laenge=4.68, breite=1.94, bodenfreiheit=0.24,
        rad_r=0.38, rad_b=0.25, radstand_f=0.58,
        dachreling=True, suv_beplankung=True,
        unterbau_st=[
            (-1.00, 0.84, 0.09, 0.82, 0.88),
            (-0.92, 0.96, 0.02, 0.92, 0.90),
            (-0.64, 1.00, 0.00, 1.00, 0.90),
            (-0.34, 1.00, 0.00, 1.08, 0.89),
            (0.05,  1.00, 0.00, 1.10, 0.89),
            (0.55,  1.00, 0.00, 1.12, 0.89),
            (0.84,  0.96, 0.02, 1.12, 0.88),
            (0.96,  0.90, 0.06, 1.08, 0.86),
            (1.00,  0.82, 0.12, 0.96, 0.84),
        ],
        kabine_st=[
            (-0.34, 0.85, 0.73, 1.06, 1.32),
            (-0.12, 0.85, 0.70, 1.08, 1.67),
            (0.28,  0.85, 0.70, 1.10, 1.69),
            (0.72,  0.83, 0.68, 1.10, 1.64),
            (0.94,  0.81, 0.70, 1.09, 1.20),
        ],
    )

    # --- PKW 4: Kleinwagen (weiß, 4,02 × 1,76 × 1,46 m, kompakter Schrägheck-Hatchback) ---
    baue_pkw(
        'pkw_4', mats, lack_key='autolack_weiss',
        laenge=4.02, breite=1.76, bodenfreiheit=0.16,
        rad_r=0.31, rad_b=0.20, radstand_f=0.62,
        unterbau_st=[
            (-1.00, 0.80, 0.08, 0.64, 0.86),
            (-0.91, 0.94, 0.02, 0.74, 0.90),
            (-0.62, 1.00, 0.00, 0.84, 0.90),
            (-0.32, 1.00, 0.00, 0.92, 0.88),
            (0.10,  1.00, 0.00, 0.94, 0.88),
            (0.62,  0.99, 0.00, 0.96, 0.88),
            (0.88,  0.94, 0.03, 0.95, 0.86),
            (0.97,  0.88, 0.06, 0.90, 0.84),
            (1.00,  0.78, 0.10, 0.82, 0.82),
        ],
        kabine_st=[
            (-0.34, 0.84, 0.72, 0.90, 1.14),
            (-0.08, 0.84, 0.68, 0.92, 1.45),
            (0.32,  0.84, 0.68, 0.94, 1.46),
            (0.72,  0.82, 0.66, 0.94, 1.40),
            (0.94,  0.80, 0.68, 0.94, 1.02),
        ],
    )

    # --- Gabelstapler (gelb-schwarz) ---
    baue_gabelstapler(mats)

    # --- 6 Menschen (Arbeitskleidung / Büro / Klinik, stehend & gehend) ---
    baue_mensch('mensch_1', mats, groesse=1.81, schulter_b=0.45, hueft_b=0.35,
                pose='stehen', mat_jacke='schaefer_blau', mat_hose='kleidung_anthrazit',
                mat_haut='haut_1', mat_haar='haar_dunkel', tablet=True)
    baue_mensch('mensch_2', mats, groesse=1.79, schulter_b=0.44, hueft_b=0.34,
                pose='gehen', mat_jacke='kleidung_navy', mat_hose='kleidung_grau',
                mat_haut='haut_2', mat_haar='haar_braun', aktenkoffer=True)
    baue_mensch('mensch_3', mats, groesse=1.69, schulter_b=0.38, hueft_b=0.36,
                pose='stehen', mat_jacke='kleidung_anthrazit', mat_hose='kleidung_navy',
                mat_haut='haut_1', mat_haar='haar_blond')
    baue_mensch('mensch_4', mats, groesse=1.80, schulter_b=0.46, hueft_b=0.36,
                pose='gehen', mat_jacke='kleidung_anthrazit', mat_hose='kleidung_anthrazit',
                mat_haut='haut_2', mat_haar='haar_dunkel', warnweste=True)
    baue_mensch('mensch_5', mats, groesse=1.76, schulter_b=0.43, hueft_b=0.34,
                pose='gespraech', mat_jacke='kleidung_petrol', mat_hose='kleidung_chino',
                mat_haut='haut_1', mat_haar='haar_braun')
    baue_mensch('mensch_6', mats, groesse=1.72, schulter_b=0.39, hueft_b=0.36,
                pose='gehen', mat_jacke='kleidung_weiss', mat_hose='kleidung_navy',
                mat_haut='haut_1', mat_haar='haar_dunkel', langer_mantel=True)
