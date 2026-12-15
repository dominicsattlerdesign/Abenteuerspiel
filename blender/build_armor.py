"""
Rüstungen in vier Stufen (Gewöhnlich, Magisch, Selten, Legendär) für Held und Heldin.

Wird von build_heroes.py aufgerufen (build_all). Alle Teile sind gehäutete Netze auf dem
gemeinsamen Mixamo-Skelett und heißen

  armor_body_<klasse>_<stufe>    Körperrüstung je Klasse (Stufe 0 = Startkleidung)
  armor_helm_<klasse>_<stufe>    Kopf: Ritter Helme, Zauberin Hüte/Kapuzen, Waldläufer Kapuzen,
                                 Druide Kränze/Kronen
  armor_gloves_<plate|soft>_<stufe>   Handschuhe (Ritter: plate, sonst soft)
  armor_boots_<plate|soft>_<stufe>    Stiefel

Welche Körperzonen und Haare ein Teil verdeckt, steht im Spiel in src/data/heroes.js (ARMOR).
Material „glowtrim“ = leuchtende Goldborte legendärer Teile.
"""
import math
import re
import bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree  # noqa: F401

import build_human as B
from build_human import P, D, tube, box

H = None   # build_heroes (wird gesetzt, bevor build_all läuft)

B.COLORS.update({
    'mail': 0x7f8996, 'gold': 0xe6b53a, 'glowtrim': 0xffd25a, 'flower': 0xf28cb8, 'cloak': 0x3d3f8c,
    'bark': 0x6b4a2e, 'steel_dark': 0x6c7480,
})

import itemkit as K  # noqa: E402
B.COLORS.update(K.COLORS)
B.COLORS['glowtrim'] = 0xc9a24e

# Rollen-Namen im Bau-Code → gedämpfte Farbe aus ITEM_PALETTE (palette.js), je Klasse und Stufe
ROLE = {'metal': 'steel', 'mail': 'iron', 'steel_dark': 'iron', 'leather': 'leatherSaddle',
        'leather_dark': 'leatherChestnut', 'buckle': 'brass', 'trim': 'brass', 'gold': 'oldGold',
        'cloth_light': 'linen', 'bark': 'woodWalnut', 'flower': 'blossom', 'leaf': 'moss', 'leaf_dark': 'mossDark',
        'wood': 'woodOak', 'feather': 'feather', 'glowtrim': 'glowtrim', 'orb': 'orb'}
CLASS_ROLE = {
    'knight':    [dict(cloth='linen', cloth_light='wool', buckle='iron'), dict(cloth='wine', leather='leatherNut'),
                  dict(cloth='wine', leather='leatherNut'), dict(cloth='wine', trim='oldGold', cloak='wine')],
    'sorceress': [dict(cloth='linen', cloak='wool', trim='leatherNut'), dict(cloth='dove', cloak='dove'),
                  dict(cloth='night', cloak='night', trim='brass'), dict(cloth='plum', cloak='plum', trim='oldGold')],
    'ranger':    [dict(cloth='moss', trim='leatherNut'), dict(cloth='moss', trim='iron', leather='leatherNut'),
                  dict(cloth='mossDark', trim='bronze', leather='leatherNut'),
                  dict(cloth='moss', trim='oldGold', leather='leatherChestnut')],
    'druid':     [dict(cloth='wool', trim='hemp'), dict(cloth='wool', cloak='furLight', trim='hemp'),
                  dict(cloth='woodWeathered', trim='bronze'), dict(cloth='moss', trim='oldGold', cloak='mossDark')],
}


def finish(ctx, name, bm, names):
    """Wie H.finish, aber die Rollen-Materialien bekommen die Farben der Klasse und Stufe."""
    m = re.match(r'armor_\w+?_(knight|sorceress|ranger|druid)_(\d)', name)
    tab = dict(ROLE)
    if m:
        tab.update(CLASS_ROLE[m.group(1)][int(m.group(2))])
    return H.finish(ctx, name, bm, [tab.get(n, n) for n in names])


TIERS = 4
CLASSES = ['knight', 'sorceress', 'ranger', 'druid']
FAMILIES = ['plate', 'soft']   # Handschuhe/Stiefel: Ritter → plate, alle anderen → soft


class Mats:
    """Materialliste eines Teils: M('metal') → Index (wird bei Bedarf angehängt)."""
    def __init__(self, *names):
        self.names = []
        for n in names:
            self(n)

    def __call__(self, n):
        if n not in self.names:
            self.names.append(n)
        return self.names.index(n)


def new_bm():
    bm = bmesh.new()
    H.WT[id(bm)] = []
    return bm


def weights(bm):
    return H.WT.setdefault(id(bm), [])


def fill(bm, bone, w=None):
    """Alle noch ungewichteten Vertices starr an einen Knochen."""
    H.rigid(bm, len(weights(bm)), bone, w)


def near(ctx, bm):
    """Alle noch ungewichteten Vertices: Gewichte vom nächsten Körperpunkt."""
    H.add_weights_near(ctx, bm, len(weights(bm)))


def head_info(ctx):
    eye_z = sum(c.z for c, r in ctx.eyes) / 2
    eye_y = sum(c.y for c, r in ctx.eyes) / 2
    ctr = Vector((0, eye_y + 0.085, eye_z - 0.01))
    if not hasattr(ctx, '_head_bvh'):
        ctx._head_bvh = H.part_bvh(ctx.body, [P + 'Head', P + 'Neck'], ctx.W)
        # Ausdehnung des Kopfes (für Helme)
        def ext(d):
            hit = ctx._head_bvh.ray_cast(ctr, d, 0.5)
            return (hit[0] - ctr).length if hit[0] is not None else 0.12
        ctx._head_ext = dict(x=ext(Vector((1, 0, 0))), front=ext(Vector((0, -1, 0))), back=ext(Vector((0, 1, 0))),
                             top=ext(Vector((0, 0, 1))))
    return eye_z, eye_y, ctr, ctx._head_bvh, ctx._head_ext


# ---------------------------------------------------------------------------
#  Bausteine
# ---------------------------------------------------------------------------
def head_shell(ctx, bm, mi, offset=0.035, lats=None, lons=28, window=None, cut=None, radius=None,
               face_mi=None, neck_lat=-62):
    """Schale um den Kopf aus Strahlen vom Kopfmittelpunkt.
    window: (EX, EZ0, EZU, EZD) ovales Gesichtsfenster mit glatter Kante
    cut(d): Richtung wegschneiden (eckige Kante, z. B. T-Visier)
    radius(d, r): eigener Abstand statt Kopfoberfläche + offset
    face_mi(d_mittel): Material je Fläche (Sehschlitz, Borten) oder None
    Gibt (grid, lats) zurück."""
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    lats = lats or [-62, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90]
    n0 = len(bm.verts)

    def rho(d):
        if not window or d.y >= 0:
            return 9
        EX, EZ0, EZU, EZD = window
        fz = (d.z - EZ0) / (EZU if d.z > EZ0 else EZD)
        return math.sqrt((d.x / EX) ** 2 + fz * fz)

    def place(d):
        hit = bvh.ray_cast(ctr, d, 0.4)
        r = (hit[0] - ctr).length if hit[0] is not None else 0.12
        if radius:
            return ctr + d * max(r + 0.012, radius(d, r))
        extra = 0.012 * max(0, -d.y) + 0.01 * max(0, -d.z)
        return ctr + d * (r + offset + extra)

    dirs, inside = [], []
    for la in lats:
        row = []
        for j in range(lons):
            lo = 2 * math.pi * j / lons
            c = math.cos(D(la))
            row.append(Vector((math.sin(lo) * c, -math.cos(lo) * c, math.sin(D(la)))))
        dirs.append(row)
        inside.append([rho(d) < 1 or bool(cut and cut(d)) for d in row])
    grid = []
    for row, ins in zip(dirs, inside):
        out = []
        for d, i in zip(row, ins):
            if i and rho(d) < 1:   # auf den Fensterrand schieben → glatte Kante
                EX, EZ0, EZU, EZD = window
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
            ins = [inside[i][j], inside[i][k], inside[i + 1][j], inside[i + 1][k]]
            if cut and any(ins) and any(cut(dd) for dd in (dirs[i][j], dirs[i][k], dirs[i + 1][j], dirs[i + 1][k])):
                continue
            if sum(ins) >= 3:
                continue
            f = bm.faces.new((grid[i][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]))
            f.material_index = mi
            if face_mi:
                dm = (dirs[i][j] + dirs[i][k] + dirs[i + 1][j] + dirs[i + 1][k]).normalized()
                m = face_mi(dm, (lats[i] + lats[i + 1]) / 2)
                if m is not None:
                    f.material_index = m
    ww = weights(bm)
    lo = lats[0]
    for la in lats:
        t = min(1, max(0, (la - lo) / 40)) if lo < -20 else 1
        w = {P + 'Head': t, P + 'Neck': 1 - t} if t < 1 else {P + 'Head': 1.0}
        ww.extend([w] * lons)
    return grid, lats


