"""
Lebendiger Funkelwald (Schritt 6 des großen Updates, ART_STYLE.md → Umgebungsstimmung):
Bodendecker, Wegrand-Teile, alte/knorrige/tote Bäume mit hängendem Moos, Totholz, Felsen,
Schluchtwände, Baumstamm-Brücke, Schilf – und Tiere (Reh, Hase, Eichhörnchen, Vogel, Fisch, Libelle).
Eine Datei „forestlife.glb“, jedes Teil ein eigenes Objekt (Models.part('forestlife', name)).
Bewegliche Tier-Teile heißen <tier>_<teil> (z. B. deer_leg_fl) und haben ihren Drehpunkt am Gelenk.

Aufruf:  python blender/build_forestlife.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, OUT


def seg(b, mat, p0, p1, r0, r1, n=6):
    """Zylinder von p0 nach p1 (Äste, Wurzeln, Stämme)"""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    e = d.normalized().to_track_quat('Z', 'Y').to_euler()
    m = (p0 + p1) / 2
    b.cyl(mat, r0, r1, d.length, n, m.x, m.y, m.z, rx=e.x, ry=e.y, rz=e.z)


def chain(b, mat, pts, r0, r1, n=6, knots=True):
    """Gebogener Ast/Stamm aus mehreren Stücken, Dicke von r0 nach r1"""
    k = len(pts) - 1
    for i in range(k):
        ra = r0 + (r1 - r0) * i / k
        rb = r0 + (r1 - r0) * (i + 1) / k
        seg(b, mat, pts[i], pts[i + 1], ra, rb, n)
        if knots and i:   # Gelenk rund schließen
            b.ico(mat, ra * 1.02, *pts[i], sub=1)


def moss_strands(b, rnd, x, y, z, n=4, length=0.9):
    """Hängendes Moos: dünne, spitze Fäden"""
    for i in range(n):
        dx, dy = rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25)
        L = length * rnd.uniform(0.6, 1.2)
        b.cyl('moss' if i % 2 else 'mossDark', 0.05, 0.012, L, 4, x + dx, y + dy, z - L / 2)


# --- Bodendecker ---------------------------------------------------------------
def fern():
    b = Builder('fern')
    rnd = random.Random(3)
    for i in range(6):   # sparsam: 6 Wedel × 4 Fiedern (viele Farne im Wald)
        a = i / 6 * math.tau + rnd.uniform(-0.2, 0.2)
        L = rnd.uniform(0.55, 0.8)
        ca, sa = math.cos(a), math.sin(a)
        # Wedel: Mittelrippe als Bogen, Fiederblättchen links und rechts
        prev = (0, 0, 0.05)
        for k in range(1, 5):
            t = k / 4
            p = (ca * L * t, sa * L * t, 0.05 + math.sin(t * math.pi * 0.85) * 0.42 * (1 - t * 0.3))
            w = 0.13 * (1 - t * 0.7)
            b.box('leaf' if i % 2 else 'grassDark', w * 2.2, 0.09, 0.015, *p, rz=a + math.pi / 2, rx=0.25, bev=0)
            prev = p
    b.ico('mossDark', 0.12, 0, 0, 0.05, sz=0.5)
    return b


def moss_pad():
    b = Builder('moss_pad')
    rnd = random.Random(4)
    for i in range(5):
        b.ico('moss' if i % 2 else 'mossDark', rnd.uniform(0.25, 0.42), rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35), 0.02, sz=0.32, sub=1)
    return b


def clover():
    b = Builder('clover')
    rnd = random.Random(5)
    for i in range(6):
        x, y = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)
        h = rnd.uniform(0.06, 0.12)
        for k in range(3):   # drei flache Blättchen (Kästchen statt Kugeln: viel weniger Dreiecke)
            a = k / 3 * math.tau + i
            b.box('grassLight' if i % 3 else 'grass', 0.09, 0.08, 0.012, x + math.cos(a) * 0.05, y + math.sin(a) * 0.05, h, rz=a, bev=0)
    return b


def leaf_litter():
    b = Builder('leaf_litter')
    rnd = random.Random(6)
    for i in range(14):
        b.box(['leafWarm', 'amber', 'dirtDark', 'woodWeathered'][i % 4], 0.13, 0.08, 0.012,
              rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), 0.012 + i * 0.001, rz=rnd.uniform(0, 6), rx=rnd.uniform(-0.2, 0.2), bev=0)
    return b


def twigs():
    b = Builder('twigs')
    rnd = random.Random(7)
    for i in range(4):
        a = rnd.uniform(0, 6)
        L = rnd.uniform(0.4, 0.8)
        x, y = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)
        seg(b, 'woodDark', (x, y, 0.03), (x + math.cos(a) * L, y + math.sin(a) * L, 0.03), 0.025, 0.015, 4)
    return b


def root():
    """Wurzel, die quer über den Weg läuft (flach, man läuft drüber)"""
    b = Builder('root')
    rnd = random.Random(8)
    pts = [(-2.2, 0, -0.1), (-1.3, 0.15, 0.12), (-0.3, -0.1, 0.16), (0.7, 0.12, 0.13), (1.6, -0.05, 0.08), (2.3, 0.1, -0.1)]
    chain(b, 'wood', pts, 0.14, 0.06, 6)
    chain(b, 'woodDark', [(-0.3, -0.1, 0.12), (0.2, -0.7, 0.06), (0.4, -1.2, -0.05)], 0.07, 0.03, 5)
    b.ico('moss', 0.16, -1.3, 0.15, 0.2, sz=0.4)
    return b


def path_stone():
    b = Builder('path_stone')
    b.ico('stone', 0.3, 0, 0, 0.05, sx=1.2, sz=0.45, sub=1)
    b.ico('moss', 0.18, 0.05, 0.05, 0.14, sz=0.25, sub=1)
    return b


# --- Totholz, Felsen -------------------------------------------------------------
def log_moss():
    b = Builder('log_moss')
    rnd = random.Random(9)
    b.cyl('wood', 0.42, 0.36, 4.2, 9, 0, 0, 0.36, ry=math.pi / 2, bev=0.03)
    b.cyl('dirt', 0.36, 0.36, 0.04, 9, -2.11, 0, 0.36, ry=math.pi / 2)      # Schnittfläche
    b.cyl('dirt', 0.31, 0.31, 0.04, 9, 2.11, 0, 0.36, ry=math.pi / 2)
    for i in range(6):   # Moospolster obendrauf
        b.ico('moss' if i % 2 else 'mossDark', rnd.uniform(0.25, 0.4), -1.6 + i * 0.65, rnd.uniform(-0.1, 0.1), 0.7, sx=1.4, sz=0.35, sub=1)
    seg(b, 'woodWeathered', (0.6, 0.1, 0.55), (1.0, 0.6, 1.1), 0.08, 0.04, 5)   # abgebrochener Ast
    for i in range(3):   # Baumpilze
        b.cyl('cream', 0.13, 0.1, 0.05, 7, -0.9 + i * 0.35, -0.42, 0.3 + i * 0.08, rx=math.pi / 2)
    return b


def stump():
    b = Builder('stump')
    rnd = random.Random(10)
    b.cyl('wood', 0.42, 0.5, 0.6, 9, 0, 0, 0.3, bev=0.03)
    b.cyl('dirt', 0.4, 0.4, 0.03, 9, 0, 0, 0.61)
    for i in range(4):
        a = i * 1.6 + 0.3
        seg(b, 'wood', (math.cos(a) * 0.35, math.sin(a) * 0.35, 0.15), (math.cos(a) * 0.85, math.sin(a) * 0.85, -0.05), 0.14, 0.05, 5)
    b.ico('moss', 0.3, 0.1, 0.1, 0.62, sz=0.3)
    return b


def rock_moss():
    b = Builder('rock_moss')
    b.ico('stone', 0.9, 0, 0, 0.45, sx=1.25, sy=1.0, sz=0.75, sub=1)
    b.ico('stoneDark', 0.55, 0.7, 0.3, 0.25, sz=0.7, sub=1)
    b.ico('moss', 0.75, -0.1, 0.05, 0.92, sx=1.3, sz=0.3, sub=1)
    b.ico('mossDark', 0.4, 0.5, -0.3, 0.85, sz=0.35, sub=1)
    return b


def cliff():
    """Stück einer Schluchtwand (3 m lang, ~2 m hoch), vorne = −Y = zur Schlucht.
    Unregelmäßige, geschichtete Felsbrocken (kein Mauer-Look), Moos und Farne in Spalten, Wurzeln hängen über die Kante."""
    b = Builder('cliff')
    rnd = random.Random(11)
    for i in range(7):   # untere, breite Brocken
        x = -1.5 + i * 0.5 + rnd.uniform(-0.15, 0.15)
        b.ico('stoneDark' if i % 3 == 0 else 'stone', rnd.uniform(0.45, 0.65), x, rnd.uniform(0.0, 0.35), rnd.uniform(0.35, 0.6),
              sx=rnd.uniform(0.9, 1.3), sy=rnd.uniform(0.8, 1.1), sz=rnd.uniform(0.9, 1.3), sub=1, rz=rnd.uniform(0, 6))
    for i in range(5):   # obere Schicht, etwas zurückgesetzt
        x = -1.3 + i * 0.65 + rnd.uniform(-0.15, 0.15)
        b.ico('stone' if i % 2 else 'stoneDark', rnd.uniform(0.4, 0.55), x, rnd.uniform(0.25, 0.5), rnd.uniform(1.2, 1.55),
              sx=rnd.uniform(1.0, 1.4), sy=0.9, sz=rnd.uniform(0.8, 1.1), sub=1, rz=rnd.uniform(0, 6))
    for i in range(4):   # Moos oben, unregelmäßig überhängend
        x = -1.2 + i * 0.8 + rnd.uniform(-0.2, 0.2)
        b.ico('moss' if i % 2 else 'mossDark', rnd.uniform(0.35, 0.5), x, rnd.uniform(0.2, 0.45), rnd.uniform(1.85, 2.05), sx=1.4, sy=1.1, sz=0.35, sub=1)
    for i in range(3):   # Moos und Farne in Spalten
        x = -1.0 + i * 1.0 + rnd.uniform(-0.2, 0.2)
        z = rnd.uniform(0.7, 1.3)
        b.ico('moss', 0.2, x, -0.32, z, sx=1.3, sz=0.6, sub=1)
        for k in range(4):
            a = k * 1.4
            b.box('leaf', 0.32, 0.07, 0.015, x + math.cos(a) * 0.12, -0.45 + math.sin(a) * 0.08, z + 0.15, rz=a, rx=0.6, bev=0)
    for i in range(2):   # Wurzeln hängen über die Kante
        x = rnd.uniform(-1.0, 1.0)
        chain(b, 'woodDark', [(x, 0.2, 2.0), (x + 0.1, -0.35, 1.7), (x - 0.05, -0.5, 1.1)], 0.06, 0.025, 5, knots=False)
    return b


def log_bridge():
    """Umgestürzter Urwaldbaum als Brücke: ~10 m lang (Blender-Y), oben abgeflacht zum Drüberlaufen"""
    b = Builder('log_bridge')
    rnd = random.Random(12)
    L = 10.0
    b.cyl('wood', 0.62, 0.52, L, 10, 0, 0, 0, rx=math.pi / 2, bev=0.04)
    b.box('woodWeathered', 0.75, L - 0.6, 0.12, 0, 0, 0.5, bev=0.04)     # ausgetretene Lauffläche
    # Wurzelteller an einem Ende
    for i in range(9):
        a = i / 9 * math.tau
        seg(b, 'woodDark', (0, -L / 2, 0), (math.cos(a) * 1.4, -L / 2 - 0.4, math.sin(a) * 1.4), 0.18, 0.05, 5)
    b.ico('dirtDark', 0.75, 0, -L / 2 - 0.1, 0, sy=0.5, sub=1)
    # abgebrochene Äste, Moos an den Seiten, hängendes Moos
    for i in range(5):
        y = -3.5 + i * 1.8
        side = 1 if i % 2 else -1
        seg(b, 'wood', (side * 0.45, y, 0.1), (side * 1.2, y + 0.4, 0.5 + rnd.uniform(0, 0.4)), 0.12, 0.05, 5)
        b.ico('moss', 0.35, side * 0.55, y + 0.5, 0.3, sx=0.6, sy=1.5, sz=0.6, sub=1)
        moss_strands(b, rnd, side * 0.6, y, -0.2, 3, 0.8)
    return b


def stepping_stone():
    b = Builder('stepping_stone')
    b.ico('stone', 0.4, 0, 0, 0.0, sx=1.1, sz=0.4, sub=1)
    b.ico('moss', 0.2, -0.1, 0.1, 0.13, sz=0.25, sub=1)
    return b


def reed():
    b = Builder('reed')
    rnd = random.Random(13)
    for i in range(9):
        x, y = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)
        h = rnd.uniform(0.9, 1.5)
        b.cyl('grass' if i % 2 else 'dryGrass', 0.035, 0.008, h, 3, x, y, h / 2, rx=rnd.uniform(-0.1, 0.1), ry=rnd.uniform(-0.1, 0.1))
        if i % 3 == 0:   # Rohrkolben
            b.cyl('leatherChestnut', 0.045, 0.045, 0.22, 6, x, y, h * 0.8)
    return b


# --- Bäume -------------------------------------------------------------------------
def tree_old():
    """Alter, knorriger Laubbaum mit dicken Wurzeln und hängendem Moos (wie im Referenzbild)"""
    b = Builder('tree_old')
    rnd = random.Random(14)
    chain(b, 'wood', [(0, 0, -0.1), (0.15, 0.05, 1.2), (-0.15, 0.1, 2.3), (0.2, 0, 3.2)], 0.55, 0.32, 8)
    for i in range(5):   # Wurzeln
        a = i / 5 * math.tau + 0.3
        chain(b, 'wood', [(math.cos(a) * 0.35, math.sin(a) * 0.35, 0.5), (math.cos(a) * 1.0, math.sin(a) * 1.0, 0.1), (math.cos(a) * 1.6, math.sin(a) * 1.6, -0.1)], 0.26, 0.07, 6)
    b.ico('moss', 0.5, 0.2, -0.3, 1.0, sx=0.7, sy=0.5, sz=1.2, sub=1)   # Moos am Stamm
    crowns = []
    for i in range(4):   # weit ausladende, gewundene Äste
        a = i / 4 * math.tau + 0.6
        p1 = (0.2 + math.cos(a) * 1.0, math.sin(a) * 1.0, 3.7)
        p2 = (math.cos(a) * 2.2, math.sin(a) * 2.2, 4.0 + rnd.uniform(-0.3, 0.4))
        chain(b, 'wood', [(0.2, 0, 3.0), p1, p2], 0.22, 0.09, 6)
        crowns.append(p2)
        moss_strands(b, rnd, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, 3.75, 4, 1.0)
    for (x, y, z) in crowns:
        b.ico('leaf', 1.05, x, y, z + 0.5, sz=0.7, sub=1, rz=rnd.uniform(0, 6))
        b.ico('mossDark', 0.75, x * 0.7, y * 0.7, z + 0.2, sz=0.7, sub=1)
    b.ico('leaf', 1.3, 0.1, 0.1, 4.9, sz=0.65, sub=1)
    return b


def tree_giant():
    """Riesiger Urwaldbaum mit Brettwurzeln (steht am Rand)"""
    b = Builder('tree_giant')
    rnd = random.Random(15)
    b.cyl('wood', 0.9, 1.2, 6.0, 10, 0, 0, 3.0, bev=0.05)
    for i in range(6):
        a = i / 6 * math.tau
        b.box('wood', 0.25, 1.6, 1.6, math.cos(a) * 1.1, math.sin(a) * 1.1, 0.6, rz=a + math.pi / 2, rx=0, bev=0.06)
    for i in range(5):
        a = i / 5 * math.tau + 0.4
        p = (math.cos(a) * 2.8, math.sin(a) * 2.8, 7.0 + rnd.uniform(-0.4, 0.6))
        chain(b, 'wood', [(0, 0, 5.5), (p[0] * 0.5, p[1] * 0.5, 6.6), p], 0.35, 0.12, 6)
        b.ico('leaf' if i % 2 else 'grassDark', 1.6, p[0], p[1], p[2] + 0.6, sz=0.65, sub=1, rz=i)
        moss_strands(b, rnd, p[0] * 0.6, p[1] * 0.6, 6.5, 5, 1.3)
    b.ico('leaf', 2.2, 0, 0, 8.4, sz=0.6, sub=1)
    b.ico('moss', 0.9, 0.5, -0.8, 2.5, sx=0.6, sy=0.5, sz=1.8, sub=1)
    return b


def tree_young():
    b = Builder('tree_young')
    b.cyl('wood', 0.06, 0.09, 1.7, 5, 0, 0, 0.85)
    for (x, y, z, r) in ((0, 0, 1.9, 0.55), (0.25, 0.1, 1.6, 0.35), (-0.2, -0.1, 1.65, 0.38)):
        b.ico('grassLight', r, x, y, z, sz=0.85, sub=1)
    return b


def dead_tree():
    b = Builder('dead_tree')
    rnd = random.Random(16)
    chain(b, 'woodWeathered', [(0, 0, -0.1), (0.1, 0, 1.6), (-0.1, 0.1, 3.0), (0.05, 0, 3.9)], 0.32, 0.1, 7)
    for i, (z, a, L) in enumerate(((1.9, 0.5, 1.3), (2.6, 2.6, 1.1), (3.2, 4.4, 0.8), (2.2, 3.6, 0.7))):
        chain(b, 'woodWeathered', [(0, 0, z), (math.cos(a) * L * 0.6, math.sin(a) * L * 0.6, z + 0.35), (math.cos(a) * L, math.sin(a) * L, z + 0.8)], 0.1, 0.03, 5)
    b.cyl('cream', 0.18, 0.13, 0.06, 7, 0.28, 0, 1.2, rx=0, ry=math.pi / 2)    # Baumpilze
    b.cyl('cream', 0.14, 0.1, 0.06, 7, 0.26, 0.05, 1.45, ry=math.pi / 2)
    moss_strands(b, rnd, 0.6, 0.3, 2.9, 3, 0.7)
    return b


def berry_shrub():
    b = Builder('berry_shrub')
    rnd = random.Random(17)
    for i in range(5):
        b.ico('grassDark' if i % 2 else 'leaf', rnd.uniform(0.35, 0.5), rnd.uniform(-0.4, 0.4), rnd.uniform(-0.3, 0.3), rnd.uniform(0.35, 0.65), sz=0.85, sub=1)
    for i in range(12):
        a = rnd.uniform(0, 6.28)
        b.ico('blossom' if i % 3 else 'roofPurple', 0.055, math.cos(a) * 0.5, math.sin(a) * 0.42, rnd.uniform(0.3, 0.8), sub=1)
    return b


# --- Tiere (Drehpunkte an den Gelenken, vorne = −Y) -----------------------------
def deer():
    b = Builder('deer')
    b.ico('leatherChestnut', 0.5, 0, 0, 1.05, sx=0.55, sy=1.15, sz=0.55, sub=1)      # Rumpf
    b.ico('furLight', 0.35, 0, 0.05, 0.86, sx=0.6, sy=1.4, sz=0.4, sub=1)               # heller Bauch
    b.ico('cream', 0.12, 0, 0.6, 1.15, sz=0.8, sub=1)                                   # Spiegel (Schwanz)

    def head(s):
        s.cyl('leatherChestnut', 0.13, 0.16, 0.55, 7, 0, -0.1, 0.25, rx=-0.45)          # Hals
        s.ico('leatherChestnut', 0.2, 0, -0.32, 0.58, sx=0.75, sy=1.2, sz=0.8, sub=1)   # Kopf
        s.ico('furDark', 0.07, 0, -0.55, 0.53, sub=1)                                    # Nase
        for sx in (-1, 1):
            s.ico('furDark', 0.1, sx * 0.14, -0.22, 0.78, sx=0.4, sy=0.6, sz=1.3, sub=1)  # Ohren
            s.ico('ink', 0.035, sx * 0.11, -0.43, 0.64, sub=1)                            # Augen
            chain(s, 'woodWeathered', [(sx * 0.07, -0.28, 0.75), (sx * 0.18, -0.25, 1.05), (sx * 0.3, -0.15, 1.25)], 0.03, 0.02, 4, knots=False)
            seg(s, 'woodWeathered', (sx * 0.17, -0.25, 1.0), (sx * 0.1, -0.4, 1.2), 0.02, 0.012, 4)
    b.part('deer_head', head, 0, -0.5, 1.2)

    def leg(s):
        s.cyl('leatherChestnut', 0.09, 0.05, 0.5, 6, 0, 0, -0.25)
        s.cyl('furDark', 0.05, 0.04, 0.42, 5, 0, 0, -0.7)
        s.ico('ink', 0.05, 0, 0, -0.92, sz=0.6, sub=1)
    for nm, x, y in (('fl', -0.15, -0.45), ('fr', 0.15, -0.45), ('bl', -0.15, 0.42), ('br', 0.15, 0.42)):
        b.part('deer_leg_' + nm, leg, x, y, 0.95)
    return b


def rabbit():
    b = Builder('rabbit')
    b.ico('wool', 0.2, 0, 0.05, 0.2, sx=0.85, sy=1.1, sz=0.9, sub=1)
    b.ico('wool', 0.13, 0, -0.17, 0.33, sub=1)
    b.ico('cream', 0.07, 0, 0.27, 0.24, sub=1)
    for sx in (-1, 1):
        b.ico('wool', 0.06, sx * 0.05, -0.12, 0.52, sx=0.6, sy=0.4, sz=2.2, sub=1)
        b.ico('ink', 0.022, sx * 0.08, -0.26, 0.37, sub=1)
    b.ico('pink', 0.02, 0, -0.3, 0.32, sub=1)
    return b


def squirrel():
    b = Builder('squirrel')
    b.ico('roofOrange', 0.12, 0, 0, 0.13, sx=0.8, sy=1.2, sz=0.9, sub=1)
    b.ico('roofOrange', 0.08, 0, -0.14, 0.24, sub=1)
    b.ico('cream', 0.06, 0, -0.06, 0.1, sub=1)
    for sx in (-1, 1):
        b.ico('ink', 0.015, sx * 0.045, -0.2, 0.26, sub=1)
        b.ico('roofOrange', 0.025, sx * 0.04, -0.12, 0.32, sz=1.6, sub=1)

    def tail(s):
        chain(s, 'roofOrange', [(0, 0, 0), (0, 0.1, 0.12), (0, 0.12, 0.28), (0, 0.04, 0.36)], 0.06, 0.09, 6)
    b.part('squirrel_tail', tail, 0, 0.12, 0.12)
    return b


def bird():
    b = Builder('bird')
    b.ico('dove', 0.09, 0, 0, 0, sx=0.8, sy=1.4, sz=0.8, sub=1)
    b.ico('dove', 0.06, 0, -0.11, 0.05, sub=1)
    b.cyl('amber', 0.02, 0.0, 0.06, 4, 0, -0.17, 0.05, rx=math.pi / 2)
    b.box('furDark', 0.06, 0.12, 0.02, 0, 0.15, 0.01, rx=-0.2, bev=0)
    for sx, nm in ((-1, 'l'), (1, 'r')):
        def wing(s, sx=sx):
            s.box('feather', 0.22, 0.1, 0.015, sx * 0.11, 0, 0, bev=0)
        b.part('bird_wing_' + nm, wing, sx * 0.05, 0, 0.03)
    return b


def fish():
    b = Builder('fish')
    b.ico('dove', 0.08, 0, 0, 0, sx=0.45, sy=1.6, sz=0.6, sub=1)

    def tail(s):
        s.box('stoneDark', 0.015, 0.1, 0.1, 0, 0.05, 0, bev=0)
    b.part('fish_tail', tail, 0, 0.12, 0)
    return b


def dragonfly():
    b = Builder('dragonfly')
    b.cyl('turquoise', 0.012, 0.008, 0.22, 4, 0, 0.06, 0, rx=math.pi / 2)
    b.ico('turquoise', 0.022, 0, -0.06, 0, sub=1)
    for sx, nm in ((-1, 'l'), (1, 'r')):
        def wing(s, sx=sx):
            s.box('crystal', 0.13, 0.035, 0.004, sx * 0.065, -0.015, 0, bev=0)
            s.box('crystal', 0.11, 0.03, 0.004, sx * 0.055, 0.03, 0, bev=0)
        b.part('dragonfly_wing_' + nm, wing, sx * 0.01, -0.03, 0.01)
    return b


PARTS = [fern, moss_pad, clover, leaf_litter, twigs, root, path_stone, log_moss, stump, rock_moss, cliff, log_bridge,
         stepping_stone, reed, tree_old, tree_giant, tree_young, dead_tree, berry_shrub,
         deer, rabbit, squirrel, bird, fish, dragonfly]

if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PARTS]
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'forestlife.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)
    print('exportiert forestlife.glb')
    if len(sys.argv) > 1:
        for i, r in enumerate(roots):
            r.location = ((i % 7) * 5.0, (i // 7) * 6.0, 0)
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=200, location=(15, 9, 0))
        bpy.context.active_object.data.materials.append(material('grass'))
        sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0
        so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), 0, math.radians(-50))
        world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
        cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 38
        co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
        co.location = (15, -24, 30)
        co.rotation_euler = (Vector((15, 9, 1)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = co
        scene.render.engine = 'BLENDER_EEVEE'
        scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
        scene.view_settings.view_transform = 'Standard'
        scene.render.filepath = sys.argv[1]
        bpy.ops.render.render(write_still=True)
        print('Vorschau', sys.argv[1])
