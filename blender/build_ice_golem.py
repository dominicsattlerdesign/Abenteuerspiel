"""
Boss der Frostzinnen: „Gletscherherz, der Eiswächter“ – ein riesiger Eisgolem (etwa sechsmal so groß wie die Figur)
aus Gletschereis und dunklem Fels. Gleiche Bausteine und Runen wie die Splitterlinge (build_frost_enemies.py).

  gletscherherz.glb   der Golem; Teile hängen in einer Hierarchie (Gelenke = Ursprung des Teils):
                        hips ─┬─ leg_l ── shin_l          (Beine)
                              ├─ leg_r ── shin_r
                              └─ torso ─┬─ head            (Felskopf mit Eiszapfenbart)
                                        ├─ heart           (leuchtender Herzkristall)
                                        ├─ plate_1 … plate_4  (Eisplatten vor dem Herz: brechen, wachsen nach)
                                        ├─ arm_l ── fore_l ── fist_l
                                        └─ arm_r ── fore_r ── fist_r
                      Bewegt wird alles in src/entities/IceBoss.js (kein Skinning: steife Fels- und Eisbrocken).
  gletscherarena.glb  Teile für die Arena: saeule (eisüberzogene Tempelsäule), stumpf (abgebrochen), brocken
                      (Trümmerstück), eisblock (Wurfgeschoss), eisspitze (Eisspitzen-Linie), lawine (Schneebrocken)

  python3 blender/build_ice_golem.py                    → beide .glb
  python3 blender/build_ice_golem.py --render ordner    → Kontrollbilder (vorn, Seite, ¾ hinten, mit Spielfigur)
  python3 blender/build_ice_golem.py --turntable ordner [--start n] → 48 Bilder für ein Drehvideo

Koordinaten beim Bauen: x rechts, y oben, z vorne (Blickrichtung). Maße in Metern, Spielfigur ≈ 1,75 m.
"""
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K
from build_shadowwolf import shard, rot_x
from build_enemies import slit_eye, YUP
from build_frost_enemies import hero

D = math.radians
rot_y = lambda a: Matrix.Rotation(a, 3, 'Y')
rot_z = lambda a: Matrix.Rotation(a, 3, 'Z')
SCALE = 1.2          # ganzer Golem: Kopf oben ≈ 10,5 m (≈ 6× Spielfigur)
K.COLORS.update({
    'golemIce': 0x9fcde8, 'golemIceDeep': 0x5e94c0, 'golemIceLight': 0xd4ecf8, 'golemRock': 0x59616e,
    'golemRockDark': 0x424955, 'golemRockLight': 0x7a8492, 'golemSnow': 0xeef3f7, 'golemArmor': 0x7e8894,
    'golemArmorDark': 0x545c66, 'golemGold': 0x8c7a4c, 'glowGolemHeart': 0x2ab0ff, 'glowGolemRune': 0x2aa8f0,
    'glowGolemEye': 0x40d0ff,
    # Arena
    'templeStone': 0x6c727c, 'templeDark': 0x3e434c, 'ice': 0xa8d4ee, 'iceDeep': 0x6a9ec8, 'snow': 0xeef3f7,
})
GOLEM = ('golemIce', 'golemIceDeep', 'golemIceLight', 'golemRock', 'golemRockDark', 'golemRockLight', 'golemSnow',
         'golemArmor', 'golemArmorDark', 'golemGold', 'glowGolemHeart', 'glowGolemRune', 'glowGolemEye')

# Gelenke (Welt, vor SCALE)
P = {
    'hips': Vector((0, 3.3, 0)), 'torso': Vector((0, 3.9, 0)), 'head': Vector((0, 7.7, 1.5)),
    'heart': Vector((0, 5.75, 2.0)),
    'leg_l': Vector((1.2, 3.1, 0)), 'shin_l': Vector((1.5, 1.7, 0.35)),
    'arm_l': Vector((2.75, 6.9, 0.3)), 'fore_l': Vector((3.4, 4.9, 0.75)), 'fist_l': Vector((3.55, 2.75, 1.25)),
}
for k in list(P):
    if k.endswith('_l'):
        v = P[k]
        P[k[:-2] + '_r'] = Vector((-v.x, v.y, v.z))
