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
  outfit_<klasse>    Startkleidung: knight (Gambeson), sorceress (Robe, Umhang),
                     ranger (Lederwams, Kapuze, Armschutz), druid (Kleid, Fellkragen, Blätterkranz)
  weapon_<art>_0     Startwaffen an den Handknochen: sword, shield, bow, staff;
                     dazu quiver_0 (Rücken) und scabbard_0 (Hüfte)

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
            weights.append({P + 'Hips': 1 - leg, P + 'LeftUpLeg': leg * share_l, P + 'RightUpLeg': leg * (1 - share_l)})
        grid.append(row)
    for i in range(rings):
        for j in range(segs):
            n = (j + 1) % segs
            f = bm.faces.new((grid[i][j], grid[i][n], grid[i + 1][n], grid[i + 1][j]))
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
            weights.append({bone_hi: 1 - lo * 0.7, P + 'Spine': lo * 0.4, P + 'Hips': lo * 0.3})
        grid.append(row)
    for i in range(rings):
        for j in range(segs):
            f = bm.faces.new((grid[i][j + 1], grid[i][j], grid[i + 1][j], grid[i + 1][j + 1]))
            f.material_index = mat_index
    WT[id(bm)] = weights


def finish(ctx, name, bm, mats):
    w = WT.pop(id(bm))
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
    if pouch:
        box(bm, Vector((-0.15, ctx.cy - 0.05, z - 0.06)), (0.075, 0.045, 0.085),
            rot=Matrix.Rotation(D(-30), 3, 'Z'), mat_index=mat_index, bevel=0.012)
    add_weights_near(ctx, bm, n0)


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


def outfit_knight(ctx):
    """Gambeson: gesteppte Jacke (Klassenfarbe) bis zur Mitte der Oberschenkel, Ledergürtel."""
    zh = ctx.zh
    bm = bmesh.new(); WT[id(bm)] = []
    shell(ctx, ['torso', 'upperarm', 'forearm'], 0.018, 0, bm=bm)
    shell(ctx, ['hips'], 0.018, 0, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
    knee = ctx.bone('LeftLeg').head_local.z
    skirt(ctx, bm, zh['waist'] - 0.06, knee + 0.17, 0.05, mat_index=0, hem_index=1, rings=4)
    # Steppnähte: senkrechte Streifen vorne als dunkle Leisten
    collar(ctx, bm, 1, width=0.04, thick=0.02, offset=0.016)
    cuffs(ctx, bm, 1, offset=0.022)
    belt(ctx, bm, zh['waist'], 2, 3, offset=0.024)
    return finish(ctx, 'outfit_knight', bm, ['cloth', 'cloth_light', 'leather', 'buckle'])


def outfit_sorceress(ctx):
    """Robe bis zu den Knöcheln, Glockenärmel, goldene Borten, Schärpe, Kragen-Kapuze, Umhang."""
    zh = ctx.zh
    bm = bmesh.new(); WT[id(bm)] = []
    shell(ctx, ['torso', 'upperarm'], 0.016, 0, bm=bm)
    shell(ctx, ['hips'], 0.016, 0, keep=lambda c, n: c.z > zh['waist'] - 0.06, bm=bm)
    # Glockenärmel: je näher am Handgelenk, desto weiter
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        ax = (fa.tail_local - fa.head_local)
        L = ax.length

        def off(co, n, fa=fa, ax=ax, L=L):
            t = max(0, min(1, (co - fa.head_local).dot(ax) / (L * L)))
            return 0.016 + 0.05 * t ** 1.5
        side = 'Left' if s_ == 'Left' else 'Right'
        shell(ctx, ['forearm'], 0, 0, bm=bm, offset_fn=off,
              keep=lambda c, n, side=side: (c.x > 0) == (side == 'Left'))
    cuffs(ctx, bm, 1, width=0.03, offset=0.06, thick=0.01, at=0.02)
    foot = ctx.bone('LeftFoot').head_local.z
    skirt(ctx, bm, zh['waist'] - 0.05, foot + 0.02, 0.17, mat_index=0, hem_index=1, rings=7, segs=24)
    ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, zh['waist'] + 0.01)), Vector((0, 0, 1)),
              0.06, 0.02, 0.012, 22, 1)
    # Kapuze, zurückgeschlagen: dicker Wulst um Hals und Schultern
    collar(ctx, bm, 0, width=0.07, thick=0.045, offset=0.02)
    # Stern auf der Brust (Stickerei)
    n0 = len(bm.verts)
    s2 = ctx.bone('Spine2').head_local
    hit = ctx.bvh_all.ray_cast(Vector((0.0, -0.5, s2.z + 0.05)), Vector((0, 1, 0)), 1)
    if hit[0] is not None:
        c = hit[0] + Vector((0, -0.022, 0))
        ring = bmesh.ops.create_circle(bm, cap_ends=True, segments=10, radius=0.04)['verts']
        for k, v in enumerate(ring):
            r = 1.0 if k % 2 == 0 else 0.45
            v.co = c + Matrix.Rotation(D(90), 3, 'X') @ (v.co * r)
        for f in {f for v in ring for f in v.link_faces}:
            f.material_index = 1
    add_weights_near(ctx, bm, n0)
    cape(ctx, bm, ctx.bone('LeftLeg').head_local.z - 0.12, mat_index=2)
    return finish(ctx, 'outfit_sorceress', bm, ['cloth', 'trim', 'cloth_light'])


