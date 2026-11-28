# =====================================================================
# SCHÄFER Produktwelt – Wohnhäuser (Siegerland), Schule, Straßen-Teile, Windrad, Brücke
# ---------------------------------------------------------------------
# Inhalt
#   1. Fenster- & Dachgauben-Hilfen für Wohnhäuser
#   2. Siegerländer Wohnhäuser (wohnhaus_1..4: Schieferdach, Fachwerk, Mehrfamilienhaus)
#   3. Schule mit 2 Geschossen, Flachdach und Turnhalle (schule)
#   4. Straßen-Ausstattung (strasse_teile: Laterne, Ampel, Haltestelle, Bank, Leitplanke 10 m, Schild)
#   5. Windenergieanlage 3 MW (windrad: Nabenhöhe 120 m, Rotor Ø 120 m als Objekt 'rotor')
#   6. Beton-Straßenbrücke (bruecke: 40 m Spannweite, 2 Fahrspuren + Gehweg)
# =====================================================================
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from _werkzeug import (
    stelle_sammlung_bereit,
    leeres_objekt,
    neues_mesh_objekt,
    instanz,
    quader_bm,
    box_minmax_bm,
    zylinder_bm,
    prisma_dach_bm,
    giebel_dreieck_bm,
    loft_ringe_bm,
    zentriere_sammlung_auf_boden,
)
from _gebaeude import _lade_sammlung_kompakt_master, _erstelle_netzwerkrack, PRODUKTE_REAL_BLEND, RZ_BLEND


