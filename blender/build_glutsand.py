"""
Glutsand-Weiten (Gebiet 2): Stimmungsorte, Pflanzen und Wegsteine.

Ausgabe:
  assets/models/glutsand.glb   jedes Teil ein eigenes Objekt (wie landmarks.glb):
    gs_handelsposten   Handelsposten „Staubkrug“: Lehmhaus mit Holzbalken, Marktstand mit Sonnensegel,
                       Wassertrog, Fässer, Kisten. Empties fx_npc_1/fx_npc_2 = Plätze der beiden Händler
    gs_oase            Oase „Palmenquell“: Teich (eigenes Teil „water“), Ufersteine, Schilf, Palmen
    gs_tempel          Sonnentempel (Boss-Arena): runder Hof aus Steinplatten, Säulenring mit Eingang im
                       Süden, Torfassade mit Sonnenscheibe im Norden, Skorpion-Reliefs
    gs_ruine_saeulen   drei Säulen mit Querbalken, umgestürzte Säule
    gs_ruine_mauer     eingestürzte Mauer mit halb versunkenem Steinkopf
    gs_ruine_schrein   kleiner Schrein mit Treppe und Sonnenscheibe
    gs_tafelberg_1..3  Tafelberge aus roten Gesteinsschichten mit flacher Krone
    gs_felsbogen       natürlicher Felsbogen
    Pflanzen/Kleinteile (im Spiel instanziert): gs_saguaro_1, gs_saguaro_2, gs_fasskaktus, gs_feigenkaktus,
                       gs_busch, gs_palme, gs_stein_1..3, gs_grasbuschel, gs_steppenroller
  assets/models/obelisk.glb    Wegstein der Wüste: zwei Sandstein-Obelisken, Runen (Material „rune“),
                               schwebender Kristall „crystal“ – gleicher Aufbau wie wegstein.glb

Kollision: Empties „col_…“ (Rechteck, Skalierung = halbe Größe). Vorne = Blender −Y (im Spiel +Z).
Aufruf:  blender -b -P blender/build_glutsand.py   (oder das Blender-Python aus build_props.py)
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, OUT

TAU = math.tau


def prism(b, mat, z0, z1, r0, r1, n, rnd, jitter=0.18, cx=0.0, cy=0.0, rz=0.0, sy=1.0):
    """Unregelmäßiges, leicht verjüngtes Prisma (konvexe Hülle) – Gesteinsschicht"""
    pts = []
    for k in range(n):
        a = k / n * TAU + rz
        j = 1 + rnd.uniform(-jitter, jitter)
        pts.append((cx + math.cos(a) * r0 * j, cy + math.sin(a) * r0 * j * sy, z0))
        pts.append((cx + math.cos(a) * r1 * j, cy + math.sin(a) * r1 * j * sy, z1))
    b.hull(mat, pts)


def rock(b, mat, x, y, z, r, rnd, flat=0.7):
    b.ico(mat, r, x, y, z, sx=rnd.uniform(0.9, 1.3), sy=rnd.uniform(0.8, 1.1), sz=flat, sub=1, rz=rnd.uniform(0, 6))


def sand_drift(b, x, y, r, rnd, mat='sand'):
    b.ico(mat, r, x, y, -r * 0.12, sx=1.4, sy=1.0, sz=0.22, sub=2, rz=rnd.uniform(0, 6))


# ---------------------------------------------------------------------------
#  Pflanzen und Kleinteile (Ursprung am Boden)
# ---------------------------------------------------------------------------
def saguaro(name, arms, h, seed):
    b = Builder(name)
    rnd = random.Random(seed)
    r = 0.26
    # Stamm aus Rippen: 8-eckiger Zylinder + abgerundete Kuppe
    b.cyl('cactus', r, r * 0.92, h, 8, 0, 0, h / 2)
    b.ico('cactus', r * 0.92, 0, 0, h, sz=0.75, sub=1)
    for k in range(8):   # helle Rippenkanten
        a = k / 8 * TAU + 0.2
        b.box('cactusLight', 0.04, 0.04, h * 0.9, math.cos(a) * r * 0.97, math.sin(a) * r * 0.97, h * 0.48, rz=a, bev=0)
    for i, (side, za, al) in enumerate(arms):
        ax = side * (r + 0.34)
        # waagrechtes Stück + nach oben gebogener Arm
        b.cyl('cactus', 0.17, 0.17, 0.5, 7, side * (r + 0.12), 0, za, ry=math.pi / 2)
        b.ico('cactus', 0.17, ax, 0, za, sub=1)
        b.cyl('cactus', 0.17, 0.16, al, 7, ax, 0, za + al / 2)
        b.ico('cactus', 0.16, ax, 0, za + al, sz=0.8, sub=1)
        if rnd.random() < 0.7:
            b.ico('cactusFlower', 0.08, ax, 0, za + al + 0.12, sub=1)
    b.ico('cactusFlower', 0.09, 0.05, 0, h + 0.2, sub=1)
    b.ico('cream', 0.05, -0.1, 0.05, h + 0.17, sub=1)
    for k in range(5):   # Stacheln als kleine helle Punkte
        a = rnd.uniform(0, TAU)
        b.box('cream', 0.03, 0.03, 0.03, math.cos(a) * (r + 0.01), math.sin(a) * (r + 0.01), rnd.uniform(0.4, h - 0.2), bev=0)
    sand_drift(b, 0, 0, 0.55, rnd)
    return b


def fasskaktus():
    b = Builder('gs_fasskaktus')
    rnd = random.Random(5)
    b.cyl('cactusDark', 0.32, 0.36, 0.42, 10, 0, 0, 0.21)
    b.ico('cactus', 0.36, 0, 0, 0.42, sz=0.6, sub=2)
    for k in range(10):
        a = k / 10 * TAU
        b.box('cactusLight', 0.05, 0.05, 0.42, math.cos(a) * 0.35, math.sin(a) * 0.35, 0.28, rz=a, bev=0)
    for k in range(6):   # Blütenkranz oben
        a = k / 6 * TAU
        b.ico('clothSun' if k % 2 else 'cactusFlower', 0.06, math.cos(a) * 0.13, math.sin(a) * 0.13, 0.62, sub=1)
    sand_drift(b, 0, 0, 0.5, rnd)
    return b


def feigenkaktus():
    b = Builder('gs_feigenkaktus')
    rnd = random.Random(8)

    def pad(x, y, z, s, rx, rz):
        b.ico('cactus', 0.3 * s, x, y, z, sx=1.0, sy=0.28, sz=1.25, sub=1, rz=rz)
        if rnd.random() < 0.5:
            b.ico('cactusFlower', 0.06, x, y, z + 0.38 * s, sub=1)
    pad(0, 0, 0.35, 1.0, 0, 0.2)
    pad(0.28, 0.05, 0.62, 0.85, 0, 0.9)
    pad(-0.3, -0.04, 0.6, 0.8, 0, -0.7)
    pad(0.05, 0.12, 0.88, 0.7, 0, 1.6)
    pad(0.42, -0.1, 0.25, 0.75, 0, 0.5)
    sand_drift(b, 0, 0, 0.6, rnd)
    return b


def busch():
    b = Builder('gs_busch')
    rnd = random.Random(11)
    for k in range(9):   # dürre Zweige
        a = rnd.uniform(0, TAU)
        l = rnd.uniform(0.4, 0.7)
        b.box('dryBush', 0.04, 0.04, l, math.cos(a) * l * 0.2, math.sin(a) * l * 0.2, l * 0.42, rx=-math.sin(a) * 0.5, ry=math.cos(a) * 0.5, bev=0)
    for k in range(7):
        a = k / 7 * TAU
        d = 0.32 if k else 0
        b.ico(rnd.choice(('dryGrass', 'dryBush', 'cactusDark', 'dryBush')), 0.14, math.cos(a) * d, math.sin(a) * d, 0.42 + rnd.uniform(0, 0.12), sz=0.55, sub=1)
    return b


def grasbuschel():
    b = Builder('gs_grasbuschel')
    rnd = random.Random(13)
    for k in range(9):
        a = k / 9 * TAU + rnd.uniform(-0.2, 0.2)
        h = rnd.uniform(0.35, 0.6)
        b.cyl(rnd.choice(('dryGrass', 'dryBush')), 0.035, 0.0, h, 3, math.cos(a) * (0.06 + h * 0.2), math.sin(a) * (0.06 + h * 0.2), h * 0.45,
              rx=-math.sin(a) * 0.45, ry=math.cos(a) * 0.45)
    return b


def palme(name='gs_palme', h=5.2, seed=17, lean=0.25):
    b = Builder(name)
    rnd = random.Random(seed)
    segs = 9
    top = (0, 0, 0)
    for i in range(segs):   # geschuppter, leicht gebogener Stamm
        t0, t1 = i / segs, (i + 1) / segs
        x0, x1 = math.sin(t0 * 1.2) * lean * h * 0.3, math.sin(t1 * 1.2) * lean * h * 0.3
        z0, z1 = t0 * h, t1 * h
        r0 = 0.2 - t0 * 0.06
        b.cyl('palmTrunk' if i % 2 else 'woodDark', r0, r0 * 0.82, z1 - z0 + 0.02, 7, (x0 + x1) / 2, 0, (z0 + z1) / 2,
              ry=math.atan2(x1 - x0, z1 - z0))
        top = (x1, 0, z1)
    tx, ty, tz = top
    b.ico('palmTrunk', 0.2, tx, ty, tz, sub=1)
    for k in range(3):   # Kokosnüsse
        a = k / 3 * TAU
        b.ico('woodDark', 0.11, tx + math.cos(a) * 0.17, ty + math.sin(a) * 0.17, tz - 0.12, sub=1)
    n = 9
    for k in range(n):   # Wedel: Segmente entlang eines Bogens, hängen nach außen; Fiedern als zweite, breitere Lage
        a = k / n * TAU + rnd.uniform(-0.15, 0.15)
        L = rnd.uniform(2.1, 2.7)
        ca, sa = math.cos(a), math.sin(a)
        steps = 6
        prev = (tx, ty, tz)
        for s in range(1, steps + 1):
            t = s / steps
            px, py = tx + ca * L * t, ty + sa * L * t
            pz = tz + 0.45 * math.sin(t * math.pi * 0.7) - 1.1 * t * t
            dx, dy, dz = px - prev[0], py - prev[1], pz - prev[2]
            seg = math.sqrt(dx * dx + dy * dy + dz * dz)
            pitch = -math.atan2(dz, math.hypot(dx, dy))
            mx, my, mz = (prev[0] + px) / 2, (prev[1] + py) / 2, (prev[2] + pz) / 2
            w = 0.62 * (1 - t * 0.65)
            b.box('palmLeaf', seg * 1.08, w, 0.035, mx, my, mz, ry=pitch, rz=a, bev=0)
            b.box('leaf', seg * 1.0, w * 0.35, 0.05, mx, my, mz + 0.02, ry=pitch, rz=a, bev=0)
            prev = (px, py, pz)
    sand_drift(b, 0, 0, 0.7, rnd)
    return b


def stein(name, seed, s):
    b = Builder(name)
    rnd = random.Random(seed)
    rock(b, 'sandstoneDark', 0, 0, 0.2 * s, 0.6 * s, rnd, flat=0.6)
    rock(b, 'sandstone', 0.35 * s, 0.15 * s, 0.15 * s, 0.38 * s, rnd, flat=0.55)
    if seed % 2:
        rock(b, 'mesaRed', -0.3 * s, -0.2 * s, 0.1 * s, 0.3 * s, rnd, flat=0.5)
    return b


def steppenroller():
    """Kugel aus verschlungenen dürren Zweigen (rollt im Spiel über den Boden)"""
    b = Builder('gs_steppenroller')
    rnd = random.Random(19)
    R = 0.42
    for k in range(26):
        u, v = rnd.uniform(0, TAU), rnd.uniform(-1, 1)
        x, y, z = math.cos(u) * math.sqrt(1 - v * v) * R, math.sin(u) * math.sqrt(1 - v * v) * R, v * R
        b.box(rnd.choice(('dryBush', 'dryGrass', 'woodWeathered')), 0.035, 0.035, rnd.uniform(0.35, 0.6), x * 0.8, y * 0.8, z * 0.8,
              rx=rnd.uniform(0, 3), ry=rnd.uniform(0, 3), rz=rnd.uniform(0, 3), bev=0)
    b.ico('dryBush', R * 0.55, 0, 0, 0, sub=1)
    return b


# ---------------------------------------------------------------------------
#  Große Formen
# ---------------------------------------------------------------------------
def tafelberg(name, seed, R, H):
    """Tafelberg: Geröllhang unten, rote/helle Gesteinsschichten, flache Krone mit Büschen"""
    b = Builder(name)
    rnd = random.Random(seed)
    n = 11
    rz = rnd.uniform(0, 1)
    sy = rnd.uniform(0.7, 0.9)
    prism(b, 'sandstoneDark', -0.2, 1.6, R * 1.3, R * 1.05, n, rnd, 0.1, rz=rz, sy=sy)     # Geröllhang
    z, layer = 1.5, 0
    cols = ('mesaRed', 'mesaBand', 'mesaRed', 'mesaDark', 'mesaBand', 'mesaRed')
    while z < H - 0.6:
        hz = rnd.uniform(1.0, 1.8)
        r0 = R * (1.0 - 0.04 * layer)
        prism(b, cols[layer % len(cols)], z, min(H - 0.5, z + hz), r0, r0 * 0.96, n, rnd, 0.07, rz=rz, sy=sy)
        z += hz - 0.05
        layer += 1
    rt = R * (1.0 - 0.04 * layer)
    prism(b, 'sandstoneLight', H - 0.55, H, rt * 1.04, rt * 0.98, n, rnd, 0.05, rz=rz, sy=sy)    # Deckschicht
    for k in range(int(R * 1.2)):     # Büsche und Steine oben
        a = rnd.uniform(0, TAU); d = rnd.uniform(0, rt * 0.7)
        b.ico(rnd.choice(('dryBush', 'cactusDark', 'dryGrass')), rnd.uniform(0.3, 0.5), math.cos(a) * d, math.sin(a) * d * sy, H + 0.15, sz=0.6)
    for k in range(int(R * 2.2)):     # Felsbrocken am Fuß
        a = rnd.uniform(0, TAU); d = R * rnd.uniform(1.25, 1.55)
        rock(b, rnd.choice(('sandstoneDark', 'mesaRed', 'sandstone')), math.cos(a) * d, math.sin(a) * d * sy, 0.2, rnd.uniform(0.35, 0.8), rnd)
    # Kollision: Raster aus Rechtecken innerhalb der Ellipse
    step = R * 0.7
    k = 0
    gy = -R * sy
    while gy <= R * sy:
        gx = -R
        while gx <= R:
            if (gx / R) ** 2 + (gy / (R * sy)) ** 2 < 0.85:
                collider(b, f'col_{k}', gx, gy, step * 1.25, step * 1.25)
                k += 1
            gx += step
        gy += step
    return b


def felsbogen():
    b = Builder('gs_felsbogen')
    rnd = random.Random(29)
    # zwei Pfeiler + Bogen aus Segmenten (man kann darunter durchgehen)
    for sx in (-3.2, 3.2):
        prism(b, 'mesaRed', -0.2, 3.5, 1.4, 1.1, 8, rnd, 0.12, cx=sx)
        prism(b, 'mesaBand', 3.4, 5.0, 1.15, 1.0, 8, rnd, 0.1, cx=sx)
    segs = 9
    for i in range(segs + 1):
        t = i / segs
        a = math.pi * t
        x = -math.cos(a) * 3.2
        z = 4.6 + math.sin(a) * 2.0
        b.ico('mesaBand' if i % 2 else 'mesaRed', 1.05, x, 0, z, sx=1.0, sy=0.85, sz=0.8, sub=1)
    b.ico('sandstoneLight', 0.9, 0, 0, 7.2, sx=1.8, sy=0.8, sz=0.35, sub=1)
    for k in range(10):
        a = rnd.uniform(0, TAU); d = rnd.uniform(4.5, 6)
        rock(b, rnd.choice(('sandstoneDark', 'mesaRed')), math.cos(a) * d, math.sin(a) * d * 0.6, 0.15, rnd.uniform(0.3, 0.7), rnd)
    collider(b, 'col_l', -3.2, 0, 2.4, 2.2)
    collider(b, 'col_r', 3.2, 0, 2.4, 2.2)
    return b


# ---------------------------------------------------------------------------
#  Stimmungsorte
# ---------------------------------------------------------------------------
def handelsposten():
    """Handelsposten „Staubkrug“: Lehmhaus mit Vordach, Marktstand, Wassertrog"""
    b = Builder('gs_handelsposten')
    rnd = random.Random(31)
    W, D, H = 6.0, 4.6, 3.0
    hx, hy = 1.6, 1.4      # Haus hinten rechts
    b.box('adobeDark', W + 0.3, D + 0.3, 0.3, hx, hy, 0.15, bev=0.08)
    b.box('adobe', W, D, H, hx, hy, 0.3 + H / 2, bev=0.18)
    b.box('adobeDark', W + 0.1, D + 0.1, 0.25, hx, hy, 0.3 + H + 0.12, bev=0.08)        # Dachkante
    b.box('adobe', W * 0.45, D * 0.55, 1.1, hx + 0.9, hy + 0.3, 0.3 + H + 0.65, bev=0.12) # Aufbau
    for i in range(6):   # Dachbalken (Vigas) schauen vorne heraus
        b.cyl('woodDark', 0.1, 0.1, 0.7, 6, hx - W / 2 + 0.6 + i * (W - 1.2) / 5, hy - D / 2 - 0.15, 0.3 + H - 0.35, rx=math.pi / 2)
    # Tür + Fenster mit Holzrahmen und Fensterläden
    b.box('woodDark', 1.2, 0.12, 2.05, hx - 1.2, hy - D / 2 - 0.02, 1.32, bev=0.03)
    b.box('wood', 1.0, 0.1, 1.9, hx - 1.2, hy - D / 2 - 0.06, 1.25, bev=0.02)
    b.box('woodDark', 0.95, 0.12, 0.9, hx + 1.3, hy - D / 2 - 0.02, 2.0, bev=0.03)
    b.box('ink', 0.75, 0.1, 0.7, hx + 1.3, hy - D / 2 - 0.03, 2.0, bev=0)
    for s in (-1, 1):
        b.box('clothTeal', 0.42, 0.06, 0.88, hx + 1.3 + s * 0.72, hy - D / 2 - 0.08, 2.0, bev=0.02)
    # Schild über der Tür: Krug
    b.box('wood', 1.6, 0.08, 0.5, hx - 1.2, hy - D / 2 - 0.12, 2.75, bev=0.03)
    b.cyl('roofOrange', 0.13, 0.1, 0.3, 8, hx - 1.2, hy - D / 2 - 0.18, 2.75)
    # Vordach (Holz + Stoff) vor dem Haus
    for px in (-2.4, 0.4, 3.2):
        b.cyl('wood', 0.08, 0.09, 2.6, 6, px, -1.6, 1.3)
    b.box('woodDark', 6.0, 0.14, 0.14, 0.4, -1.6, 2.6)
    for i in range(6):
        b.box('clothRed' if i % 2 else 'cream', 1.0, 2.0, 0.06, -2.1 + i * 1.0, -0.65, 2.75, rx=-0.18, bev=0)
    # Marktstand links vorne: Tisch mit Waren + Sonnensegel
    sx, sy = -3.6, -2.4
    b.box('wood', 2.4, 1.0, 0.12, sx, sy, 0.95, bev=0.03)
    for dx in (-1.05, 1.05):
        for dy in (-0.4, 0.4):
            b.box('woodDark', 0.1, 0.1, 0.95, sx + dx, sy + dy, 0.47, bev=0)
    for i, col in enumerate(('clothSun', 'roofRed', 'pink', 'gemBlue', 'leafWarm')):   # Krüge, Stoffballen, Früchte
        x = sx - 0.9 + i * 0.45
        if i % 2 == 0:
            b.cyl(col if col != 'gemBlue' else 'turquoise', 0.15, 0.12, 0.32, 8, x, sy, 1.17)
        else:
            b.cyl(col, 0.13, 0.13, 0.4, 8, x, sy, 1.14, rx=math.pi / 2)
    for px, py in ((sx - 1.2, sy - 0.6), (sx + 1.2, sy - 0.6), (sx - 1.2, sy + 0.6), (sx + 1.2, sy + 0.6)):
        b.cyl('wood', 0.05, 0.05, 2.4, 5, px, py, 1.2)
    b.box('clothTeal', 2.7, 1.6, 0.06, sx, sy, 2.42, rx=0.08, bev=0)
    for i in range(5):
        b.box('clothSun', 0.3, 0.06, 0.2, sx - 1.2 + i * 0.6, sy - 0.82, 2.32, bev=0)
    # Wassertrog + Fässer + Kisten + Säcke
    b.box('woodDark', 2.0, 0.7, 0.55, 4.4, -2.2, 0.28, bev=0.04)
    b.box('oasis', 1.8, 0.5, 0.06, 4.4, -2.2, 0.5, bev=0)
    barrel(b, 5.0, 0.0); barrel(b, 5.0, 0.8, s=0.9); barrel(b, -5.2, 1.6, lying=True)
    crate(b, -5.0, 0.2, s=0.7, rz=0.3); crate(b, -5.0, 0.2, z=0.7, s=0.55, rz=0.8); crate(b, 3.8, -3.6, s=0.6, rz=0.2)
    for i in range(3):
        b.ico('hemp', 0.32, -2.2 + i * 0.5, -3.3, 0.25, sz=0.8, sub=1)
    # Laternen + Wegweiser
    for px in (-2.4, 3.2):
        b.box('woodDark', 0.22, 0.22, 0.3, px, -1.75, 2.25, bev=0.02)
        b.box('glowLantern', 0.14, 0.14, 0.2, px, -1.75, 2.25, bev=0)
        b.empty('fx_glow', px, -1.75, 2.25, (0.2, 0.2, 0.2))
    b.cyl('wood', 0.07, 0.08, 2.0, 6, -6.4, -3.0, 1.0)
    b.box('wood', 1.0, 0.06, 0.28, -6.0, -3.0, 1.7, rz=0.2, bev=0.02)
    b.box('wood', 0.9, 0.06, 0.26, -6.8, -3.0, 1.3, rz=-0.3, bev=0.02)
    for k in range(6):
        sand_drift(b, rnd.uniform(-6, 6), rnd.uniform(-4, 4), rnd.uniform(0.5, 0.9), rnd)
    b.empty('fx_npc_1', -3.6, -1.6, 0, (0.3, 0.3, 0.3))   # Händlerin hinter dem Marktstand
    b.empty('fx_npc_2', 3.0, -2.6, 0, (0.3, 0.3, 0.3))    # Händler am Wassertrog
    collider(b, 'col_haus', hx, hy, W, D)
    collider(b, 'col_stand', sx, sy, 2.4, 1.0)
    collider(b, 'col_trog', 4.4, -2.2, 2.0, 0.7)
    collider(b, 'col_fass', 5.0, 0.4, 1.0, 1.6)
    collider(b, 'col_kisten', -5.1, 0.8, 1.2, 2.2)
    return b


def oase():
    """Oase „Palmenquell“: Teich mit Ufersteinen, Schilf, Palmen und Gras"""
    b = Builder('gs_oase')
    rnd = random.Random(37)
    RX, RY = 4.2, 3.0
    # Uferrand (feuchter Sand + Gras)
    b.cyl('dirtDark', 1.0, 1.0, 0.06, 24, 0, 0, 0.03)
    b.empty('fx_glow', 0, 0, 0.3, (0.4, 0.4, 0.4))
    for k in range(28):
        a = k / 28 * TAU
        x, y = math.cos(a) * RX * 1.08, math.sin(a) * RY * 1.08
        rock(b, rnd.choice(('sandstone', 'sandstoneDark', 'sandstoneLight')), x, y, 0.08, rnd.uniform(0.28, 0.45), rnd, flat=0.55)
    for k in range(40):
        a = rnd.uniform(0, TAU); d = rnd.uniform(1.15, 1.6)
        b.ico(rnd.choice(('grass', 'grassLight', 'leaf')), rnd.uniform(0.2, 0.35), math.cos(a) * RX * d, math.sin(a) * RY * d, 0.05, sz=0.4)
    for k in range(14):   # Schilf mit Kolben
        a = rnd.uniform(0, TAU)
        x, y = math.cos(a) * RX * 0.95, math.sin(a) * RY * 0.95
        for j in range(3):
            h = rnd.uniform(0.8, 1.3)
            px, py = x + rnd.uniform(-0.15, 0.15), y + rnd.uniform(-0.15, 0.15)
            b.cyl('grass', 0.025, 0.015, h, 4, px, py, h / 2)
            if j == 0:
                b.cyl('woodDark', 0.05, 0.05, 0.2, 6, px, py, h - 0.05)
    for k in range(6):   # Seerosen
        a = rnd.uniform(0, TAU); d = rnd.uniform(0.3, 0.75)
        b.cyl('grass', 0.28, 0.28, 0.03, 8, math.cos(a) * RX * d, math.sin(a) * RY * d, 0.1)
        if k % 2 == 0:
            b.ico('pink', 0.09, math.cos(a) * RX * d, math.sin(a) * RY * d, 0.16, sub=1)
    # Teich als flache Scheibe (eigenes Teil „water“: im Spiel mit Wasser-Material, oval skaliert)
    b.part('water', lambda s: s.cyl('oasis', RX, RX, 0.06, 28, 0, 0, 0), 0, 0, 0.06)
    collider(b, 'col_teich', 0, 0, RX * 1.6, RY * 1.6)
    return b


def saeule(b, x, y, h, rnd, broken=False, mat='sandstone'):
    b.box('sandstoneDark', 0.9, 0.9, 0.35, x, y, 0.17, bev=0.06)
    segs = max(1, int(h / 0.7))
    for i in range(segs):
        z = 0.35 + i * 0.7
        top = z + 0.7 > h
        hh = (h - z) if top else 0.68
        if hh <= 0.05:
            break
        b.cyl(mat if i % 2 == 0 else 'sandstoneLight', 0.34, 0.33, hh, 10, x + rnd.uniform(-0.02, 0.02), y, z + hh / 2, bev=0.03)
    if not broken:
        b.box('sandstoneDark', 0.95, 0.95, 0.3, x, y, h + 0.15, bev=0.06)
        b.box('turquoise', 0.5, 0.96, 0.08, x, y, h + 0.05, bev=0)
    else:
        rock(b, 'sandstone', x + 0.1, y, h + 0.05, 0.28, rnd, flat=0.6)


def tempel():
    """Sonnentempel: runder Hof (Boss-Arena, Radius 13), Säulenring, Torfassade im Norden"""
    b = Builder('gs_tempel')
    rnd = random.Random(41)
    R = 13.0
    # Hof: Ringe aus Steinplatten, Sonnenrad-Muster in der Mitte
    b.cyl('sandstoneDark', R + 0.8, R + 0.9, 0.12, 40, 0, 0, 0.0)
    for ring, (r0, col) in enumerate(((R, 'sandstone'), (R * 0.72, 'sandstoneLight'), (R * 0.45, 'sandstone'), (R * 0.2, 'sandstoneLight'))):
        b.cyl(col, r0, r0, 0.06, 36, 0, 0, 0.08 + ring * 0.006)
    for k in range(12):   # Strahlen
        a = k / 12 * TAU
        b.box('turquoise' if k % 3 == 0 else 'sandstoneDark', 0.35, R * 0.5, 0.02, math.cos(a) * R * 0.46, math.sin(a) * R * 0.46, 0.115,
              rz=a - math.pi / 2, bev=0)
    b.cyl('clothSun', R * 0.12, R * 0.12, 0.03, 20, 0, 0, 0.12)
    # Säulenring (Lücke im Süden = Eingang), einige umgestürzt/abgebrochen
    n = 16
    for k in range(n):
        a = k / n * TAU - math.pi / 2       # k=0 → Süden (−Y = vorne)
        if k in (0, 1, n - 1):
            continue
        x, y = math.cos(a) * (R + 0.4), math.sin(a) * (R + 0.4)
        if k in (4, 11):
            # umgestürzte Säule: liegende Trommeln
            for j in range(3):
                b.cyl('sandstone', 0.33, 0.33, 0.66, 10, x + math.cos(a + 1.4) * j * 0.7, y + math.sin(a + 1.4) * j * 0.7, 0.33,
                      rx=math.pi / 2, rz=a + 1.4 + math.pi / 2)
            b.box('sandstoneDark', 0.9, 0.9, 0.35, x, y, 0.17)
            collider(b, f'col_s{k}', x, y, 1.0, 1.0)
            continue
        h = rnd.uniform(3.6, 4.4) if k % 3 else rnd.uniform(1.4, 2.6)
        saeule(b, x, y, h, rnd, broken=(k % 3 == 0))
        collider(b, f'col_s{k}', x, y, 1.0, 1.0)
    # Torfassade im Norden (+Y = hinten): zwei Pylone, Sturz mit Sonnenscheibe, Treppe
    fy = R + 2.6
    for sx in (-4.2, 4.2):
        prism(b, 'sandstone', 0, 6.5, 2.0, 1.6, 4, rnd, 0.0, cx=sx, cy=fy, rz=math.pi / 4)
        for z in (1.6, 3.4, 5.2):
            b.box('turquoise', 2.2, 0.08, 0.16, sx, fy - 1.25, z, bev=0)
        # Skorpion-Relief (stilisiert): Körper, Scheren, Schwanzbogen
        b.push(sx, fy - 1.32, 2.6)
        b.box('sandstoneDark', 0.5, 0.06, 0.9, 0, 0, 0, bev=0.02)
        for s in (-1, 1):
            b.box('sandstoneDark', 0.18, 0.06, 0.55, s * 0.42, 0, 0.55, rx=0, ry=s * 0.5, bev=0)
            b.box('sandstoneDark', 0.28, 0.06, 0.18, s * 0.58, 0, 0.85, bev=0)
            for j in range(3):
                b.box('sandstoneDark', 0.4, 0.05, 0.06, s * 0.35, 0, 0.2 - j * 0.25, ry=s * 0.3, bev=0)
        for j in range(4):
            b.box('sandstoneDark', 0.16, 0.06, 0.24, 0.12 * j, 0, -0.55 - 0.2 * j + 0.05 * j * j, bev=0)
        b.box('glowSunDisc', 0.09, 0.07, 0.09, 0.45, 0, -0.85, bev=0)
        b.pop()
    b.box('sandstoneDark', 11.0, 2.6, 1.2, 0, fy, 6.9, bev=0.1)      # Sturz
    b.box('sandstone', 10.4, 2.2, 0.5, 0, fy, 7.7, bev=0.08)
    b.cyl('sandstoneDark', 1.35, 1.35, 0.3, 24, 0, fy - 1.32, 6.0, rx=math.pi / 2)
    b.cyl('glowSunDisc', 1.0, 1.0, 0.3, 24, 0, fy - 1.42, 6.0, rx=math.pi / 2)
    for k in range(12):
        a = k / 12 * TAU
        b.box('clothSun', 0.12, 0.06, 0.5, math.cos(a) * 1.65, fy - 1.4, 6.0 + math.sin(a) * 1.65, ry=-a, bev=0)
    b.box('ink', 4.6, 1.6, 5.2, 0, fy + 0.3, 2.6, bev=0)              # dunkler Durchgang
    for i in range(4):                                                # Treppe zum Tor
        b.box('sandstoneLight' if i % 2 else 'sandstone', 6.4 - i * 0.4, 0.8, 0.22, 0, fy - 2.2 + i * 0.6, 0.11 + i * 0.2, bev=0.04)
    # Sand weht in den Hof
    for k in range(9):
        a = rnd.uniform(0, TAU); d = rnd.uniform(R * 0.75, R * 1.05)
        sand_drift(b, math.cos(a) * d, math.sin(a) * d, rnd.uniform(0.9, 1.6), rnd)
    # Feuerschalen am Eingang
    for sx in (-3.2, 3.2):
        b.cyl('sandstoneDark', 0.35, 0.2, 1.0, 8, sx, -R - 0.6, 0.5)
        b.cyl('bronze', 0.55, 0.3, 0.35, 10, sx, -R - 0.6, 1.15)
        b.ico('glowEmber', 0.32, sx, -R - 0.6, 1.35, sz=0.6)
        b.empty('fx_fire', sx, -R - 0.6, 1.4, (0.2, 0.2, 0.2))
        collider(b, f'col_f{int(sx > 0)}', sx, -R - 0.6, 0.8, 0.8)
    collider(b, 'col_tor', 0, fy + 0.2, 12.0, 3.0)
    b.empty('fx_boss', 0, 0, 0, (0.4, 0.4, 0.4))
    return b


def ruine_saeulen():
    b = Builder('gs_ruine_saeulen')
    rnd = random.Random(43)
    b.box('sandstoneDark', 7.0, 2.4, 0.25, 0, 0, 0.12, bev=0.08)
    for i, x in enumerate((-2.4, 0, 2.4)):
        saeule(b, x, 0, 4.0 if i < 2 else 2.2, rnd, broken=(i == 2))
        collider(b, f'col_{i}', x, 0, 1.0, 1.0)
    b.box('sandstone', 3.4, 1.0, 0.55, -1.2, 0, 4.45, bev=0.08)      # Querbalken
    b.box('turquoise', 3.0, 1.02, 0.1, -1.2, 0, 4.3, bev=0)
    for j in range(4):   # umgestürzte Säule vorne
        b.cyl('sandstone' if j % 2 else 'sandstoneLight', 0.33, 0.33, 0.66, 10, 1.2 + j * 0.68, -2.2, 0.32, ry=math.pi / 2)
    collider(b, 'col_liegend', 2.2, -2.2, 2.8, 0.7)
    for k in range(5):
        sand_drift(b, rnd.uniform(-3.5, 3.5), rnd.uniform(-2.5, 2.5), rnd.uniform(0.6, 1.0), rnd)
    return b


def ruine_mauer():
    b = Builder('gs_ruine_mauer')
    rnd = random.Random(47)
    # Mauer aus Quadern, oben abgebrochen (Stufenprofil)
    heights = (3.2, 3.0, 2.4, 1.6, 1.1, 0.6)
    for i, h in enumerate(heights):
        x = -3 + i * 1.1
        z = 0
        row = 0
        while z < h:
            hz = 0.55
            b.box('sandstone' if (row + i) % 2 else 'sandstoneLight', 1.06, 0.9, hz - 0.03, x + (0.3 if row % 2 else 0), 0, z + hz / 2, bev=0.05)
            z += hz
            row += 1
    for k in range(6):   # herabgefallene Quader
        b.box('sandstone', 0.9, 0.7, 0.5, rnd.uniform(1, 4), rnd.uniform(-2.2, -0.8), 0.25, rz=rnd.uniform(0, 1), rx=rnd.uniform(-0.2, 0.2), bev=0.05)
    # halb versunkener Steinkopf (freundlich-ernst, mit Sonnenkrone)
    hx, hy = 3.4, 1.2
    b.ico('sandstone', 1.2, hx, hy, 0.5, sx=1.0, sy=0.9, sz=1.15, sub=2)
    b.box('sandstoneDark', 1.4, 1.0, 0.3, hx, hy, 1.55, bev=0.08)
    for k in range(5):
        b.box('turquoise', 0.18, 0.18, 0.5, hx - 0.6 + k * 0.3, hy, 1.85, bev=0.03)
    for s in (-1, 1):
        b.box('sandstoneDark', 0.3, 0.1, 0.12, hx + s * 0.38, hy - 1.05, 0.85, bev=0)   # geschlossene Augen
    b.box('sandstoneDark', 0.16, 0.25, 0.4, hx, hy - 1.12, 0.55, bev=0.03)            # Nase
    b.box('sandstoneDark', 0.5, 0.08, 0.08, hx, hy - 1.02, 0.18, bev=0)               # Mund
    sand_drift(b, hx, hy - 0.5, 1.6, rnd)
    sand_drift(b, -1.2, -0.9, 1.3, rnd)
    collider(b, 'col_mauer', 0, 0, 6.8, 1.0)
    collider(b, 'col_kopf', hx, hy, 2.4, 2.0)
    return b


def ruine_schrein():
    b = Builder('gs_ruine_schrein')
    rnd = random.Random(53)
    for i in range(3):
        b.box('sandstone' if i % 2 else 'sandstoneLight', 4.6 - i * 0.8, 3.6 - i * 0.7, 0.35, 0, 0.3 * i, 0.17 + i * 0.35, bev=0.05)
    b.box('sandstoneDark', 2.0, 1.4, 1.6, 0, 0.9, 1.05 + 0.8, bev=0.1)
    b.cyl('sandstoneDark', 0.75, 0.75, 0.22, 20, 0, 0.18, 2.3, rx=math.pi / 2)
    b.cyl('glowSunDisc', 0.55, 0.55, 0.22, 20, 0, 0.12, 2.3, rx=math.pi / 2)
    b.empty('fx_glow', 0, -0.2, 2.3, (0.25, 0.25, 0.25))
    for s in (-1, 1):
        b.box('sandstone', 0.5, 0.5, 2.6, s * 1.4, 0.9, 1.3, bev=0.06)
        b.box('turquoise', 0.52, 0.52, 0.12, s * 1.4, 0.9, 2.3, bev=0)
    sand_drift(b, 2.0, -1.2, 1.0, rnd)
    collider(b, 'col_schrein', 0, 0.5, 4.6, 2.8)
    return b


# ---------------------------------------------------------------------------
#  Wegstein der Wüste: Obelisken-Tor
# ---------------------------------------------------------------------------
def obelisk():
    b = Builder('obelisk')
    rnd = random.Random(59)
    b.cyl('sandstoneDark', 1.95, 2.05, 0.2, 12, 0, 0, 0.1, bev=0.03)
    b.cyl('sandstone', 1.55, 1.6, 0.14, 12, 0, 0, 0.27, bev=0.02)
    for k in range(12):   # Runenring im Boden
        a = k / 12 * TAU
        b.box('rune', 0.16, 0.06, 0.03, math.cos(a) * 1.75, math.sin(a) * 1.75, 0.21, rz=a, bev=0)
    for sx in (-1.12, 1.12):
        b.box('sandstoneDark', 0.86, 0.86, 0.45, sx, 0, 0.55, bev=0.05)
        z0, z1, w0, w1 = 0.75, 3.05, 0.31, 0.19
        b.hull('sandstone', [(sx + dx * w, dy * w, z) for z, w in ((z0, w0), (z1, w1)) for dx in (-1, 1) for dy in (-1, 1)])
        b.hull('clothSun', [(sx + dx * w1, dy * w1, z1) for dx in (-1, 1) for dy in (-1, 1)] + [(sx, 0, 3.45)])
        # Runen an der Vorderseite (−Y) und Innenseite
        for i in range(5):
            z = 1.05 + i * 0.4
            w = w0 + (w1 - w0) * (z - z0) / (z1 - z0)
            k = (i + (sx > 0)) % 3
            b.box('rune', 0.16 if k else 0.06, 0.03, 0.06 if k else 0.18, sx, -w - 0.012, z, bev=0)
            b.box('rune', 0.03, 0.12, 0.05, sx - math.copysign(w + 0.012, sx), 0, z + 0.1, bev=0)
        b.box('rune', 0.22, 0.03, 0.22, sx, -w0 - 0.01, 0.55, rz=0, bev=0)
    # Sonnenbogen oben (dünn, damit man darunter durchgeht)
    for i in range(7):
        a = math.pi * i / 6
        b.box('sandstoneLight', 0.32, 0.2, 0.22, -math.cos(a) * 1.12, 0, 2.6 + math.sin(a) * 0.55, ry=-(a - math.pi / 2), bev=0.03)
    b.part('crystal', lambda s: (s.ico('rune', 0.26, 0, 0, 0, sx=0.8, sy=0.8, sz=1.3, sub=0)), 0, 0, 1.6)
    for k in range(4):
        sand_drift(b, math.cos(k * 1.7) * 2.1, math.sin(k * 1.7) * 2.1, rnd.uniform(0.5, 0.8), rnd)
    return b


FLORA = [
    lambda: saguaro('gs_saguaro_1', [(1, 1.3, 0.9), (-1, 1.9, 0.7)], 3.2, 61),
    lambda: saguaro('gs_saguaro_2', [(-1, 1.1, 1.1)], 2.5, 67),
    fasskaktus, feigenkaktus, busch, grasbuschel, palme, steppenroller,
    lambda: stein('gs_stein_1', 1, 1.0), lambda: stein('gs_stein_2', 2, 1.6), lambda: stein('gs_stein_3', 3, 0.7),
]
BIG = [
    lambda: tafelberg('gs_tafelberg_1', 71, 6.0, 8.0),
    lambda: tafelberg('gs_tafelberg_2', 73, 4.2, 6.0),
    lambda: tafelberg('gs_tafelberg_3', 79, 8.0, 10.5),
    felsbogen,
]
PLACES = [handelsposten, oase, tempel, ruine_saeulen, ruine_mauer, ruine_schrein]


def export(roots, path):
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in [r, *r.children_recursive]:
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exportiert', path)


if __name__ == '__main__':
    clear()
    roots = [fn().finish() for fn in FLORA + BIG + PLACES]
    export(roots, os.path.join(OUT, 'glutsand.glb'))
    clear()
    export([obelisk().finish()], os.path.join(OUT, 'obelisk.glb'))
