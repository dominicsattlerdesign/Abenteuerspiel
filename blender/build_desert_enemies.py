"""
Gegner der Glutsand-Weiten (Gebiet 2), im Stil der Funkelwald-Gegner (build_enemies.py):
kantig, leuchtende Schlitzaugen ohne Pupillen, bedrohlich, aber kindgerecht (kein Blut, kein Horror).

  kaktus.glb    Lebender Kaktus – steht still wie ein echter Kaktus, öffnet erst nah die Augen,
                schießt Stachelsalven; Elite trägt eine Blüte und rollt
  skorpion.glb  Skorpion – gräbt sich ein, Scheren und glühender Stachel; Elite packt zu
  schlange.glb  Schlange – zusammengerollt mit Haube, spuckt Gift; Elite hinterlässt Giftpfützen
  geier.glb     Geier – kreist, stürzt sich herab; Flügel spannen weit

Benannte Teile bewegt src/entities/EnemyRig.js, Stufen-Teile (tier2_*, elite_*) blendet
src/entities/Enemy.js je Stufe ein. Koordinaten beim Bauen: x rechts, y oben, z vorne (Blickrichtung).

  bl/bin/python blender/build_desert_enemies.py                  → alle vier .glb
  bl/bin/python blender/build_desert_enemies.py --render ordner  → je Gegner ein Bild mit allen 3 Stufen
  bl/bin/python blender/build_desert_enemies.py --top ordner     → Draufsicht (Beine zählen)
"""
import sys, os, math, random
import bpy
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K
from build_shadowwolf import shard, rot_x
from build_enemies import maker, slit_eye, tube, finish

D = math.radians
rot_y = lambda a: Matrix.Rotation(a, 3, 'Y')
rot_z = lambda a: Matrix.Rotation(a, 3, 'Z')
K.COLORS.update({
    # Lebender Kaktus
    'cactBody': 0x4a6e46, 'cactDark': 0x2c4630, 'cactRib': 0x62844e, 'cactSpine': 0xe8dcb4, 'cactSpineDark': 0xb8a47c,
    'cactRoot': 0x5a4630, 'cactMouth': 0x1c2a1e, 'cactPetal': 0xd8607a, 'cactPetalDark': 0xa83c5c,
    'glowCactEye': 0xffd040, 'glowPollen': 0xffe070,
    # Skorpion
    'scorpShell': 0x6a3e22, 'scorpDark': 0x34200f, 'scorpPlate': 0x8a5a2e, 'scorpJoint': 0xc08a4a,
    'glowScorpEye': 0xffb030, 'glowSting': 0xff6a2a,
    # Schlange
    'snakeScale': 0xc29a5c, 'snakeDark': 0x5a3a22, 'snakeBelly': 0xe6cf9e, 'snakeHood': 0x8a5a30, 'snakeFang': 0xf0e8d0,
    'glowSnakeEye': 0x9aff5a, 'glowVenom': 0x8aff4a,
    # Geier
    'vultFeather': 0x3c2c28, 'vultDark': 0x1e1614, 'vultRuff': 0xd8c8b0, 'vultBeak': 0xc8a874, 'vultSkin': 0x8a5e52,
    'vultTalon': 0x2a2420, 'glowVultEye': 0xffe14d, 'glowVultTip': 0xff9a3a,
})


def out_dir(a):
    return Vector((math.sin(a), 0, math.cos(a)))


# =====================================================================
#  Lebender Kaktus
# =====================================================================
CACT = ('cactBody', 'cactDark', 'cactRib', 'cactSpine', 'cactSpineDark', 'cactRoot', 'cactMouth',
        'cactPetal', 'cactPetalDark', 'glowCactEye', 'glowPollen')
CACT_R = 0.33
CACT_PROFILE = [(0.0, 0.26), (0.08, 0.33), (0.55, 0.34), (1.0, 0.31), (1.22, 0.22), (1.34, 0.0)]


