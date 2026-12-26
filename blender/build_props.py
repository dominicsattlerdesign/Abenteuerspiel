"""
Requisiten und Pflanzen für das Dorf (eine Datei „props.glb“, jedes Teil ein eigenes Objekt).
Das Spiel kopiert einzelne Teile per Name (Models.part('props', 'stall_a')).

Aufruf:  python blender/build_props.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from kit import *
from build_village import clear, export, OUT


def stall(name, cloth, cloth2, goods):
    """Marktstand: Tresen, 4 Pfosten, gestreiftes Stoffdach, Waren"""
    b = Builder(name)
    W, D = 2.6, 1.4
    b.box('wood', W, D, 0.9, 0, 0, 0.45, bev=0.05)
    b.box('woodDark', W + 0.1, D + 0.1, 0.1, 0, 0, 0.92, bev=0.03)
    for i in range(5):
        b.box('woodDark', 0.04, 0.03, 0.8, -W / 2 + 0.3 + i * 0.5, -D / 2 - 0.01, 0.45, bev=0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('woodDark', 0.12, 0.12, 2.4 if sy > 0 else 2.0, sx * (W / 2 - 0.05), sy * (D / 2 - 0.05), 1.2 if sy > 0 else 1.0, bev=0.02)
    # Stoffdach in Streifen, vorne mit Zacken
    n = 7
    for i in range(n):
        x = -W / 2 - 0.1 + (i + 0.5) * (W + 0.2) / n
        col = cloth if i % 2 == 0 else cloth2
        b.box(col, (W + 0.2) / n + 0.01, D + 0.6, 0.05, x, -0.1, 2.25, rx=-0.35, bev=0)
        b.cyl(col, 0.16, 0.16, 0.05, 3, x, -D / 2 - 0.45, 2.0, rx=math.pi / 2 - 0.35, rz=math.pi)
    goods(b, W, D)
    collider(b, 'col_main', 0, 0, W + 0.2, D + 0.2)
    return b


def fruit_goods(b, W, D):
    """Obst- und Gemüsestand: schräge Auslage-Kisten voller Äpfel, Birnen, Pflaumen, Kohl und Möhren,
    Kürbisse und Kartoffelkörbe davor, Zwiebelzöpfe unter dem Dach, Waage und Kreidetafel"""
    rnd = random.Random(3)
    for k, (col, x, r) in enumerate((('roofRed', -0.92, 0.075), ('cactusLight', -0.32, 0.07), ('roofPurple', 0.28, 0.055), ('grassLight', 0.9, 0.12))):
        b.push(x, -0.12, 1.02, rx=0.28)
        b.box('wood', 0.56, 0.62, 0.16, 0, 0, 0.05, bev=0.02)
        b.box('woodDark', 0.58, 0.04, 0.2, 0, -0.31, 0.07, bev=0.01)
        n = 3 if r > 0.1 else 5
        for i in range(n):
            for j in range(4 if r < 0.1 else 3):
                b.ico(col, r * rnd.uniform(0.9, 1.1), -0.21 + i * (0.42 / (n - 1)), -0.22 + j * (0.44 / (3 if r < 0.1 else 2)), 0.15 + rnd.uniform(0, 0.03), sub=1)
        b.pop()
    # Möhrenbund auf dem Tresen
    for i in range(6):
        b.cyl('roofOrange', 0.03, 0.005, 0.22, 5, 1.2 - i * 0.03, -0.5 + i * 0.02, 0.98, rx=1.5, rz=0.3 + i * 0.1)
    b.box('grass', 0.08, 0.14, 0.05, 1.21, -0.38, 0.98, bev=0)
    # Waage + Gewichte
    b.cyl('gold', 0.12, 0.1, 0.03, 10, 0.0, 0.42, 0.98)
    b.box('woodDark', 0.03, 0.03, 0.3, 0.0, 0.5, 1.12, bev=0)
    b.box('gold', 0.4, 0.02, 0.02, 0.0, 0.5, 1.27, bev=0)
    for sx in (-1, 1):
        b.cyl('gold', 0.07, 0.04, 0.03, 8, sx * 0.18, 0.5, 1.16)
    # Zwiebel- und Knoblauchzöpfe unter dem Dach
    for k, x in enumerate((-1.05, -0.35, 0.45, 1.1)):
        for i in range(5):
            b.ico('cream' if k % 2 else 'leafWarm', 0.05, x + rnd.uniform(-0.02, 0.02), -D / 2 + 0.05, 1.95 - i * 0.09, sub=1)
        b.box('dryGrass', 0.02, 0.02, 0.5, x, -D / 2 + 0.05, 1.85, bev=0)
    # Kürbisse und Körbe vor dem Stand
    for (x, y, r) in ((-1.0, -1.05, 0.22), (-0.62, -1.15, 0.17), (1.05, -1.0, 0.2)):
        b.ico('roofOrange', r, x, y, r * 0.75, sz=0.72, sub=2)
        b.cyl('woodDark', 0.025, 0.02, 0.07, 5, x, y, r * 1.45)
    for (x, y, col) in ((0.2, -1.05, 'dirt'), (0.62, -1.1, 'roofRed')):
        b.cyl('wood', 0.24, 0.19, 0.26, 10, x, y, 0.13, bev=0.02)
        b.cyl('woodDark', 0.25, 0.25, 0.04, 10, x, y, 0.25)
        for i in range(7):
            a = i * 0.9
            b.ico(col, 0.07, x + math.cos(a) * 0.12 * (i % 2 + 0.3), y + math.sin(a) * 0.12 * (i % 2 + 0.3), 0.29, sub=1)
    # Kreidetafel
    b.box('woodDark', 0.42, 0.04, 0.55, -W / 2 - 0.2, -0.95, 0.3, rx=-0.25, bev=0.01)
    b.box('ink', 0.34, 0.02, 0.42, -W / 2 - 0.2, -0.98, 0.32, rx=-0.25, bev=0)
    for i in range(3):
        b.box('cream', 0.2 - i * 0.04, 0.01, 0.02, -W / 2 - 0.2, -1.0, 0.45 - i * 0.1, rx=-0.25, bev=0)
    barrel(b, -W / 2 - 0.45, 0.45, s=0.7)
    for i in range(5):
        b.ico('roofRed', 0.07, -W / 2 - 0.45 + (i % 3 - 1) * 0.12, 0.45 + (i // 3 - 0.5) * 0.12, 0.64, sub=1)
    crate(b, -W / 2 - 0.4, -0.3, s=0.55, rz=0.2)


def craft_goods(b, W, D):
    """Stoff- und Töpferstand: Stoffballen, Krüge und Töpfe, Kräuterbündel und Bänder unter dem Dach,
    ein Teppich lehnt am Stand, Körbe"""
    rnd = random.Random(8)
    cols = ('pink', 'roofBlue', 'gold', 'roofPurple', 'clothTeal', 'cream')
    for i in range(5):                                                       # gestapelte Stoffballen
        for j in range(2 if i % 2 == 0 else 1):
            b.box(cols[(i + j * 2) % 6], 0.42, 0.3, 0.11, -1.0 + i * 0.36, -0.28, 1.03 + j * 0.115, rz=rnd.uniform(-0.15, 0.15), bev=0.03)
    for i in range(4):                                                       # Krüge und Töpfe hinten
        x = -0.95 + i * 0.6
        h = 0.18 + (i % 2) * 0.1
        b.cyl('cream' if i % 2 else 'leafWarm', 0.1, 0.07, h, 10, x, 0.3, 0.97 + h / 2, bev=0.01)
        b.cyl('cream' if i % 2 else 'leafWarm', 0.06, 0.08, 0.06, 10, x, 0.3, 0.98 + h + 0.03)
        b.cyl('roofBlue', 0.105, 0.105, 0.03, 10, x, 0.3, 0.97 + h * 0.6)
    b.cyl('leafWarm', 0.2, 0.14, 0.16, 12, 0.85, 0.0, 1.05, bev=0.02)        # Schüssel
    b.cyl('dirtDark', 0.17, 0.17, 0.01, 12, 0.85, 0.0, 1.13)
    # Kräuterbündel und Bänder unter dem Dach
    for k, x in enumerate((-1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.2)):
        if k % 2:
            b.cyl('grass' if k % 4 == 1 else 'sage', 0.05, 0.02, 0.28, 6, x, -D / 2 + 0.05, 1.82, rx=math.pi)
            b.box('roofRed', 0.06, 0.06, 0.03, x, -D / 2 + 0.05, 1.97, bev=0)
        else:
            b.box(cols[k % 6], 0.04, 0.01, 0.55, x, -D / 2 + 0.05, 1.72, rz=0.1, bev=0)
    # Schild
    b.box('cream', 0.6, 0.04, 0.35, 0, -D / 2 - 0.03, 1.55, bev=0.01)
    b.box('roofRed', 0.4, 0.05, 0.08, 0, -D / 2 - 0.05, 1.6, bev=0)
    # Teppich-Rolle lehnt am Stand, Körbe, Kisten
    b.cyl('clothRed', 0.11, 0.11, 1.5, 10, W / 2 + 0.25, -0.55, 0.72, rx=0.22, ry=-0.1)
    b.cyl('gold', 0.115, 0.115, 0.06, 10, W / 2 + 0.25, -0.55 - 0.16, 1.4, rx=0.22, ry=-0.1)
    for (x, y) in ((-0.6, -1.0), (-0.15, -1.12)):
        b.cyl('wood', 0.2, 0.16, 0.22, 10, x, y, 0.11, bev=0.02)
        b.box('wood', 0.03, 0.34, 0.03, x, y, 0.33, rx=0, bev=0)
        b.ico(cols[int(x * 10) % 6], 0.12, x, y, 0.22, sz=0.5)
    crate(b, W / 2 + 0.4, 0.3, s=0.5, rz=-0.2)
    crate(b, W / 2 + 0.4, 0.3, z=0.5, s=0.4, rz=0.3)


def lantern_post():
    b = Builder('lantern_post')
    b.cyl('stoneDark', 0.25, 0.3, 0.3, 6, 0, 0, 0.15, bev=0.03)
    b.box('woodDark', 0.16, 0.16, 2.6, 0, 0, 1.55, bev=0.03)
    b.box('woodDark', 0.1, 0.6, 0.1, 0, -0.25, 2.75, bev=0.02)
    b.box('woodDark', 0.08, 0.08, 0.5, 0, -0.05, 2.5, rx=-0.7, bev=0)
    b.box('woodDark', 0.3, 0.3, 0.05, 0, -0.5, 2.6, bev=0.01)
    b.box('glow', 0.2, 0.2, 0.3, 0, -0.5, 2.42, bev=0.02)
    b.cyl('woodDark', 0.22, 0.02, 0.15, 4, 0, -0.5, 2.68, rz=math.pi / 4)
    b.box('woodDark', 0.26, 0.26, 0.04, 0, -0.5, 2.25, bev=0.01)
    b.empty('fx_light', 0, -0.5, 2.42, (0.2, 0.2, 0.2))
    # Mast für die Wimpelkette: hoch genug, dass sie nie die Figur verdeckt (Seil hängt bis ~3.6 m durch)
    b.box('woodDark', 0.1, 0.1, 1.75, 0, 0.02, 3.7, bev=0.02)
    b.cyl('gold', 0.07, 0.07, 0.1, 8, 0, 0.02, 4.6)
    b.ico('gold', 0.06, 0, 0.02, 4.7)
    b.empty('bunting', 0, 0.02, 4.45, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 0.5, 0.5)
    return b


def bench():
    """Bank mit Rückenlehne aus Latten, Armlehnen und abgesessener Sitzfläche"""
    b = Builder('bench')
    for i in range(3):
        b.box('wood', 1.5, 0.15, 0.06, 0, -0.16 + i * 0.16, 0.47, bev=0.015)
    for k in (-0.66, 0.66):
        b.box('woodDark', 0.09, 0.5, 0.08, k, 0, 0.42, bev=0.01)
        b.box('woodDark', 0.08, 0.08, 0.44, k, -0.2, 0.22, bev=0)
        b.box('woodDark', 0.08, 0.08, 0.95, k, 0.2, 0.47, rx=0.12, bev=0)
        b.box('wood', 0.1, 0.45, 0.06, k, -0.02, 0.68, bev=0.015)          # Armlehne
        b.box('woodDark', 0.06, 0.06, 0.2, k, -0.2, 0.58, bev=0)
    for i in range(2):
        b.box('wood', 1.46, 0.05, 0.12, 0, 0.25 + i * 0.03, 0.72 + i * 0.17, rx=0.15, bev=0.015)
    b.box('woodDark', 1.3, 0.05, 0.05, 0, -0.05, 0.12, bev=0)
    collider(b, 'col_main', 0, 0, 1.5, 0.5)
    return b


def flower_tub():
    """Blumenkübel: halbes Fass mit Erde, Blüten und herabhängendem Grün"""
    b = Builder('flower_tub')
    b.cyl('wood', 0.34, 0.28, 0.42, 12, 0, 0, 0.21, bev=0.02)
    for z in (0.08, 0.34):
        b.cyl('woodDark', 0.35 - (0.34 - z) * 0.1, 0.35 - (0.34 - z) * 0.1, 0.05, 12, 0, 0, z)
    b.cyl('dirtDark', 0.3, 0.3, 0.04, 12, 0, 0, 0.42)
    rnd = random.Random(4)
    for i in range(16):
        a, rr = rnd.uniform(0, 6.28), rnd.uniform(0, 0.25)
        b.ico('leaf' if i % 3 else 'grass', 0.09, math.cos(a) * rr, math.sin(a) * rr, 0.5 + rnd.uniform(0, 0.12), sz=0.8)
        if i % 2 == 0:
            b.ico(('pink', 'gold', 'cream', 'roofPurple')[i % 4], 0.06, math.cos(a) * rr, math.sin(a) * rr, 0.62 + rnd.uniform(0, 0.08))
    for i in range(5):
        a = i * 1.25
        b.ico('leaf', 0.07, math.cos(a) * 0.33, math.sin(a) * 0.33, 0.36, sz=1.5)
    collider(b, 'col_main', 0, 0, 0.7, 0.7)
    return b


def linde():
    """Dorflinde: dicker Stamm mit Wurzelanläufen und Rinde, ausladende Krone aus Laub-Wolken,
    Rundbank um den Stamm, Blumen zwischen den Wurzeln"""
    b = Builder('linde')
    rnd = random.Random(21)
    b.cyl('wood', 0.38, 0.5, 3.0, 9, 0, 0, 1.5, bev=0.03)
    for i in range(7):                                    # Rinde: dunkle Furchen
        a = i / 7 * 6.28 + 0.2
        b.box('woodDark', 0.07, 0.05, rnd.uniform(1.4, 2.4), math.cos(a) * 0.42, math.sin(a) * 0.42, rnd.uniform(1.2, 1.8), rz=a, ry=0.04, bev=0)
    for i in range(6):                                    # Wurzelanläufe
        a = i / 6 * 6.28 + rnd.uniform(-0.2, 0.2)
        b.cyl('wood', 0.2, 0.04, 0.9, 6, math.cos(a) * 0.55, math.sin(a) * 0.55, 0.12, ry=math.cos(a) * 1.25, rx=-math.sin(a) * 1.25)
    for i in range(5):                                    # Hauptäste
        a = i / 5 * 6.28 + 0.5
        b.cyl('wood', 0.09, 0.18, 2.0, 6, math.cos(a) * 0.65, math.sin(a) * 0.65, 3.55, ry=math.cos(a) * 0.75, rx=-math.sin(a) * 0.75)
    # Krone: viele kleinere Laubbüschel auf einer Halbkugel-Hülle, oben sonnig, unten schattig, außen locker
    for i in range(54):
        u = (i + 0.5) / 54
        a = i * 2.39996 + rnd.uniform(-0.15, 0.15)          # goldener Winkel: gleichmäßig verteilt
        el = math.asin(u * 1.15 - 0.15)                   # Höhe auf der Hülle (unten etwas abgeflacht)
        rr = 2.9 * math.cos(el) + rnd.uniform(-0.25, 0.2)
        z = 4.55 + 1.75 * math.sin(el) + rnd.uniform(-0.15, 0.15)
        r = rnd.uniform(0.62, 0.95) * (1.0 - 0.25 * u)
        col = 'grassLight' if u > 0.7 and i % 3 else ('grass' if u > 0.4 else ('leaf' if i % 2 else 'grassDark'))
        b.ico(col, r, math.cos(a) * rr, math.sin(a) * rr, z, sz=0.72, sub=1, rz=rnd.uniform(0, 6))
    for i in range(12):                                   # Füllung innen (keine Löcher von oben)
        a, rr = rnd.uniform(0, 6.28), rnd.uniform(0, 1.6)
        b.ico('leaf' if i % 2 else 'grassDark', rnd.uniform(1.0, 1.3), math.cos(a) * rr, math.sin(a) * rr, rnd.uniform(4.6, 5.6), sz=0.75, sub=1)
    for i in range(22):                                   # kleine Zweigspitzen am Rand (lockere Silhouette)
        a = rnd.uniform(0, 6.28)
        rr = rnd.uniform(3.1, 3.6)
        b.ico('leaf' if i % 3 else 'grass', rnd.uniform(0.28, 0.42), math.cos(a) * rr, math.sin(a) * rr, rnd.uniform(3.9, 5.0), sz=0.8, sub=1)
    # Rundbank (achteckig) mit Beinen
    n = 8
    for i in range(n):
        a = (i + 0.5) / n * 6.28
        b.push(math.cos(a) * 1.08, math.sin(a) * 1.08, 0, rz=a + math.pi / 2)
        b.box('wood', 0.86, 0.42, 0.06, 0, 0, 0.47, bev=0.015)
        b.box('woodDark', 0.07, 0.36, 0.44, -0.36, 0, 0.22, bev=0)
        b.pop()
    for i in range(10):                                   # Blumen zwischen den Wurzeln
        a = rnd.uniform(0, 6.28)
        rr = rnd.uniform(0.6, 0.78)
        b.ico('leaf', 0.08, math.cos(a) * rr, math.sin(a) * rr, 0.1, sz=0.7)
        b.ico(('pink', 'cream', 'gold')[i % 3], 0.05, math.cos(a) * rr, math.sin(a) * rr, 0.17)
    b.empty('bunting', 1.6, 0.0, 4.2, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 2.7, 2.7)
    return b


def wheelbarrow():
    b = Builder('wheelbarrow')
    b.box('wood', 0.75, 1.0, 0.35, 0, 0.05, 0.62, rx=0.12, bev=0.04)
    b.box('dirtDark', 0.6, 0.85, 0.05, 0, 0.05, 0.78, rx=0.12, bev=0)
    for i in range(4):
        b.ico('roofOrange' if i % 2 else 'grassLight', 0.14, -0.15 + (i % 2) * 0.3, -0.15 + (i // 2) * 0.35, 0.86)
    b.cyl('woodDark', 0.24, 0.24, 0.1, 10, 0, -0.62, 0.24, ry=math.pi / 2, bev=0.02)
    b.cyl('wood', 0.07, 0.07, 0.12, 6, 0, -0.62, 0.24, ry=math.pi / 2)
    for sx in (-1, 1):
        b.box('woodDark', 0.07, 1.6, 0.07, sx * 0.3, 0.15, 0.5, rx=0.25, bev=0)
        b.box('woodDark', 0.07, 0.07, 0.4, sx * 0.25, 0.4, 0.2, bev=0)
    collider(b, 'col_main', 0, 0, 0.8, 1.5)
    return b


def signpost():
    b = Builder('signpost')
    b.box('woodDark', 0.16, 0.16, 2.3, 0, 0, 1.15, bev=0.03)
    b.cyl('woodDark', 0.11, 0.02, 0.18, 4, 0, 0, 2.38, rz=math.pi / 4)
    for (z, rz, col) in ((1.9, 0.3, 'wood'), (1.5, -0.6, 'wood'), (1.1, 2.6, 'wood')):
        b.push(0, 0, z, rz=rz)
        b.box(col, 1.0, 0.06, 0.28, 0.45, -0.1, 0, bev=0.02)
        b.cyl(col, 0.2, 0.2, 0.06, 3, 0.98, -0.1, 0, rx=math.pi / 2, rz=0)
        b.box('cream', 0.6, 0.02, 0.06, 0.4, -0.14, 0.03, bev=0)
        b.pop()
    collider(b, 'col_main', 0, 0, 0.4, 0.4)
    return b


def fence():
    """Zaunstück, 2 m lang entlang X, Mitte bei 0"""
    b = Builder('fence')
    for x in (-1, 0, 1):
        b.box('woodDark', 0.12, 0.12, 0.95, x * 0.98, 0, 0.47, bev=0.02)
        b.cyl('woodDark', 0.09, 0.02, 0.12, 4, x * 0.98, 0, 1.0, rz=math.pi / 4)
    for z in (0.35, 0.72):
        b.box('wood', 2.05, 0.06, 0.12, 0, -0.07, z, rz=0.0, bev=0.02)
    return b


def laundry_post():
    b = Builder('laundry_post')
    b.box('woodDark', 0.12, 0.12, 2.1, 0, 0, 1.05, bev=0.02)
    b.box('woodDark', 0.6, 0.08, 0.08, 0, 0, 2.0, bev=0)
    b.empty('rope', 0, 0, 1.95, (0.1, 0.1, 0.1))
    collider(b, 'col_main', 0, 0, 0.3, 0.3)
    return b


def crates():
    b = Builder('crate_stack')
    # Absichtlich gestapelt: zwei gleich hohe Kisten mit Abstand, die dritte liegt mittig auf beiden
    # (Unterkante = Oberkante der unteren, kein Schweben, kein Ineinanderstecken)
    crate(b, 0, 0, s=0.6, rz=0.1)
    crate(b, 0.68, 0.04, s=0.6, rz=-0.08)
    crate(b, 0.34, 0.02, z=0.6, s=0.5, rz=0.3)
    b.ico('roofRed', 0.09, 0.34, 0.0, 1.18)
    b.ico('roofRed', 0.09, 0.46, 0.08, 1.16)
    collider(b, 'col_main', 0.34, 0, 1.4, 0.8)
    return b


def barrels():
    b = Builder('barrel_group')
    barrel(b, 0, 0)
    barrel(b, 0.62, 0.15, s=0.9)
    barrel(b, 0.3, -0.5, s=0.8, lying=True)
    collider(b, 'col_main', 0.3, -0.1, 1.3, 1.3)
    return b


def flower_bed():
    b = Builder('flower_bed')
    flowerbed(b, 0, 0, 1.8, 0.8, cols=('pink', 'gold', 'cream', 'roofPurple'))
    collider(b, 'col_main', 0, 0, 1.8, 0.8)
    return b


# --- Bäume & Büsche (Laub = „leaf“-Töne, Stamm = „wood“) ----------------------
def tree_round(name='tree_round', crown='leaf', seed=1):
    b = Builder(name)
    rnd = random.Random(seed)
    b.cyl('wood', 0.22, 0.32, 1.9, 7, 0, 0, 0.95, bev=0.03)
    b.cyl('wood', 0.08, 0.12, 0.8, 5, 0.3, 0, 1.6, ry=0.7)
    for (x, y, z, r) in ((0, 0, 2.6, 1.25), (0.7, 0.2, 2.2, 0.85), (-0.65, -0.1, 2.3, 0.9), (0.1, 0.3, 3.3, 0.85), (-0.2, -0.5, 2.9, 0.7)):
        b.ico(crown, r, x, y, z, sz=0.85, sub=1, rz=rnd.uniform(0, 6))
    return b


def tree_fruit():
    b = tree_round('tree_fruit', 'grass', seed=5)
    rnd = random.Random(9)
    for i in range(10):
        a, h = rnd.uniform(0, 6.28), rnd.uniform(2.0, 3.3)
        b.ico('roofRed', 0.1, math.cos(a) * 1.05, math.sin(a) * 1.05 - 0.2, h, sub=1)
    return b


def tree_tall():
    b = Builder('tree_tall')
    b.cyl('wood', 0.18, 0.28, 3.2, 7, 0, 0, 1.6, bev=0.03)
    for i, (z, r) in enumerate(((2.4, 1.0), (3.3, 0.9), (4.1, 0.7), (4.75, 0.45))):
        b.ico('leaf', r, 0.08 * (i % 2), 0, z, sz=0.8, sub=1, rz=i)
    return b


def tree_pine():
    b = Builder('tree_pine')
    b.cyl('woodDark', 0.15, 0.22, 1.2, 6, 0, 0, 0.6)
    for i, (z, r, h) in enumerate(((1.4, 1.3, 1.5), (2.3, 1.05, 1.35), (3.1, 0.8, 1.2), (3.8, 0.5, 1.0))):
        b.cyl('grassDark', r, 0.05, h, 7, 0, 0, z, rz=i * 0.4, bev=0.03)
    return b


def bush():
    b = Builder('bush_round')
    for (x, y, z, r) in ((0, 0, 0.45, 0.6), (0.5, 0.1, 0.35, 0.45), (-0.45, -0.05, 0.35, 0.48), (0.05, -0.1, 0.75, 0.4)):
        b.ico('leaf', r, x, y, z, sz=0.85)
    for i in range(6):
        a = i * 1.1
        b.ico('pink', 0.07, math.cos(a) * 0.55, math.sin(a) * 0.45, 0.45 + (i % 3) * 0.12)
    return b


def bakery_goods(b, W, D):
    """Bäcker- und Käsestand: Brotlaibe und Zöpfe in Körben, Käseräder (eins angeschnitten), Honiggläser,
    Brezeln an einer Stange, Mehlsäcke davor"""
    rnd = random.Random(12)
    for k, x in enumerate((-0.85, -0.2)):                         # flache Brotkörbe
        b.push(x, -0.15, 0.98, rx=0.2)
        b.cyl('wood', 0.3, 0.26, 0.1, 12, 0, 0, 0.05, bev=0.01)
        for i in range(5):
            a = i * 1.26 + k
            b.ico('leafWarm' if i % 2 else 'grain', 0.1, math.cos(a) * 0.14, math.sin(a) * 0.14, 0.13, sx=1.5, sz=0.7, sub=1, rz=a)
        b.pop()
    for i in range(3):                                            # Hefezöpfe
        b.ico('leafWarm', 0.07, 0.35 + i * 0.07, 0.28, 1.0, sx=3.0, sz=0.8, sub=1, rz=0.3)
    for (x, y, z, r) in ((0.65, -0.2, 0.98, 0.2), (1.05, -0.15, 0.98, 0.17), (0.85, -0.18, 1.12, 0.15)):   # Käseräder
        b.cyl('gold', r, r, 0.12, 14, x, y, z + 0.06, bev=0.02)
        b.cyl('amber', r + 0.005, r + 0.005, 0.02, 14, x, y, z + 0.12)
    b.box('cream', 0.12, 0.1, 0.1, 1.15, -0.42, 1.04, rz=0.5, bev=0.01)
    for i in range(4):                                            # Honiggläser
        x = -1.15 + i * 0.14
        b.cyl('amber', 0.05, 0.05, 0.11, 8, x, 0.42, 1.03)
        b.cyl('linen', 0.06, 0.06, 0.02, 8, x, 0.42, 1.1)
    b.box('woodDark', 2.2, 0.03, 0.03, 0, -D / 2 + 0.05, 1.95, bev=0)   # Brezelstange
    for i in range(6):
        x = -0.95 + i * 0.38
        b.cyl('leafWarm', 0.09, 0.09, 0.035, 10, x, -D / 2 + 0.05, 1.83, rx=math.pi / 2)
        b.cyl('grain', 0.05, 0.05, 0.04, 8, x, -D / 2 + 0.05, 1.83, rx=math.pi / 2)
    b.box('cream', 0.7, 0.04, 0.3, 0, -D / 2 - 0.03, 1.55, bev=0.01)       # Schild mit Brezel
    b.cyl('leafWarm', 0.09, 0.09, 0.03, 10, 0, -D / 2 - 0.06, 1.55, rx=math.pi / 2)
    for (x, y, rz) in ((-0.9, -1.05, 0.3), (-0.45, -1.1, -0.2), (1.0, -1.0, 0.1)):   # Mehlsäcke
        b.ico('linen', 0.24, x, y, 0.25, sx=0.85, sz=1.15, sub=2, rz=rz)
        b.cyl('hemp', 0.09, 0.07, 0.08, 8, x, y, 0.5)
    b.cyl('wood', 0.22, 0.18, 0.22, 10, 0.4, -1.05, 0.11, bev=0.02)
    for i in range(5):
        a = i * 1.26
        b.ico('grain', 0.08, 0.4 + math.cos(a) * 0.1, -1.05 + math.sin(a) * 0.1, 0.25, sx=1.4, sz=0.7, rz=a)


def handcart():
    """Handkarren mit Heu, Kohl und einer Gießkanne, Deichsel auf dem Boden"""
    b = Builder('handcart')
    b.box('wood', 1.3, 0.85, 0.08, 0, 0, 0.55, bev=0.02)
    for sx in (-1, 1):
        b.box('woodDark', 1.3, 0.05, 0.28, 0, sx * 0.43, 0.72, bev=0.01)
    b.box('woodDark', 0.05, 0.85, 0.28, -0.63, 0, 0.72, bev=0.01)
    for sy in (-1, 1):
        b.cyl('woodDark', 0.34, 0.34, 0.07, 12, 0.15, sy * 0.5, 0.34, rx=math.pi / 2, bev=0.01)
        b.cyl('iron', 0.35, 0.35, 0.04, 12, 0.15, sy * 0.53, 0.34, rx=math.pi / 2)
        for k in range(4):
            b.box('wood', 0.04, 0.03, 0.6, 0.15, sy * 0.5, 0.34, ry=k * math.pi / 4, bev=0)
    for sy in (-1, 1):
        b.box('woodDark', 1.1, 0.06, 0.06, 1.1, sy * 0.3, 0.32, ry=0.35, bev=0)
    b.box('woodDark', 0.06, 0.66, 0.06, 1.6, 0, 0.13, bev=0)
    for i in range(7):
        b.ico('hay', 0.28, -0.4 + (i % 4) * 0.25, -0.2 + (i // 4) * 0.35, 0.78 + (i % 2) * 0.05, sz=0.6, sub=1)
    for (x, y) in ((0.35, -0.15), (0.45, 0.18)):
        b.ico('grassLight', 0.16, x, y, 0.8, sub=1)
    b.cyl('iron', 0.1, 0.12, 0.22, 10, 0.95, -0.75, 0.11)
    b.cyl('iron', 0.02, 0.02, 0.3, 6, 1.1, -0.75, 0.24, ry=0.9)
    collider(b, 'col_main', 0.3, 0, 1.6, 1.2)
    return b


def market_sacks():
    """Säcke, Körbe und eine Kiste mit Äpfeln: Warenlager neben den Ständen"""
    b = Builder('market_sacks')
    rnd = random.Random(31)
    for (x, y, rz, col) in ((0, 0, 0.2, 'linen'), (0.45, 0.1, -0.3, 'hemp'), (0.2, 0.42, 0.6, 'linen')):
        b.ico(col, 0.26, x, y, 0.27, sx=0.85, sz=1.15, sub=2, rz=rz)
        b.cyl('hemp', 0.1, 0.07, 0.09, 8, x, y, 0.54)
    b.ico('hemp', 0.26, 0.25, 0.2, 0.62, sx=1.25, sy=0.8, sz=0.55, sub=2, rz=0.3)
    for (x, y, col) in ((-0.55, -0.1, 'roofRed'), (-0.5, 0.45, 'roofOrange')):
        b.cyl('wood', 0.22, 0.17, 0.24, 10, x, y, 0.12, bev=0.02)
        b.cyl('woodDark', 0.23, 0.23, 0.04, 10, x, y, 0.23)
        for i in range(7):
            a = i * 0.9
            b.ico(col, 0.07, x + math.cos(a) * 0.11 * (i % 2 + 0.3), y + math.sin(a) * 0.11 * (i % 2 + 0.3), 0.27, sub=1)
    crate(b, 0.95, 0.15, s=0.5, rz=0.15)
    for i in range(6):
        b.ico('cactusLight', 0.07, 0.85 + (i % 3) * 0.1, 0.07 + (i // 3) * 0.15, 0.55, sub=1)
    collider(b, 'col_main', 0.2, 0.15, 1.8, 1.0)
    return b


def planter():
    """Langer Blumenkasten aus Brettern mit hängendem Grün"""
    b = Builder('planter')
    rnd = random.Random(44)
    b.box('wood', 1.6, 0.45, 0.4, 0, 0, 0.2, bev=0.02)
    for x in (-0.78, 0.78):
        b.box('woodDark', 0.06, 0.5, 0.44, x, 0, 0.22, bev=0.01)
    b.box('dirtDark', 1.5, 0.37, 0.04, 0, 0, 0.4)
    for i in range(22):
        x, y = rnd.uniform(-0.7, 0.7), rnd.uniform(-0.14, 0.14)
        b.ico('leaf' if i % 3 else 'grass', rnd.uniform(0.08, 0.12), x, y, 0.47 + rnd.uniform(0, 0.12), sz=0.8)
        if i % 2 == 0:
            b.ico(('pink', 'gold', 'cream', 'roofPurple', 'clothRed')[i % 5], 0.055, x, y, 0.6 + rnd.uniform(0, 0.08))
    for i in range(6):
        x = -0.65 + i * 0.26
        b.ico('ivy', 0.06, x, -0.24, 0.3, sz=2.2)
    collider(b, 'col_main', 0, 0, 1.6, 0.45)
    return b


PROPS = [lambda: stall('stall_a', 'roofRed', 'cream', fruit_goods),
         lambda: stall('stall_b', 'roofBlue', 'gold', craft_goods),
         lambda: stall('stall_c', 'roofGreen', 'linen', bakery_goods), handcart, market_sacks, planter,
         lantern_post, bench, flower_tub, linde, wheelbarrow, signpost, fence, laundry_post, crates, barrels, flower_bed,
         tree_round, tree_fruit, tree_tall, tree_pine, bush]


if __name__ == '__main__':
    clear()
    roots = []
    for i, fn in enumerate(PROPS):
        r = fn().finish()
        r.location = ((i % 8) * 4.0, (i // 8) * 5.0, 0)
        roots.append(r)
    # Für den Export wieder auf 0 setzen (das Spiel setzt die Position selbst)
    for r in roots:
        r.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)
    print('exportiert props.glb')
    if len(sys.argv) > 1:
        for i, r in enumerate(roots):
            r.location = ((i % 8) * 4.0, (i // 8) * 6.0, 0)
        scene = bpy.context.scene
        bpy.ops.mesh.primitive_plane_add(size=200, location=(14, 3, 0))
        bpy.context.active_object.data.materials.append(material('grass'))
        sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0
        so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), 0, math.radians(-50))
        world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
        cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 34
        co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
        co.location = (14, -30, 26)
        co.rotation_euler = (Vector((14, 3, 1)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = co
        scene.render.engine = 'BLENDER_EEVEE'
        scene.render.resolution_x, scene.render.resolution_y = 1600, 800
        scene.view_settings.view_transform = 'Standard'
        scene.render.filepath = sys.argv[1]
        bpy.ops.render.render(write_still=True)
        print('Vorschau', sys.argv[1])
