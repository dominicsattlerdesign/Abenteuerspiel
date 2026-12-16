"""
Königin Kribbelbein – Endboss (assets/models/koenigin_kribbelbein.glb).

Bedrohliche, aber kindgerechte Spinnenkönigin (Bösewicht wie aus einem Zeichentrickfilm, kein Horror):
  • dunkle Aubergine bis Schwarzbraun, rostrote und bernsteinfarbene Zeichnung
  • 8 Augen (2 große, 6 kleine), schmal und stechend, leuchten bernstein-rot (Material „bossEye0…7“,
    jedes Auge einzeln, damit sie beim Sieg nacheinander erlöschen)
  • sichtbare, gebogene Kieferklauen (Knochen chel_L / chel_R → bewegen sich beim Zischen)
  • Panzerplatten auf Kopf und Rücken, Borsten an Beinen und Hinterleib, Stacheln an den Beingelenken
  • großer Hinterleib mit leuchtendem Muster („bossGlow“ → pulsiert in späteren Phasen)
  • dunkler Dornenreif statt Krone
  • GENAU 8 Beine, 4 je Seite, je 4 Knochen (coxa, femur, tibia, tarsus) → das Spiel setzt die Füße
    per IK auf den Boden (src/entities/BossRig.js)

Alle Teile hängen starr an einem Knochen (Gewicht 1). Maße in Metern, vorne = Blender −Y.

Aufruf:   bl/bin/python blender/build_boss.py [--render ordner]     (VIEWS=0,1,… wählt Drehteller-Ansichten)
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Euler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/models/koenigin_kribbelbein.glb')
random.seed(11)

COL = {
    'bossBody':  0x3a2131,   # Aubergine
    'bossDark':  0x221418,   # Schwarzbraun
    'bossPlate': 0x4d2b40,   # Panzerplatten
    'bossRim':   0x8a3a24,   # rostrote Kanten
    'bossRust':  0x9a4320,   # rostrote Zeichnung
    'bossAmber': 0xc27a2e,   # bernsteinfarbene Zeichnung
    'bossHair':  0x170d10,   # Borsten
    'bossFang':  0x2c1a15,   # Kieferklauen
    'bossFangTip': 0xb98a4c,
    'bossThorn': 0x2a1a17,   # Dornenreif
    'bossGlow':  0xe0602a,   # Muster auf dem Hinterleib
}
EYE = 0xff5320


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
        spike('bossHair', bone, p, nrm + tilt, random.uniform(*length), 0.025, 4)


# ---------------------------------------------------------------------------
#  Skelett-Plan (Positionen der Gelenke)
# ---------------------------------------------------------------------------
BONES = {}   # name -> (head, tail, parent)
PRO_C, PRO_R = Vector((0, -0.55, 1.55)), (1.0, 1.15, 0.6)
HEAD_C, HEAD_R = Vector((0, -1.65, 1.72)), (0.95, 0.72, 0.62)
ABD_C, ABD_R, ABD_ROT = Vector((0, 1.75, 2.0)), (1.6, 1.95, 1.35), (math.radians(-14), 0, 0)

BONES['root'] = ((0, 0, 0), (0, -0.6, 0), None)
BONES['body'] = ((0, 0.35, 1.5), (0, -0.9, 1.5), 'root')
BONES['head'] = ((0, -1.0, 1.72), (0, -2.3, 1.72), 'body')
BONES['abdomen'] = ((0, 0.45, 1.7), (0, 3.4, 2.6), 'body')
for s, nm in ((-1, 'R'), (1, 'L')):   # Blick nach −Y: rechts = −X
    BONES[f'chel_{nm}'] = ((s * 0.26, -2.2, 1.45), (s * 0.2, -2.55, 0.75), 'head')

# Beine: Winkel ab der Seite (+X) Richtung vorne (−Y); Vorderbeine weit nach vorn, Hinterbeine nach hinten
LEG_ANG = [62, 22, -18, -58]
LEG_REACH = [3.7, 3.35, 3.3, 3.75]
LEN = {'coxa': 0.42, 'femur': 2.05, 'tibia': 1.95, 'tarsus': 1.0}
SEGS = ['coxa', 'femur', 'tibia', 'tarsus']
LEGS = []


def ik2(a, b, l1, l2, up):
    """Knie zwischen a und b, nach `up` geknickt"""
    d = b - a
    dist = min(d.length, l1 + l2 - 1e-3)
    dn = d.normalized()
    x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0.0, l1 * l1 - x * x))
    perp = (up - dn * up.dot(dn)).normalized()
    return a + dn * x + perp * h


for s, nm in ((-1, 'R'), (1, 'L')):   # Blick nach −Y: rechts = −X
    for k in range(4):
        th = math.radians(LEG_ANG[k])
        u = Vector((s * math.cos(th), -math.sin(th), 0))
        hip = PRO_C + Vector((PRO_R[0] * 0.86 * s * math.cos(th), -PRO_R[1] * 0.86 * math.sin(th), -0.12))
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
#  Vorderkörper (Prosoma) mit Panzerplatten und rostroten Kanten
# ---------------------------------------------------------------------------
ellipsoid('bossBody', 'body', PRO_C, PRO_R, seg=14, rings=9)
for i, (y, sx, sy, z) in enumerate([(-0.15, 0.82, 0.55, 2.02), (-0.7, 0.78, 0.5, 2.06), (-1.15, 0.7, 0.42, 2.02)]):
    ellipsoid('bossRim', 'body', (0, y + 0.03, z - 0.05), (sx + 0.05, sy + 0.05, 0.16), (math.radians(-8 + i * 6), 0, 0), 10, 5)
    ellipsoid('bossPlate', 'body', (0, y, z), (sx, sy, 0.16), (math.radians(-8 + i * 6), 0, 0), 10, 5)
for i in range(4):   # Mittelgrat auf dem Rücken
    spike('bossDark', 'body', (0, 0.1 - i * 0.42, 2.12), (0, 0.4, 1), 0.22, 0.07, 4)
bristles('body', PRO_C, PRO_R, (0, 0, 0), 26, zmin=-0.1, length=(0.12, 0.22))

# ---------------------------------------------------------------------------
#  Kopf mit Kopfplatte, 8 Augen, Dornenreif
# ---------------------------------------------------------------------------
ellipsoid('bossBody', 'head', HEAD_C, HEAD_R, seg=12, rings=8)
ellipsoid('bossRim', 'head', (0, -1.55, 2.2), (0.8, 0.58, 0.17), (math.radians(10), 0, 0), 10, 5)
ellipsoid('bossPlate', 'head', (0, -1.58, 2.26), (0.73, 0.53, 0.17), (math.radians(10), 0, 0), 10, 5)

EYES = []
for s in (-1, 1):   # große Augen (bossEye0 = rechts, bossEye1 = links): schmal, schräg, innen tiefer
    EYES.append(((s * 0.33, -2.33, 1.9), (0.26, 0.1, 0.12), (0, s * math.radians(-24), s * math.radians(-14))))
for s in (-1, 1):   # kleine Augen: über den großen, außen, unten außen
    EYES.append(((s * 0.14, -2.22, 2.17), (0.09, 0.07, 0.07), (0, s * math.radians(-15), 0)))
    EYES.append(((s * 0.66, -2.1, 2.08), (0.1, 0.07, 0.07), (0, s * math.radians(-20), s * math.radians(-30))))
    EYES.append(((s * 0.7, -2.02, 1.68), (0.085, 0.065, 0.065), (0, 0, s * math.radians(-35))))
for i, (c, r, rot) in enumerate(EYES):
    ellipsoid(f'bossEye{i}', 'head', c, r, rot, 10, 6)
    ellipsoid('bossDark', 'head', Vector(c) + Vector((0, 0.05, 0)), (r[0] * 1.3, r[1] * 1.2, r[2] * 1.5), rot, 8, 5)
# Schräge Brauenplatten über den großen Augen → enger, böser Blick (innen tief, außen hoch)
for s in (-1, 1):
    ellipsoid('bossPlate', 'head', (s * 0.36, -2.28, 2.04), (0.34, 0.14, 0.07), (math.radians(-12), 0, s * math.radians(-16)), 8, 4)
    ellipsoid('bossRim', 'head', (s * 0.36, -2.36, 2.01), (0.32, 0.05, 0.05), (0, s * math.radians(-24), s * math.radians(-16)), 8, 4)

RC, RR = Vector((0, -1.5, 2.42)), 0.58   # dunkler Dornenreif statt Krone
ring = []
for i in range(12):
    a = i / 12 * math.tau
    ring.append(RC + Vector((math.cos(a) * RR, math.sin(a) * RR * 0.85, math.sin(a) * -0.08)))
for i in range(12):
    tube('bossThorn', 'head', ring[i], ring[(i + 1) % 12], 0.06, 0.06, 5)
for i in range(12):
    a = i / 12 * math.tau
    out = Vector((math.cos(a), math.sin(a), 0))
    h = 0.42 if i in (3, 9) else 0.28 if i % 2 else 0.2
    spike('bossThorn', 'head', ring[i], out * 0.55 + Vector((0, 0, 1)), h, 0.06, 4)
for i in (1, 5, 7, 11):   # kleine, dunkle Bernstein-Splitter
    ellipsoid('bossAmber', 'head', ring[i] + Vector((0, 0, 0.05)), (0.05, 0.05, 0.07), (0, 0, 0), 6, 4)

# Kieferklauen: dicker, rostrot gezeichneter Grundteil, gebogene Klaue nach innen
for s, nm in ((-1, 'R'), (1, 'L')):   # Blick nach −Y: rechts = −X
    b = f'chel_{nm}'
    ellipsoid('bossBody', b, (s * 0.26, -2.22, 1.42), (0.22, 0.2, 0.34), (math.radians(22), 0, 0), 10, 6)
    ellipsoid('bossRust', b, (s * 0.3, -2.36, 1.48), (0.1, 0.07, 0.2), (math.radians(22), 0, 0), 6, 4)
    pts = [Vector((s * 0.26, -2.36, 1.2)), Vector((s * 0.28, -2.55, 0.98)), Vector((s * 0.2, -2.62, 0.8)),
           Vector((s * 0.06, -2.55, 0.7))]
    rads = [0.13, 0.1, 0.075, 0.045]
    for i in range(3):
        tube('bossFang' if i < 2 else 'bossFangTip', b, pts[i], pts[i + 1], rads[i], rads[i + 1], 6)
    spike('bossFangTip', b, pts[3], pts[3] - pts[2], 0.12, 0.045, 5)
    for _ in range(5):
        spike('bossHair', b, (s * (0.26 + random.uniform(0, .12)), -2.3, 1.35 + random.uniform(-.12, .12)),
              (s * 0.8, -0.6, random.uniform(-.2, .3)), 0.16, 0.022, 4)

# ---------------------------------------------------------------------------
#  Hinterleib: groß, Platten vorne, leuchtendes Muster, Borsten
# ---------------------------------------------------------------------------
ellipsoid('bossBody', 'abdomen', ABD_C, ABD_R, ABD_ROT, seg=18, rings=12)


def on_abd(d, sz, mat, rz=0.0, lift=0.02, up=Vector((1, 0, 0)), seg=8, rings=4):
    p, nrm = surf(ABD_C, ABD_R, ABD_ROT, d)
    R = look_rot(nrm, up) @ Euler((0, 0, rz)).to_matrix().to_4x4()
    M = Matrix.Translation(p + nrm * lift) @ R @ Matrix.Diagonal((*sz, 1))
    res = bmesh.ops.create_uvsphere(BM, u_segments=seg, v_segments=rings, radius=1.0, matrix=M)
    _own(res['verts'], mat, 'abdomen')


# Leuchtendes Pfeilmuster auf dem Rücken (bossGlow) – weit vorne, damit die Spielkamera es sieht
for y, w in ((-0.45, 0.6), (-0.15, 0.55), (0.15, 0.46), (0.45, 0.34)):
    for s in (-1, 1):
        on_abd((s * w * 0.55, y, 1.0), (0.085, w * 0.62, 0.05), 'bossGlow', s * math.radians(28))
on_abd((0, -0.62, 1.0), (0.2, 0.13, 0.05), 'bossGlow')     # Sanduhr vorne
on_abd((0, 0.75, 0.8), (0.12, 0.12, 0.05), 'bossGlow')     # Punkt hinten
for s in (-1, 1):   # rostrote Seitenstreifen und bernsteinfarbene Flecken
    for y in (-0.4, 0.1, 0.6):
        on_abd((s * 1.0, y, 0.15), (0.07, 0.32, 0.05), 'bossRust', math.radians(80))
        on_abd((s * 0.75, y + 0.2, 0.62), (0.09, 0.09, 0.05), 'bossAmber')
bristles('abdomen', ABD_C, ABD_R, ABD_ROT, 70, zmin=-0.25, length=(0.18, 0.32))
for s in (-1, 1):   # Spinnwarzen hinten
    p, nrm = surf(ABD_C, ABD_R, ABD_ROT, (s * 0.15, 1, -0.35))
    spike('bossDark', 'abdomen', p, nrm, 0.3, 0.1, 6)
tube('bossDark', 'abdomen', (0, 0.2, 1.65), (0, 0.75, 1.85), 0.42, 0.5, 8)   # Stiel

# ---------------------------------------------------------------------------
#  8 Beine: Glieder, rostrote Ringe, Stacheln an Gelenken, Borsten
# ---------------------------------------------------------------------------
RAD = {'coxa': (0.22, 0.2), 'femur': (0.19, 0.14), 'tibia': (0.14, 0.095), 'tarsus': (0.095, 0.03)}
for name, pts, u, k, s in LEGS:
    side = u.cross(Vector((0, 0, 1))).normalized()
    for i, sg in enumerate(SEGS):
        bn = f'{name}_{sg}'
        a, b = pts[i], pts[i + 1]
        r0, r1 = RAD[sg]
        tube('bossDark' if sg in ('coxa', 'tarsus') else 'bossBody', bn, a, b, r0, r1, 7)
        ellipsoid('bossDark', bn, a, (r0 * 1.15,) * 3, (0, 0, 0), 8, 6)     # Gelenkkugel
        if sg in ('femur', 'tibia'):
            d = b - a
            tube('bossRust', bn, a + d * 0.78, a + d * 0.9, r0 * 0.9 + 0.025, r1 * 1.05 + 0.025, 7)   # Ring
            for j, off in enumerate((-0.6, 0.0, 0.6)):   # Stacheln am Gelenk (oben-außen)
                spike('bossDark', bn, b - d.normalized() * 0.08, Vector((0, 0, 1)) + u * 0.6 + side * off,
                      0.3 if j == 1 else 0.2, 0.05, 4)
            for _ in range(9 if sg == 'femur' else 7):   # Borsten entlang des Glieds
                t = random.uniform(0.1, 0.75)
                p = a + d * t
                ang = random.uniform(-1.2, 1.2)
                nrm = (Vector((0, 0, 1)) * math.cos(ang) + side * math.sin(ang) + u * 0.25).normalized()
                spike('bossHair', bn, p + nrm * (r0 * 0.8), nrm + d.normalized() * 0.4, random.uniform(0.14, 0.24), 0.022, 4)
    spike('bossFangTip', f'{name}_tarsus', pts[4] + Vector((0, 0, 0.06)), pts[4] - pts[3], 0.08, 0.03, 4)   # Kralle

# ---------------------------------------------------------------------------
#  Mesh + Armatur
# ---------------------------------------------------------------------------
me = bpy.data.meshes.new('kribbelbein')
BM.to_mesh(me)
BM.free()
obj = bpy.data.objects.new('kribbelbein', me)
bpy.context.scene.collection.objects.link(obj)
for name in MATS:
    if name.startswith('bossEye'):
        me.materials.append(make_mat(name, EYE, 4.0))
    else:
        me.materials.append(make_mat(name, COL[name], 2.5 if name == 'bossGlow' else 0.0))
for g in GROUPS:
    obj.vertex_groups.new(name=g)

arm_d = bpy.data.armatures.new('kribbelbein_rig')
arm = bpy.data.objects.new('kribbelbein_rig', arm_d)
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

# --- Prüfung: Beine und Knochen zählen ---
leg_names = sorted({b.name.split('_')[1] for b in arm_d.bones if b.name.startswith('leg_')})
left = [n for n in leg_names if n.startswith('L')]
right = [n for n in leg_names if n.startswith('R')]
print('=' * 60)
print(f'BEINE: {len(leg_names)}  (links {len(left)}: {left}, rechts {len(right)}: {right})')
for n in leg_names:
    chain = [b.name.split('_')[-1] for b in arm_d.bones if b.name.startswith(f'leg_{n}_')]
    print(f'  Bein {n}: {len(chain)} Knochen  {chain}')
n_eyes = sum(1 for m in MATS if m.startswith('bossEye'))
print(f'KNOCHEN gesamt: {len(arm_d.bones)}   Augen: {n_eyes}')
sym = all(abs(BONES[f'leg_L{k}_tarsus'][1][0] + BONES[f'leg_R{k}_tarsus'][1][0]) < 1e-6 and
          abs(BONES[f'leg_L{k}_tarsus'][1][1] - BONES[f'leg_R{k}_tarsus'][1][1]) < 1e-6 for k in range(1, 5))
print(f'SYMMETRISCH: {sym}   Dreiecke: {sum(len(p.vertices) - 2 for p in me.polygons)}')
assert len(left) == 4 and len(right) == 4 and n_eyes == 8
print('=' * 60)

bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                          export_animations=False, export_skins=True, export_def_bones=False, export_apply=False)
print('exportiert', OUT)



# ---------------------------------------------------------------------------
#  Vorschau: Draufsicht (Beine zählen) + Drehteller
# ---------------------------------------------------------------------------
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
    bpy.context.object.data.materials.append(make_mat('gnd', 0x6f7a48))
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
        cam.data.type = 'ORTHO'; cam.data.ortho_scale = 14.5
        cam.location = (0, -0.6, 20); tgt.location = (0, -0.6, 0)
        sc.render.filepath = os.path.join(folder, 'boss_top.png')
        bpy.ops.render.render(write_still=True)
    # Drehteller: leicht von oben (wie die Spielkamera)
    cam.data.type = 'PERSP'; cam.data.lens = 42
    tgt.location = (0, 0.2, 1.3)
    for i in [int(v) for v in os.environ.get('VIEWS', '0,1,2,3,4,5,6,7').split(',') if v]:
        a = math.radians(-90 + i * 45)      # 0 = von vorne (−Y)
        cam.location = (math.cos(a) * 13, math.sin(a) * 13, 6.5)
        sc.render.filepath = os.path.join(folder, f'boss_turn_{i}.png')
        bpy.ops.render.render(write_still=True)


if '--render' in sys.argv:
    render(sys.argv[sys.argv.index('--render') + 1])
