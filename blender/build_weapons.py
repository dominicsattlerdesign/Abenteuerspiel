"""
Waffen in vier Stufen (Seltenheit: gewöhnlich, magisch, selten, legendär) – von build_heroes.py benutzt.

  weapon_sword_<t>    Holzschwert → Waffenschwert → Langschwert → Runenschwert
  weapon_shield_<t>   Holz-Rundschild → Wappenschild → mit Metallbeschlägen → mit Goldrand
  weapon_bow_<t>      einfacher Bogen → Langbogen → Reiterbogen (recurve) → Elfenbogen
  weapon_staff_<t>    knorriger Stab → mit Metallkappe → mit großem Kristall → schwebender Leuchtkristall

Achsen wie bei den Startwaffen: Ursprung = Griffmitte, Klinge/Stab entlang +Y,
Schild-Vorderseite +Z. Leuchtende Teile: „glowrune“ (Runen), „glowtrim“ (Gold), „orb“ (Kristall).
"""
import math
import random
import bmesh
from mathutils import Vector, Matrix

import build_human as B
from build_human import D, tube, box

B.COLORS.update({'glowrune': 0x8fe8ff, 'elfwood': 0xf1e6c8, 'steel': 0xe2e8ef})


def _faces(vs):
    return {f for v in vs for f in v.link_faces}


def _mat(vs, mi):
    for f in _faces(vs):
        f.material_index = mi


def blade(bm, L, w, th, mi, y0=0.07, fuller=None, runes=None):
    """Flache Klinge entlang +Y mit Mittelgrat; optional Hohlkehle und Runen auf beiden Seiten."""
    prof = [Vector((x, y, 0)) for x, y in [(-w, y0), (w, y0), (w * 0.9, y0 + L * 0.86), (0.0, y0 + L),
                                          (-w * 0.9, y0 + L * 0.86)]]
    top = [bm.verts.new(p + Vector((0, 0, th))) for p in prof]
    bot = [bm.verts.new(p - Vector((0, 0, th))) for p in prof]
    mt = [bm.verts.new(Vector((0, y, th * 1.5))) for y in (y0 + 0.01, y0 + L * 0.85)]
    mb = [bm.verts.new(Vector((0, y, -th * 1.5))) for y in (y0 + 0.01, y0 + L * 0.85)]
    fs = []
    n = len(prof)
    for i in range(n):
        j = (i + 1) % n
        fs.append(bm.faces.new((top[i], top[j], bot[j], bot[i])))
    for t, m, s in ((top, mt, 1), (bot, mb, -1)):
        quads = [(t[0], t[1], m[0]), (t[1], t[2], m[1], m[0]), (t[4], t[0], m[0], m[1]), (t[2], t[3], m[1]),
                 (t[3], t[4], m[1])]
        for q in quads:
            fs.append(bm.faces.new(q if s > 0 else tuple(reversed(q))))
    for f in fs:
        f.material_index = mi
    for s in (1, -1):
        if fuller is not None:
            box(bm, Vector((0, y0 + L * 0.38, s * th * 1.45)), (w * 0.38, L * 0.62, 0.003), mat_index=fuller)
        if runes is not None:
            for k in range(5):
                y = y0 + 0.06 + k * L * 0.13
                box(bm, Vector((0, y, s * th * 1.6)), (w * 0.5 if k % 2 else w * 0.3, 0.03, 0.003), mat_index=runes)


def grip(bm, mi, length=0.1, r=0.016, rings=None):
    g = bmesh.ops.create_cone(bm, segments=8, radius1=r, radius2=r * 1.06, depth=length, cap_ends=True)['verts']
    for v in g:
        v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co
    _mat(g, mi)
    if rings is not None:
        for y in (-length * 0.35, 0, length * 0.35):
            c = bmesh.ops.create_cone(bm, segments=8, radius1=r * 1.25, radius2=r * 1.25, depth=0.008,
                                      cap_ends=True)['verts']
            for v in c:
                v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co + Vector((0, y, 0))
            _mat(c, rings)


def pommel(bm, mi, y=-0.065, r=0.026, gem=None):
    p = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)['verts']
    for v in p:
        v.co += Vector((0, y, 0))
    _mat(p, mi)
    if gem is not None:
        g = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * 0.55)['verts']
        for v in g:
            v.co = Vector((v.co.x, v.co.y + y, v.co.z * 0.6 + r * 0.75))
        _mat(g, gem)


