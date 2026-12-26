"""
Baut alle Dorfgebäude aus dem Baukasten (kit.py) und exportiert sie als .glb
nach assets/models/. Außerdem ein Vorschau-Bild aller Gebäude.

Aufruf (Blender als Python-Modul „bpy“ oder blender -b -P):
    python blender/build_village.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *

OUT = os.path.join(ROOT, 'assets/models')


# ---------------------------------------------------------------------------
#  Gebäude
# ---------------------------------------------------------------------------
def smithy():
    """Schmiede: Steinhaus + offener Unterstand mit Esse, Amboss, Blasebalg"""
    b = Builder('house_smithy')
    W, D, H = 6.0, 5.0, 3.0
    plinth(b, W, D)
    walls(b, W, D, H, 0.35, 'stone', 'stone')
    gable_roof(b, W, D, 0.35 + H, 2.0, 'roofRed', wall='stone', gable_style='stone')
    door(b, 'front', W, D, u=0.9)
    window(b, 'front', W, D, -1.6, 2.0, shutter='roofRed', flowers=('gold', 'leafWarm'))
    window(b, 'right', W, D, 0, 2.0, shutter='roofRed', box=False)
    lantern(b, 'front', W, D, -0.35, 2.75)
    chimney(b, 1.6, 1.2, 0.35 + H + 0.6, 2.2)
    # Unterstand links (−X, im Spiel zur Kamera hin): Pfosten + Pultdach
    ax0, aw, ad = -W / 2, 2.8, 4.0
    # Offene Werkstatt (ohne Dach, damit man den Schmied von oben sieht): Holzplanken-Boden + niedriger Zaun
    b.box('woodDark', aw + 0.2, ad, 0.08, ax0 - aw / 2 - 0.05, 0, 0.04, bev=0.02)
    for py in (-ad / 2, ad / 2):
        b.box('woodDark', 0.12, 0.12, 0.9, ax0 - aw, py, 0.45, bev=0.02)
    b.box('wood', 0.08, ad, 0.1, ax0 - aw, 0, 0.75, bev=0.02)
    # Esse (Feuerstelle) mit Glut und Kaminhaube
    ex, ey = ax0 - 1.0, 1.0
    b.box('stone', 1.5, 1.3, 0.95, ex, ey, 0.48, bev=0.08)
    b.box('stoneDark', 1.2, 1.0, 0.1, ex, ey, 0.98, bev=0.02)
    for i in range(7):
        b.ico('glowEmber', 0.16, ex - 0.4 + (i % 4) * 0.27, ey - 0.25 + (i // 4) * 0.45, 1.05, sz=0.6)
    b.cyl('stone', 0.75, 0.35, 0.9, 4, ex, ey + 0.1, 2.1, rz=math.pi / 4)
    b.box('stone', 0.6, 0.6, 1.8, ex, ey + 0.1, 3.4, bev=0.04)
    b.box('stoneDark', 0.75, 0.75, 0.14, ex, ey + 0.1, 4.3, bev=0.03)
    b.empty('fx_smoke', ex, ey + 0.1, 4.45)
    b.empty('fx_forge', ex, ey, 1.2, (0.3, 0.3, 0.3))
    # Ruß: dunkle Schwaden an Esse, Kaminhaube und um den Schornstein, Gebrauchsspuren an der Wand
    if DETAIL:
        rnd = random.Random(5)
        for i in range(7):
            b.ico('soot', rnd.uniform(0.08, 0.14), ex + rnd.uniform(-0.25, 0.25), ey + 0.1 - 0.3, rnd.uniform(3.6, 4.2), sx=1.4, sy=0.15, sz=1.2, sub=1)
        for i in range(5):
            b.ico('soot', rnd.uniform(0.07, 0.12), 1.6 + rnd.uniform(-0.3, 0.3), 1.2 - 0.35, 0.35 + H + 0.6 + rnd.uniform(1.9, 2.15), sx=1.3, sy=0.15, sz=1.0, sub=1)
    # Blasebalg
    b.box('woodDark', 0.7, 0.5, 0.12, ex - 0.95, ey - 0.1, 0.8, rz=-0.3, bev=0.02)
    b.box('wood', 0.6, 0.45, 0.18, ex - 0.95, ey - 0.1, 0.92, rz=-0.3, bev=0.04)
    # Amboss auf Holzklotz
    axx, axy = ax0 - 1.3, -1.0
    b.cyl('woodDark', 0.38, 0.42, 0.55, 8, axx, axy, 0.28, bev=0.03)
    b.cyl('wood', 0.36, 0.36, 0.04, 8, axx, axy, 0.57)
    b.box('stoneDark', 0.32, 0.26, 0.28, axx, axy, 0.72, bev=0.03)
    b.box('stoneDark', 0.75, 0.34, 0.2, axx, axy, 0.95, bev=0.04)
    b.cyl('stoneDark', 0.15, 0.02, 0.35, 6, axx - 0.52, axy, 0.97, ry=-math.pi / 2)
    b.empty('fx_sparks', axx, axy, 1.1, (0.3, 0.3, 0.3))
    # Wassertrog + Werkzeug an der Wand
    b.box('wood', 1.2, 0.5, 0.5, ax0 - 2.2, -1.3, 0.25, bev=0.04)
    b.box('water', 1.0, 0.36, 0.05, ax0 - 2.2, -1.3, 0.47, bev=0)
    for i, mat in enumerate(('woodDark', 'woodDark', 'woodDark')):
        b.box(mat, 0.06, 0.06, 0.9, ax0 - 0.15, -1.2 + i * 0.35, 1.7, rx=0.1, bev=0)
        b.box('stoneDark', 0.1, 0.22, 0.12, ax0 - 0.18, -1.2 + i * 0.35, 2.1, bev=0.02)
    barrel(b, W / 2 + 0.5, -D / 2 + 0.6)
    crate(b, W / 2 + 0.5, -D / 2 + 1.5, rz=0.3)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_forge', ax0 - 1.0, 1.0, 1.6, 1.5)
    collider(b, 'col_anvil', axx, axy, 0.9, 0.8)
    return b


def witch():
    """Hexenhütte: Bretterwände, schiefes lila Dach, Kräuterbündel, Kessel"""
    b = Builder('house_witch')
    W, D, H = 5.0, 4.5, 2.7
    plinth(b, W, D)
    walls(b, W, D, H, 0.35, 'planks', 'wood')
    # Schiefes Dach: Spitze nach links verbogen, leicht verdreht
    z0, rh = 0.35 + H, 2.9
    def bend(co):
        k = max(0.0, (co.z - z0) / rh)
        co.x += -0.75 * k * k
        co.y += 0.25 * k * k * (1 if co.x > 0 else 0.5)
        return co
    b.deform = bend
    gable_roof(b, W, D, z0, rh, 'roofPurple', wall='wood', over=0.55, gable_style='plain')
    chimney(b, 1.3, 0.9, z0 + 0.5, 2.4, mat='stoneDark')
    b.deform = None
    door(b, 'front', W, D, u=-0.6, w=0.95, h=1.85, col='roofPurple')
    window(b, 'front', W, D, 1.35, 2.15, w=0.75, round_=True)
    window(b, 'left', W, D, 0.2, 2.0, w=0.7, h=0.8, shutter='roofGreen', flowers=('pink', 'leafWarm'))
    window(b, 'right', W, D, -0.4, 2.0, w=0.7, h=0.8, shutter='roofGreen', box=False)
    lantern(b, 'front', W, D, 0.1, 2.6)
    # Kräuterbündel unter der Traufe
    rnd = random.Random(3)
    for i in range(6):
        x = -W / 2 + 0.6 + i * 0.75
        b.cyl('woodDark', 0.01, 0.01, 0.35, 3, x, -D / 2 - 0.35, z0 - 0.15)
        b.cyl(rnd.choice(['leaf', 'grassLight', 'leafWarm', 'pink']), 0.04, 0.16, 0.42, 6, x, -D / 2 - 0.35, z0 - 0.55)
    # Kessel auf drei Beinen (Brühe leuchtet grün)
    cx, cy = -W / 2 - 1.2, -D / 2 - 0.4
    for a in range(3):
        ang = a * 2.094
        b.box('woodDark', 0.08, 0.08, 1.7, cx + math.cos(ang) * 0.55, cy + math.sin(ang) * 0.55, 0.8,
              rx=-math.sin(ang) * 0.3, ry=math.cos(ang) * 0.3, bev=0)
    b.cyl('ink', 0.45, 0.58, 0.55, 10, cx, cy, 0.42, bev=0.03)
    b.cyl('ink', 0.62, 0.62, 0.1, 10, cx, cy, 0.7)
    b.cyl('glowGrassLight', 0.52, 0.52, 0.06, 10, cx, cy, 0.72)
    for i in range(5):
        b.ico('stoneDark', 0.14, cx + math.cos(i * 1.25) * 0.45, cy + math.sin(i * 1.25) * 0.45, 0.06, sz=0.6)
    for i in range(3):
        b.ico('glowEmber', 0.12, cx - 0.15 + i * 0.15, cy, 0.1, sz=0.5)
    b.empty('fx_steam', cx, cy, 0.8, (0.3, 0.3, 0.3))
    # Kürbisse
    for (px, py, s) in ((W / 2 + 0.4, -D / 2 + 0.2, 0.32), (W / 2 + 0.75, -D / 2 + 0.75, 0.24), (W / 2 + 0.2, -D / 2 + 1.1, 0.2)):
        b.ico('roofOrange', s, px, py, s * 0.75, sz=0.75, sub=2)
        b.cyl('leaf', 0.03, 0.02, 0.15, 4, px, py, s * 1.4)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_cauldron', cx, cy, 1.3, 1.3)
    return b


def tavern():
    """Taverne „Zum Fröhlichen Pilz“: 2 Geschosse, Pilz-Schild, Fässer, Tische"""
    b = Builder('house_tavern')
    W, D = 8.0, 6.0
    plinth(b, W, D)
    walls(b, W, D, 2.6, 0.35, 'stone', 'stone')
    # Obergeschoss leicht vorstehend
    b.push(0, -0.15, 0)
    walls(b, W + 0.3, D + 0.3, 2.4, 2.95, 'timber', 'plaster')
    gable_roof(b, W + 0.3, D + 0.3, 5.35, 2.4, 'roofOrange', wall='plaster')
    b.pop()
    for i in range(int(W / 0.6)):   # Balkenköpfe unter dem Vorsprung
        b.box('woodDark', 0.16, 0.4, 0.16, -W / 2 + 0.3 + i * 0.6, -D / 2 - 0.1, 2.88, bev=0.02)
    door(b, 'front', W, D, u=0, w=1.25, h=2.05)
    for u in (-2.6, 2.6):
        window(b, 'front', W, D, u, 1.65, w=1.1, h=0.9, shutter='roofGreen', flowers=('pink', 'cream'))
    for u in (-2.8, 0, 2.8):
        window(b, 'front', W + 0.3, D + 0.6, u, 4.1, w=0.8, h=0.8, shutter='roofGreen', flowers=('gold', 'pink'))
    window(b, 'left', W, D, 0, 1.65, shutter='roofGreen', box=False)
    window(b, 'right', W, D, 0, 1.65, shutter='roofGreen', box=False)
    window(b, 'left', W + 0.3, D + 0.3, 0, 4.1, w=0.7, h=0.7, shutter=None, box=False, round_=True)
    lantern(b, 'front', W, D, -1.15, 2.55)
    lantern(b, 'front', W, D, 1.15, 2.55)
    chimney(b, 2.4, 1.2, 6.0, 2.4)
    # Schild: Arm + schwingendes Brett mit Pilz
    b.box('woodDark', 0.12, 1.3, 0.12, -1.9, -D / 2 - 0.6, 3.45, bev=0.02)
    b.box('woodDark', 0.1, 0.1, 0.7, -1.9, -D / 2 - 0.05, 3.15, rx=0.6, bev=0)
    def sign(s):
        s.cyl('woodDark', 0.015, 0.015, 0.25, 3, 0, -0.35, -0.12)
        s.cyl('woodDark', 0.015, 0.015, 0.25, 3, 0, 0.35, -0.12)
        s.box('wood', 0.12, 1.1, 0.8, 0, 0, -0.62, bev=0.05)
        s.box('woodDark', 0.14, 1.16, 0.08, 0, 0, -0.24, bev=0.02)
        for sx in (-1, 1):   # Pilz auf beiden Seiten
            s.cyl('cream', 0.1, 0.12, 0.25, 6, sx * 0.08, 0, -0.78, rx=0)
            s.ico('roofRed', 0.3, sx * 0.08, 0, -0.6, sx=0.3, sz=0.6, sub=2)
            for (dy, dz) in ((-0.12, -0.52), (0.1, -0.5), (0, -0.42)):
                s.ico('cream', 0.05, sx * 0.17, dy, dz)
    b.part('sign', sign, -1.9, -D / 2 - 1.15, 3.42)
    # Fässer + Tisch mit Bänken vor der Tür
    barrel(b, 3.4, -D / 2 - 0.6)
    barrel(b, 3.85, -D / 2 - 1.1, s=0.9)
    barrel(b, 3.6, -D / 2 - 0.85, z=0.86, s=0.75, lying=True)
    tx, ty = -3.0, -D / 2 - 1.6
    b.box('wood', 1.6, 0.8, 0.1, tx, ty, 0.82, bev=0.03)
    for sx in (-1, 1):
        b.box('woodDark', 0.12, 0.7, 0.78, tx + sx * 0.6, ty, 0.39, bev=0.02)
        b.box('wood', 1.5, 0.3, 0.08, tx, ty + sx * 0.7, 0.48, bev=0.02)
        for k in (-0.6, 0.6):
            b.box('woodDark', 0.1, 0.24, 0.45, tx + k, ty + sx * 0.7, 0.22, bev=0)
    b.cyl('cream', 0.08, 0.07, 0.18, 8, tx - 0.3, ty, 0.96)   # Becher
    b.cyl('gold', 0.07, 0.07, 0.04, 8, tx - 0.3, ty, 1.04)
    b.cyl('cream', 0.08, 0.07, 0.18, 8, tx + 0.35, ty + 0.1, 0.96)
    collider(b, 'col_main', 0, 0, W + 0.4, D + 0.6)
    collider(b, 'col_table', tx, ty, 1.8, 1.8)
    collider(b, 'col_barrels', 3.6, -D / 2 - 0.85, 1.3, 1.3)
    return b


def elder():
    """Haus von Oma Linde: größer, mit Uhrturm"""
    b = Builder('house_elder')
    W, D, H = 7.0, 6.0, 3.2
    plinth(b, W, D)
    walls(b, W, D, H, 0.35, 'timber', 'plaster')
    gable_roof(b, W, D, 0.35 + H, 2.4, 'roofGreen', wall='plaster')
    door(b, 'front', W, D, u=0.4, w=1.2, h=2.05, col='roofGreen')
    for u in (2.3,):
        window(b, 'front', W, D, u, 1.8, shutter='roofGreen', flowers=('pink', 'gold'))
    window(b, 'front', W, D, -0.5, 2.2, w=0.6, h=0.6, shutter=None, box=False, round_=True)
    window(b, 'right', W, D, -1.2, 1.8, shutter='roofGreen', flowers=('cream', 'pink'))
    window(b, 'right', W, D, 1.4, 1.8, shutter='roofGreen', box=False)
    lantern(b, 'front', W, D, 1.35, 2.7)
    chimney(b, 2.0, 1.4, 0.35 + H + 0.9, 2.3)
    # Uhrturm vorne links
    tx, ty, tw = -W / 2 + 0.9, -D / 2 + 0.6, 2.2
    b.box('stoneDark', tw + 0.3, tw + 0.3, 0.4, tx, ty, 0.2, bev=0.05)
    b.push(tx, ty, 0)
    walls(b, tw, tw, 4.6, 0.35, 'stone', 'stone')
    walls(b, tw + 0.15, tw + 0.15, 2.0, 4.95, 'timber', 'plaster')
    b.box('woodDark', tw + 0.5, tw + 0.5, 0.2, 0, 0, 6.95, bev=0.04)
    b.cyl('roofGreen', (tw + 0.6) * 0.72, 0.05, 2.6, 4, 0, 0, 8.35, rz=math.pi / 4, bev=0.04)
    b.cyl('gold', 0.04, 0.04, 0.7, 4, 0, 0, 9.9)
    b.ico('gold', 0.12, 0, 0, 10.3)
    b.box('pink', 0.02, 0.5, 0.3, 0, 0.25, 10.05, bev=0)          # Fähnchen
    # Zifferblatt
    b.cyl('gold', 0.62, 0.62, 0.12, 16, 0, -tw / 2 - 0.12, 5.95, rx=math.pi / 2)
    b.cyl('cream', 0.53, 0.53, 0.1, 16, 0, -tw / 2 - 0.18, 5.95, rx=math.pi / 2)
    for k in range(12):
        a = k * math.pi / 6
        b.box('ink', 0.05, 0.03, 0.09, math.sin(a) * 0.43, -tw / 2 - 0.24, 5.95 + math.cos(a) * 0.43, ry=-a, bev=0)
    b.box('ink', 0.06, 0.03, 0.3, 0.07, -tw / 2 - 0.26, 6.05, ry=-0.6, bev=0)
    b.box('ink', 0.05, 0.03, 0.42, -0.12, -tw / 2 - 0.27, 5.9, ry=2.3, bev=0)
    b.ico('gold', 0.05, 0, -tw / 2 - 0.29, 5.95)
    for side in ('front', 'left'):
        window(b, side, tw, tw, 0, 2.6, w=0.55, h=0.8, shutter=None, box=False)
    b.pop()
    flowerbed(b, 2.3, -D / 2 - 0.9, 2.0, 0.7)
    b.box('wood', 1.4, 0.45, 0.08, -1.0, -D / 2 - 0.75, 0.5, bev=0.02)     # Bank
    for k in (-0.55, 0.55):
        b.box('woodDark', 0.1, 0.4, 0.46, -1.0 + k, -D / 2 - 0.75, 0.23, bev=0)
    b.box('wood', 1.4, 0.08, 0.3, -1.0, -D / 2 - 0.55, 0.72, rx=-0.15, bev=0.02)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_tower', tx, ty, tw + 0.3, tw + 0.3)
    collider(b, 'col_bed', 2.3, -D / 2 - 0.9, 2.0, 0.7)
    return b


def barn():
    """Lagerhaus/Scheune: Bretter, großes Tor, Heuluke, Heuballen"""
    b = Builder('house_barn')
    W, D, H = 7.0, 6.0, 3.6
    plinth(b, W, D, 0.25)
    walls(b, W, D, H, 0.25, 'planks', 'roofRed')
    b.push(rz=math.pi / 2)   # Giebel zeigt nach vorne (typische Scheune)
    gable_roof(b, D, W, 0.25 + H, 2.8, 'roofRed', wall='roofRed', gable_style='plain', over=0.5)
    b.pop()
    # Weiße Eckbalken (typisch Scheune)
    for cx in (-1, 1):
        for cy in (-1, 1):
            b.box('cream', 0.22, 0.22, H, cx * W / 2, cy * D / 2, 0.25 + H / 2, bev=0.03)
    # Großes Doppeltor (beide Flügel als eigene Teile)
    tw, th = 2.6, 2.7
    face(b, W, D, 'front', 0, 0.25)
    b.box('cream', tw + 0.35, 0.16, 0.2, 0, -0.06, th + 0.1)
    for sx in (-1, 1):
        b.box('cream', 0.18, 0.16, th, sx * (tw / 2 + 0.09), -0.06, th / 2)
    b.box('ink', tw, 0.04, th, 0, -0.01, th / 2, bev=0)
    def wing(sgn):
        def build(s):
            w = tw / 2
            s.box('roofRed', w - 0.02, 0.1, th - 0.05, sgn * w / 2, 0, th / 2, bev=0.02)
            for zz in (0.12, th - 0.15):
                s.box('cream', w, 0.06, 0.14, sgn * w / 2, -0.06, zz, bev=0.01)
            s.box('cream', math.hypot(w, th - 0.3) - 0.1, 0.06, 0.14, sgn * w / 2, -0.06, th / 2, ry=sgn * math.atan2(th - 0.3, w), bev=0.01)
            s.box('cream', 0.14, 0.06, th - 0.1, sgn * (w - 0.08), -0.06, th / 2, bev=0.01)
        return build
    b.part('door', wing(1), -tw / 2, -0.1, 0)
    b.part('door_r', wing(-1), tw / 2, -0.1, 0)
    b.box('stone', tw + 0.7, 0.8, 0.14, 0, -0.42, -0.05, bev=0.04)
    b.empty('door_spot', 0, -1.6, 0, (0.3, 0.3, 0.3))
    # Heuluke
    b.box('cream', 1.3, 0.14, 1.2, 0, -0.06, H + 0.85)
    b.box('ink', 1.05, 0.05, 0.95, 0, -0.08, H + 0.85, bev=0)
    for i in range(7):
        b.ico('gold', 0.18, -0.4 + (i % 4) * 0.27, -0.2, H + 0.5 + (i // 4) * 0.2, sx=1.3, sz=0.7)
    b.box('woodDark', 0.16, 1.0, 0.16, 0, -0.5, H + 1.7, bev=0.02)       # Seilzug-Balken
    b.cyl('woodDark', 0.01, 0.01, 1.0, 3, 0, -0.95, H + 1.2)
    b.pop()
    window(b, 'right', W, D, 0, 2.0, w=0.8, h=0.8, shutter='cream', box=False)
    window(b, 'left', W, D, -1, 2.0, w=0.8, h=0.8, shutter='cream', box=False)
    lantern(b, 'front', W, D, 1.75, 2.9)
    # Heuballen + Mistgabel + Kisten
    for (x, y, z, rz) in ((-W / 2 + 0.2, -D / 2 - 1.0, 0, 0.1), (-W / 2 + 1.25, -D / 2 - 1.1, 0, -0.1), (-W / 2 + 0.7, -D / 2 - 1.05, 0.62, 0.05)):
        b.box('gold', 1.0, 0.8, 0.62, x, y, z + 0.31, rz=rz, bev=0.1)
        b.box('leafWarm', 1.02, 0.06, 0.64, x, y + 0.2, z + 0.31, rz=rz, bev=0.02)
        b.box('leafWarm', 1.02, 0.06, 0.64, x, y - 0.2, z + 0.31, rz=rz, bev=0.02)
    b.box('woodDark', 0.06, 0.06, 1.6, W / 2 - 0.3, -D / 2 - 0.25, 0.85, rx=0.25, bev=0)
    crate(b, W / 2 + 0.6, -D / 2 + 0.5, rz=0.2)
    crate(b, W / 2 + 0.6, -D / 2 + 1.3, rz=-0.1)
    crate(b, W / 2 + 0.6, -D / 2 + 0.9, z=0.6, s=0.5, rz=0.4)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_hay', -W / 2 + 0.7, -D / 2 - 1.05, 2.3, 1.1)
    collider(b, 'col_crates', W / 2 + 0.6, -D / 2 + 0.9, 0.9, 1.6)
    return b


def home(name, wall, roof, shutter, W=5.5, D=5.0):
    """Wohnhaus: Fachwerk, Blumenkästen, Kamin, Wäscheleine kommt in Schritt 4"""
    b = Builder(name)
    H = 2.8
    plinth(b, W, D)
    walls(b, W, D, H, 0.35, 'timber', wall)
    gable_roof(b, W, D, 0.35 + H, 2.1, roof, wall=wall)
    door(b, 'front', W, D, u=-0.8, col=shutter)
    window(b, 'front', W, D, 1.3, 1.85, shutter=shutter, flowers=('pink', 'gold', 'cream'))
    window(b, 'left', W, D, 0, 1.85, shutter=shutter, flowers=('gold', 'pink'))
    window(b, 'right', W, D, 0, 1.85, shutter=shutter, box=False)
    window(b, 'left', W, D, 0, 0.35 + H + 0.8, w=0.6, h=0.6, shutter=None, box=False, round_=True)
    lantern(b, 'front', W, D, 0.0, 2.55)
    chimney(b, -1.3, 1.0, 0.35 + H + 0.8, 2.0)
    barrel(b, W / 2 + 0.45, -D / 2 + 0.6, s=0.85)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    return b


def fountain():
    """Brunnen für den Dorfplatz: zweistufiger Sockel aus Platten, Beckenwand aus behauenen Quadern in
    zwei versetzten Lagen mit überstehenden Decksteinen, Moos in Fugen und am Fuß, Säule mit Ringen und
    vier Wasserspeiern, Muschelschale mit gewelltem Rand, Seerosenblätter, Eimer auf dem Rand"""
    b = Builder('fountain')
    rnd = random.Random(17)
    n = 12
    seg = math.pi * 2 / n
    # Sockel: zwei Stufen aus einzelnen Platten
    for k, (r, h, z) in enumerate(((2.62, 0.12, 0.06), (2.42, 0.1, 0.16))):
        for i in range(n):
            a = (i + 0.5 + k * 0.5) * seg
            b.push(math.cos(a) * (r - 0.3), math.sin(a) * (r - 0.3), 0, rz=a)
            b.box('stoneDark' if (i + k) % 3 == 0 else 'stoneMid', 0.62, 2 * r * math.sin(seg / 2) - 0.03, h,
                  0, 0, z + rnd.uniform(-0.01, 0.01), rz=rnd.uniform(-0.03, 0.03), bev=0.03)
            b.pop()
    b.cyl('dirtDark', 2.2, 2.2, 0.1, n, 0, 0, 0.15)
    # Beckenwand: zwei Lagen Quader, versetzt
    R = 2.14
    for lay, (z, h) in enumerate(((0.36, 0.24), (0.6, 0.22))):
        for i in range(n):
            a = (i + 0.5 * lay) * seg
            w = 2 * R * math.sin(seg / 2) - 0.035
            b.push(math.cos(a) * R, math.sin(a) * R, 0, rz=a)
            col = ('stone', 'stoneMid', 'stone', 'sandstoneLight')[rnd.randrange(4)]
            b.box(col, 0.4, w, h - 0.025, rnd.uniform(-0.015, 0.015), 0, z, rx=rnd.uniform(-0.02, 0.02), bev=0.045)
            if rnd.random() < 0.45:      # Moos in der Fuge / am Fuß
                b.box('moss' if rnd.random() < 0.6 else 'mossDark', 0.06, rnd.uniform(0.2, 0.5), 0.05,
                      0.21, rnd.uniform(-0.2, 0.2), z - h / 2 + 0.02, bev=0.02)
            b.pop()
    # Decksteine: breiter, mit Tropfkante
    for i in range(n):
        a = (i + 0.5) * seg
        b.push(math.cos(a) * (R + 0.02), math.sin(a) * (R + 0.02), 0, rz=a)
        b.box('stone' if i % 4 else 'stoneMid', 0.56, 2 * (R + 0.02) * math.sin(seg / 2) - 0.02, 0.12, 0, 0, 0.78, bev=0.04)
        b.box('stoneDark', 0.5, 2 * R * math.sin(seg / 2) - 0.05, 0.03, 0.02, 0, 0.71, bev=0.01)
        b.pop()
    # Moospolster am Fuß außen + kleine Blüten in Ritzen
    for i in range(18):
        a = rnd.uniform(0, 6.28)
        b.ico('moss' if i % 3 else 'grassDark', rnd.uniform(0.08, 0.15), math.cos(a) * 2.42, math.sin(a) * 2.42, 0.22, sz=0.45, sub=1)
        if i % 3 == 0:
            b.ico(('cream', 'gold', 'pink')[i % 3 if i % 3 else rnd.randrange(3)], 0.035, math.cos(a) * 2.45, math.sin(a) * 2.45, 0.3)
    b.cyl('waterDeep', 1.95, 1.95, 0.1, 24, 0, 0, 0.5)
    # Säule: Fuß, Schaft mit Ringen, vier Wasserspeier
    b.cyl('stoneDark', 0.62, 0.66, 0.16, 8, 0, 0, 0.58, bev=0.03)
    b.cyl('stone', 0.5, 0.56, 0.18, 8, 0, 0, 0.74, bev=0.03)
    b.cyl('stone', 0.36, 0.44, 1.0, 8, 0, 0, 1.3, bev=0.04)
    for z in (0.95, 1.62):
        b.cyl('stoneMid', 0.46, 0.46, 0.08, 8, 0, 0, z, bev=0.02)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        b.push(0, 0, 0, rz=a)
        b.ico('stoneMid', 0.15, 0.4, 0, 1.28, sx=0.7, sz=1.1, sub=1)          # Maske
        b.ico('stoneDark', 0.035, 0.49, -0.06, 1.34, sub=1)
        b.ico('stoneDark', 0.035, 0.49, 0.06, 1.34, sub=1)
        b.cyl('bronze', 0.035, 0.04, 0.22, 8, 0.56, 0, 1.22, ry=math.pi / 2 + 0.25)
        b.empty('fx_spout_%d' % i, 0.68, 0, 1.19, (0.05, 0.05, 0.05))
        b.pop()
    # Schale: Muschel mit gewelltem Rand
    b.cyl('stone', 1.02, 0.42, 0.32, 12, 0, 0, 1.74, bev=0.04)
    for i in range(12):
        a = (i + 0.5) / 12 * math.pi * 2
        b.ico('stone' if i % 2 else 'stoneMid', 0.17, math.cos(a) * 0.95, math.sin(a) * 0.95, 1.9, sz=0.55, sub=1)
        b.box('stoneDark', 0.4, 0.03, 0.2, math.cos(a) * 0.72, math.sin(a) * 0.72, 1.7, rz=a, rx=0, bev=0)
    b.cyl('water', 0.9, 0.9, 0.05, 16, 0, 0, 1.88)
    for i in range(6):
        a = i / 6 * 6.28 + 0.3
        b.ico('mossDark', 0.06, math.cos(a) * 0.62, math.sin(a) * 0.62, 1.58, sz=0.6)
    # Aufsatz: Säulchen, Knospe, goldene Kugel
    b.cyl('stone', 0.17, 0.24, 0.5, 8, 0, 0, 2.15, bev=0.02)
    b.cyl('stoneMid', 0.26, 0.26, 0.06, 8, 0, 0, 2.38, bev=0.01)
    for i in range(6):
        a = i / 6 * 6.28
        b.ico('stone', 0.08, math.cos(a) * 0.11, math.sin(a) * 0.11, 2.47, sz=1.4, sub=1)
    b.ico('gold', 0.2, 0, 0, 2.62, sub=2)
    # Seerosenblätter im Becken, eine Blüte
    for i, (rr, a) in enumerate(((1.35, 0.4), (1.5, 0.75), (1.2, 2.6), (1.45, 4.1), (1.6, 4.4))):
        b.cyl('leaf' if i % 2 else 'grass', 0.16 + (i % 2) * 0.04, 0.16 + (i % 2) * 0.04, 0.015, 9, math.cos(a) * rr, math.sin(a) * rr, 0.57)
    b.ico('pink', 0.06, math.cos(0.75) * 1.5, math.sin(0.75) * 1.5, 0.61, sz=0.6)
    b.ico('cream', 0.03, math.cos(0.75) * 1.5, math.sin(0.75) * 1.5, 0.64)
    # Holzeimer auf dem Rand
    b.push(math.cos(2.2) * R, math.sin(2.2) * R, 0.84, rz=2.2)
    b.cyl('wood', 0.15, 0.12, 0.26, 10, 0, 0, 0.13, bev=0.01)
    for z in (0.05, 0.21):
        b.cyl('iron', 0.155 - (0.26 - z) * 0.1, 0.155 - (0.26 - z) * 0.1, 0.025, 10, 0, 0, z)
    b.box('iron', 0.015, 0.3, 0.015, 0, 0, 0.36, rx=0, bev=0)
    b.pop()
    b.empty('fx_water', 0, 0, 2.6, (0.3, 0.3, 0.3))
    b.empty('fx_pool', 0, 0, 0.6, (1.9, 1.9, 0.1))
    collider(b, 'col_main', 0, 0, 5.0, 5.0)
    return b


BUILDINGS = {
    'house_smithy': smithy,
    'house_witch': witch,
    'house_tavern': tavern,
    'house_elder': elder,
    'house_barn': barn,
    'house_home_a': lambda: home('house_home_a', 'plaster', 'roofBlue', 'roofBlue'),
    'house_home_b': lambda: home('house_home_b', 'plasterPink', 'roofOrange', 'roofGreen', W=5.0, D=4.5),
    'fountain': fountain,
}


# ---------------------------------------------------------------------------
#  Export + Vorschau
# ---------------------------------------------------------------------------
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(root, path):
    if not DETAIL and path.endswith('.glb') and not path.endswith('_lod.glb'):
        path = path[:-4] + '_lod.glb'     # Handy-Fassung (HERO_LOD=1)
    bpy.ops.object.select_all(action='DESELECT')
    for o in [root, *root.children_recursive]:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_extras=False)


def preview(path):
    """Alle Gebäude nebeneinander, Kamera wie im Spiel (schräg von oben, Sonne von links vorne)."""
    clear()
    roots = []
    x = 0
    for name, fn in BUILDINGS.items():
        r = fn().finish()
        r.location = (x, 0, 0)
        x += 10
        roots.append(r)
    scene = bpy.context.scene
    # Boden
    bpy.ops.mesh.primitive_plane_add(size=200, location=(x / 2, 0, 0))
    g = bpy.context.active_object
    g.data.materials.append(material('grass'))
    # Licht: warme Sonne + bläulicher Himmel
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.color = hex_rgb(PAL['sunlight'])
    sun.energy = 4.0
    sun.angle = 0.1
    so = bpy.data.objects.new('sun', sun)
    scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(50), 0, math.radians(-50))
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
    bg.inputs['Strength'].default_value = 0.9
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = x + 2
    co = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(co)
    co.location = (x / 2 - 5, -60, 52)
    co.rotation_euler = (Vector((x / 2 - 5, 0, 2)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 2400
    scene.render.resolution_y = 600
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = [x for x in os.environ.get('ONLY', '').split(',') if x]
    for name, fn in BUILDINGS.items():
        if only and name not in only:
            continue
        clear()
        root = fn().finish()
        export(root, os.path.join(OUT, name + '.glb'))
        print('exportiert', name)
    if len(sys.argv) > 1:
        preview(sys.argv[1])
        print('Vorschau', sys.argv[1])
