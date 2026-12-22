"""
Bergviertel von Sonnental (Frostzinnen, Schritt 8): drei Häuser für gerettete Leute aus den Bergen,
ihre Gerüste, Innenräume, Deko fürs Viertel und die Orte, an denen die Leute gefangen sind.

  house_berghuette / house_kristall / house_fischer
        fertige Häuser (Tür nach −Y, wie in build_settlement.py)
  interior_berghuette / interior_kristall / interior_fischer
        eingerichtete Innenräume
  bergviertel.glb (Teile per Models.part('bergviertel', name))
        scaffold_berghuette / scaffold_kristall / scaffold_fischer   halb fertige Häuser mit Gerüst
        bv_feuerschale    Feuerschale mit Steinkreis für den Platz
        bv_brennholz      Brennholzstapel mit kleinem Dach
        bv_teich          kleiner Bergteich mit Eisrand
        bv_steg           Holzsteg zum Teich
        bv_mauer          Trockenmauer-Stück mit Schnee (Rand des Viertels)
        bv_wegweiser      Schild „Bergviertel“
        cage_lawine       Felsnische, von einer kleinen Lawine verschüttet (Bergführerin Frieda)
        cage_scholle      zerbrochene Eisscholle im Bergsee (Eisfischer Olaf)
        cage_eisblock     Eisblock in der Kristallhöhle (Kristallschleifer Linus)

Stil: Steinsockel, dunkles Holz, Schindeldächer mit etwas Schnee, Schnitzereien, Feuerschalen.
Aufruf:  python blender/build_bergviertel.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
from build_village import clear, export, OUT
from build_forestlife import seg
from build_frostzinnen import snow_cap, icicles
from build_frostorte import flame_bowl, lantern_post, stone_wall, crystal_cluster
from build_settlement import antlers, woodpile, scaffold, preview as _preview
from build_interiors import (room, back_window, fireplace, table, candle, shelf, bed, rug,
                             counter, wall_map, hanging_lamp, H as IH)

TAU = math.pi * 2


# ---------------------------------------------------------------------------
#  Bausteine im Bergstil
# ---------------------------------------------------------------------------
def stone_base(b, W, D, h=1.0):
    """Hoher Steinsockel aus Bruchsteinen"""
    rnd = random.Random(int(W * 31 + D * 7))
    b.box('rockColdDark', W + 0.4, D + 0.4, h, 0, 0, h / 2, bev=0.08)
    for side, L in (('front', W), ('back', W), ('left', D), ('right', D)):
        for i in range(int(L * h * 2.2)):
            u = rnd.uniform(-L / 2 + 0.25, L / 2 - 0.25)
            z = rnd.uniform(0.15, h - 0.15)
            face(b, W + 0.4, D + 0.4, side, u, z)
            b.box(rnd.choice(['rockCold', 'rockColdLight', 'rockCold', 'stone']), rnd.uniform(0.32, 0.6), 0.1, rnd.uniform(0.18, 0.3), 0, -0.02, 0, bev=0.04)
            b.pop()


def log_walls(b, W, D, H, z0):
    """Blockbohlen-Wände aus dunklem Holz mit überstehenden Ecken"""
    n = int(H / 0.26)
    for i in range(n):
        z = z0 + 0.13 + i * 0.26
        mat = 'woodAlpineDark' if i % 2 else 'woodWalnut'
        for sy in (-1, 1):
            b.box(mat, W + (0.36 if i % 2 else 0.06), 0.24, 0.25, 0, sy * D / 2, z, bev=0.05)
        for sx in (-1, 1):
            b.box(mat, 0.24, D + (0.06 if i % 2 else 0.36), 0.25, sx * W / 2, 0, z, bev=0.05)
    b.box('woodAlpineDark', W - 0.1, D - 0.1, H, 0, 0, z0 + H / 2, bev=0)   # Füllung innen


def shingle_roof(b, W, D, zt, rh, over=0.55, snow=0.6):
    """Satteldach mit Holzschindeln (Reihen), etwas Schnee obenauf, geschnitzte Windbretter"""
    ang = math.atan2(rh, D / 2)
    half = D / 2 + over
    L = half / math.cos(ang)
    rows = max(4, int(L / 0.32))
    for sy in (-1, 1):
        for r in range(rows):
            t = (r + 0.5) / rows
            y = sy * half * (1 - t)
            z = zt + rh - math.tan(ang) * half * (1 - t) + 0.1
            b.push(0, y, z, rx=-sy * ang)
            b.box('shingle' if r % 2 else 'woodAlpine', W + over * 2 + (r % 2) * 0.06, L / rows + 0.07, 0.11, 0, 0, 0, rx=sy * 0.06, bev=0.03)
            b.pop()
        # Schnee als dünne Decke auf dem oberen Teil
        if snow:
            k = snow
            b.push(0, sy * half * (1 - k) / 2 * 0.9, zt + rh - math.tan(ang) * half * (1 - k) / 2 * 0.9 + 0.24, rx=-sy * ang)
            b.box('snow', W + over * 2 - 0.2, L * k, 0.16, 0, 0, 0, bev=0.07)
            b.pop()
    b.box('woodAlpineDark', W + over * 2 + 0.2, 0.26, 0.22, 0, 0, zt + rh + 0.2, bev=0.05)   # First
    if snow:
        snow_cap(b, 0, 0, zt + rh + 0.3, 0.35, 0.14, sx=(W + over * 2) / 0.7, sy=0.8)
    # Giebel: Holz, geschnitzte Windbretter mit Zacken, Sonnen-Schnitzerei
    for sx in (-1, 1):
        x = sx * (W / 2 + 0.05)
        b.hull('woodAlpine', [(x - 0.06, -D / 2, zt), (x - 0.06, D / 2, zt), (x - 0.06, 0, zt + rh),
                              (x + 0.06, -D / 2, zt), (x + 0.06, D / 2, zt), (x + 0.06, 0, zt + rh)])
        for sy in (-1, 1):
            b.push(x + sx * (over * 0.9 + 0.02), sy * half / 2, zt + rh / 2 - math.tan(ang) * over / 2 + 0.05, rx=-sy * ang)
            b.box('woodAlpineDark', 0.08, L + 0.1, 0.24, 0, 0, -0.05, bev=0.02)
            for k in range(int(L / 0.3)):
                b.cyl('woodAlpineDark', 0.07, 0.07, 0.08, 6, 0, -L / 2 + 0.15 + k * 0.3, -0.2, ry=math.pi / 2)
            b.pop()
        # geschnitzte Sonne im Giebel
        b.cyl('woodWalnut', 0.34, 0.34, 0.06, 12, x + sx * 0.07, 0, zt + rh * 0.45, ry=math.pi / 2)
        for k in range(8):
            a = k / 8 * TAU
            b.box('woodWalnut', 0.06, 0.08, 0.2, x + sx * 0.08, math.cos(a) * 0.46, zt + rh * 0.45 + math.sin(a) * 0.46, rx=a + math.pi / 2, bev=0)
        b.cyl('amber', 0.12, 0.12, 0.07, 10, x + sx * 0.1, 0, zt + rh * 0.45, ry=math.pi / 2)


def alp_window(b, side, W, D, u, z, w=0.8, h=0.85, flowers=True, shutter='roofRed'):
    """Fenster mit Läden (Herzchen geschnitzt) und Blumenkasten"""
    face(b, W, D, side, u, z)
    b.box('woodAlpineDark', w + 0.22, 0.14, h + 0.22, 0, -0.08, 0, bev=0.02)
    b.box('glowWindow', w, 0.1, h, 0, -0.12, 0, bev=0)
    b.box('woodAlpineDark', 0.06, 0.06, h, 0, -0.18, 0, bev=0)
    b.box('woodAlpineDark', w, 0.06, 0.06, 0, -0.18, 0, bev=0)
    for sx in (-1, 1):
        b.box(shutter, w / 2, 0.06, h + 0.1, sx * (w * 0.75 + 0.14), -0.16, 0, bev=0.02)
        b.cyl('woodAlpineDark', 0.06, 0.06, 0.07, 8, sx * (w * 0.75 + 0.14), -0.2, h * 0.2, rx=math.pi / 2)
    if flowers:
        b.box('woodAlpine', w + 0.3, 0.26, 0.2, 0, -0.26, -h / 2 - 0.1, bev=0.03)
        for k in range(5):
            b.ico('roofRed' if k % 2 else 'pink', 0.09, -w / 2 + k * w / 4, -0.28, -h / 2 + 0.06)
            b.ico('leaf', 0.08, -w / 2 + k * w / 4 + 0.08, -0.25, -h / 2 + 0.02, sz=0.7)
    b.empty('fx_window', 0, -0.6, 0)
    b.pop()


def skis(b, x, y, z0=0.0, rz=0.0):
    """Zwei Holzski und Stöcke an die Wand gelehnt"""
    b.push(x, y, z0, rz=rz)
    for k, dx in enumerate((-0.16, 0.16)):
        b.box('woodOak', 0.11, 0.04, 1.7, dx, -0.1, 0.85, rx=0.15, bev=0.01)
        b.box('woodOak', 0.11, 0.18, 0.04, dx, -0.22, 1.68, rx=0.9, bev=0.01)
        b.box('roofRed', 0.12, 0.05, 0.12, dx, -0.15, 0.7, rx=0.15, bev=0)
    for dx in (0.42, 0.52):
        b.cyl('woodAlpineDark', 0.015, 0.015, 1.3, 5, dx, -0.1, 0.65, rx=0.12)
        b.cyl('leatherNut', 0.07, 0.07, 0.02, 8, dx, -0.04, 0.12)
    b.pop()


def rope_coil(b, x, y, z, s=1.0):
    for k in range(3):
        b.cyl('hemp', 0.18 * s - k * 0.01, 0.18 * s - k * 0.01, 0.05, 12, x, y, z + k * 0.05, rx=0)
    b.cyl('ink', 0.1 * s, 0.1 * s, 0.17, 10, x, y, z + 0.06)


def net(b, x0, x1, z0, z1, y, rz=0.0):
    """Fischernetz zwischen zwei Stangen (Gitter aus dünnen Schnüren)"""
    b.push(0, 0, 0, rz=rz)
    nx, nz = int(abs(x1 - x0) / 0.18), int(abs(z1 - z0) / 0.18)
    for i in range(nx + 1):
        x = x0 + (x1 - x0) * i / nx
        sag = math.sin(i / nx * math.pi) * 0.1
        b.box('hemp', 0.015, 0.015, abs(z1 - z0) - sag, x, y, (z0 + z1) / 2 + sag / 2, bev=0)
    for j in range(nz + 1):
        z = z0 + (z1 - z0) * j / nz
        b.box('hemp', abs(x1 - x0), 0.015, 0.015, (x0 + x1) / 2, y, z, bev=0)
    for k in range(4):   # Korken
        b.cyl('woodOak', 0.05, 0.05, 0.08, 6, x0 + (x1 - x0) * (k + 0.5) / 4, y, z1, rx=math.pi / 2)
    b.pop()


def dried_fish(b, x, y, z, n=4, rz=0.0):
    b.push(x, y, z, rz=rz)
    b.cyl('woodAlpineDark', 0.025, 0.025, n * 0.28 + 0.2, 5, 0, 0, 0, ry=math.pi / 2)
    for k in range(n):
        fx = -n * 0.14 + 0.14 + k * 0.28
        b.ico('leatherChestnut' if k % 2 else 'amber', 0.07, fx, 0, -0.2, sx=0.45, sy=0.25, sz=2.0, sub=1)
        b.cyl('leatherChestnut', 0.0, 0.07, 0.1, 4, fx, 0, -0.38, rx=math.pi)
    b.pop()


def grind_wheel(b, x, y, rz=0.0):
    """Schleifrad auf Holzbock mit Tretpedal und Wassertrog"""
    b.push(x, y, 0, rz=rz)
    for sx in (-1, 1):
        seg(b, 'woodAlpineDark', (sx * 0.35, -0.3, 0), (sx * 0.3, 0, 0.95), 0.05, 0.05, 5)
        seg(b, 'woodAlpineDark', (sx * 0.35, 0.3, 0), (sx * 0.3, 0, 0.95), 0.05, 0.05, 5)
    b.cyl('iron', 0.03, 0.03, 0.8, 6, 0, 0, 0.95, ry=math.pi / 2)
    b.cyl('rockColdLight', 0.42, 0.42, 0.16, 16, 0, 0, 0.95, ry=math.pi / 2, bev=0.02)
    b.cyl('rockCold', 0.3, 0.3, 0.17, 12, 0, 0, 0.95, ry=math.pi / 2)
    b.box('woodWeathered', 0.5, 0.55, 0.28, 0, 0, 0.14, bev=0.03)     # Trog
    b.box('water', 0.42, 0.47, 0.04, 0, 0, 0.27, bev=0)
    b.box('woodAlpine', 0.12, 0.6, 0.04, 0.5, -0.2, 0.08, rx=0.25, bev=0.01)   # Pedal
    b.pop()


def crystal_shelf(b, x, y, w=1.6, rz=0.0, rows=3, seed=1):
    """Offenes Regal mit Kristallen in vier Elementfarben"""
    rnd = random.Random(seed)
    cols = ['glowRoofOrange', 'glowCrystalIce', 'glowGold', 'glowLeaf']
    b.push(x, y, 0, rz=rz)
    for sx in (-1, 1):
        b.box('woodAlpineDark', 0.08, 0.36, 1.85, sx * w / 2, 0, 0.92, bev=0.02)
    for r in range(rows):
        z = 0.45 + r * 0.55
        b.box('woodAlpine', w, 0.38, 0.06, 0, 0, z, bev=0.02)
        for k in range(4):
            cx = -w / 2 + 0.25 + k * (w - 0.5) / 3
            crystal_cluster(b, cx, rnd.uniform(-0.05, 0.05), z + 0.03, 0.22, rnd, cols[(k + r) % 4], n=3)
    b.box('woodAlpineDark', w + 0.1, 0.4, 0.06, 0, 0, 0.45 + rows * 0.55, bev=0.02)
    b.pop()


# ---------------------------------------------------------------------------
#  Fertige Häuser
# ---------------------------------------------------------------------------
def berghuette():
    """Berghütte der Bergführerin: Steinsockel, Blockwände, Schindeldach, Geweih und Ski an der Wand"""
    b = Builder('house_berghuette')
    W, D, base, Hh = 7.2, 5.6, 0.9, 2.7
    rnd = random.Random(201)
    stone_base(b, W, D, base)
    log_walls(b, W, D, Hh, base)
    zt = base + Hh
    shingle_roof(b, W, D, zt, 2.0, over=0.6, snow=0.35)
    icicles(b, -W / 2 - 0.5, W / 2 + 0.5, -(D / 2 + 0.62), zt - 0.05, rnd, L=(0.12, 0.35))
    # Treppe zur Tür (Tür im Sockel-Niveau)
    du = 0.9
    for k in range(4):
        b.box('rockCold', 1.5, 0.36, 0.25, du, -D / 2 - 0.42 - (3 - k) * 0.3, 0.125 + k * 0.25 - 0.0, bev=0.04)
        b.box('rockColdLight', 1.5, 0.34, 0.03, du, -D / 2 - 0.42 - (3 - k) * 0.3, 0.25 + k * 0.25, bev=0)
    b.box('woodAlpine', 1.7, 0.9, 0.1, du, -D / 2 - 0.25, base - 0.02, bev=0.02)
    door(b, 'front', W, D, u=du, z0=base, col='woodWalnut', w=1.0, h=1.9)
    antlers(b, du, -D / 2 - 0.14, base + 2.42, 1.15)
    alp_window(b, 'front', W, D, -1.9, base + 1.15)
    alp_window(b, 'left', W, D, 0.4, base + 1.15)
    alp_window(b, 'right', W, D, -0.6, base + 1.15)
    skis(b, -0.55, -D / 2 - 0.2, base, rz=0.0)
    lantern(b, 'front', W, D, 2.0, base + 2.1)
    chimney(b, -2.2, 1.0, zt + 0.8, 2.2, mat='rockCold')
    snow_cap(b, -2.2, 1.0, zt + 3.05, 0.4, 0.14)
    b.empty('fx_smoke', -2.2, 1.0, zt + 3.2)
    # Holzstapel unter Vordach an der rechten Seite
    woodpile(b, W / 2 + 0.75, 0.6, 4, rz=math.pi / 2)
    b.box('shingle', 1.3, 2.4, 0.08, W / 2 + 0.8, 0.6, 1.55, ry=-0.3, bev=0.02)
    b.box('snow', 1.1, 2.2, 0.1, W / 2 + 0.82, 0.6, 1.64, ry=-0.3, bev=0.04)
    for k in (-1, 1):
        b.cyl('woodAlpineDark', 0.05, 0.05, 1.3, 5, W / 2 + 1.35, 0.6 + k * 1.05, 0.65)
    # Bank vor dem Haus + Seil
    b.box('woodAlpine', 1.5, 0.42, 0.08, -1.9, -D / 2 - 0.55, 0.45, bev=0.02)
    for x in (-2.5, -1.3):
        b.box('woodAlpineDark', 0.1, 0.36, 0.42, x, -D / 2 - 0.55, 0.21, bev=0.01)
    rope_coil(b, -2.9, -D / 2 - 0.5, 0.0)
    b.box('woodAlpine', 0.5, 0.06, 0.65, -W / 2 - 0.3, -1.2, 0.33, ry=0.25, bev=0.02)    # Wegschild-Brett „Gipfel“
    b.box('roofRed', 0.42, 0.07, 0.12, -W / 2 - 0.33, -1.2, 0.48, ry=0.25, bev=0)
    for (x, y) in ((-W / 2 - 0.6, 1.4), (W / 2 + 0.4, -D / 2 - 0.4)):
        snow_cap(b, x, y, 0.02, 0.6, 0.22, mat='snowShade')
    collider(b, 'col_main', 0, 0, W + 0.5, D + 0.5)
    collider(b, 'col_stairs_l', du - 0.85, -D / 2 - 0.9, 0.3, 1.3)
    collider(b, 'col_stairs_r', du + 0.85, -D / 2 - 0.9, 0.3, 1.3)
    collider(b, 'col_pile', W / 2 + 0.8, 0.6, 1.3, 2.4)
    return b


def kristall():
    """Kristallwerkstatt: Steinsockel, dunkles Holz, Glasdach über der Werkstatt, Schleifrad, Kristallregale"""
    b = Builder('house_kristall')
    W, D, base, Hh = 7.0, 5.4, 0.5, 2.6
    rnd = random.Random(203)
    stone_base(b, W, D, base)
    # Linker Teil: Blockhaus mit Schindeldach
    b.push(-W / 4, 0, 0)
    log_walls(b, W / 2, D, Hh, base)
    shingle_roof(b, W / 2, D, base + Hh, 1.7, over=0.45, snow=0.35)
    b.pop()
    # Rechter Teil: Werkstatt mit Glasdach (Pultdach) und Glaswänden über Brüstung
    gx = W / 4
    for cx in (-1, 1):
        for cy in (-1, 1):
            b.box('woodAlpineDark', 0.16, 0.16, Hh + (0.5 if cy > 0 else 0), gx + cx * (W / 4 - 0.08), cy * (D / 2 - 0.08), base + (Hh + (0.5 if cy > 0 else 0)) / 2, bev=0.02)
    b.box('rockCold', W / 2, D, 0.8, gx, 0, base + 0.4, bev=0.05)       # Brüstung
    for side in (-1, 1):
        b.box('water', W / 2 - 0.2, 0.05, Hh - 0.85, gx, side * (D / 2 - 0.08), base + 0.8 + (Hh - 0.8) / 2, bev=0)
    b.box('water', 0.05, D - 0.2, Hh - 0.8, gx + W / 4 - 0.08, 0, base + 0.8 + (Hh - 0.8) / 2, bev=0)
    for k in range(3):
        b.box('woodAlpineDark', 0.07, 0.08, Hh - 0.8, gx - W / 4 + (k + 1) * W / 8, -D / 2 + 0.06, base + 0.8 + (Hh - 0.8) / 2, bev=0)
    ang = math.atan2(0.5, D)
    b.push(gx, 0, base + Hh + 0.25, rx=-ang)
    b.box('water', W / 2 + 0.1, D / math.cos(ang) + 0.3, 0.05, 0, 0, 0.02, bev=0)
    for k in range(5):
        b.box('woodAlpineDark', 0.07, D / math.cos(ang) + 0.3, 0.09, -W / 4 + k * W / 8, 0, 0.05, bev=0)
    b.pop()
    # Kristalle in der Werkstatt (leuchten durchs Glas)
    for k in range(4):
        crystal_cluster(b, gx - 1.0 + k * 0.65, 0.8, base + 0.82, 0.3, rnd, ['glowRoofOrange', 'glowCrystalIce', 'glowGold', 'glowLeaf'][k], n=4)
    b.box('woodAlpine', 2.6, 0.7, 0.08, gx, 0.8, base + 0.8, bev=0.02)
    b.empty('fx_light', gx, 0, base + 1.6)
    door(b, 'front', W, D, u=-W / 4 + 0.4, z0=base, col='woodWalnut', w=1.0, h=1.9)
    for k in range(2):
        b.box('rockCold', 1.4, 0.36, 0.25, -W / 4 + 0.4, -D / 2 - 0.4 - (1 - k) * 0.3, 0.125 + k * 0.25, bev=0.04)
    alp_window(b, 'left', W, D, 0.3, base + 1.3, shutter='roofPurple')
    lantern(b, 'front', W, D, -W / 4 - 0.9, base + 2.0)
    chimney(b, -W / 2 + 0.7, 1.2, base + Hh + 0.6, 1.9, mat='rockCold')
    b.empty('fx_smoke', -W / 2 + 0.7, 1.2, base + Hh + 2.6)
    # Kristall-Schild über der Tür (geschnitzte Raute)
    b.box('woodAlpine', 0.9, 0.06, 0.4, -W / 4 + 0.4, -D / 2 - 0.16, base + 2.25, bev=0.02)
    b.ico('glowCrystalDeep', 0.16, -W / 4 + 0.4, -D / 2 - 0.22, base + 2.25, sx=0.7, sy=0.4, sz=1.3, sub=0)
    # Vor der Werkstatt: Schleifrad unter kleinem Vordach, Kristallregal, Rohkristalle in Kisten
    grind_wheel(b, gx + 0.6, -D / 2 - 1.2, rz=0.0)
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.05, 0.06, 2.1, 5, gx + 0.6 + sx * 0.85, -D / 2 - 1.85, 1.05)
    b.box('shingle', 2.2, 1.6, 0.08, gx + 0.6, -D / 2 - 1.15, 2.15, rx=0.25, bev=0.02)
    b.box('snow', 1.6, 0.6, 0.08, gx + 0.6, -D / 2 - 0.85, 2.27, rx=0.25, bev=0.03)
    crystal_shelf(b, W / 2 + 0.55, -0.4, w=1.6, rz=math.pi / 2, seed=7)
    for k in range(2):
        crate(b, -W / 2 - 0.55, -1.3 + k * 0.85, 0, 0.6, rz=rnd.uniform(-0.2, 0.2))
        crystal_cluster(b, -W / 2 - 0.55, -1.3 + k * 0.85, 0.6, 0.28, rnd, 'glowCrystalIce' if k else 'glowCrystalDeep', n=4)
    snow_cap(b, -W / 2 - 0.4, 1.6, 0.02, 0.55, 0.2, mat='snowShade')
    collider(b, 'col_main', 0, 0, W + 0.4, D + 0.4)
    collider(b, 'col_wheel', gx + 0.6, -D / 2 - 1.25, 1.2, 0.9)
    collider(b, 'col_shelf', W / 2 + 0.55, -0.4, 0.5, 1.7)
    collider(b, 'col_crates', -W / 2 - 0.55, -0.9, 0.8, 1.7)
    return b


def fischer():
    """Fischerhütte: kleine Holzhütte auf Steinen, Netze, Räucherofen, Fischgestell"""
    b = Builder('house_fischer')
    W, D, base, Hh = 6.0, 4.8, 0.45, 2.3
    rnd = random.Random(205)
    # Pfähle/Steine statt Sockel
    b.box('rockColdDark', W + 0.3, D + 0.3, base, 0, 0, base / 2, bev=0.06)
    for cx in (-1, 0, 1):
        for cy in (-1, 1):
            b.ico('rockCold', 0.3, cx * W / 2.2, cy * D / 2.1, 0.12, sz=0.7, sub=1)
    # Bretterwände (senkrecht), blau-grau verwittert
    walls(b, W, D, Hh, base, 'planks', 'woodWeathered')
    shingle_roof(b, W, D, base + Hh, 1.6, over=0.5, snow=0.35)
    icicles(b, -W / 2 - 0.4, W / 2 + 0.4, -(D / 2 + 0.52), base + Hh - 0.02, rnd, L=(0.1, 0.3))
    door(b, 'front', W, D, u=-1.2, z0=base, col='roofBlue', w=0.95, h=1.85)
    alp_window(b, 'front', W, D, 1.2, base + 1.2, shutter='roofBlue', flowers=False)
    alp_window(b, 'right', W, D, 0.0, base + 1.2, shutter='roofBlue', flowers=False)
    # Rettungsring + Paddel an der Wand
    b.cyl('roofRed', 0.32, 0.32, 0.08, 14, 0.0, -D / 2 - 0.08, base + 1.55, rx=math.pi / 2)
    b.cyl('woodWeathered', 0.2, 0.2, 0.1, 12, 0.0, -D / 2 - 0.1, base + 1.55, rx=math.pi / 2)
    b.box('woodAlpine', 0.12, 0.05, 1.6, -W / 2 + 0.35, -D / 2 - 0.12, base + 0.85, ry=0.12, bev=0.01)
    b.box('woodAlpine', 0.25, 0.05, 0.5, -W / 2 + 0.25, -D / 2 - 0.12, base + 0.2, ry=0.12, bev=0.02)
    # Netze zwischen zwei Stangen links neben der Hütte
    for y in (-1.4, 1.2):
        b.cyl('woodAlpineDark', 0.05, 0.06, 2.0, 5, -W / 2 - 1.0, y, 1.0)
    b.push(-W / 2 - 1.0, 0, 0, rz=math.pi / 2)
    net(b, -1.4, 1.2, 0.35, 1.85, 0.0)
    b.pop()
    # Räucherofen (Stein mit Holztür und Rauchrohr) rechts
    rx, ry = W / 2 + 1.0, -0.6
    b.box('rockCold', 1.0, 1.0, 1.2, rx, ry, 0.6, bev=0.08)
    b.box('woodAlpineDark', 0.6, 0.06, 0.6, rx, ry - 0.52, 0.65, bev=0.02)
    b.box('iron', 0.08, 0.04, 0.08, rx + 0.2, ry - 0.56, 0.65, bev=0)
    b.cyl('rockColdDark', 0.18, 0.15, 1.2, 8, rx, ry + 0.2, 1.75)
    b.cyl('glowEmber', 0.1, 0.1, 0.03, 8, rx, ry - 0.53, 0.25)
    snow_cap(b, rx, ry, 1.23, 0.5, 0.12, sx=1.0)
    b.empty('fx_smoke', rx, ry + 0.2, 2.4)
    # Fischgestell vor dem Haus
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.04, 0.05, 1.7, 5, 1.6 + sx * 0.8, -D / 2 - 1.3, 0.85)
    dried_fish(b, 1.6, -D / 2 - 1.3, 1.62, n=5)
    # Fässer, Eimer, Kisten
    barrel(b, W / 2 + 0.6, 1.4, 0, 0.85)
    snow_cap(b, W / 2 + 0.6, 1.4, 0.88, 0.3, 0.08)
    b.cyl('woodWeathered', 0.24, 0.2, 0.32, 8, -2.4, -D / 2 - 0.8, 0.16)
    b.cyl('iceDeep', 0.2, 0.2, 0.03, 8, -2.4, -D / 2 - 0.8, 0.31)
    crate(b, -W / 2 - 0.4, -D / 2 - 0.5, 0, 0.55, rz=0.3)
    rope_coil(b, -W / 2 - 0.4, -D / 2 - 0.5, 0.55, 0.8)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_net', -W / 2 - 1.0, -0.1, 0.4, 2.8)
    collider(b, 'col_smoker', rx, ry, 1.1, 1.1)
    collider(b, 'col_rack', 1.6, -D / 2 - 1.3, 1.8, 0.4)
    return b


HOUSES = {
    'house_berghuette': berghuette,
    'house_kristall': kristall,
    'house_fischer': fischer,
}


# ---------------------------------------------------------------------------
#  Kleinteile (bergviertel.glb)
# ---------------------------------------------------------------------------
def bv_feuerschale():
    b = Builder('bv_feuerschale')
    flame_bowl(b, 0, 0, 0, 1.3)
    rnd = random.Random(211)
    for k in range(10):
        a = k / 10 * TAU
        b.ico('rockCold' if k % 2 else 'rockColdLight', 0.2, math.cos(a) * 1.05, math.sin(a) * 1.05, 0.06, sz=0.6, sub=0, rz=rnd.uniform(0, 3))
    for k in range(3):   # Baumstamm-Bänke
        a = k / 3 * TAU + 0.5
        b.push(math.cos(a) * 2.4, math.sin(a) * 2.4, 0, rz=a + math.pi / 2)
        b.cyl('woodWalnut', 0.22, 0.22, 1.5, 9, 0, 0, 0.22, ry=math.pi / 2)
        b.box('woodAlpine', 1.4, 0.3, 0.05, 0, 0, 0.42, bev=0.02)
        b.box('snow', 1.0, 0.24, 0.05, 0.15, 0, 0.46, bev=0.02)
        b.pop()
    collider(b, 'col_main', 0, 0, 1.2, 1.2)
    return b


def bv_brennholz():
    b = Builder('bv_brennholz')
    woodpile(b, 0, 0, 4)
    woodpile(b, 0, 0.35, 3)
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.05, 0.05, 1.6, 5, sx * 0.85, -0.3, 0.8)
        b.cyl('woodAlpineDark', 0.05, 0.05, 1.8, 5, sx * 0.85, 0.65, 0.9)
    b.box('shingle', 2.1, 1.4, 0.08, 0, 0.18, 1.82, rx=-0.15, bev=0.02)
    b.box('snow', 1.9, 1.2, 0.12, 0, 0.18, 1.92, rx=-0.15, bev=0.05)
    b.box('woodWeathered', 0.5, 0.5, 0.35, 1.25, -0.4, 0.17, bev=0.04)    # Hackklotz
    b.box('woodAlpineDark', 0.05, 0.05, 0.6, 1.25, -0.4, 0.55, ry=0.4, bev=0)
    b.box('iron', 0.18, 0.05, 0.12, 1.37, -0.4, 0.8, ry=0.4, bev=0.01)
    collider(b, 'col_main', 0.2, 0.15, 2.4, 1.2)
    return b


def bv_teich():
    """Kleiner Bergteich (Ø ≈ 8 m) mit Eisrand, Steinen und Schilf; Mitte offenes Wasser"""
    b = Builder('bv_teich')
    rnd = random.Random(213)
    R = 4.0
    b.cyl('snow', R + 0.6, R + 0.8, 0.08, 24, 0, 0, 0.02)
    b.cyl('ice', R, R, 0.06, 24, 0, 0, 0.07)
    b.cyl('iceLight', R * 0.92, R * 0.92, 0.065, 22, 0.2, -0.1, 0.075)
    b.cyl('water', R * 0.62, R * 0.62, 0.07, 20, -0.3, 0.3, 0.08)
    b.cyl('waterDeep', R * 0.4, R * 0.4, 0.072, 18, -0.4, 0.4, 0.085)
    for k in range(5):   # Eisschollen am Rand des offenen Wassers
        a = k / 5 * TAU + 0.3
        b.box('iceLight', rnd.uniform(0.4, 0.8), rnd.uniform(0.3, 0.6), 0.06, -0.3 + math.cos(a) * R * 0.55, 0.3 + math.sin(a) * R * 0.55, 0.1, rz=rnd.uniform(0, 3), bev=0.03)
    for k in range(14):  # Steine am Ufer
        a = k / 14 * TAU + rnd.uniform(-0.15, 0.15)
        if 4.6 < a < 5.6:
            continue   # Lücke für den Steg (Süden)
        r = R + rnd.uniform(0.3, 0.8)
        b.ico(rnd.choice(['rockCold', 'rockColdDark', 'rockColdLight']), rnd.uniform(0.25, 0.55), math.cos(a) * r, math.sin(a) * r, 0.1, sz=0.6, sub=1, rz=rnd.uniform(0, 6))
        if k % 3 == 0:
            snow_cap(b, math.cos(a) * r, math.sin(a) * r, 0.32, 0.3, 0.1)
    for k in range(9):   # Schilf
        a = 1.0 + k * 0.18
        x, y = math.cos(a) * (R - 0.2), math.sin(a) * (R - 0.2)
        for j in range(3):
            seg(b, 'dryGrass', (x + j * 0.08, y, 0.05), (x + j * 0.1 + 0.05, y + 0.05, 0.7 + j * 0.12), 0.02, 0.01, 3)
    b.empty('fx_water', -0.3, 0.3, 0.1)
    return b


def bv_steg():
    """Holzsteg (≈ 5 m) auf Pfählen, mit Pfosten und Laterne"""
    b = Builder('bv_steg')
    L = 5.0
    for k in range(int(L / 0.3)):
        y = -L / 2 + 0.15 + k * 0.3
        b.box('woodAlpine' if k % 3 else 'woodWeathered', 1.3, 0.27, 0.07, 0, y, 0.35, rz=random.Random(k).uniform(-0.03, 0.03), bev=0.015)
    for sy in (-1, 1):
        b.box('woodAlpineDark', 0.1, L, 0.12, sy * 0.55, 0, 0.26, bev=0.01)
    for k in range(4):
        y = -L / 2 + 0.3 + k * (L - 0.6) / 3
        for sx in (-1, 1):
            b.cyl('woodAlpineDark', 0.08, 0.08, 0.9, 6, sx * 0.6, y, 0.25)
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.07, 0.07, 1.2, 6, sx * 0.62, L / 2 - 0.2, 0.75)
        snow_cap(b, sx * 0.62, L / 2 - 0.2, 1.36, 0.1, 0.06)
    lantern_post(b, 0.7, -L / 2 + 0.4, h=1.7)
    b.box('snow', 1.1, 1.0, 0.04, -0.1, -L / 2 + 1.2, 0.4, bev=0.02)
    dried_fish(b, 0.0, L / 2 - 0.2, 1.2, n=3)
    b.empty('fx_spot', 0, L / 2 - 0.6, 0.4)
    return b


def bv_mauer():
    b = Builder('bv_mauer')
    stone_wall(b, -1.6, 0, 1.6, 0, 0.75, random.Random(217), th=0.55)
    collider(b, 'col_main', 0, 0, 3.2, 0.6)
    return b


def bv_wegweiser():
    """Geschnitztes Tor-Schild „Bergviertel“ auf zwei Pfosten"""
    b = Builder('bv_wegweiser')
    for sx in (-1, 1):
        b.cyl('woodAlpineDark', 0.09, 0.1, 2.6, 6, sx * 1.1, 0, 1.3)
        snow_cap(b, sx * 1.1, 0, 2.62, 0.12, 0.08)
    b.box('woodAlpine', 2.5, 0.1, 0.5, 0, -0.02, 2.2, bev=0.03)
    b.box('woodWalnut', 2.3, 0.08, 0.38, 0, -0.06, 2.2, bev=0.01)
    from build_settlement import text
    text(b, 'cream', 'BERGVIERTEL', 0.2, 0, -0.11, 2.17, depth=0.015)
    b.box('snow', 2.4, 0.16, 0.08, 0, 0, 2.48, bev=0.03)
    antlers(b, 0, -0.08, 2.75, 0.8)
    collider(b, 'col_l', -1.1, 0, 0.3, 0.3)
    collider(b, 'col_r', 1.1, 0, 0.3, 0.3)
    return b


def cage_lawine():
    """Felsnische, vor der eine kleine Lawine liegt (Schnee wird beim Befreien weggeschaufelt)"""
    b = Builder('cage_lawine')
    rnd = random.Random(221)
    # Felswand hinten und seitlich (Nische nach −Y offen)
    for k in range(9):
        a = math.pi * (0.05 + k / 8 * 0.9)
        r = 2.0
        b.ico('rockCold' if k % 2 else 'rockColdDark', 0.9, math.cos(a) * r, math.sin(a) * r * 0.9, 1.0 + rnd.uniform(0, 0.8), sx=1.0, sy=0.8, sz=1.7, sub=1, rz=rnd.uniform(0, 6))
    b.ico('rockColdDark', 1.8, 0, 1.6, 2.6, sx=1.4, sy=0.7, sz=0.6, sub=1)     # Überhang
    snow_cap(b, 0, 1.3, 3.5, 1.8, 0.5, sx=1.3)
    b.box('night', 1.6, 0.4, 2.0, 0, 1.0, 1.0, bev=0.2)
    # Lawinenkegel vor der Nische (eigenes Teil)
    def snow(s):
        s.ico('snow', 1.4, 0, 0, 0.6, sx=1.3, sy=0.9, sz=0.75, sub=2)
        s.ico('snowShade', 0.8, -0.8, -0.3, 0.4, sz=0.7, sub=1)
        s.ico('snow', 0.7, 0.9, -0.4, 0.35, sz=0.6, sub=1)
        for k in range(5):
            s.ico('rockCold', rnd.uniform(0.15, 0.3), rnd.uniform(-1.2, 1.2), rnd.uniform(-0.9, 0.2), 0.9 + rnd.uniform(-0.3, 0.3), sz=0.7, sub=0)
    b.part('cage_snow', snow, 0, -0.2, 0)
    # Schaufel steckt im Schnee, ein Rucksack daneben
    b.box('woodAlpineDark', 0.05, 0.05, 1.1, 1.6, -1.0, 0.55, ry=0.3, bev=0)
    b.box('iron', 0.24, 0.04, 0.3, 1.45, -1.0, 0.05, ry=0.3, bev=0.01)
    b.box('leatherChestnut', 0.45, 0.3, 0.55, -1.7, -1.1, 0.28, rz=0.3, bev=0.08)
    b.cyl('hemp', 0.14, 0.14, 0.3, 10, -1.7, -1.2, 0.62, ry=math.pi / 2, rz=0.3)
    collider(b, 'col_main', 0, 0.9, 3.6, 1.8)
    return b


def cage_scholle():
    """Zerbrochene Eisscholle: Olaf sitzt mitten im Bergsee, rundherum offenes Wasser"""
    b = Builder('cage_scholle')
    rnd = random.Random(223)
    b.cyl('waterDeep', 3.4, 3.4, 0.04, 22, 0, 0, 0.02)        # offenes Wasser um die Scholle
    b.cyl('water', 2.8, 2.8, 0.045, 20, 0, 0, 0.025)
    # die Scholle selbst
    pts = []
    for k in range(9):
        a = k / 9 * TAU
        r = 1.5 * rnd.uniform(0.8, 1.1)
        pts += [(math.cos(a) * r, math.sin(a) * r, 0.0), (math.cos(a) * r * 0.95, math.sin(a) * r * 0.95, 0.22)]
    b.hull('ice', pts)
    b.cyl('snow', 1.0, 1.1, 0.08, 12, 0.1, 0.1, 0.25)
    for k in range(6):   # Eisbruchstücke rundherum
        a = k / 6 * TAU + 0.4
        r = 2.4 + rnd.uniform(-0.2, 0.3)
        b.box('iceLight', rnd.uniform(0.5, 0.9), rnd.uniform(0.4, 0.7), 0.14, math.cos(a) * r, math.sin(a) * r, 0.07, rz=rnd.uniform(0, 3), bev=0.05)
    # Olafs Angelzeug auf der Scholle
    b.cyl('woodAlpine', 0.2, 0.2, 0.08, 8, 0.6, 0.4, 0.4)
    b.cyl('woodWeathered', 0.22, 0.19, 0.3, 8, -0.6, 0.5, 0.38)
    seg(b, 'woodAlpineDark', (0.6, 0.6, 0.3), (1.6, 1.0, 1.3), 0.02, 0.012, 4)
    seg(b, 'hemp', (1.6, 1.0, 1.3), (1.8, 1.1, 0.03), 0.004, 0.004, 3)
    # Brett (wird beim Befreien sichtbar: Planke zum Ufer)
    def plank(s):
        for k in range(3):
            s.box('woodAlpine', 0.36, 3.2, 0.06, -0.38 + k * 0.38, 0, 0.0, bev=0.02)
        s.box('woodAlpineDark', 1.2, 0.12, 0.08, 0, -1.2, -0.04, bev=0.01)
        s.box('woodAlpineDark', 1.2, 0.12, 0.08, 0, 1.2, -0.04, bev=0.01)
    b.part('cage_plank', plank, 0, -2.6, 0.2)
    collider(b, 'col_w1', 0, 3.0, 2.0, 0.8)
    return b


def cage_eisblock():
    """Großer Eisblock (Linus ist darin eingefroren); Splitter drumherum. Der Block ist ein eigenes Teil."""
    b = Builder('cage_eisblock')
    rnd = random.Random(225)
    b.cyl('iceLight', 1.6, 1.8, 0.06, 14, 0, 0, 0.03)
    def block(s):
        s.box('ice', 1.5, 1.4, 2.4, 0, 0, 1.2, rz=0.15, bev=0.18)
        s.ico('iceLight', 0.5, 0.55, -0.45, 2.1, sz=0.7, sub=0)
        s.ico('iceLight', 0.4, -0.6, 0.3, 0.4, sz=0.8, sub=0)
        snow_cap(s, 0, 0.1, 2.38, 0.6, 0.14, sx=1.1)
    b.part('cage_ice', block, 0, 0, 0)
    for k in range(6):
        a = k / 6 * TAU + 0.2
        crystal_cluster(b, math.cos(a) * 1.6, math.sin(a) * 1.6, 0.0, 0.45, rnd, 'glowCrystalDeep' if k % 2 else 'glowCrystalIce', n=4)
    # Werkzeug von Linus liegt am Boden
    b.box('leatherNut', 0.5, 0.3, 0.2, 1.1, -1.2, 0.1, rz=0.5, bev=0.04)
    b.box('iron', 0.05, 0.05, 0.35, 1.2, -1.25, 0.25, ry=1.2, bev=0)
    collider(b, 'col_main', 0, 0, 1.7, 1.6)
    return b


def berg_scaffold(name, W, D, base=0.8, logs=4, wall='woodAlpineDark'):
    """Gerüst im Bergstil: fertiger Steinsockel, erste Balkenreihen, Schindelstapel und Baumstämme"""
    b = scaffold(name, W, D, wall=wall)
    stone_base(b, W, D, base)
    for i in range(logs):     # erste Balkenreihen (hinten und links höher)
        z = base + 0.13 + i * 0.26
        mat = 'woodAlpineDark' if i % 2 else 'woodWalnut'
        b.box(mat, W + 0.3, 0.24, 0.25, 0, D / 2, z, bev=0.05)
        b.box(mat, 0.24, D + 0.3, 0.25, -W / 2, 0, z, bev=0.05)
        if i < 2:
            b.box(mat, W * 0.45, 0.24, 0.25, -W * 0.27, -D / 2, z, bev=0.05)
            b.box(mat, 0.24, D * 0.5, 0.25, W / 2, D * 0.25, z, bev=0.05)
    rnd = random.Random(len(name) * 3)
    for k in range(6):        # Schindelstapel
        b.box('shingle' if k % 2 else 'woodAlpine', 0.9, 0.6, 0.06, W / 2 + 0.8, -D / 2 - 0.6, 0.04 + k * 0.065, rz=rnd.uniform(-0.15, 0.15), bev=0.01)
    for k in range(3):        # Baumstämme
        b.cyl('woodWalnut', 0.16, 0.16, 2.6, 8, -W / 2 - 0.9, -0.6 + k * 0.36, 0.17 + (0.28 if k == 1 else 0), rx=math.pi / 2, rz=math.pi / 2)
    snow_cap(b, -W / 2 - 0.4, D / 2 + 0.3, 0.02, 0.6, 0.2, mat='snowShade')
    return b


PARTS = {
    'scaffold_berghuette': lambda: berg_scaffold('scaffold_berghuette', 7.2, 5.6, 0.9),
    'scaffold_kristall': lambda: berg_scaffold('scaffold_kristall', 7.0, 5.4, 0.5),
    'scaffold_fischer': lambda: berg_scaffold('scaffold_fischer', 6.0, 4.8, 0.45, wall='woodWeathered'),
    'bv_feuerschale': bv_feuerschale,
    'bv_brennholz': bv_brennholz,
    'bv_teich': bv_teich,
    'bv_steg': bv_steg,
    'bv_mauer': bv_mauer,
    'bv_wegweiser': bv_wegweiser,
    'cage_lawine': cage_lawine,
    'cage_scholle': cage_scholle,
    'cage_eisblock': cage_eisblock,
}


# ---------------------------------------------------------------------------
#  Innenräume
# ---------------------------------------------------------------------------
def i_berghuette():
    b = Builder('interior_berghuette')
    W, D = 9.0, 6.0
    room(b, W, D, floor='planks', wall='woodAlpineDark')
    fireplace(b, -2.8, D)
    back_window(b, D, 0.2)
    back_window(b, D, 2.2)
    wall_map(b, 3.6, D, w=1.4, h=1.0, z=1.8)        # Wanderkarte
    table(b, 1.0, 0.3, w=1.6)
    bed(b, W / 2 - 1.0, 0.8, blanket='roofRed', rz=0)
    rug(b, -1.2, -0.6, 2.6, 1.6, col='roofRed', border='cream')
    antlers(b, -1.2, D / 2 - 0.05, 2.3, 1.1)
    skis(b, -W / 2 + 0.25, 1.5, 0.0, rz=-math.pi / 2)
    rope_coil(b, -W / 2 + 0.6, -0.4, 0.0)
    rope_coil(b, -W / 2 + 0.6, -0.4, 0.17, 0.9)
    woodpile(b, -W / 2 + 0.6, -1.6, 2, rz=math.pi / 2)
    b.box('leatherChestnut', 0.45, 0.3, 0.6, 1.6, D / 2 - 0.3, 0.3, bev=0.08)     # Rucksack
    hanging_lamp(b, 0.6, 0.0)
    collider(b, 'col_table', 1.0, 0.3, 2.6, 1.1)
    return b


def i_kristall():
    b = Builder('interior_kristall')
    W, D = 9.0, 6.0
    room(b, W, D, floor='stone', wall='woodAlpineDark')
    back_window(b, D, -2.4)
    # Werkbank mit Schleifrad, Kristallregale an der Rückwand
    counter(b, 1.6, D / 2 - 0.8, 2.6, 0.8, top='woodAlpine', front='woodAlpineDark')
    grind_wheel(b, 3.4, 0.6, rz=math.pi / 2)
    crystal_shelf(b, -0.2, D / 2 - 0.3, w=1.8, seed=11)
    crystal_shelf(b, -W / 2 + 0.3, 0.6, w=1.6, rz=math.pi / 2, seed=13)
    rnd = random.Random(231)
    for k in range(4):
        crystal_cluster(b, 0.8 + k * 0.5, D / 2 - 0.8, 1.1, 0.22, rnd, ['glowRoofOrange', 'glowCrystalIce', 'glowGold', 'glowLeaf'][k], n=3)
    table(b, -1.6, -0.6, w=1.4, things=False)
    b.ico('glowCrystalDeep', 0.15, -1.6, -0.6, 0.98, sx=0.7, sy=0.7, sz=1.4, sub=0)
    candle(b, -1.2, -0.5, 0.84)
    rug(b, 1.2, -1.0, 2.0, 1.2, col='roofPurple', border='cream')
    b.empty('fx_light', 0.6, 0.6, 2.2, (0.3, 0.3, 0.3))
    hanging_lamp(b, 0.4, -0.2)
    collider(b, 'col_wheel', 3.4, 0.6, 1.0, 1.0)
    collider(b, 'col_shelf2', -W / 2 + 0.3, 0.6, 0.6, 1.8)
    collider(b, 'col_table', -1.6, -0.6, 2.4, 1.0)
    return b


def i_fischer():
    b = Builder('interior_fischer')
    W, D = 8.0, 5.5
    room(b, W, D, floor='planks', wall='woodWeathered')
    # Herd mit Topf (Olaf kocht hier)
    b.box('rockCold', 1.6, 0.9, 0.9, -2.2, D / 2 - 0.55, 0.45, bev=0.06)
    b.box('iron', 1.5, 0.8, 0.06, -2.2, D / 2 - 0.55, 0.93, bev=0.01)
    b.cyl('iron', 0.3, 0.26, 0.35, 10, -2.4, D / 2 - 0.55, 1.13)
    b.cyl('cream', 0.27, 0.27, 0.03, 10, -2.4, D / 2 - 0.55, 1.28)
    b.cyl('iron', 0.22, 0.2, 0.08, 10, -1.7, D / 2 - 0.55, 1.0)
    b.cyl('rockColdDark', 0.18, 0.15, IH - 1.0, 8, -2.2, D / 2 - 0.35, 1.0 + (IH - 1.0) / 2)
    b.cyl('glowEmber', 0.25, 0.25, 0.04, 8, -2.2, D / 2 - 0.99, 0.3)
    b.empty('fx_fire', -2.2, D / 2 - 1.0, 0.35, (0.3, 0.3, 0.3))
    b.empty('fx_smoke_pot', -2.4, D / 2 - 0.55, 1.35, (0.2, 0.2, 0.2))
    b.empty('fx_light', -2.2, D / 2 - 1.4, 1.0, (0.3, 0.3, 0.3))
    shelf(b, 0.4, D, w=1.6, rows=2, items='jars', z0=1.2)
    back_window(b, D, 2.4)
    table(b, 0.8, -0.4, w=1.4)
    bed(b, W / 2 - 0.9, 0.6, blanket='roofBlue', rz=0)
    # Netz an der Seitenwand, getrocknete Fische an der Decke
    b.push(-W / 2 + 0.1, 0, 0, rz=math.pi / 2)
    net(b, -1.5, 0.8, 0.8, 2.3, 0.0)
    b.pop()
    dried_fish(b, 1.0, 0.8, IH - 0.6, n=5)
    dried_fish(b, -0.6, -0.4, IH - 0.6, n=4)
    barrel(b, -W / 2 + 0.6, -1.6, 0, 0.8)
    rug(b, -0.8, -1.2, 1.8, 1.2, col='roofBlue', border='cream')
    hanging_lamp(b, 0.4, 0.4)
    collider(b, 'col_stove', -2.2, D / 2 - 0.55, 1.8, 1.1)
    collider(b, 'col_table', 0.8, -0.4, 2.4, 1.1)
    return b


INTERIORS = {
    'interior_berghuette': i_berghuette,
    'interior_kristall': i_kristall,
    'interior_fischer': i_fischer,
}


if __name__ == '__main__':
    args = sys.argv[1:]
    only = [x for x in os.environ.get('ONLY', '').split(',') if x]
    want = lambda k: not only or k in only
    for name, fn in {**HOUSES, **INTERIORS}.items():
        if not want(name):
            continue
        clear()
        export(fn().finish(), os.path.join(OUT, name + '.glb'))
        print('exportiert', name)
    if want('bergviertel'):
        clear()
        roots = [fn().finish() for fn in PARTS.values()]
        bpy.ops.object.select_all(action='DESELECT')
        for r in roots:
            for o in [r, *r.children_recursive]:
                o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'bergviertel.glb'), export_format='GLB',
                                  use_selection=True, export_apply=True, export_yup=True)
        print('exportiert bergviertel.glb')
    if args:
        base = args[0].rsplit('.', 1)[0]
        _preview(base + '_haeuser.png', list(HOUSES.values()), spacing=12.0, per_row=3)
        _preview(base + '_geruest.png', [PARTS[k] for k in PARTS if k.startswith('scaffold')], spacing=12.0, per_row=3)
        _preview(base + '_teile.png', [PARTS[k] for k in PARTS if not k.startswith('scaffold')], spacing=9.0, per_row=5)
        _preview(base + '_innen.png', list(INTERIORS.values()), spacing=12.0, per_row=3)
        print('Vorschau', base)
