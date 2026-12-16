"""
Sandtyrann Glutstachel – Boss der Glutsand-Weiten (assets/models/sandtyrann.glb).

Riesiger Wüstenskorpion (etwa 11 m lang, Stachel 5,5 m hoch – rund fünfmal so groß wie die Figur),
bedrohlich wie ein Trickfilm-Bösewicht, aber nie eklig:
  • sonnenverbrannter Panzer (Rotbraun, Sandgold-Kanten), alte goldene Ringe am Schwanz
  • GENAU 8 Beine (4 je Seite, je 4 Knochen coxa/femur/tibia/tarsus → IK im Spiel, src/entities/BossRig.js)
  • 2 große Scheren (Knochen palp_*_1, palp_*_2, claw_*, Finger pincer_* → klappt auf und zu)
  • Schwanz aus 5 Gliedern + Giftblase mit Stachel (tail_1…tail_5, sting) – glüht orange
  • 8 Augen (2 Mittelaugen oben, je 3 Seitenaugen vorne) – Material „bossEye0…7“
  • glühende Nähte zwischen den Rückenplatten („bossGlow“ → pulsiert in Phase 3)

Alle Teile hängen starr an einem Knochen (Gewicht 1). Maße in Metern, vorne = Blender −Y.

Aufruf:   bl/bin/python blender/build_scorpion_boss.py [--render ordner]
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/models/sandtyrann.glb')
random.seed(23)

COL = {
    'sandShell': 0x7a4524,   # Panzer
    'sandDark':  0x3a2312,   # Gelenke, Unterseite
    'sandPlate': 0x9a6232,   # Rückenplatten
    'sandRim':   0xc8904a,   # sandgoldene Kanten
    'sandGold':  0xd6a840,   # alte Ringe am Schwanz
    'sandClaw':  0x5a3018,   # Scheren dunkler
    'sandTip':   0x2a180c,   # Scherenspitzen, Stachel-Basis
    'bossGlow':  0xff6a2a,   # Nähte, Adern der Giftblase
    'bossSting': 0xff8a28,   # Stachelspitze
}
EYE = 0xffb030


def lin(h):
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def make_mat(name, h, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = lin(h)
    m.diffuse_color = (*rgb, 1)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = 0.75
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


# ---------------------------------------------------------------------------
#  Ein bmesh, jedes Teil gehört starr zu einem Knochen
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
BM = bmesh.new()
DL = BM.verts.layers.deform.verify()
GROUPS, MATS = [], []


def gi(bone):
    if bone not in GROUPS:
        GROUPS.append(bone)
    return GROUPS.index(bone)


def mi(name):
    if name not in MATS:
        MATS.append(name)
    return MATS.index(name)


def _own(verts, mat, bone):
    g, m = gi(bone), mi(mat)
    faces = set()
    for v in verts:
        v[DL][g] = 1.0
        faces.update(v.link_faces)
    for f in faces:
        f.material_index = m
        f.smooth = False


def look_rot(d, up=Vector((0, 0, 1))):
    """Rotation, die +Z auf Richtung d dreht"""
    d = d.normalized()
    if abs(d.dot(up)) > 0.98:
        up = Vector((0, 1, 0))
    x = up.cross(d).normalized()
    y = d.cross(x)
    return Matrix((x, y, d)).transposed().to_4x4()


def ellipsoid(mat, bone, c, r, rot=(0, 0, 0), seg=12, rings=8):
    M = Matrix.Translation(c) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1))
    res = bmesh.ops.create_uvsphere(BM, u_segments=seg, v_segments=rings, radius=1.0, matrix=M)
    _own(res['verts'], mat, bone)


def tube(mat, bone, p0, p1, r0, r1, n=7):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    M = Matrix.Translation((p0 + p1) / 2) @ look_rot(d)
    res = bmesh.ops.create_cone(BM, cap_ends=True, cap_tris=False, segments=n,
                                radius1=r0, radius2=r1, depth=d.length, matrix=M)
    _own(res['verts'], mat, bone)


def spike(mat, bone, p, d, length, r, n=5):
    d = Vector(d).normalized()
    tube(mat, bone, Vector(p) - d * r * 0.5, Vector(p) + d * length, r, 0.0, n)


def surf(c, r, rot, d):
    """Punkt und Normale auf einer Ellipsoid-Oberfläche in Richtung d (lokal)"""
    d = Vector(d).normalized()
    k = 1 / math.sqrt(sum((d[i] / r[i]) ** 2 for i in range(3)))
    p = d * k
    nrm = Vector((p.x / r[0] ** 2, p.y / r[1] ** 2, p.z / r[2] ** 2)).normalized()
    R = Euler(rot).to_matrix()
    return Vector(c) + R @ p, (R @ nrm).normalized()


def bristles(bone, c, r, rot, n, zmin=-0.2, length=(0.16, 0.28)):
    for _ in range(n):
        while True:
            d = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
            if 0.2 < d.length <= 1 and d.normalized().z > zmin:
                break
        p, nrm = surf(c, r, rot, d)
        tilt = Vector((random.uniform(-.4, .4), random.uniform(0, .5), random.uniform(-.2, .3)))
        spike('sandDark', bone, p, nrm + tilt, random.uniform(*length), 0.025, 4)


# ---------------------------------------------------------------------------
#  Skelett-Plan
# ---------------------------------------------------------------------------
BONES = {}
PRO_C, PRO_R = Vector((0, -0.95, 1.4)), (1.25, 1.5, 0.52)

BONES['root'] = ((0, 0, 0), (0, -0.6, 0), None)
BONES['body'] = ((0, 0.3, 1.4), (0, -1.0, 1.4), 'root')
BONES['head'] = ((0, -1.4, 1.55), (0, -2.6, 1.55), 'body')
BONES['abdomen'] = ((0, 0.1, 1.45), (0, 3.3, 1.55), 'body')
for s, nm in ((-1, 'R'), (1, 'L')):
    BONES[f'chel_{nm}'] = ((s * 0.24, -2.35, 1.3), (s * 0.22, -2.85, 1.15), 'head')

# Schwanz: steigt hinten auf und biegt sich nach vorn über den Rücken
TAIL = [Vector(p) for p in ((0, 3.25, 1.55), (0, 4.25, 2.05), (0, 4.85, 2.95), (0, 4.95, 4.0), (0, 4.5, 4.9),
                            (0, 3.7, 5.35), (0, 2.85, 5.1))]
TRAD = [0.62, 0.56, 0.52, 0.48, 0.45, 0.42]
for i in range(5):
    BONES[f'tail_{i + 1}'] = (tuple(TAIL[i]), tuple(TAIL[i + 1]), 'abdomen' if i == 0 else f'tail_{i}')
BONES['sting'] = (tuple(TAIL[5]), tuple(TAIL[6]), 'tail_5')

# Scheren (Pedipalpen): Schulter → Ellbogen → Handgelenk → Hand; beweglicher Finger innen
PALP = {}
for s, nm in ((-1, 'R'), (1, 'L')):
    sh, el, wr = Vector((s * 0.75, -2.15, 1.3)), Vector((s * 1.8, -2.95, 1.6)), Vector((s * 1.55, -4.05, 1.35))
    hand = Vector((s * 1.4, -5.0, 1.2))
    hinge = Vector((s * 1.05, -5.35, 1.15))
    tip = Vector((s * 0.75, -6.45, 1.0))
    PALP[nm] = (s, sh, el, wr, hand, hinge, tip)
    BONES[f'palp_{nm}_1'] = (tuple(sh), tuple(el), 'body')
    BONES[f'palp_{nm}_2'] = (tuple(el), tuple(wr), f'palp_{nm}_1')
    BONES[f'claw_{nm}'] = (tuple(wr), tuple(hand), f'palp_{nm}_2')
    BONES[f'pincer_{nm}'] = (tuple(hinge), tuple(tip), f'claw_{nm}')

# Beine: entlang der Körperseite, Vorderbeine leicht nach vorn, Hinterbeine weit nach hinten
LEG_Y = [-1.45, -0.95, -0.4, 0.15]
LEG_ANG = [30, 8, -20, -46]
LEG_REACH = [2.95, 2.9, 3.05, 3.3]
LEN = {'coxa': 0.42, 'femur': 1.6, 'tibia': 1.5, 'tarsus': 1.0}
SEGS = ['coxa', 'femur', 'tibia', 'tarsus']
LEGS = []


def ik2(a, b, l1, l2, up):
    d = b - a
    dist = min(d.length, l1 + l2 - 1e-3)
    dn = d.normalized()
    x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0.0, l1 * l1 - x * x))
    perp = (up - dn * up.dot(dn)).normalized()
    return a + dn * x + perp * h


for s, nm in ((-1, 'R'), (1, 'L')):
    for k in range(4):
        th = math.radians(LEG_ANG[k])
        u = Vector((s * math.cos(th), -math.sin(th), 0))
        hip = Vector((s * 0.95, LEG_Y[k], 1.22))
        j1 = hip + (u + Vector((0, 0, 0.35))).normalized() * LEN['coxa']
        foot = Vector((hip.x, hip.y, 0)) + u * LEG_REACH[k]
        lt = LEN['tarsus']
        ank = foot + Vector((0, 0, lt * 0.93)) - u * lt * 0.37
        knee = ik2(j1, ank, LEN['femur'], LEN['tibia'], Vector((0, 0, 1)) + u * 0.15)
        pts = [hip, j1, knee, ank, foot]
        name = f'leg_{nm}{k + 1}'
        parent = 'body'
        for i, sg in enumerate(SEGS):
            bn = f'{name}_{sg}'
            BONES[bn] = (tuple(pts[i]), tuple(pts[i + 1]), parent)
            parent = bn
        LEGS.append((name, pts, u, k, s))

# ---------------------------------------------------------------------------
#  Vorderkörper: flacher Panzer mit Platten, Kanten, Buckeln
# ---------------------------------------------------------------------------
ellipsoid('sandShell', 'body', PRO_C, PRO_R, seg=16, rings=9)
ellipsoid('sandDark', 'body', PRO_C + Vector((0, 0, -0.22)), (1.15, 1.4, 0.38), seg=12, rings=6)
ellipsoid('sandRim', 'body', (0, -0.85, 1.72), (1.12, 1.3, 0.2), seg=14, rings=5)
ellipsoid('sandPlate', 'body', (0, -0.85, 1.78), (1.02, 1.2, 0.2), seg=14, rings=5)
for s in (-1, 1):   # Buckel links/rechts der Mitte
    ellipsoid('sandShell', 'body', (s * 0.48, -0.55, 1.92), (0.3, 0.5, 0.12), (0, 0, s * 0.3), 8, 4)
    spike('sandDark', 'body', (s * 0.48, -0.3, 1.98), (s * 0.3, 0.5, 1), 0.28, 0.08, 4)
tube('sandDark', 'body', (0, -1.8, 1.96), (0, 0.1, 1.95), 0.05, 0.05, 5)   # Mittelnaht

# ---------------------------------------------------------------------------
#  Kopf: Stirnplatte, 8 Augen (bossEye0/1 = Mittelaugen), kleine Kieferzangen
# ---------------------------------------------------------------------------
ellipsoid('sandShell', 'head', (0, -2.1, 1.5), (0.85, 0.55, 0.42), seg=12, rings=7)
ellipsoid('sandRim', 'head', (0, -2.05, 1.86), (0.8, 0.5, 0.13), (math.radians(8), 0, 0), 10, 4)
ellipsoid('sandPlate', 'head', (0, -2.05, 1.9), (0.72, 0.45, 0.13), (math.radians(8), 0, 0), 10, 4)
ellipsoid('sandDark', 'head', (0, -1.55, 2.02), (0.36, 0.3, 0.18), (0, 0, 0), 8, 5)    # Augenhügel
EYES = []
for s in (-1, 1):   # Mittelaugen oben auf dem Hügel (groß, nach vorn)
    EYES.append(((s * 0.16, -1.74, 2.12), (0.14, 0.11, 0.11), (0, 0, 0)))
for s in (-1, 1):   # Seitenaugen: je 3 an der vorderen Ecke
    for j, (dx, dy, dz) in enumerate(((0.62, -2.42, 1.74), (0.72, -2.3, 1.66), (0.52, -2.5, 1.66))):
        EYES.append(((s * dx, dy, dz), (0.075, 0.06, 0.06) if j else (0.095, 0.075, 0.075), (0, 0, s * math.radians(-30))))
for i, (c, r, rot) in enumerate(EYES):
    ellipsoid(f'bossEye{i}', 'head', c, r, rot, 10, 6)
    ellipsoid('sandTip', 'head', Vector(c) + Vector((0, 0.04, -0.02)), (r[0] * 1.35, r[1] * 1.3, r[2] * 1.4), rot, 8, 5)
for s in (-1, 1):   # schräge Brauen über den Mittelaugen → grimmiger Blick
    ellipsoid('sandRim', 'head', (s * 0.2, -1.82, 2.24), (0.2, 0.07, 0.05), (0, 0, s * math.radians(-22)), 8, 4)
for s, nm in ((-1, 'R'), (1, 'L')):
    b = f'chel_{nm}'
    ellipsoid('sandClaw', b, (s * 0.24, -2.5, 1.28), (0.17, 0.24, 0.16), (0, 0, 0), 8, 5)
    tube('sandTip', b, (s * 0.24, -2.68, 1.25), (s * 0.12, -2.92, 1.12), 0.08, 0.02, 5)

# ---------------------------------------------------------------------------
#  Hinterleib: 6 Rückenplatten mit glühenden Nähten
# ---------------------------------------------------------------------------
SEG = [(0.25, 1.2), (0.8, 1.3), (1.35, 1.3), (1.9, 1.2), (2.45, 1.02), (2.95, 0.8)]
for i, (y, w) in enumerate(SEG):
    ellipsoid('sandDark', 'abdomen', (0, y, 1.38), (w * 0.95, 0.42, 0.5), (0, 0, 0), 12, 6)
    ellipsoid('sandShell', 'abdomen', (0, y, 1.52), (w, 0.38, 0.45), (math.radians(-6), 0, 0), 12, 6)
    ellipsoid('sandRim', 'abdomen', (0, y + 0.02, 1.86), (w * 0.88, 0.34, 0.14), (math.radians(-6), 0, 0), 10, 4)
    ellipsoid('sandPlate', 'abdomen', (0, y, 1.92), (w * 0.8, 0.31, 0.13), (math.radians(-6), 0, 0), 10, 4)
    if i:   # glühende Naht zur vorigen Platte
        ellipsoid('bossGlow', 'abdomen', (0, y - 0.28, 1.84), (w * 0.82, 0.06, 0.1), (0, 0, 0), 10, 4)
    for s in (-1, 1):   # kleine Dornen an den Plattenecken
        spike('sandDark', 'abdomen', (s * w * 0.78, y, 1.9), (s * 0.8, 0.3, 0.6), 0.22, 0.06, 4)
    spike('sandDark', 'abdomen', (0, y + 0.08, 2.02), (0, 0.5, 1), 0.18 + 0.03 * i, 0.06, 4)

# ---------------------------------------------------------------------------
#  Schwanz: 5 Glieder mit goldenen Ringen und Rückendornen, Giftblase + Stachel
# ---------------------------------------------------------------------------
for i in range(5):
    b, a, e = f'tail_{i + 1}', TAIL[i], TAIL[i + 1]
    d = e - a
    r0, r1 = TRAD[i], TRAD[i + 1]
    tube('sandShell', b, a + d * 0.06, e - d * 0.06, r0 * 0.95, r1 * 1.05, 9)
    ellipsoid('sandDark', b, a, (r0 * 0.9,) * 3, (0, 0, 0), 9, 6)                               # Gelenk
    tube('sandGold', b, a + d * 0.8, a + d * 0.9, r0 * 0.98 + 0.05, r1 * 1.08 + 0.05, 9)     # alter Ring
    out = d.normalized().cross(Vector((1, 0, 0))).normalized()                                   # Rückenseite (außen)
    if out.dot(Vector((0, 1, 0.6))) < 0:
        out = -out
    for j, t in enumerate((0.3, 0.6)):
        spike('sandDark', b, a + d * t + out * r0 * 0.85, out + d.normalized() * 0.5, 0.3 + 0.05 * i, 0.08, 4)
    for s in (-1, 1):
        ellipsoid('sandRim', b, a + d * 0.45 + Vector((s * r0 * 0.75, 0, 0)), (0.06, d.length * 0.3, 0.12),
                  (math.atan2(d.z, -d.y) * -1 + math.pi / 2, 0, 0), 6, 4)
# Giftblase
VC = TAIL[5] + (TAIL[6] - TAIL[5]) * 0.35
ellipsoid('sandShell', 'sting', VC, (0.55, 0.62, 0.5), (math.radians(20), 0, 0), 14, 8)
for k in range(6):   # glühende Adern
    a = k / 6 * math.tau
    p = VC + Vector((math.cos(a) * 0.5, 0, math.sin(a) * 0.45))
    ellipsoid('bossGlow', 'sting', p, (0.07, 0.42, 0.07), (math.radians(20), 0, 0), 6, 4)
# Stachel: dicker Hakenbogen nach vorn unten
SP = [VC + Vector((0, -0.5, -0.05)), VC + Vector((0, -1.0, -0.15)), VC + Vector((0, -1.35, -0.55)), VC + Vector((0, -1.3, -1.05))]
SR = [0.34, 0.24, 0.14, 0.06]
for i in range(3):
    tube('sandTip' if i == 0 else 'bossSting', 'sting', SP[i], SP[i + 1], SR[i], SR[i + 1], 7)
spike('bossSting', 'sting', SP[3], SP[3] - SP[2], 0.18, 0.05, 6)
STING_TIP = SP[3] + (SP[3] - SP[2]).normalized() * 0.18

# ---------------------------------------------------------------------------
#  Scheren
# ---------------------------------------------------------------------------
for nm, (s, sh, el, wr, hand, hinge, tip) in PALP.items():
    tube('sandShell', f'palp_{nm}_1', sh, el, 0.3, 0.27, 8)
    ellipsoid('sandDark', f'palp_{nm}_1', sh, (0.32,) * 3, (0, 0, 0), 8, 6)
    tube('sandGold', f'palp_{nm}_1', sh + (el - sh) * 0.75, sh + (el - sh) * 0.85, 0.31, 0.3, 8)
    tube('sandShell', f'palp_{nm}_2', el, wr, 0.3, 0.33, 8)
    ellipsoid('sandDark', f'palp_{nm}_2', el, (0.32,) * 3, (0, 0, 0), 8, 6)
    spike('sandDark', f'palp_{nm}_2', el + Vector((0, 0, 0.2)), (s * 0.5, 0.2, 1), 0.32, 0.08, 4)
    # Hand: große, bauchige Schere
    c = f'claw_{nm}'
    ellipsoid('sandDark', c, wr, (0.36,) * 3, (0, 0, 0), 8, 6)
    hc = wr + (hand - wr) * 0.7
    ellipsoid('sandClaw', c, hc, (0.78, 1.1, 0.62), (0, 0, s * math.radians(-12)), 14, 8)
    ellipsoid('sandRim', c, hc + Vector((s * 0.14, 0, 0.42)), (0.55, 0.88, 0.24), (0, 0, s * math.radians(-12)), 10, 5)
    for j in range(3):   # Höcker oben
        spike('sandTip', c, hc + Vector((s * 0.2, -0.35 + j * 0.35, 0.6)), (s * 0.3, 0, 1), 0.16, 0.06, 4)
    # fester Finger außen (an der Hand)
    fx = [hand + Vector((s * 0.35, -0.2, 0)), hand + Vector((s * 0.4, -0.95, -0.05)), hand + Vector((s * 0.12, -1.55, -0.15))]
    tube('sandClaw', c, fx[0], fx[1], 0.36, 0.24, 8)
    tube('sandTip', c, fx[1], fx[2], 0.24, 0.05, 7)
    for j in range(4):   # Zähne innen
        p = fx[0] + (fx[1] - fx[0]) * (0.2 + j * 0.25)
        spike('sandTip', c, p + Vector((-s * 0.18, 0, 0)), (-s, -0.2, 0), 0.14, 0.05, 4)
    # beweglicher Finger innen (pincer)
    pb = f'pincer_{nm}'
    fm = hinge + (tip - hinge) * 0.5 + Vector((-s * 0.1, 0, 0.05))
    tube('sandClaw', pb, hinge, fm, 0.32, 0.22, 8)
    tube('sandTip', pb, fm, tip, 0.22, 0.05, 7)
    ellipsoid('sandDark', pb, hinge, (0.26,) * 3, (0, 0, 0), 8, 6)
    for j in range(4):
        p = hinge + (fm - hinge) * (0.25 + j * 0.25)
        spike('sandTip', pb, p + Vector((s * 0.15, 0, 0)), (s, -0.2, 0), 0.13, 0.05, 4)

# ---------------------------------------------------------------------------
#  8 Beine
# ---------------------------------------------------------------------------
RAD = {'coxa': (0.27, 0.24), 'femur': (0.24, 0.19), 'tibia': (0.19, 0.13), 'tarsus': (0.13, 0.05)}
for name, pts, u, k, s in LEGS:
    side = u.cross(Vector((0, 0, 1))).normalized()
    for i, sg in enumerate(SEGS):
        bn = f'{name}_{sg}'
        a, b = pts[i], pts[i + 1]
        r0, r1 = RAD[sg]
        tube('sandDark' if sg in ('coxa', 'tarsus') else 'sandShell', bn, a, b, r0, r1, 7)
        ellipsoid('sandDark', bn, a, (r0 * 1.15,) * 3, (0, 0, 0), 8, 6)
        if sg in ('femur', 'tibia'):
            d = b - a
            tube('sandGold' if sg == 'femur' else 'sandRim', bn, a + d * 0.8, a + d * 0.9, r0 * 0.9 + 0.03, r1 * 1.05 + 0.03, 7)
            spike('sandDark', bn, b - d.normalized() * 0.08, Vector((0, 0, 1)) + u * 0.6, 0.26, 0.05, 4)
    spike('sandTip', f'{name}_tarsus', pts[4] + Vector((0, 0, 0.06)), pts[4] - pts[3], 0.1, 0.035, 4)

# ---------------------------------------------------------------------------
#  Mesh + Armatur
# ---------------------------------------------------------------------------
me = bpy.data.meshes.new('sandtyrann')
BM.to_mesh(me)
BM.free()
obj = bpy.data.objects.new('sandtyrann', me)
bpy.context.scene.collection.objects.link(obj)
for name in MATS:
    if name.startswith('bossEye'):
        me.materials.append(make_mat(name, EYE, 4.0))
    else:
        me.materials.append(make_mat(name, COL[name], {'bossGlow': 2.5, 'bossSting': 2.0}.get(name, 0.0)))
for g in GROUPS:
    obj.vertex_groups.new(name=g)

arm_d = bpy.data.armatures.new('sandtyrann_rig')
arm = bpy.data.objects.new('sandtyrann_rig', arm_d)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for name, (h, t, par) in BONES.items():
    eb = arm_d.edit_bones.new(name)
    eb.head, eb.tail = h, t
    eb.roll = 0
for name, (h, t, par) in BONES.items():
    if par:
        eb = arm_d.edit_bones[name]
        eb.parent = arm_d.edit_bones[par]
        eb.use_connect = (Vector(arm_d.edit_bones[par].tail) - Vector(h)).length < 1e-4
bpy.ops.object.mode_set(mode='OBJECT')
obj.parent = arm
mod = obj.modifiers.new('rig', 'ARMATURE')
mod.object = arm

leg_names = sorted({b.name.split('_')[1] for b in arm_d.bones if b.name.startswith('leg_')})
left = [n for n in leg_names if n.startswith('L')]
right = [n for n in leg_names if n.startswith('R')]
claws = [b.name for b in arm_d.bones if b.name.startswith('claw_')]
tail = [b.name for b in arm_d.bones if b.name.startswith('tail_') or b.name == 'sting']
n_eyes = sum(1 for m in MATS if m.startswith('bossEye'))
print('=' * 60)
print(f'BEINE: {len(leg_names)}  (links {left}, rechts {right})   SCHEREN: {claws}   SCHWANZ: {tail}')
print(f'KNOCHEN: {len(arm_d.bones)}  Augen: {n_eyes}  Dreiecke: {sum(len(p.vertices) - 2 for p in me.polygons)}')
print(f'Stachelspitze (Blender): {tuple(round(v, 2) for v in STING_TIP)}')
assert len(left) == 4 and len(right) == 4 and len(claws) == 2 and n_eyes == 8
print('=' * 60)

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                          export_animations=False, export_skins=True, export_def_bones=False, export_apply=False)
print('exportiert', OUT)


def render(folder):
    os.makedirs(folder, exist_ok=True)
    import json   # Fußpunkte für die Beschriftung der Draufsicht
    json.dump({k: BONES[f'leg_{k}_tarsus'][1] for k in leg_names}, open(os.path.join(folder, 'feet.json'), 'w'))
    sc = bpy.context.scene
    eng = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in eng else 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 720, 560
    try:
        sc.eevee.taa_render_samples = 12
    except Exception:
        pass
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.32, 0.36, 0.3, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    try:
        sc.view_settings.view_transform = 'Standard'
    except Exception:
        pass
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(make_mat('gnd', 0xc9a26a))
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.2
    sun.rotation_euler = (math.radians(40), math.radians(-25), math.radians(30))
    sc.collection.objects.link(sun)
    fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'SUN'))
    fill.data.energy = 0.8
    fill.rotation_euler = (math.radians(-60), 0, math.radians(200))
    sc.collection.objects.link(fill)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    tgt = bpy.data.objects.new('tgt', None)
    sc.collection.objects.link(tgt)
    tc = cam.constraints.new('TRACK_TO'); tc.target = tgt
    tc.up_axis = 'UP_Y'
    if os.environ.get('TOP', '1') == '1':   # Draufsicht
        cam.data.type = 'ORTHO'; cam.data.ortho_scale = 15.5
        cam.location = (0, -0.6, 20); tgt.location = (0, -0.6, 0)
        sc.render.filepath = os.path.join(folder, 'sandboss_top.png')
        bpy.ops.render.render(write_still=True)
    # Drehteller: leicht von oben (wie die Spielkamera)
    cam.data.type = 'PERSP'; cam.data.lens = 42
    tgt.location = (0, -0.4, 2.0)
    for i in [int(v) for v in os.environ.get('VIEWS', '0,1,2,3,4,5,6,7').split(',') if v]:
        a = math.radians(-90 + i * 45)      # 0 = von vorne (−Y)
        cam.location = (math.cos(a) * 16, math.sin(a) * 16, 8)
        sc.render.filepath = os.path.join(folder, f'sandboss_turn_{i}.png')
        bpy.ops.render.render(write_still=True)


if '--render' in sys.argv:
    render(sys.argv[sys.argv.index('--render') + 1])