def cact_radius(y):
    for (y0, r0), (y1, r1) in zip(CACT_PROFILE, CACT_PROFILE[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return 0


def ribbed(fs, ridges, amt):
    """Lathe-Körper sternförmig verformen: abwechselnd Rippe und Furche"""
    vs = {v for f in fs for v in f.verts}
    for v in vs:
        r = math.hypot(v.co.x, v.co.z)
        if r < 1e-4:
            continue
        a = math.atan2(v.co.z, v.co.x)
        k = 1 + amt * math.cos(ridges * a)
        v.co.x *= k
        v.co.z *= k


def cact_body(bm, M, pv):
    B, S, Rt = M('cactBody'), M('cactSpine'), M('cactRoot')
    ribbed(K.lathe(bm, CACT_PROFILE, segs=20, mi=B), 10, 0.09)
    # Stachelbüschel auf den Rippen (vorne frei fürs Gesicht)
    for i in range(10):
        a = i / 10 * math.pi * 2
        if math.sin(a) > 0.8:
            continue
        d = Vector((math.cos(a), 0, math.sin(a)))
        for y in (0.22, 0.44, 0.66, 0.88, 1.08):
            p = d * (cact_radius(y) * 1.09 + 0.005) + Vector((0, y, 0))
            for t in (-0.5, 0.5):
                K.gem(bm, p, 0.01, 0.13, S, n=3, up=(d + Vector((0, 0.35 + t * 0.4, 0)) + d.cross(Vector((0, 1, 0))) * t).normalized())
    # Wurzelfüße
    for i in range(6):
        a = i / 6 * math.pi * 2 + 0.3
        K.gem(bm, out_dir(a) * 0.3 + Vector((0, 0.06, 0)), 0.05, 0.24, Rt, n=4,
              up=(out_dir(a) + Vector((0, -0.5, 0))).normalized())


def cact_face(bm, M, pv):
    """Gesicht: leuchtende Augen, schwere Brauen, gezackter Mund (im Versteck eingezogen)"""
    E, Dk, Mo, S = M('glowCactEye'), M('cactDark'), M('cactMouth'), M('cactSpine')
    c = pv
    for sx in (-1, 1):
        slit_eye(bm, c + Vector((sx * 0.11, 0.07, 0.0)), sx, E, r=0.075)
        K.box(bm, c + Vector((sx * 0.11, 0.16, -0.01)), Vector((0.09, 0.028, 0.04)), rot=rot_z(D(sx * 24)), mi=Dk)
    K.box(bm, c + Vector((0, -0.14, -0.02)), Vector((0.14, 0.05, 0.04)), mi=Mo)
    for j in range(5):
        x = -0.1 + j * 0.05
        K.gem(bm, c + Vector((x, -0.1, 0.02)), 0.016, 0.07, S, n=3, up=Vector((0, -1, 0.1)).normalized())
        K.gem(bm, c + Vector((x + 0.025, -0.18, 0.02)), 0.014, 0.06, S, n=3, up=Vector((0, 1, 0.1)).normalized())


def cact_arm(sx, up_len):
    def b(bm, M, pv):
        B, R, S = M('cactBody'), M('cactRib'), M('cactSpine')
        pts = [pv - Vector((sx * 0.05, 0, 0)), pv + Vector((sx * 0.16, 0, 0)), pv + Vector((sx * 0.25, 0.08, 0)),
               pv + Vector((sx * 0.27, up_len * 0.6, 0)), pv + Vector((sx * 0.27, up_len, 0))]
        tube(bm, pts, [0.1, 0.1, 0.095, 0.085, 0.08], B, n=8)
        K.lathe(bm, [(0, 0.08), (0.05, 0.065), (0.09, 0)], segs=8, mi=B, center=pts[-1])
        for k, p in enumerate(pts[2:]):
            for a in (0.5, 2.0, 3.6, 5.0):
                d = Vector((math.cos(a), 0, math.sin(a)))
                K.gem(bm, p + d * 0.1, 0.01, 0.11, S, n=3, up=(d + Vector((0, 0.3, 0))).normalized())
    return b


def cact_tier2(bm, M, pv):
    S, Sd, B = M('cactSpineDark'), M('cactSpine'), M('cactDark')
    random.seed(4)
    for i in range(26):
        a = random.uniform(0, math.pi * 2)
        if math.sin(a) > 0.6:
            continue
        y = random.uniform(0.2, 1.15)
        d = Vector((math.cos(a), 0, math.sin(a)))
        K.gem(bm, d * (cact_radius(y) * 1.05 + 0.02) + Vector((0, y, 0)), 0.016, 0.24, S if i % 2 else Sd, n=3,
              up=(d + Vector((0, 0.5, 0))).normalized())
    # Ableger am Fuß
    for a, r in ((2.3, 0.11), (-2.0, 0.09)):
        c = out_dir(a) * 0.42 + Vector((0, r * 0.8, 0))
        K.ico(bm, c, r, mi=B, sub=1, scale=(1, 1.2, 1))


def cact_elite(bm, M, pv):
    """Große Blüte oben (öffnet sich, wenn der Kaktus angreift)"""
    P, Pd, G = M('cactPetal'), M('cactPetalDark'), M('glowPollen')
    for i in range(9):
        a = i / 9 * math.pi * 2
        d = out_dir(a)
        K.leaf(bm, pv + d * 0.04, Vector((0, 1, 0)), (d + Vector((0, 0.7, 0))).normalized(), 0.3, P if i % 2 else Pd, fold=0.02)
    K.ico(bm, pv + Vector((0, 0.06, 0)), 0.08, mi=G, sub=1, scale=(1, 0.7, 1))
    for i in range(6):
        a = i / 6 * math.pi * 2
        K.gem(bm, pv + out_dir(a) * 0.05 + Vector((0, 0.1, 0)), 0.01, 0.14, G, n=3, up=(out_dir(a) * 0.4 + Vector((0, 1, 0))).normalized())


def build_kaktus(tier='all', off=Vector(), scale=1.0):
    part = maker(CACT)
    objs = [part('body', cact_body),
            part('face', cact_face, (0, 0.9, cact_radius(0.9) + 0.02)),
            part('arm_l', cact_arm(1, 0.42), (0.3, 0.58, 0)),
            part('arm_r', cact_arm(-1, 0.3), (-0.3, 0.74, 0))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_spines', cact_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_bloom', cact_elite, (0, 1.3, 0)))
    return finish(objs, off, scale)


# =====================================================================
#  Skorpion
# =====================================================================
SCORP = ('scorpShell', 'scorpDark', 'scorpPlate', 'scorpJoint', 'glowScorpEye', 'glowSting')
S_HEAD = Vector((0, 0.34, 0.32))


def scorp_body(bm, M, pv):
    Sh, Dk, Pl, J, E = M('scorpShell'), M('scorpDark'), M('scorpPlate'), M('scorpJoint'), M('glowScorpEye')
    shard(bm, S_HEAD, 0.27, Sh, (1.15, 0.5, 1.0))
    shard(bm, S_HEAD + Vector((0, 0.08, -0.02)), 0.22, Pl, (1.1, 0.35, 0.95))
    # Hinterleib: vier Segmente, nach hinten schmaler
    for k in range(4):
        z = 0.08 - k * 0.19
        r = 0.25 - k * 0.025
        shard(bm, Vector((0, 0.32, z)), r, Dk, (1.15, 0.5, 0.7))
        shard(bm, Vector((0, 0.39, z + 0.02)), r * 0.85, Pl if k % 2 else Sh, (1.1, 0.32, 0.6))
    # Augen: zwei große, zwei kleine
    for sx in (-1, 1):
        slit_eye(bm, S_HEAD + Vector((sx * 0.08, 0.14, 0.2)), sx, E, r=0.045, scale=(1.2, 0.6, 0.8))
        K.ico(bm, S_HEAD + Vector((sx * 0.17, 0.1, 0.16)), 0.022, mi=E, sub=1)
        # Kiefertaster
        K.gem(bm, S_HEAD + Vector((sx * 0.05, -0.02, 0.3)), 0.025, 0.12, J, n=4, up=Vector((sx * 0.2, -0.3, 1)).normalized())


TAIL_PTS = [Vector(p) for p in ((0, 0, 0), (0, 0.16, -0.2), (0, 0.42, -0.3), (0, 0.7, -0.22), (0, 0.88, -0.02), (0, 0.86, 0.2))]


def scorp_tail(bm, M, pv):
    Sh, Pl, J, G = M('scorpShell'), M('scorpPlate'), M('scorpJoint'), M('glowSting')
    for i, p in enumerate(TAIL_PTS[:-1]):
        r = 0.12 - i * 0.012
        q = pv + p
        nxt = pv + TAIL_PTS[i + 1]
        d = (nxt - q).normalized()
        K.lathe(bm, [(-r * 0.9, r * 0.6), (0, r), (r * 0.9, r * 0.6)], segs=7, mi=Sh if i % 2 else Pl,
                center=q, rot=Vector((0, 1, 0)).rotation_difference(d).to_matrix())
        K.ico(bm, (q + nxt) / 2, r * 0.55, mi=J, sub=1)
    # Giftblase und glühender Stachel (zeigt nach vorn-unten)
    tip = pv + TAIL_PTS[-1]
    K.ico(bm, tip, 0.11, mi=Pl, sub=1, scale=(0.9, 0.9, 1.2))
    K.gem(bm, tip + Vector((0, -0.04, 0.12)), 0.04, 0.26, G, n=5, up=Vector((0, -0.7, 1)).normalized())


def scorp_claw(sx):
    def b(bm, M, pv):
        Sh, Pl, Dk, J = M('scorpShell'), M('scorpPlate'), M('scorpDark'), M('scorpJoint')
        elbow = pv + Vector((sx * 0.2, 0.03, 0.16))
        wrist = pv + Vector((sx * 0.2, 0.05, 0.4))
        tube(bm, [pv, elbow], [0.06, 0.055], Dk, n=6)
        tube(bm, [elbow, wrist], [0.055, 0.06], Sh, n=6)
        K.ico(bm, elbow, 0.07, mi=J, sub=1)
        # Schere: dicker Handballen + zwei Finger
        palm = wrist + Vector((0, 0, 0.1))
        shard(bm, palm, 0.13, Pl, (0.95, 0.65, 1.25))
        K.gem(bm, palm + Vector((sx * 0.04, 0.03, 0.12)), 0.05, 0.3, Sh, n=4, up=Vector((-sx * 0.25, 0.15, 1)).normalized())
        K.gem(bm, palm + Vector((-sx * 0.04, -0.02, 0.11)), 0.045, 0.24, Dk, n=4, up=Vector((sx * 0.25, -0.1, 1)).normalized())
    return b


def scorp_leg(side, i):
    ang = D([28, 8, -12, -32][i])

    def b(bm, M, pv):
        Sh, Dk, J = M('scorpShell'), M('scorpDark'), M('scorpJoint')
        out = Vector((side * math.cos(ang), 0, math.sin(ang)))
        knee = pv + out * 0.2 + Vector((0, 0.14, 0))
        foot = pv + out * 0.4 + Vector((0, -pv.y + 0.01, 0))
        tube(bm, [pv, knee], [0.045, 0.036], Dk, n=5)
        tube(bm, [knee, (knee + foot) / 2, foot], [0.036, 0.026, 0.008], Sh, n=5)
        K.ico(bm, knee, 0.04, mi=J, sub=1)
    return b


def scorp_tier2(bm, M, pv):
    Dk, J = M('scorpDark'), M('scorpJoint')
    for k in range(5):
        z = 0.34 - k * 0.19
        K.gem(bm, Vector((0, 0.47 - (0.04 if k == 0 else 0), z)), 0.035, 0.16, Dk, n=4, up=Vector((0, 1, -0.3)).normalized())
        for sx in (-1, 1):
            K.gem(bm, Vector((sx * 0.24, 0.36, z)), 0.025, 0.12, J, n=3, up=Vector((sx, 0.6, 0)).normalized())


def scorp_elite(bm, M, pv):
    G, Pl = M('glowSting'), M('scorpPlate')
    # glühende Adern auf dem Rücken und Hörner am Kopf
    for k in range(4):
        z = 0.08 - k * 0.19
        for sx in (-1, 1):
            K.box(bm, Vector((sx * 0.1, 0.45, z)), Vector((0.012, 0.01, 0.06)), rot=rot_y(D(sx * 20)), mi=G)
    for sx in (-1, 1):
        K.gem(bm, S_HEAD + Vector((sx * 0.12, 0.16, 0.05)), 0.04, 0.22, Pl, n=4, up=Vector((sx * 0.5, 1, -0.4)).normalized())


def build_skorpion(tier='all', off=Vector(), scale=1.0):
    part = maker(SCORP)
    objs = [part('body', scorp_body), part('tail', scorp_tail, (0, 0.36, -0.56)),
            part('claw_l', scorp_claw(1), (0.16, 0.3, 0.45)), part('claw_r', scorp_claw(-1), (-0.16, 0.3, 0.45))]
    for side, nm in ((1, 'l'), (-1, 'r')):
        for i in range(4):
            objs.append(part(f'leg_{nm}{i}', scorp_leg(side, i), (side * 0.2, 0.3, 0.22 - i * 0.16)))
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_spikes', scorp_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_veins', scorp_elite))
    return finish(objs, off, scale)