def guard(bm, mi, w=0.16, curved=False, wings=False):
    if not curved:
        box(bm, Vector((0, 0.055, 0)), (w, 0.022, 0.03), mat_index=mi, bevel=0.006)
        return
    for s in (-1, 1):
        pts = [Vector((0, 0.055, 0)), Vector((s * w * 0.3, 0.052, 0)), Vector((s * w * 0.48, 0.07, 0)),
               Vector((s * w * 0.55, 0.1 if wings else 0.085, 0))]
        tube(bm, pts, [0.016, 0.013, 0.011, 0.0 if not wings else 0.006], [Vector((0, 0, 1))] * 4, thick=1.0,
             ring=6, mat_index=mi)
    box(bm, Vector((0, 0.058, 0)), (0.05, 0.03, 0.034), mat_index=mi, bevel=0.006)


def make_sword(bm, t, M):
    if t == 0:   # Holzschwert
        blade(bm, 0.59, 0.026, 0.008, M('wood'))
        guard(bm, M('wood_dark'), w=0.15)
        grip(bm, M('leather'))
        pommel(bm, M('wood_dark'))
    elif t == 1:  # Waffenschwert
        blade(bm, 0.62, 0.025, 0.006, M('metal'), fuller=M('steel_dark'))
        guard(bm, M('metal'), w=0.17)
        grip(bm, M('leather'))
        pommel(bm, M('metal'), r=0.024)
    elif t == 2:  # Langschwert mit geschwungener Parierstange
        blade(bm, 0.76, 0.027, 0.006, M('steel'), fuller=M('steel_dark'))
        guard(bm, M('trim'), w=0.2, curved=True)
        grip(bm, M('leather_dark'), length=0.14, rings=M('trim'))
        pommel(bm, M('trim'), y=-0.085, r=0.026)
    else:         # Runenschwert: leuchtende Runen, Flügel-Parierstange, Edelstein
        blade(bm, 0.8, 0.031, 0.006, M('steel'), fuller=M('steel_dark'), runes=M('glowrune'))
        guard(bm, M('glowtrim'), w=0.24, curved=True, wings=True)
        grip(bm, M('cloth'), length=0.14, rings=M('glowtrim'))
        pommel(bm, M('glowtrim'), y=-0.085, r=0.028, gem=M('orb'))


def heater_outline(n_side=7):
    pts = [Vector((-0.21, 0.25, 0)), Vector((0.21, 0.25, 0)), Vector((0.215, 0.06, 0))]
    a, c, b = Vector((0.215, 0.06, 0)), Vector((0.2, -0.2, 0)), Vector((0.0, -0.32, 0))
    for k in range(1, n_side + 1):
        u = k / n_side
        pts.append(a * (1 - u) ** 2 + c * 2 * u * (1 - u) + b * u * u)
    right = pts[2:-1]
    pts += [Vector((-p.x, p.y, 0)) for p in reversed(right)]
    return pts


def make_shield(bm, t, M):
    if t == 0:   # hölzerner Rundschild (Startschild)
        wood, lea, met, wd = M('wood'), M('leather'), M('metal'), M('wood_dark')
        disc = bmesh.ops.create_cone(bm, segments=20, radius1=0.27, radius2=0.27, depth=0.03, cap_ends=True)['verts']
        _mat(disc, wood)
        for k in (-1, 1):
            box(bm, Vector((k * 0.09, 0, 0.016)), (0.012, 0.5, 0.004), mat_index=wd)
        rim = bmesh.ops.create_circle(bm, segments=20, radius=0.27)['verts']
        ret = bmesh.ops.extrude_edge_only(bm, edges=list({e for v in rim for e in v.link_edges}))
        for v in rim:
            v.co.z = 0.022
        for v in [e for e in ret['geom'] if isinstance(e, bmesh.types.BMVert)]:
            v.co = Vector((v.co.x * 1.06, v.co.y * 1.06, -0.022))
        for f in [e for e in ret['geom'] if isinstance(e, bmesh.types.BMFace)]:
            f.material_index = lea
        boss = bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.065)['verts']
        for v in boss:
            v.co = Vector((v.co.x, v.co.y, max(v.co.z, 0) * 0.7 + 0.015))
        _mat(boss, met)
        return
    # Wappenschild (Heater): Stoff in Klassenfarbe, Rand, Wappen
    face = M('cloth')
    rim_m = [M('wood_dark'), M('metal'), M('glowtrim')][t - 1]
    out = heater_outline()
    ctr = Vector((0, 0.0, 0))
    inset = [ctr + (p - ctr) * (0.86 if t >= 2 else 0.93) for p in out]
    bulge = lambda p: 0.016 + 0.03 * (1 - min(1, (p.x / 0.22) ** 2))  # noqa: E731
    fo = [bm.verts.new(p + Vector((0, 0, bulge(p)))) for p in out]
    fi = [bm.verts.new(p + Vector((0, 0, bulge(p) + 0.004))) for p in inset]
    bk = [bm.verts.new(p + Vector((0, 0, -0.016))) for p in out]
    n = len(out)
    f = bm.faces.new(fi); f.material_index = face
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((fo[i], fo[j], fi[j], fi[i])).material_index = rim_m
        bm.faces.new((bk[i], bk[j], fo[j], fo[i])).material_index = rim_m
    bm.faces.new(list(reversed(bk))).material_index = M('wood')
    # Wappen
    import build_armor as A
    sym = M('trim') if t < 3 else M('glowtrim')
    A.emblem(bm, Vector((0, 0.0, 0.052)), Vector((0, 0, 1)), Vector((0, 1, 0)), 0.11, 'sun', sym,
             M('steel_dark') if t == 3 else None)
    if t >= 2:   # Nieten auf dem Rand
        for p in out[::2]:
            q = ctr + (p - ctr) * 0.93
            box(bm, q + Vector((0, 0, bulge(q) + 0.006)), (0.014, 0.014, 0.01), mat_index=M('steel_dark'))


