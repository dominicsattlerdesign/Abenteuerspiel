"""
Dorfbewohner aus demselben Grundkörper wie die Helden (MPFB2, Mixamo-Skelett).

Was gebaut wird, steht in src/data/npcs.json (gemeinsam mit dem Spiel):
  bodies  Körperformen (Mann, kräftiger Mann, Frau, rundliche Frau, Opa, Oma, Junge, Mädchen)
  pieces  Kleidungsstücke (Schürzen, Kleider, Tücher, Hauben, Umhang …)
  npcs    die Bewohner: Körper, Frisur, Bart, Kleidung, Werkzeug, Farben, Animationen

Je Körperform entsteht eine Datei assets/models/npc_<körper>.glb mit allen Teilen der Bewohner,
die diese Form nutzen. Das Spiel blendet je Bewohner nur seine Teile ein (src/data/npcs.js).

Teile in der Datei:
  body_<zone>     Körper in Zonen (Kleider blenden Beine/Hüfte aus)
  eyes, brows     Augen, Brauen
  hair_<stil>     Frisuren (kurz, wuschel, lang, zopf, dutt)
  beard_<stil>    Bärte (voll, lang, schnurr)
  outfit_<teil>   Kleidungsstücke
  tool_<name>     Werkzeug in der rechten Hand (Hammer, Kelle, Stock, Krug, Besen)

Aufruf (MPFB2 nötig, siehe README):
  MPFB_SRC=… python blender/build_villagers.py [körper,körper …] [--render ordner] [--blend ordner]
"""
import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_human as B          # noqa: E402
import build_heroes as H         # noqa: E402
import build_armor as A          # noqa: E402
from build_human import P, D, tube, box   # noqa: E402

A.H = H
SPEC = json.load(open(os.path.join(B.ROOT, 'src', 'data', 'npcs.json'), encoding='utf-8'))

B.COLORS.update({
    'cloth2': 0x5a6e3a, 'linen': 0xf3ead6, 'straw': 0xd8b060, 'steel_dark': 0x6c7480, 'iron': 0x55595f,
    'stripe_red': 0xa94e36, 'stripe_ochre': 0xd09a48, 'felt': 0x8a6a48, 'felt_band': 0x4a3324,
    'fur': 0xb4a48e, 'fur_dark': 0x6e5a46,
})

KEEP_ANIMS = ['Idle', 'Walk', 'Wave', 'Cheer', 'IdleLook', 'IdleStretch', 'IdleShift']
NPC_HQ = 1.9          # volle Fassung: Dreiecke × NPC_HQ gegenüber npcs.json „tris“ (= schlanke Fassung)


# ---------------------------------------------------------------------------
#  Haltungen und Animationen
# ---------------------------------------------------------------------------
HOLDS_V = {
    # Gegenstand vor dem Bauch (Hammer, Kelle, Krug)
    'Tool':  {'RightArm@': (-0.14, -0.22, -0.96), 'RightForeArm@': (-0.1, -1, -0.05), 'curlR': (0.62, 0, 0)},
    # Gehstock: Hand etwas vor der Hüfte, Stock senkrecht zum Boden
    'Cane':  {'RightArm@': (-0.22, -0.28, -0.93), 'RightForeArm@': (-0.06, -0.6, -0.8), 'curlR': (0.62, 0, 0)},
    # Besen: rechte Hand vor der Brust, linke tiefer am Stiel
    'Broom': {'RightArm@': (-0.3, -0.4, -0.86), 'RightForeArm@': (0.25, -0.8, 0.45), 'curlR': (0.62, 0, 0),
              'LeftArm@': (0.18, -0.3, -0.93), 'LeftForeArm@': (-0.75, -0.62, -0.05), 'curlL': (0.62, 0, 0)},
}
OLD_POSTURE = {'Spine': (6, 0, 0), 'Spine1': (8, 0, 0), 'Spine2': (5, 0, 0), 'Neck': (-8, 0, 0), 'Head': (-6, 0, 0)}


def animate(rig, old, keep):
    """Grund-Animationen (build_human) mit Bewohner-Haltungen; nur benötigte bleiben."""
    holds, rest = dict(B.HOLDS), dict(B.REST)
    B.HOLDS.update(HOLDS_V)       # Bewohner-Haltungen ersetzen gleichnamige; Helden-Haltungen (Dual …) bleiben für B.animate
    if old:
        B.REST.update(B.add(B.REST, OLD_POSTURE))
    try:
        B.animate(rig)
        s, c, pi = math.sin, math.cos, math.pi

        def hammer(t):        # Schmieden: ausholen, auf den Amboss schlagen
            k = (0.5 - 0.5 * c(t * 2 * pi)) ** 1.6
            up, dn = Vector((-0.3, -0.35, 0.9)), Vector((-0.3, -0.6, -0.75))
            fu, fd = Vector((0.0, 0.4, 1)), Vector((-0.1, -1, -0.3))
            return {'RightArm@': tuple(dn.lerp(up, k)), 'RightForeArm@': tuple(fd.lerp(fu, k)), 'curlR': (0.62, 0, 0),
                    'Spine1': (14 - 18 * k, 0, 0), 'Spine2': (6 - 6 * k, 0, 0),
                    'LeftArm@': (0.3, -0.6, -0.7), 'LeftForeArm@': (-0.2, -1, -0.1)}
        B.action(rig, 'Hammer', B.cycle(28, hammer))

        def stir(t):          # Umrühren: Hand kreist vor dem Bauch
            a = t * 2 * pi
            return {'RightArm@': (-0.22 + 0.08 * c(a), -0.35, -0.9), 'RightForeArm@': (0.15 * c(a), -0.85 + 0.25 * s(a), -0.5),
                    'curlR': (0.62, 0, 0), 'Spine1': (8, 0, 3 * s(a)), 'Head': (10, 0, 0),
                    'LeftArm@': (0.3, -0.25, -0.92), 'LeftForeArm@': (-0.05, -0.8, -0.6)}
        B.action(rig, 'Stir', B.cycle(40, stir))

        def sweep(t):         # Fegen: Besen schwingt von rechts nach links
            a = s(t * 2 * pi)
            base = HOLDS_V['Broom']
            # nur die Oberarme schwingen: die Hände behalten ihre Drehung, der Besen gleitet seitlich
            return {**base, 'RightArm@': (-0.3 + 0.16 * a, -0.4, -0.86), 'LeftArm@': (0.18 + 0.16 * a, -0.3, -0.93),
                    'Spine1': (4, 0, -6 * a), 'Head': (10, 0, 6 * a), 'loc': (0, 0, -0.005)}
        B.action(rig, 'Sweep', B.cycle(32, sweep))
    finally:
        B.HOLDS.clear(); B.HOLDS.update(holds)
        B.REST.clear(); B.REST.update(rest)
    for tr in list(rig.animation_data.nla_tracks):
        if tr.name not in keep:
            rig.animation_data.nla_tracks.remove(tr)
    for act in list(bpy.data.actions):
        if act.name not in keep:
            bpy.data.actions.remove(act)


def posed(rig, act, frame, bone):
    """Matrix, die einen Punkt in Ruhelage in die Lage der Pose (Aktion, Bild) bringt (für `bone`)."""
    tracks = rig.animation_data.nla_tracks
    for tr in tracks:
        tr.mute = tr.name != act
    bpy.context.scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    pb = rig.evaluated_get(dg).pose.bones[P + bone]
    m = pb.matrix @ rig.data.bones[P + bone].matrix_local.inverted()
    for tr in tracks:
        tr.mute = False
    return m.copy()


