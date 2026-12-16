"""
Gegner im Funkelwald (Gebiet 1) – neu im Stil von Königin Kribbelbein und den Schattenwölfen:
dunkel, kantig, leuchtende Augen ohne Pupillen; bedrohlich, aber kindgerecht (kein Blut, kein Horror).

  grummelpilz.glb   Grummelpilz – grimmiger Pilz mit Panzerhut, glimmenden Sporen und Wurzelfüßen
  spinnchen.glb     Spinnchen – kleine Schwester der Königin: 8 Beine, Bernsteinaugen, Rostzeichnung
  pusteblume.glb    Dornpuste („Pusteblume“) – Dornenpflanze mit Samenkugel, schießt Samen
  schnecke.glb      Panzerschnecke – ersetzt den Krabbelkäfer: Steinhaus mit Kristalladern, Augenstiele

Jedes Modell besteht aus benannten Teilen, die das Spiel bewegt (src/entities/EnemyRig.js),
und aus Stufen-Teilen, die das Spiel je Stufe einblendet (src/entities/Enemy.js):
  tier2_*   ab Stufe 2 (stark)
  elite_*   nur Elite
Die Größe je Stufe (1 / 1,15 / 1,4) rechnet das Spiel dazu (src/data/enemies.js, TIERS).

  bl/bin/python blender/build_enemies.py                  → alle vier .glb
  bl/bin/python blender/build_enemies.py --render ordner  → je Gegner ein Bild mit allen 3 Stufen
"""
import sys, os, math, random
import bpy, bmesh
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itemkit as K
from build_shadowwolf import shard, wisp, rot_x

D = math.radians
YUP = Matrix.Rotation(D(90), 4, 'X')
K.COLORS.update({
    # Grummelpilz
    'shroomCap': 0x5a2236, 'shroomPlate': 0x3c1626, 'shroomGill': 0x2a1820,
    'shroomStem': 0x9c8c8a, 'shroomStemDark': 0x5e5058, 'shroomRoot': 0x3e2e2a, 'shroomTooth': 0xd6c8b8,
    'glowSpore': 0xffa83a, 'glowShroomEye': 0xffd050,
    # Spinnchen
    'spiderBody': 0x3a2131, 'spiderDark': 0x221418, 'spiderRust': 0x9a4320, 'spiderHair': 0x170d10,
    'spiderFang': 0xb98a4c, 'spiderPlate': 0x4d2b40,
    'glowSpiderEye': 0xff5320, 'glowSpiderMark': 0xe0602a,
    # Dornpuste
    'plantStem': 0x2c4630, 'plantDark': 0x1a2a1e, 'plantLeaf': 0x38563a, 'plantThorn': 0x5a4a3a,
    'plantSeed': 0xbab0cc, 'plantCore': 0x2a2036,
    'glowSeed': 0xd8ff7a, 'glowPlantEye': 0xeaff6a,
    # Panzerschnecke
    'snailBody': 0x3a3c52, 'snailBelly': 0x5a566e, 'snailShell': 0x5a4636, 'snailShellDark': 0x2a201c,
    'snailRim': 0x9a7a52, 'snailMouth': 0x1c1822,
    'glowSnailEye': 0xd8f070, 'glowCrystal': 0x6ad8ff,
})


def maker(mats):
    def part(name, build, pivot=(0, 0, 0)):
        M = K.Mats(*mats)
        bm = bmesh.new()
        build(bm, M, Vector(pivot))
        bmesh.ops.translate(bm, verts=bm.verts, vec=-Vector(pivot))
        ob = K.new_obj(name, bm, M.names)
        ob.data.transform(YUP)
        ob.location = YUP @ Vector(pivot)
        return ob
    return part


def place(fs, m, off):
    for v in {v for f in fs for v in f.verts}:
        v.co = m @ v.co + off


def slit_eye(bm, c, sx, mi, r=0.04, tilt=22, scale=(1.3, 0.5, 0.8)):
    """Leuchtender, schräger Augenschlitz ohne Pupille"""
    e = K.ico(bm, Vector(), r, mi=mi, sub=1, scale=scale)
    place(e, Matrix.Rotation(D(sx * -tilt), 3, 'Z'), c)


def tube(bm, pts, radii, mi, n=6, up=Vector((0, 1, 0))):
    return K.sweep(bm, pts, K.circle(1.0, n), up=up, mi=mi, scale=radii)