def hood(ctx, bm, mat_index, offset=0.035):
    """Kapuze: glatte Schale um den Kopf (Strahlen vom Kopfmittelpunkt), vorne ein ovales
    Gesichtsfenster, hinten ein Zipfel. Unten läuft sie in das Schultercape aus."""
    eye_z = sum(c.z for c, r in ctx.eyes) / 2
    eye_y = sum(c.y for c, r in ctx.eyes) / 2
    hb = ctx.bone('Head')
    ctr = Vector((0, eye_y + 0.085, eye_z - 0.01))
    bvh = part_bvh(ctx.body, [P + 'Head', P + 'Neck'], ctx.W)
    lats = [-62, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90]
    lons = 28
    n0 = len(bm.verts)
    EX, EZ0, EZU, EZD = 0.62, -0.1, 0.62, 0.55     # Gesichtsfenster (Oval in Richtungs-Koordinaten)

    def rho(d):
        fz = (d.z - EZ0) / (EZU if d.z > EZ0 else EZD)
        return math.sqrt((d.x / EX) ** 2 + fz * fz) if d.y < 0 else 9

    def place(d):
        hit = bvh.ray_cast(ctr, d, 0.4)
        r = (hit[0] - ctr).length if hit[0] is not None else 0.12
        # vorne/unten etwas weiter, damit nichts durch Wangen und Kinn sticht
        extra = 0.012 * max(0, -d.y) + 0.01 * max(0, -d.z)
        return ctr + d * (r + offset + extra)

    dirs, inside = [], []
    for la in lats:
        row = []
        for j in range(lons):
            lo = 2 * math.pi * j / lons
            row.append(Vector((math.sin(lo) * math.cos(D(la)), -math.cos(lo) * math.cos(D(la)), math.sin(D(la)))))
        dirs.append(row); inside.append([rho(d) < 1 for d in row])
    grid = []
    for row, ins in zip(dirs, inside):
        out = []
        for d, i in zip(row, ins):
            if i:   # auf den Fensterrand schieben → glatte Kante
                q = rho(d)
                fx, fz = d.x / EX / q, (d.z - EZ0) / (EZU if d.z > EZ0 else EZD) / q
                dz = fz * (EZU if fz > 0 else EZD) + EZ0
                dx = fx * EX
                d = Vector((dx, -math.sqrt(max(0.0, 1 - dx * dx - dz * dz)), dz))
            out.append(bm.verts.new(place(d)))
        grid.append(out)
    for i in range(len(lats) - 1):
        for j in range(lons):
            k = (j + 1) % lons
            if inside[i][j] + inside[i][k] + inside[i + 1][j] + inside[i + 1][k] >= 3:
                continue
            f = bm.faces.new((grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]))
            f.material_index = mat_index
    # Gewichte: oben Kopf, unterste Ringe zum Hals
    ww = WT.setdefault(id(bm), [])
    for la in lats:
        t = min(1, max(0, (la + 62) / 40))
        w = {P + 'Head': t, P + 'Neck': 1 - t} if t < 1 else {P + 'Head': 1.0}
        ww.extend([w] * lons)
    # Zipfel hinten
    top = Vector((0, hb.head_local.y + 0.1, eye_z + 0.04))
    pts = [top + Vector((0, 0.03 * i, -0.04 * i * i)) for i in range(5)]
    tube(bm, pts, [0.06, 0.05, 0.035, 0.02, 0.0], [Vector((0, 1, 0.3)).normalized()] * 5, thick=0.6, ring=6,
         mat_index=mat_index)
    rigid(bm, len(WT[id(bm)]), 'Head')
    # lose Vertices (im Fenster) entfernen – Gewichte mitführen
    return n0