def superellipsoid(a, b_front, b_back, c_top, c_bot, e=3.0):
    """Abstandsfunktion für glatte Helmformen (eckiger je größer e)."""
    def f(d, r):
        b = b_front if d.y < 0 else b_back
        c = c_top if d.z > 0 else c_bot
        s = (abs(d.x) / a) ** e + (abs(d.y) / b) ** e + (abs(d.z) / c) ** e
        return 1.0 / (s ** (1.0 / e))
    return f


def flat_poly(bm, pts, n, mi):
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    f.normal_update()
    if f.normal.dot(n) < 0:
        f.normal_flip()
    f.material_index = mi
    return f


def emblem(bm, c, n, up, size, kind, mi, mi2=None):
    """Freundliche Wappenzeichen: Sonne, Stern, Mond, Eichenblatt, Fuchs."""
    n = n.normalized()
    side = up.cross(n).normalized()
    up = n.cross(side).normalized()
    at = lambda u, v, h=0.0: c + side * (u * size) + up * (v * size) + n * h  # noqa: E731
    if kind == 'sun':
        flat_poly(bm, [at(math.cos(a) * 0.5, math.sin(a) * 0.5, 0.003) for a in
                       (2 * math.pi * k / 12 for k in range(12))], n, mi)
        for k in range(10):
            a = 2 * math.pi * k / 10
            a1, a2 = a - 0.16, a + 0.16
            flat_poly(bm, [at(math.cos(a1) * 0.58, math.sin(a1) * 0.58), at(math.cos(a) * 1.0, math.sin(a) * 1.0),
                           at(math.cos(a2) * 0.58, math.sin(a2) * 0.58)], n, mi)
        if mi2 is not None:   # Gesicht der Sonne: zwei Augen
            for x in (-0.17, 0.17):
                flat_poly(bm, [at(x - 0.05, 0.08, 0.006), at(x + 0.05, 0.08, 0.006), at(x + 0.05, 0.16, 0.006),
                               at(x - 0.05, 0.16, 0.006)], n, mi2)
    elif kind == 'star':
        flat_poly(bm, [at(math.sin(a) * (1 if k % 2 == 0 else 0.45), math.cos(a) * (1 if k % 2 == 0 else 0.45))
                       for k, a in ((k, 2 * math.pi * k / 10) for k in range(10))], n, mi)
    elif kind == 'moon':
        outer = [at(math.cos(a), math.sin(a)) for a in (D(70 + 220 * k / 10) for k in range(11))]
        inner = [at(0.35 + math.cos(a) * 0.75, math.sin(a) * 0.75) for a in (D(250 - 140 * k / 8) for k in range(9))]
        flat_poly(bm, outer + inner[1:-1], n, mi)
    elif kind == 'oak':
        pts = []
        for k in range(15):
            t = k / 14
            w = 0.38 * math.sin(math.pi * t) * (1 + 0.25 * math.sin(t * math.pi * 6))
            pts.append(at(w, -1 + 2 * t))
        for k in range(13, 0, -1):
            t = k / 14
            w = 0.38 * math.sin(math.pi * t) * (1 + 0.25 * math.sin(t * math.pi * 6))
            pts.append(at(-w, -1 + 2 * t))
        flat_poly(bm, pts, n, mi)
    elif kind == 'fox':
        flat_poly(bm, [at(-0.7, 0.5), at(0.7, 0.5), at(0, -0.8)], n, mi)
        flat_poly(bm, [at(-0.7, 0.5, 0.002), at(-0.35, 0.5, 0.002), at(-0.55, 1.0, 0.002)], n, mi)
        flat_poly(bm, [at(0.35, 0.5, 0.002), at(0.7, 0.5, 0.002), at(0.55, 1.0, 0.002)], n, mi)
        if mi2 is not None:
            flat_poly(bm, [at(-0.1, -0.62, 0.004), at(0.1, -0.62, 0.004), at(0, -0.8, 0.004)], n, mi2)


def surf(ctx, x, z, back=False, off=0.0):
    """Punkt auf der Körperoberfläche vorne/hinten bei (x, z)."""
    o = Vector((x, 0.7 if back else -0.7, z))
    hit = ctx.bvh_all.ray_cast(o, Vector((0, -1 if back else 1, 0)), 1.4)
    if hit[0] is None:
        return None
    n = Vector((0, 1 if back else -1, 0))
    return hit[0] + n * off, n


def dome(bm, c, axis, r, lat_lo, lat_hi, steps, lons, mi, rx=1.0):
    """Kugelkappe um `axis` (lat in Grad, 90 = Pol). rx streckt quer. Gibt Ringe zurück."""
    axis = axis.normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u).normalized()
    rings = []
    for i in range(steps + 1):
        la = D(lat_lo + (lat_hi - lat_lo) * i / steps)
        if abs(la - math.pi / 2) < 1e-4:
            rings.append([bm.verts.new(c + axis * r)])
            continue
        rings.append([bm.verts.new(c + axis * (math.sin(la) * r) + (u * math.cos(a) * rx + v * math.sin(a)) *
                                   (math.cos(la) * r)) for a in (2 * math.pi * k / lons for k in range(lons))])
    faces = []
    for a, b in zip(rings, rings[1:]):
        for k in range(len(a)):
            n = (k + 1) % len(a)
            if len(b) == 1:
                faces.append(bm.faces.new((a[k], a[n], b[0])))
            else:
                faces.append(bm.faces.new((a[k], a[n], b[n], b[k])))
    for f in faces:
        f.material_index = mi
    return rings, faces


def pauldron(ctx, bm, side, mi, r=0.085, lames=3, trim=None, flare=1.0):
    """Schulterstück aus mehreren Lamellen, die nach unten breiter werden."""
    arm = ctx.bone(side + 'Arm')
    sx = 1 if side == 'Left' else -1
    axis = Vector((0.6 * sx, 0.0, 1.0)).normalized()
    c = arm.head_local + Vector((0.012 * sx, 0.0, -0.005))
    n0 = len(bm.verts)
    bands = [(-22 + k * (112 / lames), 90 if k == lames - 1 else -22 + (k + 1) * (112 / lames) + 6)
             for k in range(lames)]
    for k, (lo, hi) in enumerate(bands):
        rr = r * (1 + 0.07 * (lames - 1 - k) * flare)
        rings, faces = dome(bm, c, axis, rr, lo, min(90, hi), 2, 14, mi, rx=1.12)
        if trim is not None and k == 0:
            for f in faces[:14]:
                f.material_index = trim
    fill(bm, side + 'Arm', {P + side + 'Arm': 0.55, P + side + 'Shoulder': 0.45})


