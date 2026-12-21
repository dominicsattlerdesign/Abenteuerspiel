"""
Neue Bewohner von Sonnental (Teil E): fünf Häuser für gerettete Leute, ihre Baugerüste,
Innenräume, das Bauplatz-Schild, die Auftragstafel und die Orte, an denen die Leute
in den Gebieten gefangen sind.

  house_forester / house_herbal / house_bazaar / house_observatory / house_desertforge
        fertige Häuser (je eine .glb, wie die Dorfhäuser aus build_village.py)
  interior_<art>.glb
        eingerichtete Innenräume (Puppenhaus-Aufbau wie build_interiors.py)
  settlement.glb (einzelne Teile per Models.part('settlement', name))
        scaffold_<art>     halb fertiges Haus mit Gerüst, Leiter und Baustoffen
        plot_sign          Schild „BAUPLATZ“
        job_board          Auftragstafel mit Pergamentzetteln
        cage_kokon         Spinnenkokon (Förster Jorin)
        cage_baum          hohler Baum mit Felsbrocken (Pilzkundlerin Wilma)
        cage_wagen         umgestürzter Karawanenwagen (Händler Tarek)
        cage_tuer          verschüttete Tempeltür (Sternkundlerin Selma)
        cage_felsnadel     Felsnadel (Schmiedin Ayla)
        merchant_cart      Händlerkarren (Zufallsereignis)
        clay_wall          Lehmmauer-Stück fürs Wüstenviertel
        cactus_pot         Kaktus im Tontopf

Häuser: Vorderseite (Tür) zeigt nach −Y (im Spiel zur Kamera); das Spiel dreht sie je nach Türseite.
Aufruf:  python blender/build_settlement.py [vorschau.png]
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix, Euler
from kit import *
from build_village import clear, export, OUT
from build_interiors import (room, back_window, fireplace, table, candle, shelf, bookcase, bed, rug,
                             counter, wall_map, weapon_rack, spot, hanging_lamp, H as IH)


# ---------------------------------------------------------------------------
#  Hilfen
# ---------------------------------------------------------------------------
def text(b, mat, s, size, x, y, z, depth=0.02, rx=math.pi / 2, rz=0.0):
    """Schriftzug als Mesh (Blender-Schrift), stehend auf der Vorderseite (−Y)"""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = s
    cu.size = size
    cu.extrude = depth
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    ob = bpy.data.objects.new('txt', cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    tmp = bmesh.new()
    tmp.from_mesh(me)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    b._add(tmp, mat, Matrix.Translation((x, y, z)) @ Euler((rx, 0, rz)).to_matrix().to_4x4())


def flat_roof(b, W, D, z0, mat='adobeDark', lip='adobe'):
    b.box(mat, W + 0.3, D + 0.3, 0.22, 0, 0, z0 + 0.11, bev=0.05)
    for sx in (-1, 1):
        b.box(lip, W + 0.36, 0.22, 0.28, 0, sx * (D / 2 + 0.1), z0 + 0.3, bev=0.05)
        b.box(lip, 0.22, D + 0.36, 0.28, sx * (W / 2 + 0.1), 0, z0 + 0.3, bev=0.05)


def adobe_walls(b, W, D, H, z0=0.0, mat='adobe', dark='adobeDark', seed=1):
    """Lehmwände mit runden Kanten und herausstehenden Holzbalken (Vigas)"""
    b.box(mat, W, D, H, 0, 0, z0 + H / 2, bev=0.18)
    b.box(dark, W + 0.06, D + 0.06, 0.3, 0, 0, z0 + 0.15, bev=0.1)
    rnd = random.Random(seed)
    for i in range(int(W / 0.9)):
        x = -W / 2 + 0.5 + i * 0.9
        b.cyl('woodWeathered', 0.09, 0.09, 0.55, 6, x, -D / 2 - 0.15, z0 + H - 0.35, rx=math.pi / 2)
    for i in range(int(W * D * 0.8)):
        side = rnd.choice([(-1, 0), (1, 0), (0, -1)])
        if side[1]:
            x, y = rnd.uniform(-W / 2 + 0.4, W / 2 - 0.4), -D / 2 - 0.01
        else:
            x, y = side[0] * (W / 2 + 0.01), rnd.uniform(-D / 2 + 0.4, D / 2 - 0.4)
        b.ico(dark, rnd.uniform(0.08, 0.14), x, y, rnd.uniform(z0 + 0.5, z0 + H - 0.6), sx=1.4, sy=0.35 if side[1] else 1.4, sz=0.8)


def sun_sail(b, x0, x1, y0, y1, z0, z1, cols=('clothSun', 'clothTeal')):
    """Schräges Sonnensegel aus Stoffbahnen zwischen Stangen"""
    n = 5
    for i in range(n):
        xa = x0 + (x1 - x0) * i / n
        xb = x0 + (x1 - x0) * (i + 1) / n
        b.hull(cols[i % len(cols)], [(xa, y0, z0), (xb, y0, z0), (xa, y1, z1), (xb, y1, z1),
                                     (xa, y0, z0 + 0.04), (xb, y0, z0 + 0.04), (xa, y1, z1 + 0.04), (xb, y1, z1 + 0.04)])
    for (x, y, z) in ((x0, y0, z0), (x1, y0, z0)):
        b.cyl('woodWeathered', 0.07, 0.06, z, 6, x, y, z / 2)
        b.ico('woodDark', 0.09, x, y, z + 0.05)


def mushroom(b, x, y, s=1.0, cap='roofRed', z=0.0):
    b.cyl('cream', 0.05 * s, 0.07 * s, 0.22 * s, 6, x, y, z + 0.11 * s)
    b.cyl(cap, 0.04 * s, 0.17 * s, 0.13 * s, 8, x, y, z + 0.27 * s)
    for k in range(3):
        a = k * 2.1 + x
        b.ico('cream', 0.025 * s, x + math.cos(a) * 0.09 * s, y + math.sin(a) * 0.09 * s, z + 0.3 * s)


def antlers(b, x, y, z, s=1.0):
    """Geweih über der Tür"""
    b.box('woodDark', 0.5 * s, 0.08, 0.35 * s, x, y, z, bev=0.03)
    for sx in (-1, 1):
        b.push(x + sx * 0.12 * s, y - 0.06, z + 0.12 * s, ry=sx * -0.6)
        b.cyl('cream', 0.035 * s, 0.025 * s, 0.6 * s, 5, 0, 0, 0.3 * s)
        for k in range(3):
            b.push(0, 0, (0.18 + k * 0.14) * s, ry=sx * (0.9 - k * 0.15))
            b.cyl('cream', 0.022 * s, 0.012 * s, 0.25 * s, 4, 0, 0, 0.12 * s)
            b.pop()
        b.pop()


def woodpile(b, x, y, n=3, rz=0.0):
    b.push(x, y, 0, rz=rz)
    for r in range(n):
        for i in range(n - r + 1):
            b.cyl('woodWeathered', 0.13, 0.13, 1.0, 7, (i - (n - r) / 2) * 0.27, 0, 0.13 + r * 0.23, rx=math.pi / 2)
            b.cyl('woodOak', 0.1, 0.1, 1.02, 7, (i - (n - r) / 2) * 0.27, 0, 0.13 + r * 0.23, rx=math.pi / 2)
    b.pop()


def pot(b, x, y, s=1.0, col='adobeDark'):
    b.cyl(col, 0.16 * s, 0.22 * s, 0.32 * s, 8, x, y, 0.16 * s, bev=0.02)
    b.cyl(col, 0.12 * s, 0.14 * s, 0.1 * s, 8, x, y, 0.36 * s)


def carpet(b, x, y, w, d, col='clothRed', border='clothSun', z=0.0, rz=0.0):
    b.push(x, y, z, rz=rz)
    b.box(border, w, d, 0.04, 0, 0, 0.02, bev=0)
    b.box(col, w - 0.18, d - 0.18, 0.05, 0, 0, 0.025, bev=0)
    b.box(border, w * 0.3, d * 0.3, 0.06, 0, 0, 0.03, rz=math.pi / 4, bev=0)
    b.pop()


def hanging_carpet(b, x, y, z, w, h, col='clothRed', border='clothSun', rz=0.0):
    b.push(x, y, z, rz=rz)
    b.box('woodDark', w + 0.2, 0.06, 0.06, 0, 0, h / 2 + 0.05, bev=0)
    b.box(border, w, 0.04, h, 0, 0.02, 0, bev=0)
    b.box(col, w - 0.14, 0.05, h - 0.14, 0, 0.0, 0, bev=0)
    for k in range(3):
        b.box(border, w - 0.3, 0.06, 0.05, 0, -0.01, -h / 3 + k * h / 3, bev=0)
    b.pop()


# ---------------------------------------------------------------------------
#  Fertige Häuser
# ---------------------------------------------------------------------------
def forester():
    """Försterhaus: Holz und Rinde, Moosdach, Geweih über der Tür, Holzstapel"""
    b = Builder('house_forester')
    W, D, Hh = 7.0, 5.5, 2.8
    plinth(b, W, D, 0.3)
    walls(b, W, D, Hh, 0.3, 'planks', 'woodWeathered')
    # Rindenstreifen an den Ecken
    for cx in (-1, 1):
        for cy in (-1, 1):
            b.cyl('woodWalnut', 0.2, 0.22, Hh + 0.2, 7, cx * W / 2, cy * D / 2, 0.3 + (Hh + 0.2) / 2)
    gable_roof(b, W, D, 0.3 + Hh, 2.2, 'moss', wall='woodWeathered', over=0.5, gable_style='plain')
    rnd = random.Random(7)
    for i in range(26):   # Moosbüschel auf dem Dach
        sy = rnd.choice([-1, 1]); t = rnd.uniform(0.1, 0.9)
        y = sy * (D / 2 + 0.4) * (1 - t)
        z = 0.3 + Hh + 2.2 * t + 0.25
        b.ico(rnd.choice(['mossDark', 'moss', 'leaf']), rnd.uniform(0.18, 0.32), rnd.uniform(-W / 2, W / 2), y, z, sz=0.55)
    door(b, 'front', W, D, u=0.8, z0=0.3, col='woodOak')
    antlers(b, 0.8, -D / 2 - 0.05, 2.75, 1.1)
    window(b, 'front', W, D, -1.8, 1.8, shutter='roofGreen', flowers=('leafWarm', 'gold'))
    window(b, 'left', W, D, 0, 1.8, shutter='roofGreen', box=False)
    window(b, 'right', W, D, 0.4, 1.8, shutter='roofGreen', box=False)
    lantern(b, 'front', W, D, 2.05, 2.5)
    chimney(b, -2.0, 1.0, 0.3 + Hh + 0.7, 2.0)
    woodpile(b, W / 2 + 0.75, -0.6, 3, rz=math.pi / 2)
    # Bogen-Gestell neben der Tür (Auslage)
    b.push(-0.6, -D / 2 - 0.9, 0)
    b.box('woodDark', 1.4, 0.12, 0.12, 0, 0, 1.1, bev=0.02)
    for sx in (-1, 1):
        b.box('woodDark', 0.12, 0.12, 1.2, sx * 0.65, 0, 0.6, bev=0.02)
    for k in range(3):
        b.cyl('woodOak', 0.025, 0.025, 1.0, 5, -0.4 + k * 0.4, -0.08, 0.7, ry=0.15)
        b.cyl('woodWalnut', 0.05, 0.05, 0.1, 5, -0.4 + k * 0.4, -0.1, 0.7)
    b.pop()
    for (x, y) in ((-W / 2 - 0.5, -D / 2 + 0.3), (-W / 2 - 0.4, 0.8)):
        b.ico('leaf', 0.45, x, y, 0.3, sz=0.7)
        b.ico('mossDark', 0.3, x + 0.3, y + 0.2, 0.25, sz=0.7)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_pile', W / 2 + 0.75, -0.6, 1.2, 1.3)
    return b


def herbal():
    """Kräutergarten-Hütte: kleine Hütte, halbes Glasdach (Gewächshaus), Pilzbeete"""
    b = Builder('house_herbal')
    W, D, Hh = 6.0, 5.5, 2.6
    plinth(b, W, D, 0.3)
    # Linke Hälfte: verputzte Hütte, rechte Hälfte: Glashaus
    b.push(-W / 4, 0, 0)
    walls(b, W / 2, D, Hh, 0.3, 'timber', 'plaster')
    gable_roof(b, W / 2, D, 0.3 + Hh, 1.8, 'roofBlue', wall='plaster', over=0.35)
    b.pop()
    gx = W / 4
    for cx in (-1, 1):
        for cy in (-1, 1):
            b.box('woodDark', 0.12, 0.12, Hh, gx + cx * (W / 4 - 0.06), cy * (D / 2 - 0.06), 0.3 + Hh / 2, bev=0.02)
    b.box('woodDark', W / 2, 0.12, 0.12, gx, -D / 2 + 0.06, 0.3 + Hh, bev=0.02)
    b.box('woodDark', W / 2, 0.12, 0.12, gx, D / 2 - 0.06, 0.3 + Hh, bev=0.02)
    b.box('stoneDark', W / 2, D, 0.5, gx, 0, 0.55, bev=0.04)
    for side in (-1, 1):  # Glaswände
        b.box('water', W / 2 - 0.15, 0.04, Hh - 0.5, gx, side * (D / 2 - 0.06), 0.3 + 0.5 + (Hh - 0.5) / 2, bev=0)
    b.box('water', 0.04, D - 0.15, Hh - 0.5, gx + W / 4 - 0.06, 0, 0.3 + 0.5 + (Hh - 0.5) / 2, bev=0)
    # Glasdach (Satteldach aus Scheiben mit Sprossen)
    z0, rh = 0.3 + Hh, 1.3
    for sy in (-1, 1):
        ang = math.atan2(rh, D / 2)
        b.push(gx, sy * D / 4, z0 + rh / 2, rx=-sy * ang)
        b.box('water', W / 2, math.hypot(D / 2, rh), 0.05, 0, 0, 0, bev=0)
        for k in range(4):
            b.box('woodDark', 0.06, math.hypot(D / 2, rh), 0.08, -W / 4 + 0.05 + k * (W / 2 - 0.1) / 3, 0, 0.02, bev=0)
        b.pop()
    b.box('woodDark', W / 2 + 0.1, 0.14, 0.14, gx, 0, z0 + rh + 0.04, bev=0.02)
    # Pflanzen im Glashaus
    for i in range(6):
        b.ico(['leaf', 'grassLight', 'leafWarm'][i % 3], 0.3, gx - 0.9 + (i % 3) * 0.9, -1 + (i // 3) * 2, 1.0, sz=0.8)
    door(b, 'front', W, D, u=-1.5, z0=0.3, w=0.95, h=1.85, col='roofBlue')
    window(b, 'left', W, D, 0, 1.75, shutter='roofBlue', flowers=('pink', 'cream'))
    lantern(b, 'front', W, D, -0.6, 2.3)
    chimney(b, -2.2, 1.2, 0.3 + Hh + 0.5, 1.6)
    # Pilzbeete vor dem Haus
    for (bx, by, cap) in ((0.9, -D / 2 - 1.1, 'roofRed'), (2.4, -D / 2 - 1.1, 'roofOrange'), (W / 2 + 0.9, -0.5, 'wine')):
        b.box('woodDark', 1.2, 0.9, 0.3, bx, by, 0.15, bev=0.03)
        b.box('dirtDark', 1.08, 0.78, 0.05, bx, by, 0.31, bev=0)
        rnd = random.Random(int(bx * 10))
        for k in range(6):
            mushroom(b, bx + rnd.uniform(-0.42, 0.42), by + rnd.uniform(-0.3, 0.3), rnd.uniform(0.8, 1.3), cap, z=0.32)
    collider(b, 'col_main', 0, 0, W + 0.3, D + 0.3)
    collider(b, 'col_beds', 1.65, -D / 2 - 1.1, 2.8, 1.0)
    collider(b, 'col_bed2', W / 2 + 0.9, -0.5, 1.3, 1.0)
    return b


def bazaar():
    """Basarstand: Lagerraum aus Lehm, davor Stoffsegel, Teppiche, Töpfe und eine Theke"""
    b = Builder('house_bazaar')
    W, D = 7.0, 5.0
    # Lagerraum hinten (Lehm)
    b.push(0, 0.9, 0)
    adobe_walls(b, W - 1.2, D - 1.8, 2.7, 0, seed=3)
    flat_roof(b, W - 1.2, D - 1.8, 2.7)
    b.pop()
    # Tür in den Lagerraum (links)
    b.push(0, 0.9, 0)
    door(b, 'front', W - 1.2, D - 1.8, u=-1.6, z0=0.0, w=1.0, h=1.9, col='clothTeal', arch=False)
    b.pop()
    hanging_carpet(b, 0.9, 0.9 - (D - 1.8) / 2 - 0.06, 1.55, 1.3, 1.6, 'clothRed', 'clothSun')
    hanging_carpet(b, 2.25, 0.9 - (D - 1.8) / 2 - 0.06, 1.55, 0.9, 1.4, 'clothTeal', 'linen')
    # Stoffsegel vorne
    sun_sail(b, -W / 2, W / 2, -D / 2 - 0.4, 0.9 - (D - 1.8) / 2, 2.4, 2.75, cols=('clothSun', 'clothRed', 'linen'))
    # Theke mit Waren
    b.box('woodWeathered', 3.0, 0.7, 0.9, 1.1, -1.5, 0.45, bev=0.04)
    b.box('clothTeal', 3.1, 0.8, 0.06, 1.1, -1.5, 0.92, bev=0)
    for k in range(5):
        pot(b, 0.0 + k * 0.55, -1.5, 0.6, ['adobeDark', 'turquoise', 'clothSun', 'adobe', 'wine'][k])
        bpy_z = 0.95
    for k in range(4):   # Gewürzhäufchen
        b.cyl(['clothSun', 'clothRed', 'amber', 'leafWarm'][k], 0.12, 0.03, 0.12, 8, 0.2 + k * 0.6, -1.25, 1.0)
    carpet(b, -1.8, -1.6, 2.0, 1.4, 'clothRed', 'clothSun')
    carpet(b, -2.2, -0.2, 1.4, 1.0, 'clothTeal', 'linen', rz=0.2)
    for (x, y, s) in ((-3.2, -2.1, 1.3), (-2.9, -2.6, 0.9), (3.3, -2.2, 1.1)):
        pot(b, x, y, s, 'adobeDark')
    crate(b, 3.1, -0.9, s=0.7, rz=0.2)
    crate(b, 3.2, -0.9, z=0.7, s=0.5, rz=-0.3)
    b.box('linen', 0.9, 0.6, 0.55, -3.1, -0.9, 0.27, rz=0.3, bev=0.15)   # Sack
    lantern(b, 'front', W, D, 3.4, 2.2)
    collider(b, 'col_main', 0, 0.9, W - 1.0, D - 1.6)
    collider(b, 'col_counter', 1.1, -1.5, 3.2, 0.9)
    return b


def observatory():
    """Sternwarte: runder Sandsteinturm mit Kuppel, Fernrohr und Sternenmosaik"""
    b = Builder('house_observatory')
    R, Hh = 2.8, 3.6
    b.cyl('sandstoneDark', R + 0.35, R + 0.45, 0.35, 12, 0, 0, 0.175, bev=0.04)
    b.cyl('sandstone', R, R, Hh, 12, 0, 0, 0.35 + Hh / 2, bev=0.05)
    rnd = random.Random(5)
    for k in range(4):   # Steinbänder
        b.cyl('sandstoneLight' if k % 2 else 'sandstoneDark', R + 0.05, R + 0.05, 0.12, 12, 0, 0, 0.6 + k * 0.95)
    b.cyl('sandstoneLight', R + 0.25, R + 0.25, 0.25, 12, 0, 0, 0.35 + Hh + 0.12, bev=0.04)
    # Kuppel (Halbkugel) mit Spalt
    tmp_b = b
    for k in range(6):
        t0, t1 = k / 6, (k + 1) / 6
        r0, r1 = math.cos(t0 * math.pi / 2) * (R - 0.1), math.cos(t1 * math.pi / 2) * (R - 0.1)
        z0 = 0.35 + Hh + 0.25 + math.sin(t0 * math.pi / 2) * (R - 0.1)
        z1 = 0.35 + Hh + 0.25 + math.sin(t1 * math.pi / 2) * (R - 0.1)
        b.cyl('roofBlue' if k % 2 else 'night', r0, r1, z1 - z0, 16, 0, 0, (z0 + z1) / 2)
    b.box('gold', 0.55, 0.3, R * 0.95, 0, -R * 0.5, 0.35 + Hh + 0.25 + R * 0.42, rx=-0.75, bev=0.02)
    # Sterne auf der Kuppel
    for i in range(14):
        a = rnd.uniform(0, math.pi * 2); el = rnd.uniform(0.15, 1.2)
        r = (R - 0.05)
        b.ico('gold', 0.06, math.cos(a) * math.cos(el) * r, math.sin(a) * math.cos(el) * r, 0.35 + Hh + 0.25 + math.sin(el) * r)
    # Fernrohr
    b.push(0, -R * 0.55, 0.35 + Hh + 0.25 + R * 0.6, rx=-0.9)
    b.cyl('brass', 0.2, 0.15, 2.0, 10, 0, 0, 0.9)
    b.cyl('brass', 0.24, 0.24, 0.15, 10, 0, 0, 1.9)
    b.cyl('ink', 0.17, 0.17, 0.05, 10, 0, 0, 1.98)
    b.pop()
    # Tür + Stufen + Fenster
    b.push(0, -R + 0.05, 0.35)
    b.box('sandstoneDark', 1.6, 0.4, 2.5, 0, -0.05, 1.25, bev=0.05)
    b.box('ink', 1.0, 0.1, 2.0, 0, -0.22, 1.0, bev=0)
    b.cyl('sandstoneDark', 0.8, 0.8, 0.4, 12, 0, -0.05, 2.5, rx=math.pi / 2)
    b.cyl('ink', 0.5, 0.5, 0.12, 12, 0, -0.22, 2.0, rx=math.pi / 2)
    def leaf(s):
        for i in range(3):
            s.box('night' if i % 2 else 'roofBlue', 1.0 / 3 - 0.02, 0.08, 1.98, 1.0 * (i + 0.5) / 3, 0, 0.99, bev=0.015)
        s.ico('gold', 0.06, 0.82, -0.09, 1.0)
        s.ico('gold', 0.1, 0.5, -0.06, 1.6)
    b.part('door', leaf, -0.5, -0.28, 0)
    b.empty('door_spot', 0, -1.7, -0.35, (0.3, 0.3, 0.3))
    b.box('sandstoneDark', 2.0, 0.9, 0.18, 0, -0.75, -0.26, bev=0.04)
    b.pop()
    for a in (-0.9, 0.9, math.pi):
        b.push(math.sin(a) * R, -math.cos(a) * R, 2.6, rz=a)
        b.cyl('night', 0.3, 0.3, 0.2, 10, 0, -0.03, 0, rx=math.pi / 2)
        b.cyl('glow', 0.22, 0.22, 0.22, 10, 0, -0.05, 0, rx=math.pi / 2)
        b.pop()
    # Sternenmosaik vor der Tür
    for i in range(8):
        a = i * math.pi / 4
        b.box('sandstoneLight' if i % 2 else 'turquoise', 0.5, 0.18, 0.04, math.cos(a) * 0.45, -R - 1.8 + math.sin(a) * 0.45, 0.02, rz=a, bev=0)
    b.cyl('gold', 0.25, 0.25, 0.05, 8, 0, -R - 1.8, 0.03)
    for (x, y) in ((-R - 0.5, -0.8), (R + 0.6, 0.4)):
        pot(b, x, y, 1.4, 'adobeDark')
        b.cyl('cactus', 0.12, 0.1, 0.8, 7, x, y, 0.85)
    collider(b, 'col_main', 0, 0, 2 * R + 0.4, 2 * R + 0.4)
    return b


def desertforge():
    """Wüstenschmiede: Lehmhaus, Brennofen, Amboss und Wassertrog unter einem Sonnensegel"""
    b = Builder('house_desertforge')
    W, D, Hh = 5.5, 6.5, 2.8
    # Haus hinten rechts, Werkplatz vorne links (Vorderseite = −Y)
    b.push(0.6, 0.9, 0)
    adobe_walls(b, W - 1.2, D - 1.8, Hh, seed=9)
    flat_roof(b, W - 1.2, D - 1.8, Hh)
    door(b, 'front', W - 1.2, D - 1.8, u=0.8 - 0.6, z0=0.0, w=1.0, h=1.9, col='woodWeathered', arch=False)
    b.box('adobeDark', 0.6, 0.6, 1.4, -0.9, 0.8, Hh + 0.7, bev=0.1)   # Kamin
    b.empty('fx_smoke', -0.9, 0.8, Hh + 1.5)
    b.pop()
    # Sonnensegel über dem Werkplatz
    sun_sail(b, -W / 2 - 0.4, W / 2 + 0.2, -D / 2 - 1.2, 0.9 - (D - 1.8) / 2, 2.5, 2.9, cols=('clothRed', 'clothSun'))
    # Brennofen (Lehmkuppel mit Glut)
    ox, oy = -1.7, -1.3
    b.ico('adobe', 0.95, ox, oy, 0.55, sz=0.9, sub=2)
    b.box('adobeDark', 0.6, 0.3, 0.5, ox, oy - 0.8, 0.4, bev=0.1)
    for k in range(5):
        b.ico('glowEmber', 0.11, ox - 0.2 + k * 0.1, oy - 0.82, 0.3)
    b.cyl('adobeDark', 0.22, 0.18, 1.0, 8, ox, oy + 0.3, 1.6)
    b.empty('fx_forge', ox, oy - 0.75, 0.45, (0.3, 0.3, 0.3))
    b.empty('fx_smoke', ox, oy + 0.3, 2.2)
    # Amboss auf Steinklotz
    ax, ay = 0.4, -2.3
    b.box('sandstoneDark', 0.6, 0.6, 0.5, ax, ay, 0.25, bev=0.05)
    b.box('iron', 0.32, 0.26, 0.28, ax, ay, 0.64, bev=0.03)
    b.box('iron', 0.75, 0.34, 0.2, ax, ay, 0.86, bev=0.04)
    b.cyl('iron', 0.15, 0.02, 0.35, 6, ax - 0.52, ay, 0.88, ry=-math.pi / 2)
    b.empty('fx_sparks', ax, ay, 1.0, (0.3, 0.3, 0.3))
    # Wassertrog, Werkzeugwand, Erzhaufen
    b.box('woodWeathered', 1.1, 0.5, 0.5, 1.9, -2.5, 0.25, bev=0.04)
    b.box('water', 0.95, 0.36, 0.05, 1.9, -2.5, 0.47, bev=0)
    for k in range(5):
        b.ico(['mesaRed', 'iron', 'mesaDark'][k % 3], 0.2, -2.6 + (k % 3) * 0.3, 0.6 + (k // 3) * 0.3, 0.15)
    for k in range(3):
        pot(b, 2.5, -0.9 + k * 0.6, 0.9, 'adobeDark')
    collider(b, 'col_main', 0.6, 0.9, W - 1.0, D - 1.6)
    collider(b, 'col_oven', ox, oy, 2.0, 2.0)
    collider(b, 'col_anvil', ax, ay, 0.8, 0.8)
    collider(b, 'col_trough', 1.9, -2.5, 1.2, 0.6)
    return b


HOUSES = {
    'house_forester': forester,
    'house_herbal': herbal,
    'house_bazaar': bazaar,
    'house_observatory': observatory,
    'house_desertforge': desertforge,
}


# ---------------------------------------------------------------------------
#  Gerüste (halb fertige Häuser)
# ---------------------------------------------------------------------------
def scaffold(name, W, D, wall='woodWeathered', style='planks', clay=False, round_r=0.0):
    b = Builder(name)
    rnd = random.Random(len(name))
    if round_r:
        b.cyl('sandstoneDark', round_r + 0.35, round_r + 0.45, 0.35, 12, 0, 0, 0.175)
        for k in range(12):   # halbe Mauer: unterschiedlich hohe Steine
            a = k / 12 * math.pi * 2
            hgt = 1.2 + (k % 3) * 0.5
            b.push(math.cos(a) * round_r, math.sin(a) * round_r, 0, rz=a + math.pi / 2)
            if k not in (8, 9):   # vorne offen
                b.box('sandstone', 1.5, 0.4, hgt, 0, 0, 0.35 + hgt / 2, bev=0.05)
            b.pop()
        W = D = round_r * 2
    elif clay:
        b.box('adobeDark', W + 0.2, D + 0.2, 0.25, 0, 0, 0.12, bev=0.04)
        for (x, y, w, d, h) in ((0, D / 2 - 0.2, W, 0.4, 1.7), (-W / 2 + 0.2, 0, 0.4, D, 1.4), (W / 2 - 0.2, 0.4, 0.4, D - 0.8, 1.0),
                                (-W / 2 + 1.0, -D / 2 + 0.2, 1.6, 0.4, 0.9)):
            b.box('adobe', w, d, h, x, y, 0.25 + h / 2, bev=0.12)
    else:
        plinth(b, W, D, 0.3)
        for (x, y, w, d, h) in ((0, D / 2 - 0.1, W, 0.2, 1.8), (-W / 2 + 0.1, 0, 0.2, D, 1.5), (W / 2 - 0.1, 0.5, 0.2, D - 1, 1.1)):
            b.box(wall, w, d, h, x, y, 0.3 + h / 2, bev=0.03)
        for cx in (-1, 1):
            for cy in (-1, 1):
                b.box('woodDark', 0.18, 0.18, 2.6, cx * W / 2, cy * D / 2, 1.6, bev=0.03)
        b.box('woodDark', W, 0.16, 0.16, 0, D / 2, 2.85, bev=0.02)
        for k in range(4):   # erste Dachsparren
            x = -W / 2 + 0.3 + k * (W - 0.6) / 3
            b.box('woodDark', 0.12, D * 0.62, 0.12, x, D / 4, 3.3, rx=0.55, bev=0.01)
    # Gerüst: Stangen + Bretter rundherum vorne/links
    pole = 'woodWeathered'
    H = 3.4
    for (x, y) in ((-W / 2 - 0.7, -D / 2 - 0.7), (W / 2 + 0.7, -D / 2 - 0.7), (-W / 2 - 0.7, D / 2 + 0.3), (0, -D / 2 - 0.7)):
        b.cyl(pole, 0.06, 0.06, H, 6, x, y, H / 2)
    for z in (1.4, 2.6):
        b.box('wood', W + 1.5, 0.55, 0.06, 0, -D / 2 - 0.7, z, bev=0.01)
        b.box('wood', 0.55, D + 1.0, 0.06, -W / 2 - 0.7, -0.2, z, bev=0.01)
        b.box(pole, W + 1.5, 0.05, 0.05, 0, -D / 2 - 0.95, z + 0.6, bev=0)
    for k in range(3):   # Querstreben
        b.box(pole, 0.05, 0.05, 1.6, -W / 4 + k * W / 4, -D / 2 - 0.95, 0.8, ry=0.7, bev=0)
    # Leiter
    b.push(W / 2 + 1.15, -D / 2 - 0.3, 0, rz=0.0)
    for sx in (-1, 1):
        b.box(pole, 0.06, 0.06, 2.9, sx * 0.22, 0, 1.4, rx=-0.2, bev=0)
    for k in range(7):
        b.box('wood', 0.44, 0.05, 0.05, 0, 0.04 + k * 0.08, 0.25 + k * 0.38, bev=0)
    b.pop()
    # Baustoffe: Bretterstapel, Steine/Lehmziegel, Eimer, Werkzeug
    for k in range(5):
        b.box('wood', 2.2, 0.32, 0.06, -W / 2 + 0.4, -D / 2 - 1.9 + 0.02 * k, 0.05 + k * 0.07, rz=0.08 * (k % 2), bev=0.01)
    brick = 'adobe' if clay or round_r else 'stone'
    for k in range(9):
        b.box(brick, 0.34, 0.2, 0.16, W / 2 - 0.2 + (k % 3) * 0.36, -D / 2 - 1.7 + (k // 3 % 2) * 0.22, 0.08 + (k // 6) * 0.17, bev=0.03)
    b.cyl('woodDark', 0.17, 0.2, 0.3, 8, W / 2 + 0.6, -D / 2 - 2.3, 0.15)
    b.cyl('dirt' if not clay else 'adobeDark', 0.16, 0.16, 0.03, 8, W / 2 + 0.6, -D / 2 - 2.3, 0.3)
    b.box('woodDark', 0.06, 0.06, 0.9, W / 2 + 0.6, -D / 2 - 2.3, 0.6, rx=0.3, bev=0)
    collider(b, 'col_main', 0, 0, W + 0.6, D + 0.6)
    collider(b, 'col_front', 0, -D / 2 - 0.7, W + 1.6, 0.6)
    return b


# ---------------------------------------------------------------------------
#  Kleinteile für settlement.glb
# ---------------------------------------------------------------------------
def plot_sign():
    """Schild „BAUPLATZ“ an zwei Pfosten"""
    b = Builder('plot_sign')
    for sx in (-1, 1):
        b.box('woodDark', 0.12, 0.12, 1.5, sx * 0.62, 0, 0.75, bev=0.02)
        b.cyl('woodDark', 0.09, 0.02, 0.12, 4, sx * 0.62, 0, 1.56, rz=math.pi / 4)
    b.box('wood', 1.5, 0.08, 0.5, 0, -0.04, 1.15, bev=0.03)
    b.box('woodWeathered', 1.38, 0.06, 0.4, 0, -0.07, 1.15, bev=0.01)
    text(b, 'ink', 'BAUPLATZ', 0.22, 0, -0.1, 1.13, depth=0.015)
    # kleiner Hammer + Kelle als Zeichen
    b.box('woodDark', 0.05, 0.05, 0.3, 0.58, -0.1, 0.78, ry=0.6, bev=0)
    b.box('iron', 0.14, 0.08, 0.07, 0.66, -0.1, 0.9, ry=0.6, bev=0.01)
    collider(b, 'col_main', 0, 0, 1.5, 0.3)
    return b


def job_board():
    """Auftragstafel: Holztafel mit Dach und Pergamentzetteln"""
    b = Builder('job_board')
    for sx in (-1, 1):
        b.box('woodDark', 0.16, 0.16, 2.5, sx * 1.05, 0, 1.25, bev=0.03)
    b.box('woodWeathered', 2.2, 0.1, 1.4, 0, 0, 1.45, bev=0.03)
    b.box('woodDark', 2.3, 0.14, 0.12, 0, -0.02, 2.17, bev=0.02)
    b.box('woodDark', 2.3, 0.14, 0.12, 0, -0.02, 0.73, bev=0.02)
    # kleines Dach
    for sy in (-1, 1):
        b.box('roofRed', 2.6, 0.55, 0.08, 0, sy * 0.24, 2.6, rx=-sy * 0.55, bev=0.02)
    b.box('woodDark', 2.7, 0.12, 0.12, 0, 0, 2.75, bev=0.02)
    text(b, 'ink', 'AUFTRÄGE', 0.17, 0, -0.08, 2.0, depth=0.012)
    # Pergamentzettel (drei Aufträge + ein Steckbrief)
    rnd = random.Random(4)
    for k, (x, z) in enumerate(((-0.72, 1.35), (-0.22, 1.45), (0.28, 1.32), (0.78, 1.4))):
        rz = rnd.uniform(-0.12, 0.12)
        col = 'linen' if k < 3 else 'cream'
        b.box(col, 0.42, 0.03, 0.55, x, -0.07, z, ry=rz, bev=0.005)
        for l in range(3):
            b.box('woodDark', 0.28, 0.035, 0.025, x, -0.09, z + 0.12 - l * 0.09, ry=rz, bev=0)
        b.ico('roofRed', 0.035, x, -0.1, z + 0.24)
        if k == 3:   # Steckbrief: Kopf-Umriss
            b.cyl('ink', 0.1, 0.1, 0.02, 8, x, -0.09, z + 0.02, rx=math.pi / 2)
    b.empty('fx_light', 0, -0.4, 2.3, (0.2, 0.2, 0.2))
    collider(b, 'col_main', 0, 0, 2.4, 0.4)
    return b


def cage_kokon():
    """Spinnenkokon an einem Baum, umgeben von Netzfäden"""
    b = Builder('cage_kokon')
    b.cyl('woodWalnut', 0.45, 0.6, 4.5, 8, 0.6, 0.6, 2.25, bev=0.05)
    for k in range(3):
        b.cyl('woodWalnut', 0.15, 0.05, 1.6, 6, 0.6 + (k - 1) * 0.5, 0.6, 3.8 + k * 0.3, ry=(k - 1) * 0.9)
    b.ico('crystal', 0.55, 0, 0, 1.0, sx=0.85, sy=0.8, sz=1.6, sub=2)     # Kokon
    for k in range(8):
        b.cyl('cream', 0.58 - abs(k - 3.5) * 0.08, 0.58 - abs(k - 3.5) * 0.08, 0.04, 12, 0, 0, 0.25 + k * 0.2, rx=0.1 * (k % 2))
    for k in range(6):   # Netzfäden
        a = k * math.pi / 3
        b.box('cream', 2.2, 0.02, 0.02, math.cos(a) * 1.0, math.sin(a) * 1.0, 0.6 + k * 0.25, rz=a, ry=0.3, bev=0)
    b.empty('fx_web', 0, 0, 1.0, (0.4, 0.4, 0.4))
    collider(b, 'col_main', 0.3, 0.3, 1.6, 1.6)
    return b


def cage_baum():
    """Hohler Baum, ein Felsbrocken liegt vor der Öffnung"""
    b = Builder('cage_baum')
    rnd = random.Random(2)
    for k in range(10):   # Stamm aus Brettern (hohl, vorne offen)
        a = k / 10 * math.pi * 2
        if k in (7, 8):
            continue
        b.push(math.cos(a) * 1.0, math.sin(a) * 1.0, 0, rz=a + math.pi / 2)
        b.box('woodWalnut', 0.7, 0.3, 3.6 + rnd.uniform(-0.4, 0.6), 0, 0, 1.9, bev=0.05)
        b.pop()
    b.cyl('ink', 0.85, 0.85, 3.0, 10, 0, 0, 1.5)
    for k in range(5):
        b.ico(['leaf', 'mossDark', 'moss'][k % 3], 0.9, rnd.uniform(-0.7, 0.7), rnd.uniform(-0.7, 0.7), 4.2 + k * 0.3, sz=0.7)
    for k in range(4):   # Wurzeln
        a = k * 1.6 + 0.3
        b.cyl('woodWalnut', 0.2, 0.05, 1.4, 6, math.cos(a) * 1.3, math.sin(a) * 1.3, 0.15, ry=math.pi / 2 * 0.85, rz=a)
    for k in range(5):
        mushroom(b, rnd.uniform(-1.6, 1.6), rnd.uniform(-1.6, -1.1), rnd.uniform(1.0, 1.6), 'roofRed')
    # Felsbrocken (eigenes Teil: wird beim Befreien weggeschoben)
    def rock(s):
        s.ico('stone', 0.85, 0, 0, 0.7, sx=1.15, sy=0.9, sz=0.85, sub=1)
        s.ico('stoneDark', 0.4, 0.5, -0.3, 0.35, sz=0.7)
        s.ico('moss', 0.35, -0.2, 0, 1.3, sz=0.4)
    b.part('cage_rock', rock, 0.2, -1.35, 0)
    collider(b, 'col_main', 0, 0.2, 2.2, 2.0)
    return b


def cage_wagen():
    """Umgestürzter Karawanenwagen mit Ladung und Seilen"""
    b = Builder('cage_wagen')
    b.push(0.4, 0.6, 0, rz=0.25)
    b.push(0, 0, 0.9, ry=1.35)   # auf die Seite gekippt
    b.box('woodWeathered', 3.2, 1.6, 0.12, 0, 0, 0, bev=0.03)
    for sy in (-1, 1):
        b.box('woodOak', 3.2, 0.1, 0.6, 0, sy * 0.78, 0.3, bev=0.02)
    for k in range(4):   # Planenbögen
        b.cyl('linen', 0.82, 0.82, 0.5, 10, -1.2 + k * 0.8, 0, 0.6, rx=math.pi / 2)
    b.pop()
    for (x, y, ry) in ((-1.0, -0.9, 0.2), (1.0, -0.8, -0.1)):
        b.push(x, y, 0.55, rx=math.pi / 2 + 0.1)
        b.cyl('woodDark', 0.55, 0.55, 0.1, 10, 0, 0, 0)
        b.cyl('iron', 0.58, 0.58, 0.06, 10, 0, 0, 0)
        b.pop()
    b.pop()
    rnd = random.Random(3)
    for k in range(6):   # verstreute Ladung
        x, y = rnd.uniform(-2.2, 2.2), rnd.uniform(-2.2, -1.2)
        if k % 2:
            crate(b, x, y, s=0.5, rz=rnd.uniform(0, 1))
        else:
            pot(b, x, y, 0.9, rnd.choice(['adobeDark', 'turquoise']))
    b.box('linen', 0.8, 0.5, 0.45, -2.2, 0.2, 0.22, rz=0.4, bev=0.12)
    # Pfahl mit Seilen (hier sitzt Tarek gefesselt)
    b.cyl('woodWeathered', 0.12, 0.14, 1.6, 6, -0.2, -1.2, 0.8)
    for k in range(3):
        b.cyl('hemp', 0.17, 0.17, 0.08, 8, -0.2, -1.2, 0.5 + k * 0.3, rx=0.1)
    b.empty('fx_rope', -0.2, -1.2, 1.0, (0.3, 0.3, 0.3))
    collider(b, 'col_main', 0.4, 0.8, 3.4, 2.0)
    return b


def cage_tuer():
    """Verschüttete Tempeltür im Sandsteinfelsen, davor ein Sandhügel"""
    b = Builder('cage_tuer')
    b.box('sandstone', 4.4, 1.6, 3.6, 0, 0.8, 1.8, bev=0.12)
    b.box('sandstoneDark', 4.6, 1.7, 0.4, 0, 0.8, 3.7, bev=0.08)
    b.box('sandstoneLight', 2.2, 0.3, 2.8, 0, 0.0, 1.4, bev=0.06)
    b.box('night', 1.5, 0.12, 2.3, 0, -0.12, 1.15, bev=0)
    b.cyl('sunDisc', 0.35, 0.35, 0.08, 12, 0, -0.18, 2.55, rx=math.pi / 2)
    for sx in (-1, 1):
        b.box('sandstoneDark', 0.5, 0.5, 3.2, sx * 1.35, -0.05, 1.6, bev=0.06)
    # Sandhaufen (eigenes Teil: verschwindet beim Freiräumen)
    def sand(s):
        s.ico('sand', 1.3, 0, 0, 0.0, sx=1.4, sy=0.9, sz=0.75, sub=2)
        s.ico('sandDark', 0.6, -0.8, -0.3, 0.2, sz=0.5)
        s.ico('sandstoneDark', 0.35, 0.7, -0.4, 0.35, sz=0.8)
    b.part('cage_sand', sand, 0, -0.6, 0)
    collider(b, 'col_main', 0, 0.8, 4.4, 1.8)
    return b


def cage_felsnadel():
    """Felsnadel: hoher, schmaler Felsen; oben sitzt Ayla, ein Seilring liegt unten"""
    b = Builder('cage_felsnadel')
    for k in range(6):
        r0 = 1.5 - k * 0.12
        b.cyl(['mesaRed', 'mesaBand', 'mesaRed', 'mesaDark'][k % 4], r0, r0 - 0.12, 0.9, 7, 0, 0, 0.45 + k * 0.9, rz=k * 0.3)
    b.cyl('mesaDark', 1.0, 0.95, 0.15, 7, 0, 0, 5.5)
    b.empty('spot_top', 0, 0, 5.6, (0.3, 0.3, 0.3))
    for k in range(5):
        a = k * 1.3
        b.ico('mesaDark', 0.4, math.cos(a) * 1.6, math.sin(a) * 1.6, 0.2, sz=0.6)
    # Seil (eigenes Teil: wird beim Befreien heruntergelassen)
    def rope(s):
        s.cyl('hemp', 0.04, 0.04, 5.2, 5, 0, 0, -2.6)
        for k in range(8):
            s.cyl('hemp', 0.06, 0.06, 0.05, 6, 0, 0, -0.4 - k * 0.6)
    b.part('cage_rope', rope, 0.95, -0.35, 5.55)
    b.cyl('hemp', 0.3, 0.3, 0.15, 10, 1.9, -1.3, 0.08)
    collider(b, 'col_main', 0, 0, 3.0, 3.0)
    return b


def merchant_cart():
    """Händlerkarren (Zufallsereignis: von Gegnern umzingelt)"""
    b = Builder('merchant_cart')
    b.box('woodOak', 2.4, 1.3, 0.12, 0, 0, 0.75, bev=0.03)
    for sy in (-1, 1):
        b.box('woodWeathered', 2.4, 0.08, 0.5, 0, sy * 0.62, 1.05, bev=0.02)
        b.push(-0.2, sy * 0.78, 0.55, rx=math.pi / 2)
        b.cyl('woodDark', 0.55, 0.55, 0.1, 10, 0, 0, 0)
        b.cyl('iron', 0.57, 0.57, 0.05, 10, 0, 0, 0)
        b.pop()
    b.box('woodDark', 1.6, 0.08, 0.08, 1.9, 0.3, 0.6, rz=0.1, bev=0)
    b.box('woodDark', 1.6, 0.08, 0.08, 1.9, -0.3, 0.6, rz=-0.1, bev=0)
    for k in range(3):
        b.cyl('clothSun' if k % 2 else 'clothTeal', 0.7, 0.7, 0.4, 10, -0.8 + k * 0.8, 0, 1.25, rx=math.pi / 2)
    crate(b, -0.6, 0, z=0.8, s=0.5)
    pot(b, 0.4, 0.2, 0.8, 'turquoise')
    collider(b, 'col_main', 0.2, 0, 2.8, 1.6)
    return b


def clay_wall():
    b = Builder('clay_wall')
    b.box('adobe', 3.0, 0.45, 1.1, 0, 0, 0.55, bev=0.15)
    b.box('adobeDark', 3.05, 0.5, 0.12, 0, 0, 1.12, bev=0.05)
    collider(b, 'col_main', 0, 0, 3.0, 0.5)
    return b


def cactus_pot():
    b = Builder('cactus_pot')
    pot(b, 0, 0, 1.6, 'adobeDark')
    b.cyl('cactus', 0.16, 0.13, 1.1, 8, 0, 0, 1.1)
    b.cyl('cactus', 0.08, 0.07, 0.4, 6, 0.18, 0, 1.2, ry=1.0)
    b.ico('cactusFlower', 0.08, 0, 0, 1.68)
    return b


PARTS = {
    'scaffold_forester': lambda: scaffold('scaffold_forester', 7.0, 5.5),
    'scaffold_herbal': lambda: scaffold('scaffold_herbal', 6.0, 5.5, wall='plaster'),
    'scaffold_bazaar': lambda: scaffold('scaffold_bazaar', 5.8, 3.2, clay=True),
    'scaffold_observatory': lambda: scaffold('scaffold_observatory', 5.6, 5.6, round_r=2.8),
    'scaffold_desertforge': lambda: scaffold('scaffold_desertforge', 4.3, 4.7, clay=True),
    'plot_sign': plot_sign,
    'job_board': job_board,
    'cage_kokon': cage_kokon,
    'cage_baum': cage_baum,
    'cage_wagen': cage_wagen,
    'cage_tuer': cage_tuer,
    'cage_felsnadel': cage_felsnadel,
    'merchant_cart': merchant_cart,
    'clay_wall': clay_wall,
    'cactus_pot': cactus_pot,
}


# ---------------------------------------------------------------------------
#  Innenräume
# ---------------------------------------------------------------------------
def i_forester():
    b = Builder('interior_forester')
    W, D = 9.0, 6.0
    room(b, W, D, floor='planks', wall='woodWeathered')
    fireplace(b, -2.6, D)
    back_window(b, D, 1.4)
    back_window(b, D, 3.2)
    table(b, 1.4, 0.6)
    bed(b, W / 2 - 1.1, 0.6, blanket='roofGreen', rz=0)
    weapon_rack(b, -0.2, D)
    rug(b, -0.6, -0.6, 2.4, 1.6, col='roofGreen', border='woodWeathered')
    antlers(b, -2.6, D / 2 - 0.05, 2.5, 1.0)
    woodpile(b, -W / 2 + 0.6, -0.8, 2, rz=math.pi / 2)
    hanging_lamp(b, 0.8, 0.2)
    collider(b, 'col_table', 1.4, 0.6, 1.6, 1.1)
    return b


def i_herbal():
    b = Builder('interior_herbal')
    W, D = 8.0, 6.0
    room(b, W, D, floor='stone', wall='plaster')
    back_window(b, D, -2.2)
    back_window(b, D, 2.2)
    shelf(b, 0, D, w=2.4, rows=3, items='jars')
    table(b, -1.6, 0.4, things=False)
    for k in range(5):
        mushroom(b, -2.2 + k * 0.3, 0.4, 1.0, ['roofRed', 'roofOrange', 'wine'][k % 3], z=0.82)
    # Pilzbeete und Kräuterbündel
    for (x, y) in ((2.4, 1.6), (2.4, -0.4)):
        b.box('woodDark', 1.6, 1.0, 0.4, x, y, 0.2, bev=0.03)
        b.box('dirtDark', 1.48, 0.88, 0.05, x, y, 0.41, bev=0)
        rnd = random.Random(int(y * 10 + 5))
        for k in range(7):
            mushroom(b, x + rnd.uniform(-0.6, 0.6), y + rnd.uniform(-0.35, 0.35), rnd.uniform(0.9, 1.5), rnd.choice(['roofRed', 'roofOrange', 'cream']), z=0.42)
    for k in range(6):
        b.cyl(['leaf', 'grassLight', 'leafWarm'][k % 3], 0.04, 0.15, 0.4, 6, -3.2 + k * 0.5, D / 2 - 0.5, 2.3)
    b.cyl('woodDark', 0.35, 0.45, 0.6, 10, -3.0, -1.2, 0.3)          # Kessel
    b.cyl('glowGrassLight', 0.32, 0.32, 0.05, 10, -3.0, -1.2, 0.6)
    b.empty('fx_steam', -3.0, -1.2, 0.7, (0.3, 0.3, 0.3))
    candle(b, -1.2, 0.6, 0.82)
    hanging_lamp(b, 0, 0)
    collider(b, 'col_beds', 2.4, 0.6, 1.7, 3.2)
    collider(b, 'col_table', -1.6, 0.4, 1.6, 1.1)
    collider(b, 'col_pot', -3.0, -1.2, 1.0, 1.0)
    return b


def i_bazaar():
    b = Builder('interior_bazaar')
    W, D = 8.0, 5.5
    room(b, W, D, floor='stone', wall='adobe', beams=False)
    carpet(b, 0, 0, 4.0, 2.6, 'clothRed', 'clothSun')
    carpet(b, -2.6, 1.2, 1.6, 1.2, 'clothTeal', 'linen', rz=0.3)
    for (x, w, c, bd) in ((-2.4, 1.4, 'clothRed', 'clothSun'), (0, 1.6, 'clothTeal', 'linen'), (2.4, 1.4, 'clothSun', 'clothRed')):
        hanging_carpet(b, x, D / 2 - 0.1, 1.7, w, 1.8, c, bd, rz=math.pi)
    rnd = random.Random(8)
    for k in range(9):
        pot(b, W / 2 - 0.6 - (k % 3) * 0.5, -1.6 + (k // 3) * 0.7, rnd.uniform(0.8, 1.4), rnd.choice(['adobeDark', 'turquoise', 'clothSun']))
    for k in range(3):
        crate(b, -W / 2 + 0.6, -1.4 + k * 0.8, s=0.6, rz=rnd.uniform(-0.3, 0.3))
    b.box('linen', 1.0, 0.7, 0.6, -W / 2 + 0.8, 1.6, 0.3, rz=0.3, bev=0.15)
    hanging_lamp(b, 0, 0)
    collider(b, 'col_pots', W / 2 - 1.1, -0.9, 1.8, 2.4)
    collider(b, 'col_crates', -W / 2 + 0.6, -0.6, 0.9, 2.6)
    return b


def i_observatory():
    b = Builder('interior_observatory')
    W, D = 8.0, 6.0
    room(b, W, D, floor='stone', wall='sandstone', beams=False)
    # Sternenmosaik auf dem Boden
    for i in range(8):
        a = i * math.pi / 4
        b.box('turquoise' if i % 2 else 'gold', 1.2, 0.3, 0.03, math.cos(a) * 0.9, math.sin(a) * 0.9, 0.02, rz=a, bev=0)
    b.cyl('night', 0.6, 0.6, 0.03, 12, 0, 0, 0.025)
    # Großes Fernrohr auf Gestell
    b.cyl('woodDark', 0.4, 0.5, 0.8, 8, 2.4, 1.4, 0.4)
    b.push(2.4, 1.4, 0.9, rx=-0.9)
    b.cyl('brass', 0.22, 0.16, 2.4, 10, 0, 0, 1.0)
    b.pop()
    wall_map(b, -1.6, D, w=2.2, h=1.4)
    bookcase(b, 0.9, D)
    table(b, -2.4, -0.2, things=False)
    b.box('cream', 0.8, 0.6, 0.02, -2.4, -0.2, 0.84, rz=0.2, bev=0)     # Sternkarte
    candle(b, -2.0, 0.1, 0.82)
    # Himmelsglobus
    b.cyl('woodDark', 0.08, 0.2, 0.9, 6, -3.2, 1.6, 0.45)
    b.ico('night', 0.38, -3.2, 1.6, 1.25, sub=2)
    for k in range(5):
        b.ico('gold', 0.05, -3.2 + math.cos(k) * 0.36, 1.6 + math.sin(k) * 0.2, 1.25 + math.sin(k * 2) * 0.25)
    hanging_lamp(b, 0, 0.2)
    collider(b, 'col_scope', 2.4, 1.4, 1.2, 1.2)
    collider(b, 'col_table', -2.4, -0.2, 1.6, 1.1)
    return b


def i_desertforge():
    b = Builder('interior_desertforge')
    W, D = 8.0, 5.5
    room(b, W, D, floor='stone', wall='adobe', beams=False)
    # Esse aus Lehm an der Rückwand
    b.box('adobe', 2.0, 1.2, 1.0, -1.8, D / 2 - 0.7, 0.5, bev=0.15)
    b.box('adobeDark', 1.6, 0.9, 0.1, -1.8, D / 2 - 0.7, 1.02, bev=0.02)
    for k in range(6):
        b.ico('glowEmber', 0.14, -2.3 + (k % 3) * 0.45, D / 2 - 0.9 + (k // 3) * 0.4, 1.08, sz=0.6)
    b.cyl('adobeDark', 0.6, 0.3, 1.6, 6, -1.8, D / 2 - 0.6, 2.0)
    b.empty('fx_fire', -1.8, D / 2 - 0.8, 1.1, (0.3, 0.3, 0.3))
    # Amboss, Werkbank, Werkzeugwand
    b.box('sandstoneDark', 0.6, 0.6, 0.5, 0.6, 0.2, 0.25, bev=0.05)
    b.box('iron', 0.75, 0.34, 0.2, 0.6, 0.2, 0.62, bev=0.04)
    b.box('iron', 0.3, 0.24, 0.12, 0.6, 0.2, 0.47, bev=0.02)
    weapon_rack(b, 1.8, D)
    counter(b, 2.6, -0.6, 1.8, 0.8)
    for k in range(4):
        pot(b, -W / 2 + 0.6, -1.5 + k * 0.6, 0.8, 'adobeDark')
    b.box('woodWeathered', 1.1, 0.5, 0.5, -0.2, -1.4, 0.25, bev=0.04)
    b.box('water', 0.95, 0.36, 0.05, -0.2, -1.4, 0.47, bev=0)
    collider(b, 'col_forge', -1.8, D / 2 - 0.7, 2.2, 1.4)
    collider(b, 'col_anvil', 0.6, 0.2, 0.8, 0.8)
    collider(b, 'col_counter', 2.6, -0.6, 1.9, 0.9)
    collider(b, 'col_trough', -0.2, -1.4, 1.2, 0.6)
    return b


INTERIORS = {
    'interior_forester': i_forester,
    'interior_herbal': i_herbal,
    'interior_bazaar': i_bazaar,
    'interior_observatory': i_observatory,
    'interior_desertforge': i_desertforge,
}


# ---------------------------------------------------------------------------
#  Export + Vorschau
# ---------------------------------------------------------------------------
def _light_cam(cx, cy, size, w, h, loc):
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=300, location=(cx, cy, -0.01))
    bpy.context.active_object.data.materials.append(material('grass'))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.color = hex_rgb(PAL['sunlight']); sun.energy = 4.0; sun.angle = 0.1
    so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
    so.rotation_euler = (math.radians(50), 0, math.radians(-50))
    world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (*hex_rgb(PAL['skyFill']), 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = size
    co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co)
    co.location = (cx + loc[0], cy + loc[1], loc[2])
    co.rotation_euler = (Vector((cx, cy, 1.5)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = co
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.view_settings.view_transform = 'Standard'


def preview(path, builders, spacing=11.0, per_row=5):
    clear()
    n = len(builders)
    for i, fn in enumerate(builders):
        r = fn().finish()
        r.location = ((i % per_row) * spacing, -(i // per_row) * spacing, 0)
    rows = (n + per_row - 1) // per_row
    cx, cy = (min(n, per_row) - 1) * spacing / 2, -(rows - 1) * spacing / 2
    _light_cam(cx, cy, min(n, per_row) * spacing + 2, 2400, int(2400 * (rows * spacing + 6) / (min(n, per_row) * spacing + 2) * 0.62), (0, -40, 34))
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    only = [x for x in os.environ.get('ONLY', '').split(',') if x]
    want = lambda k: not only or k in only
    # Häuser + Innenräume: je eine Datei
    for name, fn in {**HOUSES, **INTERIORS}.items():
        if not want(name):
            continue
        clear()
        export(fn().finish(), os.path.join(OUT, name + '.glb'))
        print('exportiert', name)
    # Kleinteile in eine Datei
    if want('settlement'):
        clear()
        roots = [fn().finish() for fn in PARTS.values()]
        bpy.ops.object.select_all(action='DESELECT')
        for r in roots:
            for o in [r, *r.children_recursive]:
                o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'settlement.glb'), export_format='GLB',
                                  use_selection=True, export_apply=True, export_yup=True)
        print('exportiert settlement.glb')
    if args:
        base = args[0].rsplit('.', 1)[0]
        preview(base + '_haeuser.png', list(HOUSES.values()))
        preview(base + '_geruest.png', [PARTS[k] for k in PARTS if k.startswith('scaffold')])
        preview(base + '_teile.png', [PARTS[k] for k in PARTS if not k.startswith('scaffold')], spacing=7.0, per_row=5)
        preview(base + '_innen.png', list(INTERIORS.values()), spacing=12.0)
        print('Vorschau', base)