def outfit_ranger(ctx):
    """Lederwams mit Schößen, Kapuze mit Schultercape (Klassenfarbe), Armschutz links, Gürtel."""
    zh = ctx.zh
    bm = bmesh.new(); WT[id(bm)] = []
    shell(ctx, ['torso'], 0.02, 0, bm=bm, keep=lambda c, n: c.z < ctx.bone('LeftArm').head_local.z - 0.02)
    shell(ctx, ['hips'], 0.02, 0, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
    skirt(ctx, bm, zh['waist'] - 0.06, zh['waist'] - 0.24, 0.06, mat_index=0, hem_index=1, rings=3, segs=20)
    # Schultercape (Teil der Kapuze)
    shell(ctx, ['torso', 'upperarm'], 0.032, 2, bm=bm,
          keep=lambda c, n: c.z > ctx.bone('LeftArm').head_local.z - 0.09)
    hood(ctx, bm, 2)
    # Armschutz am linken Unterarm
    fa = ctx.bone('LeftForeArm')
    ring_band(ctx, bm, ['LeftForeArm'], fa.head_local.lerp(fa.tail_local, 0.62), fa.tail_local - fa.head_local,
              0.13, 0.01, 0.012, 14, 1)
    belt(ctx, bm, zh['waist'], 1, 3, offset=0.028)
    return finish(ctx, 'outfit_ranger', bm, ['leather', 'leather_dark', 'cloth', 'buckle'])


def outfit_druid(ctx):
    """Leinenkleid bis zum Knie, Fellkragen, Kordelgürtel, Blätterkranz und Blätterkette."""
    zh = ctx.zh
    bm = bmesh.new(); WT[id(bm)] = []
    shell(ctx, ['torso'], 0.014, 0, bm=bm)
    shell(ctx, ['hips'], 0.014, 0, keep=lambda c, n: c.z > zh['waist'] - 0.06, bm=bm)
    knee = ctx.bone('LeftLeg').head_local.z
    skirt(ctx, bm, zh['waist'] - 0.05, knee - 0.05, 0.1, mat_index=0, hem_index=4, rings=5, segs=22)
    # Fellkragen: dicker, zottiger Wulst über den Schultern
    shell(ctx, ['torso', 'upperarm'], 0.0, 1, bm=bm,
          keep=lambda c, n: c.z > ctx.bone('LeftArm').head_local.z - 0.06,
          offset_fn=lambda co, n: 0.035 + 0.012 * math.sin(co.x * 90) * math.cos(co.y * 70))
    collar(ctx, bm, 1, width=0.05, thick=0.035, offset=0.03)
    ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, zh['waist'])), Vector((0, 0, 1)), 0.025, 0.018,
              0.014, 20, 2)
    # Blätterkranz um den Kopf
    n0 = len(bm.verts)
    hb = ctx.bone('Head')
    eye_z = sum(c.z for c, r in ctx.eyes) / 2
    cz = eye_z + 0.085
    center = Vector((0, hb.head_local.y + 0.015, cz))
    for k in range(14):
        a = 2 * math.pi * k / 14
        d = Vector((math.sin(a), -math.cos(a), 0.0))
        hit = ctx.bvh_all.ray_cast(center + d * 0.4, -d, 0.5)
        p = (hit[0] if hit[0] is not None else center + d * 0.11) + d * 0.012
        leaf(bm, p, d, Vector((0, 0, 1)).cross(d).normalized(), 0.05, 3 if k % 2 else 4)
    rigid(bm, n0, 'Head')
    # Blätterkette
    n0 = len(bm.verts)
    s2 = ctx.bone('Spine2').head_local
    for k in range(7):
        x = (k - 3) * 0.035
        z = s2.z + 0.11 - 0.012 * (3 - abs(k - 3)) ** 1.4
        hit = ctx.bvh_all.ray_cast(Vector((x, -0.5, z)), Vector((0, 1, 0)), 1)
        if hit[0] is not None:
            leaf(bm, hit[0] + Vector((0, -0.03, 0)), Vector((0, -1, 0)), Vector((0, 0, -1)), 0.035, 3)
    add_weights_near(ctx, bm, n0)
    return finish(ctx, 'outfit_druid', bm, ['cloth', 'fur', 'rope', 'leaf', 'leaf_dark'])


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


