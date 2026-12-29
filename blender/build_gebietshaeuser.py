"""
Begehbare Gebäude in den Gebieten (Funkelwald, Glutsand-Weiten, Frostzinnen) – außen und innen.

Außen: je Gebiet eine Datei gebietshaeuser_<wald|wueste|frost>.glb, je Gebäude ein Teil „gh_<name>“ (wie landmarks.glb).
  door        Türflügel (dreht sich beim Betreten), door_spot  Platz vor der Tür
  col_…       Kollision, fx_light  Laterne, fx_smoke  Rauch
Innen: je Gebäude interior_gh_<name>.glb (Aufbau wie die Dorf-Innenräume, build_interiors.py):
  door_exit   Ausgang, spot_chest  Truhe, spot_foe…  Plätze der Gegner, fx_light / fx_fire  Licht

Die Häuser sind verlassen: Bretter vor den Fenstern, Spinnweben, umgefallene Möbel, Sand oder Schnee,
der durch Ritzen hereinweht – drinnen haben sich Gegner eingenistet.

Aufruf:  python blender/build_gebietshaeuser.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT
from build_frostzinnen import snow_cap, icicles, export as export_many, preview as preview_many
import build_interiors as BI
from build_interiors import room, spot, hanging_lamp, table, shelf, bed, rug, candle

H = BI.H


# ---------------------------------------------------------------------------
#  Kleinteile außen
# ---------------------------------------------------------------------------
def boarded(b, side, W, D, u, z, w=0.85, h=0.9, wood='woodWeathered'):
    """vernageltes Fenster: dunkle Öffnung, zwei schräge Bretter"""
    face(b, W, D, side, u, z)
    b.box('woodDark', w + 0.18, 0.12, h + 0.18, 0, -0.02, 0, bev=0.03)
    b.box('ink', w, 0.06, h, 0, -0.05, 0, bev=0)
    for k, a in enumerate((0.45, -0.38)):
        b.box(wood, w + 0.35, 0.06, 0.16, 0, -0.1 - k * 0.02, (k - 0.5) * 0.2, ry=a, bev=0.015)
        for s in (-1, 1):
            b.box('iron', 0.04, 0.03, 0.04, s * (w / 2 + 0.05), -0.14, (k - 0.5) * 0.2 + s * a * 0.4, bev=0)
    b.pop()


def cobweb_corner(b, x, y, z, s=0.6, rz=0.0):
    """Spinnweben in einer Ecke: feine Fäden als dünne, helle Balken"""
    b.push(x, y, z, rz=rz)
    for i in range(5):
        a = i / 4 * math.pi / 2
        b.box('silk', 0.012, s, 0.012, s / 2 * math.cos(a) * 0.0, 0, 0, rx=0, ry=0, rz=a, bev=0)
    for r in (0.25, 0.45):
        for i in range(4):
            a0, a1 = i / 4 * math.pi / 2, (i + 1) / 4 * math.pi / 2
            p0 = (r * s * math.cos(a0), r * s * math.sin(a0))
            p1 = (r * s * math.cos(a1), r * s * math.sin(a1))
            L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
            b.box('silk', L, 0.01, 0.01, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0, rz=math.atan2(p1[1] - p0[1], p1[0] - p0[0]), bev=0)
    b.pop()


def web_wall(b, x, y, z, s=0.9, face_rz=0.0):
    """Spinnennetz flach an einer Wand (Kreis aus Fäden)"""
    b.push(x, y, z, rz=face_rz)
    for i in range(6):
        b.box('silk', s, 0.01, 0.012, 0, 0, 0, ry=i * math.pi / 6, bev=0)
    for r in (0.15, 0.3, 0.45):
        n = 8
        for i in range(n):
            a = (i + 0.5) / n * math.pi * 2
            b.box('silk', r * s * 0.8, 0.01, 0.01, r * s * math.cos(a), 0, r * s * math.sin(a), ry=-a + math.pi / 2, bev=0)
    b.pop()


def mushrooms(b, x, y, rnd, n=4, s=1.0):
    for i in range(n):
        px, py = x + rnd.uniform(-0.35, 0.35) * s, y + rnd.uniform(-0.35, 0.35) * s
        h = rnd.uniform(0.12, 0.3) * s
        b.cyl('cream', 0.035 * s, 0.045 * s, h, 6, px, py, h / 2)
        b.ico(rnd.choice(('shroomCap', 'roofRed', 'shroomCap')), 0.11 * s, px, py, h, sz=0.55)


def sand_pile(b, x, y, r, rnd, mat='sand'):
    b.ico(mat, r, x, y, 0.0, sx=rnd.uniform(1.0, 1.5), sy=rnd.uniform(0.8, 1.2), sz=0.32, sub=2, rz=rnd.uniform(0, 6))


def pot(b, x, y, s=1.0, mat='adobeDark', z=0.0, lying=False):
    rx = math.pi / 2 if lying else 0
    zc = z + (0.22 * s if lying else 0.28 * s)
    b.ico(mat, 0.26 * s, x, y, zc, sz=1.1, sub=2)
    if not lying:
        b.cyl(mat, 0.12 * s, 0.14 * s, 0.14 * s, 8, x, y, zc + 0.3 * s)
        b.cyl('ink', 0.09 * s, 0.09 * s, 0.02, 8, x, y, zc + 0.38 * s)


def broken_crate(b, x, y, rz=0.0, s=0.6):
    b.push(x, y, 0, rz=rz)
    b.box('woodWeathered', s, s, s * 0.55, 0, 0, s * 0.27, bev=0.02)
    b.box('woodDark', s + 0.02, s + 0.02, 0.07, 0, 0, 0.05, bev=0.01)
    b.box('woodWeathered', s * 0.9, 0.05, 0.12, 0.1, s * 0.7, 0.03, rz=0.6, bev=0.01)   # abgerissenes Brett
    b.box('woodWeathered', s * 0.7, 0.05, 0.12, -0.2, -s * 0.75, 0.03, rz=-0.3, bev=0.01)
    b.pop()


def door_planks(b, side, W, D, u, z0, w, h, col):
    """Tür ohne Bogen, aus groben Brettern (für Lehm- und Steinhäuser)"""
    door(b, side, W, D, u=u, z0=z0, w=w, h=h, col=col, arch=False)


# ---------------------------------------------------------------------------
#  Funkelwald
# ---------------------------------------------------------------------------
def ext_jaegerhuette():
    """Verlassene Jägerhütte: Bretterwände, moosiges Dach, Geweih über der Tür, Holzstapel, Pilze"""
    b = Builder('gh_jaegerhuette')
    rnd = random.Random(11)
    W, D, Hh = 6.0, 5.0, 2.7
    plinth(b, W, D, 0.3)
    walls(b, W, D, Hh, 0.3, 'planks', 'woodWeathered')
    gable_roof(b, W, D, 0.3 + Hh, 2.0, 'roofGreen', wall='woodWeathered', gable_style='plain')
    # Moos auf dem Dach
    for i in range(9):
        b.ico(rnd.choice(('moss', 'mossDark')), rnd.uniform(0.3, 0.55), rnd.uniform(-W / 2, W / 2), rnd.choice((-1, 1)) * rnd.uniform(0.6, 1.8),
              0.3 + Hh + 1.0 + rnd.uniform(-0.3, 0.3), sz=0.35)
    door(b, 'front', W, D, u=-0.9, z0=0.3, col='woodDark')
    boarded(b, 'front', W, D, 1.3, 1.55)
    boarded(b, 'left', W, D, 0.3, 1.6, w=0.7, h=0.7)
    window(b, 'right', W, D, 0, 1.6, w=0.7, h=0.7, shutter='woodWeathered', box=False)
    # Geweih über der Tür
    face(b, W, D, 'front', -0.9, 0.3 + 2.35)
    b.box('woodDark', 0.4, 0.08, 0.3, 0, -0.06, 0, bev=0.03)
    for s in (-1, 1):
        b.cyl('cream', 0.035, 0.02, 0.55, 5, s * 0.22, -0.12, 0.2, ry=s * 0.7)
        b.cyl('cream', 0.025, 0.012, 0.25, 5, s * 0.33, -0.12, 0.33, ry=-s * 0.2)
    b.pop()
    chimney(b, 1.6, 1.0, 0.3 + Hh + 0.6, 1.6)
    # Holzstapel, Hackklotz mit Axt, Pilze am Sockel, Spinnennetz in der Ecke
    for r_ in range(3):
        for c in range(5 - r_):
            b.cyl('wood', 0.14, 0.14, 1.1, 7, W / 2 + 0.5, -D / 2 + 0.7 + c * 0.29 + r_ * 0.14, 0.15 + r_ * 0.25, rx=0)
    b.cyl('woodDark', 0.3, 0.32, 0.5, 8, -W / 2 - 0.8, -D / 2 - 0.5, 0.25)
    b.box('iron', 0.3, 0.05, 0.18, -W / 2 - 0.75, -D / 2 - 0.5, 0.62, ry=0.5, bev=0.01)
    b.cyl('wood', 0.03, 0.03, 0.7, 5, -W / 2 - 0.95, -D / 2 - 0.5, 0.75, ry=0.5)
    mushrooms(b, -W / 2 + 0.3, -D / 2 - 0.3, rnd, 5)
    mushrooms(b, W / 2 - 0.4, D / 2 + 0.25, rnd, 3)
    web_wall(b, W / 2 - 0.35, -D / 2 - 0.25, 2.3, 0.8)
    lantern(b, 'front', W, D, 0.25, 2.45)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_holz', W / 2 + 0.5, -D / 2 + 1.3, 0.6, 1.6)
    collider(b, 'col_klotz', -W / 2 - 0.8, -D / 2 - 0.5, 0.7, 0.7)
    return b


def ext_steinkeller():
    """Alter Vorratsspeicher aus Stein: halb im Hang, schweres Holztor, Efeu, Spinnweben"""
    b = Builder('gh_steinkeller')
    rnd = random.Random(23)
    W, D, Hh = 6.5, 5.5, 2.5
    plinth(b, W, D, 0.3)
    walls(b, W, D, Hh, 0.3, 'stone', 'stoneMid')
    gable_roof(b, W, D, 0.3 + Hh, 1.7, 'roofPurple', wall='stoneMid', gable_style='plain')
    door(b, 'front', W, D, u=0, z0=0.3, w=1.3, h=2.0, col='woodDark')
    boarded(b, 'front', W, D, -2.1, 1.6, w=0.6, h=0.6)
    boarded(b, 'front', W, D, 2.1, 1.6, w=0.6, h=0.6)
    # Hügel an der Rückseite (halb im Hang)
    for i in range(6):
        b.ico(rnd.choice(('grassDark', 'moss', 'grass')), rnd.uniform(1.3, 2.0), rnd.uniform(-W / 2, W / 2), D / 2 + rnd.uniform(0.3, 1.2),
              rnd.uniform(0.2, 0.8), sz=0.5, sub=2)
    for x in (-1.6, 1.4):
        b.box('stoneDark', 0.5, 0.5, 0.3, x, -D / 2 - 0.4, 0.15, rz=rnd.uniform(0, 1), bev=0.06)
    barrel(b, -W / 2 - 0.5, -D / 2 + 0.4, s=0.9)
    barrel(b, -W / 2 - 0.5, -D / 2 + 1.2, s=0.8, lying=True)
    broken_crate(b, W / 2 + 0.6, -D / 2 + 0.4, rz=0.3)
    web_wall(b, -0.9, -D / 2 - 0.2, 2.35, 0.7)
    web_wall(b, 0.95, -D / 2 - 0.2, 2.0, 0.55)
    mushrooms(b, W / 2 + 0.3, -D / 2 - 0.3, rnd, 4)
    lantern(b, 'front', W, D, -1.25, 2.2)
    collider(b, 'col_main', 0, 0.4, W + 0.3, D + 1.1)
    collider(b, 'col_fass', -W / 2 - 0.5, -D / 2 + 0.8, 0.8, 1.6)
    collider(b, 'col_kiste', W / 2 + 0.6, -D / 2 + 0.4, 0.7, 0.7)
    return b


def int_jaegerhuette():
    b = Builder('interior_gh_jaegerhuette')
    rnd = random.Random(5)
    W, D = 10, 8
    room(b, W, D, floor='planks', wall='woodDark', beams=True)
    # umgefallener Tisch, Stühle, Bett mit zerwühlter Decke, Fellteppich, Trophäen, Pilze aus den Dielen
    b.push(-1.5, 0.6, 0, rz=0.3)
    b.box('wood', 1.4, 0.08, 0.9, 0, 0, 0.45, rx=math.pi / 2, bev=0.02)            # Tischplatte hochkant
    for s in (-1, 1):
        b.box('woodDark', 0.08, 0.7, 0.08, s * 0.55, -0.4, 0.82, bev=0.01)
    b.pop()
    collider(b, 'col_tisch', -1.5, 0.6, 1.6, 0.8)
    b.box('woodDark', 0.42, 0.42, 0.06, 0.2, -0.6, 0.03, rz=0.6, bev=0.01)       # umgefallener Hocker
    b.cyl('woodDark', 0.03, 0.03, 0.45, 5, 0.2, -0.3, 0.2, rx=1.2)
    bed(b, -3.7, 2.4, 'roofGreen')
    rug(b, 0.8, 1.0, 2.2, 1.5, 'wolfFur', 'woodDark')
    for x in (-2.0, 0.0, 2.0):     # Trophäenbretter an der Rückwand
        b.box('woodDark', 0.5, 0.08, 0.4, x, D / 2 - 0.06, 2.1, bev=0.03)
        for s in (-1, 1):
            b.cyl('cream', 0.03, 0.015, 0.45, 5, x + s * 0.15, D / 2 - 0.12, 2.35, ry=s * 0.6)
    b.cyl('woodDark', 0.03, 0.03, 1.4, 5, 3.6, D / 2 - 0.15, 1.6, rx=0.15)      # Bogen an der Wand
    b.box('wolfFur', 0.9, 0.06, 1.0, 4.3, D / 2 - 0.05, 1.4, bev=0.05)            # Fell an der Wand
    shelf(b, 2.5, D, w=1.8, rows=2, items='jars', z0=1.2)
    for (x, y) in ((-4.2, -2.8), (3.8, 1.6), (-0.4, 3.2), (4.3, -3.0)):
        mushrooms(b, x, y, rnd, 5, 1.2)
    # Spinnweben in den Ecken
    for (x, y, rz) in ((-W / 2 + 0.05, D / 2 - 0.05, -math.pi / 2), (W / 2 - 0.05, D / 2 - 0.05, math.pi)):
        cobweb_corner(b, x, y, H - 0.1, 0.9, rz)
    broken_crate(b, 3.9, -1.0, rz=0.4)
    collider(b, 'col_kiste', 3.9, -1.0, 0.8, 0.8)
    # Kamin mit Glut
    BI.fireplace(b, -1.2, D, w=1.6)
    hanging_lamp(b, 1.0, -0.5)
    spot(b, 'spot_chest', 3.6, 2.8, face=math.pi)
    for i, (x, y) in enumerate(((-2.6, -1.6), (1.6, 0.9), (2.6, -1.9), (-0.4, 2.2))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


def int_steinkeller():
    b = Builder('interior_gh_steinkeller')
    rnd = random.Random(7)
    W, D = 11, 8
    room(b, W, D, floor='stone', wall='stone', beams=True)
    # Regale mit Gläsern, Säcke, Fässer, Spinnennetze überall (hier wohnen die Spinnchen)
    shelf(b, -3.2, D, w=2.4, rows=3, items='jars', z0=0.8)
    shelf(b, 1.8, D, w=2.4, rows=3, items='books', z0=0.8)
    for (x, y) in ((-4.6, 1.5), (-4.6, 0.7), (-4.2, 2.6)):
        barrel(b, x, y, s=0.95)
    collider(b, 'col_faesser', -4.5, 1.6, 1.0, 2.6)
    for (x, y, rz) in ((4.4, 2.6, 0.3), (4.5, 1.8, -0.4), (3.8, 2.9, 0.1)):
        BI.sack(b, x, y, rz=rz)
    collider(b, 'col_saecke', 4.3, 2.4, 1.4, 1.4)
    broken_crate(b, 4.2, -1.6, rz=0.2, s=0.7)
    crate(b, 4.4, -0.6, rz=-0.2)
    collider(b, 'col_kisten', 4.3, -1.1, 1.0, 1.8)
    for (x, y, z, rz) in ((-2.0, D / 2 - 0.12, 2.1, 0.0), (3.6, D / 2 - 0.12, 1.6, 0.0)):
        web_wall(b, x, y, z, 1.3, rz)
    for (x, z, rz) in ((-W / 2 + 0.1, 1.9, math.pi / 2), (W / 2 - 0.1, 2.0, math.pi / 2)):
        web_wall(b, x, 0.6, z, 1.1, rz)
    for (x, y, rz) in ((-W / 2 + 0.05, D / 2 - 0.05, -math.pi / 2), (W / 2 - 0.05, D / 2 - 0.05, math.pi)):
        cobweb_corner(b, x, y, H - 0.1, 1.1, rz)
    # Kokons an der Decke
    for (x, y) in ((-1.0, 1.0), (1.4, 2.4)):
        b.cyl('woodDark', 0.01, 0.01, 0.6, 3, x, y, H - 0.3)
        b.ico('silk', 0.22, x, y, H - 0.85, sz=1.8, sub=2)
    hanging_lamp(b, 0.2, 0.0)
    b.empty('fx_light', -3.5, -2.5, 1.2, (0.2, 0.2, 0.2))
    candle(b, -3.5, -2.5, 0.0)
    spot(b, 'spot_chest', 0.0, 3.0, face=math.pi)
    for i, (x, y) in enumerate(((-2.4, -1.4), (2.2, -1.0), (-1.4, 1.6), (1.8, 1.4), (0.2, -0.4))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


# ---------------------------------------------------------------------------
#  Glutsand-Weiten
# ---------------------------------------------------------------------------
def flat_roof(b, W, D, z0, mat='adobe', edge='adobeDark', vigas=True):
    """flaches Dach mit Brüstung und herausstehenden Balkenköpfen"""
    b.box(mat, W + 0.2, D + 0.2, 0.25, 0, 0, z0 + 0.12, bev=0.06)
    for sx in (-1, 1):
        b.box(edge, 0.25, D + 0.2, 0.35, sx * (W / 2), 0, z0 + 0.4, bev=0.06)
    for sy in (-1, 1):
        b.box(edge, W + 0.2, 0.25, 0.35, 0, sy * (D / 2), z0 + 0.4, bev=0.06)
    if vigas:
        for i in range(int(W / 0.9)):
            x = -W / 2 + 0.45 + i * 0.9
            b.cyl('woodWeathered', 0.08, 0.08, 0.45, 6, x, -D / 2 - 0.2, z0 - 0.12, rx=math.pi / 2)


def ext_lehmhaus():
    """Verlassenes Lehmhaus: dicke runde Wände, flaches Dach, Sonnensegel, Krüge, Sandverwehungen"""
    b = Builder('gh_lehmhaus')
    rnd = random.Random(31)
    W, D, Hh = 6.0, 5.0, 2.9
    b.box('adobeDark', W + 0.4, D + 0.4, 0.25, 0, 0, 0.12, bev=0.08)
    b.box('adobe', W, D, Hh, 0, 0, 0.25 + Hh / 2, bev=0.22)
    # Risse und abgeplatzter Putz
    for i in range(10):
        side = rnd.choice(('front', 'left', 'right'))
        L = W if side == 'front' else D
        face(b, W, D, side, rnd.uniform(-L / 2 + 0.4, L / 2 - 0.4), rnd.uniform(0.6, Hh))
        b.box(rnd.choice(('adobeDark', 'sandstone')), rnd.uniform(0.3, 0.7), 0.04, rnd.uniform(0.15, 0.35), 0, -0.01, 0, bev=0.02)
        b.pop()
    flat_roof(b, W, D, 0.25 + Hh)
    door(b, 'front', W, D, u=-0.6, z0=0.25, w=1.1, h=2.0, col='woodWeathered', arch=False)
    face(b, W, D, 'front', -0.6, 0.25 + 2.2)
    b.box('clothRed', 1.6, 0.9, 0.04, 0, -0.45, 0, rx=-0.35, bev=0.01)            # zerrissenes Sonnensegel
    b.box('clothRed', 0.5, 0.35, 0.03, 0.4, -0.95, -0.18, rx=-1.0, bev=0)
    for s in (-1, 1):
        b.cyl('woodWeathered', 0.04, 0.04, 2.4, 5, s * 0.75, -0.85, -1.2)
    b.pop()
    boarded(b, 'front', W, D, 1.6, 1.7, w=0.7, h=0.6, wood='woodWeathered')
    boarded(b, 'right', W, D, 0.4, 1.7, w=0.6, h=0.6)
    for (x, y, s, ly) in ((W / 2 + 0.4, -D / 2 + 0.3, 1.0, False), (W / 2 + 0.5, -D / 2 + 1.0, 0.8, False), (W / 2 + 0.9, -D / 2 - 0.2, 0.9, True)):
        pot(b, x, y, s, lying=ly)
    for (x, y, r) in ((-W / 2 - 0.3, D * 0.1, 1.2), (W / 2 + 0.2, D / 2, 1.0), (-W / 2 + 0.6, -D / 2 - 0.4, 0.7), (1.2, D / 2 + 0.3, 1.1)):
        sand_pile(b, x, y, r, rnd)
    b.cyl('deadWood', 0.06, 0.06, 1.4, 5, -W / 2 - 0.6, -D / 2 - 0.6, 0.55, rx=0.5, rz=0.4)
    b.empty('fx_light', -0.6, -D / 2 - 0.5, 1.9, (0.2, 0.2, 0.2))
    collider(b, 'col_main', 0, 0, W + 0.5, D + 0.5)
    collider(b, 'col_kruege', W / 2 + 0.6, -D / 2 + 0.4, 1.0, 1.6)
    return b


def ext_karawanserei():
    """Verfallene Karawanserei: Sandstein, Kuppel, Bogentor, Säulen, Ladung der Karawane"""
    b = Builder('gh_karawanserei')
    rnd = random.Random(37)
    W, D, Hh = 7.5, 6.0, 3.2
    b.box('sandstoneDark', W + 0.5, D + 0.5, 0.3, 0, 0, 0.15, bev=0.06)
    walls(b, W, D, Hh, 0.3, 'stone', 'sandstone')
    flat_roof(b, W, D, 0.3 + Hh, mat='sandstone', edge='sandstoneDark', vigas=False)
    # Kuppel (zur Hälfte eingestürzt: dunkle Öffnung)
    b.cyl('sandstoneDark', 1.7, 1.7, 0.4, 16, 0.6, 0.6, 0.3 + Hh + 0.45)
    b.ico('sandstoneLight', 1.6, 0.6, 0.6, 0.3 + Hh + 0.6, sz=0.75, sub=2)
    b.ico('ink', 0.6, 1.3, 0.0, 0.3 + Hh + 1.4, sx=1.0, sy=0.6, sz=0.35, sub=1)
    b.ico('turquoise', 0.18, 0.6, 0.6, 0.3 + Hh + 1.85, sz=1.2)
    # Bogentor mit Rahmen aus hellem Stein
    door(b, 'front', W, D, u=0, z0=0.3, w=1.4, h=2.2, col='woodWeathered', arch=True)
    for s in (-1, 1):   # Säulen neben dem Tor
        face(b, W, D, 'front', s * 1.45, 0.3)
        b.cyl('sandstoneLight', 0.2, 0.22, 2.6, 10, 0, -0.35, 1.3)
        b.box('sandstoneDark', 0.55, 0.55, 0.2, 0, -0.35, 2.65, bev=0.04)
        b.box('sandstoneDark', 0.55, 0.55, 0.2, 0, -0.35, 0.1, bev=0.04)
        b.pop()
    boarded(b, 'front', W, D, -2.7, 1.8, w=0.6, h=0.8)
    boarded(b, 'front', W, D, 2.7, 1.8, w=0.6, h=0.8)
    # Ladung: Kisten, Säcke, Teppichrolle, Krüge; eingestürzte Mauer an der Seite
    for (x, y, rz) in ((-W / 2 - 0.6, -D / 2 + 0.5, 0.2), (-W / 2 - 0.7, -D / 2 + 1.3, -0.3)):
        crate(b, x, y, rz=rz)
    broken_crate(b, -W / 2 - 0.4, -D / 2 - 0.5, rz=0.6)
    b.cyl('clothTeal', 0.22, 0.22, 1.6, 10, W / 2 + 0.6, -D / 2 + 0.2, 0.22, ry=math.pi / 2, rz=0.4)
    pot(b, W / 2 + 0.5, -D / 2 + 1.1, 0.9)
    for i in range(6):
        b.box(rnd.choice(('sandstone', 'sandstoneDark')), rnd.uniform(0.4, 0.8), rnd.uniform(0.3, 0.5), rnd.uniform(0.25, 0.4),
              W / 2 + rnd.uniform(0.3, 1.4), rnd.uniform(0, D / 2), rnd.uniform(0.1, 0.3), rz=rnd.uniform(0, 3), bev=0.05)
    for (x, y, r) in ((-W / 2, D / 2, 1.4), (W / 2 + 0.6, D * 0.3, 1.0), (-1.8, -D / 2 - 0.6, 0.6)):
        sand_pile(b, x, y, r, rnd)
    b.empty('fx_light', 0, -D / 2 - 0.6, 2.2, (0.2, 0.2, 0.2))
    collider(b, 'col_main', 0, 0, W + 0.4, D + 0.4)
    collider(b, 'col_ladung', -W / 2 - 0.6, -D / 2 + 0.5, 1.2, 2.2)
    collider(b, 'col_truemmer', W / 2 + 0.8, 0.8, 1.4, 2.4)
    return b


def int_lehmhaus():
    b = Builder('interior_gh_lehmhaus')
    rnd = random.Random(41)
    W, D = 10, 8
    room(b, W, D, floor='sand', wall='adobe', beams=True)
    rug(b, -1.0, 0.6, 3.0, 2.0, 'clothRed', 'clothSun')
    rug(b, 2.4, -1.6, 1.6, 1.2, 'clothTeal', 'sandCloth')
    for (x, y, s) in ((-4.2, 3.0, 1.1), (-3.5, 3.2, 0.9), (-4.4, 2.2, 0.8), (4.2, 3.1, 1.0)):
        pot(b, x, y, s)
    pot(b, -2.6, -2.4, 0.9, lying=True)
    collider(b, 'col_kruege', -4.0, 2.8, 1.6, 1.4)
    # Nische mit Kissen, niedriger Tisch, Webrahmen
    b.box('adobeDark', 3.0, 1.0, 0.5, 1.2, D / 2 - 0.6, 0.25, bev=0.12)
    for i, c in enumerate(('clothRed', 'clothTeal', 'clothSun')):
        b.ico(c, 0.35, 0.4 + i * 0.8, D / 2 - 0.6, 0.6, sz=0.5)
    collider(b, 'col_nische', 1.2, D / 2 - 0.6, 3.0, 1.0)
    table(b, -1.0, 0.6, w=1.2, d=0.8, stools=False)
    b.push(4.2, 0.6, 0)
    for s in (-1, 1):
        b.box('woodWeathered', 0.08, 0.08, 1.8, s * 0.6, 0, 0.9, bev=0.01)
    b.box('woodWeathered', 1.4, 0.08, 0.08, 0, 0, 1.75, bev=0.01)
    b.box('clothRed', 1.0, 0.03, 0.9, 0, 0, 1.15, bev=0)
    b.pop()
    collider(b, 'col_webrahmen', 4.2, 0.6, 1.4, 0.5)
    # Sand, der durch die Ritzen hereinweht
    for (x, y, r) in ((-W / 2 + 0.6, -1.0, 0.9), (W / 2 - 0.5, -2.6, 0.8), (0.6, D / 2 - 1.5, 0.6), (-2.2, -D / 2 + 0.9, 0.5)):
        sand_pile(b, x, y, r, rnd)
    BI.back_window(b, D, -2.4, w=0.8)
    hanging_lamp(b, 0.4, -0.2)
    spot(b, 'spot_chest', 3.6, 2.7, face=math.pi)
    for i, (x, y) in enumerate(((-2.8, -1.2), (2.0, 0.6), (0.4, -2.2), (-0.8, 2.0))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


def int_karawanserei():
    b = Builder('interior_gh_karawanserei')
    rnd = random.Random(43)
    W, D = 12, 9
    room(b, W, D, floor='sand', wall='sandstone', beams=False, door_w=1.8)
    # Säulenhalle: vier Säulen mit Kapitell
    for (x, y) in ((-2.6, -0.8), (2.6, -0.8), (-2.6, 2.4), (2.6, 2.4)):
        b.cyl('sandstoneLight', 0.32, 0.36, H, 12, x, y, H / 2)
        b.box('sandstoneDark', 0.85, 0.85, 0.22, x, y, H - 0.12, bev=0.04)
        b.box('sandstoneDark', 0.85, 0.85, 0.2, x, y, 0.1, bev=0.04)
        collider(b, f'col_saeule_{int(x * 10)}_{int(y * 10)}', x, y, 0.8, 0.8)
    # Ladung der Karawane: Kisten, Säcke, Teppiche, Wasserschläuche
    for (x, y, rz) in ((-5.0, 3.4, 0.1), (-4.3, 3.6, -0.2), (-5.1, 2.6, 0.3)):
        crate(b, x, y, rz=rz, s=0.7)
    crate(b, -4.6, 3.4, z=0.7, s=0.5, rz=0.5)
    collider(b, 'col_kisten', -4.7, 3.2, 1.6, 1.6)
    for i, c in enumerate(('clothRed', 'clothTeal', 'clothSun')):
        b.cyl(c, 0.2, 0.2, 1.8, 10, 4.6, 3.6 - i * 0.45, 0.2, ry=math.pi / 2)
    collider(b, 'col_teppiche', 4.6, 3.1, 1.9, 1.5)
    for (x, y, rz) in ((5.0, -2.8, 0.2), (4.4, -3.2, -0.3)):
        BI.sack(b, x, y, rz=rz)
    broken_crate(b, -5.0, -2.6, rz=0.3, s=0.7)
    pot(b, -4.3, -3.2, 1.0, lying=True)
    rug(b, 0, 0.8, 3.4, 2.4, 'clothRed', 'clothSun')
    for (x, y, r) in ((-W / 2 + 0.6, 0.2, 1.0), (W / 2 - 0.6, 0.8, 0.9), (1.4, D / 2 - 0.8, 0.7), (-1.6, -D / 2 + 1.0, 0.6)):
        sand_pile(b, x, y, r, rnd)
    # Licht von oben durch das Loch in der Kuppel
    b.empty('fx_shaft', 0.0, D / 2 - 0.1, 2.0, (0.6, 0.1, 0.6))
    b.empty('fx_light', 0, 1.0, 2.6, (0.2, 0.2, 0.2))
    b.empty('fx_fire', -1.0, -2.6, 0.2, (0.2, 0.2, 0.2))
    for k in range(7):   # Feuerstelle in der Mitte (Reisende haben hier gelagert)
        a = k / 7 * math.pi * 2
        b.ico('stoneDark', 0.16, -1.0 + math.cos(a) * 0.4, -2.6 + math.sin(a) * 0.4, 0.08, sz=0.7)
    b.cyl('charcoal', 0.3, 0.3, 0.06, 8, -1.0, -2.6, 0.03)
    spot(b, 'spot_chest', 0.0, 3.6, face=math.pi)
    for i, (x, y) in enumerate(((-1.4, 1.0), (1.4, 1.0), (-3.8, -1.0), (3.6, 0.6), (0.2, -1.6))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


# ---------------------------------------------------------------------------
#  Frostzinnen
# ---------------------------------------------------------------------------
def snowy_roof(b, W, D, zt, rh, rnd, roof='shingle'):
    """Satteldach (First entlang x) mit dicker Schneedecke und Eiszapfen"""
    for sx in (-1, 1):
        b.hull('woodAlpineDark', [(sx * W / 2, -D / 2, zt), (sx * W / 2, D / 2, zt), (sx * W / 2, 0, zt + rh),
                                  (sx * (W / 2 - 0.2), -D / 2, zt), (sx * (W / 2 - 0.2), D / 2, zt), (sx * (W / 2 - 0.2), 0, zt + rh)])
    ang = math.atan2(rh, D / 2)
    L = math.hypot(D / 2, rh) + 0.55
    for sy in (-1, 1):
        cy, cz = sy * (D / 4 + 0.22), zt + rh / 2 - 0.16
        b.box(roof, W + 1.0, L, 0.12, 0, cy, cz, rx=-sy * ang, bev=0.03)
        b.box('snow', W + 0.9, L - 0.55, 0.26, 0, cy - sy * 0.22 * math.cos(ang), cz + 0.19 + 0.22 * math.sin(ang), rx=-sy * ang, bev=0.12)
        icicles(b, -W / 2 - 0.5, W / 2 + 0.5, sy * (D / 2 + 0.72), zt - 0.3, rnd, L=(0.2, 0.7))
    snow_cap(b, 0, 0, zt + rh + 0.05, 0.45, 0.2, sx=W * 1.1, sy=0.7)


def ext_berghuette():
    """Verschneite Berghütte: Blockwände, schwere Tür, vernagelte Fenster, Ski und Schaufel, Schneewehen"""
    b = Builder('gh_berghuette')
    rnd = random.Random(53)
    W, D, Hh = 6.5, 5.0, 2.4
    b.box('rockCold', W + 0.3, D + 0.3, 0.5, 0, 0, 0.25, bev=0.06)
    for i in range(int(Hh / 0.26)):
        z = 0.62 + i * 0.26
        mat = 'woodAlpine' if i % 2 else 'woodAlpineDark'
        b.box(mat, W + (0.25 if i % 2 else 0.05), 0.24, 0.25, 0, -D / 2, z, bev=0.05)
        b.box(mat, W + (0.25 if i % 2 else 0.05), 0.24, 0.25, 0, D / 2, z, bev=0.05)
        b.box(mat, 0.24, D + (0.05 if i % 2 else 0.25), 0.25, -W / 2, 0, z, bev=0.05)
        b.box(mat, 0.24, D + (0.05 if i % 2 else 0.25), 0.25, W / 2, 0, z, bev=0.05)
    b.box('woodAlpineDark', W - 0.2, D - 0.2, Hh, 0, 0, 0.5 + Hh / 2, bev=0.02)
    snowy_roof(b, W, D, 0.5 + Hh, D * 0.36, rnd)
    door(b, 'front', W, D, u=-1.2, z0=0.5, w=1.0, h=1.85, col='woodAlpineDark', arch=False)
    boarded(b, 'front', W, D, 1.4, 1.6, w=0.8, h=0.7, wood='woodAlpine')
    boarded(b, 'left', W, D, 0, 1.6, w=0.6, h=0.6, wood='woodAlpine')
    # Ski und Schaufel an der Wand, Schlitten umgekippt
    for k in range(2):
        b.box('roofRed', 0.09, 0.03, 1.9, W / 2 + 0.16, -D / 2 + 0.8 + k * 0.2, 1.1, ry=0.12, bev=0.01)
    b.cyl('woodAlpineDark', 0.025, 0.025, 1.3, 5, W / 2 + 0.18, -D / 2 + 1.5, 0.9, ry=-0.2)
    b.box('iron', 0.28, 0.04, 0.32, W / 2 + 0.22, -D / 2 + 1.62, 0.3, ry=-0.2, bev=0.01)
    b.push(-W / 2 - 0.9, -D / 2 + 0.6, 0.0, rz=0.5)
    for s in (-1, 1):
        b.box('woodAlpineDark', 1.3, 0.05, 0.06, 0, s * 0.22, 0.5, rx=0.0, bev=0.01)
    b.box('woodAlpine', 1.1, 0.5, 0.05, 0, 0, 0.3, rx=1.2, bev=0.01)
    b.pop()
    for (x, y, r) in ((-W / 2 - 0.2, D * 0.2, 1.0), (W / 2 + 0.3, D * 0.2, 0.9), (0.6, -D / 2 - 0.5, 0.7), (0, D / 2 + 0.3, 1.1)):
        snow_cap(b, x, y, 0.2, r, 0.4, sx=1.3, mat='snowShade')
    lantern(b, 'front', W, D, -0.35, 2.25)
    collider(b, 'col_main', 0, 0, W + 0.4, D + 0.4)
    collider(b, 'col_schlitten', -W / 2 - 0.9, -D / 2 + 0.6, 1.3, 1.0)
    return b


def ext_eishaus():
    """Halb vereistes Steinhaus am Bergsee: Steinmauern, Eis an den Wänden, Eiszapfen, Kristalle"""
    b = Builder('gh_eishaus')
    rnd = random.Random(59)
    W, D, Hh = 6.5, 5.5, 2.6
    plinth(b, W, D, 0.35)
    walls(b, W, D, Hh, 0.35, 'stone', 'rockCold')
    snowy_roof(b, W, D, 0.35 + Hh, D * 0.34, rnd, roof='rockColdDark')
    door(b, 'front', W, D, u=0.6, z0=0.35, w=1.1, h=1.95, col='woodAlpineDark', arch=True)
    boarded(b, 'front', W, D, -1.8, 1.6, w=0.7, h=0.7, wood='woodAlpine')
    # Eispanzer an einer Ecke, Kristalle, gefrorene Fässer
    for i in range(6):
        b.ico(rnd.choice(('ice', 'iceLight', 'glacier')), rnd.uniform(0.5, 0.9), -W / 2 + rnd.uniform(-0.2, 0.6), rnd.uniform(-D / 2, D / 2),
              rnd.uniform(0.3, 2.2), sx=0.6, sz=1.3, sub=1, rz=rnd.uniform(0, 3))
    for k in range(4):
        h = rnd.uniform(0.6, 1.2)
        b.cyl('crystalIce', 0.18, 0.02, h, 5, W / 2 + 0.5 + k * 0.2, -D / 2 + 0.4 + k * 0.25, h / 2, rx=rnd.uniform(-0.3, 0.3), ry=rnd.uniform(-0.3, 0.3))
    barrel(b, -W / 2 - 0.6, -D / 2 - 0.2, s=0.9)
    snow_cap(b, -W / 2 - 0.6, -D / 2 - 0.2, 0.82, 0.33, 0.12)
    for (x, y, r) in ((W / 2 + 0.3, D * 0.2, 1.0), (-0.8, D / 2 + 0.3, 1.0), (-2.6, -D / 2 - 0.5, 0.6)):
        snow_cap(b, x, y, 0.2, r, 0.4, sx=1.3, mat='snowShade')
    b.empty('fx_light', 0.6, -D / 2 - 0.6, 2.3, (0.2, 0.2, 0.2))
    collider(b, 'col_main', 0, 0, W + 0.6, D + 0.4)
    collider(b, 'col_kristall', W / 2 + 0.8, -D / 2 + 0.8, 1.0, 1.2)
    collider(b, 'col_fass', -W / 2 - 0.6, -D / 2 - 0.2, 0.8, 0.8)
    return b


def int_berghuette():
    b = Builder('interior_gh_berghuette')
    rnd = random.Random(61)
    W, D = 10, 8
    room(b, W, D, floor='planks', wall='woodAlpine', beams=True)
    # Kachelofen (kalt), Stockbett, Tisch mit Stühlen, Seile und Pickel, Schnee durchs kaputte Fenster
    b.box('rockColdLight', 1.4, 1.0, 1.6, 3.6, D / 2 - 0.7, 0.8, bev=0.08)
    b.box('rockColdDark', 1.5, 1.1, 0.12, 3.6, D / 2 - 0.7, 1.66, bev=0.03)
    b.cyl('rockColdDark', 0.16, 0.16, 1.4, 8, 3.9, D / 2 - 0.4, 2.3)
    collider(b, 'col_ofen', 3.6, D / 2 - 0.7, 1.6, 1.2)
    for z in (0.35, 1.45):
        bed(b, -3.9, 2.0, 'roofBlue')
        break
    b.box('woodAlpineDark', 0.1, 2.0, 0.1, -4.65, 2.0, 2.0, bev=0.01)
    b.box('woodAlpine', 1.1, 2.0, 0.12, -3.9, 2.0, 1.6, bev=0.02)                 # oberes Bett
    b.box('wool', 0.9, 1.6, 0.14, -3.9, 2.1, 1.72, bev=0.05)
    table(b, 0.6, 1.2, w=1.6, d=0.9)
    rug(b, 0.6, -1.2, 2.4, 1.4, 'roofRed', 'cream')
    b.cyl('hemp', 0.3, 0.3, 0.18, 10, 4.4, -0.6, 0.09)                          # Seilrolle
    b.cyl('hemp', 0.22, 0.22, 0.12, 10, 4.4, -0.6, 0.25)
    b.cyl('woodAlpineDark', 0.025, 0.025, 1.0, 5, 4.6, -1.4, 0.6, rx=0.3)
    b.box('iron', 0.4, 0.04, 0.06, 4.6, -1.5, 1.1, rx=0.3, bev=0)
    # Schnee: durchs kaputte Fenster an der Rückwand hereingeweht
    BI.back_window(b, D, -1.6, w=0.9)
    for (x, y, r) in ((-1.6, D / 2 - 0.6, 1.0), (-0.8, D / 2 - 1.4, 0.6), (-W / 2 + 0.5, -2.4, 0.7)):
        snow_cap(b, x, y, 0.0, r, 0.3, sx=1.3, mat='snow')
    icicles(b, -2.1, -1.1, D / 2 - 0.12, 1.25, rnd, L=(0.15, 0.4))
    hanging_lamp(b, 0.6, 0.6)
    b.empty('fx_fire', 3.6, D / 2 - 1.25, 0.5, (0.2, 0.2, 0.2))
    spot(b, 'spot_chest', -3.9, -2.6, face=0.4)
    for i, (x, y) in enumerate(((-1.8, -1.4), (2.2, -0.6), (1.8, 2.0), (-1.4, 0.8))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


def int_eishaus():
    b = Builder('interior_gh_eishaus')
    rnd = random.Random(67)
    W, D = 11, 8
    room(b, W, D, floor='cold', wall='rockCold', beams=False)
    # Eis wächst aus den Wänden, Kristalle, gefrorene Fässer, Eisfläche am Boden
    for i in range(14):
        side = rnd.choice((-1, 1))
        b.ico(rnd.choice(('ice', 'iceLight', 'glacier')), rnd.uniform(0.35, 0.7), side * (W / 2 - 0.2), rnd.uniform(-D / 2 + 0.5, D / 2 - 0.5),
              rnd.uniform(0.2, 2.6), sx=0.5, sz=1.4, sub=1, rz=rnd.uniform(0, 3))
    for i in range(8):
        b.ico(rnd.choice(('ice', 'iceLight')), rnd.uniform(0.35, 0.6), rnd.uniform(-W / 2 + 0.5, W / 2 - 0.5), D / 2 - 0.2,
              rnd.uniform(0.3, 2.6), sy=0.5, sz=1.3, sub=1)
    b.box('iceLight', 3.2, 2.2, 0.03, 0.4, -0.4, 0.015, rz=0.2, bev=0.02)        # Eisfläche
    for (x, y, n) in ((-4.3, 2.8, 5), (4.2, -2.5, 4), (3.9, 2.9, 4)):
        for k in range(n):
            h = rnd.uniform(0.5, 1.3)
            b.cyl(rnd.choice(('crystalIce', 'glowFrost', 'crystalIce')), 0.16, 0.02, h, 5, x + rnd.uniform(-0.4, 0.4), y + rnd.uniform(-0.3, 0.3), h / 2,
                  rx=rnd.uniform(-0.35, 0.35), ry=rnd.uniform(-0.35, 0.35))
        collider(b, f'col_kristall_{int(x * 10)}', x, y, 1.0, 0.9)
        b.empty('fx_light', x, y, 1.0, (0.2, 0.2, 0.2))
    for (x, y) in ((-4.4, -1.2), (-4.2, -2.0)):
        barrel(b, x, y, s=0.95)
        b.ico('iceLight', 0.36, x, y, 0.9, sz=0.4)
    collider(b, 'col_faesser', -4.3, -1.6, 0.9, 1.7)
    broken_crate(b, 1.8, 3.0, rz=0.2)
    collider(b, 'col_kiste', 1.8, 3.0, 0.8, 0.8)
    for (x, y) in ((-2.0, 0.0), (2.6, 0.4)):     # Eiszapfen von der Decke
        for k in range(4):
            l = rnd.uniform(0.3, 0.8)
            b.cyl('iceLight', 0.06, 0.005, l, 5, x + rnd.uniform(-0.5, 0.5), y + rnd.uniform(-0.5, 0.5), H - l / 2)
    spot(b, 'spot_chest', -1.0, 3.0, face=math.pi)
    for i, (x, y) in enumerate(((-2.2, -1.6), (2.4, -1.0), (0.4, 1.4), (-2.6, 1.8), (2.8, 1.8))):
        spot(b, f'spot_foe_{i + 1}', x, y)
    return b


EXTERIORS = [ext_jaegerhuette, ext_steinkeller, ext_lehmhaus, ext_karawanserei, ext_berghuette, ext_eishaus]
INTERIORS = {
    'interior_gh_jaegerhuette': int_jaegerhuette, 'interior_gh_steinkeller': int_steinkeller,
    'interior_gh_lehmhaus': int_lehmhaus, 'interior_gh_karawanserei': int_karawanserei,
    'interior_gh_berghuette': int_berghuette, 'interior_gh_eishaus': int_eishaus,
}


if __name__ == '__main__':
    # je Gebiet eine Datei (lädt nur, was das Gebiet braucht)
    for area, fns in (('wald', EXTERIORS[0:2]), ('wueste', EXTERIORS[2:4]), ('frost', EXTERIORS[4:6])):
        clear()
        export_many([fn().finish() for fn in fns], os.path.join(OUT, f'gebietshaeuser_{area}.glb'))
    for name, fn in INTERIORS.items():
        clear()
        root = fn().finish()
        export_many([root], os.path.join(OUT, name + '.glb'))
    if len(sys.argv) > 1:
        clear()
        roots = [fn().finish() for fn in EXTERIORS]
        preview_many(roots, sys.argv[1], cols=3, dx=13.0, dy=13.0, ortho=46)
        clear()
        roots = [fn().finish() for fn in INTERIORS.values()]
        preview_many(roots, sys.argv[1].replace('.png', '_innen.png'), cols=3, dx=15.0, dy=13.0, ortho=52)