def rivets(bm, pts, mi, s=0.009):
    for p in pts:
        box(bm, p, (s, s, s), mat_index=mi)


def tabard(ctx, bm, mi, z_bot, hem=None, half_w=0.11, off=0.03, back=True, rows=8, cols=4, top=None):
    """Wappenrock: Stoffbahn vorne (und hinten) von der Brust bis z_bot, unten frei hängend."""
    waist = ctx.zh['waist']
    top = top if top is not None else ctx.bone('Neck').head_local.z - 0.05
    ww = weights(bm)
    for sgn in ((-1, 1) if back else (-1,)):
        grid = []
        y_waist = {}
        for i in range(rows + 1):
            t = i / rows
            z = top + (z_bot - top) * t
            row = []
            for j in range(cols + 1):
                u = 2 * j / cols - 1
                x = u * half_w * (1 + 0.3 * max(0, waist - z) / 0.4)
                if z >= waist - 0.02 or j not in y_waist:
                    hit = ctx.bvh_all.ray_cast(Vector((x, sgn * 0.7, z)), Vector((0, -sgn, 0)), 1.4)
                    y = (hit[0].y if hit[0] is not None else ctx.cy + sgn * 0.12) + sgn * off
                    if z >= waist - 0.02:
                        y_waist[j] = y
                else:
                    y = y_waist[j] + sgn * 0.04 * (waist - z) / 0.3
                if z < waist - 0.02:
                    y = (y_waist[j] if j in y_waist else y) + sgn * (0.012 + 0.04 * (waist - z) / 0.3)
                p = Vector((x, y, z))
                row.append(bm.verts.new(p))
                if z >= waist:
                    _, vi, _ = ctx._kd.find(p)
                    ws = sorted(((k, a) for k, a in ctx.W[vi].items() if k.startswith(P)), key=lambda q: -q[1])[:4]
                    tot = sum(a for _, a in ws) or 1
                    ww.append({k: a / tot for k, a in ws})
                else:
                    leg = min(1, (waist - z) / 0.35) * 0.6
                    ww.append({P + 'Hips': 1 - leg, P + 'LeftUpLeg': leg / 2, P + 'RightUpLeg': leg / 2})
            grid.append(row)
        for i in range(rows):
            for j in range(cols):
                f = bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
                f.material_index = hem if (hem is not None and i == rows - 1) else mi


def cape_emblem(ctx, bm, z, kind, mi, size=0.09, mi2=None):
    """Wappen hinten auf dem Umhang."""
    hit = ctx.bvh_all.ray_cast(Vector((0, 0.7, z)), Vector((0, -1, 0)), 1.4)
    y = (hit[0].y if hit[0] is not None else ctx.cy + 0.15) + 0.045
    n0 = len(bm.verts)
    emblem(bm, Vector((0, y, z)), Vector((0, 1, 0)), Vector((0, 0, 1)), size, kind, mi, mi2)
    fill(bm, 'Spine2', {P + 'Spine2': 0.7, P + 'Spine': 0.3})


def chest_emblem(ctx, bm, z, kind, mi, off=0.03, size=0.06, mi2=None):
    s = surf(ctx, 0.0, z, off=off)
    if not s:
        return
    n0 = len(bm.verts)
    emblem(bm, s[0], s[1], Vector((0, 0, 1)), size, kind, mi, mi2)
    near(ctx, bm)


def chest_rivets(ctx, bm, mi, zs, xs, off):
    n0 = len(bm.verts)
    pts = []
    for z in zs:
        for x in xs:
            s = surf(ctx, x, z, off=off)
            if s:
                pts.append(s[0])
    rivets(bm, pts, mi)
    near(ctx, bm)


def leaf_ring(ctx, bm, mi, count=14, size=0.05, extra=0.012, z_add=0.085, alt=None, flowers=None):
    """Kranz aus Blättern um den Kopf (optional mit Blüten)."""
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    n0 = len(bm.verts)
    hb = ctx.bone('Head')
    cz = eye_z + z_add
    center = Vector((0, hb.head_local.y + 0.015, cz))
    for k in range(count):
        a = 2 * math.pi * k / count
        d = Vector((math.sin(a), -math.cos(a), 0.0))
        hit = ctx.bvh_all.ray_cast(center + d * 0.4, -d, 0.5)
        p = (hit[0] if hit[0] is not None else center + d * 0.11) + d * extra
        H.leaf(bm, p, d, Vector((0, 0, 1)).cross(d).normalized(), size,
               (alt if (alt is not None and k % 2) else mi))
        if flowers and k % 3 == 0:
            flower(bm, p + d * 0.012 + Vector((0, 0, 0.012)), d, 0.026, flowers[0], flowers[1])
    fill(bm, 'Head')


def flower(bm, c, n, size, petal, center):
    n = n.normalized()
    u = n.orthogonal().normalized()
    v = n.cross(u)
    for k in range(5):
        a = 2 * math.pi * k / 5
        d = u * math.cos(a) + v * math.sin(a)
        e = u * math.cos(a + 0.6) + v * math.sin(a + 0.6)
        flat_poly(bm, [c, c + d * size + n * 0.002, c + (d + e).normalized() * size * 1.1, c + e * size * 0.4], n, petal)
    flat_poly(bm, [c + n * 0.004 + (u * math.cos(a) + v * math.sin(a)) * size * 0.3
                   for a in (2 * math.pi * k / 6 for k in range(6))], n, center)


def circlet(ctx, bm, mi, gem=None, z_add=0.075, extra=0.016, crown=0, crown_mi=None):
    """Stirnreif (optional mit Edelstein vorne und Zacken)."""
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    n0 = len(bm.verts)
    hb = ctx.bone('Head')
    cz = eye_z + z_add
    center = Vector((0, hb.head_local.y + 0.015, cz))
    pts, nr = [], []
    segs = 20
    for k in range(segs + 1):
        a = 2 * math.pi * k / segs
        d = Vector((math.sin(a), -math.cos(a), 0.0))
        hit = ctx.bvh_all.ray_cast(center + d * 0.4, -d, 0.5)
        p = (hit[0] if hit[0] is not None else center + d * 0.11) + d * extra
        pts.append(p); nr.append(d)
    tube(bm, pts, [0.011] * len(pts), nr, thick=0.6, ring=5, mat_index=mi)
    if crown:
        for k in range(crown):
            i = int(len(pts) * k / crown)
            p, d = pts[i], nr[i]
            side = Vector((0, 0, 1)).cross(d).normalized()
            flat_poly(bm, [p - side * 0.02, p + side * 0.02, p + Vector((0, 0, 0.05)) + d * 0.004], d,
                      crown_mi if crown_mi is not None else mi)
    if gem is not None:
        p, d = pts[0], nr[0]
        g = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.018)['verts']
        for v in g:
            v.co = p + d * 0.012 + Vector((v.co.x, v.co.y * 0.6, v.co.z * 1.3))
        for f in {f for v in g for f in v.link_faces}:
            f.material_index = gem
    fill(bm, 'Head')