# ---------------------------------------------------------------------------
#  Werkzeuge (gebaut um den Griff im Ursprung, +Z = oben in der Bezugshaltung)
# ---------------------------------------------------------------------------
def cyl(bm, a, b, r, mi, segs=6):
    """Zylinder von a nach b."""
    d = b - a
    vs = bmesh.ops.create_cone(bm, segments=segs, radius1=r, radius2=r, depth=d.length, cap_ends=True)['verts']
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=vs)
    for f in {f for v in vs for f in v.link_faces}:
        f.material_index = mi
    return vs


def tool_hammer(bm, M, L):
    cyl(bm, Vector((0, 0, -0.07)), Vector((0, 0, 0.3)), 0.017, M('wood'))
    box(bm, Vector((0.02, 0, 0.3)), (0.16, 0.065, 0.065), mat_index=M('iron'), bevel=0.01)


def tool_ladle(bm, M, L):
    cyl(bm, Vector((0, 0, 0.14)), Vector((0, 0, -0.42)), 0.013, M('wood'))
    r = 0.05
    A.dome(bm, Vector((0, 0, -0.42)), Vector((0, 0, -1)), r, 0, 90, 3, 10, M('wood_dark'))


def tool_cane(bm, M, L):
    cyl(bm, Vector((0, 0, 0.02)), Vector((0, 0, -L)), 0.016, M('wood_dark'))
    pts = [Vector((0, 0, 0.02)), Vector((0, -0.02, 0.06)), Vector((0, -0.06, 0.07)), Vector((0, -0.09, 0.05))]
    tube(bm, pts, [0.018, 0.018, 0.017, 0.015], [Vector((1, 0, 0))] * 4, thick=1.0, ring=6, mat_index=M('wood_dark'))
    cyl(bm, Vector((0, 0, -L + 0.03)), Vector((0, 0, -L)), 0.02, M('leather_dark'))


def tool_mug(bm, M, L):
    c = Vector((0, -0.075, 0.0))
    cyl(bm, c + Vector((0, 0, -0.06)), c + Vector((0, 0, 0.06)), 0.05, M('wood'), segs=10)
    for z in (-0.035, 0.035):
        cyl(bm, c + Vector((0, 0, z - 0.008)), c + Vector((0, 0, z + 0.008)), 0.053, M('metal'), segs=10)
    A.dome(bm, c + Vector((0, 0, 0.058)), Vector((0, 0, 1)), 0.052, 0, 90, 2, 10, M('linen'))
    box(bm, Vector((0, -0.02, 0.0)), (0.022, 0.03, 0.09), mat_index=M('wood'), bevel=0.006)


def tool_broom(bm, M, L):
    cyl(bm, Vector((0, 0, 0.3)), Vector((0, 0, -L + 0.2)), 0.016, M('wood'))
    vs = bmesh.ops.create_cone(bm, segments=8, radius1=0.024, radius2=0.09, depth=0.24, cap_ends=True)['verts']
    for v in vs:
        v.co = Vector((v.co.x, v.co.y * 0.45, v.co.z * -1)) + Vector((0, 0, -L + 0.12))
    for f in {f for v in vs for f in v.link_faces}:
        f.material_index = M('straw')
    cyl(bm, Vector((0, 0, -L + 0.22)), Vector((0, 0, -L + 0.2)), 0.03, M('rope'))


# Werkzeug: Baufunktion, Bezugshaltung, Richtung der +Z-Achse in dieser Haltung, bis zum Boden?
TOOLS = {
    'hammer': (tool_hammer, 'Idle_Tool', Vector((0, -0.3, 1)), False),
    'ladle':  (tool_ladle, 'Idle_Tool', Vector((0, -0.15, 1)), False),
    'mug':    (tool_mug, 'Idle_Tool', Vector((0, 0, 1)), False),
    'cane':   (tool_cane, 'Idle_Cane', Vector((0, 0.05, 1)), True),
    'broom':  (tool_broom, 'Idle_Broom', None, True),
}


def make_tool(ctx, name):
    fn, act, up, ground = TOOLS[name]
    m_rest, palm = H.grip_frame(ctx, 'Right')
    mp = posed(ctx.rig, act, 0, 'RightHand')
    grip = mp @ m_rest.translation
    if up is None:                                         # mit beiden Händen: Stiel durch beide Fäuste
        mpl = posed(ctx.rig, act, 0, 'LeftHand')
        up = (grip - mpl @ H.grip_frame(ctx, 'Left')[0].translation).normalized()
        up = (up + Vector((0, -0.3, 1)).normalized()).normalized()   # etwas steiler als die Linie der Hände
    z = up.normalized()
    x = (Vector((0, -1, 0)) - z * z.y).normalized()          # nach vorne (Figur schaut nach −Y)
    y = z.cross(x)
    W = Matrix.Identity(4)
    W.col[0][:3], W.col[1][:3], W.col[2][:3], W.col[3][:3] = x, y, z, grip
    L = grip.z / max(0.3, z.z) if ground else 0
    bm = bmesh.new(); M = A.Mats()
    fn(bm, M, L)
    ob = H.new_obj('tool_' + name, bm, M.names)
    H.attach(ctx, ob, 'RightHand', mp.inverted() @ W)
    return ob


# ---------------------------------------------------------------------------
#  Bärte (Büschel wie die Haare, aus dem Kinn- und Wangenbereich)
# ---------------------------------------------------------------------------
BEARDS = {
    'voll':    dict(full=True, long=0.0, mustache=True),
    'lang':    dict(full=True, long=0.17, mustache=True),
    'schnurr': dict(full=False, long=0.0, mustache=True),
}


