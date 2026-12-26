"""
Deko für die Viertel von Sonnental (eine Datei „viertel.glb“, jedes Teil ein eigenes Objekt, Name vt_…).
Das Spiel stellt sie über src/systems/QuarterDecor.js auf (Plätze: src/data/quarterDecor.js) und fügt sie
je Material zusammen.

  Waldviertel:  vt_stump (Baumstumpf mit Moos und Pilzen), vt_ferns (Farnbüschel), vt_log_bench (Stammbank),
                vt_woodpile (Holzstapel mit Axt im Hackklotz), vt_mushrooms (Pilzkreis), vt_birch (Birke),
                vt_birdhouse (Vogelhäuschen auf Pfahl), vt_rock_moss (bemooster Fels)
  Wüstenviertel: vt_palm (Dattelpalme), vt_sunsail (Sonnensegel mit Teppich und Kissen), vt_jars (Tonkrüge),
                vt_rug_rack (Teppichgestell), vt_agave, vt_sandstones (Sandsteinblöcke), vt_lantern_desert
  Bergviertel:  vt_pine_snow (verschneite Tanne), vt_rock_snow (Fels mit Schnee), vt_sled (Schlitten mit Holz),
                vt_cairn (Steinmännchen), vt_ski_rack (Skier und Stöcke an Gestell)

Aufruf:  python blender/build_viertel.py          (HERO_LOD=1 für die Handy-Fassung viertel_lod.glb)
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT

TAU = math.pi * 2
LOD = not DETAIL


# ---------------------------------------------------------------------------
#  Waldviertel
# ---------------------------------------------------------------------------
def stump():
    b = Builder('vt_stump')
    rnd = random.Random(1)
    b.cyl('bark', 0.42, 0.5, 0.55, 9, 0, 0, 0.27, bev=0.03)
    b.cyl('barkLight', 0.38, 0.38, 0.03, 9, 0, 0, 0.555)
    for r in (0.12, 0.24):                                   # Jahresringe
        b.cyl('woodDark', r, r, 0.035, 9, 0, 0, 0.56)
    for i in range(5):                                       # Wurzelanläufe
        a = i / 5 * TAU + 0.3
        b.cyl('bark', 0.14, 0.03, 0.55, 5, math.cos(a) * 0.5, math.sin(a) * 0.5, 0.08, ry=math.cos(a) * 1.3, rx=-math.sin(a) * 1.3)
    for i in range(7):                                       # Moos auf der Nordseite
        a = rnd.uniform(1.8, 4.2)
        b.ico('moss' if i % 2 else 'mossDark', rnd.uniform(0.1, 0.16), math.cos(a) * 0.46, math.sin(a) * 0.46, rnd.uniform(0.1, 0.45), sz=0.6, sub=1)
    for i, (a, z) in enumerate(((5.2, 0.2), (5.6, 0.33), (0.2, 0.14))):   # Baumpilze
        b.cyl('shroomCap', 0.13 - i * 0.02, 0.1 - i * 0.02, 0.04, 8, math.cos(a) * 0.5, math.sin(a) * 0.5, z, rx=0.15)
    for i in range(3):                                       # Hutpilze am Fuß
        a = 0.8 + i * 0.5
        x, y = math.cos(a) * 0.68, math.sin(a) * 0.68
        b.cyl('cream', 0.025, 0.03, 0.12, 6, x, y, 0.06)
        b.ico('roofRed', 0.07, x, y, 0.13, sz=0.55, sub=1)
    collider(b, 'col_main', 0, 0, 1.0, 1.0)
    return b


def ferns():
    b = Builder('vt_ferns')
    rnd = random.Random(2)
    n = 7 if LOD else 11
    for k in range(3):
        cx, cy = (-0.5, 0.2, 0.45)[k], (0.1, -0.35, 0.3)[k]
        for i in range(n):
            a = i / n * TAU + rnd.uniform(-0.2, 0.2)
            L = rnd.uniform(0.55, 0.8)
            b.push(cx, cy, 0.05, rz=a)
            b.box('grassDark' if i % 2 else 'leaf', L, 0.16, 0.02, L * 0.45, 0, 0.18, ry=-0.55, bev=0)
            b.box('grass', L * 0.7, 0.03, 0.025, L * 0.4, 0, 0.2, ry=-0.55, bev=0)
            b.pop()
    return b


def log_bench():
    b = Builder('vt_log_bench')
    b.cyl('bark', 0.24, 0.24, 1.8, 9, 0, 0, 0.42, ry=math.pi / 2, bev=0.02)
    b.box('wood', 1.7, 0.36, 0.05, 0, 0, 0.62, bev=0.01)       # abgeflachte Sitzfläche
    for x in (-0.91, 0.91):
        b.cyl('barkLight', 0.22, 0.22, 0.02, 9, x, 0, 0.42, ry=math.pi / 2)
    for x in (-0.6, 0.6):
        b.cyl('bark', 0.18, 0.2, 0.32, 7, x, 0, 0.16, bev=0.02)
    b.ico('moss', 0.12, -0.7, 0.2, 0.42, sz=0.6)
    b.ico('mossDark', 0.1, 0.5, -0.22, 0.3, sz=0.6)
    collider(b, 'col_main', 0, 0, 1.8, 0.6)
    return b


def woodpile():
    b = Builder('vt_woodpile')
    rnd = random.Random(4)
    for row in range(3):
        for i in range(6 - row):
            x = -0.75 + i * 0.3 + row * 0.15
            b.cyl('bark', 0.14, 0.14, 0.9, 7, x, 0, 0.14 + row * 0.25, rx=math.pi / 2, rz=rnd.uniform(-0.05, 0.05))
            b.cyl('barkLight', 0.12, 0.12, 0.02, 7, x, -0.455, 0.14 + row * 0.25, rx=math.pi / 2)
    b.box('woodDark', 0.06, 0.06, 0.9, -1.0, 0, 0.45, bev=0)
    b.box('woodDark', 0.06, 0.06, 0.9, 1.0, 0, 0.45, bev=0)
    # Hackklotz mit Axt, Späne
    b.cyl('bark', 0.25, 0.28, 0.42, 9, 1.45, -0.3, 0.21, bev=0.02)
    b.cyl('barkLight', 0.23, 0.23, 0.02, 9, 1.45, -0.3, 0.425)
    b.box('woodDark', 0.04, 0.04, 0.6, 1.45, -0.3, 0.68, rx=0.5, bev=0)
    b.box('steel', 0.04, 0.16, 0.12, 1.45, -0.2, 0.46, rx=0.5, bev=0.01)
    for i in range(6):
        b.box('barkLight', 0.1, 0.05, 0.02, 1.45 + rnd.uniform(-0.5, 0.5), -0.3 + rnd.uniform(-0.5, 0.4), 0.01, rz=rnd.uniform(0, 3), bev=0)
    collider(b, 'col_main', 0.25, 0, 2.6, 1.0)
    return b


def mushrooms():
    b = Builder('vt_mushrooms')
    rnd = random.Random(5)
    for i in range(9):
        a = i / 9 * TAU + rnd.uniform(-0.2, 0.2)
        r = 0.7 + rnd.uniform(-0.08, 0.08)
        x, y = math.cos(a) * r, math.sin(a) * r
        h = rnd.uniform(0.1, 0.2)
        b.cyl('cream', 0.025, 0.035, h, 6, x, y, h / 2)
        b.ico('roofRed' if i % 3 else 'shroomCap', rnd.uniform(0.07, 0.1), x, y, h, sz=0.55, sub=1)
        if i % 3:
            b.ico('cream', 0.015, x + 0.03, y, h + 0.04)
    for i in range(10):
        a = rnd.uniform(0, TAU)
        b.ico('moss', rnd.uniform(0.06, 0.1), math.cos(a) * 0.4, math.sin(a) * 0.4, 0.02, sz=0.4)
    return b


def birch():
    b = Builder('vt_birch')
    rnd = random.Random(6)
    b.cyl('linen', 0.14, 0.2, 3.6, 7, 0, 0, 1.8, bev=0.02)
    for i in range(10):                                       # dunkle Rindenstreifen
        z = rnd.uniform(0.3, 3.4)
        a = rnd.uniform(0, TAU)
        b.box('ink', 0.12, 0.05, 0.05, math.cos(a) * 0.15, math.sin(a) * 0.15, z, rz=a + math.pi / 2, bev=0)
    for i in range(3):
        a = i / 3 * TAU + 0.4
        b.cyl('linen', 0.04, 0.07, 1.1, 5, math.cos(a) * 0.35, math.sin(a) * 0.35, 3.2, ry=math.cos(a) * 0.6, rx=-math.sin(a) * 0.6)
    n = 10 if LOD else 16
    for i in range(n):
        a = i * 2.4
        rr = rnd.uniform(0.3, 1.05)
        b.ico('grassLight' if i % 3 else 'leaf', rnd.uniform(0.42, 0.6), math.cos(a) * rr, math.sin(a) * rr, rnd.uniform(3.3, 4.6), sz=0.85, sub=1)
    collider(b, 'col_main', 0, 0, 0.45, 0.45)
    return b


def birdhouse():
    b = Builder('vt_birdhouse')
    b.box('woodDark', 0.1, 0.1, 1.9, 0, 0, 0.95, bev=0.02)
    b.box('wood', 0.34, 0.3, 0.34, 0, 0, 2.05, bev=0.02)
    b.cyl('ink', 0.06, 0.06, 0.02, 10, 0, -0.155, 2.1, rx=math.pi / 2)
    b.box('woodDark', 0.02, 0.1, 0.02, 0, -0.2, 2.0, bev=0)
    for s in (-1, 1):
        b.box('shingle', 0.26, 0.4, 0.03, s * 0.11, 0, 2.29, ry=s * 0.7, bev=0.01)
    b.ico('moss', 0.06, 0.1, 0.05, 2.38, sz=0.5)
    collider(b, 'col_main', 0, 0, 0.3, 0.3)
    return b


def rock_moss():
    b = Builder('vt_rock_moss')
    rnd = random.Random(7)
    b.ico('stoneMid', 0.6, 0, 0, 0.25, sx=1.3, sz=0.7, sub=1, rz=0.4)
    b.ico('stone', 0.35, 0.55, 0.2, 0.15, sz=0.7, sub=1)
    for i in range(6):
        a = rnd.uniform(1.5, 4.5)
        b.ico('moss' if i % 2 else 'mossDark', rnd.uniform(0.15, 0.25), math.cos(a) * 0.45, math.sin(a) * 0.3, 0.45, sz=0.35, sub=1)
    collider(b, 'col_main', 0.15, 0, 1.4, 0.9)
    return b


# ---------------------------------------------------------------------------
#  Wüstenviertel
# ---------------------------------------------------------------------------
def palm():
    b = Builder('vt_palm')
    rnd = random.Random(11)
    segs = 6 if LOD else 9
    x = y = 0.0
    for i in range(segs):                                     # leicht gebogener, geringelter Stamm
        z = 0.2 + i * 0.42
        x += 0.05
        b.cyl('palmTrunk', 0.2 - i * 0.008, 0.17 - i * 0.008, 0.44, 7, x, y, z, ry=0.12, bev=0.03)
    top = (x + 0.05, y, 0.2 + segs * 0.42)
    for i in range(9):                                        # Wedel: 3 Abschnitte, hängen nach außen durch
        a = i / 9 * TAU + rnd.uniform(-0.15, 0.15)
        b.push(top[0], top[1], top[2], rz=a)
        px, pz = 0.0, 0.0
        for k, (L, tilt, w) in enumerate(((0.55, -0.25, 0.34), (0.55, 0.25, 0.4), (0.5, 0.75, 0.3))):
            cx, cz = px + math.cos(tilt) * L / 2, pz - math.sin(tilt) * L / 2
            col = 'palmLeaf' if (i + k) % 2 else 'cactusDark'
            for sgn in (-1, 1):                               # Fiedern: zwei schräge Blatthälften
                b.box(col, L, w / 2, 0.02, cx, sgn * w / 4, cz - 0.02, ry=tilt, rx=sgn * 0.35, bev=0)
            b.box('palmTrunk', L, 0.035, 0.035, cx, 0, cz, ry=tilt, bev=0)
            px, pz = px + math.cos(tilt) * L, pz - math.sin(tilt) * L
        b.pop()
    for i in range(5):                                        # Datteln
        a = i * 1.25
        b.ico('amber' if i % 2 else 'roofOrange', 0.08, top[0] + math.cos(a) * 0.16, top[1] + math.sin(a) * 0.16, top[2] - 0.22, sz=1.3, sub=1)
    collider(b, 'col_main', 0, 0, 0.5, 0.5)
    return b


def sunsail():
    b = Builder('vt_sunsail')
    for (x, y) in ((-1.3, -1.0), (1.3, -1.0), (-1.3, 1.0), (1.3, 1.0)):
        b.cyl('palmTrunk', 0.06, 0.07, 2.3, 6, x, y, 1.15)
    b.box('clothSun', 2.9, 2.3, 0.04, 0, 0, 2.25, rx=0.08, bev=0)
    for i in range(6):
        b.cyl('clothSun', 0.13, 0.13, 0.04, 3, -1.25 + i * 0.5, -1.15, 2.13, rx=math.pi / 2 + 0.08, rz=math.pi)
    b.box('clothRed', 2.2, 1.6, 0.03, 0, 0, 0.015, bev=0)          # Teppich mit Muster
    b.box('gold', 1.9, 0.08, 0.035, 0, 0.6, 0.017, bev=0)
    b.box('gold', 1.9, 0.08, 0.035, 0, -0.6, 0.017, bev=0)
    b.box('clothTeal', 0.6, 0.6, 0.035, 0, 0, 0.018, rz=math.pi / 4, bev=0)
    for (x, y, col) in ((-0.75, 0.5, 'clothTeal'), (0.75, 0.55, 'gold'), (0.0, 0.62, 'roofPurple')):
        b.ico(col, 0.25, x, y, 0.13, sx=1.2, sz=0.45, sub=2)
    b.cyl('copper', 0.22, 0.22, 0.04, 12, 0, -0.1, 0.25)            # Tablett mit Teekanne
    b.cyl('copper', 0.03, 0.03, 0.22, 6, 0, -0.1, 0.12)
    b.ico('brass', 0.08, 0.05, -0.1, 0.33, sub=1)
    collider(b, 'col_main', 0, 0, 2.8, 2.2)
    return b


def jars():
    b = Builder('vt_jars')
    for (x, y, s, col) in ((0, 0, 1.0, 'adobe'), (0.5, 0.15, 0.8, 'mesaRed'), (0.25, -0.4, 0.65, 'adobeDark'), (-0.45, 0.25, 0.7, 'canyonOchre')):
        b.ico(col, 0.28 * s, x, y, 0.3 * s, sz=1.25, sub=2)
        b.cyl(col, 0.1 * s, 0.14 * s, 0.15 * s, 10, x, y, 0.62 * s)
        b.cyl('adobeDark', 0.15 * s, 0.15 * s, 0.03 * s, 10, x, y, 0.7 * s)
        b.cyl('turquoise', 0.285 * s, 0.285 * s, 0.04 * s, 12, x, y, 0.38 * s)
    collider(b, 'col_main', 0.05, 0, 1.3, 1.0)
    return b


def rug_rack():
    b = Builder('vt_rug_rack')
    for x in (-1.1, 1.1):
        b.box('palmTrunk', 0.08, 0.08, 1.8, x, 0, 0.9, bev=0.01)
    b.box('palmTrunk', 2.4, 0.06, 0.06, 0, 0, 1.78, bev=0)
    for i, (col, col2) in enumerate((('clothRed', 'gold'), ('clothTeal', 'cream'), ('roofPurple', 'clothSun'))):
        x = -0.7 + i * 0.7
        b.box(col, 0.62, 0.03, 1.3, x, -0.02 + i * 0.01, 1.12, bev=0)
        for z in (0.6, 1.6):
            b.box(col2, 0.62, 0.035, 0.06, x, -0.02 + i * 0.01, z, bev=0)
        b.box(col2, 0.18, 0.035, 0.18, x, -0.02 + i * 0.01, 1.1, rx=0, ry=math.pi / 4, bev=0)
    collider(b, 'col_main', 0, 0, 2.4, 0.4)
    return b


def agave():
    b = Builder('vt_agave')
    rnd = random.Random(14)
    for i in range(12 if not LOD else 8):
        a = i * 2.4
        L = rnd.uniform(0.5, 0.8)
        b.push(0, 0, 0.05, rz=a)
        b.cyl('agave' if i % 2 else 'sage', 0.07, 0.01, L, 4, L * 0.3, 0, L * 0.4, ry=0.75)
        b.pop()
    return b


def sandstones():
    b = Builder('vt_sandstones')
    b.box('sandstone', 0.9, 0.6, 0.5, 0, 0, 0.25, rz=0.1, bev=0.08)
    b.box('sandstoneLight', 0.6, 0.5, 0.4, 0.75, 0.2, 0.2, rz=-0.3, bev=0.08)
    b.box('sandstoneDark', 0.5, 0.45, 0.35, 0.1, 0.05, 0.67, rz=0.5, bev=0.07)
    b.ico('sand', 0.3, -0.5, -0.2, 0.0, sz=0.3)
    collider(b, 'col_main', 0.3, 0.1, 1.6, 0.8)
    return b


def lantern_desert():
    b = Builder('vt_lantern_desert')
    b.cyl('copper', 0.12, 0.16, 0.08, 8, 0, 0, 0.04)
    b.cyl('copper', 0.04, 0.04, 1.4, 6, 0, 0, 0.74)
    b.box('copper', 0.04, 0.4, 0.04, 0, -0.18, 1.42, bev=0)
    b.cyl('brass', 0.12, 0.08, 0.28, 8, 0, -0.36, 1.18)
    b.cyl('glow', 0.07, 0.07, 0.16, 8, 0, -0.36, 1.18)
    b.cyl('brass', 0.03, 0.12, 0.12, 8, 0, -0.36, 1.37)
    b.empty('fx_light', 0, -0.36, 1.18, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 0.35, 0.35)
    return b


# ---------------------------------------------------------------------------
#  Bergviertel
# ---------------------------------------------------------------------------
def pine_snow():
    b = Builder('vt_pine_snow')
    rnd = random.Random(21)
    b.cyl('woodAlpineDark', 0.16, 0.24, 1.0, 6, 0, 0, 0.5)
    for i, (z, r, h) in enumerate(((1.0, 1.35, 1.3), (1.8, 1.1, 1.2), (2.55, 0.85, 1.1), (3.2, 0.58, 0.95), (3.75, 0.32, 0.7))):
        b.cyl('pineDark' if i % 2 else 'pine', r, 0.05, h, 8, 0, 0, z, rz=i * 0.4, bev=0.02)
        b.cyl('snow', r * 0.78, r * 0.28, 0.12, 8, 0, 0, z - h / 2 + 0.28, rz=i * 0.4 + 0.2)   # Schneekragen
    b.ico('snow', 0.12, 0, 0, 4.08, sz=0.8)
    collider(b, 'col_main', 0, 0, 0.6, 0.6)
    return b


def rock_snow():
    b = Builder('vt_rock_snow')
    b.ico('rockCold', 0.75, 0, 0, 0.32, sx=1.25, sz=0.75, sub=1, rz=0.2)
    b.ico('rockColdDark', 0.45, 0.7, 0.25, 0.2, sz=0.85, sub=1)
    b.ico('rockColdLight', 0.3, -0.6, -0.3, 0.12, sz=0.8, sub=1)
    b.ico('snow', 0.5, -0.05, 0.08, 0.72, sx=1.05, sz=0.28, sub=1, rz=0.2)      # Schnee nur oben, kleiner als der Fels
    b.ico('snowShade', 0.22, 0.65, 0.3, 0.5, sz=0.3, sub=1)
    collider(b, 'col_main', 0.2, 0, 1.6, 1.1)
    return b


def sled():
    b = Builder('vt_sled')
    for y in (-0.3, 0.3):
        b.box('woodAlpineDark', 1.3, 0.05, 0.05, 0, y, 0.04, bev=0)
        b.cyl('woodAlpineDark', 0.15, 0.15, 0.05, 8, 0.65, y, 0.18, rx=math.pi / 2)
        for x in (-0.45, 0.0, 0.45):
            b.box('woodAlpineDark', 0.05, 0.05, 0.26, x, y, 0.17, bev=0)
    for i in range(5):
        b.box('woodAlpine', 0.2, 0.7, 0.04, -0.5 + i * 0.25, 0, 0.32, bev=0.01)
    for i in range(4):
        b.cyl('bark', 0.08, 0.08, 0.6, 6, -0.3 + i * 0.18, 0, 0.42 + (i % 2) * 0.03, rx=math.pi / 2)
    b.box('hemp', 0.02, 0.02, 0.5, 0.85, 0, 0.35, ry=0.9, bev=0)
    b.ico('snow', 0.2, -0.2, 0.05, 0.55, sx=1.5, sz=0.3)
    collider(b, 'col_main', 0, 0, 1.4, 0.8)
    return b


def cairn():
    b = Builder('vt_cairn')
    rnd = random.Random(23)
    z = 0
    for i, r in enumerate((0.32, 0.26, 0.21, 0.16, 0.11)):
        h = r * 0.55
        b.ico('rockCold' if i % 2 else 'rockColdLight', r, rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), z + h, sz=0.55, sub=1, rz=rnd.uniform(0, 3))
        z += h * 1.75
    b.ico('snow', 0.1, 0, 0, z + 0.02, sz=0.45)
    b.box('clothRed', 0.02, 0.25, 0.12, 0.02, 0.12, z - 0.12, bev=0)
    collider(b, 'col_main', 0, 0, 0.6, 0.6)
    return b


def ski_rack():
    b = Builder('vt_ski_rack')
    for x in (-0.6, 0.6):
        b.box('woodAlpineDark', 0.08, 0.3, 1.2, x, 0.1, 0.6, bev=0.01)
    b.box('woodAlpineDark', 1.3, 0.08, 0.08, 0, 0.1, 1.05, bev=0)
    for i, col in enumerate(('woodAlpine', 'clothRed', 'woodAlpine')):
        x = -0.35 + i * 0.35
        b.box(col, 0.09, 0.04, 1.6, x, -0.05, 0.8, rx=-0.15, bev=0.01)
        b.box(col, 0.09, 0.1, 0.05, x, -0.18, 1.6, rx=0.6, bev=0)
    for x in (0.5, 0.58):
        b.cyl('iron', 0.015, 0.015, 1.2, 4, x, -0.05, 0.62, rx=-0.12)
        b.cyl('leatherNut', 0.05, 0.05, 0.015, 8, x, -0.0, 0.12, rx=-0.12)
    b.ico('snow', 0.1, 0, 0.1, 1.12, sx=6, sz=0.3)
    collider(b, 'col_main', 0, 0, 1.4, 0.5)
    return b


PARTS = [stump, ferns, log_bench, woodpile, mushrooms, birch, birdhouse, rock_moss,
         palm, sunsail, jars, rug_rack, agave, sandstones, lantern_desert,
         pine_snow, rock_snow, sled, cairn, ski_rack]


if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PARTS]
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        r.location = (0, 0, 0)
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    path = os.path.join(OUT, 'viertel.glb' if DETAIL else 'viertel_lod.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exportiert', path)