def plume(bm, start, mi, length=0.28, width=0.04, up=0.12):
    pts = [start + Vector((0, length * t, up * math.sin(t * math.pi * 0.8) - 0.12 * t * t)) for t in
           (i / 6 for i in range(7))]
    ws = [width * (0.7 + 0.5 * math.sin(math.pi * t)) * (1 - t * 0.6) for t in (i / 6 for i in range(7))]
    ws[-1] = 0.0
    tube(bm, pts, ws, [Vector((1, 0, 0))] * len(pts), thick=0.35, ring=6, mat_index=mi)


def tip(bm, ctx, mi):
    """Zipfel hinten an der Kapuze."""
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    hb = ctx.bone('Head')
    top = Vector((0, hb.head_local.y + 0.1, eye_z + 0.04))
    pts = [top + Vector((0, 0.03 * i, -0.04 * i * i)) for i in range(5)]
    tube(bm, pts, [0.06, 0.05, 0.035, 0.02, 0.0], [Vector((0, 1, 0.3)).normalized()] * 5, thick=0.6, ring=6,
         mat_index=mi)


HOOD_WINDOW = (0.62, -0.1, 0.62, 0.55)


def wizard_hat(ctx, bm, mi, band=None, height=0.34, brim=0.2, bend=0.1, star=None, tall=1.0):
    """Spitzer Zauberhut: Krempe und gebogene Spitze (sitzt über den Haaren)."""
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    n0 = len(bm.verts)
    base_r = ext['x'] + 0.045
    c0 = Vector((0, ctr.y + 0.01, eye_z + 0.095))
    tilt = Matrix.Rotation(D(-8), 3, 'X')
    segs = 16
    # Krempe (leicht hängend)
    inner = [c0 + tilt @ Vector((math.sin(a) * base_r, -math.cos(a) * base_r * 1.08, 0))
             for a in (2 * math.pi * k / segs for k in range(segs))]
    outer = [c0 + tilt @ Vector((math.sin(a) * brim, -math.cos(a) * brim * 1.05, -0.025))
             for a in (2 * math.pi * k / segs for k in range(segs))]
    vi = [bm.verts.new(p) for p in inner]
    vo = [bm.verts.new(p) for p in outer]
    for k in range(segs):
        n = (k + 1) % segs
        f = bm.faces.new((vi[k], vi[n], vo[n], vo[k])); f.material_index = mi
    # Kegel
    rings = [vi]
    steps = 6
    for i in range(1, steps + 1):
        t = i / steps
        r = base_r * (1 - t) ** 1.15
        off = Vector((0, bend * t ** 2, height * tall * t))
        if i == steps:
            rings.append([bm.verts.new(c0 + tilt @ off)])
            continue
        rings.append([bm.verts.new(c0 + tilt @ (off + Vector((math.sin(a) * r, -math.cos(a) * r * 1.08, 0))))
                      for a in (2 * math.pi * k / segs for k in range(segs))])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for k in range(segs):
            n = (k + 1) % segs
            f = bm.faces.new((a[k], a[n], b[0])) if len(b) == 1 else bm.faces.new((a[k], a[n], b[n], b[k]))
            f.material_index = band if (band is not None and i == 0) else mi
    if star is not None:
        kind, smi, size = star
        p = c0 + tilt @ Vector((0, -base_r * 0.92, 0.06))
        emblem(bm, p + Vector((0, -0.012, 0)), Vector((0, -1, 0.25)), Vector((0, 0, 1)), size, kind, smi)
    fill(bm, 'Head')


# ---------------------------------------------------------------------------
#  Helme / Kopfbedeckungen
# ---------------------------------------------------------------------------
def helm_knight(ctx, t):
    bm = new_bm(); M = Mats()
    eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
    a, bf, bb, ct = ext['x'] + 0.035, ext['front'] + 0.04, ext['back'] + 0.035, ext['top'] + 0.035
    if t == 0:   # Lederkappe mit Naht
        lea = M('leather')
        head_shell(ctx, bm, lea, offset=0.022, lats=[-20, -5, 10, 25, 40, 55, 70, 90],
                   cut=lambda d: d.y < -0.25 and d.z < 0.42)
        n0 = len(bm.verts)
        arc = []
        for k in range(9):
            a_ = D(25 + 140 * k / 8)
            d = Vector((0, -math.cos(a_), math.sin(a_)))
            hit = bvh.ray_cast(ctr, d, 0.4)
            r = (hit[0] - ctr).length if hit[0] is not None else 0.12
            arc.append(ctr + d * (r + 0.03))
        tube(bm, arc, [0.012] * 9, [Vector((0, 0, 1))] * 9, thick=0.5, ring=4, mat_index=M('leather_dark'))
        fill(bm, 'Head')
    elif t == 1:  # Kettenhaube + Nasalhelm
        mail = M('mail'); met = M('metal')
        head_shell(ctx, bm, mail, offset=0.03, window=(0.58, -0.12, 0.55, 0.52))
        n0 = len(bm.verts)
        head_shell(ctx, bm, met, lats=[12, 25, 40, 55, 70, 90], lons=20,
                   radius=superellipsoid(a + 0.01, bf + 0.01, bb + 0.01, ct + 0.02, 0.2, e=2.2))
        # Nasenschutz
        p = ctr + Vector((0, -(bf + 0.015), 0.03))
        box(bm, p, (0.022, 0.012, 0.09), mat_index=met)
        rivets(bm, [ctr + Vector((math.sin(D(x)) * (a + 0.02), -math.cos(D(x)) * (bf + 0.02), 0.035))
                    for x in range(-150, 181, 30)], M('steel_dark'), s=0.008)
        fill(bm, 'Head')
    elif t == 2:  # Barbuta mit Y-Öffnung, Kamm und Nieten
        met = M('metal')

        def cut(d):
            return d.y < -0.2 and ((abs(d.x) < 0.2 and -0.62 < d.z < 0.2) or (abs(d.x) < 0.48 and 0.02 < d.z < 0.2))
        head_shell(ctx, bm, met, lats=[-58, -45, -30, -15, 0, 10, 20, 35, 50, 65, 80, 90], lons=32, cut=cut,
                   radius=superellipsoid(a + 0.008, bf, bb, ct + 0.01, 0.24, e=2.4))
        n0 = len(bm.verts)
        arc = []
        for k in range(9):
            a_ = D(35 + 120 * k / 8)
            d = Vector((0, -math.cos(a_), math.sin(a_)))
            arc.append(ctr + d * (superellipsoid(a + 0.008, bf, bb, ct + 0.01, 0.24, e=2.4)(d, 0) + 0.012))
        tube(bm, arc, [0.016] * 9, [Vector((1, 0, 0))] * 9, thick=0.35, ring=4, mat_index=met)
        rivets(bm, [ctr + Vector((math.sin(D(x)) * (a + 0.012), -math.cos(D(x)) * (bf + 0.004) if abs(x) < 90 else
                                  -math.cos(D(x)) * (bb + 0.004), -0.03)) for x in range(-150, 181, 30)],
               M('trim'), s=0.008)
        fill(bm, 'Head')
    else:        # Topfhelm mit Sehschlitz, Goldkreuz, Krone und Federbusch
        met = M('metal'); dark = M('steel_dark'); gold = M('glowtrim')

        def fm(d, la):
            if d.y < -0.35 and -4 < la < 10 and abs(d.x) < 0.75:
                return dark
            if d.y < -0.6 and abs(d.x) < 0.1 and la < -4:
                return gold
            if d.y < -0.3 and 10 < la < 18:
                return gold
            return None
        head_shell(ctx, bm, met, lats=[-60, -45, -30, -15, -4, 3, 10, 18, 32, 48, 64, 78, 90], lons=28,
                   radius=superellipsoid(a + 0.012, bf + 0.012, bb + 0.01, ct + 0.025, 0.26, e=3.2), face_mi=fm)
        n0 = len(bm.verts)
        top = ctr + Vector((0, 0, ct + 0.03))
        # kleine Krone
        ring = []
        for k in range(10):
            ang = 2 * math.pi * k / 10
            d = Vector((math.sin(ang), -math.cos(ang), 0))
            ring.append((top + d * 0.06 + Vector((0, 0, -0.012)), d))
        for p, d in ring:
            side = Vector((0, 0, 1)).cross(d).normalized()
            flat_poly(bm, [p - side * 0.02, p + side * 0.02, p + Vector((0, 0, 0.045))], d, gold)
        plume(bm, top + Vector((0, 0.0, 0.01)), M('cloth'), length=0.3, width=0.045, up=0.14)
        fill(bm, 'Head')
    return finish(ctx, f'armor_helm_knight_{t}', bm, M.names)