def make_bow(bm, t, M):
    half = [0.6, 0.72, 0.66, 0.7][t]
    limb = [M('wood'), M('wood'), M('wood_dark'), M('elfwood')][t]
    pts, wid = [], []
    for i in range(17):
        u = i / 16 * 2 - 1
        y = u * half
        x = 0.09 * (1 - u * u) - 0.02 * abs(u) ** 3
        if t >= 2 and abs(u) > 0.68:          # nach vorne gebogene Enden (recurve)
            x += 0.1 * ((abs(u) - 0.68) / 0.32) ** 2
        pts.append(Vector((x - 0.09, y, 0)))
        wid.append(0.016 if abs(u) < 0.15 else 0.012 * (1 - 0.5 * abs(u)) + 0.004)
    tube(bm, pts, wid, [Vector((0, 0, 1))] * len(pts), thick=1.0, ring=6, mat_index=limb)
    g = bmesh.ops.create_cone(bm, segments=6, radius1=0.02, radius2=0.02, depth=0.09, cap_ends=True)['verts']
    for v in g:
        v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co
    _mat(g, M('leather') if t < 3 else M('cloth'))
    s0, s1 = pts[1] if t >= 2 else pts[0], pts[-2] if t >= 2 else pts[-1]
    tube(bm, [s0, (s0 + s1) / 2 + Vector((-0.06, 0, 0)), s1], [0.003] * 3, [Vector((0, 0, 1))] * 3,
         thick=1.0, ring=4, mat_index=M('string'))
    if t >= 2:   # Spitzenkappen
        for p in (pts[0], pts[-1]):
            c = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.014)['verts']
            for v in c:
                v.co += p
            _mat(c, M('trim') if t == 2 else M('glowtrim'))
    if t == 3:   # Blattranken an den Armen und ein Edelstein am Griff
        import build_armor as A
        H = A.H
        for k in (3, 5, 11, 13):
            p = pts[k]
            H.leaf(bm, p + Vector((0.012, 0, 0)), Vector((1, 0, 0.3)).normalized(),
                   Vector((0, 1 if k < 8 else -1, 0)), 0.06, M('glowtrim'))
        gm = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.016)['verts']
        for v in gm:
            v.co = Vector((v.co.x + 0.02, v.co.y + 0.06, v.co.z))
        _mat(gm, M('orb'))


