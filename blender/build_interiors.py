"""
Innenräume der Dorfhäuser (eine .glb pro Haus: interior_<art>.glb).

Aufbau wie ein Puppenhaus: Rückwand und Seitenwände voll hoch, die vordere Wand
(zur Kamera, Blender −Y) nur kniehoch – so sieht man von oben hinein.
Markierungen (Empties), die das Spiel liest:
  spot_<id>   Platz einer Figur (Blickrichtung = −Y des Empties, also zur Kamera)
  spot_chest  Truhe, spot_cat Katze
  door_exit   Ausgang (vorne), fx_light Lampe/Kerze, fx_fire Kaminfeuer
  col_…       Kollision

Aufruf:  python blender/build_interiors.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, export, OUT

H = 3.0   # Wandhöhe
# Farben der Bodenplatten (floor=…): Stein, Sandstein (Wüste), kalter Fels (Frostzinnen)
STONES = {'rockCold': ('rockColdLight', 'rockColdDark', 'rockCold'), 'sandstone': ('sandstoneLight', 'sandstoneDark', 'adobe'),
          'adobe': ('adobeDark', 'sandstone', 'adobeDark')}
FLOORS = {'stone': ('stone', 'stone', 'stoneMid', 'stoneDark', 'stoneMid'),
          'sand': ('sandstone', 'sandstoneLight', 'sandstone', 'sandstoneDark', 'adobe'),
          'cold': ('rockCold', 'rockColdLight', 'rockCold', 'rockColdDark', 'stoneMid')}


# ---------------------------------------------------------------------------
#  Raum
# ---------------------------------------------------------------------------
def room(b, W, D, floor='planks', wall='plaster', beams=True, door_w=1.6):
    rnd = random.Random(int(W * 13 + D * 7))
    # Boden: Dielen in versetzten Längen mit Holzton-Wechsel, oder unregelmäßige Steinplatten mit Fugen
    if floor == 'planks':
        n = int(W / 0.42)
        for i in range(n):
            x = -W / 2 + (i + 0.5) * W / n
            y = -D / 2 + (rnd.uniform(0.6, 2.4) if i % 2 else 0.0)
            first = True
            while y < D / 2 - 0.05:
                L = min(rnd.uniform(1.6, 3.2) if not first or i % 2 == 0 else y + D / 2, D / 2 - y)
                if L > 0.15:
                    col = rnd.choice(('wood', 'wood', 'wood', 'timberC', 'woodWeathered', 'wood'))
                    b.box(col, W / n - 0.02, L - 0.02, 0.1, x, y + L / 2, -0.05 + rnd.uniform(-0.006, 0.006), bev=0.015)
                    if DETAIL and L > 1.0:     # Nagelköpfe an den Enden
                        for yy in (y + 0.08, y + L - 0.08):
                            b.box('ink', 0.025, 0.025, 0.01, x, yy, 0.002, bev=0)
                y += L
                first = False
        b.box('timberC', W, D, 0.06, 0, 0, -0.08, bev=0)        # Fugen
    else:
        y = -D / 2
        while y < D / 2 - 0.05:
            h = min(rnd.uniform(0.55, 0.9), D / 2 - y)
            x = -W / 2
            while x < W / 2 - 0.05:
                w = min(rnd.uniform(0.5, 1.0), W / 2 - x)
                col = rnd.choice(FLOORS.get(floor, FLOORS['stone']))
                b.box(col, w - 0.06, h - 0.06, 0.1, x + w / 2, y + h / 2, -0.05 + rnd.uniform(-0.01, 0.01), rz=rnd.uniform(-0.02, 0.02), bev=0.03)
                if DETAIL and rnd.random() < 0.12:
                    b.box('mossDark', 0.12, h - 0.1, 0.02, x + 0.03, y + h / 2, -0.0, bev=0)
                x += w
            y += h
        b.box('sandDark' if floor == 'sand' else 'soot', W, D, 0.06, 0, 0, -0.09, bev=0)            # Fugen
    # Sockel unter dem Raum (verdeckt Ränder)
    b.box('stoneDark', W + 0.8, D + 0.8, 0.3, 0, 0, -0.26, bev=0.04)
    t = 0.3
    # Rückwand + Seitenwände (voll hoch)
    b.box(wall, W + t * 2, t, H, 0, D / 2 + t / 2, H / 2, bev=0.04)
    for sx in (-1, 1):
        b.box(wall, t, D + t, H, sx * (W / 2 + t / 2), t / 2, H / 2, bev=0.04)
    wall_detail(b, W, D, wall, rnd)
    # Vordere Wand: kniehoch, mit Öffnung für die Tür
    seg = (W + t * 2 - door_w) / 2
    for sx in (-1, 1):
        b.box(wall, seg, t, 0.55, sx * (door_w / 2 + seg / 2), -D / 2 - t / 2, 0.275, bev=0.04)
        b.box('woodDark', seg + 0.04, t + 0.06, 0.1, sx * (door_w / 2 + seg / 2), -D / 2 - t / 2, 0.58, bev=0.03)
    b.box('stone', door_w, 0.5, 0.06, 0, -D / 2 - 0.1, 0.0, bev=0.02)        # Türschwelle
    b.box('roofRed', door_w * 0.7, 0.8, 0.025, 0, -D / 2 + 0.45, 0.012, bev=0)  # Fußabtreter
    b.box('gold', door_w * 0.7 - 0.12, 0.68, 0.028, 0, -D / 2 + 0.45, 0.013, bev=0)
    b.empty('door_exit', 0, -D / 2 + 0.6, 0, (0.3, 0.3, 0.3))
    if beams:
        for x in (-W / 2 + 0.05, W / 2 - 0.05):
            for y in (D / 2 - 0.05,):
                beam(b, 0.24, 0.24, H, x, y, H / 2, bev=0.03, seed=int(x * 10))
        beam(b, W, 0.2, 0.22, 0, D / 2 - 0.05, H - 0.1, bev=0.03, seed=3)
        for sx in (-1, 1):
            beam(b, 0.2, D, 0.22, sx * (W / 2 - 0.05), 0, H - 0.1, bev=0.03, seed=5 + sx)
            # Deckenbalken-Köpfe an den Seitenwänden (die Balken selbst würden den Blick verdecken)
            for k in range(3):
                y = -D / 2 + D * (k + 1) / 4
                b.box('woodDark', 0.35, 0.26, 0.26, sx * (W / 2 - 0.17), y, H - 0.13, bev=0.03)
                b.box('woodDark', 0.16, 0.2, 0.4, sx * (W / 2 - 0.08), y, H - 0.45, bev=0.02)     # Kopfband
    # Kollision: Wände
    collider(b, 'col_back', 0, D / 2 + 0.3, W + 1, 0.8)
    collider(b, 'col_left', -W / 2 - 0.3, 0, 0.8, D + 1)
    collider(b, 'col_right', W / 2 + 0.3, 0, 0.8, D + 1)
    collider(b, 'col_frontl', -(door_w / 2 + seg / 2) - 0.1, -D / 2 - 0.3, seg + 0.2, 0.8)
    collider(b, 'col_frontr', (door_w / 2 + seg / 2) + 0.1, -D / 2 - 0.3, seg + 0.2, 0.8)


def wall_detail(b, W, D, wall, rnd):
    """Wände: Holzvertäfelung unten, Fußleiste, Putzflecken, Fachwerk an den Seitenwänden"""
    wood_wall = wall in ('roofRed', 'wood', 'woodDark', 'woodAlpine', 'woodAlpineDark')
    stone_wall = wall in ('stone', 'stoneDark', 'rockCold', 'sandstone', 'adobe')
    # Rückwand innen bei y = D/2, Seitenwände bei x = ±W/2
    if not wood_wall and not stone_wall:
        # Vertäfelung (senkrechte Bretter) bis 0.95 m mit Abschlussleiste
        n = int(W / 0.3)
        for i in range(n):
            x = -W / 2 + (i + 0.5) * W / n
            b.box(rnd.choice(('wood', 'timberC', 'wood')), W / n - 0.02, 0.05, 0.92, x, D / 2 - 0.025, 0.46, bev=0.01)
        for sx in (-1, 1):
            n2 = int(D / 0.3)
            for i in range(n2):
                y = -D / 2 + (i + 0.5) * D / n2
                b.box(rnd.choice(('wood', 'timberC', 'wood')), 0.05, D / n2 - 0.02, 0.92, sx * (W / 2 - 0.025), y, 0.46, bev=0.01)
            b.box('woodDark', 0.09, D, 0.08, sx * (W / 2 - 0.045), 0, 0.95, bev=0.02)
        b.box('woodDark', W, 0.09, 0.08, 0, D / 2 - 0.045, 0.95, bev=0.02)
        # Fachwerk an den Seitenwänden: Ständer + Streben
        for sx in (-1, 1):
            for k in (0, 1):
                y0 = -D / 2 + D * (0.2 + 0.45 * k)
                beam(b, 0.07, 0.2, H - 1.0, sx * (W / 2 - 0.035), y0, 1.0 + (H - 1.0) / 2, bev=0.02, seed=k + sx * 4)
                ln = math.hypot(D * 0.3, H - 1.25)
                ang = math.atan2(H - 1.25, D * 0.3)
                beam(b, 0.06, 0.16, ln, sx * (W / 2 - 0.03), y0 + D * 0.15, 1.0 + (H - 1.25) / 2 + 0.05,
                     rx=(math.pi / 2 - ang) * (1 if k else -1), bev=0.02, seed=k + 9)
        # Putz mit Schatten-Flecken
        if DETAIL:
            for i in range(8):
                x = rnd.uniform(-W / 2 + 0.5, W / 2 - 0.5)
                b.box('plasterShade', rnd.uniform(0.3, 0.8), 0.02, rnd.uniform(0.15, 0.4), x, D / 2 - 0.01, rnd.uniform(1.2, 2.7), bev=0)
    else:
        # Steinwand: einzelne vorstehende Steine; Holzwand: Bretterfugen
        for i in range(int(W * 2.2) if DETAIL else 0):
            x = rnd.uniform(-W / 2 + 0.2, W / 2 - 0.2)
            z = rnd.uniform(0.2, H - 0.3)
            if stone_wall:
                b.box(rnd.choice(STONES.get(wall, ('stoneMid', 'stoneDark', 'stone'))), rnd.uniform(0.3, 0.55), 0.05, rnd.uniform(0.18, 0.3), x, D / 2 - 0.02, z, bev=0.02)
        if wood_wall:
            for i in range(int(W / 0.35)):
                b.box('woodDark', 0.03, 0.02, H, -W / 2 + i * 0.35, D / 2 - 0.01, H / 2, bev=0)
            for sx in (-1, 1):
                for i in range(int(D / 0.35)):
                    b.box('woodDark', 0.02, 0.03, H, sx * (W / 2 - 0.01), -D / 2 + i * 0.35, H / 2, bev=0)
    # Fußleiste
    if not wood_wall:
        b.box('woodDark', W, 0.06, 0.12, 0, D / 2 - 0.06, 0.06, bev=0.01)
        for sx in (-1, 1):
            b.box('woodDark', 0.06, D, 0.12, sx * (W / 2 - 0.06), 0, 0.06, bev=0.01)


# ---------------------------------------------------------------------------
#  Kleinkram (macht die Räume wohnlich)
# ---------------------------------------------------------------------------
def firewood(b, x, y, n=9):
    rnd = random.Random(int(x * 10 + y))
    for i in range(n):
        row, k = divmod(i, 4)
        b.cyl(rnd.choice(('woodDark', 'wood', 'timberC')), 0.07, 0.07, 0.55, 6, x - 0.24 + k * 0.16 + row * 0.08, y, 0.07 + row * 0.13, rx=math.pi / 2, bev=0)
        b.cyl('grain', 0.05, 0.05, 0.56, 6, x - 0.24 + k * 0.16 + row * 0.08, y, 0.07 + row * 0.13, rx=math.pi / 2, bev=0)
    collider(b, 'col_wood', x, y, 0.8, 0.7)


def basket(b, x, y, fruit='roofRed', s=1.0):
    b.cyl('leafWarm', 0.22 * s, 0.17 * s, 0.22 * s, 10, x, y, 0.11 * s, bev=0.02)
    b.cyl('timberC', 0.225 * s, 0.225 * s, 0.04 * s, 10, x, y, 0.22 * s)
    rnd = random.Random(int(x * 5 + y * 3))
    for i in range(5):
        a = i * 1.3
        b.ico(fruit, 0.07 * s, x + math.cos(a) * 0.09 * s, y + math.sin(a) * 0.09 * s, 0.25 * s + rnd.uniform(0, 0.03))
    collider(b, 'col_basket', x, y, 0.45 * s, 0.45 * s)


def sack(b, x, y, rz=0):
    b.ico('canvas', 0.28, x, y, 0.28, sx=0.9, sz=1.15, rz=rz, sub=2)
    b.cyl('canvas', 0.09, 0.12, 0.14, 8, x, y, 0.62)
    b.cyl('woodDark', 0.095, 0.095, 0.03, 8, x, y, 0.58)
    collider(b, 'col_sack', x, y, 0.55, 0.55)


def broom(b, x, y, lean=0.25):
    b.push(x, y, 0, rx=lean)
    b.cyl('wood', 0.025, 0.025, 1.3, 5, 0, 0, 0.85)
    b.cyl('hay', 0.06, 0.14, 0.35, 8, 0, 0, 0.18)
    b.pop()


def pots_on_hooks(b, x, D, z=2.0, n=3):
    """Pfannen und Kellen an einer Hakenleiste (Rückwand)"""
    y = D / 2 - 0.06
    b.box('woodDark', 0.5 * n + 0.2, 0.06, 0.1, x, y, z + 0.12, bev=0.01)
    for i in range(n):
        xx = x - 0.25 * (n - 1) + i * 0.5
        if i % 2 == 0:
            b.cyl('iron', 0.17, 0.15, 0.06, 12, xx, y - 0.06, z - 0.2, rx=math.pi / 2)
            b.box('iron', 0.04, 0.03, 0.26, xx, y - 0.04, z, bev=0)
        else:
            b.box('wood', 0.035, 0.03, 0.4, xx, y - 0.04, z - 0.1, bev=0)
            b.ico('wood', 0.07, xx, y - 0.06, z - 0.32, sy=0.5)


def picture(b, x, D, z=1.9, w=0.6, h=0.45, col='leaf'):
    y = D / 2 - 0.03
    b.box('timberC', w + 0.08, 0.04, h + 0.08, x, y, z, bev=0.01)
    b.box('skyHorizon', w, 0.045, h, x, y - 0.005, z, bev=0)
    b.box(col, w, 0.05, h * 0.45, x, y - 0.01, z - h * 0.27, bev=0)
    b.ico('cream', 0.05, x + w * 0.25, y - 0.03, z + h * 0.2)


def herbs_hanging(b, x0, x1, y, z=H - 0.35, n=5, seed=1):
    rnd = random.Random(seed)
    b.cyl('woodDark', 0.015, 0.015, x1 - x0, 4, (x0 + x1) / 2, y, z, ry=math.pi / 2)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        b.cyl(rnd.choice(('leaf', 'grassLight', 'leafWarm', 'hay', 'sage')), 0.03, 0.12, 0.35, 6, x, y, z - 0.22, rx=math.pi)


def curtains(b, D, x, z=1.8, w=1.0, h=1.0, col='roofRed'):
    y = D / 2 - 0.12
    b.cyl('woodDark', 0.02, 0.02, w + 0.6, 5, x, y, z + h / 2 + 0.15, ry=math.pi / 2)
    for sx in (-1, 1):
        for k in range(3):
            b.box(col, 0.11, 0.05, h + 0.25, x + sx * (w / 2 + 0.05 + k * 0.09), y - 0.02 * (k % 2), z + 0.02, bev=0.02)


def wall_pegs(b, x, D, things=('hat', 'cloak')):
    y = D / 2 - 0.06
    b.box('woodDark', 0.9, 0.05, 0.1, x, y, 1.7, bev=0.01)
    for i, t in enumerate(things):
        xx = x - 0.2 + i * 0.4
        b.cyl('woodDark', 0.02, 0.02, 0.12, 4, xx, y - 0.06, 1.7, rx=math.pi / 2)
        if t == 'hat':
            b.cyl('leafWarm', 0.2, 0.2, 0.03, 10, xx, y - 0.12, 1.62, rx=math.pi / 2 - 0.2)
            b.cyl('leafWarm', 0.11, 0.1, 0.14, 8, xx, y - 0.16, 1.66, rx=math.pi / 2 - 0.2)
        else:
            b.box('roofGreen', 0.32, 0.06, 0.85, xx, y - 0.08, 1.25, bev=0.04)
            b.box('roofGreen', 0.36, 0.08, 0.12, xx, y - 0.08, 1.64, bev=0.04)


def floor_pots(b, x, y):
    b.cyl('roofOrange', 0.16, 0.12, 0.32, 10, x, y, 0.16, bev=0.02)
    b.cyl('roofOrange', 0.12, 0.1, 0.22, 10, x + 0.28, y + 0.05, 0.11, bev=0.02)
    b.cyl('cream', 0.13, 0.13, 0.03, 10, x + 0.28, y + 0.05, 0.23)
    collider(b, 'col_pots', x + 0.14, y, 0.7, 0.5)


def window_light(b, D, x, z, w, h):
    """Markierung für Lichtstrahl durchs Fenster (Spiel: fx_shaft → Strahl + Lichtfleck + Staub)"""
    b.empty('fx_shaft', x, D / 2 - 0.1, z, (w / 2, 0.1, h / 2))


def back_window(b, D, x, z=1.8, w=1.0, h=1.0):
    y = D / 2 - 0.02
    b.box('woodDark', w + 0.2, 0.12, h + 0.2, x, y, z, bev=0.03)
    b.box('glowWindow', w, 0.1, h, x, y - 0.02, z, bev=0)
    b.box('woodDark', 0.07, 0.06, h, x, y - 0.08, z, bev=0)
    b.box('woodDark', w, 0.06, 0.07, x, y - 0.08, z, bev=0)
    b.box('wood', w + 0.3, 0.25, 0.08, x, y - 0.12, z - h / 2 - 0.08, bev=0.02)
    b.ico('pink', 0.1, x - 0.25, y - 0.15, z - h / 2 + 0.03)
    b.ico('leaf', 0.12, x + 0.2, y - 0.15, z - h / 2 + 0.03, sz=0.8)
    window_light(b, D, x, z, w, h)


def fireplace(b, x, D, w=1.8):
    y = D / 2 - 0.4
    b.box('stone', w, 0.8, 1.3, x, y, 0.65, bev=0.06)
    b.box('ink', w - 0.6, 0.3, 0.8, x, y - 0.26, 0.5, bev=0)
    b.box('stoneDark', w + 0.3, 1.0, 0.18, x, y - 0.05, 1.35, bev=0.04)
    b.box('stone', w - 0.4, 0.6, H - 1.4, x, y + 0.1, 1.4 + (H - 1.4) / 2, bev=0.04)
    b.box('stoneDark', w + 0.2, 0.5, 0.12, x, y - 0.5, 0.06, bev=0.03)
    for i in range(3):
        b.cyl('woodDark', 0.08, 0.08, 0.7, 6, x - 0.15 + i * 0.15, y - 0.25, 0.25, ry=math.pi / 2, rz=0.4 * (i - 1))
    b.ico('glowEmber', 0.22, x, y - 0.25, 0.42, sx=1.5, sz=1.2)
    b.ico('glowGold', 0.15, x + 0.12, y - 0.3, 0.62, sz=1.5)
    b.box('soot', w - 0.7, 0.05, 0.6, x, y - 0.38, 1.05, bev=0)          # Ruß über der Öffnung
    b.box('iron', 0.04, 0.04, 0.7, x + w / 2 + 0.15, y - 0.45, 0.35, rx=0.15, bev=0)   # Schürhaken
    b.empty('fx_fire', x, y - 0.3, 0.55, (0.3, 0.3, 0.3))
    b.empty('fx_light', x, y - 0.9, 1.0, (0.3, 0.3, 0.3))
    collider(b, 'col_fire', x, y, w + 0.2, 1.0)
    side = -1 if x > 0 else 1                     # Feuerholz auf der Seite zur Raummitte
    firewood(b, x + side * (w / 2 + 0.45), y - 0.1)


def table(b, x, y, w=1.4, d=0.9, stools=True, things=True):
    b.box('wood', w, d, 0.1, x, y, 0.78, bev=0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('woodDark', 0.1, 0.1, 0.74, x + sx * (w / 2 - 0.12), y + sy * (d / 2 - 0.12), 0.37, bev=0)
    if stools:
        for sx in (-1, 1):
            b.cyl('wood', 0.2, 0.2, 0.08, 8, x + sx * (w / 2 + 0.35), y, 0.48)
            b.cyl('woodDark', 0.04, 0.04, 0.45, 5, x + sx * (w / 2 + 0.35), y, 0.22)
    if things:
        b.cyl('cream', 0.07, 0.06, 0.16, 8, x - 0.3, y, 0.91)
        b.cyl('gold', 0.06, 0.06, 0.03, 8, x - 0.3, y, 0.98)
        b.cyl('cream', 0.15, 0.15, 0.03, 10, x + 0.25, y + 0.1, 0.85)
        b.ico('roofRed', 0.07, x + 0.25, y + 0.1, 0.9)
        b.ico('gold', 0.06, x + 0.32, y + 0.05, 0.9)
    collider(b, 'col_table', x, y, w + (1.0 if stools else 0.1), d + 0.1)


def candle(b, x, y, z):
    b.cyl('cream', 0.04, 0.04, 0.16, 6, x, y, z + 0.08)
    b.ico('glow', 0.04, x, y, z + 0.2, sz=1.5)


def shelf(b, x, D, w=2.0, rows=3, items='books', z0=0.9, side=None, W=None):
    """Wandregal an der Rückwand (oder Seitenwand, wenn side='left'/'right')"""
    rnd = random.Random(int(x * 7 + z0 * 3 + (1 if items == 'books' else 2)))
    if side:
        b.push((W / 2 - 0.25) * (1 if side == 'right' else -1), x, 0, rz=math.pi / 2 * (1 if side == 'right' else -1))
        y = 0
    else:
        b.push(0, 0, 0)
        y = D / 2 - 0.25
        y0x = x
    xx = x if not side else 0
    for r in range(rows):
        z = z0 + r * 0.55
        b.box('wood', w, 0.35, 0.06, xx, y, z, bev=0.02)
        cx = xx - w / 2 + 0.12
        while cx < xx + w / 2 - 0.15:
            if items == 'books':
                bw = rnd.uniform(0.07, 0.14)
                bh = rnd.uniform(0.28, 0.42)
                b.box(rnd.choice(['roofRed', 'roofBlue', 'roofGreen', 'roofPurple', 'gold', 'leafWarm', 'cream']), bw, 0.26, bh, cx + bw / 2, y, z + 0.03 + bh / 2, ry=rnd.uniform(-0.05, 0.05), bev=0.01)
                cx += bw + 0.01
            elif items == 'potions':
                col = rnd.choice(['glowPink', 'glowGrassLight', 'glowWater', 'glowGold', 'glowRoofPurple'])
                b.cyl(col, 0.07, 0.07, 0.16, 8, cx + 0.08, y, z + 0.12)
                b.cyl('cream', 0.03, 0.03, 0.08, 6, cx + 0.08, y, z + 0.24)
                cx += 0.22
            elif items == 'mugs':
                b.cyl('cream' if rnd.random() < 0.6 else 'wood', 0.07, 0.06, 0.16, 8, cx + 0.08, y, z + 0.11)
                cx += 0.2
            elif items == 'jars':
                b.cyl(rnd.choice(['water', 'roofOrange', 'gold', 'grassLight']), 0.09, 0.09, 0.2, 8, cx + 0.1, y, z + 0.13)
                b.cyl('cream', 0.095, 0.095, 0.04, 8, cx + 0.1, y, z + 0.25)
                cx += 0.25
    for sx in (-1, 1):
        b.box('woodDark', 0.06, 0.32, 0.12, xx + sx * (w / 2 - 0.15), y + 0.05, z0 - 0.08, bev=0)
    b.pop()


def bookcase(b, x, D, w=1.6):
    y = D / 2 - 0.3
    b.box('woodDark', w, 0.5, 2.3, x, y, 1.15, bev=0.04)
    b.box('ink', w - 0.16, 0.05, 2.1, x, y - 0.22, 1.15, bev=0)
    b.push(0, -0.03, 0)
    shelf(b, x, D, w=w - 0.2, rows=4, items='books', z0=0.15)
    b.pop()
    collider(b, 'col_case', x, y, w, 0.6)


def bed(b, x, y, blanket='roofBlue', rz=0):
    b.push(x, y, 0, rz=rz)
    b.box('wood', 1.2, 2.1, 0.35, 0, 0, 0.3, bev=0.04)
    b.box('woodDark', 1.3, 0.12, 0.9, 0, 1.05, 0.45, bev=0.04)
    b.box('woodDark', 1.3, 0.12, 0.6, 0, -1.05, 0.3, bev=0.04)
    b.box('cream', 1.1, 2.0, 0.18, 0, 0, 0.55, bev=0.06)
    b.box(blanket, 1.18, 1.35, 0.12, 0, -0.35, 0.64, bev=0.05)
    b.box('cream', 0.8, 0.4, 0.18, 0, 0.7, 0.68, bev=0.08)
    b.pop()
    collider(b, 'col_bed', x, y, 1.4 if abs(math.sin(rz)) < 0.5 else 2.2, 2.2 if abs(math.sin(rz)) < 0.5 else 1.4)


def rug(b, x, y, w, d, col='roofRed', border='gold'):
    b.box(border, w, d, 0.03, x, y, 0.015, bev=0)
    b.box(col, w - 0.2, d - 0.2, 0.035, x, y, 0.02, bev=0)
    b.box(border, w * 0.5, d * 0.5, 0.04, x, y, 0.025, bev=0)
    b.box(col, w * 0.4, d * 0.4, 0.045, x, y, 0.03, bev=0)


def counter(b, x, y, w, d=0.8, top='wood', front='woodDark'):
    b.box(front, w, d, 1.0, x, y, 0.5, bev=0.04)
    b.box(top, w + 0.1, d + 0.1, 0.1, x, y, 1.05, bev=0.03)
    for i in range(int(w / 0.5)):
        b.box('wood', 0.05, 0.02, 0.85, x - w / 2 + 0.25 + i * 0.5, y - d / 2 - 0.01, 0.5, bev=0)
    collider(b, 'col_counter', x, y, w + 0.1, d + 0.2)


def wall_map(b, x, D, w=1.6, h=1.1, z=1.9):
    y = D / 2 - 0.02
    b.box('woodDark', w + 0.12, 0.05, h + 0.12, x, y, z, bev=0.01)
    b.box('cream', w, 0.06, h, x, y - 0.01, z, bev=0)
    rnd = random.Random(4)
    for i in range(6):   # Wege, Wald, See auf der Karte
        b.box('dirt', rnd.uniform(0.2, 0.5), 0.02, 0.04, x + rnd.uniform(-0.6, 0.5), y - 0.05, z + rnd.uniform(-0.4, 0.4), ry=rnd.uniform(-1, 1), bev=0)
    for i in range(5):
        b.cyl('leaf', 0.06, 0.06, 0.02, 3, x + rnd.uniform(-0.6, 0.2), y - 0.05, z + rnd.uniform(-0.1, 0.4), rx=math.pi / 2)
    b.cyl('water', 0.15, 0.15, 0.02, 8, x + 0.45, y - 0.05, z - 0.25, rx=math.pi / 2)
    b.box('roofRed', 0.14, 0.02, 0.03, x - 0.35, y - 0.06, z + 0.3, ry=0.78, bev=0)
    b.box('roofRed', 0.14, 0.02, 0.03, x - 0.35, y - 0.06, z + 0.3, ry=-0.78, bev=0)


def weapon_rack(b, x, D):
    y = D / 2 - 0.2
    b.box('woodDark', 1.6, 0.1, 0.12, x, y, 1.6, bev=0.02)
    b.box('woodDark', 1.6, 0.1, 0.12, x, y, 0.5, bev=0.02)
    for i, (blade, hilt) in enumerate((('stone', 'gold'), ('stone', 'roofRed'), ('stone', 'roofBlue'), ('wood', 'woodDark'))):
        xx = x - 0.55 + i * 0.37
        if i < 3:
            b.box(blade, 0.1, 0.04, 1.0, xx, y - 0.1, 1.25, bev=0.01)
            b.box(hilt, 0.3, 0.06, 0.06, xx, y - 0.1, 0.72, bev=0.01)
            b.box('woodDark', 0.05, 0.05, 0.25, xx, y - 0.1, 0.57, bev=0)
        else:
            b.cyl('woodDark', 0.04, 0.04, 1.4, 5, xx, y - 0.1, 0.95)       # Stab
            b.ico('glowWater', 0.1, xx, y - 0.1, 1.7)


def shield_on_wall(b, x, D, z, col):
    y = D / 2 - 0.05
    b.cyl(col, 0.35, 0.35, 0.08, 10, x, y, z, rx=math.pi / 2, bev=0.02)
    b.cyl('gold', 0.1, 0.1, 0.1, 8, x, y - 0.04, z, rx=math.pi / 2)


def armor_stand(b, x, y):
    b.cyl('woodDark', 0.3, 0.35, 0.1, 8, x, y, 0.05)
    b.cyl('woodDark', 0.04, 0.04, 1.3, 5, x, y, 0.7)
    b.cyl('roofBlue', 0.3, 0.25, 0.6, 8, x, y, 1.15, bev=0.03)
    b.ico('stone', 0.2, x, y, 1.6, sz=1.1)
    for sx in (-1, 1):
        b.ico('stone', 0.15, x + sx * 0.32, y, 1.38, sz=0.8)
    collider(b, 'col_stand', x, y, 0.7, 0.7)


def spot(b, name, x, y, face=0.0):
    """Platz für eine Figur. face = Drehung in Rad (0 = zur Kamera)."""
    b.push(x, y, 0, rz=face)
    b.empty(name, 0, 0, 0, (0.3, 0.3, 0.3))
    b.pop()


def hanging_lamp(b, x, y):
    b.cyl('woodDark', 0.01, 0.01, 0.6, 3, x, y, H - 0.3)
    b.cyl('woodDark', 0.2, 0.05, 0.12, 6, x, y, H - 0.62)
    b.ico('glow', 0.12, x, y, H - 0.75)
    b.empty('fx_light', x, y, H - 0.8, (0.2, 0.2, 0.2))


# ---------------------------------------------------------------------------
#  Die Innenräume
# ---------------------------------------------------------------------------
def i_smithy():
    b = Builder('interior_smithy')
    W, D = 9, 7
    room(b, W, D, floor='stone', wall='stone')
    back_window(b, D, -2.8)
    weapon_rack(b, 0.2, D)
    shield_on_wall(b, 2.2, D, 2.1, 'roofRed')
    shield_on_wall(b, 3.2, D, 2.1, 'roofBlue')
    counter(b, -0.6, 0.6, 3.2)
    b.box('stoneDark', 0.45, 0.3, 0.2, -1.5, 0.6, 1.2, bev=0.03)      # Hammer auf dem Tresen
    b.box('wood', 0.06, 0.06, 0.45, -1.2, 0.6, 1.14, ry=math.pi / 2, bev=0)
    b.cyl('gold', 0.15, 0.15, 0.05, 10, 0.4, 0.6, 1.13)
    b.cyl('gold', 0.15, 0.15, 0.05, 10, 0.42, 0.62, 1.18)
    spot(b, 'spot_smith', -0.6, 1.6)
    armor_stand(b, 3.3, -0.5)
    armor_stand(b, -3.6, -1.2)
    fireplace(b, 3.0, D, w=1.6)
    barrel(b, -3.8, 2.6)
    crate(b, -3.0, 2.8, rz=0.3)
    collider(b, 'col_barrel', -3.4, 2.7, 1.6, 0.9)
    rug(b, 0, -1.7, 2.4, 1.4, 'roofRed', 'gold')
    hanging_lamp(b, -0.6, 0.0)
    # Amboss mit Klotz, Löschfass, Zangen an der Wand, Kohlesäcke
    b.cyl('woodDark', 0.32, 0.36, 0.5, 10, 1.3, 1.5, 0.25, bev=0.03)
    b.box('iron', 0.7, 0.3, 0.22, 1.3, 1.5, 0.62, bev=0.03)
    b.box('iron', 0.4, 0.22, 0.12, 1.3, 1.5, 0.45, bev=0.02)
    b.cyl('iron', 0.12, 0.02, 0.35, 8, 1.78, 1.5, 0.66, ry=math.pi / 2)
    collider(b, 'col_anvil', 1.3, 1.5, 0.9, 0.7)
    b.cyl('woodDark', 0.38, 0.34, 0.6, 12, 2.3, 0.3, 0.3, bev=0.03)
    b.cyl('water', 0.34, 0.34, 0.03, 12, 2.3, 0.3, 0.56)
    b.cyl('iron', 0.385, 0.385, 0.05, 12, 2.3, 0.3, 0.45)
    collider(b, 'col_tub', 2.3, 0.3, 0.85, 0.85)
    pots_on_hooks(b, -1.6, D, z=2.2, n=2)
    sack(b, -2.2, 2.95, rz=0.4)
    b.box('charcoal', 0.4, 0.3, 0.12, -2.2, 2.5, 0.06, bev=0.04)
    return b


def i_witch():
    b = Builder('interior_witch')
    W, D = 8, 7
    room(b, W, D, floor='planks', wall='plasterPink')
    back_window(b, D, 2.2, w=0.8)
    shelf(b, -1.6, D, w=2.6, rows=3, items='potions')
    shelf(b, 1.0, D, w=1.0, rows=2, items='jars', side='left', W=W)
    counter(b, -1.4, 0.9, 2.4, top='wood', front='roofPurple')
    for i in range(4):
        b.cyl(['glowPink', 'glowGrassLight', 'glowWater', 'glowGold'][i], 0.08, 0.08, 0.2, 8, -2.2 + i * 0.4, 0.8, 1.2)
    spot(b, 'spot_witch', -1.4, 2.0)
    # Kessel in der Mitte rechts
    cx, cy = 1.9, 0.6
    b.cyl('ink', 0.45, 0.55, 0.55, 10, cx, cy, 0.3, bev=0.03)
    b.cyl('ink', 0.6, 0.6, 0.08, 10, cx, cy, 0.58)
    b.cyl('glowGrassLight', 0.5, 0.5, 0.05, 10, cx, cy, 0.6)
    b.empty('fx_steam', cx, cy, 0.65, (0.3, 0.3, 0.3))
    collider(b, 'col_cauldron', cx, cy, 1.3, 1.3)
    # Kissen für die Katze
    b.cyl('roofPurple', 0.45, 0.5, 0.18, 10, 2.6, 2.4, 0.09, bev=0.06)
    b.cyl('gold', 0.3, 0.3, 0.05, 10, 2.6, 2.4, 0.19)
    spot(b, 'spot_cat', 2.6, 2.4, face=0.6)
    collider(b, 'col_cushion', 2.6, 2.4, 1.0, 1.0)
    # Kräuter an der Decke, Pilze, Kürbis
    rnd = random.Random(2)
    for i in range(7):
        x = -3 + i * 0.9
        b.cyl('woodDark', 0.01, 0.01, 0.5, 3, x, 2.9, H - 0.4)
        b.cyl(rnd.choice(['leaf', 'grassLight', 'leafWarm', 'pink']), 0.05, 0.18, 0.45, 6, x, 2.9, H - 0.85)
    b.ico('roofOrange', 0.35, -3.2, -2.3, 0.26, sz=0.75, sub=2)
    b.ico('roofOrange', 0.25, -2.6, -2.6, 0.19, sz=0.75, sub=2)
    collider(b, 'col_pumpkin', -3.0, -2.4, 1.2, 0.9)
    rug(b, 0.3, -1.6, 2.2, 1.4, 'roofPurple', 'pink')
    hanging_lamp(b, -0.5, 0.2)
    candle(b, -0.6, 0.9, 1.1)
    b.empty('fx_light', 1.9, 0.6, 1.1, (0.2, 0.2, 0.2))
    curtains(b, D, 2.2, w=0.8, col='roofPurple')
    broom(b, -3.6, 3.15, lean=-0.25)
    basket(b, -3.5, -1.2, fruit='roofRed')
    floor_pots(b, 3.0, -2.6)
    for i in range(3):
        b.box(['roofGreen', 'roofPurple', 'leafWarm'][i], 0.4, 0.28, 0.08, -0.5, 0.9, 1.15 + i * 0.08, rz=0.3 * i, bev=0.01)
    return b


def i_tavern():
    b = Builder('interior_tavern')
    W, D = 12, 9
    room(b, W, D, floor='planks', wall='plaster')
    back_window(b, D, -1.0, w=1.2)
    back_window(b, D, 1.5, w=1.2)
    fireplace(b, 4.4, D, w=2.0)
    # Theke links mit Fässern
    counter(b, -3.8, 1.8, 3.4)
    shelf(b, -3.8, D, w=3.0, rows=2, items='mugs', z0=1.2)
    for i in range(3):
        barrel(b, -5.3 + i * 0.75, 3.7, s=0.9, lying=True)
    collider(b, 'col_rack', -4.5, 3.7, 3.0, 0.9)
    spot(b, 'spot_host', -3.8, 2.8)
    # Tische mit Gästen
    table(b, 0.0, 0.2)
    table(b, 3.4, -1.6)
    table(b, -2.4, -2.4, w=1.2)
    spot(b, 'spot_guest1', -0.95, 0.2, face=-1.3)
    spot(b, 'spot_guest2', 2.45, -1.6, face=-1.3)
    spot(b, 'spot_guest3', 4.35, -1.6, face=1.3)
    rug(b, 3.6, 1.8, 2.6, 1.6, 'roofOrange', 'roofRed')
    hanging_lamp(b, 0.0, 0.2)
    hanging_lamp(b, 3.4, -1.6)
    hanging_lamp(b, -3.8, 1.8)
    candle(b, 0.4, 0.4, 0.83)
    # Pilz-Deko über der Theke
    b.cyl('cream', 0.12, 0.15, 0.35, 8, -3.8, D / 2 - 0.15, 2.4, rx=math.pi / 2)
    b.ico('roofRed', 0.4, -3.8, D / 2 - 0.15, 2.6, sz=0.6, sub=2)
    curtains(b, D, -1.0, w=1.2, col='roofRed')
    curtains(b, D, 1.5, w=1.2, col='roofRed')
    sack(b, -5.3, -3.6, rz=0.2)
    sack(b, -4.7, -3.9, rz=-0.5)
    floor_pots(b, -5.5, -0.5)
    basket(b, 5.4, -3.6, fruit='gold')
    broom(b, 5.7, 3.95, lean=-0.2)
    herbs_hanging(b, 3.0, 5.6, D / 2 - 1.2, n=6, seed=5)
    return b


def i_elder():
    b = Builder('interior_elder')
    W, D = 10, 8
    room(b, W, D, floor='planks', wall='plaster')
    back_window(b, D, 4.3, w=0.8)
    curtains(b, D, 4.3, w=0.8, col='roofGreen')
    bookcase(b, -3.6, D)
    bookcase(b, -1.9, D)
    wall_map(b, 0.6, D, w=2.0, h=1.3)
    fireplace(b, 3.0, D, w=1.6)
    # Schreibtisch mit Buch und Kerze, Sessel
    b.box('wood', 1.8, 0.9, 0.1, 0.4, 1.4, 0.8, bev=0.03)
    for sx in (-1, 1):
        b.box('woodDark', 0.5, 0.8, 0.75, 0.4 + sx * 0.6, 1.4, 0.375, bev=0.03)
    b.box('roofGreen', 0.5, 0.35, 0.08, 0.1, 1.3, 0.9, rz=0.2, bev=0.02)
    b.box('cream', 0.46, 0.31, 0.1, 0.1, 1.3, 0.91, rz=0.2, bev=0.01)
    candle(b, 0.9, 1.5, 0.85)
    b.empty('fx_light', 0.9, 1.5, 1.1, (0.2, 0.2, 0.2))
    collider(b, 'col_desk', 0.4, 1.4, 1.9, 1.0)
    spot(b, 'spot_elder', 0.4, 2.3)
    # Sessel am Kamin
    b.box('roofGreen', 0.9, 0.9, 0.45, 3.4, 1.1, 0.35, rz=-0.5, bev=0.1)
    b.box('roofGreen', 0.9, 0.25, 0.9, 3.55, 1.45, 0.7, rz=-0.5, bev=0.1)
    collider(b, 'col_chair', 3.45, 1.2, 1.1, 1.1)
    rug(b, 0.5, -1.0, 3.4, 2.0, 'roofGreen', 'gold')
    # Pflanzen + Uhr
    b.cyl('roofOrange', 0.25, 0.2, 0.4, 8, -4.3, -2.8, 0.2)
    b.ico('leaf', 0.45, -4.3, -2.8, 0.75, sz=1.1)
    collider(b, 'col_plant', -4.3, -2.8, 0.7, 0.7)
    b.box('woodDark', 0.5, 0.4, 2.0, 4.4, -2.2, 1.0, bev=0.04)
    b.cyl('cream', 0.18, 0.18, 0.05, 12, 4.4, -2.42, 1.6, rx=math.pi / 2)
    b.cyl('gold', 0.06, 0.06, 0.5, 6, 4.4, -2.42, 0.8)
    collider(b, 'col_clock', 4.4, -2.2, 0.6, 0.5)
    hanging_lamp(b, 0.5, -0.6)
    basket(b, -4.2, -1.6, fruit='gold')
    for i in range(4):        # Bücherstapel neben dem Sessel
        b.box(['roofRed', 'roofBlue', 'cream', 'roofGreen'][i], 0.42, 0.3, 0.09, 2.3, 0.2, 0.05 + i * 0.09, rz=0.25 * i, bev=0.01)
    collider(b, 'col_books', 2.3, 0.2, 0.5, 0.5)
    return b


def i_barn():
    b = Builder('interior_barn')
    W, D = 10, 8
    room(b, W, D, floor='planks', wall='roofRed', beams=True)
    # Heu
    for (x, y, s) in ((-3.6, 2.6, 1.0), (-2.5, 2.9, 0.8), (-3.8, 1.3, 0.7)):
        b.ico('gold', 1.0 * s, x, y, 0.5 * s, sx=1.2, sz=0.7, sub=2)
    collider(b, 'col_hay', -3.2, 2.3, 2.8, 2.4)
    for i in range(2):
        b.box('gold', 1.0, 0.8, 0.62, 3.6 - i * 1.1, 3.1, 0.31, bev=0.1)
    b.box('gold', 1.0, 0.8, 0.62, 3.05, 3.1, 0.93, bev=0.1)
    collider(b, 'col_bales', 3.0, 3.1, 2.3, 1.0)
    crate(b, 4.0, 0.8, rz=0.2)
    crate(b, 4.1, 1.5, s=0.5, rz=-0.3)
    barrel(b, 4.0, -0.4)
    collider(b, 'col_crates', 4.0, 0.6, 1.0, 2.6)
    # Wagenrad an der Wand, Werkzeug
    b.cyl('woodDark', 0.6, 0.6, 0.1, 12, -0.8, D / 2 - 0.08, 1.4, rx=math.pi / 2)
    b.cyl('wood', 0.5, 0.5, 0.11, 12, -0.8, D / 2 - 0.08, 1.4, rx=math.pi / 2)
    for k in range(4):
        b.box('woodDark', 1.0, 0.04, 0.06, -0.8, D / 2 - 0.15, 1.4, ry=k * math.pi / 4, bev=0)
    for i in range(3):
        b.box('woodDark', 0.05, 0.05, 1.5, 1.0 + i * 0.35, D / 2 - 0.15, 0.9, rx=0.1, bev=0)
    spot(b, 'spot_chest', 0.8, 1.6)
    back_window(b, D, 2.6, w=0.9)
    sack(b, -1.8, 3.25, rz=0.3)
    sack(b, -1.25, 3.4, rz=-0.4)
    basket(b, 2.0, -2.6, fruit='roofRed')
    broom(b, 4.6, -2.9, lean=0.2)
    b.cyl('wood', 0.025, 0.025, 1.6, 5, -4.6, -0.8, 0.8, rx=0.18)       # Heugabel
    b.box('iron', 0.3, 0.03, 0.25, -4.6, -0.95, 1.65, rx=0.18, bev=0)
    hanging_lamp(b, 0.5, 0.5)
    b.empty('fx_light', -0.5, -1.5, 2.0, (0.2, 0.2, 0.2))
    return b


def i_home(name, blanket, rugcol, hidden=False):
    b = Builder(name)
    W, D = 8, 7
    room(b, W, D, floor='planks', wall='plaster')
    back_window(b, D, -0.6)
    fireplace(b, 2.2, D, w=1.5)
    bed(b, -2.8, 1.8, blanket)
    table(b, 0.6, -0.6, w=1.2)
    shelf(b, -2.6, D, w=1.4, rows=2, items='jars', z0=1.5)
    curtains(b, D, -0.6, w=1.0, col=blanket)
    picture(b, 0.75, D, z=2.0, w=0.5, h=0.4)
    broom(b, -3.6, -2.8, lean=0.2)
    basket(b, -2.1, -2.6, fruit='roofRed')
    herbs_hanging(b, -1.0, 0.0, D / 2 - 0.25, z=2.55, n=3, seed=int(len(name)))
    rug(b, -0.6, -1.6, 2.0, 1.2, rugcol, 'gold')
    hanging_lamp(b, 0.6, -0.6)
    b.cyl('roofOrange', 0.22, 0.18, 0.35, 8, 3.4, -2.6, 0.17)
    b.ico('leaf', 0.38, 3.4, -2.6, 0.62, sz=1.1)
    collider(b, 'col_plant', 3.4, -2.6, 0.6, 0.6)
    if hidden:
        # Versteckte Ecke: hinter Kisten und einem Vorhang
        crate(b, 3.2, 1.2, rz=0.2)
        crate(b, 3.3, 0.5, s=0.5, rz=-0.2)
        collider(b, 'col_hidecrates', 3.2, 0.9, 1.0, 1.6)
        b.box('roofGreen', 0.06, 1.4, 2.2, 2.6, 2.6, 1.3, bev=0.02)        # Vorhang
        spot(b, 'spot_chest', 3.4, 2.9, face=math.pi)
    else:
        barrel(b, 3.4, 1.2)
        collider(b, 'col_barrel', 3.4, 1.2, 0.8, 0.8)
    return b


INTERIORS = {
    'interior_smithy': i_smithy,
    'interior_witch': i_witch,
    'interior_tavern': i_tavern,
    'interior_elder': i_elder,
    'interior_barn': i_barn,
    'interior_home_a': lambda: i_home('interior_home_a', 'roofBlue', 'roofBlue'),
    'interior_home_b': lambda: i_home('interior_home_b', 'pink', 'roofGreen', hidden=True),
}


def preview(path, names):
    clear()
    x = 0
    for n in names:
        r = INTERIORS[n]().finish()
        r.location = (x, 0, 0)
        x += 14
    scene = bpy.context.scene
    sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 3.0
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(40), 0, math.radians(-30))
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = x
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    co.location = (x / 2 - 7, -30, 34)
    co.rotation_euler = (Vector((x / 2 - 7, 0, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 2400, 700
    scene.view_settings.view_transform = 'Standard'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for name, fn in INTERIORS.items():
        clear()
        root = fn().finish()
        export(root, os.path.join(OUT, name + '.glb'))
        print('exportiert', name)
    if len(sys.argv) > 1:
        preview(sys.argv[1], list(INTERIORS))
        print('Vorschau', sys.argv[1])