def helm_sorceress(ctx, t):
    bm = new_bm(); M = Mats()
    if t == 0:
        wizard_hat(ctx, bm, M('cloth'), band=M('cloth_light'))
    elif t == 1:
        wizard_hat(ctx, bm, M('cloth'), band=M('trim'), star=('star', M('trim'), 0.035), height=0.36)
    elif t == 2:   # Kapuze mit Stirnreif und Edelstein
        cl = M('cloth')
        head_shell(ctx, bm, cl, offset=0.035, window=HOOD_WINDOW)
        tip(bm, ctx, cl)
        fill(bm, 'Head')
        circlet(ctx, bm, M('trim'), gem=M('orb'), z_add=0.07, extra=0.05)
    else:          # hoher Sternenhut mit Goldkrempe, Mond und Sternen
        wizard_hat(ctx, bm, M('cloth'), band=M('glowtrim'), star=('moon', M('glowtrim'), 0.045), height=0.42,
                   brim=0.23, bend=0.14)
    return finish(ctx, f'armor_helm_sorceress_{t}', bm, M.names)


def helm_ranger(ctx, t):
    bm = new_bm(); M = Mats()
    cl = M('cloth')
    head_shell(ctx, bm, cl, offset=0.035, window=HOOD_WINDOW)
    tip(bm, ctx, cl)
    fill(bm, 'Head')
    if t >= 1:   # Lederband mit Feder
        n0 = len(bm.verts)
        circlet(ctx, bm, M('leather_dark') if t < 3 else M('glowtrim'), z_add=0.085, extra=0.05,
                gem=M('orb') if t == 3 else None)
        eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
        n1 = len(bm.verts)
        base = ctr + Vector((ext['x'] + 0.05, 0.02, 0.09))
        pts = [base + Vector((0.015 * i, 0.04 * i, 0.05 * i - 0.006 * i * i)) for i in range(6)]
        tube(bm, pts, [0.004, 0.02, 0.026, 0.024, 0.016, 0.0], [Vector((1, 0, 0))] * 6, thick=0.25, ring=4,
             mat_index=M('feather') if t < 3 else M('glowtrim'))
        fill(bm, 'Head')
    if t == 2:   # Lederkappe über der Kapuze mit Nieten
        eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
        n0 = len(bm.verts)
        head_shell(ctx, bm, M('leather_dark'), lats=[30, 45, 60, 75, 90], lons=20,
                   radius=lambda d, r: r + 0.052)
        rivets(bm, [ctr + Vector((math.sin(D(x)) * (ext['x'] + 0.05), -math.cos(D(x)) * (ext['front'] + 0.05),
                                  0.075)) for x in range(-120, 121, 40)], M('metal'), s=0.008)
        fill(bm, 'Head')
    return finish(ctx, f'armor_helm_ranger_{t}', bm, M.names)


def helm_druid(ctx, t):
    bm = new_bm(); M = Mats()
    if t == 0:
        leaf_ring(ctx, bm, M('leaf'), alt=M('leaf_dark'))
    elif t == 1:   # Blätterkranz mit kleinem Zweiggeweih
        leaf_ring(ctx, bm, M('leaf'), alt=M('leaf_dark'), count=16)
        eye_z, eye_y, ctr, bvh, ext = head_info(ctx)
        n0 = len(bm.verts)
        wd = M('wood')
        for sx in (-1, 1):
            b0 = ctr + Vector((sx * (ext['x'] - 0.01), -0.01, 0.1))
            main = [b0 + Vector((sx * 0.03 * i, 0.01 * i, 0.045 * i)) for i in range(5)]
            tube(bm, main, [0.014, 0.012, 0.01, 0.007, 0.0], [Vector((0, -1, 0))] * 5, thick=1.0, ring=4,
                 mat_index=wd)
            for at, dx in ((2, -0.035), (3, 0.04)):
                p = main[at]
                br = [p, p + Vector((sx * dx * 0.5, -0.01, 0.03)), p + Vector((sx * dx, -0.015, 0.05))]
                tube(bm, br, [0.008, 0.006, 0.0], [Vector((0, -1, 0))] * 3, thick=1.0, ring=4, mat_index=wd)
        fill(bm, 'Head')
    elif t == 2:   # Kapuze mit Blumenkranz
        cl = M('cloth')
        head_shell(ctx, bm, cl, offset=0.035, window=HOOD_WINDOW)
        fill(bm, 'Head')
        leaf_ring(ctx, bm, M('leaf'), alt=M('leaf_dark'), extra=0.05, z_add=0.08, flowers=(M('flower'), M('trim')))
    else:          # goldene Eichenkrone
        leaf_ring(ctx, bm, M('glowtrim'), alt=M('gold'), count=16, size=0.06)
        circlet(ctx, bm, M('gold'), gem=M('orb'), z_add=0.07, extra=0.02)
    return finish(ctx, f'armor_helm_druid_{t}', bm, M.names)


# ---------------------------------------------------------------------------
#  Körperrüstungen
# ---------------------------------------------------------------------------
def breastplate(ctx, bm, mi, off=0.032, top_trim=None, waist_trim=None):
    zh = ctx.zh
    arm_z = ctx.bone('LeftArm').head_local.z
    ax = ctx.bone('LeftArm').head_local.x
    H.shell(ctx, ['torso'], 0, mi, bm=bm,
            keep=lambda c, n: zh['waist'] - 0.04 < c.z < arm_z + 0.02 and abs(c.x) < ax * 0.92,
            offset_fn=lambda co, n: off + 0.016 * max(0, -n.y))
    if top_trim is not None:
        H.ring_band(ctx, bm, ['Spine1', 'Spine2'], Vector((0, ctx.cy, arm_z - 0.03)), Vector((0, 0, 1)),
                    0.022, off + 0.012, 0.012, 24, top_trim)
    if waist_trim is not None:
        H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, zh['waist'] - 0.01)), Vector((0, 0, 1)),
                    0.024, off + 0.006, 0.012, 24, waist_trim)


def vambraces(ctx, bm, mi, trim=None, width=0.14, off=0.03):
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        H.ring_band(ctx, bm, [s_ + 'ForeArm'], fa.head_local.lerp(fa.tail_local, 0.55), fa.tail_local - fa.head_local,
                    width, off, 0.014, 14, mi)
        if trim is not None:
            H.ring_band(ctx, bm, [s_ + 'ForeArm', s_ + 'Hand'], fa.head_local.lerp(fa.tail_local, 0.92),
                        fa.tail_local - fa.head_local, 0.02, off + 0.008, 0.012, 14, trim)