def mouth_center(ctx):
    gi = ctx.body.vertex_groups['lips'].index
    pts = [v.co for v in ctx.body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
    return sum(pts, Vector()) / len(pts)


def make_beard(ctx, style):
    """Vollbart als geschlossene Fläche über Kinn und Wangen (dicker nach unten), langer Bart
    mit hängenden Strähnen, Schnurrbart aus kräftigen Büscheln."""
    st = BEARDS[style]
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    mc = mouth_center(ctx)
    u = abs(ctx.eyes[0][0].x - ctx.eyes[1][0].x)          # Augenabstand als Maß
    bm = A.new_bm(); M = A.Mats('hair')
    chin_z = mc.z - 1.05 * u

    if st['full']:
        def keep(c, n):
            if c.y > eye_y + 0.9 * u or n.y > 0.45:        # Ohren und Hinterkopf frei
                return False
            ax = abs(c.x)
            if ax < 0.62 * u and abs(c.z - mc.z) < 0.2 * u:   # Lippen frei
                return False
            if c.z < chin_z and n.z > -0.35:              # Hals frei (Unterseite des Kinns bleibt)
                return False
            if ax < 0.75 * u:
                return c.z < mc.z - 0.18 * u
            if ax < 1.05 * u:
                return c.z < mc.z + 0.35 * u
            return c.z < eye_z - 0.55 * u                  # Koteletten

        def off(co, n):
            down = max(0.0, min(1.0, (mc.z + 0.3 * u - co.z) / (1.3 * u)))
            return 0.006 + 0.022 * down
        H.shell(ctx, ['head'], 0, 0, keep=keep, offset_fn=off, bm=bm)
    roots = []
    if st['long']:                                        # hängender Bart vom Kinn
        for k in range(-3, 4):
            lon = k * 16
            d = Vector((math.sin(D(lon)), -math.cos(D(lon)), 0))
            h = bvh.ray_cast(Vector((0, ctr.y, mc.z - 0.75 * u)) + d * 0.4, -d, 0.5)
            if h[0] is None:
                continue
            L = st['long'] * (1 - abs(k) * 0.17)
            roots.append((h[0] + h[1] * 0.02, h[1], L, Vector((-k * 0.05, -0.25, -1)), 0.045, 1.0))
    if st['mustache']:
        for lon in range(-32, 33, 8):
            d = Vector((math.sin(D(lon)), -math.cos(D(lon)), 0))
            h = bvh.ray_cast(Vector((0, ctr.y, mc.z + 0.3 * u)) + d * 0.4, -d, 0.5)
            if h[0] is None:
                continue
            side = 1 if lon > 0 else -1
            roots.append((h[0], h[1], 0.75 * u, Vector((side * 0.9, -0.15, -0.6)), 0.026, 0.85))
    for p0, n0, L, d, w, th in roots:
        steps = 4
        pts, nrm, wid = [], [], []
        p = p0 + n0 * 0.004
        d = (d.normalized() + n0 * 0.3).normalized()
        for i in range(steps):
            t = i / (steps - 1)
            loc, n, _, dist = bvh.find_nearest(p)
            if loc is not None and dist < 0.012:
                p = loc + n * 0.01
            pts.append(p.copy()); nrm.append(n0)
            wid.append(w * (1 - t) ** 0.7)
            p = p + d * (L / (steps - 1))
            d = (d + Vector((0, 0, -0.35))).normalized()
        wid[-1] = 0
        tube(bm, pts, wid, nrm, thick=th, ring=5, mat_index=0)
    A.fill(bm, 'Head')
    return H.finish(ctx, 'beard_' + style, bm, M.names)


# ---------------------------------------------------------------------------
#  Kleidungsstücke
# ---------------------------------------------------------------------------
def heights(ctx):
    zh = ctx.zh
    return dict(waist=zh['waist'], arm=ctx.bone('LeftArm').head_local.z, s2=ctx.bone('Spine2').head_local.z,
                knee=ctx.bone('LeftLeg').head_local.z, foot=ctx.bone('LeftFoot').head_local.z,
                neck=ctx.bone('Neck').head_local.z)


def skirt_panel(ctx, bm, z_top, z_bot, flare, a0, a1, mi, extra=0.02, segs=8, rings=5, top_offset=0.012):
    """Stoffbahn vorne über einem Rock (gleiche Form wie H.skirt, etwas weiter außen)."""
    weights = H.WT.setdefault(id(bm), [])
    hips = H.part_bvh(ctx.body, [P + 'Hips', P + 'LeftUpLeg', P + 'RightUpLeg', P + 'Spine'], ctx.W)
    c = Vector((0, ctx.cy, z_top))
    grid = []
    for i in range(rings + 1):
        t = i / rings
        z = z_top + (z_bot - z_top) * t
        row = []
        for j in range(segs + 1):
            a = D(a0 + (a1 - a0) * j / segs)
            d = Vector((math.sin(a), -math.cos(a), 0))
            h = hips.ray_cast(c + d * 0.5, -d, 0.6)
            p = (h[0] if h[0] is not None else c + d * 0.15) + d * top_offset
            r = Vector((p.x, p.y - ctx.cy, 0)).length + flare * t ** 1.3 + extra * (0.4 + t)
            q = Vector((0, ctx.cy, z)) + d * r
            row.append(bm.verts.new(q))
            share_l = min(1, max(0, 0.5 + q.x / 0.16))
            leg = 0.75 * t ** 1.2
            weights.append({P + 'Hips': 1 - leg, P + 'LeftUpLeg': leg * share_l, P + 'RightUpLeg': leg * (1 - share_l)})
        grid.append(row)
    for i in range(rings):
        for j in range(segs):
            f = bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
            f.material_index = mi


def straps(ctx, bm, mi, z_front, half_w):
    """Träger einer Latzschürze: von den oberen Ecken über die Schultern zum Nacken."""
    nk = ctx.bone('Neck').head_local
    for sx in (-1, 1):
        a = A.surf(ctx, sx * half_w * 0.85, z_front, off=0.03)
        b = A.surf(ctx, sx * 0.07, nk.z - 0.01, off=0.02)
        c = A.surf(ctx, sx * 0.06, nk.z - 0.02, back=True, off=0.02)
        if not (a and b and c):
            continue
        top = Vector((sx * 0.08, nk.y, nk.z + 0.015))
        pts = [a[0], b[0], top, c[0]]
        tube(bm, pts, [0.016] * 4, [Vector((0, -1, 0)), Vector((0, -1, 0.5)), Vector((0, 0, 1)), Vector((0, 1, 0))],
             thick=0.35, ring=4, mat_index=mi)
    A.near(ctx, bm)


def clip(ctx, bm, seams, cuts):
    """Gerade Stoffkanten statt Zacken: erst Nähte (Ebenen x = …) einschneiden, dann je Schnitt
    (Punkt, Normale, Auswahl(Flächenmitte)) alles auf der Normalen-Seite wegschneiden.
    Danach bekommt jeder Punkt die Gewichte des nächsten Schalenpunkts von vorher (Schnittpunkte
    liegen auf alten Kanten). Gewichte vom nächsten *Körper*punkt wären an der Schulter falsch:
    dort liegt oft der Oberarm am nächsten, und der Stoff würde mit dem Arm wandern."""
    from mathutils.kdtree import KDTree
    bm.verts.ensure_lookup_table()
    old_w = H.WT.get(id(bm), [])
    kd = KDTree(len(bm.verts))
    for i, v in enumerate(bm.verts):
        kd.insert(v.co, i)
    kd.balance()
    old = [dict(old_w[i]) if i < len(old_w) else None for i in range(len(bm.verts))]
    for x in seams:
        g = list(bm.verts) + list(bm.edges) + list(bm.faces)
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=Vector((x, 0, 0)), plane_no=Vector((1, 0, 0)))
    for co, no, sel in cuts:
        fs = [f for f in bm.faces if sel(f.calc_center_median())]
        if not fs:
            continue
        g = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=co, plane_no=no.normalized(), clear_outer=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.verts.ensure_lookup_table()
    w = []
    for v in bm.verts:
        _, i, _ = kd.find(v.co)
        w.append(old[i])
    if any(x is None for x in w):                      # Gewichte fehlen: wie bisher vom Körper holen
        H.WT[id(bm)] = []
        H.add_weights_near(ctx, bm, 0)
    else:
        H.WT[id(bm)] = w


def weld(bm, dist=0.006):
    """Doppelte Punkte (Nahtstelle zweier Hüllen) verschmelzen, Gewichte bleiben am Ort."""
    from mathutils.kdtree import KDTree
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    ws = H.WT.get(id(bm), [])
    kd = KDTree(len(bm.verts))
    for v in bm.verts:
        kd.insert(v.co, v.index)
    kd.balance()
    old = [dict(ws[i]) if i < len(ws) else {} for i in range(len(bm.verts))]
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=dist)
    bm.verts.ensure_lookup_table()
    H.WT[id(bm)] = [old[kd.find(v.co)[1]] for v in bm.verts]