PLATES = [  # Mitte, Größe, Neigung (Eisplatten rings ums Herz)
    (Vector((0.66, 6.3, 2.02)), (0.7, 0.55, 0.24), (-18, 16, -12)),
    (Vector((-0.66, 6.3, 2.02)), (0.7, 0.55, 0.24), (-18, -16, 12)),
    (Vector((0.64, 5.15, 2.02)), (0.68, 0.55, 0.24), (14, 18, 10)),
    (Vector((-0.64, 5.15, 2.02)), (0.68, 0.55, 0.24), (14, -18, -10)),
]


def rot_xyz(a):
    return (Matrix.Rotation(D(a[2]), 3, 'Z') @ Matrix.Rotation(D(a[1]), 3, 'Y') @ Matrix.Rotation(D(a[0]), 3, 'X'))


def rune(bm, c, n, mi, s=1.0):
    """Rune aus zwei, drei Strichen auf einer Fläche mit Normale n"""
    q = Vector((0, 0, 1)).rotation_difference(n).to_matrix()
    # wie ᛉ: senkrechter Strich, zwei schräge Äste oben, kleiner Haken unten
    for (dx, dy, w, h, a) in ((0, 0, 0.05, 0.46, 0), (0.08, 0.12, 0.05, 0.22, -35), (-0.08, 0.12, 0.05, 0.22, 35),
                              (0.05, -0.17, 0.05, 0.13, 40)):
        K.box(bm, c + q @ Vector((dx * s, dy * s, 0)), Vector((w * s, h * s, 0.04)), rot=q @ rot_z(D(a)), mi=mi)


def icicles(bm, pts, mi, rnd, L=(0.3, 0.8), r=0.08):
    for p in pts:
        K.gem(bm, p, r, rnd.uniform(*L), mi, n=4, up=Vector((rnd.uniform(-0.15, 0.15), -1, rnd.uniform(-0.15, 0.15))).normalized())


# =====================================================================
#  Teile
# =====================================================================
def hips(bm, M, pv):
    R, Rd, I, A, Ad, G = M('golemRock'), M('golemRockDark'), M('golemIce'), M('golemArmor'), M('golemArmorDark'), M('golemGold')
    shard(bm, Vector((0, 3.2, -0.05)), 1.25, R, (1.35, 0.75, 1.0))
    shard(bm, Vector((0, 2.75, 0.25)), 0.8, Rd, (1.4, 0.6, 0.9))
    # alter Rüstungsgürtel, im Eis eingefroren
    for k in range(7):
        a = -1.2 + k * 0.4
        K.box(bm, Vector((math.sin(a) * 1.55, 3.0, 0.1 + math.cos(a) * 1.15)), Vector((0.5, 0.55, 0.1)), rot=rot_y(a), mi=A if k % 2 else Ad, bevel=0.03)
    K.box(bm, Vector((0, 3.0, 1.3)), Vector((0.62, 0.62, 0.14)), mi=G, bevel=0.05)               # Gürtelschnalle
    shard(bm, Vector((0.55, 2.85, 1.15)), 0.5, I, (1.2, 0.9, 0.6))                                 # Eis darüber


def leg(sx):
    def b(bm, M, pv):
        R, Rl, I = M('golemRock'), M('golemRockLight'), M('golemIceDeep')
        knee = P['shin_l'] * 1
        knee = Vector((sx * knee.x, knee.y, knee.z))
        mid = (pv + knee) / 2
        shard(bm, mid, 0.95, R, (0.95, 1.15, 0.95), rot_z(D(sx * 8)))
        shard(bm, mid + Vector((sx * 0.45, 0.25, -0.2)), 0.55, Rl, (0.7, 1.0, 0.9))
        shard(bm, knee + Vector((0, 0.1, 0.35)), 0.5, I, (1.1, 0.9, 0.8))                          # Eis am Knie
    return b


def shin(sx):
    def b(bm, M, pv):
        R, Rd, I, Il, Sn = M('golemRock'), M('golemRockDark'), M('golemIce'), M('golemIceLight'), M('golemSnow')
        shard(bm, pv + Vector((0, -0.75, 0)), 0.85, I, (0.95, 1.1, 0.95))
        shard(bm, pv + Vector((sx * 0.3, -0.55, -0.25)), 0.55, Il, (0.8, 1.1, 0.8))
        # Fuß: breiter Felsblock, Zehen aus Eis
        shard(bm, pv + Vector((0, -1.45, 0.25)), 0.85, Rd, (1.15, 0.5, 1.35))
        for k in (-1, 0, 1):
            shard(bm, pv + Vector((k * 0.42, -1.55, 1.15)), 0.3, R, (1.0, 0.8, 1.1))
        shard(bm, pv + Vector((0, -1.05, -0.4)), 0.45, Sn, (1.2, 0.35, 1.0))
    return b