# =====================================================================
#  Schlange
# =====================================================================
SNAKE = ('snakeScale', 'snakeDark', 'snakeBelly', 'snakeHood', 'snakeFang', 'glowSnakeEye', 'glowVenom')
NECK = Vector((0, 0.74, 0.14))


def coil_points():
    """Zusammengerollter Körper: Schwanzspitze außen, gut eine Windung nach innen und leicht steigend, dann Hals nach oben"""
    pts, rad = [], []
    n = 24
    for i in range(n):
        t = i / (n - 1)
        a = D(200) - t * D(430)
        r = 0.5 - t * 0.28
        pts.append(Vector((math.sin(a) * r, 0.06 + t * 0.14, math.cos(a) * r * 0.9 - 0.06)))
        rad.append(0.04 + t * 0.09)
    for p in (Vector((0, 0.38, 0.0)), Vector((0, 0.56, 0.05)), NECK):
        pts.append(p)
        rad.append(0.11)
    return pts, rad


def snake_body(bm, M, pv):
    S, Dk, B = M('snakeScale'), M('snakeDark'), M('snakeBelly')
    pts, rad = coil_points()
    tube(bm, pts, rad, S, n=8)
    # Rautenmuster flach auf dem Rücken
    for k in range(2, len(pts) - 3, 2):
        p = pts[k]
        d = (pts[k + 1] - pts[k - 1]).normalized()
        a = math.atan2(d.x, d.z)
        K.box(bm, p + Vector((0, rad[k] * 0.96, 0)), Vector((rad[k] * 0.42, 0.008, rad[k] * 0.42)), rot=rot_y(a + D(45)), mi=Dk)
    # helle Bauchschuppen vorn am Hals
    for k in range(5):
        y = 0.36 + k * 0.08
        K.box(bm, Vector((0, y, 0.1 + k * 0.012)), Vector((0.06, 0.016, 0.012)), mi=B)