def prune(bm, mi, passes=3, where=lambda c: True):
    """Zacken am Stoffrand entfernen: Flächen mit zwei oder mehr offenen Kanten (abstehende Spitzen)
    mehrmals abtragen. Gewichte bleiben am Ort (wie weld)."""
    from mathutils.kdtree import KDTree
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    ws = H.WT.get(id(bm), [])
    kd = KDTree(len(bm.verts))
    for v in bm.verts:
        kd.insert(v.co, v.index)
    kd.balance()
    old = [dict(ws[i]) if i < len(ws) else {} for i in range(len(bm.verts))]
    for _ in range(passes):
        fs = {f for f in bm.faces if f.material_index == mi}
        open_ = lambda e: sum(1 for g in e.link_faces if g in fs) == 1
        ears = [f for f in fs if sum(1 for e in f.edges if open_(e)) >= 2 and where(f.calc_center_median())]
        if not ears:
            break
        bmesh.ops.delete(bm, geom=ears, context='FACES_ONLY')
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context='EDGES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.verts.index_update(); bm.verts.ensure_lookup_table()
    H.WT[id(bm)] = [old[kd.find(v.co)[1]] for v in bm.verts]


def add_weights_new(ctx, bm, before):
    """Gewichte für neu hinzugekommene Punkte (vom nächsten Körperpunkt). before = list(bm.verts) zu einem
    Zeitpunkt, an dem die Gewichtsliste dazu passte. Nach dem Löschen von Punkten legt BMesh neue Punkte in
    frei gewordene Plätze – „alles ab Index n0 ist neu“ (H.add_weights_near) stimmt dann nicht mehr."""
    mp = dict(zip(before, H.WT.get(id(bm), [])))
    if not hasattr(ctx, '_kd'):
        H.add_weights_near(ctx, bmesh.new(), 0)          # legt ctx._kd an
    out = []
    for v in bm.verts:
        w = mp.get(v)
        if w is None:
            _, i, _ = ctx._kd.find(v.co)
            ws = sorted(((k, a) for k, a in ctx.W[i].items() if k.startswith(P)), key=lambda x: -x[1])[:4]
            t = sum(a for _, a in ws) or 1
            w = {k: a / t for k, a in ws}
        out.append(w)
    H.WT[id(bm)] = out


def ribbon(bm, pts, width, normals, thick=0.5, ring=4, mat_index=0):
    """Flaches Band entlang pts (wie build_human.tube); gibt die neuen Punkte in Erzeugungsreihenfolge zurück."""
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = normals[i]
        sd = t.cross(n).normalized()
        n = sd.cross(t).normalized()
        rings.append([bm.verts.new(p + sd * math.cos(a) * width + n * math.sin(a) * width * thick)
                      for a in (2 * math.pi * k / ring for k in range(ring))])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(ring):
            f = bm.faces.new((r0[k], r0[(k + 1) % ring], r1[(k + 1) % ring], r1[k]))
            f.material_index = mat_index; f.smooth = True
    for r, flip in ((rings[0], True), (rings[-1], False)):
        if (rings[0][0].co - rings[-1][0].co).length > 1e-6:      # offene Enden zu
            f = bm.faces.new(list(reversed(r)) if flip else r)
            f.material_index = mat_index
    return [v for r in rings for v in r]


def trim(ctx, bm, faces, mi, width=0.014, lift=0.005, smooth=4):
    """Saumband entlang aller offenen Kanten der Flächen `faces` (Ausschnitt, Armloch, Saum).
    Die Kantenlinie wird geglättet – so werden Treppen aus der Flächenauswahl zur glatten Kante,
    und das Band deckt die Schnittkante ab. Gewichte: vom nächsten Punkt des Kleidungsstücks.
    Musterkoordinaten fürs Spiel: _trim (quer 1…2) und _trimu (längs in Metern)."""
    from mathutils.kdtree import KDTree
    fs = set(faces)
    if not fs:
        return
    ws = H.WT.get(id(bm), [])
    mp = dict(zip(list(bm.verts), ws))
    own = list({v for f in fs for v in f.verts})
    kd = KDTree(len(own))
    for i, v in enumerate(own):
        kd.insert(v.co, i)
    kd.balance()
    adj = {}
    for f in fs:
        for e in f.edges:
            if sum(1 for g in e.link_faces if g in fs) == 1:
                a, b = e.verts
                adj.setdefault(a, set()).add(b)
                adj.setdefault(b, set()).add(a)
    seen, chains = set(), []
    for first in sorted(adj, key=lambda v: (len(adj[v]) == 2, tuple(v.co))):   # Enden zuerst, dann Schleifen
        if first in seen:
            continue
        chain, cur = [first], first
        seen.add(first)
        while True:
            nxt = [v for v in adj[cur] if v not in seen]
            if not nxt:
                break
            if len(chain) > 1 and len(nxt) > 1:          # an Kreuzungen geradeaus weiter
                d = (cur.co - chain[-2].co).normalized()
                nxt.sort(key=lambda v: -(v.co - cur.co).normalized().dot(d))
            else:
                nxt.sort(key=lambda v: tuple(v.co))
            cur = nxt[0]
            seen.add(cur)
            chain.append(cur)
        closed = len(chain) > 3 and first in adj[chain[-1]]
        if len(chain) >= 4:
            chains.append((chain, closed))
    for chain, closed in chains:
        pts = [v.co.copy() for v in chain]
        nrm = []
        for v in chain:
            n = Vector()
            for g in v.link_faces:
                if g in fs:
                    n += g.normal
            nrm.append(n.normalized() if n.length > 1e-6 else Vector((0, -1, 0)))
        for _ in range(smooth):
            m = len(pts)
            pts = [pts[i] if not closed and i in (0, m - 1) else
                   (pts[(i - 1) % m] + pts[i] * 2 + pts[(i + 1) % m]) / 4 for i in range(m)]
        pts = [p + n * lift for p, n in zip(pts, nrm)]
        if closed:
            pts.append(pts[0]); nrm.append(nrm[0])
        arc = [0.0]
        for a, b in zip(pts, pts[1:]):
            arc.append(arc[-1] + (b - a).length)
        for j, v in enumerate(ribbon(bm, pts, width, nrm, mat_index=mi)):
            src = mp.get(own[kd.find(v.co)[1]], {})
            mp[v] = {**src, '_trim': 1.5 + 0.5 * math.cos(2 * math.pi * (j % 4) / 4), '_trimu': arc[j // 4]}
    H.WT[id(bm)] = [mp.get(v, {P + 'Spine': 1.0}) for v in bm.verts]


def piece_vest(ctx, M, bm):
    h = heights(ctx)
    cl = M('cloth2')
    H.shell(ctx, ['torso'], 0.027, cl, keep=lambda c, n: c.z < h['arm'] + 0.09, bm=bm)
    H.shell(ctx, ['hips'], 0.032, cl, bm=bm, keep=lambda c, n: c.z > h['waist'] - 0.16)
    weld(bm)
    z0, k = h['s2'] - 0.1, 0.6                              # V-Ausschnitt: unten zu, oben offen
    front = lambda c, sx: c.y < ctx.cy and (c.x >= 0) == (sx > 0)
    clip(ctx, bm, [0.0], [
        (Vector((0, 0, h['waist'] - 0.1)), Vector((0, 0, -1)), lambda c: True),
        (Vector((0, 0, h['arm'] + 0.05)), Vector((0, 0, 1)), lambda c: True),       # Schulterkante gerade
        (Vector((0.012, 0, z0)), Vector((-1, 0, k)), lambda c: front(c, 1)),
        (Vector((-0.012, 0, z0)), Vector((1, 0, k)), lambda c: front(c, -1)),
    ])
    prune(bm, cl, where=lambda c: c.z > h['waist'] + 0.06)          # nur Armlöcher/Schultern (Saum ist schon gerade)
    trim(ctx, bm, [f for f in bm.faces if f.material_index == cl], M('felt_band'))
    # Weste folgt den Oberschenkeln nur halb (ganz: ein Bein zieht den Saum schief, gar nicht: Hüfte sticht durch)
    ws = []
    for w in H.WT.get(id(bm), []):
        w = {k: (a * 0.5 if 'UpLeg' in k else a) for k, a in w.items()}
        t = sum(a for k, a in w.items() if not k.startswith('_')) or 0
        ws.append({k: (a / t if not k.startswith('_') else a) for k, a in w.items()} if t else {P + 'Hips': 1.0})
    H.WT[id(bm)] = ws
    xs = [A.surf(ctx, 0.035, z, off=0.036) for z in (h['s2'] - 0.17, h['waist'] - 0.05)]
    for s_ in xs:
        if s_:
            before = list(bm.verts)
            box(bm, s_[0], (0.016, 0.008, 0.016), mat_index=M('wood_dark'), bevel=0.003)
            add_weights_new(ctx, bm, before)


def piece_apron_leather(ctx, M, bm):
    h = heights(ctx)
    A.near(ctx, bm)
    le = M('leather')
    top = h['s2'] + 0.04
    A.tabard(ctx, bm, le, h['knee'] - 0.06, half_w=0.15, off=0.03, back=False, top=top, rows=7, cols=4)
    straps(ctx, bm, M('leather_dark'), top - 0.01, 0.15)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, h['waist'])), Vector((0, 0, 1)),
                0.025, 0.03, 0.01, 22, M('leather_dark'))
    xs = A.surf(ctx, 0.0, h['waist'] - 0.12, off=0.045)
    if xs:                                                 # Tasche
        box(bm, xs[0], (0.13, 0.012, 0.09), mat_index=M('leather_dark'), bevel=0.006)
    A.near(ctx, bm)


