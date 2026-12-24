"""
Dorf Sonnental – Umgebung und Gärten (Kaladronien Schritt 7, „Wege & Pflanzen“ / „Umgebung“).
Eine Datei „dorfland.glb“, jedes Teil ein eigenes Objekt; das Spiel setzt sie nach src/data/villageCountry.js.

  windmill        Windmühle: Turm aus Bruchstein, Holzkappe mit Schindeln, Galerie, Tür, Fenster, Mehlsäcke
  windmill_sails  Flügelkreuz (dreht sich im Spiel um die eigene Y-Achse; Ursprung = Nabe)
  pasture_fence   Weidezaun 3 m (krumme Pfosten, zwei Rundholz-Latten, Gras am Fuß)
  pasture_gate    Weidegatter mit Querstrebe
  stable          offener Pferdeunterstand: Schindeldach, Heuraufe, Tränke, Sattel, Hufeisen
  trough          Wassertrog
  veg_bed         Hochbeet: Kohl, Salat, Möhren, Lauch, Bohnen an Stangen
  herb_bed        Kräuterbeet in Steinkreis: Lavendel, Salbei, Schnittlauch mit Blüten, Ringelblumen
  apple_tree      knorriger Apfelbaum mit Äpfeln, Fallobst und Korb
  pear_tree       Birnbaum (schlanker, gelbe Früchte)
  berry_bush      Beerenstrauch
  hedge           Heckenstück 2 m
  scarecrow       Vogelscheuche
  haystack        Heuhaufen mit Stange
  beehive         zwei Bienenkörbe auf einem Brett
  wheat_patch     Weizenfeld-Stück 4 × 3 m (einzelne Halme mit Ähren)
  woodpile        Brennholzstapel unter kleinem Dach

Aufruf:  python blender/build_dorfland.py [vorschau.png]      HERO_LOD=1 → dorfland_lod.glb (weniger Halme/Blätter)
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, OUT

LOD = not DETAIL


def windmill():
    b = Builder('windmill')
    rnd = random.Random(3)
    # Turm: achteckig, nach oben schmaler, einzelne Steinlagen in leicht wechselnden Tönen
    H, r0, r1 = 6.4, 2.1, 1.55
    rows = 10 if LOD else 16
    for i in range(rows):
        z0 = H * i / rows
        r = r0 + (r1 - r0) * (i + 0.5) / rows
        b.cyl(rnd.choice(('stone', 'stoneMid', 'stone', 'plaster')), r, r - (r0 - r1) / rows, H / rows + 0.01, 8, 0, 0,
              z0 + H / rows / 2, rz=math.pi / 8 + (0.04 if i % 2 else 0), bev=0.04)
    b.cyl('stoneDark', r0 + 0.15, r0 + 0.2, 0.35, 8, 0, 0, 0.17, rz=math.pi / 8, bev=0.05)       # Sockel
    if DETAIL:
        for i in range(26):     # einzelne vorstehende Steine + Moos
            a, z = rnd.uniform(0, 6.28), rnd.uniform(0.3, H - 0.3)
            r = r0 + (r1 - r0) * z / H
            b.box(rnd.choice(('stoneMid', 'stoneDark', 'stone')), rnd.uniform(0.3, 0.55), 0.08, rnd.uniform(0.16, 0.26),
                  math.cos(a) * r, math.sin(a) * r, z, rz=a + math.pi / 2, bev=0.02)
        for i in range(10):
            a = rnd.uniform(0, 6.28)
            b.ico(rnd.choice(('moss', 'mossDark')), rnd.uniform(0.12, 0.22), math.cos(a) * (r0 + 0.1), math.sin(a) * (r0 + 0.1), 0.3,
                  sx=1.5, sy=1.5, sz=0.6, sub=1)
    # Tür (vorne = −Y) und Fenster
    b.push(0, -r0 + 0.05, 0)
    b.box('woodDark', 1.15, 0.2, 2.1, 0, 0, 1.05, bev=0.03)
    b.box('wood', 0.95, 0.12, 1.9, 0, -0.06, 1.0, bev=0.02)
    for k in range(4):
        b.box('woodDark', 0.03, 0.02, 1.8, -0.36 + k * 0.24, -0.13, 1.0, bev=0)
    b.box('iron', 0.24, 0.03, 0.05, -0.2, -0.13, 1.45, bev=0)
    b.box('iron', 0.24, 0.03, 0.05, -0.2, -0.13, 0.55, bev=0)
    b.box('stoneDark', 1.4, 0.3, 0.22, 0, -0.1, 2.2, bev=0.03)                           # Sturz
    b.box('stoneDark', 1.3, 0.6, 0.14, 0, -0.35, 0.07, bev=0.03)                         # Schwelle
    b.pop()
    for a, z in ((0.8, 3.4), (-2.2, 4.4), (2.6, 2.4)):
        r = r0 + (r1 - r0) * z / H - 0.02
        b.push(math.sin(a) * r, -math.cos(a) * r, z, rz=a)
        b.box('woodDark', 0.55, 0.16, 0.75, 0, 0, 0, bev=0.02)
        b.box('window', 0.4, 0.1, 0.6, 0, -0.05, 0, bev=0)
        b.box('woodDark', 0.04, 0.12, 0.6, 0, -0.06, 0, bev=0)
        b.pop()
    b.empty('fx_light', 0, -r0 - 0.5, 1.6, (0.3, 0.3, 0.3))
    # Galerie (Umgang) mit Geländer
    zg = H - 1.2
    b.cyl('wood', r1 + 0.75, r1 + 0.75, 0.12, 12, 0, 0, zg, bev=0.02)
    n = 24
    for i in range(n):
        a = i / n * 6.283
        b.box('woodDark', 0.07, 0.07, 0.75, math.cos(a) * (r1 + 0.68), math.sin(a) * (r1 + 0.68), zg + 0.42, bev=0)
        b.box('woodDark', 0.1, 0.1, 0.5, math.cos(a) * (r1 + 0.6), math.sin(a) * (r1 + 0.6), zg - 0.3, ry=0.6 * (1 if i % 2 else -1), bev=0)
    b.cyl('woodDark', r1 + 0.7, r1 + 0.7, 0.07, 12, 0, 0, zg + 0.8, bev=0)
    # Kappe: Holzkasten mit Satteldach aus Schindeln (zeigt nach vorne)
    b.push(0, 0, H)
    b.box('woodWeathered', 2.6, 3.2, 1.2, 0, 0, 0.6, bev=0.04)
    for k in range(6):
        b.box('woodDark', 2.64, 0.06, 1.2, 0, -1.6 + k * 0.64, 0.6, bev=0)
    zr = 1.2
    rows = 5 if LOD else 8
    for sx in (-1, 1):
        for r in range(rows):
            t = (r + 0.5) / rows
            x, z = sx * (1.55 - t * 1.5), zr + t * 1.35
            if DETAIL:
                for k in range(9):
                    b.box('shingle' if rnd.random() > 0.08 else 'roofPatch', 0.4, 0.38, 0.06, x, -1.75 + k * 0.44 + (0.2 if r % 2 else 0),
                          z, ry=sx * -0.73 + rnd.uniform(-0.03, 0.03), bev=0)
            else:
                b.box('shingle', 0.4, 3.8, 0.06, x, 0, z, ry=sx * -0.73, bev=0)
    b.box('woodDark', 0.25, 3.9, 0.2, 0, 0, zr + 1.45, bev=0.04)
    # Giebel
    for sy in (-1, 1):
        b.hull('woodWeathered', [(-1.3, sy * 1.6, zr), (1.3, sy * 1.6, zr), (0, sy * 1.6, zr + 1.3),
                                 (-1.3, sy * 1.55, zr), (1.3, sy * 1.55, zr), (0, sy * 1.55, zr + 1.3)])
    # Welle + Nabe (vorne)
    b.cyl('woodDark', 0.22, 0.22, 1.2, 8, 0, -1.9, 0.9, rx=math.pi / 2 - 0.12)
    b.pop()
    b.empty('sails_hub', 0, -2.55, H + 1.0, (0.3, 0.3, 0.3))
    # Mehlsäcke, Karre, Mühlstein
    for (x, y, rz) in ((1.4, -2.3, 0.3), (1.85, -2.0, -0.4), (1.6, -2.05, 0.1)):
        b.ico('linen', 0.32, x, y, 0.3 if rz != 0.1 else 0.7, sx=1.0, sy=0.8, sz=1.15, rz=rz)
    b.cyl('stoneMid', 0.75, 0.75, 0.25, 14, -2.0, -1.7, 0.75, rx=math.pi / 2, rz=0.6, bev=0.04)
    b.cyl('stoneDark', 0.18, 0.18, 0.27, 8, -2.0, -1.7, 0.75, rx=math.pi / 2, rz=0.6)
    collider(b, 'col_main', 0, 0, r0 * 2 + 0.2, r0 * 2 + 0.2)
    return b


def windmill_sails():
    """Flügelkreuz in der XZ-Ebene (Blender), dreht um −Y (Spiel: um die eigene Z-/Blickachse)"""
    b = Builder('windmill_sails')
    rnd = random.Random(8)
    b.cyl('woodDark', 0.35, 0.35, 0.4, 8, 0, 0, 0, rx=math.pi / 2)
    b.ico('iron', 0.18, 0, -0.25, 0)
    for k in range(4):
        a = k * math.pi / 2 + 0.2
        b.push(0, 0, 0, ry=a)
        b.box('woodDark', 0.18, 0.18, 5.4, 0, -0.05, 2.75, bev=0.02)               # Rute
        # Gatter: Sprossen + Segeltuch (leicht verwittert)
        for s in range(10):
            z = 1.0 + s * 0.46
            b.box('wood', 1.25, 0.06, 0.06, 0.55, -0.1, z, bev=0)
        for x in (0.1, 0.65, 1.15):
            b.box('wood', 0.05, 0.06, 4.3, x, -0.1, 3.15, bev=0)
        cloth = 'linen' if k % 2 == 0 else 'canvas'
        b.box(cloth, 1.0, 0.02, 3.8, 0.62, -0.14, 3.35, ry=0.0, bev=0)
        if DETAIL:
            b.box('roofPatch', 0.35, 0.025, 0.4, 0.5 + rnd.uniform(-0.2, 0.2), -0.155, rnd.uniform(2.2, 4.6), bev=0)
        b.pop()
    return b


def pasture_fence():
    b = Builder('pasture_fence')
    rnd = random.Random(11)
    for x in (-1.5, 0, 1.5):
        lean = rnd.uniform(-0.06, 0.06)
        b.cyl(rnd.choice(('woodWeathered', 'woodDark')), 0.07, 0.08, 1.15, 6, x, 0, 0.55, ry=lean, bev=0)
        b.cyl('woodDark', 0.075, 0.02, 0.08, 6, x + lean * 0.6, 0, 1.15)
        if DETAIL:
            for k in range(4):
                b.cyl(rnd.choice(('grass', 'grassLight', 'leaf')), 0.035, 0.0, rnd.uniform(0.25, 0.45), 3,
                      x + rnd.uniform(-0.15, 0.15), rnd.uniform(-0.12, 0.12), 0.15, rx=rnd.uniform(-0.4, 0.4), ry=rnd.uniform(-0.4, 0.4))
    for z, sag in ((0.45, 0.03), (0.9, 0.04)):
        for seg in (-0.75, 0.75):
            b.cyl(rnd.choice(('wood', 'woodWeathered', 'timberC')), 0.05, 0.055, 1.6, 6, seg, -0.09, z - sag, ry=math.pi / 2 + rnd.uniform(-0.04, 0.04))
    collider(b, 'col_main', 0, 0, 3.0, 0.3)
    return b


def pasture_gate():
    b = Builder('pasture_gate')
    for x in (-1.5, 1.5):
        b.cyl('woodDark', 0.1, 0.11, 1.4, 6, x, 0, 0.7)
    for z in (0.3, 0.65, 1.0):
        b.box('wood', 2.8, 0.07, 0.13, 0, -0.08, z, bev=0.02)
    b.box('wood', 0.1, 0.07, 1.0, -1.25, -0.08, 0.65, bev=0)
    b.box('wood', 0.1, 0.07, 1.0, 1.25, -0.08, 0.65, bev=0)
    b.box('woodDark', 3.0, 0.06, 0.12, 0, -0.12, 0.65, ry=math.atan2(0.7, 2.5), bev=0)
    b.box('iron', 0.08, 0.1, 0.25, 1.35, -0.1, 0.8, bev=0)
    return b


def stable():
    b = Builder('stable')
    rnd = random.Random(21)
    W, D, H = 4.6, 3.2, 2.5
    for x in (-W / 2, 0, W / 2):
        for y in (-D / 2, D / 2):
            b.box('woodDark', 0.2, 0.2, H + (0.35 if y > 0 else 0), x, y, (H + (0.35 if y > 0 else 0)) / 2, bev=0.02)
    # Rückwand + Seiten aus Brettern
    for i in range(int(W / 0.3)):
        b.box(rnd.choice(('wood', 'woodWeathered', 'timberC')), 0.3, 0.08, H + 0.2, -W / 2 + 0.15 + i * 0.3, D / 2 - 0.05, (H + 0.2) / 2, bev=0)
    for sx in (-1, 1):
        for i in range(int(D / 0.3)):
            b.box(rnd.choice(('wood', 'woodWeathered')), 0.08, 0.3, H, sx * W / 2, -D / 2 + 0.15 + i * 0.3, H / 2 + 0.05, bev=0)
    # Pultdach (nach vorne geneigt) aus Schindeln
    ang = math.atan2(0.45, D + 0.8)
    rows = 5 if LOD else 9
    for r in range(rows):
        y = -D / 2 - 0.5 + (r + 0.5) * (D + 1.0) / rows
        z = H + 0.05 + (y + D / 2 + 0.5) / (D + 1.0) * 0.45
        if DETAIL:
            for k in range(13):
                b.box('shingle' if rnd.random() > 0.06 else 'roofPatch', 0.4, (D + 1.0) / rows + 0.08, 0.07,
                      -W / 2 - 0.35 + k * 0.42 + (0.2 if r % 2 else 0), y, z, rx=-ang + rnd.uniform(-0.03, 0.03), bev=0)
                if rnd.random() < 0.06:
                    b.ico('moss', 0.13, -W / 2 + k * 0.42, y, z + 0.06, sz=0.4, sub=1)
        else:
            b.box('shingle', W + 0.8, (D + 1.0) / rows + 0.08, 0.07, 0, y, z, rx=-ang, bev=0)
    # Heuraufe an der Rückwand, Heu
    b.box('woodDark', 2.2, 0.5, 0.1, -0.8, D / 2 - 0.35, 1.0, bev=0)
    for i in range(9):
        b.box('woodDark', 0.05, 0.05, 0.9, -1.8 + i * 0.25, D / 2 - 0.5, 1.4, rx=0.35, bev=0)
    for i in range(14 if DETAIL else 5):
        b.ico('hay', rnd.uniform(0.18, 0.3), -0.8 + rnd.uniform(-0.9, 0.9), D / 2 - 0.35, 1.45 + rnd.uniform(0, 0.35), sz=0.7, sub=1)
    for i in range(12 if DETAIL else 4):
        b.ico('hay', rnd.uniform(0.15, 0.3), rnd.uniform(-W / 2 + 0.3, W / 2 - 0.3), rnd.uniform(-D / 2, D / 2), 0.05, sz=0.25, sub=1)
    # Tränke
    trough_at(b, 1.3, D / 2 - 0.6)
    # Sattel auf dem Balken, Hufeisen, Lampe
    b.box('woodDark', 0.15, 0.9, 0.15, W / 2 - 0.35, 0.6, 1.25, bev=0)
    b.ico('leatherSaddle', 0.3, W / 2 - 0.35, 0.6, 1.4, sx=0.9, sy=1.2, sz=0.5)
    b.box('leatherSaddle', 0.04, 0.05, 0.5, W / 2 - 0.1, 0.6, 1.15, bev=0)
    b.cyl('iron', 0.12, 0.12, 0.03, 8, 0, D / 2 - 0.15, 2.1, rx=math.pi / 2)
    b.empty('fx_light', -W / 2 + 0.4, -D / 2 + 0.3, 2.0, (0.2, 0.2, 0.2))
    lantern(b, 'front', W, D, -W / 2 + 0.45, 2.0)
    collider(b, 'col_back', 0, D / 2 - 0.1, W + 0.3, 0.5)
    collider(b, 'col_l', -W / 2, 0, 0.4, D)
    collider(b, 'col_r', W / 2, 0, 0.4, D)
    return b


def trough_at(b, x, y, L=1.6):
    b.box('woodDark', L, 0.6, 0.5, x, y, 0.3, bev=0.03)
    b.box('water', L - 0.15, 0.45, 0.05, x, y, 0.5, bev=0)
    for sx in (-1, 1):
        b.box('woodDark', 0.12, 0.7, 0.12, x + sx * (L / 2 - 0.1), y, 0.06, bev=0)


def trough():
    b = Builder('trough')
    trough_at(b, 0, 0)
    collider(b, 'col_main', 0, 0, 1.7, 0.7)
    return b


def veg_bed():
    b = Builder('veg_bed')
    rnd = random.Random(31)
    L, Wd = 2.6, 1.2
    for sy in (-1, 1):
        b.box(rnd.choice(('wood', 'woodWeathered')), L, 0.08, 0.35, 0, sy * Wd / 2, 0.17, bev=0.02)
    for sx in (-1, 1):
        b.box('wood', 0.08, Wd, 0.35, sx * L / 2, 0, 0.17, bev=0.02)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('woodDark', 0.1, 0.1, 0.42, sx * L / 2, sy * Wd / 2, 0.2, bev=0)
    b.box('dirtDark', L - 0.05, Wd - 0.05, 0.05, 0, 0, 0.3, bev=0)
    # Reihen: Kohl, Salat, Möhren, Lauch
    for i in range(6):
        x = -L / 2 + 0.25 + i * 0.42
        b.ico('grassLight', 0.17, x, -0.38, 0.4, sz=0.7, sub=1)                       # Kohl
        if DETAIL:
            for k in range(4):
                a = k * 1.57
                b.ico('leafWarm', 0.09, x + math.cos(a) * 0.13, -0.38 + math.sin(a) * 0.13, 0.36, sz=0.35, sub=0)
        b.ico('leafWarm', 0.13, x + 0.1, -0.05, 0.38, sz=0.55, sub=1)                  # Salat
    for i in range(10):
        x = -L / 2 + 0.2 + i * 0.25
        b.cyl('roofOrange', 0.035, 0.01, 0.06, 5, x, 0.22, 0.34)                        # Möhrenkopf
        for k in range(3 if DETAIL else 1):
            b.cyl('grass', 0.02, 0.0, 0.22, 3, x + (k - 1) * 0.03, 0.22, 0.45, rx=(k - 1) * 0.3)
    for i in range(8):
        x = -L / 2 + 0.25 + i * 0.3
        b.cyl('cream', 0.03, 0.03, 0.12, 5, x, 0.45, 0.37)                              # Lauch
        b.cyl('grassDark', 0.035, 0.01, 0.3, 4, x, 0.45, 0.58)
    # Bohnenstangen am Ende
    for k in range(3):
        b.cyl('woodWeathered', 0.025, 0.02, 1.6, 4, L / 2 + 0.25, -0.3 + k * 0.3, 0.8, rx=(k - 1) * 0.15)
        if DETAIL:
            for z in range(6):
                b.ico('leaf', 0.08, L / 2 + 0.25 + rnd.uniform(-0.05, 0.05), -0.3 + k * 0.3, 0.3 + z * 0.22, sub=0)
    b.box('wood', 0.3, 0.04, 0.2, -L / 2 - 0.2, -Wd / 2 - 0.1, 0.55, bev=0)            # Schild
    b.box('woodDark', 0.04, 0.04, 0.55, -L / 2 - 0.2, -Wd / 2 - 0.08, 0.27, bev=0)
    collider(b, 'col_main', 0, 0, L + 0.6, Wd + 0.1)
    return b


def herb_bed():
    b = Builder('herb_bed')
    rnd = random.Random(41)
    R = 0.95
    n = 18
    for i in range(n):
        a = i / n * 6.283
        b.ico(rnd.choice(('stone', 'stoneMid', 'stoneDark')), rnd.uniform(0.13, 0.18), math.cos(a) * R, math.sin(a) * R, 0.08, sz=0.7, sub=1)
    b.cyl('dirtDark', R, R, 0.1, 14, 0, 0, 0.08)
    for i in range(10 if DETAIL else 5):                                                   # Lavendel
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0.2, 0.7)
        x, y = math.cos(a) * r, math.sin(a) * r
        if y < 0:
            continue
        b.ico('sage', 0.12, x, y, 0.2, sz=0.8, sub=0)
        for k in range(5):
            b.cyl('roofPurple', 0.02, 0.01, 0.2, 4, x + rnd.uniform(-0.08, 0.08), y + rnd.uniform(-0.08, 0.08), 0.38, rx=rnd.uniform(-0.25, 0.25))
    for i in range(5):                                                                     # Salbei
        b.ico('sageDark', 0.13, -0.5 + i * 0.2, -0.45 + rnd.uniform(-0.1, 0.1), 0.2, sz=0.6, sub=1)
    for i in range(6):                                                                     # Schnittlauch + Blüten
        x, y = 0.3 + rnd.uniform(-0.2, 0.2), -0.2 + rnd.uniform(-0.2, 0.2)
        for k in range(3):
            b.cyl('grassDark', 0.012, 0.008, 0.3, 3, x + k * 0.02, y, 0.28)
        b.ico('blossom', 0.04, x, y, 0.45, sub=0)
    for i in range(5):                                                                     # Ringelblumen
        a = rnd.uniform(3.4, 6.0)
        b.ico('roofOrange', 0.055, math.cos(a) * 0.55, math.sin(a) * 0.55, 0.3, sz=0.5, sub=0)
        b.ico('grass', 0.07, math.cos(a) * 0.55, math.sin(a) * 0.55, 0.2, sz=0.6, sub=0)
    collider(b, 'col_main', 0, 0, R * 2, R * 2)
    return b


def fruit_tree(name, fruit, seed, slim=False):
    b = Builder(name)
    rnd = random.Random(seed)
    # knorriger Stamm: drei leicht versetzte Stücke + Astansätze, Rinde dunkel gestreift
    pts = [(0, 0, 0), (0.08, 0.05, 0.7), (-0.05, 0.02, 1.4), (0.05, -0.04, 1.9)]
    for i in range(3):
        (x0, y0, z0), (x1, y1, z1) = pts[i], pts[i + 1]
        L = math.dist(pts[i], pts[i + 1])
        b.cyl('wood', 0.2 - i * 0.04, 0.26 - i * 0.04, L + 0.05, 7, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
              rx=math.atan2(y1 - y0, z1 - z0) * -1, ry=math.atan2(x1 - x0, z1 - z0), bev=0.02)
    if DETAIL:
        for i in range(8):
            a = rnd.uniform(0, 6.28)
            b.box('woodDark', 0.03, 0.03, rnd.uniform(0.4, 0.9), math.cos(a) * 0.22, math.sin(a) * 0.22, rnd.uniform(0.4, 1.2), rz=a, bev=0)
        for k in range(3):     # Wurzelansätze
            a = k * 2.1 + 0.4
            b.cyl('wood', 0.06, 0.12, 0.5, 5, math.cos(a) * 0.25, math.sin(a) * 0.25, 0.08, rx=math.sin(a) * 1.2, ry=-math.cos(a) * 1.2)
    for k in range(4):        # Äste
        a = k * 1.6 + 0.3
        b.cyl('wood', 0.05, 0.09, 1.1, 5, math.cos(a) * 0.45, math.sin(a) * 0.45, 2.1, rx=-math.sin(a) * 0.9, ry=math.cos(a) * 0.9)
    crown = [(0, 0, 2.75, 1.2), (0.85, 0.2, 2.45, 0.85), (-0.8, -0.1, 2.5, 0.9), (0.1, 0.55, 3.35, 0.85), (-0.25, -0.55, 3.05, 0.8),
             (0.5, -0.5, 2.9, 0.7), (-0.6, 0.6, 2.9, 0.7)]
    if slim:
        crown = [(x * 0.7, y * 0.7, z * 1.1, r * 0.85) for x, y, z, r in crown]
    for (x, y, z, r) in crown:
        b.ico(rnd.choice(('leaf', 'grass', 'leaf')), r, x, y, z, sz=0.82, sub=1, rz=rnd.uniform(0, 6))
    if DETAIL:
        for (x, y, z, r) in crown[:5]:
            for k in range(3):
                a = rnd.uniform(0, 6.28)
                b.ico('grassLight', r * 0.35, x + math.cos(a) * r * 0.7, y + math.sin(a) * r * 0.7, z + rnd.uniform(-0.2, 0.4), sz=0.7, sub=0)
    for i in range(16 if DETAIL else 8):      # Früchte außen an der Krone
        x, y, z, r = crown[rnd.randrange(len(crown))]
        a, e = rnd.uniform(0, 6.28), rnd.uniform(-0.6, 0.3)
        b.ico(fruit if rnd.random() > 0.25 else ('gold' if fruit == 'roofRed' else 'bloomYellow'), 0.09,
              x + math.cos(a) * math.cos(e) * r * 0.95, y + math.sin(a) * math.cos(e) * r * 0.95, z + math.sin(e) * r * 0.8, sub=1)
    for i in range(5):                        # Fallobst
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0.5, 1.3)
        b.ico(fruit, 0.08, math.cos(a) * r, math.sin(a) * r, 0.06, sub=1)
    if not slim:                              # Korb mit Äpfeln
        b.cyl('woodWeathered', 0.25, 0.2, 0.25, 8, 0.75, -0.55, 0.13)
        for k in range(4):
            b.ico(fruit, 0.08, 0.75 + (k % 2 - 0.5) * 0.12, -0.55 + (k // 2 - 0.5) * 0.12, 0.28, sub=1)
    collider(b, 'col_main', 0, 0, 0.6, 0.6)
    return b


def berry_bush():
    b = Builder('berry_bush')
    rnd = random.Random(51)
    for (x, y, z, r) in ((0, 0, 0.42, 0.55), (0.45, 0.1, 0.33, 0.42), (-0.42, -0.05, 0.34, 0.45), (0.05, -0.1, 0.72, 0.38)):
        b.ico('leafWarm' if x > 0 else 'leaf', r, x, y, z, sz=0.85, sub=1)
    for i in range(18 if DETAIL else 8):
        a, e = rnd.uniform(0, 6.28), rnd.uniform(0, 0.9)
        b.ico(rnd.choice(('wine', 'plum', 'roofRed')), 0.045, math.cos(a) * 0.55, math.sin(a) * 0.5, 0.25 + e * 0.5, sub=0)
    return b


def hedge():
    b = Builder('hedge')
    rnd = random.Random(61)
    for i in range(5):
        b.ico(rnd.choice(('leaf', 'grassDark', 'leaf')), rnd.uniform(0.45, 0.55), -0.85 + i * 0.42, rnd.uniform(-0.05, 0.05),
              0.55 + rnd.uniform(-0.05, 0.08), sx=1.0, sy=0.75, sz=1.05, sub=1)
    if DETAIL:
        for i in range(8):
            b.ico('blossom', 0.05, rnd.uniform(-0.9, 0.9), -0.38, rnd.uniform(0.3, 1.0), sub=0)
    collider(b, 'col_main', 0, 0, 2.1, 0.8)
    return b


def scarecrow():
    b = Builder('scarecrow')
    b.cyl('woodDark', 0.05, 0.06, 2.0, 5, 0, 0, 1.0)
    b.box('woodDark', 1.4, 0.07, 0.07, 0, 0, 1.45, bev=0)
    b.ico('linen', 0.28, 0, 0, 1.25, sx=1.1, sy=0.8, sz=1.4)                  # Hemd (Strohsack)
    b.box('clothRed', 1.2, 0.2, 0.25, 0, 0, 1.45, bev=0.04)                   # Ärmel
    for sx in (-1, 1):
        for k in range(4):
            b.cyl('hay', 0.02, 0.0, 0.2, 3, sx * 0.65, -0.03 + k * 0.02, 1.38, ry=sx * (1.8 + k * 0.15))
    b.ico('canvas', 0.2, 0, 0, 1.78)                                          # Kopf (Sack)
    b.box('ink', 0.04, 0.02, 0.04, -0.07, -0.19, 1.82, bev=0)
    b.box('ink', 0.04, 0.02, 0.04, 0.07, -0.19, 1.82, bev=0)
    b.box('ink', 0.12, 0.02, 0.015, 0, -0.19, 1.71, bev=0)
    b.cyl('hay', 0.38, 0.38, 0.05, 10, 0, 0, 1.93)                            # Strohhut
    b.cyl('hay', 0.17, 0.2, 0.2, 10, 0, 0, 2.03)
    b.box('clothTeal', 0.06, 0.06, 0.25, 0.12, -0.14, 1.32, bev=0)            # Flicken
    collider(b, 'col_main', 0, 0, 0.3, 0.3)
    return b


def haystack():
    b = Builder('haystack')
    rnd = random.Random(71)
    b.cyl('hay', 1.0, 1.15, 0.9, 12, 0, 0, 0.45, bev=0.05)
    b.cyl('hay', 0.2, 1.0, 1.2, 12, 0, 0, 1.5, bev=0.05)
    b.cyl('woodDark', 0.05, 0.05, 2.7, 5, 0, 0, 1.35)
    if DETAIL:
        for i in range(30):
            a, z = rnd.uniform(0, 6.28), rnd.uniform(0.1, 1.7)
            r = 1.12 - max(0, z - 0.9) * 0.75
            b.cyl('gold' if i % 3 else 'hay', 0.015, 0.0, 0.3, 3, math.cos(a) * r, math.sin(a) * r, z, rx=rnd.uniform(-1, 1), ry=rnd.uniform(-1, 1))
    collider(b, 'col_main', 0, 0, 2.2, 2.2)
    return b


def beehive():
    b = Builder('beehive')
    b.box('woodDark', 1.6, 0.6, 0.08, 0, 0, 0.6, bev=0.02)
    for sx in (-1, 1):
        b.box('woodDark', 0.08, 0.5, 0.6, sx * 0.7, 0, 0.3, bev=0)
    for sx in (-1, 1):
        for k in range(5):        # Bienenkorb aus Stroh-Wülsten
            r = 0.3 - k * 0.055
            b.cyl('hay', r, r + 0.02, 0.1, 12, sx * 0.4, 0, 0.7 + k * 0.09, bev=0.03)
        b.ico('hay', 0.08, sx * 0.4, 0, 1.13, sub=1)
        b.box('ink', 0.1, 0.04, 0.05, sx * 0.4, -0.27, 0.69, bev=0)
    b.cyl('woodWeathered', 0.03, 0.03, 0.8, 4, 0.95, 0.1, 0.4)
    b.box('wood', 0.35, 0.04, 0.22, 0.95, 0.07, 0.85, bev=0)
    collider(b, 'col_main', 0, 0, 1.7, 0.7)
    return b


def wheat_patch():
    b = Builder('wheat_patch')
    rnd = random.Random(81)
    W, D = 4.0, 3.0
    b.box('dirt', W, D, 0.04, 0, 0, 0.02, bev=0)
    n = 90 if LOD else 260
    for i in range(n):
        x, y = rnd.uniform(-W / 2 + 0.1, W / 2 - 0.1), rnd.uniform(-D / 2 + 0.1, D / 2 - 0.1)
        h = rnd.uniform(0.7, 0.95)
        lean = rnd.uniform(-0.12, 0.12)
        b.cyl('hay', 0.012, 0.008, h, 3, x, y, h / 2, rx=lean, ry=rnd.uniform(-0.1, 0.1))
        b.cyl('gold' if rnd.random() > 0.3 else 'hay', 0.035, 0.012, 0.16, 4, x, y - math.sin(lean) * h, h + 0.05, rx=lean)
    return b


def woodpile():
    b = Builder('woodpile')
    rnd = random.Random(91)
    for row in range(4):
        for k in range(7 - row):
            b.cyl(rnd.choice(('wood', 'woodWeathered', 'timberC')), 0.12, 0.12, 0.9, 7, -0.75 + k * 0.25 + row * 0.12, 0, 0.12 + row * 0.22,
                  rx=math.pi / 2, rz=rnd.uniform(-0.05, 0.05))
            b.cyl('cream', 0.1, 0.1, 0.02, 7, -0.75 + k * 0.25 + row * 0.12, -0.46, 0.12 + row * 0.22, rx=math.pi / 2)
    for sx in (-1, 1):
        b.box('woodDark', 0.1, 0.1, 1.3, sx * 1.0, 0.3, 0.65, bev=0)
        b.box('woodDark', 0.1, 0.1, 1.1, sx * 1.0, -0.4, 0.55, bev=0)
    b.box('shingle', 2.4, 1.2, 0.07, 0, -0.05, 1.22, rx=0.15, bev=0)
    b.box('woodDark', 0.08, 0.04, 0.9, 0.95, -0.55, 0.45, ry=0.3, bev=0)       # Axt-Stiel
    b.box('iron', 0.16, 0.05, 0.1, 0.83, -0.55, 0.85, bev=0)
    collider(b, 'col_main', 0, 0, 2.2, 1.0)
    return b


PARTS = [windmill, windmill_sails, pasture_fence, pasture_gate, stable, trough, veg_bed, herb_bed,
         lambda: fruit_tree('apple_tree', 'roofRed', 5), lambda: fruit_tree('pear_tree', 'bloomYellow', 6, slim=True),
         berry_bush, hedge, scarecrow, haystack, beehive, wheat_patch, woodpile]


if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PARTS]
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    name = 'dorfland_lod.glb' if LOD else 'dorfland.glb'
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exportiert', name)
    tri = 0
    for r in roots:
        t = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in [r, *r.children_recursive] if o.type == 'MESH')
        print(f'  {r.name}: {t}')
        tri += t
    print('  gesamt', tri)
    if len(sys.argv) > 1:
        for i, r in enumerate(roots):
            r.location = ((i % 6) * 6.5, (i // 6) * 7.0, 0)
        roots[1].location = (0, -2.55, 7.4)       # Flügel an die Mühle
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=200, location=(16, 7, 0))
        bpy.context.active_object.data.materials.append(material('grass'))
        sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0
        so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), 0, math.radians(-50))
        world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
        cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 40
        co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
        co.location = (16, -30, 26)
        co.rotation_euler = (Vector((16, 7, 1.5)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = co
        scene.render.engine = 'BLENDER_EEVEE'
        scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
        scene.view_settings.view_transform = 'Standard'
        scene.render.filepath = sys.argv[1]
        bpy.ops.render.render(write_still=True)