# =====================================================================
#  Grummelpilz
# =====================================================================
SHROOM = ('shroomCap', 'shroomPlate', 'shroomGill', 'shroomStem', 'shroomStemDark', 'shroomRoot', 'shroomTooth',
          'glowSpore', 'glowShroomEye')
CAP_PROFILE = [(0.9, 0.18), (0.92, 0.6), (1.0, 0.68), (1.16, 0.62), (1.32, 0.44), (1.43, 0.2), (1.47, 0)]


def cap_point(a, t):
    """Punkt auf dem Hut: Winkel a, t = 0 (Rand) … 1 (Spitze); dazu die Normale"""
    prof = CAP_PROFILE[2:]
    i = min(len(prof) - 2, int(t * (len(prof) - 1)))
    f = t * (len(prof) - 1) - i
    y = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f
    r = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f
    p = Vector((math.sin(a) * r, y, math.cos(a) * r))
    n = Vector((math.sin(a) * (1 - t * 0.7), 0.4 + t, math.cos(a) * (1 - t * 0.7))).normalized()
    return p, n


def shroom_stem(bm, M, pv):
    St, Sd, T, E, R = M('shroomStem'), M('shroomStemDark'), M('shroomTooth'), M('glowShroomEye'), M('shroomRoot')
    K.lathe(bm, [(0.1, 0.25), (0.22, 0.32), (0.5, 0.3), (0.78, 0.25), (0.96, 0.2)], segs=7, mi=St, sx=1.0, sz=0.92)
    # kantige Rinde: dunkle Längsleisten am Stiel
    for i in range(7):
        a = i / 7 * math.pi * 2 + 0.45
        if abs(math.sin(a / 2)) < 0.3:
            continue    # vorne frei fürs Gesicht
        K.box(bm, Vector((math.sin(a) * 0.29, 0.45, math.cos(a) * 0.27)), Vector((0.03, 0.2, 0.02)),
              rot=Matrix.Rotation(a, 3, 'Y'), mi=Sd)
    # grimmiges Gesicht: schwere Brauenwülste, leuchtende Schlitzaugen, gezackter Mund
    c = Vector((0, 0.58, 0.29))
    for sx in (-1, 1):
        slit_eye(bm, c + Vector((sx * 0.11, 0.04, 0.01)), sx, E, r=0.065)
        K.box(bm, c + Vector((sx * 0.1, 0.1, 0.02)), Vector((0.075, 0.022, 0.03)),
              rot=Matrix.Rotation(D(sx * 24), 3, 'Z'), mi=Sd)
    K.box(bm, c + Vector((0, -0.13, -0.01)), Vector((0.12, 0.035, 0.03)), mi=M('shroomGill'))
    for j in range(4):
        K.gem(bm, c + Vector((-0.08 + j * 0.055, -0.1, 0.02)), 0.016, 0.06, T, n=3, up=Vector((0, -1, 0.1)).normalized())
    # Wurzelfasern unten am Stiel
    for i in range(6):
        a = i / 6 * math.pi * 2 + 0.3
        K.gem(bm, Vector((math.sin(a) * 0.27, 0.12, math.cos(a) * 0.25)), 0.04, 0.2, R, n=4,
              up=Vector((math.sin(a), -0.6, math.cos(a))).normalized())


def shroom_cap(bm, M, pv):
    C, P, G, S = M('shroomCap'), M('shroomPlate'), M('shroomGill'), M('glowSpore')
    K.lathe(bm, CAP_PROFILE, segs=9, mi=C, phase=0.2)
    K.lathe(bm, [(0.89, 0.2), (0.91, 0.62)], segs=9, mi=G, phase=0.2)     # Lamellen unten
    # Lamellen-Zacken am Hutrand (hängen nach unten)
    for i in range(14):
        a = i / 14 * math.pi * 2
        K.gem(bm, Vector((math.sin(a) * 0.6, 0.91, math.cos(a) * 0.6)), 0.05, 0.16, P, n=3,
              up=Vector((math.sin(a) * 0.4, -1, math.cos(a) * 0.4)).normalized())
    # Panzerplatten auf dem Hut
    for i in range(6):
        a = i / 6 * math.pi * 2 + 0.5
        p, n = cap_point(a, 0.45)
        shard(bm, p + n * 0.01, 0.13, P, (1.2, 0.35, 1.0), Vector((0, 1, 0)).rotation_difference(n).to_matrix())
    # glimmende Sporen-Punkte
    random.seed(3)
    for i in range(9):
        a = i / 9 * math.pi * 2 + random.uniform(-0.2, 0.2)
        p, n = cap_point(a, random.choice((0.15, 0.7)))
        K.gem(bm, p, 0.045, 0.08, S, n=5, up=n)