def snake_head(bm, M, pv):
    S, H, F, E, Dk, B = M('snakeScale'), M('snakeHood'), M('snakeFang'), M('glowSnakeEye'), M('snakeDark'), M('snakeBelly')
    # breite, flache Haube hinter dem Kopf, vorn hell mit dunklen Augenflecken
    shard(bm, pv + Vector((0, -0.02, -0.04)), 0.2, H, (1.3, 1.15, 0.18))
    shard(bm, pv + Vector((0, -0.03, -0.01)), 0.15, B, (1.25, 1.1, 0.1))
    for sx in (-1, 1):
        K.ico(bm, pv + Vector((sx * 0.11, 0.02, 0.012)), 0.032, mi=Dk, sub=1, scale=(1, 1.3, 0.4))
    # Kopf: flach, nach vorn spitz
    shard(bm, pv + Vector((0, 0.06, 0.12)), 0.12, S, (0.8, 0.5, 1.25))
    K.box(bm, pv + Vector((0, 0.1, 0.13)), Vector((0.035, 0.008, 0.07)), rot=rot_y(D(45)), mi=Dk)
    for sx in (-1, 1):
        slit_eye(bm, pv + Vector((sx * 0.065, 0.11, 0.17)), sx, E, r=0.038, scale=(1.3, 0.55, 0.8))
        K.gem(bm, pv + Vector((sx * 0.035, -0.01, 0.22)), 0.012, 0.08, F, n=3, up=Vector((0, -1, 0.2)).normalized())