def torso(bm, M, pv):
    R, Rd, Rl, I, Id, Il, Sn, A, Ad, Ru = (M('golemRock'), M('golemRockDark'), M('golemRockLight'), M('golemIce'), M('golemIceDeep'),
                                          M('golemIceLight'), M('golemSnow'), M('golemArmor'), M('golemArmorDark'), M('glowGolemRune'))
    rnd = random.Random(5)
    # Bauch und Brustkorb: großer Felsblock, nach vorn gebeugt
    shard(bm, Vector((0, 4.4, 0.1)), 1.35, Rd, (1.25, 0.8, 1.0))
    shard(bm, Vector((0, 5.9, 0.0)), 2.05, R, (1.32, 1.0, 0.92), rot_x(D(14)))
    shard(bm, Vector((0, 6.75, -0.55)), 1.6, Rl, (1.5, 0.75, 0.9), rot_x(D(-10)))                  # Buckel
    # Nische fürs Herz: dunkler Rand
    shard(bm, Vector((0, 5.7, 1.35)), 0.95, Rd, (1.25, 1.35, 0.55))
    # Schultern: dicke Felsplatten, darauf Gletschereis
    for sx in (-1, 1):
        shard(bm, Vector((sx * 2.25, 6.9, 0.1)), 1.0, Rl, (1.1, 0.8, 1.15), rot_z(D(-sx * 18)))
        shard(bm, Vector((sx * 2.1, 7.45, -0.2)), 0.75, I, (1.2, 0.8, 1.0))
        for k in range(4):
            K.gem(bm, Vector((sx * (1.6 + k * 0.35), 7.7 + rnd.uniform(-0.1, 0.2), -0.6 + k * 0.15)), 0.22, rnd.uniform(0.9, 1.6),
                  Id if k % 2 else Il, n=5, up=Vector((sx * 0.4, 1, -0.45)).normalized())
        # Runen auf den Flanken
        rune(bm, Vector((sx * 2.62, 5.6, 0.2)), Vector((sx, 0, 0.25)).normalized(), Ru, 1.4)
    # Rücken: Gletschereis-Kamm mit großen Zacken
    for k in range(7):
        x = (k - 3) * 0.55
        K.gem(bm, Vector((x, 6.9 - abs(x) * 0.25, -1.55)), 0.35, 1.4 + (3 - abs(k - 3)) * 0.35, Id if k % 2 else I, n=5,
              up=Vector((x * 0.2, 0.75, -0.8)).normalized())
    shard(bm, Vector((0, 5.6, -1.25)), 1.25, I, (1.3, 1.0, 0.6))
    rune(bm, Vector((0, 5.2, -1.95)), Vector((0, 0, -1)), Ru, 1.8)
    # eingefrorene alte Rüstung: Schulterstück links, Brustplatten-Rest rechts, Schwertgriff im Rückeneis
    K.box(bm, Vector((2.55, 7.2, 0.55)), Vector((0.9, 0.22, 0.8)), rot=rot_z(D(-28)), mi=A, bevel=0.1)
    K.box(bm, Vector((2.78, 6.92, 0.55)), Vector((0.75, 0.18, 0.7)), rot=rot_z(D(-42)), mi=Ad, bevel=0.08)
    shard(bm, Vector((2.5, 7.15, 0.7)), 0.8, Il, (1.3, 0.8, 1.1))                                   # Eis über dem Schulterstück
    K.box(bm, Vector((-1.45, 5.1, 1.5)), Vector((0.62, 0.75, 0.12)), rot=rot_y(D(-28)) @ rot_z(D(12)), mi=A, bevel=0.08)
    for k in range(3):
        K.box(bm, Vector((-1.45 + k * 0.05, 4.92 + k * 0.2, 1.58)), Vector((0.66, 0.05, 0.14)), rot=rot_y(D(-28)) @ rot_z(D(12)), mi=Ad)
    shard(bm, Vector((-1.7, 4.75, 1.45)), 0.6, Il, (1.0, 0.8, 0.7))
    K.box(bm, Vector((0.9, 7.3, -1.55)), Vector((0.12, 1.4, 0.12)), rot=rot_z(D(20)), mi=Ad)     # Klinge
    K.box(bm, Vector((1.12, 7.95, -1.55)), Vector((0.6, 0.12, 0.16)), rot=rot_z(D(20)), mi=M('golemGold'))
    # Eiszapfen unter den Schultern und der Brust
    icicles(bm, [Vector((sx * (1.6 + k * 0.3), 6.25, 0.9 + rnd.uniform(-0.2, 0.2))) for sx in (-1, 1) for k in range(3)], Il, rnd, (0.3, 0.7))
    # Schnee auf Buckel und Schultern
    shard(bm, Vector((0, 7.35, -0.5)), 1.15, Sn, (1.45, 0.3, 0.9))
    for sx in (-1, 1):
        shard(bm, Vector((sx * 2.25, 7.65, 0.15)), 0.75, Sn, (1.1, 0.28, 1.0))