# ---------- 1. Hilfen für Wohnhaus-Fenster & Gauben ----------
def _fenster_einsetzen_bm(bm, cx, cy, cz, breite, hoehe, normale_achse='-Y',
                          mat_rahmen=2, mat_glas=3, mat_bank=4,
                          mit_sprossen=False, mit_laeden=False, mat_laden=5):
    """Fügt ein plastisches Fenster mit Rahmen, Glas, Sohlbank (und optional Läden/Sprossen) ein."""
    t_r = 0.12
    rb = 0.075
    if normale_achse in ('-Y', '+Y'):
        s = -1.0 if normale_achse == '-Y' else 1.0
        # Rahmen 4 Seiten
        box_minmax_bm(bm, cx - breite * 0.5, cx + breite * 0.5, cy, cy + s * t_r,
                      cz - hoehe * 0.5, cz - hoehe * 0.5 + rb, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx - breite * 0.5, cx + breite * 0.5, cy, cy + s * t_r,
                      cz + hoehe * 0.5 - rb, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx - breite * 0.5, cx - breite * 0.5 + rb, cy, cy + s * t_r,
                      cz - hoehe * 0.5, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx + breite * 0.5 - rb, cx + breite * 0.5, cy, cy + s * t_r,
                      cz - hoehe * 0.5, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        # Mittelpfosten
        box_minmax_bm(bm, cx - 0.025, cx + 0.025, cy, cy + s * t_r * 0.9,
                      cz - hoehe * 0.5 + rb, cz + hoehe * 0.5 - rb, mat_idx=mat_rahmen)
        if mit_sprossen:
            box_minmax_bm(bm, cx - breite * 0.5 + rb, cx + breite * 0.5 - rb,
                          cy, cy + s * t_r * 0.8, cz - 0.02, cz + 0.02, mat_idx=mat_rahmen)
        # Glasscheibe
        box_minmax_bm(bm, cx - breite * 0.5 + rb * 0.8, cx + breite * 0.5 - rb * 0.8,
                      cy + s * 0.02, cy + s * 0.06, cz - hoehe * 0.5 + rb * 0.8, cz + hoehe * 0.5 - rb * 0.8,
                      mat_idx=mat_glas)
        # Fensterbank
        box_minmax_bm(bm, cx - breite * 0.5 - 0.06, cx + breite * 0.5 + 0.06,
                      cy, cy + s * 0.18, cz - hoehe * 0.5 - 0.06, cz - hoehe * 0.5 + 0.01, mat_idx=mat_bank)
        if mit_laeden:
            lb = breite * 0.44
            for seite_x in (-1, 1):
                lx = cx + seite_x * (breite * 0.5 + lb * 0.5 + 0.03)
                box_minmax_bm(bm, lx - lb * 0.5, lx + lb * 0.5, cy + s * 0.02, cy + s * 0.07,
                              cz - hoehe * 0.5 + 0.02, cz + hoehe * 0.5 - 0.02, mat_idx=mat_laden)
    else:
        s = -1.0 if normale_achse == '-X' else 1.0
        box_minmax_bm(bm, cx, cx + s * t_r, cy - breite * 0.5, cy + breite * 0.5,
                      cz - hoehe * 0.5, cz - hoehe * 0.5 + rb, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx, cx + s * t_r, cy - breite * 0.5, cy + breite * 0.5,
                      cz + hoehe * 0.5 - rb, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx, cx + s * t_r, cy - breite * 0.5, cy - breite * 0.5 + rb,
                      cz - hoehe * 0.5, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx, cx + s * t_r, cy + breite * 0.5 - rb, cy + breite * 0.5,
                      cz - hoehe * 0.5, cz + hoehe * 0.5, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx, cx + s * t_r * 0.9, cy - 0.025, cy + 0.025,
                      cz - hoehe * 0.5 + rb, cz + hoehe * 0.5 - rb, mat_idx=mat_rahmen)
        box_minmax_bm(bm, cx + s * 0.02, cx + s * 0.06,
                      cy - breite * 0.5 + rb * 0.8, cy + breite * 0.5 - rb * 0.8,
                      cz - hoehe * 0.5 + rb * 0.8, cz + hoehe * 0.5 - rb * 0.8, mat_idx=mat_glas)
        box_minmax_bm(bm, cx, cx + s * 0.18, cy - breite * 0.5 - 0.06, cy + breite * 0.5 + 0.06,
                      cz - hoehe * 0.5 - 0.06, cz - hoehe * 0.5 + 0.01, mat_idx=mat_bank)


# ---------- 2. Siegerländer Wohnhäuser (wohnhaus_1..4) ----------
def baue_wohnhaus_1(mats):
    """Klassisches Siegerländer Einfamilienhaus (~11×9 m): weiße Wände, steiles Schieferdach + Schiefergiebel, Gaube."""
    col = stelle_sammlung_bereit('wohnhaus_1')
    bm = bmesh.new()
    bx, by = 10.8, 8.8
    hx, hy = bx * 0.5, by * 0.5
    z_sockel = 0.55
    z_traufe = 5.45
    first_h = 3.95  # steile ~42° Siegerland-Dachneigung

    # Naturstein-Sockel & weißer Hauptkörper
    box_minmax_bm(bm, -hx - 0.08, hx + 0.08, -hy - 0.08, hy + 0.08, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -hx, hx, -hy, hy, z_sockel, z_traufe, mat_idx=0)
    # Typischer Siegerländer Schieferbehang an den beiden Giebeldreiecken (-X und +X)
    giebel_dreieck_bm(bm, -hx + 0.18, 0.0, z_traufe, by, first_h, dicke=0.38, achse='X', mat_idx=1)
    giebel_dreieck_bm(bm, hx - 0.18, 0.0, z_traufe, by, first_h, dicke=0.38, achse='X', mat_idx=1)
    # Weißer Innenkern im Dachgeschoss
    giebel_dreieck_bm(bm, 0.0, 0.0, z_traufe, by - 0.25, first_h - 0.15, dicke=bx - 0.65, achse='X', mat_idx=0)
    # Dunkelgraues Schiefer-Satteldach
    prisma_dach_bm(bm, 0.0, 0.0, z_traufe, bx, by, first_h, ueberstand_x=0.55, ueberstand_y=0.55,
                   dicke=0.22, achse='X', mat_idx=1)
    # Firstziegel / Blechfirst + Schornstein (Schiefer verkleidet)
    box_minmax_bm(bm, -hx - 0.58, hx + 0.58, -0.14, 0.14, z_traufe + first_h + 0.14, z_traufe + first_h + 0.32, mat_idx=1)
    box_minmax_bm(bm, 2.2, 3.0, 0.8, 1.6, z_traufe + 2.2, z_traufe + first_h + 0.95, mat_idx=1)
    box_minmax_bm(bm, 2.12, 3.08, 0.72, 1.68, z_traufe + first_h + 0.95, z_traufe + first_h + 1.06, mat_idx=2)

    # Schleppgaube auf der Südseite (-Y)
    box_minmax_bm(bm, -2.0, 2.0, -3.5, -0.8, z_traufe + 0.55, z_traufe + 2.25, mat_idx=0)
    box_minmax_bm(bm, -2.18, 2.18, -3.72, -0.6, z_traufe + 2.20, z_traufe + 2.42, mat_idx=1)
    _fenster_einsetzen_bm(bm, -0.85, -3.5, z_traufe + 1.45, 1.15, 1.10, '-Y', 2, 3, 2)
    _fenster_einsetzen_bm(bm, 0.85, -3.5, z_traufe + 1.45, 1.15, 1.10, '-Y', 2, 3, 2)

    # Haustür + Treppe + Vordach an -Y Front
    box_minmax_bm(bm, -0.85, 0.85, -hy - 1.3, -hy, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -0.85, 0.85, -hy - 1.8, -hy - 1.25, 0.0, z_sockel * 0.5, mat_idx=4)
    box_minmax_bm(bm, -0.62, 0.62, -hy - 0.06, -hy + 0.06, z_sockel, z_sockel + 2.18, mat_idx=5)
    box_minmax_bm(bm, -1.25, 1.25, -hy - 1.35, -hy, z_sockel + 2.30, z_sockel + 2.46, mat_idx=1)

    # Fenster EG & OG rundum
    for fx in (-3.4, 3.2):
        _fenster_einsetzen_bm(bm, fx, -hy, 1.95, 1.45, 1.45, '-Y', 2, 3, 2)
    for fx in (-3.4, 0.0, 3.4):
        _fenster_einsetzen_bm(bm, fx, -hy, 4.15, 1.35, 1.30, '-Y', 2, 3, 2)
        _fenster_einsetzen_bm(bm, fx, hy, 1.95, 1.45, 1.45, '+Y', 2, 3, 2)
        _fenster_einsetzen_bm(bm, fx, hy, 4.15, 1.35, 1.30, '+Y', 2, 3, 2)
    for fy in (-2.0, 2.0):
        _fenster_einsetzen_bm(bm, -hx, fy, 1.95, 1.35, 1.40, '-X', 2, 3, 2)
        _fenster_einsetzen_bm(bm, hx, fy, 1.95, 1.35, 1.40, '+X', 2, 3, 2)
        _fenster_einsetzen_bm(bm, -hx, fy, 4.15, 1.25, 1.30, '-X', 2, 3, 2)
        _fenster_einsetzen_bm(bm, hx, fy, 4.15, 1.25, 1.30, '+X', 2, 3, 2)
    # Giebelfenster
    _fenster_einsetzen_bm(bm, -hx, 0.0, z_traufe + 1.55, 1.10, 1.20, '-X', 2, 3, 2)
    _fenster_einsetzen_bm(bm, hx, 0.0, z_traufe + 1.55, 1.10, 1.20, '+X', 2, 3, 2)

    # Dachrinnen & Fallrohre
    for sy in (-hy - 0.52, hy + 0.52):
        zylinder_bm(bm, 0.0, sy, z_traufe - 0.45, 0.07, 0.07, bx + 1.1, seg=8, mat_idx=2, rot=(0, math.pi / 2, 0))

    neues_mesh_objekt(
        'wohnhaus_1_bau', bm, col,
        materialien=[mats['putz_weiss'], mats['schiefer_dach'], mats['alu_dunkel'],
                     mats['glas_fassade'], mats['naturstein_sockel'], mats['fachwerk_holz']],
        bevel=0.02, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_wohnhaus_2(mats):
    """Traditionelles Siegerländer Fachwerkhaus (~12×9,4 m): Fachwerk-Balken, weißer Putz, Schiefer-Krüppelwalmdach."""
    col = stelle_sammlung_bereit('wohnhaus_2')
    bm = bmesh.new()
    bx, by = 11.8, 9.2
    hx, hy = bx * 0.5, by * 0.5
    z_sockel = 0.72
    z_eg = 3.45
    z_og = 6.15
    first_h = 4.25

    # Naturstein-Sockel, leicht auskragendes Fachwerk-Obergeschoss (typisch Siegerland!)
    box_minmax_bm(bm, -hx - 0.12, hx + 0.12, -hy - 0.12, hy + 0.12, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -hx, hx, -hy, hy, z_sockel, z_eg, mat_idx=0)
    # OG kragt um 16 cm aus
    ox, oy = hx + 0.16, hy + 0.16
    box_minmax_bm(bm, -ox, ox, -oy, oy, z_eg, z_og, mat_idx=0)
    # Giebeldreiecke weiß (mit Fachwerk-Balken)
    giebel_dreieck_bm(bm, 0.0, 0.0, z_og, by + 0.32, first_h, dicke=bx + 0.32, achse='X', mat_idx=0)

    # Echtes vorstehendes Fachwerk-Balkenwerk (Schwellen, Rähme, Eckständer, Stiele & Diagonalstreben)
    balken_t = 0.085
    balken_b = 0.19
    # Umlaufende Horizontalbalken (Schwelle, Geschossbalken, Brüstungsriegel, Traufrähm)
    for zb, gx, gy in (
        (z_sockel + 0.09, hx, hy),
        (z_sockel + 1.10, hx, hy),
        (z_eg - 0.09, hx, hy),
        (z_eg + 0.09, ox, oy),
        (z_eg + 1.05, ox, oy),
        (z_og - 0.09, ox, oy),
    ):
        box_minmax_bm(bm, -gx - balken_t, gx + balken_t, -gy - balken_t, -gy + 0.05,
                      zb - balken_b * 0.5, zb + balken_b * 0.5, mat_idx=2)
        box_minmax_bm(bm, -gx - balken_t, gx + balken_t, gy - 0.05, gy + balken_t,
                      zb - balken_b * 0.5, zb + balken_b * 0.5, mat_idx=2)
        box_minmax_bm(bm, -gx - balken_t, -gx + 0.05, -gy - balken_t, gy + balken_t,
                      zb - balken_b * 0.5, zb + balken_b * 0.5, mat_idx=2)
        box_minmax_bm(bm, gx - 0.05, gx + balken_t, -gy - balken_t, gy + balken_t,
                      zb - balken_b * 0.5, zb + balken_b * 0.5, mat_idx=2)

    # Vertikale Ständer auf Süd- und Nordfassade (EG + OG)
    for (z0, z1, gx, gy) in ((z_sockel, z_eg, hx, hy), (z_eg, z_og, ox, oy)):
        for i in range(7):
            px = -gx + i * (2.0 * gx / 6.0)
            for sy in (-gy, gy):
                s = -1.0 if sy < 0 else 1.0
                box_minmax_bm(bm, px - 0.09, px + 0.09, sy, sy + s * balken_t, z0, z1, mat_idx=2)
        # Vertikale Ständer auf Ost- und Westgiebel
        for j in range(5):
            py = -gy + j * (2.0 * gy / 4.0)
            for sx in (-gx, gx):
                s = -1.0 if sx < 0 else 1.0
                box_minmax_bm(bm, sx, sx + s * balken_t, py - 0.09, py + 0.09, z0, z1, mat_idx=2)
        # Charakteristische Diagonalstreben (Eckstreben links/rechts an Süd- & Nordseite)
        for sy in (-gy, gy):
            s = -1.0 if sy < 0 else 1.0
            for seite_x in (-1, 1):
                cx = seite_x * (gx - 0.92)
                cz = 0.5 * (z0 + z1)
                ang = seite_x * 0.62
                mat_s = (Matrix.Translation((cx, sy + s * balken_t * 0.5, cz))
                         @ Matrix.Rotation(ang, 4, 'Y')
                         @ Matrix.Diagonal((0.15, balken_t, (z1 - z0) * 1.02, 1.0)))
                res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_s)
                vs = set(res['verts'])
                for f in bm.faces:
                    if all(v in vs for v in f.verts):
                        f.material_index = 2

    # Giebel-Fachwerk (Horizontalbalken + Mittelstiel im Giebeldreieck)
    for gz, br_f in ((z_og + 1.4, 0.66), (z_og + 2.7, 0.35)):
        ghy = oy * br_f
        for sx in (-ox, ox):
            s = -1.0 if sx < 0 else 1.0
            box_minmax_bm(bm, sx, sx + s * balken_t, -ghy, ghy, gz - 0.09, gz + 0.09, mat_idx=2)
    for sx in (-ox, ox):
        s = -1.0 if sx < 0 else 1.0
        box_minmax_bm(bm, sx, sx + s * balken_t, -0.09, 0.09, z_og, z_og + first_h - 0.2, mat_idx=2)

    # Steiles dunkelgraues Schiefer-Satteldach + Krüppelwalm-Abschrägung (Schiefer-Walmhaube an Giebelspitze)
    prisma_dach_bm(bm, 0.0, 0.0, z_og, bx + 0.32, by + 0.32, first_h,
                   ueberstand_x=0.52, ueberstand_y=0.58, dicke=0.22, achse='X', mat_idx=1)
    box_minmax_bm(bm, -ox - 0.55, ox + 0.55, -0.14, 0.14, z_og + first_h + 0.14, z_og + first_h + 0.30, mat_idx=1)
    # Schornstein
    box_minmax_bm(bm, -2.8, -2.0, 0.6, 1.4, z_og + 2.2, z_og + first_h + 0.9, mat_idx=1)

    # Sprossenfenster mit grünen Fensterläden
    for fx in (-3.6, 3.6):
        _fenster_einsetzen_bm(bm, fx, -hy, 2.15, 1.15, 1.25, '-Y', 2, 3, 4, mit_sprossen=True, mit_laeden=True, mat_laden=5)
    for fx in (-3.7, 0.0, 3.7):
        _fenster_einsetzen_bm(bm, fx, -oy, 4.82, 1.15, 1.20, '-Y', 2, 3, 2, mit_sprossen=True, mit_laeden=True, mat_laden=5)
        _fenster_einsetzen_bm(bm, fx, hy, 2.15, 1.15, 1.25, '+Y', 2, 3, 4, mit_sprossen=True)
        _fenster_einsetzen_bm(bm, fx, oy, 4.82, 1.15, 1.20, '+Y', 2, 3, 2, mit_sprossen=True)
    for fy in (-2.2, 2.2):
        _fenster_einsetzen_bm(bm, -hx, fy, 2.15, 1.05, 1.20, '-X', 2, 3, 4, mit_sprossen=True)
        _fenster_einsetzen_bm(bm, hx, fy, 2.15, 1.05, 1.20, '+X', 2, 3, 4, mit_sprossen=True)
        _fenster_einsetzen_bm(bm, -ox, fy, 4.82, 1.05, 1.15, '-X', 2, 3, 2, mit_sprossen=True)
        _fenster_einsetzen_bm(bm, ox, fy, 4.82, 1.05, 1.15, '+X', 2, 3, 2, mit_sprossen=True)
    _fenster_einsetzen_bm(bm, -ox, 0.0, z_og + 1.55, 1.0, 1.10, '-X', 2, 3, 2, mit_sprossen=True)
    _fenster_einsetzen_bm(bm, ox, 0.0, z_og + 1.55, 1.0, 1.10, '+X', 2, 3, 2, mit_sprossen=True)

    # Eingangstreppe & massive Holztür an -Y
    box_minmax_bm(bm, -1.1, 1.1, -hy - 1.2, -hy, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -1.1, 1.1, -hy - 1.65, -hy - 1.15, 0.0, z_sockel * 0.55, mat_idx=4)
    box_minmax_bm(bm, -0.60, 0.60, -hy - 0.08, -hy + 0.04, z_sockel, z_sockel + 2.18, mat_idx=2)

    neues_mesh_objekt(
        'wohnhaus_2_fachwerk', bm, col,
        materialien=[mats['putz_creme'], mats['schiefer_dach'], mats['fachwerk_holz'],
                     mats['glas_fassade'], mats['naturstein_sockel'], mats['laden_gruen']],
        bevel=0.018, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_wohnhaus_3(mats):
    """Siegerländer Mehrfamilienhaus (~18×12 m, 3 Geschosse + Schieferdach, Gauben, Balkone, PV)."""
    col = stelle_sammlung_bereit('wohnhaus_3')
    bm = bmesh.new()
    bx, by = 18.0, 11.8
    hx, hy = bx * 0.5, by * 0.5
    z_sockel = 0.50
    og_h = 2.95
    z_traufe = z_sockel + 3 * og_h  # 9.35 m
    first_h = 4.10

    # Sockel & weißer 3-geschossiger Baukörper
    box_minmax_bm(bm, -hx - 0.1, hx + 0.1, -hy - 0.1, hy + 0.1, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -hx, hx, -hy, hy, z_sockel, z_traufe, mat_idx=0)
    # Giebeldreiecke
    giebel_dreieck_bm(bm, 0.0, 0.0, z_traufe, by, first_h, dicke=bx, achse='X', mat_idx=0)
    # Schiefer-Satteldach
    prisma_dach_bm(bm, 0.0, 0.0, z_traufe, bx, by, first_h, ueberstand_x=0.5, ueberstand_y=0.55,
                   dicke=0.22, achse='X', mat_idx=1)
    box_minmax_bm(bm, -hx - 0.52, hx + 0.52, -0.14, 0.14, z_traufe + first_h + 0.14, z_traufe + first_h + 0.30, mat_idx=1)

    # 2 breite Dachgauben auf Südseite (-Y) + Solarmodule dazwischen
    for gx in (-4.8, 4.8):
        box_minmax_bm(bm, gx - 2.3, gx + 2.3, -4.6, -1.2, z_traufe + 0.45, z_traufe + 2.35, mat_idx=0)
        box_minmax_bm(bm, gx - 2.45, gx + 2.45, -4.8, -1.0, z_traufe + 2.30, z_traufe + 2.52, mat_idx=1)
        _fenster_einsetzen_bm(bm, gx - 0.9, -4.6, z_traufe + 1.45, 1.30, 1.15, '-Y', 2, 3, 2)
        _fenster_einsetzen_bm(bm, gx + 0.9, -4.6, z_traufe + 1.45, 1.30, 1.15, '-Y', 2, 3, 2)
    # Dach-PV auf der oberen Dachfläche (-Y)
    ang_dach = math.atan2(first_h, by * 0.5)
    for px in (-6.0, -3.5, 0.0, 3.5, 6.0):
        mat_pv = (Matrix.Translation((px, -1.35, z_traufe + first_h - 0.72))
                  @ Matrix.Rotation(-ang_dach, 4, 'X')
                  @ Matrix.Diagonal((2.1, 1.55, 0.07, 1.0)))
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_pv)
        vs = set(res['verts'])
        for f in bm.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 6

    # Zentraler verglaster Treppenhaus-Einschnitt an -Y + Eingangsvordach
    box_minmax_bm(bm, -1.5, 1.5, -hy - 0.10, -hy + 0.08, z_sockel + 2.6, z_traufe - 0.35, mat_idx=3)
    for rz in (3.6, 6.4):
        box_minmax_bm(bm, -1.55, 1.55, -hy - 0.14, -hy + 0.08, rz, rz + 0.14, mat_idx=2)
    box_minmax_bm(bm, -1.8, 1.8, -hy - 1.6, -hy, z_sockel + 2.4, z_sockel + 2.62, mat_idx=2)
    box_minmax_bm(bm, -1.4, 1.4, -hy - 0.05, -hy + 0.06, z_sockel, z_sockel + 2.35, mat_idx=2)

    # Balkone (2 Stacks links & rechts an -Y in 1. und 2. OG) mit Glasgeländer
    for g in (1, 2):
        zb = z_sockel + g * og_h
        for bx_pos in (-5.0, 5.0):
            box_minmax_bm(bm, bx_pos - 2.3, bx_pos + 2.3, -hy - 1.75, -hy, zb - 0.14, zb + 0.06, mat_idx=4)
            # Glas-Brüstung + Handlauf
            box_minmax_bm(bm, bx_pos - 2.25, bx_pos + 2.25, -hy - 1.72, -hy - 1.64, zb + 0.06, zb + 1.05, mat_idx=5)
            box_minmax_bm(bm, bx_pos - 2.25, bx_pos - 2.17, -hy - 1.72, -hy, zb + 0.06, zb + 1.05, mat_idx=5)
            box_minmax_bm(bm, bx_pos + 2.17, bx_pos + 2.25, -hy - 1.72, -hy, zb + 0.06, zb + 1.05, mat_idx=5)
            box_minmax_bm(bm, bx_pos - 2.30, bx_pos + 2.30, -hy - 1.76, -hy - 1.62, zb + 1.05, zb + 1.12, mat_idx=2)

    # Fenster auf allen 3 Geschossen
    for g in range(3):
        zf = z_sockel + g * og_h + 1.48
        for fx in (-6.2, -3.8, 3.8, 6.2):
            _fenster_einsetzen_bm(bm, fx, -hy, zf, 1.65, 1.55 if g == 0 else 1.85, '-Y', 2, 3, 2)
        for fx in (-6.5, -2.5, 2.5, 6.5):
            _fenster_einsetzen_bm(bm, fx, hy, zf, 1.60, 1.45, '+Y', 2, 3, 2)
        for fy in (-2.8, 2.8):
            _fenster_einsetzen_bm(bm, -hx, fy, zf, 1.45, 1.40, '-X', 2, 3, 2)
            _fenster_einsetzen_bm(bm, hx, fy, zf, 1.45, 1.40, '+X', 2, 3, 2)

    neues_mesh_objekt(
        'wohnhaus_3_bau', bm, col,
        materialien=[mats['putz_weiss'], mats['schiefer_dach'], mats['alu_dunkel'],
                     mats['glas_fassade'], mats['beton_sicht'], mats['glas_klar'],
                     mats['solar_panel']],
        bevel=0.025, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_wohnhaus_4(mats):
    """Siegerländer Mehrfamilienhaus mit Zwerchhaus (~16×13 m, Schieferdach + Schiefergiebel)."""
    col = stelle_sammlung_bereit('wohnhaus_4')
    bm = bmesh.new()
    bx, by = 15.8, 11.4
    hx, hy = bx * 0.5, by * 0.5
    z_sockel = 0.55
    z_traufe = 6.55  # 2 Vollgeschosse
    first_h = 4.35

    # Sockel (grauer Putz) + cremeweißes Hauptgebäude
    box_minmax_bm(bm, -hx - 0.1, hx + 0.1, -hy - 0.1, hy + 0.1, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -hx, hx, -hy, hy, z_sockel, z_traufe, mat_idx=0)
    giebel_dreieck_bm(bm, 0.0, 0.0, z_traufe, by, first_h, dicke=bx, achse='X', mat_idx=0)
    prisma_dach_bm(bm, 0.0, 0.0, z_traufe, bx, by, first_h, ueberstand_x=0.5, ueberstand_y=0.55,
                   dicke=0.22, achse='X', mat_idx=1)

    # Markantes Zwerchhaus (Quergiebel) an der Südfront (-Y) mit Schiefer-Fassadenakzent
    zw_b = 5.6
    zw_y0 = -hy - 1.55
    box_minmax_bm(bm, -zw_b * 0.5, zw_b * 0.5, zw_y0, 0.0, 0.0, z_sockel, mat_idx=4)
    box_minmax_bm(bm, -zw_b * 0.5, zw_b * 0.5, zw_y0, 0.0, z_sockel, z_traufe, mat_idx=0)
    # Schieferbehang am Zwerchhaus-Giebel
    giebel_dreieck_bm(bm, zw_y0 + 0.20, 0.0, z_traufe, zw_b, 3.25, dicke=0.40, achse='Y', mat_idx=1)
    giebel_dreieck_bm(bm, -hy * 0.5, 0.0, z_traufe, zw_b - 0.25, 3.15, dicke=hy + 1.2, achse='Y', mat_idx=0)
    prisma_dach_bm(bm, 0.0, -hy * 0.5 - 0.75, z_traufe, zw_b, hy + 1.55, 3.25,
                   ueberstand_x=0.45, ueberstand_y=0.45, dicke=0.20, achse='Y', mat_idx=1)

    # Balkone links & rechts des Zwerchhauses (1. OG)
    for bx_p in (-5.4, 5.4):
        zb = 3.55
        box_minmax_bm(bm, bx_p - 1.9, bx_p + 1.9, -hy - 1.5, -hy, zb - 0.14, zb + 0.06, mat_idx=4)
        box_minmax_bm(bm, bx_p - 1.85, bx_p + 1.85, -hy - 1.46, -hy - 1.38, zb + 0.06, zb + 1.05, mat_idx=5)
        box_minmax_bm(bm, bx_p - 1.90, bx_p + 1.90, -hy - 1.50, -hy - 1.36, zb + 1.05, zb + 1.12, mat_idx=2)

    # Haustür unter dem Zwerchhaus + Vordach
    box_minmax_bm(bm, -1.0, 1.0, zw_y0 - 0.08, zw_y0 + 0.04, z_sockel, z_sockel + 2.25, mat_idx=2)
    box_minmax_bm(bm, -1.6, 1.6, zw_y0 - 1.3, zw_y0, z_sockel + 2.35, z_sockel + 2.52, mat_idx=2)
    # Fenster im Zwerchhaus (1. OG + Giebel)
    _fenster_einsetzen_bm(bm, -1.2, zw_y0, 4.95, 1.35, 1.45, '-Y', 2, 3, 2)
    _fenster_einsetzen_bm(bm, 1.2, zw_y0, 4.95, 1.35, 1.45, '-Y', 2, 3, 2)
    _fenster_einsetzen_bm(bm, 0.0, zw_y0, z_traufe + 1.35, 1.50, 1.25, '-Y', 2, 3, 2)

    # Übrige Fenster rundum
    for zf in (2.05, 4.95):
        for fx in (-5.4, 5.4):
            _fenster_einsetzen_bm(bm, fx, -hy, zf, 1.85, 1.50, '-Y', 2, 3, 2)
        for fx in (-5.2, -1.8, 1.8, 5.2):
            _fenster_einsetzen_bm(bm, fx, hy, zf, 1.55, 1.45, '+Y', 2, 3, 2)
        for fy in (-2.8, 2.8):
            _fenster_einsetzen_bm(bm, -hx, fy, zf, 1.40, 1.40, '-X', 2, 3, 2)
            _fenster_einsetzen_bm(bm, hx, fy, zf, 1.40, 1.40, '+X', 2, 3, 2)

    neues_mesh_objekt(
        'wohnhaus_4_bau', bm, col,
        materialien=[mats['putz_creme'], mats['schiefer_dach'], mats['alu_dunkel'],
                     mats['glas_fassade'], mats['putz_sockel'], mats['glas_klar']],
        bevel=0.022, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 3. Schule (2-geschossig, modern mit Lochblech, abnehmbare Dächer, Spinde & Schul-IT) ----------
def baue_schule(mats):
    """Schule: 2-geschossiger moderner Klassentrakt (~30×14 m) + Verbinder + Turnhalle (15×22 m), abnehmbare Dächer & BA26-Spinde."""
    col = stelle_sammlung_bereit('schule')
    bm = bmesh.new()

    # 1) Klassentrakt (West/Süd: X = -23..+7, Y = -13..+1, 2 Geschosse = 8,2 m)
    kx0, kx1, ky0, ky1 = -23.0, 7.0, -13.0, 1.0
    kh = 8.20
    box_minmax_bm(bm, kx0 - 0.3, kx1 + 0.3, ky0 - 0.3, ky1 + 0.3, 0.0, 0.25, mat_idx=3)
    # Böden EG & OG (sichtbar unter abnehmbarem Dach `dach_schule_trakt`!)
    box_minmax_bm(bm, kx0 + 0.3, kx1 - 0.3, ky0 + 0.3, ky1 - 0.3, 4.10, 4.24, mat_idx=4)
    for g in range(2):
        z0 = 0.25 if g == 0 else 4.24
        z1 = 4.10 if g == 0 else kh
        z_br = z0 + 1.00
        z_st = z1 - 0.45
        box_minmax_bm(bm, kx0, kx1, ky0, ky1, z0, z_br, mat_idx=0)
        box_minmax_bm(bm, kx0, kx1, ky0, ky1, z_st, z1, mat_idx=0)
        box_minmax_bm(bm, kx0 + 0.28, kx1 - 0.28, ky0 + 0.28, ky1 - 0.28, z_br, z_st, mat_idx=1)
        for i in range(9):
            px = kx0 + i * ((kx1 - kx0) / 8.0)
            pw = 1.05 if i in (0, 8) else 0.78
            m_pfeiler = 0 if i in (0, 8) else 4
            box_minmax_bm(bm, px - pw * 0.5, px + pw * 0.5, ky0, ky0 + 0.36, z_br, z_st, mat_idx=m_pfeiler)
            box_minmax_bm(bm, px - pw * 0.5, px + pw * 0.5, ky1 - 0.36, ky1, z_br, z_st, mat_idx=m_pfeiler)
        for py in (ky0 + 0.4, -6.0, ky1 - 0.4):
            box_minmax_bm(bm, kx0, kx0 + 0.36, py - 0.5, py + 0.5, z_br, z_st, mat_idx=0)
            box_minmax_bm(bm, kx1 - 0.36, kx1, py - 0.5, py + 0.5, z_br, z_st, mat_idx=0)
        for sx in range(-21, 7, 2):
            box_minmax_bm(bm, sx - 0.04, sx + 0.04, ky0 + 0.22, ky0 + 0.32, z_br, z_st, mat_idx=2)

    # SCHÄFER-Lochblech-Sonnenschutzlamellen vor dem OG-Klassentrakt
    for lx in (-19.2, -11.7, -4.2, 3.3):
        for b_i in range(6):
            box_minmax_bm(bm, lx - 1.0 + b_i * 0.40, lx - 0.94 + b_i * 0.40, ky0 - 0.18, ky0 - 0.14, 5.20, 7.65, mat_idx=8)
        for b_z in range(5):
            box_minmax_bm(bm, lx - 1.05, lx + 1.05, ky0 - 0.18, ky0 - 0.14, 5.25 + b_z * 0.58, 5.31 + b_z * 0.58, mat_idx=8)

    # Innenausbau OG Klassenzimmer & Schul-IT-Serverraum (sichtbar bei abgenommenem Dach)
    for tx_w in (-14.0, -5.0, 2.0):
        box_minmax_bm(bm, tx_w - 0.10, tx_w + 0.10, ky0 + 0.35, ky1 - 0.35, 4.24, 7.80, mat_idx=0)
    for rx_t in (-20.0, -17.0, -11.0, -8.0):
        for ry_t in (-9.5, -6.5, -3.5):
            box_minmax_bm(bm, rx_t - 0.70, rx_t + 0.70, ry_t - 0.35, ry_t + 0.35, 4.24, 4.98, mat_idx=4)

    box_minmax_bm(bm, -12.5, -3.5, ky0 - 3.2, ky0, 3.85, 4.25, mat_idx=2)
    for sx in (-12.0, -8.0, -4.0):
        zylinder_bm(bm, sx, ky0 - 2.8, 1.95, 0.14, 0.14, 3.90, seg=10, mat_idx=2)

    # 2) Verglaster Verbindungsbau zur Turnhalle
    box_minmax_bm(bm, 7.0, 10.5, -8.2, 0.0, 0.0, 0.25, mat_idx=3)
    box_minmax_bm(bm, 7.0, 10.5, -8.0, -0.2, 0.25, 3.95, mat_idx=1)
    box_minmax_bm(bm, 6.9, 10.6, -8.3, 0.1, 3.95, 4.45, mat_idx=2)

    # 3) Turnhalle (Ost: X = +10.5..+25.5, Y = -9..+13 -> 15 × 22 m, H = 9,2 m, Sportboden + Spinde innen!)
    tx0, tx1, ty0, ty1 = 10.5, 25.5, -9.0, 13.0
    th = 9.20
    box_minmax_bm(bm, tx0 - 0.2, tx1 + 0.2, ty0 - 0.2, ty1 + 0.2, 0.0, 0.25, mat_idx=3)
    box_minmax_bm(bm, tx0 + 0.3, tx1 - 0.3, ty0 + 0.3, ty1 - 0.3, 0.24, 0.30, mat_idx=4)
    # Turnhallen-Außenwände (unten 0.25..5.80 m, oben Lichtband bis 8.35 m)
    box_minmax_bm(bm, tx0, tx0 + 0.32, ty0, ty1, 0.25, 5.80, mat_idx=0)
    box_minmax_bm(bm, tx1 - 0.32, tx1, ty0, ty1, 0.25, 5.80, mat_idx=0)
    box_minmax_bm(bm, tx0, tx1, ty0, ty0 + 0.32, 0.25, 5.80, mat_idx=0)
    box_minmax_bm(bm, tx0, tx1, ty1 - 0.32, ty1, 0.25, 5.80, mat_idx=0)
    box_minmax_bm(bm, tx0 + 1.5, tx1 - 1.5, ty0 - 0.08, ty0 + 0.06, 0.25, 5.80, mat_idx=4)
    box_minmax_bm(bm, tx0 + 0.18, tx1 - 0.18, ty0 + 0.18, ty1 - 0.18, 5.80, 8.35, mat_idx=6)
    for py in range(-8, 14, 3):
        box_minmax_bm(bm, tx0 - 0.06, tx0 + 0.22, py - 0.10, py + 0.10, 5.80, 8.35, mat_idx=2)
        box_minmax_bm(bm, tx1 - 0.22, tx1 + 0.06, py - 0.10, py + 0.10, 5.80, 8.35, mat_idx=2)
    for px in (12.5, 16.0, 19.5, 23.0):
        box_minmax_bm(bm, px - 0.10, px + 0.10, ty0 - 0.06, ty0 + 0.22, 5.80, 8.35, mat_idx=2)
        box_minmax_bm(bm, px - 0.10, px + 0.10, ty1 - 0.22, ty1 + 0.06, 5.80, 8.35, mat_idx=2)
    # Turnhallen-Spielfeld-Markierung & Trennwand zum Umkleidetrakt (Y = -2.5)
    box_minmax_bm(bm, tx0 + 0.35, tx1 - 0.35, -2.55, -2.35, 0.28, 3.40, mat_idx=0)
    box_minmax_bm(bm, 13.0, 23.0, 5.0, 5.14, 0.30, 0.32, mat_idx=0)

    neues_mesh_objekt(
        'schule_gebaeude', bm, col,
        materialien=[mats['putz_creme'], mats['glas_fassade'], mats['alu_dunkel'],
                     mats['beton_sicht'], mats['holz_hell'], mats['kies_dach'],
                     mats['glas_milch'], mats['solar_panel'], mats['alu_silber']],
        bevel=0.025, bevel_seg=1,
    )

    # Echte SCHÄFER BA26-Spinde in der Schulturnhalle-Umkleide + Schul-IT Serverracks im Klassentrakt!
    sp_sch_m = _lade_sammlung_kompakt_master(
        PRODUKTE_REAL_BLEND, 'prod_spind_ba26_schule', 'schule_spind_00', col,
        offsets_x=(0.0,), max_polys=12000,
    )
    if sp_sch_m is not None:
        sp_sch_m.location = Vector((12.5, -8.35, 0.30))
        sp_sch_m.rotation_euler = Euler((0, 0, math.pi), 'XYZ')
        idx_s = 1
        for sx_s in (14.2, 16.0, 17.8, 19.6, 21.4):
            instanz(f'schule_spind_{idx_s:02d}', sp_sch_m, col, loc=(sx_s, -8.35, 0.30), rot=(0, 0, math.pi))
            idx_s += 1
        for sx_s in (13.5, 16.0, 18.5, 21.0):
            instanz(f'schule_spind_{idx_s:02d}', sp_sch_m, col, loc=(sx_s, -3.20, 0.30), rot=(0, 0, 0.0))
            idx_s += 1

    sch_rack_m = _lade_sammlung_kompakt_master(RZ_BLEND, 'rack_is1_netzwerk', 'schule_rack_01', col, offsets_x=(0.0,), max_polys=7000)
    if sch_rack_m is not None:
        sch_rack_m.location = Vector((3.2, -1.5, 4.24))
        instanz('schule_rack_02', sch_rack_m, col, loc=(4.2, -1.5, 4.24))
    else:
        _erstelle_netzwerkrack('schule_rack_01', col, mats, loc=(3.2, -1.5, 4.24))
        _erstelle_netzwerkrack('schule_rack_02', col, mats, loc=(4.2, -1.5, 4.24))

    # Abnehmbare Dächer (`dach_schule_trakt` + `dach_schule_halle`, abnehmbar=True)
    dach_st = leeres_objekt('dach_schule_trakt', col, loc=(-8.0, -6.0, kh), abnehmbar=True)
    bm_dst = bmesh.new()
    box_minmax_bm(bm_dst, kx0 - 0.12, kx1 + 0.12, ky0 - 0.12, ky1 + 0.12, kh, kh + 0.55, mat_idx=2)
    box_minmax_bm(bm_dst, kx0 + 0.4, kx1 - 0.4, ky0 + 0.4, ky1 - 0.4, kh + 0.12, kh + 0.25, mat_idx=5)
    box_minmax_bm(bm_dst, -17.0, 1.0, -7.2, -4.8, kh + 0.22, kh + 0.85, mat_idx=6)
    for px in (-20.0, -14.0, -8.0, -2.0, 3.5):
        quader_bm(bm_dst, px, -2.0, kh + 0.48, 4.2, 1.8, 0.08, mat_idx=7)
    neues_mesh_objekt(
        'dach_schule_trakt_decke', bm_dst, col,
        materialien=[mats['putz_creme'], mats['glas_fassade'], mats['alu_dunkel'],
                     mats['beton_sicht'], mats['holz_hell'], mats['kies_dach'],
                     mats['glas_milch'], mats['solar_panel']],
        parent=dach_st, ursprung_welt=(-8.0, -6.0, kh), bevel=0.02, bevel_seg=1,
    )

    dach_sh = leeres_objekt('dach_schule_halle', col, loc=(18.0, 2.0, th), abnehmbar=True)
    bm_dsh = bmesh.new()
    box_minmax_bm(bm_dsh, tx0 - 0.35, tx1 + 0.35, ty0 - 0.35, ty1 + 0.35, 8.35, th, mat_idx=2)
    box_minmax_bm(bm_dsh, tx0 + 0.35, tx1 - 0.35, ty0 + 0.35, ty1 - 0.35, th - 0.12, th + 0.02, mat_idx=5)
    for ly in (-3.0, 2.0, 7.0):
        box_minmax_bm(bm_dsh, 16.5, 19.5, ly - 0.9, ly + 0.9, th, th + 0.65, mat_idx=3)
    neues_mesh_objekt(
        'dach_schule_halle_decke', bm_dsh, col,
        materialien=[mats['putz_creme'], mats['glas_fassade'], mats['alu_dunkel'],
                     mats['beton_sicht'], mats['holz_hell'], mats['kies_dach'],
                     mats['glas_milch'], mats['solar_panel']],
        parent=dach_sh, ursprung_welt=(18.0, 2.0, th), bevel=0.02, bevel_seg=1,
    )

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 4. Straßen-Teile (strasse_teile) ----------
def baue_strasse_teile(mats):
    """Straßenmöbel-Baukasten in einer Sammlung: Laterne, Ampel, Bushaltestelle, Parkbank, Leitplanke 10 m, Verkehrsschild."""
    col = stelle_sammlung_bereit('strasse_teile')

    # Jedes Einzelteil bekommt seinen eigenen sauberen Boden-Ursprung (lokal X-versetzt, gesamt zentriert)
    # 1) Straßenlaterne (H 7,5 m, LED-Ausleger nach -Y)
    bm_lat = bmesh.new()
    zylinder_bm(bm_lat, 0.0, 0.0, 0.25, 0.13, 0.11, 0.50, seg=12, mat_idx=0)
    zylinder_bm(bm_lat, 0.0, 0.0, 3.85, 0.095, 0.055, 7.20, seg=12, mat_idx=0)
    # Auslegerarm leicht ansteigend nach -Y
    mat_arm = Matrix.Translation((0.0, -0.75, 7.45)) @ Matrix.Rotation(math.radians(-10), 4, 'X')
    res = bmesh.ops.create_cone(bm_lat, cap_ends=True, segments=10, radius1=0.042, radius2=0.035,
                                depth=1.55, matrix=mat_arm @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    vs = set(res['verts'])
    for f in bm_lat.faces:
        if all(v in vs for v in f.verts):
            f.material_index = 0
    # Moderner LED-Leuchtenkopf + warmweiße Leuchtfläche unten
    box_minmax_bm(bm_lat, -0.17, 0.17, -1.92, -1.22, 7.52, 7.64, mat_idx=1)
    box_minmax_bm(bm_lat, -0.13, 0.13, -1.86, -1.28, 7.49, 7.53, mat_idx=2)
    neues_mesh_objekt(
        'laterne', bm_lat, col,
        materialien=[mats['stahl_verzinkt'], mats['alu_dunkel'], mats['emissiv_weiss']],
        loc=(-12.5, 0.0, 0.0), bevel=0.006, bevel_seg=1,
    )

    # 2) Ampel (H 5,8 m, Kragarm + 2 Signalgeber mit Rot/Gelb/Grün)
    bm_amp = bmesh.new()
    zylinder_bm(bm_amp, 0.0, 0.0, 2.90, 0.10, 0.075, 5.80, seg=12, mat_idx=0)
    # Horizontaler Kragarm (nach +X über die Fahrbahn)
    zylinder_bm(bm_amp, 1.35, 0.0, 5.55, 0.065, 0.055, 2.75, seg=10, mat_idx=0, rot=(0, math.pi / 2, 0))
    # Zwei 3-Kammer-Signalgeber (am Mast + am Ausleger, blicken nach -Y)
    for sx, sz in ((0.0, 2.65), (2.25, 5.00)):
        box_minmax_bm(bm_amp, sx - 0.17, sx + 0.17, -0.26, -0.02, sz - 0.48, sz + 0.48, mat_idx=1)
        for dz, m_led in ((0.30, 2), (0.0, 3), (-0.30, 4)):
            zylinder_bm(bm_amp, sx, -0.27, sz + dz, 0.10, 0.10, 0.04, seg=14, mat_idx=m_led, rot=(math.pi / 2, 0, 0))
            # Blendschutz-Schirmchen über jeder Linse
            box_minmax_bm(bm_amp, sx - 0.12, sx + 0.12, -0.44, -0.25, sz + dz + 0.08, sz + dz + 0.13, mat_idx=1)
    neues_mesh_objekt(
        'ampel', bm_amp, col,
        materialien=[mats['stahl_verzinkt'], mats['alu_dunkel'], mats['emissiv_rot'],
                     mats['emissiv_gelb'], mats['emissiv_gruen']],
        loc=(-8.5, 0.0, 0.0), bevel=0.005, bevel_seg=1,
    )

    # 3) Bushaltestelle (4,2 × 1,6 × 2,55 m, Glas-Stahl-Wartehäuschen + Bank + Fahrplan + H-Schild)
    bm_bus = bmesh.new()
    # 4 Stahlstützen (hinten + seitlich)
    for sx in (-2.05, -0.68, 0.68, 2.05):
        box_minmax_bm(bm_bus, sx - 0.045, sx + 0.045, 0.65, 0.74, 0.0, 2.42, mat_idx=0)
    for sx in (-2.05, 2.05):
        box_minmax_bm(bm_bus, sx - 0.045, sx + 0.045, -0.72, -0.63, 0.0, 2.42, mat_idx=0)
    # Dach (leicht nach vorn geneigt, Stahlrahmen + Glasdach)
    box_minmax_bm(bm_bus, -2.25, 2.25, -0.92, 0.85, 2.38, 2.52, mat_idx=0)
    box_minmax_bm(bm_bus, -2.05, 2.05, -0.78, 0.72, 2.46, 2.54, mat_idx=1)
    # Rückwand- & Seiten-Glasscheiben
    box_minmax_bm(bm_bus, -2.00, 2.00, 0.67, 0.71, 0.15, 2.36, mat_idx=1)
    box_minmax_bm(bm_bus, -2.03, -1.99, -0.65, 0.67, 0.15, 2.36, mat_idx=1)
    # Fahrplan-Schaukasten (beleuchtete Vitrine an der Ostseite)
    box_minmax_bm(bm_bus, 1.94, 2.14, -0.58, 0.58, 0.20, 2.20, mat_idx=0)
    box_minmax_bm(bm_bus, 1.91, 2.17, -0.48, 0.48, 0.35, 2.05, mat_idx=5)
    # Sitzbank innen
    box_minmax_bm(bm_bus, -1.45, 1.25, 0.12, 0.54, 0.44, 0.49, mat_idx=2)
    for bx in (-1.15, 0.95):
        box_minmax_bm(bm_bus, bx - 0.03, bx + 0.03, 0.22, 0.50, 0.0, 0.44, mat_idx=0)
    # Deutsches rundes gelb-grünes "H"-Haltestellenschild daneben (+X = 2,75)
    zylinder_bm(bm_bus, 2.75, -0.45, 1.55, 0.035, 0.035, 3.10, seg=10, mat_idx=6)
    zylinder_bm(bm_bus, 2.75, -0.45, 2.95, 0.28, 0.28, 0.04, seg=20, mat_idx=4, rot=(math.pi / 2, 0, 0))
    zylinder_bm(bm_bus, 2.75, -0.46, 2.95, 0.23, 0.23, 0.045, seg=20, mat_idx=3, rot=(math.pi / 2, 0, 0))
    # Grünes "H" auf gelbem Schild
    box_minmax_bm(bm_bus, 2.64, 2.69, -0.49, -0.43, 2.81, 3.09, mat_idx=4)
    box_minmax_bm(bm_bus, 2.81, 2.86, -0.49, -0.43, 2.81, 3.09, mat_idx=4)
    box_minmax_bm(bm_bus, 2.68, 2.82, -0.49, -0.43, 2.92, 2.98, mat_idx=4)
    neues_mesh_objekt(
        'bushaltestelle', bm_bus, col,
        materialien=[mats['alu_dunkel'], mats['glas_klar'], mats['holz_bank'],
                     mats['bus_schild_gelb'], mats['bus_schild_gruen'], mats['putz_weiss'],
                     mats['stahl_verzinkt']],
        loc=(-3.0, 0.0, 0.0), bevel=0.008, bevel_seg=1,
    )

    # 4) Parkbank (1,80 × 0,65 × 0,82 m, Hartholzlatten + dunkle Gusseisen-Füße)
    bm_pb = bmesh.new()
    # 4 Sitzlatten + 3 Rückenlehnen-Latten
    for iy in (-0.20, -0.09, 0.02, 0.13):
        box_minmax_bm(bm_pb, -0.90, 0.90, iy - 0.045, iy + 0.045, 0.42, 0.455, mat_idx=0)
    for iz, iy in ((0.56, 0.22), (0.68, 0.26), (0.80, 0.30)):
        box_minmax_bm(bm_pb, -0.90, 0.90, iy - 0.02, iy + 0.02, iz - 0.045, iz + 0.045, mat_idx=0)
    # 2 Seitengestelle mit Armlehnen
    for fx in (-0.76, 0.76):
        box_minmax_bm(bm_pb, fx - 0.028, fx + 0.028, -0.24, -0.18, 0.0, 0.62, mat_idx=1)
        box_minmax_bm(bm_pb, fx - 0.028, fx + 0.028, 0.16, 0.22, 0.0, 0.44, mat_idx=1)
        box_minmax_bm(bm_pb, fx - 0.028, fx + 0.028, -0.24, 0.24, 0.38, 0.43, mat_idx=1)
        box_minmax_bm(bm_pb, fx - 0.028, fx + 0.028, -0.24, 0.26, 0.60, 0.64, mat_idx=1)
        # Schräge Lehnenstrebe
        mat_l = (Matrix.Translation((fx, 0.24, 0.62))
                 @ Matrix.Rotation(math.radians(-16), 4, 'X')
                 @ Matrix.Diagonal((0.045, 0.045, 0.44, 1.0)))
        res = bmesh.ops.create_cube(bm_pb, size=1.0, matrix=mat_l)
        vs = set(res['verts'])
        for f in bm_pb.faces:
            if all(v in vs for v in f.verts):
                f.material_index = 1
    neues_mesh_objekt(
        'parkbank', bm_pb, col,
        materialien=[mats['holz_bank'], mats['alu_dunkel']],
        loc=(1.8, 0.0, 0.0), bevel=0.005, bevel_seg=1,
    )

    # 5) Leitplankensegment (exakt 10,0 m lang entlang X, deutsches W-Profil + Sigma-Pfosten + Leitpfosten)
    bm_lp = bmesh.new()
    # 6 verzinkte Sigma-Pfosten im 2,0-m-Abstand (-4.5..+4.5 oder -5..+5)
    for px in (-4.8, -2.88, -0.96, 0.96, 2.88, 4.8):
        box_minmax_bm(bm_lp, px - 0.045, px + 0.045, 0.04, 0.12, 0.0, 0.74, mat_idx=0)
        # Distanzstück
        box_minmax_bm(bm_lp, px - 0.055, px + 0.055, -0.05, 0.04, 0.48, 0.68, mat_idx=0)
    # Gewelltes W-Profil-Holm (exakt 10,0 m von X = -5.0 bis +5.0)
    w_prof = [
        (-0.12, 0.44), (-0.18, 0.49), (-0.18, 0.55), (-0.11, 0.59),
        (-0.18, 0.63), (-0.18, 0.69), (-0.12, 0.74), (-0.09, 0.74),
        (-0.15, 0.69), (-0.15, 0.63), (-0.08, 0.59), (-0.15, 0.55),
        (-0.15, 0.49), (-0.09, 0.44),
    ]
    r0 = [Vector((-5.0, y, z)) for (y, z) in w_prof]
    r1 = [Vector((5.0, y, z)) for (y, z) in w_prof]
    loft_ringe_bm(bm_lp, [r0, r1], deckel_unten=True, deckel_oben=True, mat_idx=0)
    # 2 weiße Reflektor-Aufsätze oben
    for rx in (-3.0, 3.0):
        box_minmax_bm(bm_lp, rx - 0.04, rx + 0.04, -0.06, 0.02, 0.74, 0.92, mat_idx=1)
        box_minmax_bm(bm_lp, rx - 0.035, rx + 0.035, -0.065, -0.055, 0.80, 0.88, mat_idx=2)
    neues_mesh_objekt(
        'leitplanke_10m', bm_lp, col,
        materialien=[mats['stahl_verzinkt'], mats['fahrbahn_weiss'], mats['emissiv_rot']],
        loc=(8.6, 0.0, 0.0), bevel=0.004, bevel_seg=1,
    )

    # 6) Verkehrsschild (Blanko, H 2,6 m, rundes weißes Aluschild Ø 0,60 m + Schellen)
    bm_vs = bmesh.new()
    zylinder_bm(bm_vs, 0.0, 0.0, 1.32, 0.032, 0.032, 2.64, seg=12, mat_idx=0)
    # Rückseitiger Aluminium-Schildträger + weißes Blanko-Schild nach -Y
    zylinder_bm(bm_vs, 0.0, -0.048, 2.32, 0.31, 0.31, 0.024, seg=24, mat_idx=0, rot=(math.pi / 2, 0, 0))
    zylinder_bm(bm_vs, 0.0, -0.064, 2.32, 0.295, 0.295, 0.012, seg=24, mat_idx=1, rot=(math.pi / 2, 0, 0))
    # Zwei Rohrschellen hinten
    for cz in (2.16, 2.48):
        box_minmax_bm(bm_vs, -0.05, 0.05, -0.04, 0.045, cz - 0.02, cz + 0.02, mat_idx=0)
    neues_mesh_objekt(
        'verkehrsschild', bm_vs, col,
        materialien=[mats['stahl_verzinkt'], mats['fahrbahn_weiss']],
        loc=(15.4, 0.0, 0.0), bevel=0.004, bevel_seg=1,
    )

    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


# ---------- 5. Windenergieanlage 3 MW (windrad) ----------
def baue_windrad(mats):
    """3-MW-Windenergieanlage: Nabenhöhe 120 m, Rotor Ø 120 m, separates Objekt 'rotor' mit Ursprung in der Nabe."""
    col = stelle_sammlung_bereit('windrad')

    naben_z = 120.0
    rotor_r = 60.0   # Ø 120,0 m exakt!
    nabe_y = -4.65   # Rotor blickt nach -Y (Vorderseite)

    # --- A. Fundament, Turm & Gondel ---
    bm_turm = bmesh.new()
    # Achteckiger Betonsockel (Z = 0..0,75 m, Ø 13 m)
    zylinder_bm(bm_turm, 0.0, 0.0, 0.38, 6.6, 5.4, 0.76, seg=8, mat_idx=2)
    # Konischer Stahlrohrturm (Z = 0,6..118,0 m, Ø 4,8 m unten -> Ø 2,8 m oben)
    turm_z = [0.6, 12.0, 35.0, 62.0, 90.0, 118.2]
    turm_r = [2.42, 2.24, 1.98, 1.74, 1.52, 1.38]
    ringe = []
    seg_t = 24
    for z, r in zip(turm_z, turm_r):
        ringe.append([Vector((math.cos(math.tau * k / seg_t) * r,
                              math.sin(math.tau * k / seg_t) * r, z)) for k in range(seg_t)])
    loft_ringe_bm(bm_turm, ringe, deckel_unten=True, deckel_oben=True, mat_idx=0)

    # Dezente rote Tageskennzeichnung (2 Ringe am Turm? Klassisch weiß-grauer Turm + rote Blattspitzen!)
    # Einstiegstür + kleine Stahltreppe am Turmfuß (-Y)
    box_minmax_bm(bm_turm, -0.58, 0.58, -2.56, -2.25, 0.76, 2.95, mat_idx=3)
    box_minmax_bm(bm_turm, -0.85, 0.85, -3.55, -2.42, 0.0, 0.76, mat_idx=2)
    box_minmax_bm(bm_turm, -0.85, 0.85, -4.15, -3.50, 0.0, 0.38, mat_idx=2)

    # Aerodynamische Gondel (Z = 117,6..122,4 m, Y = -3,6..+7,8 m)
    gondel_st = [
        (-3.6, 1.55, 1.55, 0.0),
        (-2.2, 2.05, 2.15, 0.10),
        (1.8, 2.15, 2.25, 0.15),
        (6.4, 2.05, 2.15, 0.12),
        (7.8, 1.45, 1.55, 0.08),
    ]
    g_ringe = []
    seg_g = 16
    for y_p, rx, rz, z_off in gondel_st:
        ring = []
        for k in range(seg_g):
            a = math.tau * k / seg_g
            # Leicht abgerundetes Superellipsen-Profil (moderne 3-MW-Gondel)
            ca, sa = math.cos(a), math.sin(a)
            sx = math.copysign(abs(ca) ** 0.72, ca) * rx
            sz = math.copysign(abs(sa) ** 0.72, sa) * rz
            ring.append(Vector((sx, y_p, naben_z + z_off + sz)))
        g_ringe.append(ring)
    loft_ringe_bm(bm_turm, g_ringe, deckel_unten=True, deckel_oben=True, mat_idx=0)

    # Kühleraufbau hinten auf Gondel + rotes Hindernisfeuer + Windmessmast
    box_minmax_bm(bm_turm, -1.65, 1.65, 3.6, 6.8, naben_z + 2.1, naben_z + 3.05, mat_idx=3)
    zylinder_bm(bm_turm, 0.0, 6.2, naben_z + 3.55, 0.07, 0.05, 1.1, seg=8, mat_idx=3)
    zylinder_bm(bm_turm, 0.0, 6.2, naben_z + 4.18, 0.18, 0.18, 0.24, seg=12, mat_idx=4)   # rotes Hindernisfeuer
    zylinder_bm(bm_turm, 1.1, 6.8, naben_z + 3.5, 0.04, 0.03, 1.2, seg=8, mat_idx=3)      # Anemometer

    neues_mesh_objekt(
        'windrad_turm_gondel', bm_turm, col,
        materialien=[mats['windrad_weiss'], mats['windrad_rot'], mats['beton_sicht'],
                     mats['alu_dunkel'], mats['emissiv_rot']],
        smooth=True,
    )

    # --- B. Separates Rotor-Objekt 'rotor' mit Ursprung exakt in der Nabe (0, nabe_y, 120.0) ---
    # Lokale Achse Y = Gondelachse -> Drehung um lokale Y-Achse dreht den Rotor in der XZ-Ebene!
    bm_rot = bmesh.new()
    # Spinner / Nabenhaube (lokal um (0, 0, 0), Spitze zeigt nach -Y)
    sp_st = [(1.1, 1.55), (0.2, 1.85), (-0.9, 1.72), (-2.1, 1.25), (-3.1, 0.58), (-3.6, 0.12)]
    sp_ringe = []
    for y_l, r_l in sp_st:
        sp_ringe.append([Vector((math.cos(math.tau * k / 18) * r_l,
                                 y_l,
                                 math.sin(math.tau * k / 18) * r_l)) for k in range(18)])
    loft_ringe_bm(bm_rot, sp_ringe, deckel_unten=True, deckel_oben=True, mat_idx=0)

    # 3 aerodynamisch geformte, verjüngte & verwundene Rotorblätter (Länge bis R = 60,0 m!)
    # Profil-Stationen (Abstand r vom Nabenzentrum, Sehnenlänge chord, Dicke thick, Anstellwinkel pitch_deg)
    blatt_stationen = [
        (1.6,  2.15, 2.15, 0.0),    # runde Blattwurzel
        (4.5,  2.35, 1.80, 12.0),
        (10.0, 4.10, 1.32, 14.0),   # maximale Blatttiefe
        (18.0, 3.60, 0.96, 10.5),
        (28.0, 2.85, 0.68, 7.5),
        (38.0, 2.15, 0.46, 5.2),
        (48.0, 1.48, 0.30, 3.2),
        (54.0, 1.05, 0.21, 2.0),    # ab hier rote Warnspitze (äußere 6 m)
        (58.5, 0.62, 0.13, 1.2),
        (60.0, 0.22, 0.06, 0.8),    # exakter Radius 60,0 m -> Ø 120,0 m!
    ]
    n_prof = 12
    for blatt_i in range(3):
        # Startwinkel 15° für dynamische Y-Silhouette (nicht steif vertikal)
        b_ang = math.radians(15.0 + blatt_i * 120.0)
        rot_blatt = Matrix.Rotation(b_ang, 4, 'Y')
        b_ringe = []
        for (rad_z, chord, thick, pitch_deg) in blatt_stationen:
            pitch = math.radians(pitch_deg)
            cp, sp = math.cos(pitch), math.sin(pitch)
            ring = []
            for k in range(n_prof):
                theta = math.tau * k / n_prof
                # Tragflächenprofil: abgerundete Nasenkante (+x_loc), scharfe Hinterkante (-x_loc)
                u = math.cos(theta)  # -1..+1
                v = math.sin(theta)
                # Asymmetrische Sehne (30 % vor Achse, 70 % dahinter)
                x_raw = (u * 0.5 - 0.18) * chord
                # Tropfenform nach hinten verjüngt
                taper_h = 0.55 + 0.45 * max(0.0, (u + 1.0) * 0.5) ** 0.65
                y_raw = v * 0.5 * thick * taper_h
                # Pitch-Drehung um Blattlängsachse (Z)
                xl = x_raw * cp - y_raw * sp
                yl = x_raw * sp + y_raw * cp
                p_loc = Vector((xl, yl, rad_z))
                ring.append(rot_blatt @ p_loc)
            b_ringe.append(ring)

        # Loft mit roter Warnspitze an den äußeren Segmenten (ab Station 7 -> 54..60 m)
        v_ringe = [[bm_rot.verts.new(p) for p in r] for r in b_ringe]
        for i in range(len(v_ringe) - 1):
            r0, r1 = v_ringe[i], v_ringe[i + 1]
            m_id = 1 if i >= 7 else 0   # äußere 6 m signalrot
            for j in range(n_prof):
                jn = (j + 1) % n_prof
                f = bm_rot.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
                f.material_index = m_id
        bm_rot.faces.new(list(reversed(v_ringe[0]))).material_index = 0
        bm_rot.faces.new(v_ringe[-1]).material_index = 1

    neues_mesh_objekt(
        'rotor', bm_rot, col,
        materialien=[mats['windrad_weiss'], mats['windrad_rot']],
        loc=(0.0, nabe_y, naben_z),
        smooth=True,
    )

    # Boden auf Z = 0 sichern (X=0, Y=0 bleibt Turmachse!)
    zentriere_sammlung_auf_boden(col, x_mitte=False, y_mitte=False)
    return col


# ---------- 6. Straßenbrücke über Fluss (bruecke, 40 m Spannweite) ----------
def baue_bruecke(mats):
    """Beton-Straßenbrücke: 40 m Spannweite (Y = -20..+20), 2 Fahrspuren + Gehweg, Pfeiler auf Z = 0, Fahrbahn Z = 4,2 m."""
    col = stelle_sammlung_bereit('bruecke')
    bm = bmesh.new()

    span = 40.0       # exakte Spannweite 40 m entlang Y
    hy = span * 0.5   # 20.0 m
    z_deck = 4.20     # Fahrbahnoberkante (passt zu karte.py Flussbett -4,2 m -> Straße 0,0 m!)
    # Querschnitt entlang X:
    #   West-Notgehweg + Schrammbord: X = -5.6..-4.4
    #   2 Fahrspuren (je 3,5 m):      X = -4.4..+2.6  (Mitte X = -0.9)
    #   Ost-Gehweg (2,2 m breit):     X = +2.6..+5.0  (erhöht +0,16 m)
    #   Kappen/Geländerrand:          X = -5.85..+5.25 -> Gesamtbreite 11,1 m (später XY-zentriert)
    x_min, x_max = -5.70, 5.70

    # --- A. Vouten-Hohlkasten-Überbau (geschwungener Spannbeton-Träger über 2 Flusspfeiler) ---
    # 17 Längsstationen von Y = -20 bis +20 mit eleganter Voute über den Pfeilern bei Y = ±9,5 m
    ys = [-20.0, -17.5, -15.0, -12.5, -10.5, -9.5, -8.5, -6.0, -3.0, 0.0,
          3.0, 6.0, 8.5, 9.5, 10.5, 12.5, 15.0, 17.5, 20.0]
    deck_ringe = []
    for y in ys:
        # Vouten-Tiefe: mittig & am Widerlager 1,15 m hoch, über Pfeilern ±9,5 m kräftig 1,75 m
        d_pf = min(abs(y - 9.5), abs(y + 9.5))
        voute = 0.60 * math.exp(-((d_pf / 3.4) ** 2))
        z_bot = z_deck - (1.12 + voute)
        z_krag = z_deck - 0.34
        # Querschnitt (Kragarme außen + trapezförmiger Hohlkasten unten)
        prof = [
            Vector((x_min, y, z_deck)),
            Vector((x_max, y, z_deck)),
            Vector((x_max, y, z_krag)),
            Vector((x_max - 1.65, y, z_krag - 0.18)),
            Vector((x_max - 2.35, y, z_bot)),
            Vector((x_min + 2.35, y, z_bot)),
            Vector((x_min + 1.65, y, z_krag - 0.18)),
            Vector((x_min, y, z_krag)),
        ]
        deck_ringe.append(prof)
    loft_ringe_bm(bm, deck_ringe, deckel_unten=True, deckel_oben=True, mat_idx=0)

    # --- B. 2 Paare abgeschrägte Beton-Flusspfeiler bei Y = -9,5 und +9,5 (auf Z = 0) ---
    for py in (-9.5, 9.5):
        # Gemeinsamer Pfeiler-Sockel im Flussbett + 2 schlanke oval-abgeschrägte Scheibenpfeiler
        box_minmax_bm(bm, -4.4, 4.4, py - 1.15, py + 1.15, 0.0, 0.65, mat_idx=1)
        for px in (-2.55, 2.55):
            box_minmax_bm(bm, px - 0.85, px + 0.85, py - 0.72, py + 0.72, 0.60, z_deck - 1.65, mat_idx=0)
        # Querriegel / Lagerbank oben
        box_minmax_bm(bm, -3.55, 3.55, py - 0.82, py + 0.82, z_deck - 1.80, z_deck - 1.55, mat_idx=1)

    # --- C. Massive Beton-Widerlager mit Flügelwänden an beiden Enden (Y = -20 und +20, auf Z = 0) ---
    for seite in (-1, 1):
        y_a = seite * hy
        y_in = seite * (hy - 1.8)
        y0, y1 = min(y_a, y_in), max(y_a, y_in)
        box_minmax_bm(bm, x_min - 0.25, x_max + 0.25, y0, y1, 0.0, z_deck - 0.25, mat_idx=0)
        # Flügelwände seitlich leicht schräg auslaufend
        for sx in (x_min - 0.15, x_max + 0.15):
            box_minmax_bm(bm, sx - 0.28, sx + 0.28, y0 - 0.4, y1 + 0.4, 0.0, z_deck + 0.20, mat_idx=1)
        # Stahl-Übergangskonstruktion (Dehnfuge) an den Brückenenden
        box_minmax_bm(bm, -4.6, 2.6, y_a - 0.12 * seite - 0.12, y_a - 0.12 * seite + 0.12,
                      z_deck + 0.04, z_deck + 0.095, mat_idx=5)

    # --- D. Fahrbahndecke (2 Spuren à 3,5 m), Markierungen & erhöhter Gehweg ---
    # Asphaltfahrbahn (X = -4.5..+2.5, Breite 7,0 m)
    box_minmax_bm(bm, -4.55, 2.55, -hy, hy, z_deck, z_deck + 0.075, mat_idx=2)
    # West-Notgehweg / Schrammbord (X = -5.70..-4.55)
    box_minmax_bm(bm, x_min, -4.55, -hy, hy, z_deck, z_deck + 0.24, mat_idx=0)
    # Ost-Gehweg (2,5 m breit: X = +2.55..+5.70, hell gepflastert/betoniert)
    box_minmax_bm(bm, 2.55, x_max, -hy, hy, z_deck, z_deck + 0.24, mat_idx=4)
    # Durchgehende weiße Randlinien & gestrichelte Mittellinie (Mitte X = -1.0)
    for rx in (-4.32, 2.32):
        box_minmax_bm(bm, rx - 0.07, rx + 0.07, -hy + 0.3, hy - 0.3, z_deck + 0.074, z_deck + 0.088, mat_idx=3)
    for my in range(-18, 19, 6):
        box_minmax_bm(bm, -1.07, -0.93, my - 1.4, my + 1.4, z_deck + 0.074, z_deck + 0.088, mat_idx=3)

    # --- E. Schutzplanken (Fahrbahn/Gehweg) & Fußgängergeländer entlang der gesamten 40 m ---
    # Schutzplanke trennt Fahrbahn vom Ost-Gehweg (X = +2.72) & West-Kante (X = -4.72)
    for gx in (-4.75, 2.75):
        box_minmax_bm(bm, gx - 0.06, gx + 0.06, -hy + 0.1, hy - 0.1, z_deck + 0.62, z_deck + 0.86, mat_idx=5)
        for py in range(-19, 20, 2):
            box_minmax_bm(bm, gx - 0.04, gx + 0.04, py - 0.04, py + 0.04, z_deck + 0.24, z_deck + 0.86, mat_idx=5)

    # Äußere Brückengeländer (H 1,12 m über Kappe, verzinkter Stahl mit Handlauf & Füllstäben)
    for gx in (x_min + 0.14, x_max - 0.14):
        # Handlauf + 2 Mittelholme
        box_minmax_bm(bm, gx - 0.04, gx + 0.04, -hy, hy, z_deck + 1.26, z_deck + 1.34, mat_idx=5)
        box_minmax_bm(bm, gx - 0.025, gx + 0.025, -hy, hy, z_deck + 0.82, z_deck + 0.87, mat_idx=5)
        box_minmax_bm(bm, gx - 0.025, gx + 0.025, -hy, hy, z_deck + 0.44, z_deck + 0.49, mat_idx=5)
        for py in range(-20, 21, 2):
            box_minmax_bm(bm, gx - 0.035, gx + 0.035, py - 0.035, py + 0.035, z_deck + 0.24, z_deck + 1.30, mat_idx=5)

    neues_mesh_objekt(
        'bruecke_bauwerk', bm, col,
        materialien=[mats['beton_sicht'], mats['beton_dunkel'], mats['asphalt'],
                     mats['fahrbahn_weiss'], mats['pflaster_hell'], mats['stahl_verzinkt']],
        bevel=0.02, bevel_seg=1,
    )
    zentriere_sammlung_auf_boden(col, x_mitte=True, y_mitte=True)
    return col


def baue_alle_stadt_elemente(mats):
    """Erstellt Wohnhäuser 1–4, Schule, Straßen-Teile, Windrad und Brücke."""
    baue_wohnhaus_1(mats)
    baue_wohnhaus_2(mats)
    baue_wohnhaus_3(mats)
    baue_wohnhaus_4(mats)
    baue_schule(mats)
    baue_strasse_teile(mats)
    baue_windrad(mats)
    baue_bruecke(mats)