def snake_tail(bm, M, pv):
    B, Dk = M('snakeBelly'), M('snakeDark')
    for k in range(3):
        K.ico(bm, pv + Vector((0, 0.05 + k * 0.055, 0)), 0.04 - k * 0.006, mi=B if k % 2 == 0 else Dk, sub=1, scale=(1, 0.7, 1))


def snake_tier2(bm, M, pv):
    H, Dk = M('snakeHood'), M('snakeDark')
    # Stachelkamm rund um die Haube und auf dem Rücken
    for i in range(9):
        a = D(-80 + i * 20)
        d = Vector((math.sin(a), math.cos(a), 0))
        K.gem(bm, NECK + Vector((0, 0.02, -0.04)) + Vector((d.x * 0.24, d.y * 0.22, 0)), 0.02, 0.12, Dk, n=3, up=d)
    pts, rad = coil_points()
    for k in range(3, len(pts) - 3, 3):
        K.gem(bm, pts[k] + Vector((0, rad[k], 0)), 0.02, 0.1, H, n=3)


def snake_elite(bm, M, pv):
    G = M('glowVenom')
    for sx in (-1, 1):
        K.ico(bm, NECK + Vector((sx * 0.06, -0.2, 0.09)), 0.035, mi=G, sub=1, scale=(1, 1.4, 0.6))
    pts, rad = coil_points()
    for k in range(3, len(pts) - 2, 4):
        p = pts[k]
        K.box(bm, p + Vector((0, rad[k] * 0.95, 0)), Vector((rad[k] * 0.3, 0.012, rad[k] * 0.3)), rot=rot_y(D(45)), mi=G)