def head(bm, M, pv):
    R, Rd, Rl, Il, I, Sn, E, Ru = (M('golemRock'), M('golemRockDark'), M('golemRockLight'), M('golemIceLight'), M('golemIce'),
                                   M('golemSnow'), M('glowGolemEye'), M('glowGolemRune'))
    rnd = random.Random(9)
    c = Vector((0, 8.25, 2.3))
    shard(bm, c, 1.0, R, (1.2, 0.95, 1.1))
    shard(bm, c + Vector((0, -0.25, -0.85)), 0.75, Rd, (1.1, 0.9, 1.0))                            # Nacken
    shard(bm, c + Vector((0, 0.45, 0.35)), 0.7, Rd, (1.55, 0.35, 0.7))                             # schwere Stirn
    shard(bm, c + Vector((0, -0.55, 0.35)), 0.65, Rl, (1.3, 0.5, 0.8))                             # Kiefer
    for sx in (-1, 1):
        slit_eye(bm, c + Vector((sx * 0.38, 0.12, 0.92)), sx, E, r=0.15, tilt=18)
    rune(bm, c + Vector((0, 0.62, 0.86)), Vector((0, 0.3, 1)).normalized(), M('glowGolemRune'), 0.9)
    # Eiszapfenbart
    shard(bm, c + Vector((0, -0.95, 0.5)), 0.5, I, (1.3, 0.6, 0.7))                               # vereistes Kinn
    for k, (x, L) in enumerate(((-0.5, 0.7), (-0.3, 1.2), (-0.12, 1.7), (0.08, 1.45), (0.27, 1.9), (0.46, 1.0), (0.0, 1.1))):
        K.gem(bm, c + Vector((x, -1.1, 0.55 - abs(x) * 0.3 + (0.15 if k == 6 else 0))), 0.11 + 0.03 * (L > 1.4), L,
              (I, Il, M('golemIceDeep'))[k % 3], n=5, up=Vector((x * 0.2, -1, 0.12)).normalized())
    # Schneehaube und kleine Eiszacken
    shard(bm, c + Vector((0, 0.82, -0.15)), 0.8, Sn, (1.2, 0.28, 1.0))
    for k in range(5):
        a = -0.9 + k * 0.45
        K.gem(bm, c + Vector((math.sin(a) * 0.7, 0.95, -0.35 + math.cos(a) * 0.2)), 0.12, 0.5 + 0.25 * (k % 2), I, n=4,
              up=Vector((math.sin(a) * 0.4, 1, -0.4)).normalized())


def heart(bm, M, pv):
    G = M('glowGolemHeart')
    K.gem(bm, pv, 0.58, 1.55, G, n=6)
    for a in (0.6, 2.7, 4.6):
        K.gem(bm, pv + Vector((math.cos(a) * 0.38, -0.2, math.sin(a) * 0.18)), 0.2, 0.7, G, n=5,
              up=Vector((math.cos(a) * 0.6, 1, 0.2)).normalized())