def piece_apron_white(ctx, M, bm):
    h = heights(ctx)
    li = M('linen')
    skirt_panel(ctx, bm, h['waist'] - 0.02, h['knee'] - 0.02, 0.12, -60, 60, li, extra=0.03)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, h['waist'] - 0.01)), Vector((0, 0, 1)),
                0.03, 0.03, 0.01, 22, li)
    A.near(ctx, bm)


def piece_apron_bib(ctx, M, bm):
    h = heights(ctx)
    A.near(ctx, bm)
    li = M('linen')
    top = h['s2'] + 0.05
    A.tabard(ctx, bm, li, h['knee'] - 0.1, half_w=0.16, off=0.03, back=False, top=top, rows=7, cols=4)
    straps(ctx, bm, li, top - 0.01, 0.16)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, h['waist'])), Vector((0, 0, 1)),
                0.025, 0.03, 0.01, 22, li)
    A.near(ctx, bm)


def piece_dress_long(ctx, M, bm):
    h = heights(ctx)
    H.skirt(ctx, bm, h['waist'] - 0.02, h['foot'] + 0.03, 0.2, mat_index=M('cloth'), hem_index=M('linen'),
            rings=7, segs=24)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, h['waist'] - 0.0)), Vector((0, 0, 1)),
                0.04, 0.016, 0.01, 22, M('cloth'))
    A.near(ctx, bm)


def piece_dress_knee(ctx, M, bm):
    h = heights(ctx)
    H.skirt(ctx, bm, h['waist'] - 0.02, h['knee'] - 0.06, 0.12, mat_index=M('cloth'), hem_index=M('linen'),
            rings=4, segs=22)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, h['waist'] - 0.0)), Vector((0, 0, 1)),
                0.04, 0.016, 0.01, 22, M('cloth'))
    A.near(ctx, bm)


def piece_shawl(ctx, M, bm):
    """Schultertuch: rundum über Schultern und Oberarmansatz gelegt, hinten mit Spitze, vorne ein Knoten.
    Ringe von außen auf den Körper geschossen (der äußerste Treffer zählt) – so liegt das Tuch
    glatt auch über den Armen, statt den unruhigen Körperflächen an Hals und Schulter zu folgen."""
    h = heights(ctx)
    bvh = H.part_bvh(ctx.body, [P + n for n in ('Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder',
                                                'LeftArm', 'RightArm')], ctx.W)
    top, base = h['neck'] - 0.015, h['arm'] - 0.1
    segs, rings, n0 = 40, 7, len(bm.verts)
    grid = []
    for k in range(rings + 1):
        t = k / rings
        row, last = [], 0.1
        for j in range(segs):
            th = 2 * math.pi * j / segs                       # 0 = vorne, π = hinten
            d = Vector((math.sin(th), -math.cos(th), 0))
            back = max(0.0, 1 - abs(th - math.pi) / 1.0)       # Spitze hinten
            z = top + (base - 0.22 * back - top) * t
            o = Vector((0, ctx.cy, z))
            hit = bvh.ray_cast(o + d * 0.7, -d, 0.7)
            r = (hit[0] - o).length if hit[0] is not None else last
            last = r
            row.append(bm.verts.new(o + d * (r + 0.026 + 0.022 * t)))
        grid.append(row)
    mi = M('cloth2')
    for k in range(rings):
        for j in range(segs):
            q = (grid[k][j], grid[k][(j + 1) % segs], grid[k + 1][(j + 1) % segs], grid[k + 1][j])
            f = bm.faces.new(q)
            f.material_index = mi
            if f.normal.dot(f.calc_center_median() - Vector((0, ctx.cy, f.calc_center_median().z))) < 0:
                f.normal_flip()
    # Glätten: Ausreißer (z. B. Schlüsselbeinkante) mit den Nachbarn mitteln, ohne die Größe zu ändern
    for _ in range(2):
        for k in range(1, rings + 1):
            row = grid[k]
            cos = [v.co.copy() for v in row]
            for j, v in enumerate(row):
                v.co.xy = (cos[j - 1].xy + cos[j].xy * 2 + cos[(j + 1) % segs].xy) / 4
    H.add_weights_near(ctx, bm, n0)
    trim(ctx, bm, list(bm.faces), M('felt_band'), width=0.014, lift=0.004, smooth=1)   # Saumband mit Regionsmuster
    s_ = grid[rings][0].co                                   # Knoten vorne unten
    n1 = len(bm.verts)
    v = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.032)['verts']
    for x in v:
        x.co = s_ + Vector((x.co.x * 1.2, x.co.y * 0.7 - 0.01, x.co.z))
    for f in {f for x in v for f in x.link_faces}:
        f.material_index = mi
    H.add_weights_near(ctx, bm, n1)


def piece_cloak(ctx, M, bm):
    h = heights(ctx)
    H.cape(ctx, bm, h['foot'] + 0.1, mat_index=M('cloth2'), width=1.12)
    H.collar(ctx, bm, M('cloth2'), width=0.04, thick=0.02, offset=0.016)
    s_ = A.surf(ctx, 0.0, h['neck'] - 0.03, off=0.03)
    if s_:
        n0 = len(bm.verts)
        box(bm, s_[0], (0.04, 0.012, 0.04), mat_index=M('buckle'), bevel=0.008)
        H.add_weights_near(ctx, bm, n0)
    A.near(ctx, bm)


def knot_tails(ctx, bm, mi):
    """Knoten im Nacken mit zwei kurzen Zipfeln (Kopftuch)."""
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    c = ctr + Vector((0, ext['back'] + 0.03, -0.07))
    v = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.028)['verts']
    for x in v:
        x.co = c + x.co
    for f in {f for x in v for f in x.link_faces}:
        f.material_index = mi
    for sx in (-1, 1):
        pts = [c + Vector((sx * 0.01 * i, 0.012 * i, -0.035 * i)) for i in range(4)]
        tube(bm, pts, [0.03, 0.028, 0.02, 0.0], [Vector((0, 1, 0))] * 4, thick=0.3, ring=4, mat_index=mi)