def build_schlange(tier='all', off=Vector(), scale=1.0):
    part = maker(SNAKE)
    pts, _ = coil_points()
    objs = [part('body', snake_body), part('head', snake_head, NECK), part('tail', snake_tail, pts[0])]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_hood', snake_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_venom', snake_elite))
    return finish(objs, off, scale)


# =====================================================================
#  Geier
# =====================================================================
VULT = ('vultFeather', 'vultDark', 'vultRuff', 'vultBeak', 'vultSkin', 'vultTalon', 'glowVultEye', 'glowVultTip')
V_HEAD = Vector((0, 1.0, 0.36))


def vult_body(bm, M, pv):
    F, Dk, R, T = M('vultFeather'), M('vultDark'), M('vultRuff'), M('vultTalon')
    shard(bm, Vector((0, 0.64, 0)), 0.36, F, (1.0, 1.0, 1.25), rot_x(D(-20)))
    shard(bm, Vector((0, 0.74, -0.1)), 0.28, Dk, (1.05, 0.75, 1.15), rot_x(D(-25)))
    # Halskrause
    for i in range(12):
        a = i / 12 * math.pi * 2
        d = out_dir(a)
        K.gem(bm, Vector((0, 0.9, 0.22)) + d * 0.15, 0.045, 0.17, R, n=4, up=(d + Vector((0, 0.3, 0))).normalized())
    tube(bm, [Vector((0, 0.88, 0.24)), Vector((0, 0.97, 0.31)), V_HEAD], [0.065, 0.055, 0.05], M('vultSkin'), n=6)
    # Schwanzfächer
    for k in range(5):
        a = D(-32 + k * 16)
        d = Vector((math.sin(a) * 0.6, -0.3, -1)).normalized()
        K.leaf(bm, Vector((0, 0.56, -0.3)), Vector((0, 1, 0)), d, 0.36, Dk if k % 2 else F, fold=0.015)
    # kurze, kräftige Beine mit Krallen
    for sx in (-1, 1):
        tube(bm, [Vector((sx * 0.11, 0.42, 0.02)), Vector((sx * 0.12, 0.06, 0.08))], [0.07, 0.035], T, n=5)
        for a in (-0.55, 0, 0.55):
            K.gem(bm, Vector((sx * 0.12, 0.03, 0.1)), 0.02, 0.15, T, n=3, up=Vector((math.sin(a), -0.15, math.cos(a))).normalized())
        K.gem(bm, Vector((sx * 0.12, 0.03, 0.05)), 0.018, 0.11, T, n=3, up=Vector((0, -0.15, -1)).normalized())


def vult_head(bm, M, pv):
    Sk, B, E, Dk = M('vultSkin'), M('vultBeak'), M('glowVultEye'), M('vultDark')
    shard(bm, pv + Vector((0, 0.03, 0.03)), 0.11, Sk, (0.85, 0.85, 1.05))
    # Hakenschnabel
    K.gem(bm, pv + Vector((0, 0.02, 0.15)), 0.05, 0.22, B, n=4, up=Vector((0, -0.3, 1)).normalized())
    K.gem(bm, pv + Vector((0, -0.04, 0.24)), 0.024, 0.09, Dk, n=3, up=Vector((0, -1, 0.3)).normalized())
    for sx in (-1, 1):
        slit_eye(bm, pv + Vector((sx * 0.065, 0.07, 0.08)), sx, E, r=0.036, scale=(1.3, 0.55, 0.8))
        K.box(bm, pv + Vector((sx * 0.065, 0.115, 0.07)), Vector((0.05, 0.014, 0.022)), rot=rot_z(D(sx * 22)), mi=Dk)