def plate(i):
    c, s, r = PLATES[i]

    def b(bm, M, pv):
        I, Il = M('golemIce'), M('golemIceLight')
        shard(bm, c, 1.0, I if i % 2 else Il, s, rot_xyz(r))
        shard(bm, c + Vector((0.1 if i % 2 else -0.1, 0.05, 0.15)), 0.55, Il if i % 2 else I, (s[0] * 0.9, s[1] * 0.9, 0.3), rot_xyz(r))
    return b


def arm(sx):
    def b(bm, M, pv):
        R, Rl, I, Il = M('golemRock'), M('golemRockLight'), M('golemIce'), M('golemIceLight')
        el = Vector((sx * P['fore_l'].x, P['fore_l'].y, P['fore_l'].z))
        mid = (pv + el) / 2
        shard(bm, mid, 0.95, R, (0.9, 1.3, 0.9), rot_z(D(sx * 14)))
        shard(bm, mid + Vector((sx * 0.4, 0.3, 0.1)), 0.55, Rl, (0.6, 1.1, 0.9))
        shard(bm, el + Vector((0, 0.15, -0.2)), 0.55, I, (1.0, 0.9, 1.0))                          # Ellbogen-Eis
        K.gem(bm, el + Vector((0, 0.1, -0.55)), 0.18, 0.9, Il, n=4, up=Vector((sx * 0.2, 0.2, -1)).normalized())
    return b


def fore(sx):
    def b(bm, M, pv):
        I, Id, Il, R, Ru = M('golemIce'), M('golemIceDeep'), M('golemIceLight'), M('golemRock'), M('glowGolemRune')
        wr = Vector((sx * P['fist_l'].x, P['fist_l'].y, P['fist_l'].z))
        mid = (pv + wr) / 2
        shard(bm, mid, 1.0, I, (0.95, 1.35, 0.95), rot_z(D(sx * 6)))
        shard(bm, mid + Vector((sx * 0.35, 0.2, -0.3)), 0.6, Id, (0.8, 1.2, 0.8))
        shard(bm, mid + Vector((-sx * 0.25, 0.4, 0.45)), 0.45, R, (0.9, 1.1, 0.6))                 # Fels im Eis
        rune(bm, mid + Vector((sx * 0.95, 0, 0)), Vector((sx, 0, 0.2)).normalized(), Ru, 1.1)
        for k in range(3):
            K.gem(bm, mid + Vector((sx * 0.6, 0.6 - k * 0.55, -0.6)), 0.15, 0.8, Il, n=4, up=Vector((sx * 0.5, 0.1, -1)).normalized())
    return b


def fist(sx):
    def b(bm, M, pv):
        R, Rd, I, Il, Sn = M('golemRock'), M('golemRockDark'), M('golemIce'), M('golemIceLight'), M('golemSnow')
        c = pv + Vector((0, -0.95, 0.25))
        shard(bm, c, 1.2, R, (1.05, 0.95, 1.1))
        for k in range(4):                                                                            # Knöchel aus Eis
            shard(bm, c + Vector(((k - 1.5) * 0.48, -0.25, 1.0)), 0.36, I if k % 2 else Il, (0.9, 1.0, 0.9))
        shard(bm, c + Vector((-sx * 0.95, -0.1, 0.55)), 0.42, Rd, (0.8, 1.0, 1.1))                    # Daumen
        shard(bm, c + Vector((0, 0.75, -0.2)), 0.7, I, (1.2, 0.6, 1.0))
        shard(bm, c + Vector((0, 1.05, -0.3)), 0.55, Sn, (1.1, 0.25, 0.9))
    return b


# =====================================================================
#  Zusammenbau mit Hierarchie
# =====================================================================
PV = {}


def part(name, build, parent=None):
    M = K.Mats(*GOLEM)
    bm = bmesh.new()
    pv = P[name] if name in P else PLATES[int(name[-1]) - 1][0]
    PV[name] = pv
    build(bm, M, pv)
    bmesh.ops.translate(bm, verts=bm.verts, vec=-pv)
    ob = K.new_obj(name, bm, M.names)
    ob.data.transform(YUP)
    if parent is None:
        ob.location = YUP @ pv
    else:
        ob.parent = parent
        ob.location = YUP @ (pv - PV[parent.name])
    return ob