def shroom_arm(sx):
    def b(bm, M, pv):
        R, Sd = M('shroomRoot'), M('shroomStemDark')
        pts = [pv, pv + Vector((sx * 0.12, -0.06, 0.04)), pv + Vector((sx * 0.2, -0.18, 0.1)), pv + Vector((sx * 0.22, -0.3, 0.16))]
        tube(bm, pts, [0.06, 0.05, 0.04, 0.03], R, n=5)
        end = pts[-1]
        for k in (-1, 0, 1):
            K.gem(bm, end + Vector((sx * 0.02 + k * 0.03, -0.02, 0.03)), 0.018, 0.12, Sd, n=3,
                  up=Vector((sx * 0.2 + k * 0.4, -1, 0.5)).normalized())
    return b


def shroom_foot(sx):
    def b(bm, M, pv):
        R, T = M('shroomRoot'), M('shroomTooth')
        shard(bm, pv + Vector((0, -0.05, 0.03)), 0.12, R, (1.0, 0.55, 1.3))
        for k in (-1, 0, 1):
            K.gem(bm, pv + Vector((k * 0.06, -0.09, 0.16)), 0.03, 0.14, R, n=4, up=Vector((k * 0.3, -0.2, 1)).normalized())
    return b


def shroom_tier2(bm, M, pv):
    S, C, St = M('glowSpore'), M('shroomCap'), M('shroomStemDark')
    # Baumpilz-Konsolen am Stiel und zusätzliche Sporenknollen
    for (a, y) in ((2.2, 0.38), (-2.4, 0.55), (3.1, 0.3)):
        c = Vector((math.sin(a) * 0.28, y, math.cos(a) * 0.26))
        K.lathe(bm, [(-0.03, 0.0), (0.0, 0.1), (0.03, 0.06), (0.04, 0)], segs=6, mi=C,
                center=c + Vector((math.sin(a), 0, math.cos(a))) * 0.04, sx=1.0, sz=0.6)
    random.seed(9)
    for i in range(10):
        a = i / 10 * math.pi * 2 + 0.3
        p, n = cap_point(a, random.uniform(0.3, 0.9))
        K.gem(bm, p, 0.035, 0.14, S, n=4, up=n)
    for sx in (-1, 1):
        K.gem(bm, Vector((sx * 0.22, 0.65, -0.12)), 0.03, 0.14, St, n=4, up=Vector((sx, 0.3, -0.3)).normalized())


def shroom_elite(bm, M, pv):
    S, P, C, E = M('glowSpore'), M('shroomPlate'), M('shroomCap'), M('glowShroomEye')
    # Krone aus kleinen leuchtenden Pilzen rund um den Hut
    for i in range(7):
        a = i / 7 * math.pi * 2 + 0.2
        p, n = cap_point(a, 0.55)
        h = 0.08 + 0.04 * (i % 2)
        base = p + n * 0.01
        rm = Vector((0, 1, 0)).rotation_difference(n).to_matrix()
        K.lathe(bm, [(0, 0.04), (h, 0.035)], segs=5, mi=P, center=base, rot=rm)
        K.lathe(bm, [(0, 0.1), (0.035, 0.085), (0.07, 0)], segs=6, mi=S, center=base + n * h, rot=rm)
    # Leuchtende Risse im Stiel
    for sx in (-1, 1):
        p = Vector((sx * 0.27, 0.8, 0.1))
        for k in range(4):
            q = p + Vector((sx * 0.01, -0.09, random.uniform(-0.05, 0.05)))
            K.box(bm, (p + q) / 2, Vector((0.012, 0.05, 0.012)), mi=E)
            p = q