def body_knight(ctx, t):
    zh = ctx.zh
    bm = new_bm(); M = Mats()
    knee = ctx.bone('LeftLeg').head_local.z
    s2 = ctx.bone('Spine2').head_local
    if t == 0:   # Gambeson
        cl, li, le, bu = M('cloth'), M('cloth_light'), M('leather'), M('buckle')
        H.shell(ctx, ['torso', 'upperarm', 'forearm'], 0.018, cl, bm=bm)
        H.shell(ctx, ['hips'], 0.018, cl, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
        H.skirt(ctx, bm, zh['waist'] - 0.06, knee + 0.17, 0.05, mat_index=cl, hem_index=li, rings=4)
        H.collar(ctx, bm, li, width=0.04, thick=0.02, offset=0.016)
        H.cuffs(ctx, bm, li, offset=0.022)
        H.belt(ctx, bm, zh['waist'], le, bu, offset=0.024)
        # Steppnähte: waagrechte Wülste über Brust und Bauch
        for k in range(1, 5):
            z = zh['waist'] + (s2.z + 0.08 - zh['waist']) * k / 5
            H.ring_band(ctx, bm, ['Spine', 'Spine1', 'Spine2'], Vector((0, ctx.cy, z)), Vector((0, 0, 1)),
                        0.007, 0.021, 0.006, 24, li)
    else:
        mail = M('mail')
        H.shell(ctx, ['torso', 'upperarm', 'forearm'], 0.016, mail, bm=bm)
        H.shell(ctx, ['hips'], 0.016, mail, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
        H.skirt(ctx, bm, zh['waist'] - 0.06, knee + 0.15, 0.05, mat_index=mail, rings=3)
        if t == 1:   # Kettenhemd mit Wappenrock und Sonne
            cl = M('cloth')
            tabard(ctx, bm, cl, knee + 0.04, hem=M('cloth_light'), off=0.03)
            chest_emblem(ctx, bm, s2.z + 0.06, 'sun', M('trim'), off=0.045, size=0.06)
            H.belt(ctx, bm, zh['waist'], M('leather'), M('buckle'), offset=0.05)
            H.cuffs(ctx, bm, M('leather'), offset=0.026)
        else:        # Brustpanzer über Kette, Schulterstücke, Armschienen (Stufe 3: verziert, Umhang)
            met = M('metal')
            gold = M('trim') if t == 2 else M('glowtrim')
            cl = M('cloth')
            if t == 3:
                tabard(ctx, bm, cl, knee + 0.02, hem=gold, off=0.03, top=zh['waist'] - 0.02, rows=4)
            breastplate(ctx, bm, met, top_trim=gold if t == 3 else None, waist_trim=gold if t == 3 else None)
            H.skirt(ctx, bm, zh['waist'] - 0.03, zh['waist'] - 0.2, 0.06, mat_index=met,
                    hem_index=gold if t == 3 else met, rings=2, segs=22, top_offset=0.04)
            for s_ in ('Left', 'Right'):
                pauldron(ctx, bm, s_, met, r=0.09 if t == 2 else 0.1, lames=3, trim=gold if t == 3 else None)
            vambraces(ctx, bm, met, trim=gold if t == 3 else None)
            chest_rivets(ctx, bm, M('trim'), [s2.z + 0.1, zh['waist'] + 0.04], [-0.09, 0.09], 0.052)
            H.belt(ctx, bm, zh['waist'] - 0.035, M('leather'), M('buckle'), offset=0.062, pouch=t == 2)
            if t == 3:
                chest_emblem(ctx, bm, s2.z + 0.04, 'sun', gold, off=0.07, size=0.07, mi2=M('steel_dark'))
                H.cape(ctx, bm, knee - 0.1, mat_index=cl, width=1.12)
                cape_emblem(ctx, bm, s2.z - 0.08, 'sun', gold, size=0.1)
    return finish(ctx, f'armor_body_knight_{t}', bm, M.names)


def robe_base(ctx, bm, M, hem, cuff):
    zh = ctx.zh
    cl = M('cloth')
    H.shell(ctx, ['torso', 'upperarm'], 0.016, cl, bm=bm)
    H.shell(ctx, ['hips'], 0.016, cl, keep=lambda c, n: c.z > zh['waist'] - 0.06, bm=bm)
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        ax = (fa.tail_local - fa.head_local)
        L = ax.length

        def off(co, n, fa=fa, ax=ax, L=L):
            t = max(0, min(1, (co - fa.head_local).dot(ax) / (L * L)))
            return 0.016 + 0.05 * t ** 1.5
        H.shell(ctx, ['forearm'], 0, cl, bm=bm, offset_fn=off,
                keep=lambda c, n, side=s_: (c.x > 0) == (side == 'Left'))
    H.cuffs(ctx, bm, cuff, width=0.03, offset=0.06, thick=0.01, at=0.02)
    foot = ctx.bone('LeftFoot').head_local.z
    H.skirt(ctx, bm, zh['waist'] - 0.05, foot + 0.02, 0.17, mat_index=cl, hem_index=hem, rings=7, segs=24)


def body_sorceress(ctx, t):
    zh = ctx.zh
    bm = new_bm(); M = Mats('cloth')
    s2 = ctx.bone('Spine2').head_local
    arm_z = ctx.bone('LeftArm').head_local.z
    knee = ctx.bone('LeftLeg').head_local.z
    gold = M('trim') if t < 3 else M('glowtrim')
    robe_base(ctx, bm, M, hem=gold, cuff=gold)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, zh['waist'] + 0.01)), Vector((0, 0, 1)),
                0.06, 0.02, 0.012, 22, gold)
    H.collar(ctx, bm, M('cloth'), width=0.07 + 0.02 * (t >= 2), thick=0.045, offset=0.02)
    chest_emblem(ctx, bm, s2.z + 0.05, ['star', 'star', 'moon', 'sun'][t], gold, off=0.022,
                 size=0.04 + 0.012 * t)
    if t == 0:
        H.cape(ctx, bm, knee - 0.12, mat_index=M('cloth_light'))
    if t >= 1:   # Schulterkragen mit Borte
        H.shell(ctx, ['torso', 'upperarm'], 0.036, M('cloth_light') if t == 1 else M('cloak'), bm=bm,
                keep=lambda c, n: c.z > arm_z - 0.08)
        H.ring_band(ctx, bm, ['Spine2', 'LeftArm', 'RightArm'], Vector((0, ctx.cy, arm_z - 0.075)),
                    Vector((0, 0, 1)), 0.02, 0.045, 0.01, 26, gold)
    if t == 1:
        H.belt(ctx, bm, zh['waist'] - 0.02, M('leather'), M('buckle'), offset=0.035)
        H.cape(ctx, bm, knee - 0.12, mat_index=M('cloth_light'))
    if t >= 2:   # langer Mantel mit Wappen
        foot = ctx.bone('LeftFoot').head_local.z
        H.cape(ctx, bm, foot + 0.06, mat_index=M('cloak'), width=1.15)
        cape_emblem(ctx, bm, s2.z - 0.12, 'moon' if t == 2 else 'sun', gold, size=0.1)
    return finish(ctx, f'armor_body_sorceress_{t}', bm, M.names)