OUTFITS = {'knight': outfit_knight, 'sorceress': outfit_sorceress, 'ranger': outfit_ranger, 'druid': outfit_druid}


# ---------------------------------------------------------------------------
#  Haar-Varianten
# ---------------------------------------------------------------------------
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


def make_sword(bm):
    """Holzschwert: Klinge mit Hohlkehle (+Y), Parierstange, Lederwicklung, Knauf. Ursprung = Griffmitte."""
    blade = [(0.0, 0.0), (0.024, 0.06), (0.022, 0.52), (0.0, 0.62)]
    # Klinge als flaches Prisma: X = Breite, Z = Dicke
    prof = [Vector((x, y, 0)) for x, y in [(-0.026, 0.07), (0.026, 0.07), (0.023, 0.56), (0.0, 0.66), (-0.023, 0.56)]]
    top = [bm.verts.new(p + Vector((0, 0, 0.008))) for p in prof]
    bot = [bm.verts.new(p - Vector((0, 0, 0.008))) for p in prof]
    mid_t = [bm.verts.new(Vector((0, y, 0.012))) for y in (0.08, 0.55)]
    mid_b = [bm.verts.new(Vector((0, y, -0.012))) for y in (0.08, 0.55)]
    n = len(prof)
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((top[i], top[j], bot[j], bot[i])))
    faces.append(bm.faces.new((top[0], top[1], mid_t[0]))); faces.append(bm.faces.new((bot[1], bot[0], mid_b[0])))
    faces.append(bm.faces.new((top[1], top[2], mid_t[1], mid_t[0]))); faces.append(bm.faces.new((bot[2], bot[1], mid_b[0], mid_b[1])))
    faces.append(bm.faces.new((top[4], top[0], mid_t[0], mid_t[1]))); faces.append(bm.faces.new((bot[0], bot[4], mid_b[1], mid_b[0])))
    faces.append(bm.faces.new((top[2], top[3], mid_t[1]))); faces.append(bm.faces.new((top[3], top[4], mid_t[1])))
    faces.append(bm.faces.new((bot[3], bot[2], mid_b[1]))); faces.append(bm.faces.new((bot[4], bot[3], mid_b[1])))
    for f in faces:
        f.material_index = 0
    box(bm, Vector((0, 0.055, 0)), (0.15, 0.022, 0.03), mat_index=1, bevel=0.006)     # Parierstange
    g = bmesh.ops.create_cone(bm, segments=8, radius1=0.016, radius2=0.017, depth=0.1, cap_ends=True)['verts']
    for v in g:
        v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co
    for f in {f for v in g for f in v.link_faces}:
        f.material_index = 2
    pm = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.026)['verts']
    for v in pm:
        v.co += Vector((0, -0.065, 0))
    for f in {f for v in pm for f in v.link_faces}:
        f.material_index = 1