def make_staff(bm, t, M):
    rnd = random.Random(4)
    if t == 0:   # knorriger Stab mit kleinem Kristall
        wood, orb = M('wood_dark'), M('orb')
        pts, wid = [], []
        for i in range(10):
            u = i / 9
            pts.append(Vector((0.012 * math.sin(u * 9) + rnd.uniform(-0.006, 0.006), -0.72 + 1.62 * u,
                               0.01 * math.cos(u * 7))))
            wid.append(0.022 + 0.006 * math.sin(u * 13) + (0.012 if u > 0.88 else 0))
        wid[0] = 0.016
        tube(bm, pts, wid, [Vector((0, 0, 1))] * len(pts), thick=1.0, ring=7, mat_index=wood)
        top = pts[-1]
        for k in range(3):
            a = 2 * math.pi * k / 3
            d = Vector((math.cos(a), 0, math.sin(a)))
            tube(bm, [top, top + d * 0.04 + Vector((0, 0.04, 0)), top + d * 0.025 + Vector((0, 0.1, 0))],
                 [0.012, 0.009, 0.0], [Vector((0, 1, 0))] * 3, thick=1.0, ring=5, mat_index=wood)
        o = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.042)['verts']
        for v in o:
            v.co = top + Vector((0, 0.075, 0)) + Vector((v.co.x, v.co.y * 1.3, v.co.z))
        _mat(o, orb)
        return
    wood = M('wood') if t == 1 else M('wood_dark')
    gold = [M('metal'), M('trim'), M('glowtrim')][t - 1]
    y_top = 0.92
    pts = [Vector((0.004 * math.sin(i), -0.72 + (y_top + 0.72) * i / 8, 0)) for i in range(9)]
    tube(bm, pts, [0.018 if i else 0.014 for i in range(9)], [Vector((0, 0, 1))] * 9, thick=1.0, ring=8,
         mat_index=wood)
    # Fußkappe und Ringe
    for y in (-0.72, -0.1, 0.12, y_top - 0.02):
        c = bmesh.ops.create_cone(bm, segments=8, radius1=0.024, radius2=0.024, depth=0.03, cap_ends=True)['verts']
        for v in c:
            v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co + Vector((0, y, 0))
        _mat(c, gold)
    top = Vector((0, y_top, 0))
    if t == 1:   # Metallkappe mit kleinem Kristall
        c = bmesh.ops.create_cone(bm, segments=8, radius1=0.03, radius2=0.012, depth=0.08, cap_ends=True)['verts']
        for v in c:
            v.co = Matrix.Rotation(D(-90), 3, 'X') @ v.co + top + Vector((0, 0.04, 0))
        _mat(c, gold)
        o = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.034)['verts']
        for v in o:
            v.co = top + Vector((0, 0.11, 0)) + Vector((v.co.x, v.co.y * 1.4, v.co.z))
        _mat(o, M('orb'))
    elif t == 2:  # großer Kristall in vier Metallkrallen
        for k in range(4):
            a = 2 * math.pi * k / 4 + 0.4
            d = Vector((math.cos(a), 0, math.sin(a)))
            tube(bm, [top, top + d * 0.06 + Vector((0, 0.05, 0)), top + d * 0.045 + Vector((0, 0.15, 0))],
                 [0.012, 0.01, 0.0], [Vector((0, 1, 0))] * 3, thick=1.0, ring=5, mat_index=gold)
        crystal(bm, top + Vector((0, 0.11, 0)), 0.05, 0.13, M('orb'))
    else:          # Gabel mit schwebendem Kristall und Leuchtring
        for s in (-1, 1):
            tube(bm, [top, top + Vector((s * 0.05, 0.06, 0)), top + Vector((s * 0.075, 0.16, 0)),
                      top + Vector((s * 0.05, 0.25, 0))], [0.016, 0.014, 0.011, 0.0], [Vector((0, 0, 1))] * 4,
                 thick=1.0, ring=6, mat_index=gold)
        crystal(bm, top + Vector((0, 0.17, 0)), 0.045, 0.12, M('orb'))
        ring = [top + Vector((0, 0.17, 0)) + Vector((math.cos(a) * 0.085, math.sin(a) * 0.02, math.sin(a) * 0.085))
                for a in (2 * math.pi * k / 16 for k in range(17))]
        tube(bm, ring, [0.006] * 17, [Vector((0, 1, 0))] * 17, thick=1.0, ring=4, mat_index=M('glowtrim'))


def crystal(bm, c, r, h, mi):
    """Spitzer Kristall (Doppelpyramide, sechseckig)."""
    ring = [bm.verts.new(c + Vector((math.cos(a) * r, 0, math.sin(a) * r))) for a in
            (2 * math.pi * k / 6 for k in range(6))]
    up, dn = bm.verts.new(c + Vector((0, h * 0.6, 0))), bm.verts.new(c - Vector((0, h * 0.4, 0)))
    for k in range(6):
        n = (k + 1) % 6
        bm.faces.new((ring[k], ring[n], up)).material_index = mi
        bm.faces.new((ring[n], ring[k], dn)).material_index = mi


MAKERS = {'sword': make_sword, 'shield': make_shield, 'bow': make_bow, 'staff': make_staff}
