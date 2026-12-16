"""
Stimmungsorte für den Funkelwald (eine Datei „landmarks.glb“, jedes Teil ein eigenes Objekt):

  lm_huette      verlassene Holzfällerhütte: eingefallenes Dach, Axt im Hackklotz, Holzstapel
  lm_muehle      alte Wassermühle am Bach, Mühlrad als eigenes Teil „wheel“ (dreht sich im Spiel)
  lm_turm        verfallener Wachturm mit Außentreppe, Truhe auf dem Absatz (Empty „fx_chest“)
  lm_ruine       Kapellenruine, Truhe vor dem Altar (Empty „fx_chest“)
  lm_ruine       Kapellenruine: Mauerreste, Torbogen, Säulen mit Moos und Efeu
  lm_steinkreis  zugewucherter alter Steinkreis mit Altarstein

Geheimnisvoll, nicht gruselig: warme Holztöne, Moos, Blumen, ein paar Glühwürmchen-Punkte („fx_…“).
Kollision: Empties „col_…“ (Rechteck, Skalierung = halbe Größe).

Aufruf:  python blender/build_landmarks.py   (Blender-Python, wie build_props.py)
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT


def moss_blob(b, x, y, z, r, rnd, col='moss'):
    b.ico(col, r, x, y, z, sx=1.2, sy=1.0, sz=0.35, sub=1, rz=rnd.uniform(0, 6))


def ivy(b, x, y, z0, h, rnd, side_y=0.0):
    """Efeuranke: Kette kleiner Blätter an einer Wand herunter"""
    z = z0
    while z > z0 - h:
        b.ico(rnd.choice(('leaf', 'mossDark', 'moss')), rnd.uniform(0.08, 0.13), x + rnd.uniform(-0.12, 0.12), y + side_y, z, sy=0.5, sub=1)
        z -= rnd.uniform(0.12, 0.2)


def fern(b, x, y, rnd, s=1.0):
    for i in range(6):
        a = i / 6 * math.tau + rnd.uniform(-0.2, 0.2)
        b.box(rnd.choice(('leaf', 'grassDark', 'moss')), 0.12 * s, 0.6 * s, 0.03, x + math.cos(a) * 0.25 * s, y + math.sin(a) * 0.25 * s,
              0.18 * s, rx=0.7, rz=a - math.pi / 2, bev=0)


def flowers(b, x, y, n, rnd, cols=('blossom', 'gold', 'cream')):
    for i in range(n):
        px, py = x + rnd.uniform(-0.6, 0.6), y + rnd.uniform(-0.6, 0.6)
        b.cyl('grass', 0.012, 0.012, 0.22, 4, px, py, 0.11)
        b.ico(rnd.choice(cols), 0.05, px, py, 0.24, sub=1)


def log(b, x, y, z, length, r=0.14, rz=0, mat='wood'):
    b.cyl(mat, r, r, length, 8, x, y, z, rx=math.pi / 2, rz=rz, bev=0.01)
    for s in (-1, 1):  # helle Schnittflächen
        dx, dy = -math.sin(rz) * s * length / 2, math.cos(rz) * s * length / 2
        b.cyl('woodOak', r * 0.8, r * 0.8, 0.02, 8, x + dx * 1.005, y + dy * 1.005, z, rx=math.pi / 2, rz=rz)


# ---------------------------------------------------------------------------
def huette():
    """Verlassene Holzfällerhütte"""
    b = Builder('lm_huette')
    rnd = random.Random(3)
    W, D, H = 3.4, 2.8, 2.0
    b.box('stoneDark', W + 0.3, D + 0.3, 0.25, 0, 0, 0.12, bev=0.05)
    # Blockbohlen-Wände (liegende Stämme), vorne mit Türöffnung, rechts teils eingestürzt
    for i in range(7):
        z = 0.32 + i * 0.27
        for side in ('back', 'left'):
            face(b, W, D, side, 0, z)
            b.cyl('woodWeathered' if i % 2 else 'wood', 0.14, 0.14, (W if side == 'back' else D) + 0.3, 7, 0, 0, 0, ry=math.pi / 2, bev=0.01)
            b.pop()
        # vorne: links und rechts der Tür
        face(b, W, D, 'front', 0, z)
        for u, l in ((-1.15, 1.4), (1.15, 1.4)):
            b.cyl('wood' if i % 2 else 'woodWeathered', 0.14, 0.14, l, 7, u, 0, 0, ry=math.pi / 2, bev=0.01)
        b.pop()
        if i < 4 + (i % 2):   # rechte Wand: oben eingefallen
            face(b, W, D, 'right', 0, z)
            b.cyl('woodWeathered', 0.14, 0.14, D + 0.3 - i * 0.12, 7, -i * 0.06, 0, 0, ry=math.pi / 2, bev=0.01)
            b.pop()
    # Türrahmen + schief hängende Tür
    b.box('woodDark', 0.14, 0.16, 2.0, -0.5, -D / 2, 1.2)
    b.box('woodDark', 0.14, 0.16, 2.0, 0.5, -D / 2, 1.2)
    b.box('woodDark', 1.15, 0.16, 0.14, 0, -D / 2, 2.2)
    b.box('woodWeathered', 0.85, 0.06, 1.7, -0.62, -D / 2 - 0.35, 1.05, rz=0.9, ry=0.08)
    # Dach: hintere Hälfte noch da, vordere eingebrochen und abgerutscht
    zr = 0.32 + 7 * 0.27
    b.box('woodDark', W + 0.6, 0.16, 0.16, 0, 0.1, zr + 0.95)                         # First
    for k in range(6):
        b.box('roofGreen' if k % 2 else 'woodWeathered', 0.55, 1.75, 0.08, -W / 2 + 0.2 + k * 0.6, 0.85, zr + 0.5, rx=-0.55, bev=0.02)
    for k in (0, 2, 4):   # einzelne Sparren vorne
        b.box('woodDark', 0.12, 1.8, 0.12, -W / 2 + 0.4 + k * 0.6, -0.7, zr + 0.48, rx=0.55)
    b.box('woodWeathered', 1.6, 1.4, 0.08, 0.9, -1.4, 0.45, rx=0.25, ry=-0.35, rz=0.3, bev=0.02)  # abgerutschte Dachplatte
    b.box('roofGreen', 0.6, 0.5, 0.06, 1.5, -1.7, 0.2, rx=0.1, rz=0.6, bev=0.01)
    # Moos auf dem Dach
    for i in range(5):
        moss_blob(b, rnd.uniform(-1.4, 1.4), rnd.uniform(0.4, 1.3), zr + 0.55 + rnd.uniform(-0.15, 0.2), 0.25, rnd)
    # Hackklotz mit Axt
    hx, hy = 2.6, -1.0
    b.cyl('wood', 0.38, 0.42, 0.55, 9, hx, hy, 0.27, bev=0.02)
    b.cyl('woodOak', 0.33, 0.33, 0.02, 9, hx, hy, 0.555)
    b.push(hx + 0.08, hy, 0.62, ry=-0.5)
    b.box('iron', 0.08, 0.28, 0.2, 0, 0, 0.05, bev=0.02)        # Axtblatt im Holz
    b.box('steel', 0.03, 0.3, 0.03, 0, 0, -0.04, bev=0)
    b.cyl('woodOak', 0.035, 0.035, 0.85, 6, 0, 0, 0.5)           # Stiel
    b.pop()
    for i in range(3):   # Späne
        b.box('woodOak', 0.12, 0.05, 0.02, hx + rnd.uniform(-0.6, 0.6), hy + rnd.uniform(-0.6, 0.4), 0.02, rz=rnd.uniform(0, 3), bev=0)
    # Holzstapel an der linken Wand
    for row in range(3):
        for k in range(4 - row):
            log(b, -W / 2 - 0.45, -0.9 + k * 0.32 + row * 0.16, 0.16 + row * 0.27, 1.0, r=0.15, rz=math.pi / 2)
    # Säge an der Wand, Laterne (aus)
    b.box('woodDark', 0.9, 0.04, 0.1, -0.9, -D / 2 - 0.08, 1.75, bev=0)
    b.box('steel', 0.7, 0.02, 0.18, -0.95, -D / 2 - 0.09, 1.62, bev=0)
    fern(b, 1.9, 1.7, rnd); fern(b, -2.2, 1.4, rnd, 0.8)
    flowers(b, 0.2, -2.1, 6, rnd)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_klotz', hx, hy, 0.8, 0.8)
    collider(b, 'col_holz', -W / 2 - 0.45, -0.4, 0.5, 1.4)
    return b


# ---------------------------------------------------------------------------
def muehle():
    """Alte Wassermühle am Bach; das Rad dreht sich im Spiel (Teil „wheel“, Achse = lokale X-Achse)"""
    b = Builder('lm_muehle')
    rnd = random.Random(7)
    W, D, H = 3.2, 3.0, 2.4
    # Bachbett (läuft unter dem Rad hindurch, von hinten nach vorne)
    bx = W / 2 + 0.75
    b.box('dirtDark', 1.5, 9.0, 0.06, bx, 0, 0.02, bev=0)
    b.box('water', 1.2, 9.0, 0.06, bx, 0, 0.05, bev=0)
    for i in range(16):   # Ufersteine
        s = -1 if i % 2 else 1
        b.ico(rnd.choice(('stone', 'stoneDark')), rnd.uniform(0.15, 0.28), bx + s * 0.75, -4.2 + i * 0.56, 0.08, sz=0.6, sub=1)
    # Steinsockel + Fachwerk-Mühlenhaus
    b.box('stoneDark', W + 0.2, D + 0.2, 0.9, 0, 0, 0.45, bev=0.06)
    for i in range(8):
        b.box(rnd.choice(('stone', 'stoneDark')), 0.4, 0.06, 0.22, -W / 2 + 0.3 + i * 0.38, -D / 2 - 0.11, 0.3 + (i % 2) * 0.3, bev=0.02)
    walls(b, W, D, H, 0.9, 'timber')
    door(b, 'front', W, D, u=-0.6, z0=0.9, w=0.95, h=1.75, col='woodWeathered')
    window(b, 'front', W, D, 0.75, 2.2, w=0.6, h=0.6, shutter='woodWeathered', box=False)
    gable_roof(b, W, D, 0.9 + H, 1.4, 'roofRed', over=0.4, gable_style='planks')
    # Steg vor der Tür, Mehlsäcke
    b.box('wood', 1.4, 1.0, 0.1, -0.6, -D / 2 - 0.55, 0.88, bev=0.02)
    for k in range(2):
        b.box('wood', 1.3, 0.12, 0.28, -0.6, -D / 2 - 0.65 - k * 0.3, 0.6 - k * 0.3, bev=0.02)   # Stufen
    for k, (x, y) in enumerate(((0.4, -D / 2 - 0.45), (0.75, -D / 2 - 0.55), (0.55, -D / 2 - 0.85))):
        b.ico('linen', 0.24, x, y, 1.1 if k < 2 else 0.18, sx=0.9, sy=0.8, sz=1.1, sub=1)
    # Achslager am Haus
    b.box('woodDark', 0.4, 0.4, 0.4, W / 2 + 0.15, 0, 1.6)
    # Wasserrinne (Holz) von hinten oben aufs Rad
    b.box('wood', 0.5, 2.6, 0.1, bx, 2.3, 2.85, rx=-0.15, bev=0.02)
    b.box('water', 0.38, 2.6, 0.04, bx, 2.3, 2.92, rx=-0.15, bev=0)
    for k in (1.4, 3.0):
        b.box('woodDark', 0.12, 0.12, 2.8, bx + 0.32, k, 1.4)
        b.box('woodDark', 0.12, 0.12, 2.8, bx - 0.32, k, 1.4)
    # Mühlrad als bewegliches Teil (Drehpunkt = Achse)
    def wheel(s):
        R = 1.45
        s.cyl('woodDark', 0.18, 0.18, 0.7, 10, 0, 0, 0, ry=math.pi / 2)          # Nabe
        for side in (-0.28, 0.28):
            s.cyl('wood', R, R, 0.08, 18, side, 0, 0, ry=math.pi / 2)
            s.cyl('woodDark', R - 0.12, R - 0.12, 0.1, 18, side, 0, 0, ry=math.pi / 2)  # Ringkante
        for k in range(6):   # Speichen
            a = k / 6 * math.tau
            s.box('woodDark', 0.62, 0.1, 2.6, 0, 0, 0, rx=a, bev=0.01)
        for k in range(16):  # Schaufeln
            a = k / 16 * math.tau
            s.box('woodWeathered', 0.66, 0.42, 0.06, 0, math.sin(a) * (R - 0.15), math.cos(a) * (R - 0.15), rx=-a + math.pi / 2, bev=0.01)
    b.part('wheel', wheel, bx, 0, 1.55)
    b.empty('fx_splash', bx, -0.6, 0.2, (0.3, 0.3, 0.3))
    fern(b, -W / 2 - 0.6, 1.2, rnd); flowers(b, -W / 2 - 0.5, -1.4, 7, rnd)
    collider(b, 'col_main', 0, 0, W + 0.4, D + 0.4)
    collider(b, 'col_rad', bx, 0.6, 1.4, 4.4)
    return b


# ---------------------------------------------------------------------------
def turm():
    """Verfallener Wachturm mit Außentreppe; oben auf dem Absatz steht eine Truhe (fx_chest)"""
    b = Builder('lm_turm')
    rnd = random.Random(11)
    S = 3.0
    # Bruchsteinturm, oben unregelmäßig abgebrochen
    rows = 16
    for r in range(rows):
        z = 0.2 + r * 0.4
        for side in ('front', 'back', 'left', 'right'):
            n = 5
            for i in range(n):
                if r > 10 and (i + r + len(side)) % 3 == 0:
                    continue    # Lücken oben
                if r > 13 and side in ('front', 'right'):
                    continue    # abgebrochene Ecke
                face(b, S, S, side, -S / 2 + (i + 0.5 + (r % 2) * 0.5) * S / n - (S / n / 2 if r % 2 else 0), z)
                b.box(rnd.choice(('stone', 'stone', 'stoneDark', 'woodWeathered' if False else 'stone')),
                      S / n - 0.04, 0.42, 0.38, 0, 0.21, 0, bev=0.05)
                b.pop()
    core = (rows - 4) * 0.4
    b.box('stoneDark', S - 0.5, S - 0.5, core, 0, 0, core / 2 + 0.2, bev=0)   # Kern (verdeckt Lücken)
    # oben: morscher Bretterboden mit Lücken, Moos und Gras
    for k in range(6):
        if k == 3:
            continue
        b.box('woodWeathered' if k % 2 else 'wood', S - 0.55, 0.38, 0.08, 0, -S / 2 + 0.5 + k * 0.42, core + 0.24, rz=0.03 * (k - 2), bev=0.02)
    b.box('ink', S - 0.6, 0.4, 0.04, 0, -S / 2 + 0.5 + 3 * 0.42, core + 0.2, bev=0)
    # Zinnen-Reste
    for (x, y) in ((-S / 2 + 0.3, S / 2 - 0.3), (S / 2 - 0.3, S / 2 - 0.3), (-S / 2 + 0.3, -S / 2 + 0.3)):
        b.box('stone', 0.55, 0.55, 0.6, x, y, rows * 0.4 + 0.45, bev=0.06)
    # Schießscharten (dunkle Schlitze)
    for z in (2.6, 4.6):
        face(b, S, S, 'front', 0.4, z); b.box('ink', 0.14, 0.1, 0.6, 0, -0.03, 0, bev=0); b.pop()
    # Holztor unten
    face(b, S, S, 'front', -0.5, 0.2)
    b.box('woodWeathered', 0.9, 0.12, 1.5, 0, -0.02, 0.75, bev=0.03)
    for zz in (0.35, 1.15):
        b.box('iron', 0.95, 0.14, 0.08, 0, -0.03, zz, bev=0)
    b.pop()
    # Außentreppe an der rechten Seite hinauf zum Absatz (Holzbalken auf Steinkonsolen).
    # Sie steigt von hinten nach vorne: der Absatz liegt vorne (−Y = zur Kamera), damit man
    # die Figur oben sieht und der Turm sie nicht verdeckt.
    steps = 9
    for i in range(steps):
        x = S / 2 + 0.55
        y = S / 2 - 0.3 - i * 0.3
        z = 0.15 + i * 0.27
        b.box('woodOak' if i % 2 else 'wood', 0.95, 0.32, 0.1, x, y, z, bev=0.02)
        b.box('stoneDark', 0.3, 0.26, 0.22, S / 2 + 0.12, y, z - 0.14, bev=0.03)
    # Absatz (Plattform) mit Geländer; ein Brett fehlt
    pz = 0.15 + steps * 0.27
    b.box('wood', 1.4, 1.6, 0.12, S / 2 + 0.75, -S / 2 + 0.1, pz, bev=0.02)
    for k in range(4):
        b.box('woodDark', 0.1, 0.1, 0.8, S / 2 + 1.4, -S / 2 + 0.8 - k * 0.48, pz + 0.4)
    b.box('woodDark', 0.08, 1.5, 0.08, S / 2 + 1.4, -S / 2 + 0.1, pz + 0.78, rx=-0.08)
    b.box('woodDark', 0.12, 0.12, pz, S / 2 + 1.35, -S / 2 - 0.6, pz / 2)      # Stützbalken
    b.box('woodDark', 0.12, 0.12, pz, S / 2 + 1.35, -S / 2 + 0.75, pz / 2)
    b.empty('fx_chest', S / 2 + 0.8, -S / 2 + 0.25, pz + 0.06, (0.4, 0.4, 0.4))
    # Fahnenrest + Efeu + Moos
    b.cyl('woodDark', 0.04, 0.04, 1.4, 5, -S / 2 + 0.3, S / 2 - 0.3, rows * 0.4 + 1.3)
    b.box('wine', 0.05, 0.55, 0.38, -S / 2 + 0.3, S / 2 - 0.02, rows * 0.4 + 1.7, rz=0.2, bev=0)
    for k in range(4):
        ivy(b, -S / 2 + 0.4 + k * 0.7, -S / 2 - 0.24, rnd.uniform(2.5, 5.5), rnd.uniform(1.5, 2.8), rnd)
    for k in range(6):
        moss_blob(b, rnd.uniform(-1.0, 1.0), rnd.uniform(-1.0, 1.0), core + 0.3, 0.3, rnd)
    fern(b, 0.6, 0.7, rnd, 0.7); fern(b, -0.7, -0.4, rnd, 0.6)
    for k in range(5):   # heruntergefallene Steine
        b.box(rnd.choice(('stone', 'stoneDark')), 0.4, 0.35, 0.3, rnd.uniform(-2.5, -1.6), rnd.uniform(-2.2, 1.5), 0.15,
              rz=rnd.uniform(0, 3), rx=rnd.uniform(-0.2, 0.2), bev=0.06)
    fern(b, -2.3, -1.6, rnd); flowers(b, 1.2, -2.3, 6, rnd)
    collider(b, 'col_main', 0, 0, S + 0.3, S + 0.3)
    collider(b, 'col_treppe', S / 2 + 0.6, -0.2, 1.1, S + 0.2)
    return b


# ---------------------------------------------------------------------------
def ruine():
    """Kapellenruine: Mauerreste, Torbogen, Säulen mit Moos und Efeu"""
    b = Builder('lm_ruine')
    rnd = random.Random(19)
    # Bodenplatten (teils fehlend, mit Gras dazwischen)
    for i in range(-3, 4):
        for j in range(-2, 5):
            if rnd.random() < 0.3:
                continue
            b.box(rnd.choice(('stone', 'stone', 'stoneDark')), 0.95, 0.95, 0.1, i * 1.0, j * 1.0, 0.05, rz=rnd.uniform(-0.05, 0.05), bev=0.03)
    # Seitenmauern: unterschiedlich hoch abgebrochen
    for side in (-1, 1):
        for k in range(7):
            h = [2.6, 2.1, 1.5, 2.4, 1.1, 0.7, 1.8][(k + (side > 0) * 3) % 7]
            for r in range(int(h / 0.35)):
                b.box(rnd.choice(('stone', 'stone', 'stoneDark')), 0.42, 0.95, 0.34, side * 3.3, -1.5 + k * 0.95 + (r % 2) * 0.1, 0.2 + r * 0.35, bev=0.05)
            if h > 1.4:
                moss_blob(b, side * 3.3, -1.5 + k * 0.95, 0.2 + int(h / 0.35) * 0.35, 0.32, rnd)
                ivy(b, side * 3.05, -1.5 + k * 0.95, h - 0.1, h * 0.7, rnd)
    # Rückwand mit rundem Fensterbogen (Rose), teilweise erhalten
    for r in range(10):
        for i in range(-3, 4):
            if r > 4 and abs(i) < 2:
                continue
            if r > 7 and i > 0:
                continue
            b.box(rnd.choice(('stone', 'stoneDark')), 0.95, 0.45, 0.34, i * 0.95, 4.6, 0.2 + r * 0.35, bev=0.05)
    for k in range(9):   # Fensterbogen
        a = math.pi * k / 8
        b.box('stone', 0.35, 0.5, 0.3, math.cos(a) * 1.0, 4.6, 1.95 + math.sin(a) * 1.0, ry=-a + math.pi / 2, bev=0.04)
    # Torbogen vorne (Eingang)
    for sx in (-1, 1):
        for r in range(8):
            b.box(rnd.choice(('stone', 'stone', 'stoneDark')), 0.6, 0.6, 0.34, sx * 1.2, -2.3, 0.2 + r * 0.35, bev=0.05)
    for k in range(11):
        a = math.pi * k / 10
        b.box('stone', 0.45, 0.62, 0.34, math.cos(a) * 1.2, -2.3, 3.0 + math.sin(a) * 1.15, ry=-a + math.pi / 2, bev=0.05)
    b.box('stoneDark', 0.4, 0.66, 0.5, 0, -2.3, 4.2, bev=0.06)   # Schlussstein
    ivy(b, -1.4, -2.62, 3.6, 2.4, rnd); ivy(b, 0.4, -2.62, 4.0, 1.2, rnd)
    moss_blob(b, 0, -2.3, 4.4, 0.35, rnd)
    # Säulen (zwei ganz, eine abgebrochen, eine umgestürzt)
    for k, (x, y, h) in enumerate(((-1.8, 0.2, 3.0), (1.8, 0.2, 1.6), (-1.8, 2.6, 2.4))):
        b.cyl('stoneDark', 0.38, 0.38, 0.25, 8, x, y, 0.12, bev=0.03)
        b.cyl('stone', 0.26, 0.28, h, 10, x, y, 0.25 + h / 2, bev=0.02)
        if h > 2.5:
            b.cyl('stoneDark', 0.36, 0.3, 0.25, 8, x, y, 0.25 + h + 0.12, bev=0.03)
        moss_blob(b, x, y, 0.3 + h, 0.3, rnd)
        ivy(b, x + 0.05, y - 0.27, h, h * 0.8, rnd)
    for k in range(3):   # umgestürzte Säulentrommeln
        b.cyl('stone', 0.26, 0.26, 0.7, 10, 1.4 + k * 0.75, 2.4 + k * 0.1, 0.27, rx=math.pi / 2, rz=math.pi / 2 + rnd.uniform(-0.2, 0.2), bev=0.02)
    # Altarstein mit Kerzenresten und Blumen
    b.box('stone', 1.6, 0.8, 0.9, 0, 3.6, 0.5, bev=0.08)
    b.box('stoneDark', 1.75, 0.95, 0.12, 0, 3.6, 0.98, bev=0.04)
    for x in (-0.5, 0.4):
        b.cyl('cream', 0.06, 0.06, 0.18, 6, x, 3.5, 1.13)
    flowers(b, 0, 3.0, 6, rnd); flowers(b, -2.2, -1.0, 5, rnd)
    fern(b, 2.4, -0.8, rnd); fern(b, -2.5, 3.3, rnd, 0.9)
    b.empty('fx_glow', 0, 3.6, 1.4, (0.3, 0.3, 0.3))
    b.empty('fx_chest', 0, 1.5, 0.1, (0.4, 0.4, 0.4))   # Silbertruhe vor dem Altar (src/data/chests.js)
    collider(b, 'col_l', -3.3, 1.5, 0.6, 6.6)
    collider(b, 'col_r', 3.3, 1.5, 0.6, 6.6)
    collider(b, 'col_back', 0, 4.6, 6.6, 0.6)
    collider(b, 'col_altar', 0, 3.6, 1.8, 1.0)
    collider(b, 'col_tor_l', -1.2, -2.3, 0.7, 0.7)
    collider(b, 'col_tor_r', 1.2, -2.3, 0.7, 0.7)
    collider(b, 'col_s1', -1.8, 0.2, 0.7, 0.7)
    collider(b, 'col_s2', 1.8, 0.2, 0.7, 0.7)
    collider(b, 'col_s3', -1.8, 2.6, 0.7, 0.7)
    return b


# ---------------------------------------------------------------------------
def steinkreis():
    """Zugewucherter alter Steinkreis"""
    b = Builder('lm_steinkreis')
    rnd = random.Random(23)
    R, n = 4.2, 9
    for k in range(n):
        a = k / n * math.tau
        x, y = math.cos(a) * R, math.sin(a) * R
        if k == 6:   # umgefallen
            b.box('stoneDark', 0.8, 2.2, 0.55, x, y, 0.27, rz=a + 0.3, bev=0.12)
            moss_blob(b, x, y, 0.58, 0.45, rnd)
            continue
        h = rnd.uniform(1.8, 2.8)
        tilt = rnd.uniform(-0.12, 0.12)
        b.push(x, y, 0, rz=a + math.pi / 2)
        b.box(rnd.choice(('stone', 'stoneDark')), 0.95, 0.55, h, 0, 0, h / 2 - 0.1, rx=tilt, bev=0.12)
        moss_blob(b, 0, 0, h - 0.05, 0.42, rnd)
        b.box('moss', 0.9, 0.08, h * 0.45, 0, -0.27, h * 0.25, bev=0.03)    # Moos unten an der Innenseite
        # eingeritzte Spirale (leicht leuchtend) auf jedem zweiten Stein
        if k % 2 == 0:
            for s in range(7):
                t = s / 6
                b.box('runeGlow', 0.06, 0.03, 0.06, math.cos(t * 9) * 0.18 * t, -0.29, h * 0.55 + math.sin(t * 9) * 0.18 * t, bev=0)
        b.pop()
        b.empty(f'fx_rune_{k}', x * 0.93, y * 0.93, 1.4, (0.2, 0.2, 0.2))
        ivy(b, x * 0.9, y * 0.9, h - 0.3, h * 0.6, rnd)
    # flacher Altarstein in der Mitte, Pilzring
    b.cyl('stoneDark', 1.0, 1.1, 0.45, 9, 0, 0, 0.22, bev=0.06)
    b.cyl('stone', 0.9, 0.95, 0.08, 9, 0, 0, 0.48)
    moss_blob(b, 0.3, -0.2, 0.5, 0.35, rnd)
    for k in range(12):
        a = k / 12 * math.tau
        x, y = math.cos(a) * 2.2, math.sin(a) * 2.2
        b.cyl('cream', 0.04, 0.05, 0.12, 5, x, y, 0.06)
        b.ico('roofRed' if k % 3 else 'leafWarm', 0.11, x, y, 0.15, sz=0.55)
    for k in range(8):
        fern(b, math.cos(k * 0.8) * rnd.uniform(4.8, 5.6), math.sin(k * 0.8) * rnd.uniform(4.8, 5.6), rnd, rnd.uniform(0.8, 1.2))
    flowers(b, 1.6, 1.2, 8, rnd); flowers(b, -1.5, -1.6, 8, rnd, cols=('cream', 'gold'))
    b.empty('fx_glow', 0, 0, 0.9, (0.3, 0.3, 0.3))
    for k in range(n):
        if k == 6:
            continue
        a = k / n * math.tau
        collider(b, f'col_{k}', math.cos(a) * R, math.sin(a) * R, 0.9, 0.9)
    collider(b, 'col_altar', 0, 0, 1.8, 1.8)
    return b


PARTS = [huette, muehle, turm, ruine, steinkreis]

if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in PARTS]
    out = sys.argv[-1] if sys.argv[-1].endswith('.glb') else os.path.join(OUT, 'landmarks.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exportiert', out)