def make_shield(bm):
    """Hölzerner Rundschild: Bretter, Lederrand, Metallbuckel. Vorderseite +Z."""
    disc = bmesh.ops.create_cone(bm, segments=20, radius1=0.27, radius2=0.27, depth=0.03, cap_ends=True)['verts']
    for f in {f for v in disc for f in v.link_faces}:
        f.material_index = 0
    for k in (-1, 1):                         # Brettfugen
        box(bm, Vector((k * 0.09, 0, 0.016)), (0.012, 0.5, 0.004), mat_index=3)
    rim = bmesh.ops.create_circle(bm, segments=20, radius=0.27)['verts']
    ret = bmesh.ops.extrude_edge_only(bm, edges=list({e for v in rim for e in v.link_edges}))
    for v in rim:
        v.co.z = 0.022
    for v in [e for e in ret['geom'] if isinstance(e, bmesh.types.BMVert)]:
        v.co = Vector((v.co.x * 1.06, v.co.y * 1.06, -0.022))
    for f in [e for e in ret['geom'] if isinstance(e, bmesh.types.BMFace)]:
        f.material_index = 1
    boss = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.065)['verts']
    for v in boss:
        v.co = Vector((v.co.x, v.co.y, max(v.co.z, 0) * 0.7 + 0.015))
    for f in {f for v in boss for f in v.link_faces}:
        f.material_index = 2


def make_bow(bm):
    """Einfacher Bogen: Stab entlang +Y, Wölbung nach vorne (+X), Sehne hinten. Ursprung = Griff."""
    pts, wid = [], []
    for i in range(13):
        t = i / 12 * 2 - 1
        y = t * 0.6
        x = 0.09 * (1 - t * t) - 0.02 * abs(t) ** 3
        pts.append(Vector((x - 0.09, y, 0)))
        wid.append(0.016 if abs(t) < 0.15 else 0.012 * (1 - 0.5 * abs(t)) + 0.004)
    tube(bm, pts, wid, [Vector((0, 0, 1))] * len(pts), thick=1.0, ring=6, mat_index=0)
    g = bmesh.ops.create_cone(bm, segments=6, radius1=0.02, radius2=0.02, depth=0.09, cap_ends=True)['verts']
    for v in g:
        v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co
    for f in {f for v in g for f in v.link_faces}:
        f.material_index = 1
    s0, s1 = pts[0], pts[-1]
    tube(bm, [s0, (s0 + s1) / 2 + Vector((-0.06, 0, 0)), s1], [0.003, 0.003, 0.003], [Vector((0, 0, 1))] * 3,
         thick=1.0, ring=4, mat_index=2)


def make_staff(bm):
    """Knorriger Stab mit kleinem Leuchtkristall. Achse +Y, Ursprung = Griff."""
    rnd = random.Random(4)
    pts, wid = [], []
    for i in range(10):
        t = i / 9
        y = -0.72 + 1.62 * t
        pts.append(Vector((0.012 * math.sin(t * 9) + rnd.uniform(-0.006, 0.006), y, 0.01 * math.cos(t * 7))))
        wid.append(0.022 + 0.006 * math.sin(t * 13) + (0.012 if t > 0.88 else 0))
    wid[0] = 0.016
    tube(bm, pts, wid, [Vector((0, 0, 1))] * len(pts), thick=1.0, ring=7, mat_index=0)
    top = pts[-1]
    for k in range(3):                     # Wurzelkrallen halten den Kristall
        a = 2 * math.pi * k / 3
        d = Vector((math.cos(a), 0, math.sin(a)))
        claw = [top, top + d * 0.04 + Vector((0, 0.04, 0)), top + d * 0.025 + Vector((0, 0.1, 0))]
        tube(bm, claw, [0.012, 0.009, 0.0], [Vector((0, 1, 0))] * 3, thick=1.0, ring=5, mat_index=0)
    orb = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.042)['verts']
    for v in orb:
        v.co = top + Vector((0, 0.075, 0)) + Vector((v.co.x, v.co.y * 1.3, v.co.z))
    for f in {f for v in orb for f in v.link_faces}:
        f.material_index = 1


