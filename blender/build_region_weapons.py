"""
Regionswaffen (Kaladronien Schritt 8): für jede Region eine eigene Variante jedes Waffentyps in 4 Stufen,
dazu legendäre Boss-Waffen. Gleiche Achsen und Bausteine wie blender/build_weapons.py.

    assets/models/weapons/<region>_<typ>_<stufe>.glb     region: wald | wueste | frost
                                                         typ: sword shield bow quiver staff nature mace axe
    assets/models/weapons/boss_<boss>_<typ>.glb          Boss-Waffen

Stil je Region:
  wald    Holz, Rinde, Ranken, Moos, Bernstein, Spinnenseide        (leuchtet: glowAmber, glowSpore)
  wueste  Sandstein, Bronze, Kupfer, Sonne und Skorpion, Stoff       (leuchtet: glowSun, glowEmber)
  frost   Gletschereis, Frostkristall, dunkler Stahl, Runen, Pelz    (leuchtet: glowFrost)
Stufe 0 schlicht, 1 mit Akzenten, 2 mit Steinen/Beschlägen und leisem Leuchten, 3 prunkvoll mit schwebenden Teilen.

Aufruf:  bl/bin/python blender/build_region_weapons.py [wald|wueste|frost|boss|ids …] [--render ordner] [--no-export]
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K  # noqa: E402
from itemkit import D, lathe, sweep, circle, box, plate, rivet, ico, gem, leaf  # noqa: E402
import build_weapons as W  # noqa: E402
from build_weapons import (blade, runes, grip_wrap, wire_wrap, straight_guard, curved_guard, pommel_round,  # noqa: E402
                           pommel_wheel, shield_back, round_body, boss, bow_body, bow_string, nocks, shaft, prongs,
                           float_part, ZROT, emblem)

OUT = W.OUT
Y = Vector((0, 1, 0))
Z = Vector((0, 0, 1))
X = Vector((1, 0, 0))
REGIONS = ('wald', 'wueste', 'frost')
TYPES = ('sword', 'shield', 'bow', 'quiver', 'staff', 'nature', 'mace', 'axe')


def ring_at(bm, mi, y, r, h=0.012, segs=8, bulge=1.15):
    lathe(bm, [(y - h / 2, r), (y, r * bulge), (y + h / 2, r)], segs=segs, mi=mi)


def twisted(bm, mi, y0, y1, r, strands=3, turns=2.0, sr=None, mi2=None, n=16):
    """Gedrehte Stränge um die Y-Achse (Wurzelholz, Ranken, Wicklungen)."""
    sr = sr or r * 0.55
    for k in range(strands):
        ph = 2 * math.pi * k / strands
        pts = [Vector((math.cos(ph + turns * 2 * math.pi * i / (n - 1)) * r, y0 + (y1 - y0) * i / (n - 1),
                       math.sin(ph + turns * 2 * math.pi * i / (n - 1)) * r)) for i in range(n)]
        sweep(bm, pts, circle(sr, 5), up=Z, mi=(mi2 if (mi2 is not None and k % 2) else mi))


def spores(bm_name, M, c, n, spread, r=0.007, mat='glowSpore', seed=1):
    """Schwebende Teilchen (eigenes float_-Objekt: schwebt im Spiel)."""
    fb = float_part(bm_name)
    rnd = random.Random(seed)
    for i in range(n):
        p = c + Vector((rnd.uniform(-1, 1) * spread, rnd.uniform(-1, 1) * spread * 1.4, rnd.uniform(-1, 1) * spread))
        ico(fb, p, r * rnd.uniform(0.7, 1.3), mi=M(mat), sub=1)
    return fb


def leaves_around(bm, M, c, n, size, mi_name='moss', tilt=0.8, seed=2):
    rnd = random.Random(seed)
    for k in range(n):
        a = 2 * math.pi * k / n + rnd.uniform(-0.2, 0.2)
        d = Vector((math.cos(a), 0, math.sin(a)))
        leaf(bm, c + d * 0.01, d.cross(Y).normalized(), (d * tilt + Y).normalized(), size * rnd.uniform(0.8, 1.15), M(mi_name), fold=0.008)


# ===========================================================================
#  SCHWERTER
# ===========================================================================
def wald_sword(t):
    def mk(bm, M):
        L = 0.52 + 0.08 * t
        blade(bm, M('ironBlade' if t < 1 else 'steel'), L, 0.03 - 0.002 * t, 0.006, y0=0.065, taper=0.72, tip=0.16,
              fuller=0.55 if t >= 1 else 0.0, rings=6)
        # Parierstange aus verdrehtem Wurzelholz (Enden laufen in Wurzelspitzen aus)
        for s in (1, -1):
            pts = [Vector((s * 0.008, 0.058, 0)), Vector((s * 0.04, 0.062, 0.006)), Vector((s * 0.07, 0.07 + 0.01 * t, -0.004)),
                   Vector((s * (0.085 + 0.01 * t), 0.09 + 0.012 * t, 0.004))]
            sweep(bm, pts, circle(0.011, 6), up=Z, mi=M('barkLight'), scale=[1.2, 1.0, 0.7, 0.25], twist=1.5)
        lathe(bm, [(0.05, 0.016), (0.058, 0.02), (0.066, 0.014)], segs=8, mi=M('bark'))
        # Griff: verdrehtes Wurzelholz
        lathe(bm, [(-0.07, 0.011), (0.048, 0.011)], segs=8, mi=M('bark'))
        twisted(bm, M('barkLight'), -0.068, 0.046, 0.011, strands=3, turns=1.3, sr=0.0055, mi2=M('bark'))
        if t >= 1:      # Ranke wickelt sich um die Klingenwurzel
            pts = [Vector((math.cos(a) * 0.012, 0.07 + a * 0.012, math.sin(a) * 0.009)) for a in (i * 0.6 for i in range(10 + 3 * t))]
            sweep(bm, pts, circle(0.0028, 4), up=Z, mi=M('vine'))
            for i in range(1 + t):
                leaf(bm, pts[3 + i * 2], Z, Vector((0.6, 1, 0)).normalized(), 0.022, M('moss'), fold=0.003)
        # Knauf: Bernstein in Wurzelkrallen
        g = M('amber' if t < 2 else 'glowAmber')
        ico(bm, Vector((0, -0.088, 0)), 0.017 + 0.003 * t, mi=g, sub=2, scale=(1, 1.2, 1))
        for k in range(3 + (t >= 2)):
            a = 2 * math.pi * k / (3 + (t >= 2))
            d = Vector((math.cos(a), 0, math.sin(a)))
            sweep(bm, [Vector((0, -0.068, 0)) + d * 0.008, Vector((0, -0.08, 0)) + d * 0.02, Vector((0, -0.1, 0)) + d * 0.012],
                  circle(0.004, 4), up=d, mi=M('barkLight'), scale=[1, 0.9, 0.4])
        if t >= 2:
            for s in (1, -1):
                gem(bm, Vector((0, 0.07, s * 0.007)), 0.006, 0.007, M('glowAmber'), n=6, up=Vector((0, 0, s)))
        if t == 3:
            leaves_around(bm, M, Vector((0, 0.064, 0)), 5, 0.035, seed=4)
            spores('spores', M, Vector((0, 0.35, 0)), 6, 0.05, seed=3)
    return mk


def scimitar_blade(bm, M, L, w, mat, edge_mat, curve=0.06, y0=0.065):
    """Krummklinge in der XY-Ebene (Schneide +X, Rücken −X), zur Spitze hin gebogen."""
    n = 10
    back, front = [], []
    for i in range(n + 1):
        u = i / n
        cx = curve * (u ** 2) * (1 if u < 0.85 else 1)
        hw = w * (1 + 0.45 * math.sin(min(u, 0.85) / 0.85 * math.pi * 0.9)) * (1 - max(0, u - 0.82) / 0.18 * 0.95)
        y = y0 + L * u
        back.append((cx - hw * 0.55, y))
        front.append((cx + hw, y))
    tip = (curve * 1.05 + w * 0.2, y0 + L * 1.04)
    poly = front + [tip] + list(reversed(back))
    plate(bm, poly, X, Y, thick_fn=lambda a, b: 0.006 - 0.004 * max(0, a - 0.0) / max(w, 0.001) * 0.6, mi=mat)
    # helle geschliffene Schneide
    sweep(bm, [Vector((x - 0.002, y, 0)) for x, y in front[1:]] + [Vector((tip[0] - 0.002, tip[1] - 0.004, 0))],
          [(0.004, 0.0018), (-0.004, 0.0018), (-0.004, -0.0018), (0.004, -0.0018)], up=Z, mi=edge_mat)


def wueste_sword(t):
    def mk(bm, M):
        L = 0.5 + 0.08 * t
        scimitar_blade(bm, M, L, 0.024 + 0.002 * t, M('steel' if t else 'ironBlade'), M('steel'), curve=0.05 + 0.012 * t)
        # Bronzeschutz (Parier mit nach unten gebogenen Enden)
        curved_guard(bm, M('bronze' if t < 3 else 'oldGold'), 0.058, 0.08 + 0.01 * t, bend=0.025, r=0.009, down=True)
        box(bm, Vector((0.004, 0.072, 0)), (0.02, 0.012, 0.008), mi=M('bronze' if t < 3 else 'oldGold'), bevel=0.003)
        # Stoffwicklung am Griff
        lathe(bm, [(-0.07, 0.012), (0.05, 0.012)], segs=8, mi=M('woodWalnut'))
        grip_wrap(bm, M('sandCloth' if t < 2 else 'sunCloth'), -0.068, 0.046, 0.0125, bands=6, tilt=22)
        # Knauf: Kupferkugel, ab Stufe 2 Sonnenscheibe
        if t < 2:
            pommel_round(bm, M('copper'), -0.082, 0.02)
        else:
            lathe(bm, [(-0.075, 0.01), (-0.08, 0.02), (-0.086, 0.01)], segs=10, mi=M('copper'))
            c = Vector((0, -0.1, 0))
            lathe(bm, [(-0.006, 0.0), (-0.006, 0.022), (0.006, 0.022), (0.006, 0.0)], segs=12, mi=M('bronze'), center=c,
                  rot=Matrix.Rotation(math.pi / 2, 3, 'X'))
            for k in range(8):
                a = 2 * math.pi * k / 8
                plate(bm, [(0.02, -0.005), (0.034, 0), (0.02, 0.005)], Vector((math.cos(a), math.sin(a), 0)),
                      Vector((-math.sin(a), math.cos(a), 0)), origin=c, thick=0.003, mi=M('bronze'))
            gem(bm, c + Vector((0, 0, 0.006)), 0.01, 0.01, M('glowSun' if t == 3 else 'amber'), n=6, up=Z)
            gem(bm, c - Vector((0, 0, 0.006)), 0.01, 0.01, M('glowSun' if t == 3 else 'amber'), n=6, up=-Z)
        if t >= 1:     # Ziernieten am Ricasso
            for y in (0.08, 0.1):
                rivet(bm, Vector((0.0, y, 0.006)), Z, r=0.004, mi=M('bronze'))
        if t == 3:     # rote Quaste
            sweep(bm, [Vector((0, -0.11, 0)), Vector((0.01, -0.15, 0.01)), Vector((0.006, -0.2, 0.02))], circle(0.006, 5),
                  up=Z, mi=M('sunCloth'), scale=[0.6, 1, 1.4])
    return mk


def ice_blade(bm, M, L, w, t, y0=0.065):
    """Eisklinge: facettierte Klinge aus Gletschereis mit tieferem Kern, ab Stufe 2 Runen, Stufe 3 Zacken."""
    blade(bm, M('glacier'), L, w, 0.008, y0=y0, taper=0.7, tip=0.2, ridge=1.5, rings=6)
    lathe(bm, [(y0 + 0.01, 0.006), (y0 + L * 0.8, 0.004), (y0 + L * 0.95, 0.0)], segs=4, mi=M('glacierDeep'), sz=0.5, sx=1.4)
    if t >= 2:
        runes(bm, M('glowFrost'), y0 + 0.05, y0 + L * 0.6, depth=0.008 * 0.45 + 0.0015, n=5)
    if t == 3:
        for s in (1, -1):
            for k in range(3):
                y = y0 + L * (0.25 + 0.2 * k)
                gem(bm, Vector((s * w * 0.95, y, 0)), 0.006, 0.03, M('glacier'), n=4, up=Vector((s * 0.8, 0.6, 0)).normalized())


def frost_sword(t):
    def mk(bm, M):
        L = 0.56 + 0.08 * t
        if t == 0:
            blade(bm, M('frostBlade'), L, 0.027, 0.006, y0=0.065, taper=0.7, tip=0.17, fuller=0.6)
            lathe(bm, [(0.08, 0.0), (0.1, 0.004), (0.2, 0.0)], segs=4, mi=M('glacier'), sz=0.3)
        else:
            ice_blade(bm, M, L, 0.028 + 0.002 * t, t)
        straight_guard(bm, M('frostSteel'), 0.058, 0.085 + 0.01 * t, h=0.013, d=0.018, ends=True)
        if t >= 1:
            for s in (1, -1):
                gem(bm, Vector((s * (0.05 + 0.005 * t), 0.058, 0)), 0.008, 0.022, M('glacier' if t < 2 else 'glowFrost'), n=5,
                    up=Vector((s, 0.3, 0)).normalized())
        # Pelzgriff
        lathe(bm, [(-0.075, 0.013), (0.05, 0.013)], segs=8, mi=M('leatherNut'))
        for i in range(5):
            y = -0.065 + i * 0.024
            lathe(bm, [(y - 0.01, 0.0145), (y, 0.018), (y + 0.01, 0.0145)], segs=7, mi=M('furPale' if i % 2 == 0 else 'furLight'))
        lathe(bm, [(-0.078, 0.016), (-0.072, 0.019), (-0.066, 0.015)], segs=8, mi=M('frostSteel'))
        # Knauf: Stahl mit Kristall
        if t < 2:
            pommel_round(bm, M('frostSteel'), -0.09, 0.02)
        else:
            lathe(bm, [(-0.078, 0.012), (-0.085, 0.02), (-0.095, 0.014)], segs=8, mi=M('frostSteel'))
            gem(bm, Vector((0, -0.105, 0)), 0.014, 0.045, M('glowFrost'), n=6, up=-Y)
        if t == 3:
            fb = float_part('shards')
            for k in range(4):
                a = 2 * math.pi * k / 4 + 0.3
                gem(fb, Vector((math.cos(a) * 0.05, 0.3 + 0.12 * k, math.sin(a) * 0.03)), 0.007, 0.03, M('glowFrost'), n=4,
                    up=Vector((math.cos(a), 1, 0)).normalized())
    return mk


# ===========================================================================
#  SCHILDE  (Vorderseite +Z, Ursprung am Griff)
# ===========================================================================
def ring_on_shield(bm, mi, r, z, w=0.006, h=0.004, segs=24):
    lathe(bm, [(z - h, r - w), (z + h, r - w), (z + h, r + w), (z - h, r + w)], segs=segs, mi=mi, rot=ZROT)


def wald_shield(t):
    def mk(bm, M):
        r, z = 0.27 + 0.01 * t, 0.045
        round_body(bm, M('bark'), r, z, 0.013, dome=0.02)
        # Rindenstruktur: senkrechte Wülste
        rnd = random.Random(5 + t)
        for k in range(9):
            x = -r * 0.8 + k * r * 0.2
            hh = math.sqrt(max(r * r * 0.85 - x * x, 0.001))
            sweep(bm, [Vector((x + rnd.uniform(-0.01, 0.01), y, z + 0.016 + 0.018 * (1 - (x * x + y * y) / (r * r)))) for y in
                       (-hh, -hh * 0.3, hh * 0.3, hh)], circle(0.006, 4, sz=0.5), up=Z, mi=M('barkLight' if k % 2 else 'bark'))
        # Rankenmuster: Ring + geschwungene Ranken
        rim_mat = M('vine')
        ring_on_shield(bm, rim_mat, r * 0.97, z + 0.014, w=0.008, h=0.006)
        for k in range(3 + t):
            a0 = 2 * math.pi * k / (3 + t)
            pts = []
            for i in range(9):
                u = i / 8
                rr = r * (0.85 - 0.55 * u)
                a = a0 + u * 1.6
                pts.append(Vector((math.cos(a) * rr, math.sin(a) * rr, z + 0.03 + 0.012 * u)))
            sweep(bm, pts, circle(0.004, 4), up=Z, mi=M('vine'))
            if t >= 1:
                leaf(bm, pts[4], Z, (pts[5] - pts[3]).normalized(), 0.035, M('moss'), fold=0.004)
        # Buckel: Astknoten, ab Stufe 2 Bernstein
        boss(bm, M('barkLight'), z + 0.02, 0.05, 0.035)
        if t >= 2:
            ico(bm, Vector((0, 0, z + 0.06)), 0.026, mi=M('glowAmber' if t == 3 else 'amber'), sub=2, scale=(1, 1, 0.7))
        if t == 3:
            for k in range(8):
                a = 2 * math.pi * k / 8
                ico(bm, Vector((math.cos(a) * r * 0.95, math.sin(a) * r * 0.95, z + 0.02)), 0.018, mi=M('moss'), sub=1, scale=(1.4, 1.4, 0.7))
            spores('spores', M, Vector((0, 0, z + 0.12)), 6, 0.1, seed=7)
        shield_back(bm, M, h=0.24, z=z - 0.013)
    return mk


def wueste_shield(t):
    def mk(bm, M):
        r, z = 0.26 + 0.01 * t, 0.045
        round_body(bm, M('bronze' if t else 'copper'), r, z, 0.011, dome=0.03)
        rim = [(z - 0.014, r * 0.94), (z - 0.014, r * 1.03), (z + 0.008, r * 1.05), (z + 0.018, r * 0.99), (z + 0.016, r * 0.92)]
        lathe(bm, rim, segs=24, mi=M('copper' if t < 3 else 'oldGold'), rot=ZROT)
        dome = lambda x, y: 0.03 * max(0, 1 - (x * x + y * y) / (r * r)) ** 1.0  # noqa: E731
        # Sonnenmotiv: Strahlen
        n = 12 + 4 * (t >= 2)
        for k in range(n):
            a = 2 * math.pi * k / n
            ln = r * (0.75 if k % 2 == 0 else 0.55)
            pts = [(0.06, -0.012), (ln, 0), (0.06, 0.012)]
            u, v = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            fs = plate(bm, pts, u, v, origin=Vector((0, 0, z + 0.012)), thick=0.002, mi=M('copper' if t < 2 else 'oldGold'))
            W.conform(fs, dome)
        ring_on_shield(bm, M('copper'), 0.075, z + 0.04, w=0.006, h=0.004)
        if t >= 1:       # Nietenkranz
            for k in range(16):
                a = 2 * math.pi * k / 16
                p = Vector((math.cos(a) * r * 0.88, math.sin(a) * r * 0.88, 0))
                rivet(bm, p + Vector((0, 0, z + 0.012 + dome(p.x, p.y))), Z, r=0.005, mi=M('copper'))
        # Sonnenscheibe in der Mitte
        boss(bm, M('bronze' if t < 3 else 'oldGold'), z + 0.03, 0.05, 0.03)
        if t >= 2:
            gem(bm, Vector((0, 0, z + 0.07)), 0.026, 0.03, M('glowSun' if t == 3 else 'amber'), n=8, up=Z)
        if t == 3:       # zwei Skorpione an den Seiten (stilisiert)
            for s in (1, -1):
                c = Vector((s * r * 0.55, -r * 0.35, z + 0.02))
                ico(bm, c, 0.02, mi=M('chitin'), sub=1, scale=(0.8, 1.3, 0.5))
                sweep(bm, [c + Vector((0, 0.02, 0.005)), c + Vector((0, 0.05, 0.015)), c + Vector((s * 0.015, 0.07, 0.02)),
                           c + Vector((s * 0.025, 0.06, 0.025))], circle(0.006, 5), up=Z, mi=M('chitin'), scale=[1, 0.9, 0.7, 0.3])
        shield_back(bm, M, h=0.22, z=z - 0.011)
    return mk


def frost_shield(t):
    def mk(bm, M):
        r, z = 0.27 + 0.01 * t, 0.045
        round_body(bm, M('frostSteel' if t else 'woodWeathered'), r, z, 0.012, dome=0.022)
        rim = [(z - 0.016, r * 0.93), (z - 0.016, r * 1.02), (z + 0.006, r * 1.04), (z + 0.018, r * 0.99), (z + 0.016, r * 0.91)]
        lathe(bm, rim, segs=24, mi=M('frostSteel' if t else 'iron'), rot=ZROT)
        if t == 0:
            for k in range(4):     # Pelzstreifen
                a = math.pi / 4 + k * math.pi / 2
                box(bm, Vector((math.cos(a) * r * 0.55, math.sin(a) * r * 0.55, z + 0.016)), (0.06, 0.02, 0.008),
                    rot=Matrix.Rotation(a, 3, 'Z'), mi=M('furPale'), bevel=0.004)
        dome = lambda x, y: 0.022 * max(0, 1 - (x * x + y * y) / (r * r))  # noqa: E731
        if t >= 1:     # Runenkreis
            ring_on_shield(bm, M('frostSteel'), r * 0.62, z + 0.022, w=0.004, h=0.004)
            for k in range(8):
                a = 2 * math.pi * k / 8
                p = Vector((math.cos(a) * r * 0.78, math.sin(a) * r * 0.78, 0))
                fs = box(bm, p + Vector((0, 0, z + 0.014 + dome(p.x, p.y))), (0.004, 0.016, 0.003),
                         rot=Matrix.Rotation(a + (0.5 if k % 2 else 0), 3, 'Z'), mi=M('glowFrost' if t >= 2 else 'glacier'))
        # Eiskristall-Buckel
        gem(bm, Vector((0, 0, z + 0.02)), 0.05 + 0.006 * t, 0.12 + 0.02 * t, M('glacier' if t < 2 else 'glowFrost'), n=6, up=Z)
        if t >= 2:
            for k in range(6):
                a = 2 * math.pi * k / 6
                gem(bm, Vector((math.cos(a) * 0.07, math.sin(a) * 0.07, z + 0.03)), 0.014, 0.06, M('glacier'), n=4,
                    up=Vector((math.cos(a), math.sin(a), 1.2)).normalized())
        if t == 3:
            lathe(bm, [(z - 0.02, r * 1.0), (z - 0.005, r * 1.08), (z + 0.01, r * 1.0)], segs=20, mi=M('furPale'), rot=ZROT)
            fb = float_part('shards')
            for k in range(5):
                a = 2 * math.pi * k / 5
                gem(fb, Vector((math.cos(a) * 0.12, math.sin(a) * 0.12, z + 0.1)), 0.008, 0.035, M('glowFrost'), n=4, up=Z)
        shield_back(bm, M, h=0.24, z=z - 0.012)
    return mk


# ===========================================================================
#  BÖGEN
# ===========================================================================
def wald_bow(t):
    def mk(bm, M):
        half = 0.6 + 0.04 * t
        pts = bow_body(bm, M('vine' if t < 2 else 'barkLight'), half, 0.1, n=21, thick=1.3 + 0.06 * t)
        # zweiter, gewundener Rankenstrang
        sec = [p + Vector((math.sin(i * 1.3) * 0.006 - 0.004, 0, math.cos(i * 1.3) * 0.008)) for i, p in enumerate(pts[1:-1])]
        sweep(bm, sec, circle(0.0045, 4), up=Z, mi=M('vine'))
        bow_string(bm, M('silk'), pts[0], pts[-1], r=0.0018)
        grip_wrap(bm, M('silk' if t else 'hemp'), -0.05, 0.05, 0.016, bands=4, tilt=0)
        for p in (pts[0], pts[-1]):
            n = 2 + t
            for k in range(n):
                leaf(bm, p + Vector((0.004, -0.02 * k * (1 if p.y > 0 else -1), 0)), Z,
                     Vector((0.7, 0.7 * (1 if p.y > 0 else -1), 0)).normalized(), 0.03 + 0.005 * k, M('moss'), fold=0.003)
        if t >= 2:
            gem(bm, Vector((0.016, 0, 0)), 0.012, 0.03, M('glowAmber' if t == 3 else 'amber'), n=6, up=X)
        if t == 3:
            for y in (-0.35, 0.35):
                i = min(range(len(pts)), key=lambda k: abs(pts[k].y - y))
                ico(bm, pts[i] + Vector((0.01, 0, 0)), 0.012, mi=M('glowSpore'), sub=1)
            spores('spores', M, Vector((0.02, 0, 0)), 6, 0.08, seed=5)
    return mk


def wueste_bow(t):
    def mk(bm, M):
        pts = bow_body(bm, M('woodWalnut'), 0.58 + 0.03 * t, 0.085, recurve=0.08, n=17, thick=1.4)
        sweep(bm, [p + Vector((-0.006, 0, 0)) for p in pts[3:-3]], [(0.004, 0.0), (-0.004, 0.012), (-0.004, -0.012)],
              up=Z, mi=M('horn' if t < 2 else 'chitin'))
        bow_string(bm, M('hemp'), pts[0], pts[-1])
        # Skorpionstachel-Spitzen
        for p, s in ((pts[0], -1), (pts[-1], 1)):
            sweep(bm, [p, p + Vector((0.012, s * 0.025, 0)), p + Vector((0.03, s * 0.03, 0)), p + Vector((0.04, s * 0.018, 0))],
                  circle(0.008, 5), up=Z, mi=M('chitin'), scale=[1, 0.9, 0.6, 0.15])
            if t >= 2:
                ico(bm, p + Vector((0.04, s * 0.018, 0)), 0.006, mi=M('glowVenom' if t == 3 else 'amber'), sub=1)
        grip_wrap(bm, M('sandCloth' if t < 2 else 'sunCloth'), -0.05, 0.05, 0.0175, bands=5, tilt=18)
        for y in (-0.06, 0.06) + ((-0.28, 0.28) if t >= 1 else ()):
            i = min(range(len(pts)), key=lambda k: abs(pts[k].y - y))
            lathe(bm, [(-0.008, 0.017), (0, 0.0195), (0.008, 0.017)], segs=8, mi=M('bronze' if t < 3 else 'oldGold'), center=pts[i], sx=0.7)
        if t >= 2:   # Sonnenscheibe am Griff
            c = Vector((0.02, 0, 0))
            lathe(bm, [(-0.004, 0), (-0.004, 0.02), (0.004, 0.02), (0.004, 0)], segs=10, mi=M('bronze'), center=c,
                  rot=Matrix.Rotation(math.pi / 2, 3, 'Z'))
            gem(bm, c + Vector((0.006, 0, 0)), 0.01, 0.012, M('glowSun' if t == 3 else 'amber'), n=6, up=X)
    return mk


def frost_bow(t):
    def mk(bm, M):
        pts = bow_body(bm, M('horn'), 0.6 + 0.03 * t, 0.095, recurve=0.05 if t >= 1 else 0.0, n=19, thick=1.35)
        bow_string(bm, M('linen' if t < 2 else 'silk'), pts[0], pts[-1])
        nocks(bm, M('frostSteel'), pts, r=0.008)
        # Pelz am Griff
        for i in range(4):
            y = -0.045 + i * 0.03
            lathe(bm, [(y - 0.012, 0.016), (y, 0.021), (y + 0.012, 0.016)], segs=7, mi=M('furPale' if i % 2 == 0 else 'furLight'), sx=0.8)
        # Frostkristalle an den Wurfarmen
        for y in (-0.3, 0.3) + ((-0.5, 0.5) if t >= 2 else ()):
            i = min(range(len(pts)), key=lambda k: abs(pts[k].y - y))
            gem(bm, pts[i] + Vector((0.01, 0, 0)), 0.008 + 0.002 * t, 0.035, M('glacier' if t < 2 else 'glowFrost'), n=5,
                up=Vector((1, 0.4 * (1 if y > 0 else -1), 0)).normalized())
        for p, s in ((pts[0], -1), (pts[-1], 1)):
            gem(bm, p + Vector((0, s * 0.02, 0)), 0.007, 0.05, M('glacier'), n=4, up=Vector((0, s, 0)))
        if t == 3:
            fb = float_part('shards')
            for k in range(4):
                gem(fb, Vector((0.05, -0.15 + 0.1 * k, 0.02 * (k % 2))), 0.006, 0.028, M('glowFrost'), n=4, up=Y)
    return mk


# ===========================================================================
#  KÖCHER (Öffnung nach +Y)
# ===========================================================================
def arrows(bm, M, n, feather, tip, seed=3, tip_mat=None):
    rnd = random.Random(seed)
    for k in range(n):
        a = 2 * math.pi * k / n
        base = Vector((math.cos(a) * 0.03, 0.0, math.sin(a) * 0.022))
        tilt = Vector((math.cos(a) * 0.04, 1, math.sin(a) * 0.03)).normalized()
        top = base + tilt * (0.3 + rnd.uniform(-0.02, 0.02))
        lathe(bm, [(0, 0.0035), (0.3, 0.0035)], segs=4, mi=M('woodOak'), center=base, rot=Y.rotation_difference(tilt).to_matrix())
        for f in range(3):
            fa = 2 * math.pi * f / 3 + a
            nn = Vector((math.cos(fa), 0, math.sin(fa)))
            leaf(bm, top - tilt * 0.08, nn.cross(tilt).normalized(), tilt, 0.07, M(feather), fold=0.004)


def quiver_shell(bm, M, body, rim, sz=0.75):
    lathe(bm, [(-0.3, 0), (-0.3, 0.045), (-0.28, 0.05), (0.2, 0.056), (0.22, 0.058)], segs=12, mi=M(body), sz=sz)
    lathe(bm, [(0.2, 0.06), (0.235, 0.064)], segs=12, mi=M(rim), sz=sz)
    lathe(bm, [(-0.31, 0.049), (-0.26, 0.053)], segs=12, mi=M(rim), sz=sz)


def wald_quiver(t):
    def mk(bm, M):
        quiver_shell(bm, M, 'bark', 'barkLight')
        for y in (-0.15, 0.0, 0.12)[:2 + (t >= 1)]:
            pts = [Vector((math.cos(a) * 0.06, y + a * 0.006, math.sin(a) * 0.046)) for a in (i * 0.5 for i in range(14))]
            sweep(bm, pts, circle(0.004, 4), up=Z, mi=M('vine'))
        for k in range(2 + t):
            leaf(bm, Vector((0.05, -0.1 + 0.08 * k, 0.03)), Vector((0.6, 0, 0.8)).normalized(), Vector((0, 1, 0.2)).normalized(), 0.04, M('moss'))
        if t >= 2:
            ico(bm, Vector((0, 0.0, 0.05)), 0.02, mi=M('glowAmber' if t == 3 else 'amber'), sub=2, scale=(1, 1.2, 0.6))
        arrows(bm, M, 7 + t, ('feather', 'moss', 'mossDark', 'blossom')[t], None, seed=3 + t)
        if t == 3:
            spores('spores', M, Vector((0, 0.3, 0)), 5, 0.05, seed=9)
    return mk


def wueste_quiver(t):
    def mk(bm, M):
        quiver_shell(bm, M, 'sandCloth' if t < 2 else 'sunCloth', 'bronze' if t >= 1 else 'leatherNut')
        for y in (-0.15, 0.1):
            lathe(bm, [(y - 0.014, 0.059), (y + 0.014, 0.059)], segs=12, mi=M('leatherChestnut'), sz=0.8)
        if t >= 1:   # Sonnenabzeichen
            c = Vector((0, 0, 0.052))
            for k in range(10):
                a = 2 * math.pi * k / 10
                plate(bm, [(0.014, -0.004), (0.03, 0), (0.014, 0.004)], Vector((math.cos(a), math.sin(a), 0)),
                      Vector((-math.sin(a), math.cos(a), 0)), origin=c, thick=0.002, mi=M('bronze'))
            gem(bm, c, 0.014, 0.012, M('glowSun' if t >= 2 else 'amber'), n=8, up=Z)
        if t == 3:   # Quasten
            for s in (1, -1):
                sweep(bm, [Vector((s * 0.05, 0.2, 0)), Vector((s * 0.06, 0.15, 0.01)), Vector((s * 0.058, 0.1, 0.02))], circle(0.006, 5),
                      up=Z, mi=M('sunCloth'), scale=[0.6, 1, 1.3])
        arrows(bm, M, 7 + t, 'featherFire' if t >= 2 else 'feather', None, seed=4 + t)
    return mk


def frost_quiver(t):
    def mk(bm, M):
        quiver_shell(bm, M, 'leatherChestnut' if t < 2 else 'furDark', 'frostSteel')
        # Pelzkragen an der Öffnung (Schneehase)
        rnd = random.Random(30 + t)
        for k in range(14):
            a = 2 * math.pi * k / 14
            ico(bm, Vector((math.cos(a) * 0.058, 0.2 + rnd.uniform(-0.01, 0.01), math.sin(a) * 0.058 * 0.75)), 0.017,
                mi=M('furPale' if k % 3 else 'furLight'), sub=1, scale=(1, 1.3, 1))
        for y in (-0.15, 0.0, 0.12)[:2 + (t >= 2)]:
            lathe(bm, [(y - 0.01, 0.062), (y + 0.01, 0.062)], segs=12, mi=M('frostSteel'), sz=0.8)
        if t >= 1:
            gem(bm, Vector((0, 0.03, 0.05)), 0.014, 0.05, M('glacier' if t < 2 else 'glowFrost'), n=6, up=Y)
        arrows(bm, M, 7 + t, 'featherFrost', None, seed=5 + t)
        for k in range(1 + t):
            a = 2 * math.pi * (k + 0.5) / (1 + t)
            c = Vector((math.cos(a) * 0.022, 0.27, math.sin(a) * 0.016))
            lathe(bm, [(-0.05, 0.0035), (0.0, 0.0035)], segs=4, mi=M('woodOak'), center=c)
            gem(bm, c + Vector((0, 0.02, 0)), 0.011, 0.05, M('glowFrost' if t >= 2 else 'glacier'), n=5)
    return mk


# ===========================================================================
#  ZAUBERSTÄBE (Zauberin)
# ===========================================================================
def wald_staff(t):
    def mk(bm, M):
        pts = shaft(bm, M('bark'), -0.72, 0.8, 0.018, n=12, wobble=0.008, seed=7, knots=2 + t, r_fn=lambda u: 0.9 + 0.2 * u)
        top = pts[-1]
        # Pilzhut-Krone
        lathe(bm, [(0.0, 0.016), (0.06, 0.02), (0.09, 0.026)], segs=8, mi=M('cream'), center=top)
        cap = top + Vector((0, 0.085, 0))
        R = 0.11 + 0.01 * t
        lathe(bm, [(-0.012, R * 0.55), (-0.004, R * 0.92), (0.01, R), (0.035, R * 0.86), (0.065, R * 0.6), (0.085, R * 0.3), (0.092, 0.0)],
              segs=14, mi=M('shroomCap'), center=cap)
        lathe(bm, [(-0.013, 0.02), (-0.013, R * 0.56)], segs=14, mi=M('cream'), center=cap)   # Lamellenseite
        prof = [(R * 0.92, -0.004), (R, 0.01), (R * 0.86, 0.035), (R * 0.6, 0.065), (R * 0.3, 0.085), (0.0, 0.092)]
        def cap_y(rr):
            for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
                if r1 <= rr <= r0:
                    return y0 + (y1 - y0) * (r0 - rr) / max(r0 - r1, 1e-6)
            return 0.09
        rnd = random.Random(t)
        for k in range(7 + 2 * t):
            a = rnd.uniform(0, 6.28)
            rr = rnd.uniform(0.0, R * 0.85)
            ico(bm, cap + Vector((math.cos(a) * rr, cap_y(rr) + 0.002, math.sin(a) * rr)), 0.012 + 0.004 * rnd.random(),
                mi=M('glowSpore' if t >= 2 else 'cream'), sub=1, scale=(1, 0.45, 1))
        if t >= 1:     # kleiner Pilz am Schaft + Ranke
            c = pts[6] + Vector((0.016, 0, 0))
            lathe(bm, [(0, 0.004), (0.02, 0.004)], segs=5, mi=M('cream'), center=c, rot=Matrix.Rotation(-0.6, 3, 'Z'))
            ico(bm, c + Vector((0.012, 0.018, 0)), 0.016, mi=M('shroomCap'), sub=1, scale=(1, 0.5, 1))
            twisted(bm, M('vine'), 0.3, 0.6, 0.02, strands=1, turns=2.5, sr=0.003)
        if t >= 2:
            gem(bm, cap + Vector((0, -0.02, 0)), 0.02, 0.03, M('glowAmber'), n=6)
        if t == 3:
            spores('spores', M, cap + Vector((0, 0.12, 0)), 9, 0.07, seed=12)
        grip_wrap(bm, M('silk'), -0.06, 0.06, 0.019, bands=3)
    return mk


def wueste_staff(t):
    def mk(bm, M):
        shaft(bm, M('woodWalnut' if t else 'woodWeathered'), -0.72, 0.8, 0.017, n=6, wobble=0.003)
        lathe(bm, [(-0.76, 0), (-0.74, 0.016), (-0.7, 0.018)], segs=8, mi=M('copper'))
        for y in (0.2, 0.5)[: 1 + (t >= 1)]:
            ring_at(bm, M('bronze'), y, 0.019)
        lathe(bm, [(0.76, 0.019), (0.8, 0.026), (0.84, 0.03), (0.86, 0.02)], segs=10, mi=M('bronze' if t < 3 else 'oldGold'))
        # Sonnenring mit Strahlen, in der Mitte der Sonnenstein
        c = Vector((0, 0.95, 0))
        lathe(bm, [(-0.008, 0.06), (-0.008, 0.07), (0.008, 0.07), (0.008, 0.06)], segs=16, mi=M('bronze' if t < 3 else 'oldGold'),
              center=c, rot=Matrix.Rotation(math.pi / 2, 3, 'X'))
        sweep(bm, [Vector((0, 0.86, 0)), Vector((0, 0.885, 0))], circle(0.012, 6), up=Z, mi=M('bronze'))
        for k in range(8 + 4 * (t >= 2)):
            a = 2 * math.pi * k / (8 + 4 * (t >= 2))
            plate(bm, [(0.07, -0.008), (0.1 + 0.015 * (k % 2), 0), (0.07, 0.008)], Vector((math.cos(a), math.sin(a), 0)),
                  Vector((-math.sin(a), math.cos(a), 0)), origin=c, thick=0.003, mi=M('copper' if t < 2 else 'oldGold'))
        g = 'amber' if t == 0 else 'glowSun'
        if t < 3:
            gem(bm, c + Vector((0, -0.035, 0)), 0.03, 0.08, M(g), n=8)
        else:
            fb = float_part('sunstone')
            gem(fb, c + Vector((0, -0.035, 0)), 0.034, 0.09, M('glowSun'), n=8)
        grip_wrap(bm, M('sandCloth' if t < 2 else 'sunCloth'), -0.07, 0.07, 0.018, bands=5, tilt=20)
        if t >= 1:
            sweep(bm, [Vector((0.02, 0.84, 0)), Vector((0.03, 0.78, 0.01)), Vector((0.028, 0.7, 0.02))], circle(0.005, 5), up=Z,
                  mi=M('sunCloth'), scale=[0.6, 1, 1.3])
    return mk


def frost_staff(t):
    def mk(bm, M):
        shaft(bm, M('frostSteel' if t >= 2 else 'woodWeathered'), -0.72, 0.8, 0.017, n=6, wobble=0.002)
        lathe(bm, [(-0.77, 0), (-0.75, 0.015), (-0.71, 0.019)], segs=8, mi=M('frostSteel'))
        for i in range(3):
            y = -0.04 + i * 0.04
            lathe(bm, [(y - 0.016, 0.019), (y, 0.024), (y + 0.016, 0.019)], segs=7, mi=M('furPale'))
        lathe(bm, [(0.76, 0.019), (0.8, 0.026), (0.83, 0.022)], segs=8, mi=M('frostSteel'))
        prongs(bm, M('frostSteel'), Vector((0, 0.82, 0)), 0.022, 0.05 + 0.006 * t, 0.12, n=3 + (t >= 2))
        if t >= 1:
            for k in range(3 + t):
                y = 0.3 + 0.1 * k
                box(bm, Vector((0, y, 0.017)), (0.003, 0.012, 0.002), mi=M('glowFrost' if t >= 2 else 'glacier'))
        # schwebender Eiskristall (ab Stufe 1 schwebend)
        target = float_part('crystal') if t >= 1 else bm
        gem(target, Vector((0, 0.97, 0)), 0.03 + 0.004 * t, 0.15 + 0.02 * t, M('glacier' if t < 2 else 'glowFrost'), n=6)
        if t == 3:
            for k in range(3):
                a = 2 * math.pi * k / 3
                gem(target, Vector((math.cos(a) * 0.06, 0.95, math.sin(a) * 0.06)), 0.01, 0.05, M('glowFrost'), n=4)
    return mk


# ===========================================================================
#  NATURSTÄBE (Druidin)
# ===========================================================================
def wald_nature(t):
    def mk(bm, M):
        pts = shaft(bm, M('barkLight'), -0.72, 0.78, 0.02, n=12, wobble=0.01, seed=9, knots=3)
        top = pts[-1]
        # Wurzelkrone hält einen Stein/Samen
        for k in range(4 + t):
            a = 2 * math.pi * k / (4 + t)
            d = Vector((math.cos(a), 0, math.sin(a)))
            sweep(bm, [top + d * 0.01, top + d * 0.045 + Vector((0, 0.05, 0)), top + d * 0.035 + Vector((0, 0.12, 0)),
                       top + d * 0.01 + Vector((0, 0.16, 0))], circle(0.008, 5), up=d, mi=M('bark'), scale=[1.2, 1, 0.8, 0.3])
        c = top + Vector((0, 0.08, 0))
        if t < 3:
            ico(bm, c, 0.03, mi=M(('mossDark', 'amber', 'glowAmber')[t]), sub=2, scale=(1, 1.2, 1))
        else:
            fb = float_part('seed')
            ico(fb, c, 0.032, mi=M('glowSpore'), sub=2, scale=(1, 1.3, 1))
        rnd = random.Random(t + 3)
        for k in range(5 + 3 * t):
            i = rnd.randint(2, len(pts) - 1)
            d = Vector((rnd.uniform(-1, 1), 0, rnd.uniform(-1, 1))).normalized()
            ico(bm, pts[i] + d * 0.016, 0.015, mi=M('moss'), sub=1, scale=(1.3, 1.7, 1.3))
        if t >= 1:
            leaves_around(bm, M, top + Vector((0, 0.02, 0)), 3 + 2 * t, 0.06, seed=t)
        if t >= 2:
            pts2 = [Vector((math.cos(a) * 0.024, -0.1 + a * 0.03, math.sin(a) * 0.024)) for a in (i * 0.55 for i in range(26))]
            sweep(bm, pts2, circle(0.0035, 4), up=Z, mi=M('vine'))
        if t == 3:
            spores('spores', M, c, 8, 0.06, seed=21)
        grip_wrap(bm, M('silk' if t >= 2 else 'hemp'), -0.06, 0.06, 0.0205, bands=3)
    return mk


def wueste_nature(t):
    def mk(bm, M):
        pts = shaft(bm, M('deadWood' if t < 2 else 'palmTrunk'), -0.72, 0.76, 0.019, n=10, wobble=0.012, seed=3, knots=2)
        top = pts[-1]
        # Agavenblätter-Krone mit Kaktusblüte
        for k in range(5 + t):
            a = 2 * math.pi * k / (5 + t)
            d = Vector((math.cos(a), 0, math.sin(a)))
            sweep(bm, [top, top + d * 0.03 + Vector((0, 0.05, 0)), top + d * 0.07 + Vector((0, 0.1, 0))], circle(0.012, 4, sz=0.35),
                  up=d, mi=M('agave' if k % 2 else 'sage'), scale=[1, 0.9, 0.1])
        bloom = top + Vector((0, 0.07, 0))
        for k in range(6):
            a = 2 * math.pi * k / 6
            leaf(bm, bloom, Vector((math.cos(a), 0, math.sin(a))).cross(Y).normalized(),
                 Vector((math.cos(a) * 0.8, 0.6, math.sin(a) * 0.8)).normalized(), 0.03 + 0.004 * t, M('cactusFlower' if t < 2 else 'sunCloth'))
        ico(bm, bloom, 0.014 + 0.003 * t, mi=M('glowSun' if t >= 1 else 'gold'), sub=1)
        lathe(bm, [(0.68, 0.021), (0.71, 0.024), (0.74, 0.021)], segs=8, mi=M('copper'))
        if t >= 2:
            for y in (0.1, 0.4):
                ring_at(bm, M('bronze'), y, 0.02)
        if t == 3:
            fb = float_part('sparks')
            for k in range(5):
                a = 2 * math.pi * k / 5
                ico(fb, bloom + Vector((math.cos(a) * 0.07, 0.04 + 0.02 * (k % 2), math.sin(a) * 0.07)), 0.007, mi=M('glowEmber'), sub=1)
        grip_wrap(bm, M('sandCloth'), -0.06, 0.06, 0.02, bands=4, tilt=20)
    return mk


def frost_nature(t):
    def mk(bm, M):
        pts = shaft(bm, M('woodAlpineDark' if t else 'woodWeathered'), -0.72, 0.76, 0.019, n=10, wobble=0.01, seed=6, knots=2)
        top = pts[-1]
        # Tannenzweig-Krone mit Raureif
        for k in range(5 + t):
            a = 2 * math.pi * k / (5 + t)
            d = Vector((math.cos(a), 0, math.sin(a)))
            p0, p1 = top + Vector((0, 0.02 * (k % 2), 0)), top + d * 0.08 + Vector((0, 0.06 + 0.02 * (k % 2), 0))
            sweep(bm, [p0, p1], circle(0.004, 4), up=d, mi=M('woodAlpineDark'))
            for j in range(4):
                q = p0.lerp(p1, 0.3 + 0.18 * j)
                for s in (1, -1):
                    sweep(bm, [q, q + d.cross(Y).normalized() * s * 0.02 + Vector((0, 0.01, 0))], circle(0.004, 3), up=d,
                          mi=M('pine' if j % 2 else 'pineDark'), scale=[1, 0.3])
            if t >= 1:
                ico(bm, p1, 0.007, mi=M('snow'), sub=1)
        c = top + Vector((0, 0.1, 0))
        target = float_part('crystal') if t == 3 else bm
        gem(target, c, 0.025 + 0.004 * t, 0.09 + 0.015 * t, M('glacier' if t < 2 else 'glowFrost'), n=6)
        for i in range(3):
            y = -0.04 + i * 0.04
            lathe(bm, [(y - 0.016, 0.02), (y, 0.025), (y + 0.016, 0.02)], segs=7, mi=M('furPale' if i % 2 == 0 else 'furLight'))
        if t >= 2:
            rnd = random.Random(t)
            for k in range(4):
                i = rnd.randint(3, len(pts) - 2)
                gem(bm, pts[i] + Vector((0.018, 0, 0)), 0.006, 0.025, M('glacier'), n=4, up=Vector((1, 0.5, 0)).normalized())
    return mk


# ===========================================================================
#  STREITKOLBEN
# ===========================================================================
def mace_haft(bm, M, wood, wrap, cap):
    lathe(bm, [(-0.13, 0.0), (-0.125, 0.017), (0.38, 0.016), (0.4, 0.0)], segs=7, mi=M(wood))
    grip_wrap(bm, M(wrap), -0.07, 0.07, 0.0165, bands=4)
    lathe(bm, [(-0.14, 0.0), (-0.135, 0.022), (-0.115, 0.022), (-0.105, 0.016)], segs=8, mi=M(cap))


def wald_mace(t):
    def mk(bm, M):
        # Keule aus knorrigem Wurzelholz
        lathe(bm, [(-0.13, 0.0), (-0.125, 0.017), (0.2, 0.019), (0.33, 0.032), (0.46, 0.045), (0.53, 0.038), (0.56, 0.0)],
              segs=9, mi=M('barkLight'))
        twisted(bm, M('bark'), 0.1, 0.5, 0.028, strands=3, turns=0.8, sr=0.009)
        grip_wrap(bm, M('silk' if t >= 2 else 'hemp'), -0.07, 0.07, 0.018, bands=4)
        rnd = random.Random(4 + t)
        for k in range(5 + 2 * t):
            y = rnd.uniform(0.36, 0.52)
            a = rnd.uniform(0, 6.28)
            d = Vector((math.cos(a), 0, math.sin(a)))
            p = Vector((0, y, 0)) + d * 0.04
            if t >= 1:
                gem(bm, p, 0.008, 0.03, M('iron' if t < 2 else ('amber' if t == 2 else 'glowAmber')), n=4, up=d)
            else:
                ico(bm, p, 0.012, mi=M('bark'), sub=1, scale=(1, 1.3, 1))
        if t >= 1:
            ring_at(bm, M('iron'), 0.3, 0.03, h=0.016)
        ico(bm, Vector((0, 0.5, 0.03)), 0.018, mi=M('moss'), sub=1, scale=(1.5, 1, 1))
        if t == 3:
            leaves_around(bm, M, Vector((0, 0.3, 0)), 4, 0.05, seed=2)
            spores('spores', M, Vector((0, 0.5, 0)), 6, 0.06, seed=31)
    return mk


def wueste_mace(t):
    def mk(bm, M):
        mace_haft(bm, M, 'woodWalnut', 'sandCloth' if t < 2 else 'sunCloth', 'copper')
        lathe(bm, [(0.3, 0.019), (0.33, 0.024), (0.38, 0.026)], segs=10, mi=M('bronze'))
        # Sonnen-Kopf: Kugel mit Strahlenblättern
        c = Vector((0, 0.44, 0))
        ico(bm, c, 0.045, mi=M('bronze' if t < 3 else 'oldGold'), sub=2)
        n = 6 + 2 * (t >= 2)
        for k in range(n):
            a = 2 * math.pi * k / n
            d = Vector((math.cos(a), 0, math.sin(a)))
            plate(bm, [(0.03, -0.035), (0.068 + 0.005 * t, 0.0), (0.03, 0.035)], d, Y, origin=c, thick=0.004, mi=M('copper' if t < 2 else 'bronze'))
        lathe(bm, [(0.48, 0.015), (0.52, 0.0)], segs=8, mi=M('copper'))
        if t >= 2:
            for s in (1, -1):
                gem(bm, c + Vector((0, 0, s * 0.045)), 0.012, 0.014, M('glowSun' if t == 3 else 'amber'), n=6, up=Vector((0, 0, s)))
        if t == 3:
            sweep(bm, [Vector((0, -0.14, 0)), Vector((0.01, -0.18, 0.01)), Vector((0.006, -0.23, 0.02))], circle(0.006, 5), up=Z,
                  mi=M('sunCloth'), scale=[0.6, 1, 1.4])
    return mk


def frost_mace(t):
    def mk(bm, M):
        mace_haft(bm, M, 'woodAlpineDark', 'furPale' if t >= 1 else 'leatherNut', 'frostSteel')
        lathe(bm, [(0.3, 0.019), (0.33, 0.026), (0.48, 0.026), (0.5, 0.012), (0.51, 0)], segs=8, mi=M('frostSteel'))
        # Eisdornen
        n = 6 + 2 * t
        for k in range(n):
            a = 2 * math.pi * k / n
            y = 0.36 + 0.08 * (k % 2)
            d = Vector((math.cos(a), 0.15 * (1 if k % 2 else -1), math.sin(a))).normalized()
            gem(bm, Vector((0, y, 0)) + Vector((d.x, 0, d.z)) * 0.024, 0.01, 0.06 + 0.008 * t,
                M('frostSteel' if t == 0 else ('glacier' if t < 3 else 'glowFrost')), n=4, up=d)
        gem(bm, Vector((0, 0.51, 0)), 0.012, 0.07, M('glacier' if t < 2 else 'glowFrost'), n=5)
        if t >= 2:
            for y in (0.34, 0.46):
                ring_at(bm, M('glowFrost'), y, 0.027, h=0.006)
    return mk


# ===========================================================================
#  ÄXTE
# ===========================================================================
def axe_haft(bm, M, wood, wrap, length=0.52):
    lathe(bm, [(-0.16, 0.0), (-0.155, 0.017), (0.1, 0.0165), (0.3, 0.015), (length - 0.02, 0.016), (length, 0.0)], segs=8, mi=M(wood))
    grip_wrap(bm, M(wrap), -0.07, 0.07, 0.0168, bands=5)


def axe_head(bm, M, prof, mat, edge_mat, edge_idx, th=0.015):
    thf = lambda a, b: th if a > -0.03 else th * max(0.15, 1 - (-0.03 - a) / 0.14)  # noqa: E731
    plate(bm, prof, X, Y, thick_fn=thf, mi=mat)
    edge = [prof[i] for i in edge_idx]
    sweep(bm, [Vector((x - 0.002, y, 0)) for x, y in edge], [(0.006, 0.0025), (-0.006, 0.0025), (-0.006, -0.0025), (0.006, -0.0025)],
          up=Z, mi=edge_mat)


def wald_axe(t):
    """Waldaxt: krummer Ast als Stiel, Keil aus Feuerstein (ab Selten Stahl) mit Ranken festgebunden, oben treibt der Ast aus."""
    def mk(bm, M):
        haft = [Vector((0.006 * math.sin(i * 0.9), -0.16 + 0.07 * i, 0.012 * math.sin(i * 0.5))) for i in range(10)]
        haft[-1] = haft[-1] + Vector((0.025, 0.0, 0))
        sweep(bm, haft, circle(0.018, 7), up=Z, mi=M('barkLight'), scale=[1.0] * 8 + [0.9, 0.55])
        grip_wrap(bm, M('silk' if t >= 2 else 'hemp'), -0.08, 0.06, 0.019, bands=4)
        ico(bm, haft[4] + Vector((0.016, 0, 0)), 0.012, mi=M('bark'), sub=1, scale=(1, 1.3, 1))
        # Keil: dicker Rücken am Stiel, Schneide weit draußen; Form wie ein Faustkeil
        stone = M(('stoneDark', 'stoneMid', 'steel', 'steel')[t])
        prof = [(0.0, 0.40), (0.0, 0.50), (-0.06, 0.53), (-0.13, 0.52), (-0.17, 0.48), (-0.165, 0.42), (-0.12, 0.38), (-0.05, 0.38)]
        plate(bm, prof, X, Y, thick_fn=lambda a, b: 0.03 * max(0.2, 1 + a / 0.22), mi=stone)
        if t >= 2:    # Stahlschneide mit Bernstein-Ader
            sweep(bm, [Vector((-0.12, 0.395, 0.012)), Vector((-0.08, 0.45, 0.017)), Vector((-0.12, 0.505, 0.012))], circle(0.004, 4),
                  up=Z, mi=M('glowAmber' if t == 3 else 'amber'))
        # Ranken-Bindung kreuzweise um Kopf und Stiel
        for s in (1, -1):
            pts = [Vector((0.03 * math.cos(a), 0.45 + s * 0.05 * math.sin(a) + 0.02 * a / 6.28 * s, 0.03 * math.sin(a)))
                   for a in (i * 0.45 for i in range(15))]
            sweep(bm, pts, circle(0.0045, 4), up=Y, mi=M('vine'))
        # Wurzelkrallen halten den Keil
        for s in (1, -1):
            sweep(bm, [Vector((0.015, 0.45 + s * 0.05, 0)), Vector((-0.02, 0.45 + s * 0.07, s * 0.008)), Vector((-0.06, 0.45 + s * 0.065, 0.0))],
                  circle(0.006, 5), up=Z, mi=M('bark'), scale=[1.1, 0.9, 0.3])
        # Austrieb oben
        top = haft[-1]
        for k in range(2 + t):
            leaf(bm, top + Vector((0, 0.01 * k, 0)), Z, Vector((0.5 - 0.4 * k, 1, 0)).normalized(), 0.04 + 0.006 * k, M('moss'), fold=0.004)
        if t >= 1:
            ico(bm, Vector((0.012, 0.3, 0.012)), 0.016, mi=M('moss'), sub=1, scale=(1.4, 1, 1))
        if t == 3:
            ico(bm, Vector((-0.03, 0.45, 0.025)), 0.014, mi=M('glowAmber'), sub=2, scale=(1, 1, 0.6))
            spores('spores', M, Vector((-0.08, 0.5, 0)), 6, 0.06, seed=41)
    return mk


def wueste_axe(t):
    """Mondsichel-Axt: große Sichelklinge, nur an zwei Bronzestegen am Stiel befestigt (offene Fenster dazwischen)."""
    def mk(bm, M):
        axe_haft(bm, M, 'woodWalnut', 'sandCloth' if t < 2 else 'sunCloth', length=0.6)
        c = Vector((0.0, 0.43, 0))
        Ro, Ri = 0.17 + 0.012 * t, 0.12 + 0.012 * t
        a0, a1 = 2.05, 4.23          # Bogen auf der −X-Seite
        n = 12
        outer = [(c.x + math.cos(a0 + (a1 - a0) * i / n) * Ro, c.y + math.sin(a0 + (a1 - a0) * i / n) * Ro) for i in range(n + 1)]
        inner = [(c.x + math.cos(a0 + (a1 - a0) * i / n) * Ri, c.y + math.sin(a0 + (a1 - a0) * i / n) * Ri) for i in range(n + 1)]
        thf = lambda a, b: 0.009 * max(0.25, 1 - (math.hypot(a - c.x, b - c.y) - Ri) / (Ro - Ri) * 0.8)  # noqa: E731
        for i in range(n):   # aus konvexen Vierecken (ein einzelnes konkaves Vieleck zerfällt beim Export falsch)
            plate(bm, [outer[i + 1], outer[i], inner[i], inner[i + 1]], X, Y, thick_fn=thf, mi=M('bronze' if t < 3 else 'oldGold'))
        sweep(bm, [Vector((x * 1.0 - 0.002, y, 0)) for x, y in outer[1:-1]], [(0.005, 0.0022), (-0.005, 0.0022), (-0.005, -0.0022), (0.005, -0.0022)],
              up=Z, mi=M('copper' if t < 2 else 'steel'))
        # zwei Stege vom Stiel zu den Sichelenden
        for i in (1, n - 1):
            x, y = inner[i]
            p0, p1 = Vector((0.0, y, 0)), Vector((x + 0.01, y, 0))
            mid = (p0 + p1) / 2
            box(bm, mid, ((p0 - p1).length / 2 + 0.01, 0.012, 0.011), mi=M('copper' if t < 3 else 'oldGold'), bevel=0.003)
            lathe(bm, [(y - 0.018, 0.021), (y + 0.018, 0.021)], segs=8, mi=M('copper'))
        if t >= 1:   # Sonnenscheibe zwischen den Stegen am Stiel
            sc = Vector((-0.004, c.y, 0))
            for k in range(8):
                a = 2 * math.pi * k / 8
                plate(bm, [(0.018, -0.005), (0.034, 0), (0.018, 0.005)], Vector((math.cos(a), math.sin(a), 0)),
                      Vector((-math.sin(a), math.cos(a), 0)), origin=sc, thick=0.003, mi=M('bronze'))
            for s in (1, -1):
                gem(bm, sc + Vector((0, 0, s * 0.02)), 0.014, 0.012, M('glowSun' if t >= 2 else 'amber'), n=6, up=Vector((0, 0, s)))
        lathe(bm, [(0.6, 0.016), (0.63, 0.02), (0.66, 0.0)], segs=8, mi=M('copper'))
        if t == 3:
            sweep(bm, [Vector((0, 0.3, 0.02)), Vector((0.02, 0.26, 0.03)), Vector((0.018, 0.2, 0.035))], circle(0.006, 5), up=Z,
                  mi=M('sunCloth'), scale=[0.6, 1, 1.4])
    return mk


def frost_axe(t):
    """Doppelaxt der Frostzinnen: zwei Klingen (ab Magisch aus Eis) um einen Stahlkern, oben ein Eisdorn."""
    def mk(bm, M):
        axe_haft(bm, M, 'woodAlpineDark', 'furPale' if t >= 1 else 'leatherNut', length=0.56)
        lathe(bm, [(0.39, 0.026), (0.42, 0.03), (0.5, 0.03), (0.53, 0.024)], segs=8, mi=M('frostSteel'))
        prof = [(-0.02, 0.425), (-0.06, 0.39), (-0.11, 0.33), (-0.15, 0.36), (-0.165, 0.46), (-0.15, 0.56), (-0.11, 0.59), (-0.06, 0.53), (-0.02, 0.495)]
        mat = M('frostBlade' if t == 0 else 'glacier')
        for s in (1, -1):
            poly = [(s * x, y) for x, y in prof]
            if s < 0:
                poly = list(reversed(poly))
            plate(bm, poly, X, Y, thick_fn=lambda a, b: 0.013 * max(0.25, 1 - (abs(a) - 0.02) / 0.15), mi=mat)
            edge = [Vector((s * (x + 0.002), y, 0)) for x, y in prof[2:7]]
            sweep(bm, edge, [(0.005, 0.002), (-0.005, 0.002), (-0.005, -0.002), (0.005, -0.002)], up=Z,
                  mi=M('steel' if t == 0 else ('glacier' if t < 2 else 'glowFrost')))
            if t >= 2:
                for y in (0.43, 0.46, 0.49):
                    box(bm, Vector((s * 0.06, y, 0.012)), (0.012, 0.003, 0.002), mi=M('glowFrost'))
            if t == 3:
                for k in range(2):
                    gem(bm, Vector((s * 0.165, 0.42 + 0.08 * k, 0)), 0.007, 0.04, M('glowFrost'), n=4, up=Vector((s, 0.2, 0)).normalized())
        gem(bm, Vector((0, 0.56, 0)), 0.014, 0.09 + 0.02 * t, M('frostSteel' if t == 0 else ('glacier' if t < 2 else 'glowFrost')), n=5)
        for y in (0.43, 0.49):
            for s in (1, -1):
                rivet(bm, Vector((0.0, y, s * 0.03)), Vector((0, 0, s)), r=0.006, mi=M('steel'))
        if t == 3:
            fb = float_part('shards')
            for k in range(4):
                a = 2 * math.pi * k / 4
                gem(fb, Vector((math.cos(a) * 0.08, 0.62 + 0.03 * (k % 2), math.sin(a) * 0.05)), 0.006, 0.03, M('glowFrost'), n=4, up=Y)
    return mk


# ===========================================================================
#  BOSS-WAFFEN
# ===========================================================================
def boss_kribbel_sword(bm, M):
    """Kribbelbeins Fangzahn: Dolch-Schwert, Klinge wie ein gebogener Giftzahn, Griff mit Spinnenseide, Spinnenbein-Parier."""
    n = 10
    L = 0.46
    back, front = [], []
    for i in range(n + 1):
        u = i / n
        cx = -0.05 * u ** 2
        hw = 0.034 * (1 - u ** 1.6)
        front.append((cx + hw * 0.6, 0.06 + L * u))
        back.append((cx - hw, 0.06 + L * u))
    poly = front[:-1] + [(-0.055, 0.06 + L * 1.03)] + list(reversed(back[:-1]))
    plate(bm, poly, X, Y, thick_fn=lambda a, b: 0.008, mi=M('chitin'))
    # Gift-Rille
    sweep(bm, [Vector((-0.05 * (y / L) ** 2 * 0.9 - 0.004, 0.06 + y, 0.006)) for y in (0.03, 0.15, 0.27, 0.38)], circle(0.0035, 4),
          up=Z, mi=M('glowVenom'))
    sweep(bm, [Vector((-0.05 * (y / L) ** 2 * 0.9 - 0.004, 0.06 + y, -0.006)) for y in (0.03, 0.15, 0.27, 0.38)], circle(0.0035, 4),
          up=Z, mi=M('glowVenom'))
    # Spinnenbeine als Parierstange (je Seite 2, geknickt)
    for s in (1, -1):
        for k in range(2):
            a = 0.05 + 0.03 * k
            sweep(bm, [Vector((s * 0.01, 0.055, 0)), Vector((s * 0.05, 0.075 + 0.02 * k, 0.004)), Vector((s * (0.07 + 0.01 * k), 0.05 - 0.02 * k, 0))],
                  circle(0.006, 5), up=Z, mi=M('chitin'), scale=[1.2, 1, 0.35])
            ico(bm, Vector((s * 0.05, 0.075 + 0.02 * k, 0.004)), 0.008, mi=M('furDark'), sub=1)
    ico(bm, Vector((0, 0.055, 0)), 0.02, mi=M('chitin'), sub=1, scale=(1.2, 0.8, 1))
    for s in (1, -1):
        for k in range(2):
            gem(bm, Vector((s * 0.008 * (k + 1), 0.06, 0.016)), 0.004, 0.005, M('glowVenom'), n=5, up=Z)
    lathe(bm, [(-0.08, 0.012), (0.045, 0.012)], segs=8, mi=M('furDark'))
    twisted(bm, M('silk'), -0.078, 0.043, 0.012, strands=2, turns=3, sr=0.0035)
    ico(bm, Vector((0, -0.095, 0)), 0.02, mi=M('chitin'), sub=2, scale=(1, 1.3, 1))
    gem(bm, Vector((0, -0.095, 0.016)), 0.008, 0.01, M('glowVenom'), n=6, up=Z)
    fb = float_part('web')
    for k in range(5):
        a = 2 * math.pi * k / 5
        sweep(fb, [Vector((0, 0.25, 0)), Vector((math.cos(a) * 0.05, 0.25 + math.sin(a) * 0.05, 0.02))], circle(0.0012, 3), up=Z, mi=M('silk'))


def boss_glut_sword(bm, M):
    """Glutstachel: speerartiges Schwert. Schmale Stahlklinge, oben eine gerade Speerspitze aus Chitin mit Giftdrüse darunter."""
    blade(bm, M('steel'), 0.5, 0.017, 0.006, y0=0.15, taper=0.92, tip=0.0, ridge=1.3, rings=5)
    # Giftdrüse: leuchtende Kapsel zwischen Klinge und Spitze, in Chitinringen
    ico(bm, Vector((0, 0.68, 0)), 0.024, mi=M('glowVenom'), sub=2, scale=(1, 1.5, 0.75))
    for y in (0.645, 0.715):
        lathe(bm, [(y - 0.008, 0.02), (y, 0.026), (y + 0.008, 0.018)], segs=8, mi=M('chitin'), sx=1.2)
    # Speerspitze (blattförmig, gerade)
    head = [(0.0, 0.72), (0.035, 0.76), (0.04, 0.8), (0.024, 0.86), (0.0, 0.93), (-0.024, 0.86), (-0.04, 0.8), (-0.035, 0.76)]
    plate(bm, head, X, Y, thick_fn=lambda a, b: 0.009 * max(0.2, 1 - abs(a) / 0.045), mi=M('chitin'))
    sweep(bm, [Vector((0, 0.74, 0.0)), Vector((0, 0.92, 0.0))], circle(0.006, 4, sz=1.6), up=Z, mi=M('oldGold'))
    for s in (1, -1):   # Widerhaken unten an der Spitze
        sweep(bm, [Vector((s * 0.03, 0.76, 0)), Vector((s * 0.05, 0.735, 0)), Vector((s * 0.052, 0.71, 0))], circle(0.006, 4),
              up=Z, mi=M('chitin'), scale=[1, 0.7, 0.15])
    # Chitin-Segmente am Klingenansatz (wie ein Skorpionschwanz)
    for k in range(4):
        y = 0.07 + k * 0.025
        lathe(bm, [(y - 0.012, 0.016 - k * 0.0015), (y, 0.022 - k * 0.0015), (y + 0.012, 0.015 - k * 0.0015)], segs=8, mi=M('chitin'), sx=1.3)
    # Scheren als Parier
    for s in (1, -1):
        sweep(bm, [Vector((s * 0.015, 0.06, 0)), Vector((s * 0.06, 0.07, 0)), Vector((s * 0.085, 0.11, 0)), Vector((s * 0.07, 0.14, 0))],
              circle(0.01, 6), up=Z, mi=M('chitin'), scale=[1.2, 1.1, 0.8, 0.3])
        sweep(bm, [Vector((s * 0.085, 0.11, 0)), Vector((s * 0.1, 0.13, 0)), Vector((s * 0.095, 0.15, 0))], circle(0.006, 5), up=Z,
              mi=M('chitin'), scale=[1, 0.7, 0.2])
    lathe(bm, [(-0.15, 0.013), (0.05, 0.013)], segs=8, mi=M('woodWalnut'))
    grip_wrap(bm, M('sunCloth'), -0.145, 0.045, 0.0135, bands=8, tilt=20)
    for y in (-0.06, 0.0):
        ring_at(bm, M('oldGold'), y, 0.0145)
    pommel_round(bm, M('oldGold'), -0.165, 0.022)
    gem(bm, Vector((0, -0.165, 0.02)), 0.01, 0.012, M('glowEmber'), n=6, up=Z)
    gem(bm, Vector((0, -0.165, -0.02)), 0.01, 0.012, M('glowEmber'), n=6, up=-Z)


def boss_kribbel_bow(bm, M):
    """Netzweberin: Bogen aus zwei Spinnenbeinen (Gelenke, Borsten), Sehne aus Spinnenseide, Giftaugen am Griff."""
    pts = bow_body(bm, M('chitin'), 0.62, 0.11, recurve=0.06, n=21, thick=1.15)
    bow_string(bm, M('silk'), pts[0], pts[-1], r=0.002)
    for i in (4, 8, 12, 16):          # Gelenke
        ico(bm, pts[i], 0.02, mi=M('furDark'), sub=1, scale=(1.1, 0.8, 1.1))
    rnd = random.Random(3)
    for i in range(2, len(pts) - 2):  # Borsten
        if i % 2 == 0 and i not in (10,):
            d = Vector((1, rnd.uniform(-0.3, 0.3), rnd.uniform(-0.5, 0.5))).normalized()
            sweep(bm, [pts[i] + d * 0.012, pts[i] + d * 0.032], circle(0.0025, 3), up=Z, mi=M('furDark'), scale=[1, 0.2])
    for p, s in ((pts[0], -1), (pts[-1], 1)):   # Klauen-Enden
        sweep(bm, [p, p + Vector((0.015, s * 0.02, 0)), p + Vector((0.035, s * 0.02, 0))], circle(0.008, 5), up=Z, mi=M('chitin'), scale=[1, 0.7, 0.1])
    grip_wrap(bm, M('silk'), -0.05, 0.05, 0.02, bands=4)
    for k in range(4):                # Giftaugen
        gem(bm, Vector((0.02, -0.02 + 0.013 * k, 0.006 * (1 if k % 2 else -1))), 0.006, 0.006, M('glowVenom'), n=5, up=X)
    fb = float_part('web')
    c = Vector((-0.12, 0.0, 0))
    for k in range(6):
        a = 2 * math.pi * k / 6
        sweep(fb, [c, c + Vector((math.cos(a) * 0.06, math.sin(a) * 0.06, 0))], circle(0.0012, 3), up=Z, mi=M('silk'))
    for r in (0.025, 0.045):
        ring = [c + Vector((math.cos(2 * math.pi * k / 6) * r, math.sin(2 * math.pi * k / 6) * r, 0)) for k in range(7)]
        sweep(fb, ring, circle(0.001, 3), up=Z, mi=M('silk'))


def boss_glut_shield(bm, M):
    """Panzer des Sandtyrannen: Schild aus überlappenden Chitinplatten, Scheren an den Seiten, glühendes Giftauge in der Mitte."""
    r, z = 0.28, 0.045
    round_body(bm, M('chitin'), r, z, 0.013, dome=0.04)
    dome = lambda x, y: 0.04 * max(0, 1 - (x * x + y * y) / (r * r))  # noqa: E731
    for k in range(4):   # Plattenkanten quer (wie Panzerringe)
        y = -r * 0.6 + k * r * 0.4
        hw = math.sqrt(max(r * r * 0.9 - y * y, 0.001))
        pts = [Vector((x, y, z + 0.016 + dome(x, y))) for x in (-hw, -hw * 0.5, 0, hw * 0.5, hw)]
        sweep(bm, pts, [(0.012, 0.0), (-0.012, 0.006), (-0.012, -0.004)], up=Z, mi=M('furDark' if k % 2 else 'chitin'))
    rim = [(z - 0.016, r * 0.94), (z - 0.016, r * 1.03), (z + 0.006, r * 1.05), (z + 0.018, r * 0.99), (z + 0.016, r * 0.92)]
    lathe(bm, rim, segs=24, mi=M('oldGold'), rot=ZROT)
    for s in (1, -1):    # Scheren
        b = Vector((s * r * 0.95, r * 0.1, z))
        sweep(bm, [b, b + Vector((s * 0.05, 0.04, 0.01)), b + Vector((s * 0.06, 0.1, 0.01)), b + Vector((s * 0.03, 0.14, 0.01))],
              circle(0.02, 6), up=Z, mi=M('chitin'), scale=[1, 1.1, 0.8, 0.25])
        sweep(bm, [b + Vector((s * 0.06, 0.1, 0.01)), b + Vector((s * 0.085, 0.12, 0.01)), b + Vector((s * 0.075, 0.16, 0.01))],
              circle(0.012, 5), up=Z, mi=M('chitin'), scale=[1, 0.7, 0.2])
    boss(bm, M('oldGold'), z + 0.04, 0.06, 0.03)
    ico(bm, Vector((0, 0, z + 0.085)), 0.034, mi=M('glowVenom'), sub=2, scale=(1, 1, 0.6))
    for k in range(8):
        a = 2 * math.pi * k / 8
        gem(bm, Vector((math.cos(a) * 0.075, math.sin(a) * 0.075, z + 0.07)), 0.008, 0.025, M('chitin'), n=4,
            up=Vector((math.cos(a), math.sin(a), 0.6)).normalized())
    for k in range(3):   # kleine Giftaugen oben
        gem(bm, Vector((-0.03 + 0.03 * k, r * 0.72, z + 0.025)), 0.007, 0.007, M('glowEmber'), n=5, up=Z)
    shield_back(bm, M, h=0.24, z=z - 0.013)


def boss_gletscher_staff(bm, M):
    """Herz des ewigen Winters: Stahlstab mit Runen, offener Kristallkäfig, darin schwebt ein leuchtendes Eisherz."""
    shaft(bm, M('frostSteel'), -0.74, 0.8, 0.019, n=6, wobble=0.0)
    lathe(bm, [(-0.79, 0), (-0.77, 0.017), (-0.73, 0.021)], segs=8, mi=M('frostSteel'))
    gem(bm, Vector((0, -0.82, 0)), 0.012, 0.05, M('glacier'), n=5, up=-Y)
    for i in range(4):
        y = -0.06 + i * 0.04
        lathe(bm, [(y - 0.016, 0.021), (y, 0.026), (y + 0.016, 0.021)], segs=7, mi=M('furPale'))
    for k in range(6):
        box(bm, Vector((0, 0.2 + 0.09 * k, 0.019)), (0.003, 0.014, 0.002), mi=M('glowFrost'))
    lathe(bm, [(0.78, 0.02), (0.82, 0.03), (0.86, 0.026)], segs=8, mi=M('frostSteel'))
    # Kristallkäfig: 5 gebogene Eiszacken
    c = Vector((0, 1.0, 0))
    for k in range(5):
        a = 2 * math.pi * k / 5
        d = Vector((math.cos(a), 0, math.sin(a)))
        sweep(bm, [Vector((0, 0.85, 0)) + d * 0.02, c + d * 0.095 + Vector((0, -0.08, 0)), c + d * 0.1, c + d * 0.06 + Vector((0, 0.12, 0))],
              circle(0.012, 4), up=d, mi=M('glacier'), scale=[1, 1, 0.8, 0.1])
    fb = float_part('heart')
    gem(fb, c + Vector((0, -0.04, 0)), 0.045, 0.16, M('glowFrost'), n=6)
    for k in range(6):
        a = 2 * math.pi * k / 6 + 0.3
        gem(fb, c + Vector((math.cos(a) * 0.15, 0.02 * (k % 2), math.sin(a) * 0.15)), 0.009, 0.05, M('glowFrost'), n=4)


def boss_gletscher_sword(bm, M):
    """Splitter des Gletscherherzens: große Kristallklinge aus leuchtendem Eis, schwebende Splitter."""
    blade(bm, M('glacier'), 0.86, 0.04, 0.012, y0=0.07, taper=0.55, tip=0.22, ridge=1.8, rings=6)
    lathe(bm, [(0.08, 0.012), (0.7, 0.006), (0.86, 0.0)], segs=5, mi=M('glowFrost'), sz=0.6, sx=1.6)
    for s in (1, -1):
        for k in range(4):
            y = 0.18 + 0.15 * k
            gem(bm, Vector((s * 0.034 * (1 - k * 0.12), y, 0)), 0.008, 0.05, M('glacier'), n=4, up=Vector((s * 0.7, 0.7, 0)).normalized())
    # Parier: zwei große Eiszacken + Stahl
    box(bm, Vector((0, 0.06, 0)), (0.05, 0.012, 0.016), mi=M('frostSteel'), bevel=0.004)
    for s in (1, -1):
        gem(bm, Vector((s * 0.06, 0.07, 0)), 0.014, 0.1, M('glowFrost'), n=5, up=Vector((s, 0.6, 0)).normalized())
    gem(bm, Vector((0, 0.06, 0.018)), 0.012, 0.014, M('glowFrost'), n=6, up=Z)
    lathe(bm, [(-0.13, 0.014), (0.05, 0.014)], segs=8, mi=M('frostSteel'))
    for i in range(6):
        y = -0.12 + i * 0.03
        lathe(bm, [(y - 0.012, 0.016), (y, 0.02), (y + 0.012, 0.016)], segs=7, mi=M('furPale'))
    gem(bm, Vector((0, -0.16, 0)), 0.022, 0.08, M('glowFrost'), n=6, up=-Y)
    fb = float_part('shards')
    rnd = random.Random(8)
    for k in range(7):
        a = rnd.uniform(0, 6.28)
        gem(fb, Vector((math.cos(a) * 0.07, 0.2 + 0.1 * k, math.sin(a) * 0.04)), 0.008, 0.035, M('glowFrost'), n=4,
            up=Vector((math.cos(a), 1, 0)).normalized())


# ===========================================================================
#  Register
# ===========================================================================
MAKERS = {}
for _r in REGIONS:
    for _ty in TYPES:
        for _t in range(4):
            MAKERS[f'{_r}_{_ty}_{_t}'] = globals()[f'{_r}_{_ty}'](_t)
MAKERS.update({'boss_kribbel_sword': boss_kribbel_sword, 'boss_glut_sword': boss_glut_sword,
               'boss_gletscher_sword': boss_gletscher_sword, 'boss_kribbel_bow': boss_kribbel_bow,
               'boss_glut_shield': boss_glut_shield, 'boss_gletscher_staff': boss_gletscher_staff})
GROUPS = {r: [k for k in MAKERS if k.startswith(r + '_')] for r in REGIONS}
GROUPS['boss'] = [k for k in MAKERS if k.startswith('boss_')]
for _ty in TYPES:
    GROUPS[_ty] = [k for k in MAKERS if f'_{_ty}_' in k]


# Stäbe: Kopf größer (liest sich aus der Spielkamera besser), Schaft etwas kräftiger.
# (ab Höhe y0 alles um den Punkt (0, y0, 0) vergrößern, darunter nur die Dicke)
HEAD_SCALE = {'staff': (0.7, 1.45, 1.15), 'nature': (0.66, 1.45, 1.15)}


def _scale_head(bm, y0, f, fr):
    for v in bm.verts:
        c = v.co
        u = min(1.0, max(0.0, (c.y - y0) / 0.1))
        k = fr + (f - fr) * u * u * (3 - 2 * u)        # weicher Übergang Schaft → Kopf
        v.co = Vector((c.x * k, y0 + (c.y - y0) * f if c.y > y0 else c.y, c.z * k))


def build(wid):
    bm = bmesh.new()
    M = K.Mats()
    W._FLOATS.clear()
    MAKERS[wid](bm, M)
    head = HEAD_SCALE.get(wid.split('_')[1]) if wid.count('_') == 2 else None
    if head:
        _scale_head(bm, *head)
        for _, fb in W._FLOATS:
            _scale_head(fb, *head)
    ob = K.new_obj(wid, bm, M.names)
    for name, fb in W._FLOATS:
        f = K.new_obj('float_' + name, fb, M.names)
        f.parent = ob
    return ob


def resolve(args):
    out = []
    for a in args:
        if a == 'all':
            out += list(MAKERS)
        elif a in GROUPS:
            out += GROUPS[a]
        elif a in MAKERS:
            out.append(a)
    return list(dict.fromkeys(out)) or list(MAKERS)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    render_dir = None
    if '--render' in argv:
        render_dir = argv[argv.index('--render') + 1]
        argv = [a for a in argv if a not in ('--render', render_dir)]
    export = '--no-export' not in argv
    if '--sheets' in argv:          # je Region × Typ ein Bild mit 4 Stufen (für die Übersicht)
        out = argv[argv.index('--sheets') + 1]
        os.makedirs(out, exist_ok=True)
        regs = [a for a in argv if a in REGIONS] or list(REGIONS)
        for r in regs:
            for ty in TYPES:
                K.clear_scene()
                objs = [build(f'{r}_{ty}_{t}') for t in range(4)]
                W.overview(objs, os.path.abspath(os.path.join(out, f'{r}_{ty}.png')))
        if 'boss' in argv:
            K.clear_scene()
            W.overview([build(b) for b in GROUPS['boss']], os.path.abspath(os.path.join(out, 'boss.png')))
        sys.exit(0)
    ids = resolve([a for a in argv if not a.startswith('--')])
    K.clear_scene()
    objs = []
    for wid in ids:
        ob = build(wid)
        print(f'{wid}: {sum(K.tris(o) for o in W.parts(ob))} Dreiecke')
        if export:
            K.export_glb(W.parts(ob), os.path.join(OUT, wid + '.glb'))
        objs.append(ob)
    if render_dir:
        os.makedirs(render_dir, exist_ok=True)
        name = '_'.join(a for a in argv if not a.startswith('--') and a != render_dir) or 'alle'
        W.overview(objs, os.path.abspath(os.path.join(render_dir, name + '.png')))