def build_golem(off=Vector(), scale=SCALE):
    h = part('hips', hips)
    objs = [h]

    def add(name, build, parent):
        o = part(name, build, parent)
        objs.append(o)
        return o
    for sx, s in ((1, 'l'), (-1, 'r')):
        lg = add(f'leg_{s}', leg(sx), h)
        add(f'shin_{s}', shin(sx), lg)
    t = add('torso', torso, h)
    add('head', head, t)
    add('heart', heart, t)
    for i in range(4):
        add(f'plate_{i + 1}', plate(i), t)
    for sx, s in ((1, 'l'), (-1, 'r')):
        a = add(f'arm_{s}', arm(sx), t)
        f = add(f'fore_{s}', fore(sx), a)
        add(f'fist_{s}', fist(sx), f)
    h.location = YUP @ (P['hips'] * scale + off)
    h.scale = (scale, scale, scale)
    return objs


# --- Arena-Teile ------------------------------------------------------------------------------
ARENA = ('templeStone', 'templeDark', 'ice', 'iceDeep', 'snow', 'glowGolemRune', 'golemIce', 'golemIceLight', 'golemRock')


def arena_part(name, build, x=0.0):
    M = K.Mats(*ARENA)
    bm = bmesh.new()
    build(bm, M)
    ob = K.new_obj(name, bm, M.names)
    ob.data.transform(YUP)
    ob.location = YUP @ Vector((x, 0, 0))
    return ob


def saeule(bm, M):
    """Eisüberzogene Tempelsäule, 5 m (Deckung gegen den Frostatem, zerbricht)"""
    St, Dk, I, Sn, Ru = M('templeStone'), M('templeDark'), M('ice'), M('snow'), M('glowGolemRune')
    K.lathe(bm, [(0.0, 1.05), (0.45, 1.05), (0.5, 0.8), (4.6, 0.72), (4.75, 0.95), (5.1, 0.95)], segs=8, mi=St)
    K.lathe(bm, [(0.0, 1.15), (0.25, 1.15)], segs=8, mi=Dk)
    for k in range(4):
        rune(bm, Vector((math.sin(k * 1.57) * 0.75, 2.4, math.cos(k * 1.57) * 0.75)), Vector((math.sin(k * 1.57), 0, math.cos(k * 1.57))), Ru, 1.0)
    shard(bm, Vector((0.45, 1.2, 0.35)), 0.8, I, (0.9, 1.6, 0.8))
    shard(bm, Vector((-0.3, 3.4, -0.4)), 0.6, I, (0.9, 1.4, 0.8))
    shard(bm, Vector((0, 5.2, 0)), 0.95, Sn, (1.15, 0.3, 1.15))
    icicles(bm, [Vector((math.sin(a) * 0.92, 4.7, math.cos(a) * 0.92)) for a in (0.3, 1.4, 2.6, 3.9, 5.1)], I, random.Random(3), (0.3, 0.7))


def stumpf(bm, M):
    St, Dk, I = M('templeStone'), M('templeDark'), M('ice')
    K.lathe(bm, [(0.0, 1.05), (0.45, 1.05), (0.5, 0.8), (1.3, 0.74)], segs=8, mi=St)
    K.lathe(bm, [(0.0, 1.15), (0.25, 1.15)], segs=8, mi=Dk)
    rnd = random.Random(4)
    for k in range(6):   # gezackte Bruchkante
        a = k / 6 * math.tau
        K.gem(bm, Vector((math.sin(a) * 0.45, 1.3, math.cos(a) * 0.45)), 0.3, rnd.uniform(0.4, 0.9), St, n=4,
              up=Vector((math.sin(a) * 0.3, 1, math.cos(a) * 0.3)).normalized())
    shard(bm, Vector((0.5, 0.8, 0.3)), 0.55, I, (0.9, 1.2, 0.8))


def brocken(bm, M):
    shard(bm, Vector((0, 0.35, 0)), 0.55, M('templeStone'), (1.3, 0.7, 0.9))
    shard(bm, Vector((0.25, 0.5, 0.1)), 0.3, M('ice'), (1.0, 0.8, 0.9))


def eisblock(bm, M):
    """Eisblock zum Werfen (≈ 1,6 m)"""
    shard(bm, Vector(), 0.85, M('golemIce'), (1.1, 0.95, 1.0))
    shard(bm, Vector((0.2, 0.25, 0.25)), 0.55, M('golemIceLight'), (1.0, 0.9, 1.0))
    shard(bm, Vector((-0.3, -0.2, -0.1)), 0.45, M('golemRock'), (1.0, 0.8, 1.0))