def build_grummelpilz(tier='all', off=Vector(), scale=1.0):
    part = maker(SHROOM)
    objs = [part('body', shroom_stem), part('cap', shroom_cap, (0, 0.92, 0)),
            part('arm_l', shroom_arm(1), (0.26, 0.5, 0.04)), part('arm_r', shroom_arm(-1), (-0.26, 0.5, 0.04)),
            part('foot_l', shroom_foot(1), (0.15, 0.12, 0)), part('foot_r', shroom_foot(-1), (-0.15, 0.12, 0))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_spores', shroom_tier2, (0, 0.92, 0)))
    if tier in ('all', 'elite'):
        objs.append(part('elite_crown', shroom_elite, (0, 0.92, 0)))
    return finish(objs, off, scale)


# =====================================================================
#  Spinnchen
# =====================================================================
SPIDER = ('spiderBody', 'spiderDark', 'spiderRust', 'spiderHair', 'spiderFang', 'spiderPlate', 'glowSpiderEye', 'glowSpiderMark')
HEAD = Vector((0, 0.42, 0.2))


def spider_body(bm, M, pv):
    B, Dk, R, Hr, F, E = M('spiderBody'), M('spiderDark'), M('spiderRust'), M('spiderHair'), M('spiderFang'), M('glowSpiderEye')
    shard(bm, HEAD, 0.2, B, (1.0, 0.72, 1.1))                                  # Kopfbrust
    shard(bm, Vector((0, 0.5, -0.28)), 0.3, Dk, (1.0, 0.85, 1.2), rot_x(D(-18)))  # Hinterleib
    shard(bm, Vector((0, 0.56, -0.26)), 0.27, B, (0.92, 0.82, 1.12), rot_x(D(-18)))
    # rostrote Winkelzeichnung auf dem Hinterleib
    for j in range(3):
        z = -0.12 - j * 0.12
        y = 0.79 - j * 0.02
        for sx in (-1, 1):
            K.box(bm, Vector((sx * 0.06, y, z)), Vector((0.075, 0.012, 0.018)), rot=Matrix.Rotation(D(sx * 30), 3, 'Y') @ rot_x(D(-14)), mi=R)
    # Augen: 2 große, 4 kleine – schmal und stechend
    for sx in (-1, 1):
        slit_eye(bm, HEAD + Vector((sx * 0.07, 0.07, 0.2)), sx, E, r=0.045)
        for j, (dx, dy) in enumerate(((0.13, 0.1), (0.04, 0.14))):
            K.ico(bm, HEAD + Vector((sx * dx, dy, 0.17 - j * 0.02)), 0.022, mi=E, sub=1)
        # Kieferklauen
        K.gem(bm, HEAD + Vector((sx * 0.06, -0.08, 0.2)), 0.035, 0.18, F, n=4, up=Vector((-sx * 0.25, -1, 0.5)).normalized())
    # Borsten
    random.seed(5)
    for i in range(10):
        a = random.uniform(-1.2, 1.2)
        K.gem(bm, Vector((math.sin(a) * 0.22, 0.62 + math.cos(a) * 0.1, -0.2 - random.uniform(0, 0.3))), 0.012, 0.1, Hr, n=3,
              up=Vector((math.sin(a), 1, -0.3)).normalized())


def spider_leg(side, i):
    # Vorderste Beine zeigen nach vorn, hintere nach hinten; Knie hoch über dem Körper (wie die Königin)
    ang = D([38, 12, -14, -40][i]) * (1 if side > 0 else 1)

    def b(bm, M, pv):
        B, Dk, R, Hr = M('spiderBody'), M('spiderDark'), M('spiderRust'), M('spiderHair')
        out = Vector((side * math.cos(ang), 0, math.sin(ang)))
        knee = pv + out * 0.32 + Vector((0, 0.3, 0))
        ankle = pv + out * 0.62 + Vector((0, 0.1, 0))
        foot = pv + out * 0.72 + Vector((0, -pv.y + 0.01, 0))
        tube(bm, [pv, knee], [0.05, 0.04], Dk, n=5)
        tube(bm, [knee, ankle], [0.04, 0.03], B, n=5)
        tube(bm, [ankle, foot], [0.03, 0.0], Dk, n=5)
        K.ico(bm, knee, 0.05, mi=R, sub=1)          # rostrote Gelenkkappe
        K.gem(bm, knee + Vector((0, 0.04, 0)), 0.02, 0.12, Hr, n=3, up=(out + Vector((0, 1.4, 0))).normalized())
    return b


def spider_tier2(bm, M, pv):
    Hr, R = M('spiderHair'), M('spiderRust')
    # dichtere Borsten und Rostflecken
    random.seed(8)
    for i in range(22):
        a = random.uniform(-1.6, 1.6)
        z = -0.05 - random.uniform(0, 0.48)
        K.gem(bm, Vector((math.sin(a) * 0.25, 0.58 + math.cos(a) * 0.14, z)), 0.014, 0.13, Hr, n=3,
              up=Vector((math.sin(a), 1, -0.2)).normalized())
    for sx in (-1, 1):
        K.box(bm, Vector((sx * 0.2, 0.55, -0.32)), Vector((0.012, 0.05, 0.08)), mi=R)


def spider_elite(bm, M, pv):
    P, G, Hr = M('spiderPlate'), M('glowSpiderMark'), M('spiderHair')
    # Panzerplatten auf Kopf und Rücken mit Dornen
    for j, (z, y, r) in enumerate(((0.2, 0.53, 0.13), (-0.08, 0.74, 0.15), (-0.3, 0.79, 0.15), (-0.5, 0.68, 0.12))):
        shard(bm, Vector((0, y, z)), r, P, (1.25, 0.5, 0.85), rot_x(D(-10 - j * 8)))
        K.gem(bm, Vector((0, y + 0.06, z)), 0.03, 0.18, Hr, n=4, up=Vector((0, 1, -0.4)).normalized())
    # leuchtendes Muster auf dem Hinterleib (wie die Königin)
    for sx in (-1, 1):
        for j in range(3):
            K.box(bm, Vector((sx * 0.21, 0.6 - j * 0.03, -0.12 - j * 0.14)), Vector((0.01, 0.04, 0.05)), mi=G)
    K.gem(bm, Vector((0, 0.38, -0.55)), 0.05, 0.1, G, n=4, up=Vector((0, -0.3, -1)).normalized())


def build_spinnchen(tier='all', off=Vector(), scale=1.0):
    part = maker(SPIDER)
    objs = [part('body', spider_body)]
    for side, nm in ((1, 'l'), (-1, 'r')):
        for i in range(4):
            z = HEAD.z + 0.08 - i * 0.12
            objs.append(part(f'leg_{nm}{i}', spider_leg(side, i), (side * 0.14, 0.4, z)))
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_hair', spider_tier2))
    if tier in ('all', 'elite'):
        objs.append(part('elite_plates', spider_elite))
    return finish(objs, off, scale)


# =====================================================================
#  Dornpuste (Pusteblume)
# =====================================================================
PLANT = ('plantStem', 'plantDark', 'plantLeaf', 'plantThorn', 'plantSeed', 'plantCore', 'glowSeed', 'glowPlantEye')
HEADC = Vector((0, 1.22, 0.04))


def fib_dirs(n):
    g = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(1 - y * y)
        yield Vector((math.cos(g * i) * r, y, math.sin(g * i) * r))


def plant_stem(bm, M, pv):
    S, Dk, T = M('plantStem'), M('plantDark'), M('plantThorn')
    pts = [Vector((0, 0.05, 0)), Vector((0.05, 0.35, -0.02)), Vector((-0.04, 0.7, 0.02)), Vector((0.02, 1.0, 0.02)), Vector((0, 1.08, 0.04))]
    tube(bm, pts, [0.12, 0.1, 0.085, 0.075, 0.065], S, n=6)
    # gedrehte dunkle Ranke um den Stiel
    spiral = [Vector((math.sin(t * 9) * 0.08, 0.08 + t * 0.95, math.cos(t * 9) * 0.08)) for t in (i / 10 for i in range(11))]
    tube(bm, spiral, [0.025] * 10 + [0.0], Dk, n=4)
    for i in range(5):
        a = i * 2.3
        y = 0.25 + i * 0.16
        K.gem(bm, Vector((math.sin(a) * 0.07, y, math.cos(a) * 0.07)), 0.02, 0.12, T, n=3,
              up=Vector((math.sin(a), 0.4, math.cos(a))).normalized())
    # Wurzelkrallen am Boden
    for i in range(6):
        a = i / 6 * math.pi * 2
        tube(bm, [Vector((0, 0.08, 0)), Vector((math.sin(a) * 0.2, 0.06, math.cos(a) * 0.2)), Vector((math.sin(a) * 0.34, 0.0, math.cos(a) * 0.34))],
             [0.05, 0.035, 0.0], Dk, n=4)


def plant_head(bm, M, pv):
    C, Sd, G, E = M('plantCore'), M('plantSeed'), M('glowSeed'), M('glowPlantEye')
    shard(bm, HEADC, 0.25, C, (1.0, 0.95, 1.0))
    # Samenstacheln rundherum (vorn frei für das Gesicht)
    for d in fib_dirs(22):
        if d.z > 0.45 and abs(d.y) < 0.7:
            continue
        base = HEADC + d * 0.18
        K.gem(bm, base + d * 0.1, 0.022, 0.26, Sd, n=3, up=d)
        K.ico(bm, base + d * 0.25, 0.02, mi=G, sub=1)
    # Gesicht: zwei schmale leuchtende Augen, Dornenmaul
    for sx in (-1, 1):
        slit_eye(bm, HEADC + Vector((sx * 0.09, 0.05, 0.22)), sx, E, r=0.055)
    for j in range(5):
        K.gem(bm, HEADC + Vector((-0.08 + j * 0.04, -0.08, 0.21)), 0.013, 0.07, Sd, n=3, up=Vector((0, 1 if j % 2 else -1, 0.2)).normalized())


def plant_leaf(sx, back=False):
    def b(bm, M, pv):
        L, T, Dk = M('plantLeaf'), M('plantThorn'), M('plantDark')
        up = Vector((0.2, 0.45, -1.0)).normalized() if back else Vector((sx * 1.0, 0.5, 0.25)).normalized()
        nrm = Vector((0, 1, -0.3)).cross(up).normalized()
        nn = (Vector((0, 1, 0.2)) - up * up.dot(Vector((0, 1, 0.2)))).normalized()
        K.leaf(bm, pv, nn, up, 0.62, L, fold=0.05)
        side = up.cross(nn).normalized()
        # gezackte Dornen am Blattrand
        for k in range(4):
            t = 0.2 + k * 0.17
            w = 0.3 * (1 - abs(t - 0.4) / 0.6)
            for s in (-1, 1):
                p = pv + up * 0.62 * t + side * s * 0.62 * w * 0.95
                K.gem(bm, p, 0.012, 0.09, T, n=3, up=(side * s + up * 0.6).normalized())
        tube(bm, [pv, pv + up * 0.6], [0.02, 0.0], Dk, n=4)
    return b


def plant_tier2(bm, M, pv):
    T, Sd, G = M('plantThorn'), M('plantSeed'), M('glowSeed')
    for i in range(10):
        a = i * 2.1
        y = 0.2 + i * 0.085
        K.gem(bm, Vector((math.sin(a) * 0.07, y, math.cos(a) * 0.07)), 0.02, 0.18, T, n=3,
              up=Vector((math.sin(a), 0.2, math.cos(a))).normalized())
    # zweite, längere Samenreihe
    for d in fib_dirs(14):
        if d.z > 0.3:
            continue
        base = HEADC + d * 0.18
        K.gem(bm, base + d * 0.16, 0.02, 0.38, Sd, n=3, up=d)
        K.ico(bm, base + d * 0.36, 0.022, mi=G, sub=1)


def plant_elite(bm, M, pv):
    G, Dk, L = M('glowSeed'), M('plantDark'), M('plantLeaf')
    # leuchtender Kranz aus Klingenblättern hinter dem Kopf
    for i in range(10):
        a = i / 10 * math.pi * 2
        d = Vector((math.cos(a), math.sin(a), 0))
        base = HEADC + Vector((0, 0, -0.14)) + d * 0.2
        K.gem(bm, base + d * 0.22, 0.05, 0.42, L if i % 2 else G, n=3, up=(d + Vector((0, 0, -0.25))).normalized())
    # zusätzliche Wurzelkrallen
    for i in range(5):
        a = i / 5 * math.pi * 2 + 0.6
        tube(bm, [Vector((0, 0.1, 0)), Vector((math.sin(a) * 0.3, 0.16, math.cos(a) * 0.3)), Vector((math.sin(a) * 0.5, 0.0, math.cos(a) * 0.5))],
             [0.05, 0.04, 0.0], Dk, n=4)


def build_pusteblume(tier='all', off=Vector(), scale=1.0):
    part = maker(PLANT)
    objs = [part('body', plant_stem), part('head', plant_head, (0, 1.08, 0.04)),
            part('leaf_l', plant_leaf(1), (0.06, 0.16, 0.02)), part('leaf_r', plant_leaf(-1), (-0.06, 0.22, -0.02)),
            part('leaf_b', plant_leaf(1, back=True), (0.0, 0.12, -0.06))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_thorns', plant_tier2, (0, 1.08, 0.04)))
    if tier in ('all', 'elite'):
        objs.append(part('elite_bloom', plant_elite, (0, 1.08, 0.04)))
    return finish(objs, off, scale)


# =====================================================================
#  Panzerschnecke
# =====================================================================
SNAIL = ('snailBody', 'snailBelly', 'snailShell', 'snailShellDark', 'snailRim', 'snailMouth', 'glowSnailEye', 'glowCrystal')
SHELL_C = Vector((0, 0.64, -0.2))


def shell_path(turns=2.4, n=26):
    pts, rads = [], []
    for i in range(n + 1):
        t = i / n
        th = t * turns * math.pi * 2
        r = 0.42 * math.exp(-0.32 * th)
        pts.append(SHELL_C + Vector((0.14 * (1 - math.exp(-0.35 * th)), -math.cos(th) * r, -math.sin(th) * r)))
        rads.append(0.3 * math.exp(-0.3 * th) + 0.004)
    return pts, rads


def snail_body(bm, M, pv):
    B, Be, Mo, Dk = M('snailBody'), M('snailBelly'), M('snailMouth'), M('snailShellDark')
    pts = [Vector((0, 0.06, -0.7)), Vector((0, 0.1, -0.45)), Vector((0, 0.13, -0.1)), Vector((0, 0.16, 0.2)),
           Vector((0, 0.26, 0.42)), Vector((0, 0.38, 0.52))]
    K.sweep(bm, pts, K.circle(1.0, 8, sx=1.25, sz=0.8), up=Vector((0, 1, 0)), mi=B, scale=[0.0, 0.16, 0.22, 0.22, 0.18, 0.15])
    # heller Fußsaum
    K.sweep(bm, [p + Vector((0, -0.07, 0)) for p in pts[:5]], K.circle(1.0, 8, sx=1.4, sz=0.3), up=Vector((0, 1, 0)), mi=Be,
            scale=[0.0, 0.17, 0.23, 0.23, 0.15])
    head = pts[-1]
    # grimmiger Mund mit Zähnchen
    K.box(bm, head + Vector((0, -0.07, 0.12)), Vector((0.09, 0.02, 0.03)), mi=Mo)
    for j in range(3):
        K.gem(bm, head + Vector((-0.05 + j * 0.05, -0.05, 0.14)), 0.012, 0.05, M('snailRim'), n=3, up=Vector((0, -1, 0.2)).normalized())
    # kurze Fühler unten
    for sx in (-1, 1):
        K.gem(bm, head + Vector((sx * 0.08, -0.04, 0.1)), 0.025, 0.14, B, n=4, up=Vector((sx * 0.6, -0.2, 1)).normalized())
        # Wulst über den Augenstielen (grimmige Stirn)
        K.box(bm, head + Vector((sx * 0.06, 0.1, 0.09)), Vector((0.06, 0.02, 0.03)), rot=Matrix.Rotation(D(sx * 20), 3, 'Z'), mi=Dk)
    # kantige Knubbel auf dem Rücken des Fußes
    for z in (-0.5, -0.3):
        shard(bm, Vector((0, 0.18, z)), 0.07, B, (1.2, 0.5, 1.0))


def snail_shell(bm, M, pv):
    S, Sd, R = M('snailShell'), M('snailShellDark'), M('snailRim')
    pts, rads = shell_path()
    fs = K.sweep(bm, pts, K.circle(1.0, 8), up=Vector((1, 0, 0)), mi=S, scale=rads)
    # Bänder: jedes dritte Segment dunkel, jedes fünfte rostbraun → Spirale gut lesbar
    for i, f in enumerate(fs[:len(pts) * 8 - 8]):
        seg = i // 8
        if seg % 3 == 0:
            f.material_index = Sd
        elif seg % 5 == 2:
            f.material_index = R
    # kantige Panzerplatten auf dem Haus
    for k in (3, 8, 13):
        p, r = pts[k], rads[k]
        d = (p - SHELL_C)
        d.x = 0
        if d.length < 1e-3:
            continue
        d.normalize()
        shard(bm, p + d * r * 0.85 + Vector((0.08, 0, 0)), r * 0.5, Sd, (0.9, 0.45, 0.9), Vector((0, 1, 0)).rotation_difference(d).to_matrix())


def snail_stalk(sx):
    def b(bm, M, pv):
        B, E = M('snailBody'), M('glowSnailEye')
        tip = pv + Vector((sx * 0.1, 0.3, 0.1))
        tube(bm, [pv, pv + Vector((sx * 0.03, 0.15, 0.02)), tip], [0.035, 0.028, 0.022], B, n=5)
        K.ico(bm, tip + Vector((0, 0.03, 0.01)), 0.05, mi=B, sub=1)
        slit_eye(bm, tip + Vector((0, 0.035, 0.045)), sx, E, r=0.04, scale=(1.2, 0.6, 0.7))
    return b


def snail_tier2(bm, M, pv):
    Sd, R = M('snailShellDark'), M('snailRim')
    pts, rads = shell_path()
    for k in range(2, 20, 3):
        p, r = pts[k], rads[k]
        d = p - SHELL_C
        d.x = 0.0
        if d.length < 1e-3:
            continue
        d.normalize()
        for s in (-0.6, 0.6):
            q = (d + Vector((s, 0, 0))).normalized()
            K.gem(bm, p + q * r * 0.9, 0.035, 0.22, Sd if k % 2 else R, n=4, up=q)


def snail_elite(bm, M, pv):
    G, Sd = M('glowCrystal'), M('snailShellDark')
    pts, rads = shell_path()
    # Kristallgruppe auf dem Haus und leuchtende Ader entlang der Spirale
    top = SHELL_C + Vector((0.1, 0.4, 0.02))
    for i, (dx, dz, h) in enumerate(((0, 0, 0.42), (0.1, 0.08, 0.28), (-0.1, -0.06, 0.3), (0.06, -0.12, 0.22), (-0.06, 0.12, 0.24))):
        K.gem(bm, top + Vector((dx, 0, dz)), 0.06 if i == 0 else 0.045, h, G, n=5, up=Vector((dx * 2, 1, dz * 2)).normalized())
    vein = [pts[k] + Vector((rads[k] * 0.97, 0, 0)) for k in range(1, len(pts) - 5)]
    tube(bm, vein, [0.022] * (len(vein) - 1) + [0.0], G, n=4, up=Vector((1, 0, 0)))
    # Steinplatten auf dem Fuß
    for z in (-0.55, -0.38, 0.05):
        K.gem(bm, Vector((0, 0.22, z)), 0.05, 0.14, Sd, n=4, up=Vector((0, 1, -0.3)).normalized())


def build_schnecke(tier='all', off=Vector(), scale=1.0):
    part = maker(SNAIL)
    objs = [part('body', snail_body), part('shell', snail_shell, (0, 0.24, -0.12)),
            part('stalk_l', snail_stalk(1), (0.05, 0.45, 0.55)), part('stalk_r', snail_stalk(-1), (-0.05, 0.45, 0.55))]
    if tier in ('all', 'strong', 'elite'):
        objs.append(part('tier2_spikes', snail_tier2, (0, 0.24, -0.12)))
    if tier in ('all', 'elite'):
        objs.append(part('elite_crystals', snail_elite, (0, 0.24, -0.12)))
    return finish(objs, off, scale)


# =====================================================================
def finish(objs, off, scale):
    for o in objs:
        o.location = o.location * scale + off
        o.scale = (scale, scale, scale)
    return objs


BUILDERS = {
    'grummelpilz': build_grummelpilz,
    'spinnchen': build_spinnchen,
    'pusteblume': build_pusteblume,
    'schnecke': build_schnecke,
}

if __name__ == '__main__':
    args = sys.argv[1:]
    only = [a for a in args if a in BUILDERS] or list(BUILDERS)
    if '--render' in args:
        folder = args[args.index('--render') + 1]
        os.makedirs(folder, exist_ok=True)
        for key in only:
            K.clear_scene()
            allo = []
            for i, (tier, sc) in enumerate((('normal', 1.0), ('strong', 1.15), ('elite', 1.4))):
                allo += BUILDERS[key](tier, Vector((i * 2.2 - 2.2, i * 0.4, 0)), sc)
            for o in allo:
                K.add_outline(o, 0.012)
            bpy.context.view_layer.update()
            co = K.stage(res=(1500, 640), transparent=True, world=1.0)
            K.frame_camera(co, allo, direction=Vector((-0.8, 1, -0.38)), margin=1.1)
            K.render(os.path.join(folder, f'{key}.png'), backdrop=0x8a9478)
    else:
        for key in only:
            K.clear_scene()
            objs = BUILDERS[key]()
            out = os.path.join(K.ROOT, 'assets', 'models', f'{key}.glb')
            print(key, 'Teile:', [o.name for o in objs], 'Dreiecke:', sum(K.tris(o) for o in objs))
            K.export_glb(objs, out)
            print('→', out)