def vult_wing(sx):
    def b(bm, M, pv):
        F, Dk, R = M('vultFeather'), M('vultDark'), M('vultRuff')
        up = Vector((0, 1, 0))
        # Armfläche
        shard(bm, pv + Vector((sx * 0.3, 0.02, -0.02)), 0.2, F, (1.7, 0.22, 0.85))
        # gefingerte Handschwingen, nach außen gespreizt
        for k in range(7):
            t = k / 6
            base = pv + Vector((sx * (0.12 + t * 0.55), 0.0, 0.08 - t * 0.04))
            d = Vector((sx * (0.15 + t * 1.2), -0.04, -1.0 + t * 0.3)).normalized()
            K.leaf(bm, base, up, d, 0.42 + t * 0.32, Dk if k % 2 else F, fold=0.02)
        # helle Deckfedern vorn am Flügel
        for k in range(4):
            K.leaf(bm, pv + Vector((sx * (0.08 + k * 0.13), 0.04, 0.08)), up, Vector((sx * 0.3, 0, -1)).normalized(), 0.2,
                   R if k == 0 else F, fold=0.01)
    return b


def vult_tier2(bm, M, pv):
    Dk, R = M('vultDark'), M('vultRuff')
    random.seed(12)
    for i in range(10):
        a = random.uniform(-1.2, 1.2)
        K.gem(bm, Vector((math.sin(a) * 0.2, 0.8 + random.uniform(-0.15, 0.1), -0.1 - random.uniform(0, 0.25))), 0.02, 0.2, Dk, n=3,
              up=Vector((math.sin(a), 0.6, -0.8)).normalized())
    for i in range(8):
        a = i / 8 * math.pi * 2
        K.gem(bm, Vector((0, 0.9, 0.2)) + out_dir(a) * 0.16, 0.03, 0.22, R, n=3, up=(out_dir(a) + Vector((0, 0.8, 0))).normalized())


def vult_elite(bm, M, pv):
    G, Dk = M('glowVultTip'), M('vultDark')
    # Federkrone auf dem Kopf und glühende Brustzeichnung
    for k in range(5):
        a = D(-40 + k * 20)
        K.gem(bm, V_HEAD + Vector((math.sin(a) * 0.05, 0.1, -0.02)), 0.02, 0.2, G if k % 2 == 0 else Dk, n=3,
              up=Vector((math.sin(a) * 0.6, 1, -0.5)).normalized())
    for j in range(3):
        K.box(bm, Vector((0, 0.7 - j * 0.08, 0.36 - j * 0.02)), Vector((0.08 - j * 0.015, 0.012, 0.01)), mi=G)


def build_geier(tier='all', off=Vector(), scale=1.0):
    part = maker(VULT)
    objs = [part('body', vult_body), part('head', vult_head, V_HEAD),
            part('wing_l', vult_wing(1), (0.2, 0.76, 0.02)), part('wing_r', vult_wing(-1), (-0.2, 0.76, 0.02))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_feathers', vult_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_crest', vult_elite))
    return finish(objs, off, scale)


# =====================================================================
BUILDERS = {'kaktus': build_kaktus, 'skorpion': build_skorpion, 'schlange': build_schlange, 'geier': build_geier}

if __name__ == '__main__':
    args = sys.argv[1:]
    only = [a for a in args if a in BUILDERS] or list(BUILDERS)
    if '--render' in args or '--top' in args:
        top = '--top' in args
        folder = args[args.index('--top' if top else '--render') + 1]
        os.makedirs(folder, exist_ok=True)
        for key in only:
            K.clear_scene()
            allo = []
            tiers = (('elite', 1.0),) if top else (('normal', 1.0), ('strong', 1.15), ('elite', 1.4))
            for i, (tier, sc) in enumerate(tiers):
                allo += BUILDERS[key](tier, Vector((i * 2.2 - 2.2, i * 0.4, 0)) if not top else Vector(), sc)
            for o in allo:
                K.add_outline(o, 0.012)
            bpy.context.view_layer.update()
            co = K.stage(res=(800, 800) if top else (1500, 640), transparent=True, world=1.0)
            K.frame_camera(co, allo, direction=Vector((0, 0.001, -1)) if top else Vector((-0.8, 1, -0.38)), margin=1.1,
                           up=Vector((0, 1, 0)))
            K.render(os.path.join(folder, f'{key}{"_top" if top else ""}.png'), backdrop=0xc8a878)
    else:
        for key in only:
            K.clear_scene()
            objs = BUILDERS[key]()
            out = os.path.join(K.ROOT, 'assets', 'models', f'{key}.glb')
            print(key, 'Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
            K.export_glb(objs, out)
            print('→', out)