def piece_headscarf(ctx, M, bm):
    cl = M('cloth2')
    A.head_shell(ctx, bm, cl, offset=0.024, lats=[-40, -25, -10, 5, 20, 35, 50, 65, 80, 90], lons=26,
                 window=(0.74, -0.08, 0.56, 0.7))
    A.fill(bm, 'Head')
    knot_tails(ctx, bm, cl)
    A.fill(bm, 'Head')


def piece_bonnet(ctx, M, bm):
    li = M('linen')
    A.head_shell(ctx, bm, li, offset=0.03, lats=[-10, 5, 20, 35, 50, 65, 80, 90], lons=26,
                 window=(0.8, -0.1, 0.62, 0.7))
    A.fill(bm, 'Head')
    # Rüschenrand vorne
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    for k in range(-6, 7):
        a = D(k * 13)
        d = Vector((math.sin(a) * 0.95, -math.cos(a) * 0.55, 0.45 + 0.35 * math.cos(a)))
        d.normalize()
        hit = bvh.ray_cast(ctr, d, 0.4)
        r = (hit[0] - ctr).length if hit[0] is not None else 0.12
        p = ctr + d * (r + 0.04)
        v = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.026)['verts']
        for x in v:
            x.co = p + x.co
        for f in {f for x in v for f in x.link_faces}:
            f.material_index = li
    A.fill(bm, 'Head')


def piece_hood(ctx, M, bm):
    h = heights(ctx)
    cl = M('cloth2')
    A.head_shell(ctx, bm, cl, offset=0.035, window=A.HOOD_WINDOW)
    A.tip(bm, ctx, cl)
    A.fill(bm, 'Head')
    H.shell(ctx, ['torso', 'upperarm'], 0.03, cl, bm=bm, keep=lambda c, n: c.z > h['arm'] - 0.1)


def piece_cap(ctx, M, bm):
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    cl = M('cloth2')
    A.head_shell(ctx, bm, cl, lats=[34, 45, 58, 72, 90], lons=24,
                 radius=lambda d, r: r + 0.018 + 0.03 * max(0.0, d.z - 0.55) + 0.012 * max(0.0, -d.y))
    A.fill(bm, 'Head')
    # Schirm vorne
    pts = []
    for k in range(-4, 5):
        a = D(k * 16)
        d = Vector((math.sin(a), -math.cos(a), math.sin(D(34)) / math.cos(D(34))))
        hit = bvh.ray_cast(ctr, d.normalized(), 0.4)
        r = (hit[0] - ctr).length if hit[0] is not None else 0.12
        pts.append(ctr + d.normalized() * (r + 0.02))
    outer = [p + Vector((p.x - ctr.x, p.y - ctr.y, 0)).normalized() * 0.045 + Vector((0, 0, -0.008)) for p in pts]
    vi = [bm.verts.new(p) for p in pts]
    vo = [bm.verts.new(p) for p in outer]
    for i in range(len(pts) - 1):
        f = bm.faces.new((vi[i], vi[i + 1], vo[i + 1], vo[i]))
        f.material_index = cl
    A.fill(bm, 'Head')


def piece_baker_hat(ctx, M, bm):
    """Hohe, gebauschte Bäckermütze mit Falten."""
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    li = M('linen')
    z0 = eye_z + 0.045
    c0 = Vector((0, ctr.y + 0.012, z0))
    lons = 24
    base = []
    for j in range(lons):
        a = 2 * math.pi * j / lons
        d = Vector((math.sin(a), -math.cos(a), 0.18)).normalized()
        h = bvh.ray_cast(c0, d, 0.4)
        r = (h[0] - c0).length if h[0] is not None else 0.11
        base.append((Vector((math.sin(a), -math.cos(a), 0)), r * math.cos(math.atan(0.18))))
    # (Höhe über dem Band, Zugabe, Falten)
    prof = [(-0.01, 0.018, 0), (0.05, 0.022, 0), (0.075, 0.03, 0.006), (0.13, 0.065, 0.012),
            (0.19, 0.075, 0.012), (0.235, 0.05, 0.008), (0.255, 0.01, 0.0)]
    rings = []
    for dz, extra, pl in prof:
        ring = []
        for j, (d, r) in enumerate(base):
            rr = r + extra + pl * math.cos(j * 2 * math.pi / 3)
            ring.append(bm.verts.new(c0 + d * rr + Vector((0, 0.02 * dz / 0.25, dz))))
        rings.append(ring)
    top = bm.verts.new(c0 + Vector((0, 0.02, prof[-1][0] + 0.01)))
    for a_, b_ in zip(rings, rings[1:]):
        for j in range(lons):
            k = (j + 1) % lons
            bm.faces.new((a_[j], a_[k], b_[k], b_[j])).material_index = li
    for j in range(lons):
        bm.faces.new((rings[-1][j], rings[-1][(j + 1) % lons], top)).material_index = li
    A.fill(bm, 'Head')


def piece_wreath(ctx, M, bm):
    A.leaf_ring(ctx, bm, M('leaf'), count=14, size=0.045, extra=0.03, alt=M('leaf_dark'),
                flowers=(M('flower'), M('trim')))


def piece_belt(ctx, M, bm):
    h = heights(ctx)
    H.belt(ctx, bm, h['waist'], M('leather_dark'), M('buckle'), offset=0.028)


def piece_poncho(ctx, M, bm):
    """Wüsten-Poncho: weites Tuch über Schultern und Oberarme bis zur Hüfte, vorne und hinten
    eine flache Spitze, zwei Streifen. Gebaut wie das Schultertuch (Strahlen von außen)."""
    h = heights(ctx)
    bvh = H.part_bvh(ctx.body, [P + n for n in ('Spine', 'Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder',
                                                'LeftArm', 'RightArm')], ctx.W)
    top, base = h['neck'] - 0.01, h['waist'] + 0.02
    segs, rings, n0 = 40, 9, len(bm.verts)
    main, s1, s2 = M('cloth2'), M('stripe_ochre'), M('stripe_red')
    grid = []
    for k in range(rings + 1):
        t = k / rings
        row, last = [], 0.1
        for j in range(segs):
            th = 2 * math.pi * j / segs
            d = Vector((math.sin(th), -math.cos(th), 0))
            point = abs(math.cos(th)) ** 3                     # vorne (0) und hinten (π) etwas tiefer
            z = top + (base - 0.1 * point - top) * t
            o = Vector((0, ctx.cy, z))
            hit = bvh.ray_cast(o + d * 0.7, -d, 0.7)
            r = (hit[0] - o).length if hit[0] is not None else last
            last = r
            shoulder = math.sin(th) ** 2 * max(0.0, 1 - abs(t - 0.3) / 0.35)   # Schulterkugel wölbt sich im Stehen
            row.append(bm.verts.new(o + d * (r + 0.045 + 0.05 * t * t + 0.065 * shoulder)))
        grid.append(row)
    for k in range(rings):
        t = (k + 0.5) / rings
        mi = s1 if 0.55 < t < 0.68 else s2 if 0.77 < t < 0.86 else main
        for j in range(segs):
            q = (grid[k][j], grid[k][(j + 1) % segs], grid[k + 1][(j + 1) % segs], grid[k + 1][j])
            f = bm.faces.new(q)
            f.material_index = mi
            if f.normal.dot(f.calc_center_median() - Vector((0, ctx.cy, f.calc_center_median().z))) < 0:
                f.normal_flip()
    for _ in range(3):                                       # glätten (Schlüsselbein, Achseln)
        for k in range(1, rings + 1):
            row = grid[k]
            cos = [v.co.copy() for v in row]
            for j, v in enumerate(row):
                v.co.xy = (cos[j - 1].xy + cos[j].xy * 2 + cos[(j + 1) % segs].xy) / 4
    H.add_weights_near(ctx, bm, n0)
    trim(ctx, bm, list(bm.faces), M('felt_band'), width=0.016, lift=0.004, smooth=1)   # Saumband mit Regionsmuster


