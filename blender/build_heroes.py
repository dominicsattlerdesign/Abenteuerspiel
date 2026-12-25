"""
Spielfiguren (Heldinnen und Helden) aus dem Grundkörper von build_human.py.

Pro Körperform eine Datei:  held_m.glb (Mann)  und  held_w.glb (Frau).
Jede Datei enthält ALLE Teile; das Spiel blendet ein, was gebraucht wird
(Liste in src/data/heroes.js):

  body_<zone>        Körper in Zonen: head, torso, upperarm, forearm, hand, hips,
                     thigh, shin, foot – Kleidung blendet verdeckte Zonen aus
  eyes, brows        Augen (Blinzeln: Formziel „blink“ am Kopf), Brauen
  hair_<frisur>      kurz, wuschel, lang, zopf, dutt
  base_<teil>        Grundkleidung: belt, collar, cuffs, boots
  armor_…            Rüstungen in 4 Stufen (build_armor.py); Stufe 0 von Körper und Kopf ist die
                     Startkleidung der Klasse (Gambeson, Robe, Lederwams + Kapuze, Kleid + Blätterkranz)
  socket_<name>      Andockpunkte für Waffen, Schild, Köcher, Scheide (Modelle: build_weapons.py)

Materialien „skin“, „hair“, „cloth…“ färbt das Spiel um, „orb“ bekommt die Klassenfarbe.

Aufruf:
    MPFB_SRC=…/mpfb2/src  bl/bin/python blender/build_heroes.py m|w [--render ordner]
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, Quaternion

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_human as B  # noqa: E402
from build_human import P, D, mat, tube, band, box, skin_to, skin_from_body, part_bvh, weights_of  # noqa: E402

B.COLORS.update({
    'leather': 0x7a5232, 'leather_dark': 0x4e3322, 'fur': 0xe2d4bc, 'trim': 0xe0b448, 'wood': 0xa87444,
    'wood_dark': 0x6e4626, 'metal': 0xc9d0da, 'leaf': 0x5cae4c, 'leaf_dark': 0x3d8a3e, 'rope': 0xc8a86c,
    'string': 0xf0ead8, 'orb': 0x9b7bff, 'feather': 0xe8e2d4, 'cloth_light': 0xe8dcc0,
})

GENDERS = {
    'm': dict(body={}, hairs=['kurz', 'wuschel', 'lang', 'zopf', 'dutt']),
    'w': dict(body=dict(gender=0.0, muscle=0.5, weight=0.5, cupsize=0.35,
                        face={**B.BODY_DEFAULT['face'], 'torso-vshape-incr': 0.0,
                              'measure-shoulder-dist-incr': 0.0, 'neck-scale-horiz-incr': 0.0,
                              'mouth-upperlip-volume-decr': 0.5, 'mouth-lowerlip-volume-decr': 0.5}),
              hairs=['lang', 'zopf', 'dutt', 'kurz', 'wuschel']),
}

WT = {}   # Gewichte je Vertex für jedes bmesh im Bau (id(bm) → Liste)
ZONES = ['head', 'torso', 'upperarm', 'forearm', 'hand', 'hips', 'thigh', 'shin', 'foot']


def zone_of(bone):
    b = bone[len(P):] if bone.startswith(P) else bone
    if b in ('Head', 'Neck'):
        return 'head'
    if 'Hand' in b:
        return 'hand'
    if b.endswith('ForeArm'):
        return 'forearm'
    if b.endswith('Arm'):
        return 'upperarm'
    if b.endswith('UpLeg'):
        return 'thigh'
    if b.endswith('Leg'):
        return 'shin'
    if 'Foot' in b or 'Toe' in b:
        return 'foot'
    if b == 'Hips':
        return 'hips'
    return 'torso'


def face_zones(body, W):
    """Zone je Fläche (dominanter Knochen)."""
    out = []
    for p in body.data.polygons:
        tot = {}
        for i in p.vertices:
            for k, v in W[i].items():
                if k.startswith(P):
                    tot[k] = tot.get(k, 0) + v
        out.append(zone_of(max(tot, key=tot.get)) if tot else 'torso')
    return out


def new_obj(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for m in mats:
        me.materials.append(mat(m))
    return ob


# ---------------------------------------------------------------------------
#  Kleidungs-Bausteine
# ---------------------------------------------------------------------------
class Ctx:
    """Alles, was die Kleidungs-Bausteine über den Körper wissen müssen."""
    def __init__(self, body, rig, eyes):
        self.body, self.rig, self.eyes = body, rig, eyes
        self.W = weights_of(body)
        self.zones = face_zones(body, self.W)
        self.b = rig.data.bones
        self.zh = B.zone_heights(rig)
        self.bvh_all = part_bvh(body, [g.name for g in body.vertex_groups if g.name.startswith(P)], self.W)
        vs = body.data.vertices
        self.waist_ys = [v.co.y for v in vs if abs(v.co.z - self.zh['waist']) < 0.02 and abs(v.co.x) < 0.2]
        self.cy = (min(self.waist_ys) + max(self.waist_ys)) / 2

    def bone(self, n):
        return self.b[P + n]


def shell(ctx, zones, offset, mat_index=0, keep=None, offset_fn=None, bm=None):
    """Kopie der Körperflächen der Zonen, entlang der Normalen nach außen geschoben.
    keep(face_center, normal) → False schließt eine Fläche aus. Gibt (bm, Gewichte) zurück."""
    body = ctx.body
    me = body.data
    bm = bm or bmesh.new()
    vmap, weights = {}, WT.setdefault(id(bm), [])
    me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
    for p, z in zip(me.polygons, ctx.zones):
        if z not in zones:
            continue
        if keep and not keep(p.center, p.normal):
            continue
        vs = []
        for i in p.vertices:
            if i not in vmap:
                v = me.vertices[i]
                off = offset_fn(v.co, v.normal) if offset_fn else offset
                vmap[i] = bm.verts.new(v.co + v.normal * off)
                weights.append({k: a for k, a in ctx.W[i].items() if k.startswith(P)})
            vs.append(vmap[i])
        try:
            f = bm.faces.new(vs)
            f.material_index = mat_index
        except ValueError:
            pass
    WT[id(bm)] = weights
    return bm


def skirt(ctx, bm, z_top, z_bot, flare, mat_index=0, segs=22, rings=6, hem_index=None, back_only=False,
          top_offset=0.012, top_z_dir=None):
    """Rock/Robe: Ringe von der Hüfte nach unten, wird nach unten weiter. Gewichte: oben Hüfte,
    unten zunehmend die Beine (links/rechts), damit der Rock beim Gehen mitschwingt."""
    weights = WT.setdefault(id(bm), [])
    hips = part_bvh(ctx.body, [P + 'Hips', P + 'LeftUpLeg', P + 'RightUpLeg', P + 'Spine'], ctx.W)
    c = Vector((0, ctx.cy, z_top))
    top = []
    for j in range(segs):
        a = 2 * math.pi * j / segs
        d = Vector((math.sin(a), -math.cos(a), 0))
        hit = hips.ray_cast(c + d * 0.5, -d, 0.6)
        p = (hit[0] if hit[0] is not None else c + d * 0.15) + d * top_offset
        top.append((p, d))
    grid = []
    for i in range(rings + 1):
        t = i / rings
        z = z_top + (z_bot - z_top) * t
        row = []
        for j, (p, d) in enumerate(top):
            r = (Vector((p.x, p.y - ctx.cy, 0)).length + flare * t ** 1.3)
            q = Vector((0, ctx.cy, z)) + d * r
            # leichte Falten
            q += d * (0.012 * t * math.sin(j * 2.0))
            row.append(bm.verts.new(q))
            x = q.x
            share_l = min(1, max(0, 0.5 + x / 0.16))
            leg = 0.75 * t ** 1.2
            weights.append({P + 'Hips': 1 - leg, P + 'LeftUpLeg': leg * share_l, P + 'RightUpLeg': leg * (1 - share_l),
                            '_sway': 0.45 * t ** 1.5})   # Saum schwingt etwas nach
        grid.append(row)
    for i in range(rings):
        for j in range(segs):
            n = (j + 1) % segs
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][n], grid[i][n]))   # Normale nach außen
            f.material_index = hem_index if (hem_index is not None and i == rings - 1) else mat_index
    WT[id(bm)] = weights
    return grid


def cape(ctx, bm, z_bot, mat_index=0, lining=None, width=1.0, segs=10, rings=8):
    """Umhang am Rücken: oben an den Schultern, hängt bis z_bot."""
    weights = WT.setdefault(id(bm), [])
    b = ctx.b
    sl, sr = b[P + 'LeftArm'].head_local, b[P + 'RightArm'].head_local
    neck = b[P + 'Neck'].head_local
    grid = []
    for i in range(rings + 1):
        t = i / rings
        row = []
        for j in range(segs + 1):
            u = j / segs
            # oben: Bogen über die Schultern hinten, unten: breiter
            x = (sl.x + 0.03) * (2 * u - 1) * width * (1 + 0.45 * t)
            ztop = neck.z - 0.02 - 0.06 * abs(2 * u - 1) ** 2
            z = ztop + (z_bot - ztop) * t
            hit = ctx.bvh_all.ray_cast(Vector((x * 0.95, 0.6, z)), Vector((0, -1, 0)), 1.0)
            yb = hit[0].y if hit[0] is not None and t < 0.55 else None
            y = (yb + 0.03) if yb is not None else ctx.cy + 0.16 + 0.05 * t
            if row and False:
                pass
            row.append(bm.verts.new(Vector((x, max(y, ctx.cy + 0.1 + 0.08 * t), z))))
            bone_hi = P + 'Spine2'
            lo = min(1, t * 1.2)
            weights.append({bone_hi: 1 - lo * 0.7, P + 'Spine': lo * 0.4, P + 'Hips': lo * 0.3, '_sway': t ** 1.3})
        grid.append(row)
    for i in range(rings):
        for j in range(segs):
            f = bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))   # außen = hinten
            f.material_index = mat_index
    WT[id(bm)] = weights


def finish(ctx, name, bm, mats):
    w = WT.pop(id(bm))
    if len(w) != len(bm.verts):
        print(f'WARNUNG Gewichte {name}: {len(w)} statt {len(bm.verts)}')
    ob = new_obj(name, bm, mats)
    skin_to(ob, ctx.rig, w)
    return ob


def ring_band(ctx, bm, names, c, axis, width, offset, thick, segs, mat_index):
    """Band mit Gewichten vom Körper (für bm mit _w)."""
    n0 = len(bm.verts)
    B.band(bm, part_bvh(ctx.body, [P + n for n in names], ctx.W), c, axis, width, offset=offset,
           thick=thick, segs=segs, mat_index=mat_index)
    add_weights_near(ctx, bm, n0)


def add_weights_near(ctx, bm, n0):
    from mathutils.kdtree import KDTree
    if not hasattr(ctx, '_kd'):
        kd = KDTree(len(ctx.body.data.vertices))
        for v in ctx.body.data.vertices:
            kd.insert(v.co, v.index)
        kd.balance()
        ctx._kd = kd
    w = WT.setdefault(id(bm), [])
    bm.verts.ensure_lookup_table()
    for v in list(bm.verts)[n0:]:
        _, i, _ = ctx._kd.find(v.co)
        ws = sorted(((k, a) for k, a in ctx.W[i].items() if k.startswith(P)), key=lambda x: -x[1])[:4]
        t = sum(a for _, a in ws) or 1
        w.append({k: a / t for k, a in ws})
    WT[id(bm)] = w


def rigid(bm, n0, bone, w=None):
    """Neue Vertices ab n0 starr an einen Knochen."""
    ww = WT.setdefault(id(bm), [])
    bm.verts.ensure_lookup_table()
    for _ in list(bm.verts)[n0:]:
        ww.append(w or {P + bone: 1.0})
    WT[id(bm)] = ww


def belt(ctx, bm, z, mat_index, buckle_index, offset=0.004, pouch=True):
    ring_band(ctx, bm, ['Hips', 'Spine', 'LeftUpLeg', 'RightUpLeg'], Vector((0, ctx.cy, z)), Vector((0, 0, 1)),
              0.05, offset, 0.013, 22, mat_index)
    n0 = len(bm.verts)
    hit = ctx.bvh_all.ray_cast(Vector((0, -0.5, z)), Vector((0, 1, 0)), 1)
    front = (hit[0].y if hit[0] is not None else min(ctx.waist_ys)) - offset - 0.013
    box(bm, Vector((0, front - 0.006, z)), (0.055, 0.012, 0.05), mat_index=buckle_index, bevel=0.006)
    box(bm, Vector((0, front - 0.011, z)), (0.03, 0.006, 0.026), mat_index=mat_index)
    p0 = len(bm.verts)
    if pouch:
        box(bm, Vector((-0.15, ctx.cy - 0.05, z - 0.06)), (0.075, 0.045, 0.085),
            rot=Matrix.Rotation(D(-30), 3, 'Z'), mat_index=mat_index, bevel=0.012)
    add_weights_near(ctx, bm, n0)
    # Gürteltasche schwingt unten etwas nach (oben am Gürtel fest)
    bm.verts.ensure_lookup_table()
    w = WT[id(bm)]
    for i in range(p0, len(bm.verts)):
        t = min(1.0, max(0.0, (z - 0.02 - bm.verts[i].co.z) / 0.09))
        w[i]['_sway'] = 0.55 * t


# ---------------------------------------------------------------------------
#  Grundkleidung (für alle sichtbar, solange kein Outfit sie verdeckt)
# ---------------------------------------------------------------------------
def base_parts(ctx):
    out = []
    zh = ctx.zh
    bm = bmesh.new(); WT[id(bm)] = []
    belt(ctx, bm, zh['waist'], 0, 1)
    out.append(finish(ctx, 'base_belt', bm, ['belt', 'buckle']))
    bm = bmesh.new(); WT[id(bm)] = []
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        axis = fa.tail_local - fa.head_local
        ring_band(ctx, bm, [s_ + 'ForeArm', s_ + 'Hand'], fa.tail_local - axis.normalized() * 0.03, axis,
                  0.045, 0.003, 0.01, 14, 0)
    out.append(finish(ctx, 'base_cuffs', bm, ['cloth']))
    bm = bmesh.new(); WT[id(bm)] = []
    for s_ in ('Left', 'Right'):
        lg = ctx.bone(s_ + 'Leg')
        t = (zh['boot'] - lg.head_local.z) / (lg.tail_local.z - lg.head_local.z)
        ring_band(ctx, bm, [s_ + 'Leg', s_ + 'Foot'], lg.head_local.lerp(lg.tail_local, t), Vector((0, 0.15, 1)),
                  0.05, 0.004, 0.012, 16, 0)
    out.append(finish(ctx, 'base_boots', bm, ['shoes']))
    bm = bmesh.new(); WT[id(bm)] = []
    nk = ctx.bone('Neck')
    ring_band(ctx, bm, ['Neck', 'Spine2'], nk.head_local + (nk.tail_local - nk.head_local) * 0.05,
              nk.tail_local - nk.head_local, 0.03, 0.004, 0.012, 18, 0)
    out.append(finish(ctx, 'base_collar', bm, ['cloth']))
    return out


# ---------------------------------------------------------------------------
#  Klassen-Outfits (Startausrüstung)
# ---------------------------------------------------------------------------
def collar(ctx, bm, mat_index, width=0.035, thick=0.016, offset=0.012):
    nk = ctx.bone('Neck')
    ring_band(ctx, bm, ['Neck', 'Spine2'], nk.head_local + (nk.tail_local - nk.head_local) * 0.08,
              nk.tail_local - nk.head_local, width, offset, thick, 18, mat_index)


def cuffs(ctx, bm, mat_index, width=0.05, offset=0.02, thick=0.014, at=0.04):
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        axis = fa.tail_local - fa.head_local
        ring_band(ctx, bm, [s_ + 'ForeArm', s_ + 'Hand'], fa.tail_local - axis.normalized() * at, axis,
                  width, offset, thick, 14, mat_index)


def leaf(bm, p, normal, up, size, mat_index):
    """Ein Blatt (flache Raute mit Mittelknick)."""
    side = up.cross(normal).normalized()
    a = bm.verts.new(p - up * size * 0.15)
    b = bm.verts.new(p + up * size * 0.85)
    l = bm.verts.new(p + up * size * 0.35 + side * size * 0.32 + normal * 0.004)
    r = bm.verts.new(p + up * size * 0.35 - side * size * 0.32 + normal * 0.004)
    m = bm.verts.new(p + up * size * 0.35 + normal * 0.012)
    for f in (bm.faces.new((a, l, m)), bm.faces.new((l, b, m)), bm.faces.new((b, r, m)), bm.faces.new((r, a, m))):
        f.material_index = mat_index




# ---------------------------------------------------------------------------
#  Haar-Varianten
# ---------------------------------------------------------------------------
CARD_WIDTH, CARD_EXTEND, CARD_LIFT = 1.2, 0.12, 0.002   # Strähnenebene: Breite × Strähne, Verlängerung, Abstand


def hair_cards(bm):
    """Strähnenebenen (Hair Cards): über jeder Strähne ein flaches Band, etwas breiter und länger als die Strähne.
    Das Spiel schneidet daraus feine, nach unten auslaufende Haarsträhnen (durchscheinende Spitzen, Glanz).
    Gibt (quer 0..1, längs 0..1) je neuem Punkt."""
    out = []
    for pts, nrm, wid in B.LAST_STRANDS:
        pts = list(pts); nrm = list(nrm); w0 = wid[0]
        d_end = (pts[-1] - pts[-2]).normalized()
        pts.append(pts[-1] + d_end * (pts[-1] - pts[-2]).length * CARD_EXTEND * 3)
        nrm.append(nrm[-1])
        n = len(pts)
        for side_sign, lift in ((1, CARD_LIFT),):   # eine Seite genügt: das Material ist beidseitig
            rows = []
            for i, p in enumerate(pts):
                t = i / (n - 1)
                d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
                nn = nrm[i]
                side = d.cross(nn).normalized()
                w = w0 * CARD_WIDTH * 0.5 * (1.0 - 0.7 * t)
                c = p + nn * (w0 * HAIR_THICK_HALF + lift)
                a, b = bm.verts.new(c + side * w), bm.verts.new(c - side * w)
                out += [(0.0, t), (1.0, t)]
                rows.append((a, b))
            for i in range(n - 1):
                (a0, b0), (a1, b1) = rows[i], rows[i + 1]
                bm.faces.new((a0, a1, b1, b0) if side_sign > 0 else (a0, b0, b1, a1))
    return out


HAIR_THICK_HALF = 0.25   # halbe Dicke der Strähne (Anteil der Breite) – Band liegt obenauf


def hair_variant(ctx, bvh, head_bm, style):
    base = {'zopf': 'kurz', 'dutt': 'kurz'}.get(style, style)
    if style in ('zopf', 'dutt'):
        B.HAIR_STYLES['_tight'] = dict(B.HAIR_STYLES['kurz'], back=0.07, fringe=0.04, lift=0.006, seed=11, n=32)
        base = '_tight'
    ob = B.make_hair(ctx.rig, bvh, head_bm, base, ctx.body.vertex_groups['scalp'].index)
    ob.name = 'hair_' + style
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    hb = ctx.bone('Head')
    nape = hb.head_local
    back_y = max(v.co.y for v in head_bm.verts)
    top_z = max(v.co.z for v in head_bm.verts)
    if style == 'zopf':          # geflochtener Zopf hinten, aus ovalen Gliedern
        p = Vector((0, back_y - 0.01, nape.z + 0.06))
        for k in range(8):
            r = 0.04 * (1 - k * 0.07)
            seg = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)['verts']
            c = p + Vector(((0.012 if k % 2 else -0.012), 0.025 + 0.006 * k, -0.055 * k))
            for v in seg:
                v.co = c + Vector((v.co.x, v.co.y * 0.8, v.co.z * 1.35))
        tip = bmesh.ops.create_cone(bm, segments=6, radius1=0.03, radius2=0.0, depth=0.07)['verts']
        for v in tip:
            v.co = p + Vector((0, 0.07, -0.47)) + Vector((v.co.x, v.co.y, -v.co.z))
    elif style == 'dutt':        # Haarknoten am Hinterkopf
        c = Vector((0, back_y + 0.015, top_z - 0.06))
        seg = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.065)['verts']
        for v in seg:
            v.co = c + Vector((v.co.x, v.co.y * 0.85, v.co.z * 0.9))
    n_card = len(bm.verts)
    card = [] if LOD else hair_cards(bm)   # (quer, längs) je neuem Punkt
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(me); bm.free()
    # Gewichte: oben Kopf, tiefer hängende Strähnen/Zopf gehen zu Hals und Rücken über
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    ws = []
    for v in me.vertices:
        below = max(0.0, nape.z + 0.02 - v.co.z)
        k = min(1.0, below / 0.25)
        ws.append({P + 'Head': 1 - k * 0.8, P + 'Neck': k * 0.4, P + 'Spine2': k * 0.4})
    for i, (u, t) in enumerate(card):
        ws[n_card + i]['_card'] = 1.0 + u
        ws[n_card + i]['_cardt'] = t
    skin_to(ob, ctx.rig, ws)
    ob.modifiers.remove(ob.modifiers[-1]) if len(ob.modifiers) > 1 else None
    return ob


# ---------------------------------------------------------------------------
#  Startwaffen (an Knochen gehängt)
# ---------------------------------------------------------------------------
def grip_frame(ctx, side):
    """Griff-Rahmen der Faust in Ruhelage: X = Fingerrichtung, Y = Knöchelachse
    (kleiner Finger → Zeigefinger, Richtung der Klinge), Z = X × Y. Ursprung: Mitte der Faust."""
    b = ctx.b
    H = b[P + side + 'Hand'].head_local
    M1 = b[P + side + 'HandMiddle1'].head_local
    I1 = b[P + side + 'HandIndex1'].head_local
    P1 = b[P + side + 'HandPinky1'].head_local
    T1 = b[P + side + 'HandThumb1'].head_local
    f = (M1 - H).normalized()
    k = (I1 - P1)
    k = (k - f * k.dot(f)).normalized()
    n = f.cross(k)
    palm = n if n.dot(T1 - H) > 0 else -n
    o = M1 + palm * 0.022 + f * 0.012
    m = Matrix.Identity(4)
    m.col[0][:3] = f
    m.col[1][:3] = k
    m.col[2][:3] = n
    m.col[3][:3] = o
    return m, palm


def attach(ctx, ob, bone, world):
    """Objekt starr an einen Knochen binden (gehäutet mit Gewicht 1), so dass es in Ruhelage bei
    `world` liegt. Gehäutete Netze landen im glTF sicher richtig und lassen sich im Spiel mit dem
    Körper zusammenführen."""
    ob.data.transform(world)
    skin_to(ob, ctx.rig, [{P + bone: 1.0}] * len(ob.data.vertices))


def socket(ctx, name, bone, world):
    """Leeres Objekt „socket_<name>“ am Knochen: Hier hängt das Spiel Waffe, Schild, Köcher und
    Scheide an (Modelle aus assets/models/weapons/, Ursprung = Griff, Klinge entlang +Y)."""
    e = bpy.data.objects.new('socket_' + name, None)
    e.empty_display_size = 0.05
    bpy.context.scene.collection.objects.link(e)
    e.parent = ctx.rig
    e.parent_type = 'BONE'
    e.parent_bone = P + bone
    bn = ctx.rig.data.bones[P + bone]
    tail = bn.matrix_local @ Matrix.Translation((0, bn.length, 0))
    e.matrix_parent_inverse = Matrix.Identity(4)
    e.matrix_basis = tail.inverted() @ world
    return e


def frame(x=None, y=None, z=None, o=Vector()):
    """4×4-Rahmen aus zwei Achsen (die dritte wird ergänzt, rechtshändig)."""
    if x is None:
        x = y.cross(z)
    elif y is None:
        y = z.cross(x)
    elif z is None:
        z = x.cross(y)
    m = Matrix.Identity(4)
    for i, v in enumerate((x, y, z)):
        m.col[i][:3] = v.normalized()
    m.col[3][:3] = o
    return m


def sockets(ctx):
    """Andockpunkte für Ausrüstung. Die Figur schaut nach −Y, der Rücken zeigt nach +Y."""
    out = []
    m, palm = grip_frame(ctx, 'Right')
    out.append(socket(ctx, 'hand_r', 'RightHand', m))                  # Stab, Naturstab
    sgn = 1 if palm.dot(Vector(m.col[2][:3])) > 0 else -1
    # Schwert: Klinge etwas vom Körper weg kippen (nicht quer vor den Bauch)
    out.append(socket(ctx, 'sword', 'RightHand', m @ Matrix.Rotation(D(-24 * sgn), 4, 'X')))
    m, palm = grip_frame(ctx, 'Left')
    out.append(socket(ctx, 'hand_l', 'LeftHand', m))                   # Bogen
    # Zweite Einhandwaffe in der linken Hand (Beidhändig-Kampf), wie rechts leicht vom Körper weg gekippt
    sgn_l = 1 if palm.dot(Vector(m.col[2][:3])) > 0 else -1
    out.append(socket(ctx, 'sword_l', 'LeftHand', m @ Matrix.Rotation(D(-24 * sgn_l), 4, 'X')))
    # Schild am linken Unterarm, Vorderseite nach außen (Handrücken-Seite)
    fa = ctx.bone('LeftForeArm')
    out_dir = -palm
    along = (fa.tail_local - fa.head_local).normalized()
    c = fa.head_local.lerp(fa.tail_local, 0.6) + out_dir * 0.03
    z = out_dir
    # Oberkante (+Y im Schildmodell) zeigt zum Ellbogen: bei hängendem Arm ist die gerade Kante oben,
    # die Spitze unten (vorher zeigte +Y zum Handgelenk → Schild stand auf dem Kopf)
    y = (-along + z * along.dot(z)).normalized()
    out.append(socket(ctx, 'shield', 'LeftForeArm', frame(y=y, z=z, o=c)))
    # Rücken: Oberfläche hinter Spine2 suchen
    s2 = ctx.bone('Spine2').head_local
    hit = ctx.bvh_all.ray_cast(Vector((0.0, 0.6, s2.z)), Vector((0, -1, 0)), 1)
    back = hit[0].y if hit[0] is not None else s2.y + 0.12
    # Köcher schräg über der rechten Schulter (Öffnung oben)
    out.append(socket(ctx, 'quiver', 'Spine2', Matrix.Translation((0.03, back + 0.07, s2.z + 0.04)) @
                      Matrix.Rotation(D(-28), 4, 'Y') @ Matrix.Rotation(D(90), 4, 'X')))
    # Waffe auf dem Rücken (außerhalb des Kampfes): schräg, Griff unten rechts
    diag = Vector((-0.55, 0, 1)).normalized()
    out.append(socket(ctx, 'back', 'Spine2', frame(y=diag, z=Vector((0, 1, 0)), o=Vector((0, back + 0.05, s2.z)))))
    # Schild auf dem Rücken, Vorderseite nach außen
    out.append(socket(ctx, 'back_shield', 'Spine2', frame(y=Vector((0, 0, 1)), z=Vector((0, 1, 0)),
                                                          o=Vector((0, back + 0.09, s2.z - 0.04)))))
    # Gürtel links: Scheide, Klinge zeigt schräg nach unten hinten
    zh = ctx.zh
    w = Matrix.Translation((0.17, ctx.cy - 0.02, zh['waist'] - 0.26)) @ Matrix.Rotation(D(-14), 4, 'Y') \
        @ Matrix.Rotation(D(18), 4, 'X')
    out.append(socket(ctx, 'hip', 'Hips', w @ Matrix.Translation((0, 0, 0.29)) @ Matrix.Rotation(D(-90), 4, 'X')))
    # Gürtel rechts (gespiegelt): zweite Einhandwaffe außerhalb des Kampfes
    w = Matrix.Translation((-0.17, ctx.cy - 0.02, zh['waist'] - 0.26)) @ Matrix.Rotation(D(14), 4, 'Y') \
        @ Matrix.Rotation(D(18), 4, 'X')
    out.append(socket(ctx, 'hip_r', 'Hips', w @ Matrix.Translation((0, 0, 0.29)) @ Matrix.Rotation(D(-90), 4, 'X')))
    return out


# ---------------------------------------------------------------------------
#  Körper in Zonen trennen
# ---------------------------------------------------------------------------
def split_body(ctx):
    body = ctx.body
    zones = ctx.zones
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    parts = {}
    for zone in ZONES[1:]:
        if zone not in zones:
            continue
        bpy.ops.object.mode_set(mode='OBJECT')
        idx = set(i for i, z in enumerate(face_zones(body, weights_of(body))) if z == zone)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='FACE')
        bm = bmesh.from_edit_mesh(body.data)
        for f in bm.faces:
            f.select_set(False)
        bm.faces.ensure_lookup_table()
        for i in idx:
            bm.faces[i].select_set(True)
        bm.select_flush_mode()
        bmesh.update_edit_mesh(body.data)
        bpy.ops.mesh.separate(type='SELECTED')
        bpy.ops.object.mode_set(mode='OBJECT')
        new = [o for o in bpy.context.selected_objects if o != body][0]
        new.name = 'body_' + zone
        new.data.name = 'body_' + zone
        new.select_set(False)
        new.shape_key_clear()
        parts[zone] = new
    body.name = 'body_head'
    body.data.name = 'body_head'
    parts['head'] = body
    return parts


# ---------------------------------------------------------------------------
LOD = bool(os.environ.get('HERO_LOD'))   # 1 = schlanke Fassung für Handys/niedrige Grafikstufen (held_<g>_lod.glb)
TRIS = {'m': 4800, 'w': 4600} if LOD else {'m': 10000, 'w': 9600}
B.HAIR_DENSITY = 1.0 if LOD else 2.0
if not LOD:
    B.HAIR_STEPS, B.HAIR_THICK = 9, 0.38
FACE_SHAPES = ['face_round', 'face_long', 'face_square', 'nose_big']


def gaze_deltas(eye_ob, eyes, yaw=D(24), pitch=D(16)):
    """Blickrichtung als Formziele der Augäpfel: jedes Auge dreht sich um seine Mitte (Glanzpunkt bleibt)."""
    me = eye_ob.data
    glint = {i for p in me.polygons if me.materials[p.material_index].name.startswith('eye_glint') for i in p.vertices}
    rots = {'look_l': Quaternion((0, 0, 1), yaw), 'look_r': Quaternion((0, 0, 1), -yaw),
            'look_u': Quaternion((1, 0, 0), -pitch), 'look_d': Quaternion((1, 0, 0), pitch)}
    out = {}
    for name, q in rots.items():
        ds = []
        for v in me.vertices:
            if v.index in glint:
                ds.append(Vector()); continue
            c = min(eyes, key=lambda e: (e[0] - v.co).length)[0]
            ds.append(c + q @ (v.co - c) - v.co)
        out[name] = ds
    return out


BEARDS = {
    # Dicke (m) am Rand / in der Mitte unten
    'kinn': dict(thick=0.010, chin=0.016),
    'voll': dict(thick=0.011, chin=0.022),
    'schnauzer': dict(thick=0.008, chin=0.0),
}


def make_beard(ctx, bvh, head_bm, style):
    """Bart als anliegende Schale über der Haut (Kinnbart, Vollbart, Schnauzer), mit Seitenwänden
    für Volumen und gezacktem Unterrand; Farbe wie das Haar."""
    s = BEARDS[style]
    body = ctx.body
    li = body.vertex_groups['lips'].index
    lips = [v.co for v in body.data.vertices if any(g.group == li and g.weight > 0.5 for g in v.groups)]
    mc = sum(lips, Vector()) / len(lips)
    mw = max(abs(p.x) for p in lips)
    mz0, mz1 = min(p.z for p in lips), max(p.z for p in lips)
    eye_z = sum(c.z for c, _ in ctx.eyes) / 2
    eye_y = sum(c.y for c, _ in ctx.eyes) / 2
    chin_z = min(v.co.z for v in head_bm.verts if abs(v.co.x) < 0.02 and v.co.y < mc.y + 0.03)

    def zone(p):
        if p.y > eye_y + 0.075:
            return False
        lip = abs(p.x) < mw * 1.05 and mz0 - 0.004 < p.z < mz1 + 0.002
        if lip:
            return False
        upper = mz1 + 0.002 < p.z < mz1 + 0.024 and abs(p.x) < mw * 1.25 and p.y < mc.y + 0.02
        if style == 'schnauzer':
            return upper
        chin = p.z < mz0 - 0.004 and p.z > chin_z - 0.035
        if style == 'kinn':
            return chin and abs(p.x) < mw * 0.85 and p.y < mc.y + 0.03
        jaw = p.z < mz1 + (abs(p.x) - mw) * 0.9 and p.z < eye_z - 0.055 and p.z > chin_z - 0.05
        return jaw or upper

    faces = [f for f in head_bm.faces if all(zone(v.co) for v in f.verts)]
    bm = bmesh.new()
    top, low = {}, {}
    def thick(p):
        t = s['thick']
        if s['chin']:   # unten am Kinn dicker (Bart hängt)
            t += s['chin'] * max(0.0, min(1.0, (mz0 - p.z) / max(0.01, mz0 - chin_z))) * max(0.0, 1 - abs(p.x) / (mw * 2.2))
        return t
    for f in faces:
        for v in f.verts:
            if v.index not in top:
                n = v.normal
                top[v.index] = bm.verts.new(v.co + n * thick(v.co))
                low[v.index] = bm.verts.new(v.co + n * 0.0015)
    edge_count = {}
    for f in faces:
        bm.faces.new([top[v.index] for v in f.verts])
        for e in f.edges:
            k = tuple(sorted(v.index for v in e.verts))
            edge_count[k] = edge_count.get(k, 0) + 1
    # Seitenwände an offenen Kanten (Volumen statt dünner Haut)
    for f in faces:
        vs = [v.index for v in f.verts]
        for a_, b_ in zip(vs, vs[1:] + vs[:1]):
            if edge_count[tuple(sorted((a_, b_)))] == 1:
                try:
                    bm.faces.new([top[b_], top[a_], low[a_], low[b_]])
                except ValueError:
                    pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    ob = new_obj('beard_' + style, bm, ['hair'])
    skin_to(ob, ctx.rig, [{P + 'Head': 1.0}] * len(ob.data.vertices))
    return ob


def make_figure(o, tris, brow_lift=0.0):
    """Grundkörper (MPFB2) stilisieren, dezimieren, Augen und Brauen. → body, rig, eyes, bvh, head_bm, Teile
    Alle Kopfteile bekommen dieselben Formziele (B.MORPH_KEYS): Blinzeln, Ausdrücke, Gesichtsformen, Blick."""
    HS, HOP, TS = B.boot_mpfb()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = B.FPS
    hop = _CupHOP(HOP, o['cupsize']) if 'cupsize' in o else HOP
    body, rig, eyes = B.make_body(HS, hop, TS, {**o, 'morphs': True})
    eyes = B.stylize(body, rig, eyes, o)
    B.paint_zones(body, rig)
    B.decimate_regions(body, tris, eyes)
    # Wangenröte malt das Spiel weich im Shader (HeroDetail.js) – keine eckigen Flächen mehr
    rims = B.lid_rims(body, eyes)
    B.blink_key(body)
    B.pad_keys(body)
    bvh, head_bm = B.surface(body)
    bm = bmesh.new()
    B.make_brows(bvh, eyes, bm, {'brow_lift': brow_lift})
    brows = new_obj('brows', bm, ['brow'])
    skin_to(brows, rig, [{P + 'Head': 1.0}] * len(brows.data.vertices))
    B.pad_keys(brows, B.follow_keys(brows, body, B.MORPH_KEYS[:-4]))
    eye_ob = B.make_eyes(rig, eyes, {'eye_r': 0.97, 'seg': 16 if LOD else 24})
    B.pad_keys(eye_ob, gaze_deltas(eye_ob, eyes))
    lashes = B.make_lashes(rig, eyes, rims)
    B.pad_keys(lashes, B.follow_keys(lashes, body, B.MORPH_KEYS[1:-4]))
    return body, rig, eyes, bvh, head_bm, [eye_ob, brows, lashes]


def build_hero(g):
    spec = GENDERS[g]
    o = {**B.BODY_DEFAULT, **spec['body']}
    body, rig, eyes, bvh, head_bm, (eye_ob, brows, lashes) = make_figure(o, TRIS[g], 0.15 if g == 'w' else 0)
    ctx = Ctx(body, rig, eyes)
    parts = [eye_ob, brows, lashes]
    parts += base_parts(ctx)
    import build_armor as A
    parts += A.build_all(ctx, sys.modules[__name__])
    for style in spec['hairs']:
        h = hair_variant(ctx, bvh, head_bm, style)
        B.pad_keys(h, B.follow_keys(h, body, FACE_SHAPES))
        parts.append(h)
    for style in BEARDS:
        bd = make_beard(ctx, bvh, head_bm, style)
        B.pad_keys(bd, B.follow_keys(bd, body, B.MORPH_KEYS[1:-4], reach=0.04))
        parts.append(bd)
    sockets(ctx)
    zones = split_body(ctx)
    parts += list(zones.values())
    B.animate(rig)
    rig.name = 'Held_' + g
    tri = {p.name: sum(len(f.vertices) - 2 for f in p.data.polygons) for p in parts if p.type == 'MESH'}
    print('Dreiecke:', tri)
    return rig, parts


class _CupHOP:
    """Reicht set_value durch und setzt zusätzlich die Oberweite."""
    def __init__(self, hop, cup):
        self.hop, self.cup = hop, cup

    def set_value(self, k, v, entity_reference=None):
        self.hop.set_value(k, v, entity_reference=entity_reference)
        if k == 'proportions':
            self.hop.set_value('cupsize', self.cup, entity_reference=entity_reference)


PREVIEW = {   # Standardfarben der Klassen (wie src/data/classes.js)
    'knight': dict(skin=0xf5c49c, hair=0x7a4a24, cloth=0x3f7fe0),
    'sorceress': dict(skin=0xffe0c4, hair=0xc7c2ff, cloth=0x6a4bd8, orb=0x9b7bff),
    'ranger': dict(skin=0xd9a273, hair=0x3b2516, cloth=0x3fae5a),
    'druid': dict(skin=0xa86d45, hair=0xd8642a, cloth=0x6f8f3f, orb=0x6fe07a),
}


def tint(name, hexv):
    m = bpy.data.materials.get(name)
    if not m:
        return
    for nd in m.node_tree.nodes:
        if nd.type == 'MIX':
            nd.inputs['A'].default_value = B.srgb(hexv)
        elif nd.type == 'BSDF_PRINCIPLED':
            nd.inputs['Base Color'].default_value = B.srgb(hexv)


# Vorschau: gleiche Regeln wie im Spiel (src/data/heroes.js → CLASS_OUTFITS, ARMOR)
LOOK = {
    'knight': dict(hides=['torso', 'upperarm', 'forearm', 'hips'], hideBase=['belt', 'collar', 'cuffs'],
                   gear=['sword_0', 'shield_0', 'scabbard_0'], hold='Sword', hair={'m': 'kurz', 'w': 'zopf'}),
    'sorceress': dict(hides=['torso', 'upperarm', 'forearm', 'hips', 'thigh', 'shin'],
                      hideBase=['belt', 'collar', 'cuffs', 'boots'], gear=['staff_0'], hold='Staff',
                      hair={'m': 'wuschel', 'w': 'lang'}),
    'ranger': dict(hides=['torso', 'hips'], hideBase=['belt', 'collar'], gear=['bow_0', 'quiver'],
                   hold='Bow', hair={'m': 'wuschel', 'w': 'zopf'}),
    'druid': dict(hides=['torso', 'hips', 'thigh'], hideBase=['belt', 'collar'], gear=['nature_0'],
                  hold='Staff', hair={'m': 'lang', 'w': 'dutt'}),
}
HELM_HIDES_HAIR = {'knight': [1, 1, 1, 1], 'sorceress': [0, 0, 1, 0], 'ranger': [1, 1, 1, 1], 'druid': [0, 0, 1, 0]}


def preview_parts(cls, t, g):
    """Sichtbare Teile bei voller Rüstung der Stufe t (Handschuhe/Stiefel gleiche Stufe)."""
    o = LOOK[cls]
    hidden = set(o['hides']) | {'hand', 'foot'} | ({'shin'} if t >= 1 else set())
    keep = [f'body_{z}' for z in ZONES if z not in hidden]
    keep += [f'base_{b}' for b in ('belt', 'collar', 'cuffs') if b not in o['hideBase']]
    keep += ['eyes', 'brows', 'lashes', f'armor_body_{cls}_{t}', f'armor_helm_{cls}_{t}', f'armor_gloves_{cls}_{t}',
             f'armor_boots_{cls}_{t}'] + ['gear:' + (x if x == 'quiver' else x[:-1] + str(t)) for x in o['gear']]
    if not HELM_HIDES_HAIR[cls][t]:
        keep.append('hair_' + o['hair'][g])
    return keep


SOCKET_OF = {'sword': 'sword', 'axe': 'sword', 'mace': 'sword', 'staff': 'hand_r', 'nature': 'hand_r',
             'bow': 'hand_l', 'shield': 'shield', 'quiver': 'quiver', 'scabbard': 'hip'}
_GEAR = {}


def gear_obj(wid):
    """Waffenmodell für die Vorschau an seinen Andockpunkt hängen (einmal bauen, dann zeigen/verstecken)."""
    if wid not in _GEAR:
        import build_weapons as Wp
        ob = Wp.build(wid)
        kind = wid.split('_')[0]
        sk = bpy.data.objects['socket_' + SOCKET_OF[kind]]
        ob.parent = sk
        ob.matrix_parent_inverse = Matrix.Identity(4)
        ob.matrix_basis = Matrix.Identity(4)
        _GEAR[wid] = Wp.parts(ob)
    return _GEAR[wid]


def show(parts, keep):
    for p in parts:
        hide = not any(p.name == k or p.name.startswith(k) for k in keep)
        p.hide_render = hide
    for objs in _GEAR.values():
        for o in objs:
            o.hide_render = True
    for k in keep:
        if k.startswith('gear:'):
            for o in gear_obj(k[5:]):
                o.hide_render = False


if __name__ == '__main__':
    args = sys.argv[1:]
    g = args[0] if args and args[0] in GENDERS else 'm'
    rig, parts = build_hero(g)
    out = os.path.join(B.OUT, f'held_{g}_lod.glb' if LOD else f'held_{g}.glb')
    B.export(rig, out)
    print('exportiert:', out)
    if '--blend' in args:
        bpy.ops.wm.save_as_mainfile(filepath=args[args.index('--blend') + 1])
    if '--render' in args:
        folder = args[args.index('--render') + 1]
        os.makedirs(folder, exist_ok=True)
        only = os.environ.get('HERO_CLASSES')
        tiers = [int(x) for x in os.environ.get('HERO_TIERS', '0,1,2,3').split(',')]
        for cls in LOOK:                         # Waffenmodelle vorher bauen (bekommen Toon-Look + Kontur)
            for t in tiers:
                for k in preview_parts(cls, t, g):
                    if k.startswith('gear:'):
                        gear_obj(k[5:])
        B.toon_preview()
        views = os.environ.get('HERO_VIEWS', 'dreiviertel').split(',')
        angle = {'vorne': 0, 'dreiviertel': 35, 'hinten': 160}
        for cls in LOOK:
            if only and cls not in only.split(','):
                continue
            for k, v in PREVIEW[cls].items():
                tint(k, v)
            for t in tiers:
                show(parts, preview_parts(cls, t, g))
                shots = [(f'{g}_{cls}_{t}_{nm}', 'Idle_' + LOOK[cls]['hold'], 0, angle[nm], 2.3) for nm in views]
                B.render_views(rig, folder, shots)
        # Gesicht: Nahaufnahmen mit Ausdrücken, Gesichtsformen, Bärten (HERO_FACE=1)
        if os.environ.get('HERO_FACE'):
            for k, v in PREVIEW['knight'].items():
                tint(k, v)
            def keys(vals):
                for ob in parts:
                    sk = ob.type == 'MESH' and ob.data.shape_keys
                    if sk:
                        for kb in sk.key_blocks[1:]:
                            kb.value = vals.get(kb.name, 0.0)
            faces = [('neutral', {}, 'kurz', None), ('laecheln', {'smile': 1}, 'kurz', None),
                     ('aerger', {'angry': 1}, 'kurz', 'voll'), ('staunen', {'surprised': 1}, 'wuschel', None),
                     ('traurig', {'sad': 1}, 'lang', 'kinn'), ('reden', {'talk': 1, 'look_l': 1}, 'kurz', 'schnauzer'),
                     ('rund', {'face_round': 1}, 'kurz', None), ('lang', {'face_long': 1, 'nose_big': 1}, 'kurz', 'voll'),
                     ('kantig', {'face_square': 1, 'look_u': 1}, 'zopf', None)]
            for nm, vals, hair, beard in faces:
                keep = ['body_', 'eyes', 'brows', 'lashes', 'hair_' + hair, 'armor_body_knight_0']
                if beard:
                    keep.append('beard_' + beard)
                show(parts, keep)
                keys(vals)
                for ang in (0, 35):
                    B.render_views(rig, folder, [(f'{g}_gesicht_{nm}_{ang}', 'Idle_' + LOOK['knight']['hold'], 0, ang, 0.62)])
            keys({})