def body_ranger(ctx, t):
    zh = ctx.zh
    bm = new_bm(); M = Mats('leather', 'leather_dark', 'cloth', 'buckle')
    le, ld, cl, bu = 0, 1, 2, 3
    arm_z = ctx.bone('LeftArm').head_local.z
    s2 = ctx.bone('Spine2').head_local
    knee = ctx.bone('LeftLeg').head_local.z
    gold = M('trim') if t < 3 else M('glowtrim')
    H.shell(ctx, ['torso'], 0.02, le, bm=bm, keep=lambda c, n: c.z < arm_z - 0.02)
    H.shell(ctx, ['hips'], 0.02, le, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
    H.skirt(ctx, bm, zh['waist'] - 0.06, zh['waist'] - 0.24 - 0.04 * (t >= 2), 0.06, mat_index=le,
            hem_index=gold if t == 3 else ld, rings=3, segs=20)
    # Schultercape (Klassenfarbe)
    H.shell(ctx, ['torso', 'upperarm'], 0.032, cl, bm=bm, keep=lambda c, n: c.z > arm_z - 0.09)
    fa = ctx.bone('LeftForeArm')
    H.ring_band(ctx, bm, ['LeftForeArm'], fa.head_local.lerp(fa.tail_local, 0.62), fa.tail_local - fa.head_local,
                0.13, 0.01, 0.012, 14, ld)
    H.belt(ctx, bm, zh['waist'], ld, bu, offset=0.028)
    if t >= 1:   # Nieten, Schulterschutz links
        chest_rivets(ctx, bm, M('metal') if t < 3 else gold, [s2.z + 0.02, s2.z - 0.05, s2.z - 0.12],
                     [-0.1, -0.05, 0.05, 0.1], 0.03)
        pauldron(ctx, bm, 'Left', ld, r=0.08, lames=2 + (t >= 2), trim=gold if t == 3 else None)
    if t >= 2:   # Brigantine: zweiter Schulterschutz, Armschienen, kurzer Umhang
        pauldron(ctx, bm, 'Right', ld, r=0.08, lames=3, trim=gold if t == 3 else None)
        vambraces(ctx, bm, ld, trim=gold if t == 3 else None, width=0.12, off=0.02)
        H.cape(ctx, bm, zh['waist'] - 0.25 if t == 2 else knee - 0.2, mat_index=cl, width=1.08)
    if t == 3:
        cape_emblem(ctx, bm, s2.z - 0.12, 'oak', gold, size=0.09)
        chest_emblem(ctx, bm, s2.z + 0.08, 'fox', gold, off=0.04, size=0.045, mi2=ld)
    return finish(ctx, f'armor_body_ranger_{t}', bm, M.names)


def body_druid(ctx, t):
    zh = ctx.zh
    bm = new_bm(); M = Mats('cloth', 'fur', 'rope', 'leaf', 'leaf_dark')
    cl, fu, ro, lf, ldk = 0, 1, 2, 3, 4
    arm_z = ctx.bone('LeftArm').head_local.z
    s2 = ctx.bone('Spine2').head_local
    knee = ctx.bone('LeftLeg').head_local.z
    gold = M('glowtrim') if t == 3 else None
    H.shell(ctx, ['torso'], 0.014, cl, bm=bm)
    H.shell(ctx, ['hips'], 0.014, cl, keep=lambda c, n: c.z > zh['waist'] - 0.06, bm=bm)
    H.skirt(ctx, bm, zh['waist'] - 0.05, knee - 0.05, 0.1, mat_index=cl, hem_index=ldk, rings=5, segs=22)
    fur_off = 0.035 + 0.015 * (t >= 1)
    H.shell(ctx, ['torso', 'upperarm'], 0.0, fu, bm=bm,
            keep=lambda c, n: c.z > arm_z - 0.06 - 0.03 * (t >= 1),
            offset_fn=lambda co, n: fur_off + 0.012 * math.sin(co.x * 90) * math.cos(co.y * 70))
    H.collar(ctx, bm, fu, width=0.05, thick=0.035, offset=0.03)
    H.ring_band(ctx, bm, ['Hips', 'Spine'], Vector((0, ctx.cy, zh['waist'])), Vector((0, 0, 1)), 0.025, 0.018,
                0.014, 20, ro)
    # Blätterkette
    n0 = len(bm.verts)
    for k in range(7):
        x = (k - 3) * 0.035
        z = s2.z + 0.11 - 0.012 * (3 - abs(k - 3)) ** 1.4
        hit = ctx.bvh_all.ray_cast(Vector((x, -0.5, z)), Vector((0, 1, 0)), 1)
        if hit[0] is not None:
            H.leaf(bm, hit[0] + Vector((0, -0.03 - 0.02 * (t >= 2), 0)), Vector((0, -1, 0)), Vector((0, 0, -1)),
                   0.035, ldk)
    near(ctx, bm)
    if t >= 1:   # Blättergürtel
        n0 = len(bm.verts)
        for k in range(16):
            a = 2 * math.pi * k / 16
            d = Vector((math.sin(a), -math.cos(a), 0))
            hit = ctx.bvh_all.ray_cast(Vector((0, ctx.cy, zh['waist'] - 0.03)) + d * 0.5, -d, 0.6)
            if hit[0] is not None:
                H.leaf(bm, hit[0] + d * 0.03, d, Vector((0, 0, -1)), 0.06, lf if k % 2 else ldk)
        near(ctx, bm)
    if t >= 2:   # Rindenpanzer auf der Brust, Blätter-Schultern, Rindenarmschienen
        bark = M('bark')
        breastplate(ctx, bm, bark, off=0.03)
        vambraces(ctx, bm, bark if t == 2 else gold, width=0.1, off=0.02)
        for s_ in ('Left', 'Right'):
            arm = ctx.bone(s_ + 'Arm')
            sx = 1 if s_ == 'Left' else -1
            n0 = len(bm.verts)
            for k in range(5):
                a = D(-60 + 30 * k)
                d = Vector((sx * math.cos(a) * 0.8, math.sin(a) * 0.8, 0.6)).normalized()
                p = arm.head_local + d * 0.075
                H.leaf(bm, p, d, Vector((sx, 0, -0.4)).normalized(), 0.085,
                       (gold if t == 3 else (lf if k % 2 else ldk)))
            fill(bm, s_ + 'Arm', {P + s_ + 'Arm': 0.55, P + s_ + 'Shoulder': 0.45})
    if t == 3:
        chest_emblem(ctx, bm, s2.z + 0.02, 'oak', gold, off=0.06, size=0.07)
        H.cape(ctx, bm, knee - 0.15, mat_index=M('leaf_dark'), width=1.1)
        cape_emblem(ctx, bm, s2.z - 0.1, 'oak', gold, size=0.1)
    return finish(ctx, f'armor_body_druid_{t}', bm, M.names)


# ---------------------------------------------------------------------------
#  Handschuhe und Stiefel (für alle Klassen)
# ---------------------------------------------------------------------------
def gloves(ctx, t, fam, cls):
    """fam 'plate' (Ritter): Leder → Kettenfäustlinge → Plattenhandschuhe → verziert.
    fam 'soft' (alle anderen): Leder → mit Borte → mit Armschienen → mit Goldstulpe."""
    bm = new_bm(); M = Mats()
    if fam == 'plate':
        main = [M('leather'), M('mail'), M('metal'), M('metal')][t]
    else:
        main = [M('leather'), M('leather'), M('leather_dark'), M('leather')][t]
    gold = M('glowtrim') if t == 3 else None
    H.shell(ctx, ['hand'], 0.006 + (0.002 * t if fam == 'plate' else 0.0), main, bm=bm)
    for s_ in ('Left', 'Right'):
        fa = ctx.bone(s_ + 'ForeArm')
        ax = fa.tail_local - fa.head_local
        names = [s_ + 'ForeArm', s_ + 'Hand']
        at = lambda d: fa.tail_local - ax.normalized() * d  # noqa: E731
        if t == 0:
            H.ring_band(ctx, bm, names, at(0.02), ax, 0.045, 0.01, 0.012, 14, M('leather_dark'))
        elif fam == 'soft':
            H.ring_band(ctx, bm, names, at(0.03), ax, 0.06, 0.014, 0.012, 14,
                        M('trim') if t == 1 else (gold if t == 3 else M('leather')))
            if t >= 2:   # Armschiene mit Nieten
                H.ring_band(ctx, bm, [s_ + 'ForeArm'], fa.head_local.lerp(fa.tail_local, 0.6), ax, 0.12, 0.02,
                            0.012, 14, M('leather_dark') if t == 2 else M('leather'))
                if t == 3:
                    H.ring_band(ctx, bm, [s_ + 'ForeArm'], fa.head_local.lerp(fa.tail_local, 0.45), ax, 0.018,
                                0.03, 0.01, 14, gold)
        elif t == 1:
            H.ring_band(ctx, bm, names, at(0.03), ax, 0.06, 0.012, 0.012, 14, M('leather'))
        else:   # Stulpe, nach vorne weiter
            H.ring_band(ctx, bm, names, at(0.035), ax, 0.075, 0.03, 0.012, 14, main)
            H.ring_band(ctx, bm, names, at(0.005), ax, 0.018, 0.04, 0.012, 14,
                        gold if gold is not None else M('steel_dark'))
            m, palm = H.grip_frame(ctx, s_)
            hb = ctx.bone(s_ + 'Hand').head_local
            H.shell(ctx, ['hand'], 0.016, gold if t == 3 else main, bm=bm,
                    keep=lambda c, n, hb=hb, palm=palm: (c - hb).length < 0.075 and n.dot(-palm) > 0.45)
    return finish(ctx, f'armor_gloves_{cls}_{t}', bm, M.names)


def boots(ctx, t, fam, cls):
    """fam 'plate': Lederstiefel → mit Beinschienen → Eisenschuhe → verziert.
    fam 'soft': kurze Stiefel → hohe Stiefel mit Stulpe → mit Kniekappe → mit Goldborten."""
    bm = new_bm(); M = Mats()
    zh = ctx.zh
    le = M('leather_dark')
    gold = M('glowtrim') if t == 3 else None
    plate = fam == 'plate'
    met = M('metal') if plate else None
    foot_mat = met if (plate and t >= 2) else le
    H.shell(ctx, ['foot'], 0.01, foot_mat, bm=bm)
    if t == 0:
        H.shell(ctx, ['shin'], 0.01, le, bm=bm, keep=lambda c, n: c.z < zh['boot'] + 0.02)
    else:
        H.shell(ctx, ['shin'], 0.01, met if (plate and t >= 2) else (le if plate else M('leather')), bm=bm)
    for s_ in ('Left', 'Right'):
        lg = ctx.bone(s_ + 'Leg')
        up = lg.head_local - lg.tail_local
        if t == 0:
            tt = (zh['boot'] - lg.head_local.z) / (lg.tail_local.z - lg.head_local.z)
            H.ring_band(ctx, bm, [s_ + 'Leg', s_ + 'Foot'], lg.head_local.lerp(lg.tail_local, tt),
                        Vector((0, 0.15, 1)), 0.05, 0.016, 0.014, 16, M('leather'))
            continue
        if not plate:   # Stulpe oben, Riemen
            H.ring_band(ctx, bm, [s_ + 'Leg'], lg.head_local.lerp(lg.tail_local, 0.12), -up,
                        0.06, 0.03, 0.014, 16, le if t < 3 else gold)
            H.ring_band(ctx, bm, [s_ + 'Leg', s_ + 'Foot'], lg.head_local.lerp(lg.tail_local, 0.75), -up,
                        0.02, 0.018, 0.01, 16, le if t < 3 else gold)
            if t >= 2:
                n0 = len(bm.verts)
                kc = lg.head_local + Vector((0, -0.045, 0.01))
                dome(bm, kc, Vector((0, -1, 0.15)), 0.05, 0, 90, 3, 12, le if t == 2 else gold, rx=1.1)
                fill(bm, s_ + 'Leg', {P + s_ + 'Leg': 0.6, P + s_ + 'UpLeg': 0.4})
            continue
        if t == 1:   # Beinschiene vorne
            H.shell(ctx, ['shin'], 0.024, met, bm=bm,
                    keep=lambda c, n, s_=s_: n.y < -0.25 and (c.x > 0) == (s_ == 'Left') and
                    c.z > zh['boot'] - 0.05)
        n0 = len(bm.verts)
        kc = lg.head_local + Vector((0, -0.045, 0.01))
        dome(bm, kc, Vector((0, -1, 0.15)), 0.055, 0, 90, 3, 12, gold if t == 3 else met, rx=1.1)
        fill(bm, s_ + 'Leg', {P + s_ + 'Leg': 0.6, P + s_ + 'UpLeg': 0.4})
        H.ring_band(ctx, bm, [s_ + 'Leg'], lg.head_local.lerp(lg.tail_local, 0.25), -up,
                    0.03, 0.03, 0.012, 16, M('leather'))
        if t >= 2:
            ft = ctx.bone(s_ + 'Foot').head_local
            H.ring_band(ctx, bm, [s_ + 'Leg', s_ + 'Foot'], ft + Vector((0, 0, 0.03)), Vector((0, 0.1, 1)),
                        0.022, 0.024, 0.012, 16, gold if t == 3 else M('steel_dark'))
    return finish(ctx, f'armor_boots_{cls}_{t}', bm, M.names)


BODY = {'knight': body_knight, 'sorceress': body_sorceress, 'ranger': body_ranger, 'druid': body_druid}
HELM = {'knight': helm_knight, 'sorceress': helm_sorceress, 'ranger': helm_ranger, 'druid': helm_druid}


def build_all(ctx, heroes_module):
    global H
    H = heroes_module
    head_info(ctx)
    if not hasattr(ctx, '_kd'):
        tmp = bmesh.new()
        H.add_weights_near(ctx, tmp, 0)
        H.WT.pop(id(tmp), None)
        tmp.free()
    out = []
    for cls in CLASSES:
        for t in range(TIERS):
            out.append(BODY[cls](ctx, t))
            out.append(HELM[cls](ctx, t))
    for cls in CLASSES:
        fam = 'plate' if cls == 'knight' else 'soft'
        for t in range(TIERS):
            out.append(gloves(ctx, t, fam, cls))
            out.append(boots(ctx, t, fam, cls))
    out.append(body_linen(ctx))
    return out


def body_linen(ctx):
    """Leinen-Grundkleidung, wenn kein Körperteil angelegt ist: Hemd mit kurzem Rock, Seilgürtel."""
    zh = ctx.zh
    bm = new_bm(); M = Mats()
    li = M('linen')
    H.shell(ctx, ['torso', 'upperarm', 'forearm'], 0.014, li, bm=bm)
    H.shell(ctx, ['hips'], 0.014, li, keep=lambda c, n: c.z > zh['waist'] - 0.07, bm=bm)
    knee = ctx.bone('LeftLeg').head_local.z
    H.skirt(ctx, bm, zh['waist'] - 0.06, knee + 0.2, 0.04, mat_index=li, hem_index=M('wool'), rings=3)
    H.collar(ctx, bm, M('wool'), width=0.03, thick=0.014, offset=0.012)
    H.cuffs(ctx, bm, M('wool'), offset=0.018)
    H.belt(ctx, bm, zh['waist'], M('hemp'), M('woodOak'), offset=0.02, pouch=False)
    return H.finish(ctx, 'armor_body_linen', bm, M.names)