def piece_hat_wide(ctx, M, bm):
    """Breiter Filzhut (Kundschafter, Wüste): runder Kopf mit Delle, breite Krempe mit etwas Schwung."""
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    fe, band = M('felt'), M('felt_band')
    z0 = eye_z + 0.05
    c0 = Vector((0, ctr.y + 0.01, z0))
    lons = 28
    base = []
    for j in range(lons):
        a = 2 * math.pi * j / lons
        d = Vector((math.sin(a), -math.cos(a), 0.15)).normalized()
        hh = bvh.ray_cast(c0, d, 0.4)
        r = (hh[0] - c0).length if hh[0] is not None else 0.11
        base.append((Vector((math.sin(a), -math.cos(a), 0)), r * 0.99 + 0.02))
    # Kopfteil: (Höhe, Zugabe, Material)
    prof = [(-0.012, 0.0, band), (0.03, 0.0, band), (0.035, 0.0, fe), (0.1, -0.004, fe), (0.135, -0.025, fe)]
    rings = []
    for dz, extra, _ in prof:
        rings.append([bm.verts.new(c0 + d * (r + extra) + Vector((0, 0, dz))) for d, r in base])
    for (ra, rb, (_, _, mi)) in zip(rings, rings[1:], prof[1:]):
        for j in range(lons):
            k = (j + 1) % lons
            bm.faces.new((ra[j], ra[k], rb[k], rb[j])).material_index = mi
    dent = bm.verts.new(c0 + Vector((0, 0, prof[-1][0] - 0.02)))   # Delle oben
    for j in range(lons):
        bm.faces.new((rings[-1][j], rings[-1][(j + 1) % lons], dent)).material_index = fe
    # Krempe: oben und unten, mit Rand; seitlich leicht hochgebogen, vorne/hinten etwas tiefer
    W, TH = 0.15, 0.012
    def brim(j, frac, up):
        d, r = base[j]
        side = abs(d.x)
        droop = (-0.025 * (1 - side) + 0.03 * side) * frac * frac
        return c0 + d * (r + W * frac) + Vector((0, 0, -0.012 + droop + (TH if up else 0)))
    steps = 4
    top_g = [[bm.verts.new(brim(j, i / steps, True)) for j in range(lons)] for i in range(steps + 1)]
    bot_g = [[bm.verts.new(brim(j, i / steps, False)) for j in range(lons)] for i in range(steps + 1)]
    for i in range(steps):
        for j in range(lons):
            k = (j + 1) % lons
            bm.faces.new((top_g[i][j], top_g[i][k], top_g[i + 1][k], top_g[i + 1][j])).material_index = fe
            bm.faces.new((bot_g[i][j], bot_g[i + 1][j], bot_g[i + 1][k], bot_g[i][k])).material_index = fe
    for j in range(lons):
        k = (j + 1) % lons
        bm.faces.new((top_g[-1][j], top_g[-1][k], bot_g[-1][k], bot_g[-1][j])).material_index = fe
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    A.fill(bm, 'Head')


def piece_glasses(ctx, M, bm):
    """Runde Brille aus dünnem Messingdraht: zwei Ringe vor den Augen, Steg, Bügel bis zu den Ohren."""
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    mi = M('brass')
    u = abs(ctx.eyes[0][0].x - ctx.eyes[1][0].x)
    R, w = 0.45 * u, 0.0034
    inner = []
    for c, r in ctx.eyes:
        side = 1 if c.x > 0 else -1
        cc = Vector((c.x + side * 0.03 * u, c.y - r - 0.016, c.z - 0.06 * u))
        ring = [cc + Vector((math.cos(a) * R, 0.0, math.sin(a) * R * 0.86)) for a in [i * 2 * math.pi / 14 for i in range(15)]]
        tube(bm, ring, [w] * len(ring), [Vector((0, -1, 0))] * len(ring), thick=1.0, ring=5, mat_index=mi)
        inner.append(cc + Vector((-side * R, 0, 0.1 * R)))
        # Bügel: vom äußeren Rand waagrecht nach hinten bis über das Ohr, dann leicht hinunter
        a = cc + Vector((side * R, 0, 0.1 * R))
        ear = Vector((side * (ext['x'] + 0.006), ctr.y + 0.01, a.z - 0.004))
        pts = [a, a + Vector((side * 0.012, 0.015, 0)), ear, ear + Vector((0, 0.025, -0.02))]
        tube(bm, pts, [w] * 4, [Vector((0, 0, 1))] * 4, thick=1.0, ring=4, mat_index=mi)
    mid = (inner[0] + inner[1]) / 2 + Vector((0, -0.004, 0.006))
    tube(bm, [inner[0], mid, inner[1]], [w] * 3, [Vector((0, 0, 1))] * 3, thick=1.0, ring=4, mat_index=mi)
    A.fill(bm, 'Head')


def piece_fur_cap(ctx, M, bm):
    """Pelzmütze (Frostzinnen): runde, dicke Kappe aus Filz, unten ein breiter, wulstiger Pelzrand."""
    eye_z, eye_y, ctr, bvh, ext = A.head_info(ctx)
    felt, fur = M('cloth2'), M('fur')
    A.head_shell(ctx, bm, felt, lats=[40, 52, 64, 76, 90], lons=24,
                 radius=lambda d, r: r + 0.036 + 0.03 * max(0.0, d.z - 0.6))
    A.fill(bm, 'Head')
    A.head_shell(ctx, bm, fur, lats=[24, 31, 38, 45], lons=24,
                 radius=lambda d, r: r + 0.042 + 0.024 * math.sin(max(0.0, min(1.0, (d.z - 0.38) / 0.33)) * math.pi))
    A.fill(bm, 'Head')