def make_quiver(bm):
    q = bmesh.ops.create_cone(bm, segments=10, radius1=0.045, radius2=0.055, depth=0.46, cap_ends=True)['verts']
    for f in {f for v in q for f in v.link_faces}:
        f.material_index = 0
    for k in range(5):                      # Pfeile mit Federn
        x, z = (k % 3 - 1) * 0.022, (k // 3 - 0.5) * 0.024
        sh = bmesh.ops.create_cone(bm, segments=4, radius1=0.004, radius2=0.004, depth=0.12, cap_ends=True)['verts']
        for v in sh:
            v.co += Vector((x, z, 0.28))
        for f in {f for v in sh for f in v.link_faces}:
            f.material_index = 1
        fe = bmesh.ops.create_cone(bm, segments=3, radius1=0.014, radius2=0.002, depth=0.06, cap_ends=True)['verts']
        for v in fe:
            v.co += Vector((x, z, 0.33))
        for f in {f for v in fe for f in v.link_faces}:
            f.material_index = 2
    box(bm, Vector((0, 0.05, 0.1)), (0.02, 0.01, 0.3), mat_index=3)   # Riemen


def make_scabbard(bm):
    s = bmesh.ops.create_cone(bm, segments=6, radius1=0.016, radius2=0.03, depth=0.6, cap_ends=True)['verts']
    for v in s:
        v.co = Vector((v.co.x, v.co.y * 0.45, v.co.z))
    for f in {f for v in s for f in v.link_faces}:
        f.material_index = 0
    box(bm, Vector((0, 0, 0.29)), (0.07, 0.03, 0.03), mat_index=1)


def weapons(ctx):
    out = []
    for side, bone, name, fn, mats in (
            ('Right', 'RightHand', 'weapon_sword_0', make_sword, ['wood', 'wood_dark', 'leather']),
            ('Right', 'RightHand', 'weapon_staff_0', make_staff, ['wood_dark', 'orb']),
            ('Left', 'LeftHand', 'weapon_bow_0', make_bow, ['wood', 'leather', 'string'])):
        bm = bmesh.new(); fn(bm)
        ob = new_obj(name, bm, mats)
        m, palm = grip_frame(ctx, side)
        if name.startswith('weapon_sword'):
            # Klinge etwas vom Körper weg kippen (nicht quer vor den Bauch)
            sgn = 1 if palm.dot(Vector(m.col[2][:3])) > 0 else -1
            m = m @ Matrix.Rotation(D(-24 * sgn), 4, 'X')
        attach(ctx, ob, bone, m)
        out.append(ob)
    # Schild am linken Unterarm, Vorderseite nach außen (Handrücken-Seite)
    bm = bmesh.new(); make_shield(bm)
    ob = new_obj('weapon_shield_0', bm, ['wood', 'leather', 'metal', 'wood_dark'])
    fa = ctx.bone('LeftForeArm')
    m, palm = grip_frame(ctx, 'Left')
    out_dir = -palm
    along = (fa.tail_local - fa.head_local).normalized()
    c = fa.head_local.lerp(fa.tail_local, 0.6) + out_dir * 0.075
    z = out_dir
    y = (along - z * along.dot(z)).normalized()
    x = y.cross(z)
    w = Matrix.Identity(4)
    w.col[0][:3], w.col[1][:3], w.col[2][:3], w.col[3][:3] = x, y, z, c
    attach(ctx, ob, 'LeftForeArm', w)
    out.append(ob)
    # Köcher auf dem Rücken (schräg), Schwertscheide an der linken Hüfte
    bm = bmesh.new(); make_quiver(bm)
    ob = new_obj('quiver_0', bm, ['leather', 'wood', 'feather', 'leather_dark'])
    s2 = ctx.bone('Spine2').head_local
    hit = ctx.bvh_all.ray_cast(Vector((0.03, 0.6, s2.z)), Vector((0, -1, 0)), 1)
    back = hit[0].y if hit[0] is not None else s2.y + 0.12
    w = Matrix.Translation((0.03, back + 0.06, s2.z + 0.04)) @ Matrix.Rotation(D(-28), 4, 'Y')
    attach(ctx, ob, 'Spine2', w)
    out.append(ob)
    bm = bmesh.new(); make_scabbard(bm)
    ob = new_obj('scabbard_0', bm, ['leather', 'wood_dark'])
    zh = ctx.zh
    w = Matrix.Translation((0.17, ctx.cy - 0.02, zh['waist'] - 0.26)) @ Matrix.Rotation(D(-14), 4, 'Y') \
        @ Matrix.Rotation(D(18), 4, 'X')
    attach(ctx, ob, 'Hips', w)
    out.append(ob)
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
def build_hero(g):
    spec = GENDERS[g]
    o = {**B.BODY_DEFAULT, **spec['body']}
    HS, HOP, TS = B.boot_mpfb()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = B.FPS
    if 'cupsize' in o:
        _set = HOP.set_value
        orig_mb = B.make_body

        def mb(HS_, HOP_, TS_, oo):
            return orig_mb(HS_, _CupHOP(HOP_, oo['cupsize']), TS_, oo)
        body, rig, eyes = mb(HS, HOP, TS, o)
    else:
        body, rig, eyes = B.make_body(HS, HOP, TS, o)
    eyes = B.stylize(body, rig, eyes, o)
    B.paint_zones(body, rig)
    B.decimate_regions(body, 4800 if g == 'm' else 4600, eyes)
    B.blink_key(body)
    bvh, head_bm = B.surface(body)
    bm = bmesh.new()
    B.make_brows(bvh, eyes, bm, {'brow_lift': 0.15 if g == 'w' else 0})
    brows = new_obj('brows', bm, ['hair'])
    skin_to(brows, rig, [{P + 'Head': 1.0}] * len(brows.data.vertices))
    eye_ob = B.make_eyes(rig, eyes, {'eye_r': 0.97})
    ctx = Ctx(body, rig, eyes)
    parts = [eye_ob, brows]
    parts += base_parts(ctx)
    for name, fn in OUTFITS.items():
        parts.append(fn(ctx))
    for style in spec['hairs']:
        parts.append(hair_variant(ctx, bvh, head_bm, style))
    parts += weapons(ctx)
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


def show(parts, keep):
    for p in parts:
        hide = not any(p.name == k or p.name.startswith(k) for k in keep)
        p.hide_render = hide


if __name__ == '__main__':
    args = sys.argv[1:]
    g = args[0] if args and args[0] in GENDERS else 'm'
    rig, parts = build_hero(g)
    out = os.path.join(B.OUT, f'held_{g}.glb')
    B.export(rig, out)
    print('exportiert:', out)
    if '--blend' in args:
        bpy.ops.wm.save_as_mainfile(filepath=args[args.index('--blend') + 1])
    if '--render' in args:
        folder = args[args.index('--render') + 1]
        os.makedirs(folder, exist_ok=True)
        looks = {
            'knight': (['body_head', 'body_hand', 'body_thigh', 'body_shin', 'body_foot', 'eyes', 'brows',
                        'base_boots', 'outfit_knight', 'hair_kurz' if g == 'm' else 'hair_zopf',
                        'weapon_sword_0', 'weapon_shield_0', 'scabbard_0'], 'Idle_Sword'),
            'sorceress': (['body_head', 'body_hand', 'body_foot', 'eyes', 'brows', 'outfit_sorceress',
                           'hair_lang' if g == 'w' else 'hair_wuschel', 'weapon_staff_0'], 'Idle_Staff'),
            'ranger': (['body_head', 'body_hand', 'body_upperarm', 'body_forearm', 'body_thigh', 'body_shin',
                        'body_foot', 'eyes', 'brows', 'base_boots', 'base_cuffs', 'outfit_ranger',
                        'weapon_bow_0', 'quiver_0'], 'Idle_Bow'),
            'druid': (['body_head', 'body_hand', 'body_upperarm', 'body_forearm', 'body_shin', 'body_foot', 'eyes',
                       'brows', 'base_boots', 'base_cuffs', 'outfit_druid',
                       'hair_dutt' if g == 'w' else 'hair_lang', 'weapon_staff_0'], 'Idle_Staff'),
        }
        B.toon_preview()
        only = os.environ.get('HERO_CLASSES')
        for cls, (keep, act) in looks.items():
            if only and cls not in only.split(','):
                continue
            show(parts, keep)
            for k, v in PREVIEW[cls].items():
                tint(k, v)
            shots = [(f'{g}_{cls}_{nm}', act, 0, a, 2.3) for a, nm in ((0, 'vorne'), (35, 'dreiviertel'), (160, 'hinten'))]
            B.render_views(rig, folder, shots)