def eisspitze(bm, M):
    """Eisspitze, die aus dem Boden bricht (2,2 m)"""
    K.gem(bm, Vector((0, 0.7, 0)), 0.42, 3.0, M('golemIce'), n=5)
    K.gem(bm, Vector((0.35, 0.35, 0.1)), 0.22, 1.5, M('golemIceLight'), n=4, up=Vector((0.5, 1, 0.1)).normalized())
    K.gem(bm, Vector((-0.3, 0.3, -0.2)), 0.2, 1.2, M('iceDeep'), n=4, up=Vector((-0.5, 1, -0.2)).normalized())


def lawine(bm, M):
    """Schneebrocken der Lawine (≈ 1,2 m)"""
    shard(bm, Vector(), 0.65, M('snow'), (1.1, 0.9, 1.0))
    shard(bm, Vector((0.3, 0.2, 0.1)), 0.35, M('ice'), (1.0, 0.8, 0.9))


def build_arena():
    return [arena_part('saeule', saeule, 0), arena_part('stumpf', stumpf, 3), arena_part('brocken', brocken, 5.5),
            arena_part('eisblock', eisblock, 7.5), arena_part('eisspitze', eisspitze, 10), arena_part('lawine', lawine, 12)]


def render_views(folder):
    os.makedirs(folder, exist_ok=True)
    K.clear_scene()
    objs = build_golem()
    meshes = [o for o in objs]
    for o in meshes:
        K.add_outline(o, 0.03)
    hm = hero(Vector((5.8, 0, 1.0)))
    bpy.context.view_layer.update()
    for name, d in (('vorn', Vector((0.15, 1, -0.12))), ('seite', Vector((1, 0.05, -0.12))), ('hinten', Vector((-0.6, -1, -0.3))),
                    ('spiel', Vector((0.45, 1, -0.95)))):
        co = K.stage(res=(1100, 1100), transparent=True, world=1.0)
        K.frame_camera(co, meshes + hm, direction=d, margin=1.06)
        K.render(os.path.join(folder, f'golem_{name}.png'), backdrop=0xb8c6d2)
    K.clear_scene()
    objs = build_arena()
    for o in objs:
        K.add_outline(o, 0.02)
    bpy.context.view_layer.update()
    co = K.stage(res=(1600, 600), transparent=True, world=1.0)
    K.frame_camera(co, objs, direction=Vector((0.0, 1, -0.35)), margin=1.08)
    K.render(os.path.join(folder, 'arena_teile.png'), backdrop=0xb8c6d2)


def render_turntable(folder, n=48, start=0):
    os.makedirs(folder, exist_ok=True)
    K.clear_scene()
    objs = build_golem()
    for o in objs:
        K.add_outline(o, 0.03)
    hm = hero(Vector((5.8, 0, 1.0)))
    piv = bpy.data.objects.new('piv', None)
    bpy.context.scene.collection.objects.link(piv)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not piv:
            o.parent = piv
    bpy.context.view_layer.update()
    co = K.stage(res=(900, 900), transparent=True, world=1.0)
    K.frame_camera(co, objs + hm, direction=Vector((0, 1, -0.25)), margin=1.45)
    for i in range(start, n):   # start: abgebrochene Folge fortsetzen
        piv.rotation_euler = (0, 0, i / n * math.tau)
        bpy.context.view_layer.update()
        K.render(os.path.join(folder, f'tt_{i:03d}.png'), backdrop=0xb8c6d2)


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--render' in args:
        render_views(args[args.index('--render') + 1])
    elif '--turntable' in args:
        render_turntable(args[args.index('--turntable') + 1], start=int(args[args.index('--start') + 1]) if '--start' in args else 0)
    else:
        K.clear_scene()
        objs = build_golem(scale=1.0)
        out = os.path.join(K.ROOT, 'assets', 'models', 'gletscherherz.glb')
        print('Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
        K.export_glb(objs, out)
        print('→', out)
        K.clear_scene()
        objs = build_arena()
        out = os.path.join(K.ROOT, 'assets', 'models', 'gletscherarena.glb')
        print('Arena:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
        K.export_glb(objs, out)
        print('→', out)