def piece_fur_collar(ctx, M, bm):
    """Pelzkragen (Frostzinnen): dicker, flauschiger Wulst um Hals und Schultern."""
    h = heights(ctx)
    bvh = H.part_bvh(ctx.body, [P + n for n in ('Spine2', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm')], ctx.W)
    top, base = h['neck'] + 0.01, h['arm'] - 0.01
    segs, rings, n0 = 32, 5, len(bm.verts)
    grid = []
    for k in range(rings + 1):
        t = k / rings
        row, last = [], 0.1
        for j in range(segs):
            th = 2 * math.pi * j / segs
            d = Vector((math.sin(th), -math.cos(th), 0))
            z = top + (base - top) * t
            o = Vector((0, ctx.cy, z))
            hit = bvh.ray_cast(o + d * 0.7, -d, 0.7)
            r = (hit[0] - o).length if hit[0] is not None else last
            last = r
            puff = 0.048 + 0.035 * math.sin(t * math.pi) + 0.006 * math.sin(j * 2.3 + k * 1.7)
            row.append(bm.verts.new(o + d * (r + puff)))
        grid.append(row)
    mi = M('fur')
    for k in range(rings):
        for j in range(segs):
            f = bm.faces.new((grid[k][j], grid[k][(j + 1) % segs], grid[k + 1][(j + 1) % segs], grid[k + 1][j]))
            f.material_index = mi
            if f.normal.dot(f.calc_center_median() - Vector((0, ctx.cy, f.calc_center_median().z))) < 0:
                f.normal_flip()
    for _ in range(2):
        for k in range(1, rings + 1):
            row = grid[k]
            cos = [v.co.copy() for v in row]
            for j, v in enumerate(row):
                v.co.xy = (cos[j - 1].xy + cos[j].xy * 2 + cos[(j + 1) % segs].xy) / 4
    H.add_weights_near(ctx, bm, n0)


PIECES = {k[6:]: v for k, v in globals().items() if k.startswith('piece_')}


def make_piece(ctx, name):
    bm = A.new_bm(); M = A.Mats()
    PIECES[name](ctx, M, bm)
    return H.finish(ctx, 'outfit_' + name, bm, M.names)


# ---------------------------------------------------------------------------
#  Körperform bauen
# ---------------------------------------------------------------------------
def body_options(spec):
    o = {**B.BODY_DEFAULT}
    for k in ('gender', 'age', 'muscle', 'weight', 'height', 'proportions', 'cupsize', 'head'):
        if k in spec:
            o[k] = spec[k]
    if spec.get('female'):
        o['face'] = {**H.GENDERS['w']['body']['face']}
    return o


def widen(body, r):
    """Rumpf und Hüfte rundlicher: waagrecht von der Körperachse wegschieben (Bauch etwas mehr)."""
    W = B.weights_of(body)
    names = {P + n: k for n, k in (('Spine', 1.0), ('Spine1', 1.0), ('Spine2', 0.6), ('Hips', 0.9))}
    vs = body.data.vertices
    zs = [v.co.z for v, w in zip(vs, W) if w.get(P + 'Spine', 0) > 0.5]
    ys = [v.co.y for v, w in zip(vs, W) if w.get(P + 'Spine', 0) > 0.5]
    cy = (min(ys) + max(ys)) / 2 if ys else 0.0
    for v, w in zip(vs, W):
        a = min(1.0, sum(w.get(n, 0) * k for n, k in names.items()))
        if not a:
            continue
        f = 1 + r * a
        belly = 1 + 0.6 * r * a if v.co.y < cy else 1
        v.co.x *= f
        v.co.y = cy + (v.co.y - cy) * f * belly


def build_body(name):
    spec = SPEC['bodies'][name]
    npcs = {k: v for k, v in SPEC['npcs'].items() if v['body'] == name}
    o = body_options(spec)
    # Volle Fassung: deutlich feiner (Gesicht, Hände); schlanke Fassung (HERO_LOD=1) wie bisher für Handys
    tris = spec.get('tris', 3700) if H.LOD else int(spec.get('tris', 3700) * NPC_HQ)
    body, rig, eyes, bvh, head_bm, parts = H.make_figure(o, tris, 0.15 if spec.get('female') else 0)
    if spec.get('round'):
        widen(body, spec['round'])
    ctx = H.Ctx(body, rig, eyes)
    keep = set(KEEP_ANIMS)
    for n in npcs.values():
        keep |= set((n.get('anims') or {}).values())
        if n.get('tool'):
            keep.add(TOOLS[n['tool']][1])          # Bezugshaltung zum Anbringen des Werkzeugs
    # Idle-Varianten (umschauen, strecken, Gewicht verlagern) zu jeder Idle-Haltung, z. B. IdleLook_Cane
    keep |= {k.replace('Idle', v, 1) for k in list(keep) if k.startswith('Idle')
             for v in ('IdleLook', 'IdleStretch', 'IdleShift')}
    animate(rig, spec.get('old'), keep)
    hairs = sorted({n['hair'] for n in npcs.values() if n.get('hair')})
    beards = sorted({n['beard'] for n in npcs.values() if n.get('beard')})
    pieces = sorted({p for n in npcs.values() for p in n.get('pieces', [])})
    tools = sorted({n['tool'] for n in npcs.values() if n.get('tool')})
    for s_ in hairs:                     # Haar und Bart folgen Gesichtsform und Mimik (gleiche Formziele wie der Kopf)
        h = H.hair_variant(ctx, bvh, head_bm, s_)
        B.pad_keys(h, B.follow_keys(h, body, H.FACE_SHAPES))
        parts.append(h)
    for s_ in beards:
        bd = make_beard(ctx, s_)
        B.pad_keys(bd, B.follow_keys(bd, body, B.MORPH_KEYS[1:-4], reach=0.04))
        parts.append(bd)
    for p in pieces:
        parts.append(make_piece(ctx, p))
    for t in tools:
        parts.append(make_tool(ctx, t))
    zones = H.split_body(ctx)
    parts += list(zones.values())
    rig.name = 'Bewohner_' + name
    tri = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts if p.type == 'MESH'}
    print('Dreiecke:', tri)
    return rig, parts, npcs


def npc_parts(npc):
    hidden = set()
    for p in npc.get('pieces', []):
        hidden |= set(SPEC['pieces'][p]['hides'])
    keep = [f'body_{z}' for z in H.ZONES if z not in hidden] + ['eyes', 'brows', 'lashes']
    keep += [f'outfit_{p}' for p in npc.get('pieces', [])]
    if npc.get('hair'):
        keep.append('hair_' + npc['hair'])
    if npc.get('beard'):
        keep.append('beard_' + npc['beard'])
    if npc.get('tool'):
        keep.append('tool_' + npc['tool'])
    return keep


def preview(rig, parts, npcs, folder):
    B.toon_preview()
    ol = bpy.data.materials['outline']
    for ob in parts:
        if ob.type == 'MESH' and ob.name.split('_')[0] in ('beard', 'tool') and 'outline' not in ob.modifiers:
            ob.data.materials.append(ol)
            sol = ob.modifiers.new('outline', 'SOLIDIFY')
            sol.thickness = -0.005; sol.use_flip_normals = True; sol.use_rim = False
            sol.material_offset = len(ob.data.materials) - 1
    names = {t.name for t in rig.animation_data.nla_tracks}
    only = [x for x in os.environ.get('ONLY', '').split(',') if x]
    for nid, npc in npcs.items():
        if only and nid not in only:
            continue
        for k, v in npc['colors'].items():
            H.tint(k, int(v[1:], 16))
        H.show(parts, npc_parts(npc))
        idle = (npc.get('anims') or {}).get('idle', 'Idle')
        shots = [(f'{nid}', idle if idle in names else 'Idle', 0, 30, 2.3)]
        work = (npc.get('anims') or {}).get('work')
        if work:
            shots.append((f'{nid}_work', work, 8, 30, 2.3))
        B.render_views(rig, folder, shots)


if __name__ == '__main__':
    args = sys.argv[1:]
    names = list(SPEC['bodies'])
    if args and not args[0].startswith('--'):
        names = args[0].split(',')
    for name in names:
        rig, parts, npcs = build_body(name)
        out = os.path.join(B.OUT, f'npc_{name}{"_lod" if H.LOD else ""}.glb')
        B.export(rig, out)
        print('exportiert:', out)
        if '--blend' in args:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(args[args.index('--blend') + 1], name + '.blend'))
        if '--render' in args:
            folder = args[args.index('--render') + 1]
            os.makedirs(folder, exist_ok=True)
            preview(rig, parts, npcs, folder)
