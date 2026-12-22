"""
Lebendige Glutsand-Weiten (Schritt 7 des großen Updates, Teil A6):
Wüstenpflanzen (Salbei, Dornstrauch, Cholla, Ocotillo, Agave, Igelkakteen, Blüten, tote Bäume, Gestrüpp),
Gelände-Teile (geschichtete Canyonwand, Sandverwehung, Lehmschollen eines ausgetrockneten Flussbetts),
üppige Oasen-Pflanzen (Rohrkolben, Blattbusch), Spuren von Leben (Weidezaun, Viehtränke, Windrad,
Feuerstelle, Zelt, Wagenrad) – und Tiere (Eidechse, Präriehase, Falke, Präriehund mit Bau, Käfer).
Eine Datei „desertlife.glb“, jedes Teil ein eigenes Objekt (Models.part('desertlife', name)).
Bewegliche Teile heißen <teil>_<glied> (z. B. hawk_wing_l, windmill_rotor, tent_flap) mit Drehpunkt am Gelenk.

Aufruf:  python blender/build_desertlife.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, OUT
from build_forestlife import seg, chain

TAU = math.tau


def rock(b, mat, x, y, z, r, rnd, flat=0.7):
    b.ico(mat, r, x, y, z, sx=rnd.uniform(0.9, 1.3), sy=rnd.uniform(0.8, 1.1), sz=flat, sub=1, rz=rnd.uniform(0, 6))


# --- Pflanzen -----------------------------------------------------------------------
def sage():
    """Salbeibusch: rundliche, silbrig-grüne Polster aus vielen kleinen Kugeln"""
    b = Builder('sage')
    rnd = random.Random(21)
    for i in range(9):
        a = rnd.uniform(0, TAU); d = rnd.uniform(0, 0.35)
        r = rnd.uniform(0.18, 0.3)
        b.ico('sage' if i % 3 else 'sageDark', r, math.cos(a) * d, math.sin(a) * d, r * 0.8 + rnd.uniform(0, 0.15), sz=0.8, sub=1)
    for i in range(4):   # gedämpfte gelbe Blütenrispen
        a = rnd.uniform(0, TAU)
        b.ico('bloomYellow', 0.05, math.cos(a) * 0.35, math.sin(a) * 0.35, 0.55, sz=1.4, sub=1)
    return b


def thorn():
    """Dornstrauch: dunkles, sparriges Zweiggewirr mit wenigen kleinen Blättern"""
    b = Builder('thorn')
    rnd = random.Random(22)
    for i in range(7):
        a = i / 7 * TAU + rnd.uniform(-0.3, 0.3)
        L = rnd.uniform(0.6, 1.0)
        p0 = (0, 0, 0.05)
        p1 = (math.cos(a) * L * 0.5, math.sin(a) * L * 0.5, L * 0.6)
        p2 = (math.cos(a + 0.4) * L, math.sin(a + 0.4) * L, L * 0.75)
        chain(b, 'woodWalnut', [p0, p1, p2], 0.03, 0.012, 4, knots=False)
        seg(b, 'woodWalnut', p1, (p1[0] + rnd.uniform(-0.3, 0.3), p1[1] + rnd.uniform(-0.3, 0.3), p1[2] + 0.3), 0.015, 0.006, 3)
        b.ico('sageDark', 0.07, *p2, sz=0.7)
    return b


def cholla():
    """Cholla: buschiger Kaktus aus gegliederten, dicken Armen (hell, stachelig)"""
    b = Builder('cholla')
    rnd = random.Random(23)
    seg(b, 'cactusDark', (0, 0, 0), (0, 0, 0.7), 0.1, 0.09, 6)
    for i in range(6):
        a = i / 6 * TAU + rnd.uniform(-0.3, 0.3)
        z = rnd.uniform(0.35, 0.65)
        p1 = (math.cos(a) * 0.3, math.sin(a) * 0.3, z + 0.25)
        p2 = (math.cos(a) * 0.45, math.sin(a) * 0.45, z + 0.6)
        chain(b, 'cactusLight', [(0, 0, z), p1, p2], 0.08, 0.07, 6)
        b.ico('furLight', 0.075, *p2, sz=0.8)   # helle Stachelspitzen
    return b


def ocotillo():
    """Ocotillo: lange, dünne Peitschenstängel mit korallroten Blütenspitzen"""
    b = Builder('ocotillo')
    rnd = random.Random(24)
    for i in range(9):
        a = rnd.uniform(0, TAU); lean = rnd.uniform(0.15, 0.45)
        L = rnd.uniform(2.0, 3.0)
        tip = (math.cos(a) * L * lean, math.sin(a) * L * lean, L)
        mid = (tip[0] * 0.45, tip[1] * 0.45, L * 0.5)
        chain(b, 'woodWeathered', [(0, 0, 0), mid, tip], 0.045, 0.02, 4, knots=False)
        for k in range(3):   # kleine Blätter am Stängel
            t = 0.3 + k * 0.2
            b.ico('cactusLight', 0.05, tip[0] * t, tip[1] * t, L * t, sz=0.5)
        b.ico('bloomCoral', 0.06, *tip, sz=2.0)
    return b


def agave():
    """Agave: Rosette aus breiten, spitzen, blaugrünen Blättern"""
    b = Builder('agave')
    rnd = random.Random(25)
    for ring, (n, L, tilt) in enumerate(((9, 0.7, 0.9), (6, 0.5, 0.45))):
        for i in range(n):
            a = i / n * TAU + ring * 0.3
            c, s = math.cos(a), math.sin(a)
            b.box('agave' if i % 2 else 'cactusDark', 0.16, L, 0.04, c * L * 0.42, s * L * 0.42, 0.12 + L * 0.35 * math.cos(tilt),
                  rx=tilt, rz=a - math.pi / 2, bev=0)
    return b


def hedgehog():
    """Igelkakteen: Gruppe kleiner, runder Kakteen mit Blüten"""
    b = Builder('hedgehog')
    rnd = random.Random(26)
    for i in range(5):
        a = rnd.uniform(0, TAU); d = rnd.uniform(0.05, 0.3)
        r = rnd.uniform(0.1, 0.17)
        x, y = math.cos(a) * d, math.sin(a) * d
        b.ico('cactus' if i % 2 else 'cactusLight', r, x, y, r * 1.1, sz=1.4, sub=1)
        if i % 2 == 0:
            b.ico('bloomViolet', 0.06, x, y, r * 2.4, sz=0.5)
    return b


def blooms():
    """Wüstenblüten: niedrige Büschel mit gedämpft gelben und violetten Blüten"""
    b = Builder('blooms')
    rnd = random.Random(27)
    for i in range(10):
        x, y = rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35)
        h = rnd.uniform(0.15, 0.32)
        seg(b, 'sageDark', (x, y, 0), (x, y, h), 0.012, 0.01, 3)
        b.ico(['bloomYellow', 'bloomViolet', 'bloomCoral'][i % 3], 0.05, x, y, h, sz=0.6)
    for i in range(3):
        b.ico('sage', 0.12, rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), 0.06, sz=0.5)
    return b


def dead_tree():
    """Toter Wüstenbaum: gebleichtes, verdrehtes Holz ohne Blätter"""
    b = Builder('desert_dead_tree')
    chain(b, 'deadWood', [(0, 0, 0), (0.2, 0.1, 1.0), (0.05, 0.25, 2.0), (0.35, 0.2, 2.8)], 0.2, 0.08, 6)
    for (p0, p1, p2) in (((0.2, 0.1, 1.0), (-0.6, 0.2, 1.7), (-1.0, 0.1, 2.0)),
                         ((0.05, 0.25, 2.0), (0.7, 0.6, 2.5), (1.1, 0.7, 2.6)),
                         ((0.15, 0.2, 1.5), (0.4, -0.6, 2.0), (0.5, -0.9, 2.5))):
        chain(b, 'deadWood', [p0, p1, p2], 0.08, 0.025, 5, knots=False)
    for a in range(4):   # Wurzelansätze
        ang = a / 4 * TAU
        seg(b, 'deadWood', (0, 0, 0.2), (math.cos(ang) * 0.6, math.sin(ang) * 0.6, -0.05), 0.12, 0.04, 5)
    return b


def brush():
    """Ausgetrocknetes Unterholz: flacher Haufen dürrer Zweige und Grashalme"""
    b = Builder('brush')
    rnd = random.Random(28)
    for i in range(12):
        a = rnd.uniform(0, TAU); L = rnd.uniform(0.4, 0.8)
        x, y = rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)
        seg(b, 'dryBush' if i % 2 else 'deadWood', (x, y, 0.05), (x + math.cos(a) * L, y + math.sin(a) * L, rnd.uniform(0.05, 0.3)), 0.02, 0.008, 3)
    b.ico('dryGrass', 0.25, 0, 0, 0.05, sx=1.3, sz=0.35, sub=1)
    return b


# --- Gelände ------------------------------------------------------------------------
def canyon_wall():
    """Stück einer Canyonwand (4 m lang, ~4,5 m hoch), vorne = −Y. Geschichtete Bänder in Ocker, Rot und Beige."""
    b = Builder('canyon_wall')
    rnd = random.Random(31)
    z = 0.0
    bands = ['canyonRed', 'canyonOchre', 'canyonBeige', 'canyonRed', 'canyonOchre', 'mesaBand', 'canyonBeige']
    for i, mat in enumerate(bands):
        h = rnd.uniform(0.45, 0.85)
        inset = i * 0.13 + rnd.uniform(-0.1, 0.1)   # nach oben zurückgesetzt, einzelne Schichten stehen über
        x = -2.1
        while x < 2.0:                               # unregelmäßig lange Blöcke, verschieden tief und hoch
            w = rnd.uniform(0.9, 2.0)
            hh = h * rnd.uniform(0.85, 1.15)
            b.box(mat, w + 0.15, 1.3 + rnd.uniform(-0.2, 0.25), hh, x + w / 2, 0.6 + inset + rnd.uniform(-0.15, 0.15), z + hh / 2,
                  rz=rnd.uniform(-0.08, 0.08), ry=rnd.uniform(-0.04, 0.04), bev=0.06)
            x += w
        if rnd.random() < 0.5:   # herausgebrochener Brocken
            rock(b, mat, rnd.uniform(-1.5, 1.5), 0.1 + inset, z + h * 0.5, rnd.uniform(0.25, 0.4), rnd)
        z += h
    for i in range(4):   # Geröll am Fuß
        rock(b, 'canyonOchre' if i % 2 else 'sandstoneDark', rnd.uniform(-1.6, 1.6), rnd.uniform(-0.3, 0.0), 0.12, rnd.uniform(0.2, 0.35), rnd)
    b.ico('sand', 0.9, 0, -0.2, -0.1, sx=2.2, sy=0.7, sz=0.3, sub=2)   # Sandverwehung am Fuß
    return b


def drift():
    """Sandverwehung: flacher, einseitig steiler Sandkeil (steile Seite = −Y, an Felsen/Zäune/Mauern legen)"""
    b = Builder('drift')
    b.ico('sand', 1.0, 0, 0.15, -0.12, sx=1.5, sy=0.9, sz=0.32, sub=2)
    b.ico('sandDark', 0.7, 0.2, -0.25, -0.1, sx=1.3, sy=0.5, sz=0.26, sub=2)
    return b


def mud_plate():
    """Lehmscholle eines ausgetrockneten Flussbetts (Risse entstehen zwischen den Schollen)"""
    b = Builder('mud_plate')
    rnd = random.Random(33)
    pts = []
    for k in range(6):
        a = k / 6 * TAU + rnd.uniform(-0.2, 0.2); r = 0.45 * rnd.uniform(0.85, 1.1)
        pts.append((math.cos(a) * r, math.sin(a) * r, 0.0))
        pts.append((math.cos(a) * r * 0.92, math.sin(a) * r * 0.92, 0.07))
    b.hull('mudCrack', pts)
    return b


def pebbles():
    b = Builder('pebbles')
    rnd = random.Random(34)
    for i in range(7):
        rock(b, ['sandstoneDark', 'stone', 'canyonOchre'][i % 3], rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 0.02, rnd.uniform(0.05, 0.11), rnd, 0.6)
    return b


# --- Oase ---------------------------------------------------------------------------
def cattail():
    """Rohrkolben/Schilf am Oasenufer"""
    b = Builder('cattail')
    rnd = random.Random(41)
    for i in range(9):
        x, y = rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25)
        h = rnd.uniform(0.9, 1.5)
        tx, ty = x + rnd.uniform(-0.15, 0.15), y + rnd.uniform(-0.15, 0.15)
        seg(b, 'oasisGreen' if i % 2 else 'cactusLight', (x, y, 0), (tx, ty, h), 0.025, 0.008, 3)
        if i % 3 == 0:
            b.cyl('woodWalnut', 0.035, 0.035, 0.18, 5, tx, ty, h - 0.18)
    return b


def lush():
    """Üppiger Blattbusch an der Oase: breite, frisch-grüne Blätter"""
    b = Builder('lush')
    rnd = random.Random(42)
    for i in range(10):
        a = i / 10 * TAU + rnd.uniform(-0.2, 0.2)
        L = rnd.uniform(0.6, 0.9)
        c, s = math.cos(a), math.sin(a)
        b.box('oasisGreen' if i % 2 else 'palmLeaf', 0.24, L, 0.03, c * L * 0.45, s * L * 0.45, 0.35 + rnd.uniform(0, 0.2),
              rx=0.7, rz=a - math.pi / 2, bev=0)
    b.ico('cactusDark', 0.2, 0, 0, 0.12, sz=0.6, sub=1)
    return b


# --- Spuren von Leben ---------------------------------------------------------------
def fence():
    """Weidezaun-Feld (3 m entlang X): zwei Pfosten, zwei Latten, eine hängt schief"""
    b = Builder('fence')
    for x in (-1.5, 1.5):
        b.box('woodWeathered', 0.12, 0.12, 1.1, x, 0, 0.5, rz=0.05, bev=0.02)
    b.box('woodOak', 3.1, 0.06, 0.1, 0, 0, 0.85, bev=0.01)
    b.box('woodOak', 3.0, 0.06, 0.1, 0, 0, 0.4, ry=0.08, bev=0.01)
    return b


def trough():
    """Viehtränke: Holztrog mit Wasser und einer Pumpe"""
    b = Builder('trough')
    b.box('woodWeathered', 1.8, 0.7, 0.5, 0, 0, 0.25, bev=0.03)
    b.box('oasis', 1.62, 0.52, 0.04, 0, 0, 0.44, bev=0)
    for x in (-0.7, 0.7):
        b.box('woodWalnut', 0.1, 0.8, 0.12, x, 0, 0.06, bev=0.01)
    b.cyl('iron', 0.06, 0.06, 1.1, 8, 1.05, 0, 0.55)
    b.box('iron', 0.35, 0.06, 0.06, 1.05, -0.12, 1.0, rx=0.3, bev=0)
    return b


def windmill():
    """Windrad (Wasserpumpe): Gittermast, drehbares Rad (windmill_rotor, Achse = −Y) und Windfahne"""
    b = Builder('windmill')
    H = 5.5
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        seg(b, 'woodWeathered', (sx * 0.8, sy * 0.8, 0), (sx * 0.15, sy * 0.15, H), 0.06, 0.05, 5)
    for k in range(1, 4):   # Querstreben
        z = H * k / 4; w = 0.8 - 0.65 * k / 4
        for (a, c) in (((-w, -w), (w, -w)), ((w, -w), (w, w)), ((w, w), (-w, w)), ((-w, w), (-w, -w))):
            seg(b, 'woodWalnut', (a[0], a[1], z), (c[0], c[1], z), 0.03, 0.03, 4)
    b.box('woodWeathered', 0.9, 0.9, 0.12, 0, 0, H, bev=0.02)
    b.box('clothRed', 0.06, 1.0, 0.5, 0, 0.75, H + 0.45, bev=0)   # Windfahne

    def rotor(s):
        s.cyl('iron', 0.14, 0.14, 0.25, 8, 0, 0, 0, rx=math.pi / 2)
        for i in range(12):
            a = i / 12 * TAU
            s.box('woodOak' if i % 2 else 'canvas', 0.22, 0.04, 1.25, math.cos(a) * 0.75, 0, math.sin(a) * 0.75, ry=-a + math.pi / 2, rx=0.25, bev=0)
        for i in range(6):
            a = i / 6 * TAU
            seg(s, 'iron', (0, 0, 0), (math.cos(a) * 1.35, 0, math.sin(a) * 1.35), 0.02, 0.02, 3)
    b.part('windmill_rotor', rotor, 0, -0.55, H + 0.35)
    return b


def campfire():
    """Feuerstelle: Steinkreis, verkohlte Scheite, Asche"""
    b = Builder('campfire')
    rnd = random.Random(51)
    for i in range(9):
        a = i / 9 * TAU
        rock(b, 'stone' if i % 2 else 'sandstoneDark', math.cos(a) * 0.55, math.sin(a) * 0.55, 0.05, rnd.uniform(0.12, 0.17), rnd)
    b.cyl('wool', 0.45, 0.45, 0.03, 10, 0, 0, 0.01)   # Asche
    for a in (0.3, 1.9, 3.6):
        seg(b, 'charcoal', (math.cos(a) * 0.35, math.sin(a) * 0.35, 0.05), (math.cos(a + 3) * 0.15, math.sin(a + 3) * 0.15, 0.25), 0.06, 0.05, 5)
    return b


def tent():
    """Zelt (A-Form, 2,4 m lang entlang Y), Eingang vorne (−Y) mit flatternder Plane (tent_flap)"""
    b = Builder('tent')
    L, W, H = 2.4, 1.2, 1.5
    w2 = W / 2
    tilt = math.atan2(w2, H)            # Neigung der Seitenwand gegen die Senkrechte
    for sx in (-1, 1):                  # Wände lehnen oben zur Mitte (First)
        b.box('canvas', 0.04, L, math.hypot(w2, H), sx * w2 / 2, 0, H / 2, ry=-sx * tilt, bev=0)
    for y in (-L / 2 - 0.05, L / 2 + 0.05):
        b.cyl('woodWalnut', 0.04, 0.04, H + 0.2, 5, 0, y, (H + 0.2) / 2)
    seg(b, 'woodWalnut', (0, -L / 2 - 0.05, H + 0.1), (0, L / 2 + 0.05, H + 0.1), 0.03, 0.03, 4)
    for sx in (-1, 1):   # Spannleinen
        seg(b, 'hemp', (0, -L / 2 - 0.05, H + 0.1), (sx * 0.9, -L / 2 - 0.9, 0), 0.01, 0.01, 3)

    def flap(s):   # hängt vom First nach unten, dreht um die X-Achse (Drehpunkt oben)
        s.box('clothSun', 0.9, 0.04, H * 0.9, 0, 0, -H * 0.45, bev=0)
    b.part('tent_flap', flap, 0, -L / 2 - 0.08, H)
    return b


def wagon_wheel():
    """Altes Wagenrad, halb im Sand"""
    b = Builder('wagon_wheel')
    for i in range(12):
        a = i / 12 * TAU
        b.box('woodWeathered', 0.22, 0.08, 0.07, math.cos(a) * 0.55, 0, math.sin(a) * 0.55, ry=-a + math.pi / 2, bev=0)
    for i in range(6):
        a = i / 6 * TAU
        seg(b, 'woodOak', (0, 0, 0), (math.cos(a) * 0.55, 0, math.sin(a) * 0.55), 0.025, 0.025, 4)
    b.cyl('iron', 0.1, 0.1, 0.14, 8, 0, 0, 0, rx=math.pi / 2)
    return b


# --- Tiere --------------------------------------------------------------------------
def lizard():
    b = Builder('lizard')
    b.ico('lizard', 0.09, 0, 0, 0.05, sx=0.7, sy=1.7, sz=0.45, sub=1)
    b.ico('lizard', 0.05, 0, -0.17, 0.06, sx=0.9, sy=1.3, sz=0.6, sub=1)
    for sx in (-1, 1):
        b.ico('ink', 0.012, sx * 0.03, -0.2, 0.08)
        for y in (-0.08, 0.08):
            seg(b, 'lizard', (sx * 0.05, y, 0.04), (sx * 0.12, y - 0.03, 0.0), 0.015, 0.01, 3)

    def tail(s):
        chain(s, 'lizard', [(0, 0, 0), (0, 0.12, 0), (0.03, 0.24, 0)], 0.035, 0.008, 4, knots=False)
    b.part('lizard_tail', tail, 0, 0.13, 0.05)
    return b


def jackrabbit():
    b = Builder('jackrabbit')
    b.ico('dryBush', 0.17, 0, 0.05, 0.2, sx=0.75, sy=1.25, sz=0.85, sub=1)
    b.ico('dryBush', 0.11, 0, -0.17, 0.32, sub=1)
    b.ico('cream', 0.05, 0, 0.24, 0.22, sub=1)
    for sx in (-1, 1):
        b.ico('dryBush', 0.04, sx * 0.04, -0.12, 0.5, sx=0.5, sy=0.4, sz=2.6, sub=1)   # lange Ohren
        b.ico('ink', 0.015, sx * 0.06, -0.24, 0.34)
        b.ico('dryBush', 0.06, sx * 0.08, 0.12, 0.08, sy=1.8, sz=0.6, sub=1)
    return b


def hawk():
    b = Builder('hawk')
    b.ico('hawk', 0.12, 0, 0, 0, sx=0.7, sy=1.6, sz=0.6, sub=1)
    b.ico('cream', 0.07, 0, -0.18, 0.02, sub=1)
    b.ico('amber', 0.03, 0, -0.25, 0.0, sy=1.4, sz=0.7)
    b.box('hawk', 0.18, 0.2, 0.03, 0, 0.27, 0, bev=0)   # Schwanzfächer
    for side in ('l', 'r'):
        sx = -1 if side == 'l' else 1

        def wing(s, sx=sx):
            s.box('hawk', 0.55, 0.22, 0.03, sx * 0.28, 0, 0, bev=0)
            s.box('furDark', 0.22, 0.16, 0.03, sx * 0.62, 0.02, 0, bev=0)
        b.part('hawk_wing_' + side, wing, sx * 0.07, 0, 0.02)
    return b


def prairie_dog():
    """Präriehund: steht aufrecht neben seinem Bau (der Bau ist ein eigenes Teil: burrow)"""
    b = Builder('prairie_dog')
    b.ico('canyonBeige', 0.09, 0, 0, 0.16, sx=0.9, sy=0.8, sz=1.6, sub=1)
    b.ico('canyonBeige', 0.07, 0, -0.02, 0.34, sub=1)
    b.ico('ink', 0.012, -0.03, -0.08, 0.36); b.ico('ink', 0.012, 0.03, -0.08, 0.36)
    b.ico('furDark', 0.015, 0, -0.09, 0.33)
    for sx in (-1, 1):
        seg(b, 'canyonBeige', (sx * 0.05, -0.06, 0.22), (sx * 0.03, -0.1, 0.17), 0.02, 0.015, 3)
    return b


def burrow():
    b = Builder('burrow')
    b.ico('sandDark', 0.45, 0, 0, -0.08, sz=0.3, sub=2)
    b.cyl('ink', 0.11, 0.11, 0.05, 8, 0, 0, 0.06)
    return b


def beetle():
    b = Builder('beetle')
    b.ico('ink', 0.04, 0, 0, 0.025, sx=0.8, sy=1.2, sz=0.5, sub=1)
    b.ico('charcoal', 0.02, 0, -0.05, 0.02, sub=1)
    for sx in (-1, 1):
        for y in (-0.025, 0, 0.025):
            seg(b, 'ink', (sx * 0.02, y, 0.015), (sx * 0.055, y * 1.6, 0.0), 0.005, 0.004, 3)
    return b


PARTS = [sage, thorn, cholla, ocotillo, agave, hedgehog, blooms, dead_tree, brush,
         canyon_wall, drift, mud_plate, pebbles, cattail, lush,
         fence, trough, windmill, campfire, tent, wagon_wheel,
         lizard, jackrabbit, hawk, prairie_dog, burrow, beetle]

if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PARTS]
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'desertlife.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)
    print('exportiert desertlife.glb')
    if len(sys.argv) > 1:
        for i, r in enumerate(roots):
            r.location = ((i % 7) * 5.0, (i // 7) * 6.0, 0)
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=200, location=(15, 9, 0))
        bpy.context.active_object.data.materials.append(material('sand'))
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
